-- WhatsApp passport bot. Runs after 0001–0004 (see docs/WHATSAPP_BOT.md).
-- The website's verify_passport/redeem_offer and the bot now share the same two private functions,
-- so a perk used in one place is used everywhere.

alter table offers add column combinable boolean not null default false;
alter table redemptions add column via text not null default 'website' check (via in ('website', 'whatsapp'));
alter table redemptions add column whatsapp_phone text;

-- Numbers allowed to redeem for a business. Country code and digits only, e.g. 919412012345.
create table business_whatsapp_numbers (
  phone text primary key check (phone ~ '^[1-9][0-9]{9,14}$'),
  business_id uuid not null references businesses on delete cascade,
  -- WhatsApp's own id for this person. People with a WhatsApp username can appear without a phone number.
  user_id text unique,
  label text not null default '',
  created_at timestamptz not null default now()
);
create index business_whatsapp_numbers_business on business_whatsapp_numbers (business_id);
alter table business_whatsapp_numbers enable row level security;
create policy "whatsapp numbers: owner, admin read" on business_whatsapp_numbers for select
  using (private.owns_business(business_id) or private.is_admin());
-- Only admins link numbers for now: an owner could otherwise claim a number that isn't theirs.
create policy "whatsapp numbers: admin writes" on business_whatsapp_numbers for all
  using (private.is_admin()) with check (private.is_admin());

-- WhatsApp resends messages it thinks we missed; each one is handled once.
create table whatsapp_messages (
  id text primary key,
  received_at timestamptz not null default now()
);
create table whatsapp_checks (
  id bigint generated always as identity primary key,
  phone text not null,
  matched boolean not null,
  checked_at timestamptz not null default now()
);
create index whatsapp_checks_phone on whatsapp_checks (phone, checked_at);
alter table whatsapp_messages enable row level security; -- no policies: functions only
alter table whatsapp_checks enable row level security;

-- ───────────────────────── Shared rules ─────────────────────────
-- Dates are hotel dates (India), not the server's UTC date.
create function private.india_today() returns date
language sql stable set search_path = public, private as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create function private.passport_status_at(p_biz businesses, p_booking bookings) returns text
language sql stable security definer set search_path = public, private as $$
  select case
    when p_booking.status = 'cancelled' then 'cancelled'
    when (select destination_slug from properties where id = p_booking.property_id) <> p_biz.destination_slug then 'wrong_destination'
    when private.india_today() < p_booking.check_in then 'not_started'
    when private.india_today() > p_booking.check_out or p_booking.status = 'checked_out' then 'ended'
    else 'valid' end
$$;

-- Why an offer can't be used with this booking right now, or null when it can.
create function private.offer_block_reason(p_offer offers, p_booking uuid) returns text
language plpgsql stable security definer set search_path = public, private as $$
declare v_strict text;
begin
  if exists (select 1 from redemptions where offer_id = p_offer.id and booking_id = p_booking and redeemed_at > now() - interval '2 minutes') then
    return 'Redeemed just now'; end if;
  if not p_offer.active then return 'Paused'; end if;
  if not p_offer.platform_eligible then return 'Not approved by the platform'; end if;
  if private.india_today() < p_offer.valid_from then return 'Not started yet'; end if;
  if private.india_today() > p_offer.valid_until then return 'Expired'; end if;
  if p_offer.total_limit is not null and (select count(*) from redemptions where offer_id = p_offer.id) >= p_offer.total_limit then
    return 'Total limit reached'; end if;
  if p_offer.per_passport_limit is not null
     and (select count(*) from redemptions where offer_id = p_offer.id and booking_id = p_booking) >= p_offer.per_passport_limit then
    return 'Already used with this passport'; end if;
  -- Clubbing: offers within 3 hours count as one visit, and every one of them must allow it.
  if exists (select 1 from redemptions where business_id = p_offer.business_id and booking_id = p_booking and redeemed_at > now() - interval '3 hours') then
    if not p_offer.combinable then return 'Can’t be clubbed with other offers'; end if;
    select o.title into v_strict from redemptions r join offers o on o.id = r.offer_id
      where r.business_id = p_offer.business_id and r.booking_id = p_booking and r.redeemed_at > now() - interval '3 hours' and not o.combinable limit 1;
    if v_strict is not null then return 'Can’t be clubbed with “' || v_strict || '”'; end if;
  end if;
  return null;
end $$;

create function private.check_passport(p_biz businesses, p_code text) returns jsonb
language plpgsql stable security definer set search_path = public, private as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_booking bookings;
  v_status text;
  v_offers jsonb := '[]';
