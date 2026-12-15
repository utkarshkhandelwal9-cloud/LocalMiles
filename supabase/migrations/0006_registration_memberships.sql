-- 0006: self-registration with listing details, and the ₹99 yearly membership.
--
-- Signing up as a hotel or a local business also files the listing for review, inside the same
-- database step as the account, so it works whether or not the email must be confirmed first.
-- Listings always start "in_review"; only an admin can make them live.

alter table properties add column maps_url text;
alter table businesses add column maps_url text;

-- ───────────────────────── Memberships ─────────────────────────
-- One payment covers every trip that starts on or before `until`. Keyed by email as well as account,
-- so a booking made before signing up is still covered.
create table memberships (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references profiles on delete set null,
  email text not null check (email = lower(email) and length(email) <= 320),
  started_at timestamptz not null default now(),
  until date not null,
  amount int not null check (amount >= 0),
  method text not null check (method in ('upi', 'intro', 'admin')),
  payment_ref text unique,
  created_at timestamptz not null default now()
);
create index memberships_email on memberships (email, until);
create index memberships_customer on memberships (customer_id, until);

create function private.auth_email() returns text
language sql stable security definer set search_path = public, private as $$
  select lower(email) from profiles where id = auth.uid()
$$;

alter table memberships enable row level security;
-- No insert/update policies: a membership is only created after a verified payment (server) or by an admin.
create policy "memberships: own, admin read" on memberships for select
  using (customer_id = auth.uid() or email = private.auth_email() or private.is_admin());

-- Does the guest behind this booking have a membership covering the day the trip starts?
create function private.booking_unlocked(p_booking bookings) returns boolean
language sql stable security definer set search_path = public, private as $$
  select exists (
    select 1 from memberships m
    where m.until >= p_booking.check_in
      and (m.customer_id = p_booking.customer_id
           or m.email = lower(p_booking.guest_email)
           or m.email = (select lower(email) from profiles where id = p_booking.customer_id))
  )
$$;

-- Passport status for a business: now also "locked" until the guest has a membership.
create or replace function private.passport_status_at(p_biz businesses, p_booking bookings) returns text
language sql stable security definer set search_path = public, private as $$
  select case
    when p_booking.status = 'cancelled' then 'cancelled'
    when (select destination_slug from properties where id = p_booking.property_id) <> p_biz.destination_slug then 'wrong_destination'
    when not private.booking_unlocked(p_booking) then 'locked'
    when private.india_today() < p_booking.check_in then 'not_started'
    when private.india_today() > p_booking.check_out or p_booking.status = 'checked_out' then 'ended'
    else 'valid' end
$$;

-- ───────────────────────── Registration ─────────────────────────
create function private.slugify(p_name text) returns text
language sql immutable set search_path = public, private as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g')), ''), 'listing')
$$;

create function private.unique_slug(p_name text, p_table text) returns text
language plpgsql volatile security definer set search_path = public, private, extensions as $$
declare
  v_base text := left(private.slugify(p_name), 50);
  v_slug text := v_base;
  v_taken boolean;
begin
  loop
    execute format('select exists (select 1 from %I where slug = $1)', p_table) using v_slug into v_taken;
    exit when not v_taken;
    v_slug := v_base || '-' || substr(encode(gen_random_bytes(3), 'hex'), 1, 4);
  end loop;
  return v_slug;
end $$;

-- Clean a piece of signup text: trimmed, length-limited, null when empty.
create function private.meta_text(p_meta jsonb, p_key text, p_max int) returns text
language sql immutable set search_path = public, private as $$
  select nullif(left(trim(coalesce(p_meta ->> p_key, '')), p_max), '')
$$;

create function private.meta_int(p_meta jsonb, p_key text) returns int
language sql immutable set search_path = public, private as $$
  select case when (p_meta ->> p_key) ~ '^[0-9]{1,7}$' then (p_meta ->> p_key)::int end
$$;

