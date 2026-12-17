-- 0013: on WhatsApp the shop types the bill amount before redeeming, so we can show how much business LocalMiles brings.

-- The offer a shop has picked and still has to type the bill for. One per number; replaced by the next pick.
create table whatsapp_pending (
  phone text primary key,
  passport_code text not null,
  offer_id uuid not null references offers on delete cascade,
  created_at timestamptz not null default now()
);
alter table whatsapp_pending enable row level security; -- no policies: functions only

create function public.wa_set_pending(p_phone text, p_code text, p_offer uuid) returns void
language sql security definer set search_path = public, private as $$
  insert into whatsapp_pending (phone, passport_code, offer_id)
  select p_phone, upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), o.id
  from offers o where o.id = p_offer and o.business_id = (private.business_for_phone(p_phone)).id
  on conflict (phone) do update set passport_code = excluded.passport_code, offer_id = excluded.offer_id, created_at = now()
$$;

-- The pick from the last 30 minutes, if any.
create function public.wa_pending(p_phone text) returns jsonb
language sql stable security definer set search_path = public, private as $$
  select jsonb_build_object('code', passport_code, 'offer_id', offer_id) from whatsapp_pending
  where phone = p_phone and created_at > now() - interval '30 minutes'
$$;

drop function public.wa_redeem(text, text, uuid);
create function public.wa_redeem(p_phone text, p_code text, p_offer uuid, p_bill int) returns jsonb
language plpgsql security definer set search_path = public, private as $$
declare
  v_biz businesses := private.business_for_phone(p_phone);
  v_min int;
  v_row redemptions;
begin
  if v_biz.id is null then raise exception 'number not linked to a business'; end if;
  if p_bill is null or p_bill < 0 or p_bill > 10000000 then return jsonb_build_object('ok', false, 'reason', 'Bill amount needed'); end if;
  select min_bill into v_min from offers where id = p_offer;
  if v_min is not null and p_bill < v_min then return jsonb_build_object('ok', false, 'reason', format('Bill must be at least ₹%s', v_min)); end if;
  begin
    v_row := private.record_redemption(v_biz, p_code, p_offer, p_bill, 'whatsapp', p_phone);
  exception when raise_exception then
    return jsonb_build_object('ok', false, 'reason', sqlerrm); -- a rule said no; anything else is a real error
  end;
  delete from whatsapp_pending where phone = p_phone;
  return jsonb_build_object('ok', true, 'title', (select title from offers where id = v_row.offer_id),
    'guest_first_name', (select split_part(guest_name, ' ', 1) from bookings where id = v_row.booking_id),
    'redeemed_at', v_row.redeemed_at, 'bill', v_row.bill_amount);
end $$;

revoke execute on function public.wa_set_pending(text, text, uuid), public.wa_pending(text), public.wa_redeem(text, text, uuid, int)
  from public, anon, authenticated;
grant execute on function public.wa_set_pending(text, text, uuid), public.wa_pending(text), public.wa_redeem(text, text, uuid, int)
  to service_role;