begin
  if v_code !~ '^[A-Z0-9]{8}$' then return jsonb_build_object('status', 'invalid_format'); end if;
  select * into v_booking from bookings where passport_code = v_code;
  if not found then return jsonb_build_object('status', 'not_found', 'code', v_code); end if;
  v_status := private.passport_status_at(p_biz, v_booking);
  if v_status = 'valid' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id, 'title', o.title, 'kind', o.kind, 'min_bill', o.min_bill, 'terms', o.terms,
      'available', a.reason is null, 'reason', a.reason) order by o.created_at), '[]')
    into v_offers from offers o cross join lateral (select private.offer_block_reason(o, v_booking.id) as reason) a
    where o.business_id = p_biz.id;
  end if;
  return jsonb_build_object(
    'status', v_status, 'code', v_code, 'guest_first_name', split_part(v_booking.guest_name, ' ', 1), 'guests', v_booking.guests,
    'hotel_name', (select name from properties where id = v_booking.property_id),
    'check_in', v_booking.check_in, 'check_out', v_booking.check_out, 'offers', v_offers);
end $$;

create function private.record_redemption(p_biz businesses, p_code text, p_offer uuid, p_bill int, p_via text, p_phone text) returns redemptions
language plpgsql security definer set search_path = public, private as $$
declare
  v_booking bookings;
  v_offer offers;
  v_zone uuid;
  v_reason text;
  v_row redemptions;
begin
  if p_biz.status <> 'live' then raise exception 'your business must be approved before redeeming offers'; end if;
  -- Locks, always in this order: two staff redeeming at once are handled one after the other.
  select * into v_booking from bookings
    where passport_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  if not found then raise exception 'passport not found'; end if;
  select * into v_offer from offers where id = p_offer for update;
  if not found then raise exception 'offer not found'; end if;
  if v_offer.business_id <> p_biz.id then raise exception 'you can only redeem your own offers'; end if;
  if private.passport_status_at(p_biz, v_booking) = 'wrong_destination' then raise exception 'passport is for another destination'; end if;
  if private.passport_status_at(p_biz, v_booking) <> 'valid' then raise exception 'passport is not active today'; end if;
  v_reason := private.offer_block_reason(v_offer, v_booking.id);
  if v_reason is not null then raise exception '%', v_reason; end if;
  -- On WhatsApp the vendor confirms the minimum bill in the chat, so no amount is recorded.
  if p_via = 'website' and v_offer.min_bill is not null and coalesce(p_bill, 0) < v_offer.min_bill then
    raise exception 'bill must be at least ₹%', v_offer.min_bill;
  end if;

  -- Zone of the guest's hotel, for analytics.
  select g.id into v_zone from geo_zones g join properties p on p.id = v_booking.property_id
  where g.active and p.lat is not null
    and 2 * 6371000 * asin(sqrt(power(sin(radians(p.lat - g.center_lat) / 2), 2)
        + cos(radians(g.center_lat)) * cos(radians(p.lat)) * power(sin(radians(p.lng - g.center_lng) / 2), 2))) <= g.radius_m
  order by g.radius_m limit 1;

  insert into redemptions (offer_id, business_id, booking_id, passport_code, zone_id, bill_amount, redeemed_by, via, whatsapp_phone)
  values (v_offer.id, p_biz.id, v_booking.id, v_booking.passport_code, v_zone, p_bill, p_biz.owner_id, p_via, p_phone)
  returning * into v_row;
  return v_row;
end $$;

-- ───────────────────────── Website (same names and results as before) ─────────────────────────
create or replace function public.verify_passport(p_code text) returns jsonb
language plpgsql security definer set search_path = public, private as $$
declare v_biz businesses;
begin
  select * into v_biz from businesses where owner_id = auth.uid();
  if not found then raise exception 'only business vendors can verify passports'; end if;
  if v_biz.status <> 'live' then raise exception 'your business must be approved before verifying passports'; end if;
  perform private.check_rate_limit();
  return private.check_passport(v_biz, p_code);
end $$;

create or replace function public.redeem_offer(p_code text, p_offer uuid, p_bill_amount int default null) returns redemptions
language plpgsql security definer set search_path = public, private as $$
declare v_biz businesses;
begin
  select b.* into v_biz from businesses b join offers o on o.business_id = b.id where o.id = p_offer;
  if not found then raise exception 'offer not found'; end if;
  if auth.uid() is null or v_biz.owner_id <> auth.uid() then raise exception 'you can only redeem your own offers'; end if;
  return private.record_redemption(v_biz, p_code, p_offer, p_bill_amount, 'website', null);
end $$;

-- ───────────────────────── WhatsApp (server only) ─────────────────────────
create function private.business_for_phone(p_phone text) returns businesses
language sql stable security definer set search_path = public, private as $$
  select b from businesses b join business_whatsapp_numbers n on n.business_id = b.id where n.phone = p_phone
$$;

-- True the first time a message is seen.
create function public.wa_claim_message(p_id text) returns boolean
language plpgsql security definer set search_path = public, private as $$
begin
  delete from whatsapp_messages where received_at < now() - interval '7 days';
  delete from whatsapp_checks where checked_at < now() - interval '7 days';
  insert into whatsapp_messages (id) values (p_id) on conflict do nothing;
  return found;
