-- 0010: online payments (Razorpay), booking confirmations, and guest reviews.
--
-- private.settings      switches the server turns on when keys are added (no secrets are stored here).
-- join_membership()     refuses browser calls once 'online_payments' is 'on'; the server records paid memberships
--                       through pay_membership() after checking the payment with Razorpay.
-- claim_booking_notice() server only: hands out a new booking's details once, for the confirmation email/WhatsApp.
-- stay_reviews          one review per stay, written with the passport code after check-out.

create table private.settings (key text primary key, value text not null);
insert into private.settings values ('online_payments', 'off');

create function private.setting(p_key text) returns text
language sql stable security definer set search_path = public, private as $$
  select value from private.settings where key = p_key
$$;

alter table memberships drop constraint memberships_method_check;
alter table memberships add constraint memberships_method_check check (method in ('upi', 'intro', 'admin', 'razorpay'));

-- ───────────────────────── Memberships ─────────────────────────
create function private.record_membership(p_code text, p_payment_ref text, p_method text) returns memberships
language plpgsql security definer set search_path = public, private as $$
declare
  v_booking bookings;
  v_email text;
  v_from date;
  v_row memberships;
begin
  select * into v_booking from bookings where passport_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if not found or v_booking.status = 'cancelled' then raise exception 'passport not found'; end if;
  if private.booking_unlocked(v_booking) then
    -- Already covered: return the membership instead of charging twice.
    select m.* into v_row from memberships m
    where m.until >= v_booking.check_in and (m.customer_id = v_booking.customer_id or m.email = lower(v_booking.guest_email))
    order by m.until desc limit 1;
    return v_row;
  end if;
  if coalesce(p_payment_ref, '') !~ '^[A-Za-z0-9_\-]{6,80}$' then raise exception 'invalid payment reference'; end if;
  -- The same payment never pays twice.
  select * into v_row from memberships where payment_ref = p_payment_ref;
  if found then return v_row; end if;

  v_email := lower(coalesce(v_booking.guest_email, (select email from profiles where id = v_booking.customer_id)));
  if v_email is null then raise exception 'this booking has no email'; end if;
  -- Renewals start where the last year ends; a new membership starts today.
  select greatest(private.india_today(), max(until)) into v_from from memberships where email = v_email;
  v_from := coalesce(v_from, private.india_today());

  insert into memberships (customer_id, email, until, amount, method, payment_ref)
  values (coalesce(v_booking.customer_id, auth.uid()), v_email, v_from + 365, 99, p_method, p_payment_ref)
  returning * into v_row;
  return v_row;
end $$;

create or replace function public.join_membership(p_code text, p_payment_ref text) returns memberships
language plpgsql security definer set search_path = public, private as $$
begin
  if private.setting('online_payments') = 'on' then
    -- Payment-free unlocks stay possible only for memberships that already exist.
    if exists (select 1 from bookings b where b.passport_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) and private.booking_unlocked(b)) then
      return private.record_membership(p_code, p_payment_ref, 'upi');
    end if;
    raise exception 'please pay online';
  end if;
  return private.record_membership(p_code, p_payment_ref, 'upi');
end $$;

-- Server only (service role): called after Razorpay confirms the payment.
create function public.pay_membership(p_code text, p_payment_ref text) returns memberships
language sql security definer set search_path = public, private as $$
  select private.record_membership(p_code, p_payment_ref, 'razorpay')
$$;

-- Server only: is this passport real and still waiting to be unlocked? Used before creating a payment order.
create function public.membership_due(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public, private as $$
declare v_booking bookings;
begin
  select * into v_booking from bookings where passport_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if not found or v_booking.status = 'cancelled' then return jsonb_build_object('status', 'not_found'); end if;
  if private.booking_unlocked(v_booking) then return jsonb_build_object('status', 'unlocked'); end if;
  return jsonb_build_object('status', 'due', 'code', v_booking.passport_code, 'name', v_booking.guest_name,
    'email', lower(v_booking.guest_email), 'phone', v_booking.guest_phone);
end $$;

-- ───────────────────────── Booking confirmations ─────────────────────────
alter table bookings add column notified_at timestamptz;

create function public.claim_booking_notice(p_code text) returns jsonb
language plpgsql security definer set search_path = public, private as $$
declare v jsonb;
begin
  update bookings b set notified_at = now()
  where b.passport_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
    and b.notified_at is null and b.created_at > now() - interval '1 hour'
  returning jsonb_build_object(
    'code', b.passport_code, 'guest_name', b.guest_name, 'email', b.guest_email, 'phone', b.guest_phone,
    'check_in', b.check_in, 'check_out', b.check_out, 'nights', b.nights, 'guests', b.guests, 'total', b.total,
    'hotel', (select name from properties where id = b.property_id),
    'hotel_slug', (select slug from properties where id = b.property_id),
    'address', (select concat_ws(', ', nullif(address, ''), nullif(area, '')) from properties where id = b.property_id),
    'check_in_time', (select check_in from properties where id = b.property_id),
    'room', (select name from room_types where id = b.room_type_id),
    'unlocked', private.booking_unlocked(b))
  into v;
  return v;
end $$;

-- ───────────────────────── Reviews ─────────────────────────
create table stay_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references bookings on delete cascade,
  property_id uuid not null references properties on delete cascade,
  guest_first_name text not null,
  rating int not null check (rating between 1 and 5),
  body text not null default '' check (length(body) <= 1000),
  created_at timestamptz not null default now()
);
create index stay_reviews_property on stay_reviews (property_id, created_at desc);
alter table stay_reviews enable row level security;
create policy "stay_reviews: public read" on stay_reviews for select using (true);
-- No insert policy: reviews are written only by leave_review().

create function public.leave_review(p_code text, p_rating int, p_body text) returns stay_reviews
language plpgsql security definer set search_path = public, private as $$
declare
  v_booking bookings;
  v_row stay_reviews;
begin
  select * into v_booking from bookings where passport_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if not found or v_booking.status = 'cancelled' then raise exception 'passport not found'; end if;
  if v_booking.status <> 'checked_out' and private.india_today() < v_booking.check_out then
    raise exception 'you can review after your stay';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'rating must be 1 to 5'; end if;
  if length(coalesce(p_body, '')) > 1000 then raise exception 'review too long'; end if;
  insert into stay_reviews (booking_id, property_id, guest_first_name, rating, body)
  values (v_booking.id, v_booking.property_id, split_part(trim(v_booking.guest_name), ' ', 1), p_rating, trim(coalesce(p_body, '')))
  on conflict (booking_id) do update set rating = excluded.rating, body = excluded.body, created_at = now()
  returning * into v_row;
  update properties p set
    rating = (select round(avg(rating)::numeric, 1) from stay_reviews where property_id = p.id),
    review_count = (select count(*) from stay_reviews where property_id = p.id)
  where p.id = v_booking.property_id;
  return v_row;
end $$;

-- ───────────────────────── Who may call what ─────────────────────────
revoke execute on function public.pay_membership(text, text), public.membership_due(text), public.claim_booking_notice(text) from public, anon, authenticated;
grant execute on function public.pay_membership(text, text), public.membership_due(text), public.claim_booking_notice(text) to service_role;
revoke execute on function public.leave_review(text, int, text) from public;
grant execute on function public.leave_review(text, int, text) to anon, authenticated;
grant select on stay_reviews to anon, authenticated;
grant all on stay_reviews to service_role;
