-- 0011: open a passport from its code on any device (the link in the confirmation email).
-- The 8-character code works like a ticket: whoever holds it can see the stay, but never the guest's email or phone.

create function public.passport_by_code(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public, private as $$
declare
  v_booking bookings;
  v_until date;
begin
  select * into v_booking from bookings where passport_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if not found then return null; end if;
  select max(m.until) into v_until from memberships m
  where m.until >= v_booking.check_in and (m.customer_id = v_booking.customer_id or m.email = lower(v_booking.guest_email));
  return jsonb_build_object(
    'code', v_booking.passport_code, 'hotel_slug', (select slug from properties where id = v_booking.property_id),
    'room', coalesce((select code from room_types where id = v_booking.room_type_id), v_booking.room_type_id::text),
    'check_in', v_booking.check_in, 'check_out', v_booking.check_out, 'guests', v_booking.guests, 'nights', v_booking.nights,
    'room_total', v_booking.room_total, 'taxes', v_booking.taxes, 'total', v_booking.total,
    'first_name', split_part(trim(v_booking.guest_name), ' ', 1), 'status', v_booking.status, 'created_at', v_booking.created_at,
    'member_until', v_until);
end $$;

revoke execute on function public.passport_by_code(text) from public;
grant execute on function public.passport_by_code(text) to anon, authenticated;