end $$;

-- Lets WhatsApp's resend be processed when our first attempt failed.
create function public.wa_release_message(p_id text) returns void
language sql security definer set search_path = public, private as $$ delete from whatsapp_messages where id = p_id $$;

-- The phone number behind a message. Learns the WhatsApp id of linked numbers, so they are still known when the number is hidden.
create function public.wa_identify(p_phone text, p_user text) returns text
language plpgsql security definer set search_path = public, private as $$
begin
  if p_phone is null then return (select phone from business_whatsapp_numbers where user_id = p_user); end if;
  if p_user is not null and exists (select 1 from business_whatsapp_numbers where phone = p_phone and user_id is distinct from p_user) then
    update business_whatsapp_numbers set user_id = null where user_id = p_user;
    update business_whatsapp_numbers set user_id = p_user where phone = p_phone;
  end if;
  return p_phone;
end $$;

create function public.wa_vendor(p_phone text) returns jsonb
language sql stable security definer set search_path = public, private as $$
  select jsonb_build_object('id', b.id, 'name', b.name, 'town', d.name, 'live', b.status = 'live')
  from business_whatsapp_numbers n join businesses b on b.id = n.business_id join destinations d on d.slug = b.destination_slug
  where n.phone = p_phone
$$;

-- p_count is false for re-checks after a button tap, so only typed codes use up the limit.
create function public.wa_check_passport(p_phone text, p_code text, p_count boolean default true) returns jsonb
language plpgsql security definer set search_path = public, private as $$
declare
  v_biz businesses := private.business_for_phone(p_phone);
  v_result jsonb;
begin
  if v_biz.id is null or v_biz.status <> 'live' then raise exception 'number not linked to a live business'; end if;
  if (select count(*) filter (where not matched) >= 10 or count(*) >= 60 from whatsapp_checks
      where phone = p_phone and checked_at > now() - interval '10 minutes') then
    return jsonb_build_object('status', 'too_many');
  end if;
  v_result := private.check_passport(v_biz, p_code);
  if p_count or v_result ->> 'status' in ('not_found', 'invalid_format') then
    insert into whatsapp_checks (phone, matched) values (p_phone, v_result ->> 'status' not in ('not_found', 'invalid_format'));
  end if;
  return v_result;
end $$;

create function public.wa_redeem(p_phone text, p_code text, p_offer uuid) returns jsonb
language plpgsql security definer set search_path = public, private as $$
declare
  v_biz businesses := private.business_for_phone(p_phone);
  v_row redemptions;
begin
  if v_biz.id is null then raise exception 'number not linked to a business'; end if;
  begin
    v_row := private.record_redemption(v_biz, p_code, p_offer, null, 'whatsapp', p_phone);
  exception when raise_exception then
    return jsonb_build_object('ok', false, 'reason', sqlerrm); -- a rule said no; anything else is a real error
  end;
  return jsonb_build_object('ok', true, 'title', (select title from offers where id = v_row.offer_id),
    'guest_first_name', (select split_part(guest_name, ' ', 1) from bookings where id = v_row.booking_id), 'redeemed_at', v_row.redeemed_at);
end $$;

create function public.wa_today(p_phone text) returns jsonb
language sql stable security definer set search_path = public, private as $$
  select coalesce(jsonb_agg(jsonb_build_object('title', t.title, 'count', t.n) order by t.n desc), '[]') from (
    select o.title, count(*) as n from business_whatsapp_numbers w
      join redemptions r on r.business_id = w.business_id join offers o on o.id = r.offer_id
    where w.phone = p_phone and (r.redeemed_at at time zone 'Asia/Kolkata')::date = private.india_today()
    group by o.id, o.title) t
$$;

revoke execute on all functions in schema private from public;
grant execute on function private.auth_role(), private.is_admin(), private.auth_track(), private.is_privileged(), private.owns_property(uuid),
  private.room_property(uuid), private.property_is_live(uuid), private.owns_business(uuid), private.business_is_live(uuid) to anon, authenticated;
revoke execute on function private.india_today(), private.passport_status_at(businesses, bookings), private.offer_block_reason(offers, uuid),
  private.check_passport(businesses, text), private.record_redemption(businesses, text, uuid, int, text, text), private.business_for_phone(text)
  from public, anon, authenticated;
revoke execute on function public.wa_identify(text, text), public.wa_claim_message(text), public.wa_release_message(text), public.wa_vendor(text), public.wa_check_passport(text, text, boolean),
  public.wa_redeem(text, text, uuid), public.wa_today(text) from public, anon, authenticated;
grant execute on function public.wa_identify(text, text), public.wa_claim_message(text), public.wa_release_message(text), public.wa_vendor(text), public.wa_check_passport(text, text, boolean),
  public.wa_redeem(text, text, uuid), public.wa_today(text) to service_role;
