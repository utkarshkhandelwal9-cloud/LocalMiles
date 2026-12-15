-- 0008: the website saves bookings and ₹99 memberships in the database.
--
-- book_stay():  books a room by hotel slug + room code (what the website knows). Works signed in (the booking is
--               linked to the traveller's account) or as a guest (kept low-friction; linked by email only).
-- join_membership(): records the yearly membership for the guest behind a passport code.
--               PILOT ONLY: payment is still pretend, so this trusts the browser. Replace it with a payment-provider
--               webhook (e.g. Razorpay) before charging real money.

alter table bookings alter column customer_id drop not null;

create function public.book_stay(
  p_hotel text, p_room text, p_check_in date, p_check_out date, p_guests int,
  p_guest_name text, p_guest_email text, p_guest_phone text, p_requests text default null
) returns bookings
language plpgsql security definer set search_path = public, private, extensions as $$
declare
  v_room room_types;
  v_nights int := p_check_out - p_check_in;
  v_room_total int := 0;
  v_rate int;
  v_taxes int := 0;
  v_email text := lower(nullif(trim(p_guest_email), ''));
  v_row bookings;
  d date;
begin
  if auth.uid() is not null and private.auth_role() <> 'customer' then
    raise exception 'only traveller accounts can book' using errcode = 'P0001';
  end if;
  if p_check_in < private.india_today() then raise exception 'check-in is in the past'; end if;
  if v_nights < 1 or v_nights > 30 then raise exception 'stay must be 1 to 30 nights'; end if;
  if coalesce(trim(p_guest_name), '') = '' or coalesce(trim(p_guest_phone), '') = '' or v_email is null then
    raise exception 'guest name, email and phone are required';
  end if;
  if length(p_guest_name) > 120 or length(v_email) > 320 or length(p_guest_phone) > 20 or length(coalesce(p_requests, '')) > 1000 then
    raise exception 'details too long';
  end if;
  -- Guest checkout is open to anyone, so cap how fast one email can hold rooms.
  if (select count(*) from bookings where lower(guest_email) = v_email and created_at > now() - interval '1 day') >= 5 then
    raise exception 'too many bookings today for this email';
  end if;

  select r.* into v_room from room_types r join properties p on p.id = r.property_id
  where p.slug = p_hotel and r.code = p_room for update of r;
  if not found then raise exception 'unknown room' using errcode = 'P0002'; end if;
  if not private.property_is_live(v_room.property_id) then raise exception 'room not available'; end if;
  if p_guests < 1 or p_guests > v_room.sleeps then raise exception 'too many guests for this room'; end if;

  -- GST per night: 12% up to ₹7,500, 18% above. Zero commission.
  d := p_check_in;
  while d < p_check_out loop
    if private.rooms_left(v_room.id, d) < 1 then raise exception 'sold out on %', d; end if;
    v_rate := private.nightly_rate(v_room.id, d);
    v_room_total := v_room_total + v_rate;
    v_taxes := v_taxes + round(v_rate * case when v_rate > 7500 then 0.18 else 0.12 end);
    d := d + 1;
  end loop;

  insert into bookings (passport_code, customer_id, property_id, room_type_id, check_in, check_out, guests, nights,
                        room_total, taxes, total, guest_name, guest_email, guest_phone, requests, payment_mode)
  values (private.generate_passport_code(), auth.uid(), v_room.property_id, v_room.id, p_check_in, p_check_out, p_guests, v_nights,
          v_room_total, v_taxes, v_room_total + v_taxes, trim(p_guest_name), v_email,
          trim(p_guest_phone), nullif(trim(p_requests), ''), 'pay_at_hotel')
  returning * into v_row;
  return v_row;
end $$;

create function public.join_membership(p_code text, p_payment_ref text) returns memberships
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

  v_email := lower(coalesce(v_booking.guest_email, (select email from profiles where id = v_booking.customer_id)));
  if v_email is null then raise exception 'this booking has no email'; end if;
  -- Renewals start where the last year ends; a new membership starts today.
  select greatest(private.india_today(), max(until)) into v_from from memberships where email = v_email;
  v_from := coalesce(v_from, private.india_today());

  insert into memberships (customer_id, email, until, amount, method, payment_ref)
  values (coalesce(v_booking.customer_id, auth.uid()), v_email, v_from + 365, 99, 'upi', p_payment_ref)
  returning * into v_row;
  return v_row;
end $$;

revoke execute on function public.book_stay(text, text, date, date, int, text, text, text, text), public.join_membership(text, text) from public;
grant execute on function public.book_stay(text, text, date, date, int, text, text, text, text), public.join_membership(text, text) to anon, authenticated;