-- Files the hotel or business a vendor described at signup. Bad or missing details skip the listing
-- (the account is still created and the vendor can finish it from the dashboard) rather than failing signup.
create function private.create_signup_listing(p_profile profiles, p_meta jsonb) returns void
language plpgsql security definer set search_path = public, private as $$
declare
  l jsonb := p_meta -> 'listing';
  v_name text := private.meta_text(l, 'name', 120);
  v_dest text := private.meta_text(l, 'destination', 60);
  v_type text := private.meta_text(l, 'type', 40);
  v_rooms int := private.meta_int(l, 'rooms');
  v_price int := private.meta_int(l, 'price');
  v_property uuid;
begin
  if l is null or jsonb_typeof(l) <> 'object' or v_name is null or v_type is null
     or not exists (select 1 from destinations where slug = v_dest) then
    return;
  end if;

  if p_profile.track = 'stays' then
    insert into properties (owner_id, slug, name, type, destination_slug, area, address, maps_url, summary,
                            check_in, check_out, contact_email, contact_phone)
    values (p_profile.id, private.unique_slug(v_name, 'properties'), v_name, v_type, v_dest,
            coalesce(private.meta_text(l, 'area', 120), ''), coalesce(private.meta_text(l, 'address', 300), ''),
            private.meta_text(l, 'maps_url', 500), coalesce(private.meta_text(l, 'description', 1000), ''),
            coalesce(private.meta_text(l, 'check_in', 12), '14:00'), coalesce(private.meta_text(l, 'check_out', 12), '11:00'),
            p_profile.email, p_profile.phone)
    returning id into v_property;
    if v_rooms between 1 and 500 and v_price between 300 and 1000000 then
      insert into room_types (property_id, code, name, sleeps, bed, base_price, units)
      values (v_property, 'standard',
              case when v_type = 'Hostel' then 'Dorm bed' else 'Standard Room' end,
              case when v_type = 'Hostel' then 1 else 2 end,
              case when v_type = 'Hostel' then 'Bunk bed' else 'Double bed' end,
              v_price, v_rooms);
    end if;
  elsif p_profile.track = 'business' then
    insert into businesses (owner_id, slug, name, type, destination_slug, area, address, maps_url, description, hours,
                            contact_email, contact_phone)
    values (p_profile.id, private.unique_slug(v_name, 'businesses'), v_name, v_type, v_dest,
            coalesce(private.meta_text(l, 'area', 120), ''), coalesce(private.meta_text(l, 'address', 300), ''),
            private.meta_text(l, 'maps_url', 500), coalesce(private.meta_text(l, 'description', 1000), ''),
            coalesce(private.meta_text(l, 'hours', 120), ''), p_profile.email, p_profile.phone);
  end if;
end $$;

-- New auth user → profile (+ listing for vendors). Role rules are unchanged: never 'admin' from signup.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare
  wanted text := coalesce(new.raw_user_meta_data ->> 'role', 'customer');
  wanted_track text := new.raw_user_meta_data ->> 'track';
  v_name text := left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120);
  v_phone text := left(coalesce(new.phone, new.raw_user_meta_data ->> 'phone'), 20);
  v_profile profiles;
begin
  if wanted = 'vendor' and wanted_track in ('stays', 'business') then
    insert into profiles (id, role, track, full_name, email, phone)
    values (new.id, 'vendor', wanted_track::vendor_track, v_name, new.email, v_phone)
    returning * into v_profile;
    perform private.create_signup_listing(v_profile, new.raw_user_meta_data);
  else
    insert into profiles (id, role, full_name, email, phone)
    values (new.id, 'customer', v_name, new.email, v_phone);
  end if;
  return new;
end $$;

revoke execute on function
  private.auth_email(), private.booking_unlocked(public.bookings), private.slugify(text), private.unique_slug(text, text),
  private.meta_text(jsonb, text, int), private.meta_int(jsonb, text), private.create_signup_listing(public.profiles, jsonb),
  private.handle_new_user()
from public, anon, authenticated;
-- Row-level security policies run as the signed-in user, so the membership read policy needs this one.
grant execute on function private.auth_email() to anon, authenticated;
