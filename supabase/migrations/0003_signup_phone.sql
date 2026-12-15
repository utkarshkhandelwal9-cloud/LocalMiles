-- Signup forms send the mobile number in user metadata (email signups have no auth phone).
-- Keep the profile phone from either source. Role rules are unchanged: never 'admin' from signup.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare
  wanted text := coalesce(new.raw_user_meta_data ->> 'role', 'customer');
  wanted_track text := new.raw_user_meta_data ->> 'track';
  v_name text := left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120);
  v_phone text := left(coalesce(new.phone, new.raw_user_meta_data ->> 'phone'), 20);
begin
  if wanted = 'vendor' and wanted_track in ('stays', 'business') then
    insert into profiles (id, role, track, full_name, email, phone)
    values (new.id, 'vendor', wanted_track::vendor_track, v_name, new.email, v_phone);
  else
    insert into profiles (id, role, full_name, email, phone)
    values (new.id, 'customer', v_name, new.email, v_phone);
  end if;
  return new;
end $$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;
