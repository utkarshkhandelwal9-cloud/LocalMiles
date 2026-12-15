-- 0009: only towns marked is_launched take bookings (Rishikesh for the pilot). Others show as "coming soon".
create function private.guard_booking_launched() returns trigger
language plpgsql security definer set search_path = public, private as $$
begin
  if not exists (select 1 from properties p join destinations d on d.slug = p.destination_slug
                 where p.id = new.property_id and d.is_launched) then
    raise exception 'bookings are not open in this town yet';
  end if;
  return new;
end $$;
revoke execute on function private.guard_booking_launched() from public, anon, authenticated;
create trigger bookings_launched_only before insert on bookings for each row execute function private.guard_booking_launched();
