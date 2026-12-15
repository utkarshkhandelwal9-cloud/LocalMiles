-- BeyondTravel: initial schema.
-- Run in the Supabase SQL editor (or `supabase db push`). See docs/SPEC.md for the rules this enforces.
-- Security model: row-level security on every table. Writes that need cross-table checks
-- (bookings, redemptions, location approval) go through SECURITY DEFINER functions only.

-- Supabase installs pgcrypto in the `extensions` schema.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ───────────────────────── Types ─────────────────────────
create type user_role as enum ('customer', 'vendor', 'admin');
create type vendor_track as enum ('stays', 'business');
create type listing_status as enum ('in_review', 'live', 'suspended');
create type booking_status as enum ('confirmed', 'checked_in', 'checked_out', 'cancelled');
create type payment_mode as enum ('pay_at_hotel', 'online');
create type payment_status as enum ('unpaid', 'paid', 'refunded');
create type offer_kind as enum ('percent', 'complimentary', 'special_price', 'custom');
create type location_status as enum ('unset', 'pending', 'approved', 'rejected');
create type geo_event_kind as enum ('view', 'notification');

-- ───────────────────────── Profiles ─────────────────────────
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role user_role not null default 'customer',
  track vendor_track,
  full_name text not null default '',
  email text,
  phone text,
  nearby_alerts boolean not null default false,
  created_at timestamptz not null default now(),
  constraint vendor_has_track check ((role = 'vendor') = (track is not null))
);

-- Role helpers. SECURITY DEFINER so policies can call them without recursive RLS.
create function auth_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from profiles where id = auth.uid()), false)
$$;

create function auth_track() returns vendor_track
language sql stable security definer set search_path = public as $$
  select track from profiles where id = auth.uid() and role = 'vendor'
$$;

-- True for trusted contexts: the SQL editor, the service role, SECURITY DEFINER functions, or an admin user.
-- Guard triggers use this so app users (anon/authenticated) can't bypass the rules, while server-side code can.
create function is_privileged() returns boolean
language sql stable as $$
  select current_user not in ('anon', 'authenticated') or is_admin()
$$;

-- New auth user → profile. Signup metadata may ask for 'customer' or 'vendor' (+ track); never 'admin'.
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  wanted text := coalesce(new.raw_user_meta_data ->> 'role', 'customer');
  wanted_track text := new.raw_user_meta_data ->> 'track';
begin
  if wanted = 'vendor' and wanted_track in ('stays', 'business') then
    insert into profiles (id, role, track, full_name, email, phone)
    values (new.id, 'vendor', wanted_track::vendor_track,
            coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email, new.phone);
  else
    insert into profiles (id, role, full_name, email, phone)
    values (new.id, 'customer', coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email, new.phone);
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Users may edit their name/phone/alerts, never their role or track.
create function guard_profile_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if not is_privileged() and (new.role is distinct from old.role or new.track is distinct from old.track) then
    raise exception 'role and track can only be changed by an admin';
  end if;
  return new;
end $$;

create trigger profiles_guard before update on profiles
  for each row execute function guard_profile_update();

alter table profiles enable row level security;
create policy "own profile: read" on profiles for select using (id = auth.uid() or is_admin());
create policy "own profile: update" on profiles for update using (id = auth.uid() or is_admin());

-- ───────────────────────── Catalogue ─────────────────────────
create table destinations (
  slug text primary key,
  name text not null,
  region text not null,
  tagline text not null default '',
  description text not null default '',
  vibes text[] not null default '{}',
  hero_image text,
  gallery text[] not null default '{}',
  best_time text not null default '',
  highlights text[] not null default '{}',
  is_launched boolean not null default false
);

alter table destinations enable row level security;
create policy "destinations: public read" on destinations for select using (true);
create policy "destinations: admin write" on destinations for all using (is_admin()) with check (is_admin());

-- ───────────────────────── Hotels & Stays ─────────────────────────
create table properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete restrict,
  slug text not null unique,
  name text not null,
  type text not null,
  destination_slug text not null references destinations,
  area text not null default '',
  address text not null default '',
  summary text not null default '',
  description text[] not null default '{}',
  check_in text not null default '14:00',
  check_out text not null default '11:00',
  contact_email text,
  contact_phone text,
  amenities text[] not null default '{}',
  highlights text[] not null default '{}',
  policies text[] not null default '{}',
  photos text[] not null default '{}',
  lat double precision,
  lng double precision,
  rating numeric(2,1),
  review_count int not null default 0,
  status listing_status not null default 'in_review',
  created_at timestamptz not null default now()
);
create unique index one_property_per_owner on properties (owner_id);

create table room_types (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties on delete cascade,
  name text not null,
  sleeps int not null check (sleeps between 1 and 20),
  bed text not null default '',
  size text not null default '',
  base_price int not null check (base_price > 0),
  units int not null check (units >= 0),
  features text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table room_inventory (
  room_type_id uuid not null references room_types on delete cascade,
  day date not null,
  open_units int not null check (open_units >= 0),
  primary key (room_type_id, day)
);

create table room_rates (
  room_type_id uuid not null references room_types on delete cascade,
  day date not null,
  price int not null check (price > 0),
  primary key (room_type_id, day)
);

create function owns_property(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from properties where id = p and owner_id = auth.uid())
$$;

create function room_property(r uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select property_id from room_types where id = r
$$;

create function property_is_live(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from properties where id = p and status = 'live')
$$;

-- Owners may not promote their own listing to live.
create function guard_listing_status() returns trigger
language plpgsql set search_path = public as $$
begin
  if not is_privileged() then
    if tg_op = 'INSERT' then
      new.status := 'in_review';
    elsif new.status is distinct from old.status and not (old.status = 'live' and new.status = 'in_review') then
      raise exception 'only an admin can change listing status';
    end if;
  end if;
  return new;
end $$;

create trigger properties_guard before insert or update on properties
  for each row execute function guard_listing_status();

alter table properties enable row level security;
create policy "properties: public read live" on properties for select
  using (status = 'live' or owner_id = auth.uid() or is_admin());
create policy "properties: stays vendor creates own" on properties for insert
  with check (owner_id = auth.uid() and auth_track() = 'stays');
create policy "properties: owner updates" on properties for update
  using (owner_id = auth.uid() or is_admin()) with check (owner_id = auth.uid() or is_admin());
create policy "properties: admin deletes" on properties for delete using (is_admin());

alter table room_types enable row level security;
create policy "rooms: read" on room_types for select
  using (property_is_live(property_id) or owns_property(property_id) or is_admin());
create policy "rooms: owner writes" on room_types for all
  using (owns_property(property_id)) with check (owns_property(property_id));

alter table room_inventory enable row level security;
create policy "inventory: read" on room_inventory for select
  using (property_is_live(room_property(room_type_id)) or owns_property(room_property(room_type_id)) or is_admin());
create policy "inventory: owner writes" on room_inventory for all
  using (owns_property(room_property(room_type_id))) with check (owns_property(room_property(room_type_id)));

alter table room_rates enable row level security;
create policy "rates: read" on room_rates for select
  using (property_is_live(room_property(room_type_id)) or owns_property(room_property(room_type_id)) or is_admin());
create policy "rates: owner writes" on room_rates for all
  using (owns_property(room_property(room_type_id))) with check (owns_property(room_property(room_type_id)));

-- ───────────────────────── Bookings & passports ─────────────────────────
create table bookings (
  id uuid primary key default gen_random_uuid(),
  passport_code char(8) not null unique check (passport_code ~ '^[A-Z0-9]{8}$'),
  customer_id uuid not null references profiles on delete restrict,
  property_id uuid not null references properties on delete restrict,
  room_type_id uuid not null references room_types on delete restrict,
  check_in date not null,
  check_out date not null,
  guests int not null check (guests between 1 and 20),
  nights int not null check (nights between 1 and 30),
  room_total int not null,
  taxes int not null,
  total int not null,
  guest_name text not null,
  guest_email text,
  guest_phone text not null,
  requests text,
  status booking_status not null default 'confirmed',
  payment_mode payment_mode not null default 'pay_at_hotel',
  payment_status payment_status not null default 'unpaid',
  created_at timestamptz not null default now(),
  check (check_out > check_in)
);
create index bookings_property_dates on bookings (property_id, check_in, check_out);
create index bookings_customer on bookings (customer_id);

alter table bookings enable row level security;
-- No insert/delete policies: bookings are created only by create_booking().
create policy "bookings: traveller, hotel owner, admin read" on bookings for select
  using (customer_id = auth.uid() or owns_property(property_id) or is_admin());
create policy "bookings: hotel owner / admin update" on bookings for update
  using (owns_property(property_id) or is_admin());

-- Hotels may only change the status of a booking; the money and dates are fixed.
create function guard_booking_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if not is_privileged() and (
    new.passport_code, new.customer_id, new.property_id, new.room_type_id, new.check_in, new.check_out,
    new.guests, new.nights, new.room_total, new.taxes, new.total, new.guest_name, new.guest_email, new.guest_phone
  ) is distinct from (
    old.passport_code, old.customer_id, old.property_id, old.room_type_id, old.check_in, old.check_out,
    old.guests, old.nights, old.room_total, old.taxes, old.total, old.guest_name, old.guest_email, old.guest_phone
  ) then
    raise exception 'only the booking status can be changed';
  end if;
  return new;
end $$;

create trigger bookings_guard before update on bookings
  for each row execute function guard_booking_update();

create function generate_passport_code() returns text
language plpgsql volatile set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
  bytes bytea;
begin
  loop
    bytes := gen_random_bytes(8);
    code := '';
    for i in 0..7 loop
      code := code || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
    end loop;
    exit when code ~ '[A-Z]' and code ~ '[0-9]'
      and not exists (select 1 from bookings where passport_code = code);
  end loop;
  return code;
end $$;

-- Rooms of a type still bookable on a day: open units (default: all units) minus active bookings.
create function rooms_left(p_room uuid, p_day date) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select open_units from room_inventory where room_type_id = p_room and day = p_day),
                  (select units from room_types where id = p_room))
       - (select count(*)::int from bookings
          where room_type_id = p_room and status <> 'cancelled'
            and check_in <= p_day and check_out > p_day)
$$;

create function nightly_rate(p_room uuid, p_day date) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select price from room_rates where room_type_id = p_room and day = p_day),
                  (select base_price from room_types where id = p_room))
$$;

-- Creates a booking for the signed-in traveller after checking availability and pricing on the server.
create function create_booking(
  p_room uuid, p_check_in date, p_check_out date, p_guests int,
  p_guest_name text, p_guest_email text, p_guest_phone text, p_requests text default null,
  p_payment_mode payment_mode default 'pay_at_hotel'
) returns bookings
language plpgsql security definer set search_path = public as $$
declare
  v_room room_types;
  v_nights int := p_check_out - p_check_in;
  v_room_total int := 0;
  v_rate int;
  v_taxes int := 0;
  v_row bookings;
  d date;
begin
  if auth.uid() is null then raise exception 'sign in to book'; end if;
  if auth_role() <> 'customer' then raise exception 'only traveller accounts can book'; end if;
  if p_check_in < current_date then raise exception 'check-in is in the past'; end if;
  if v_nights < 1 or v_nights > 30 then raise exception 'stay must be 1 to 30 nights'; end if;
  if p_payment_mode = 'online' then raise exception 'online payment is not available yet'; end if;
  if coalesce(trim(p_guest_name), '') = '' or coalesce(trim(p_guest_phone), '') = '' then
    raise exception 'guest name and phone are required';
  end if;

  select * into v_room from room_types where id = p_room for update;
  if not found or not property_is_live(v_room.property_id) then raise exception 'room not available'; end if;
  if p_guests < 1 or p_guests > v_room.sleeps then raise exception 'too many guests for this room'; end if;

  -- GST per night: 12% up to ₹7,500, 18% above. Zero commission.
  d := p_check_in;
  while d < p_check_out loop
    if rooms_left(p_room, d) < 1 then raise exception 'sold out on %', d; end if;
    v_rate := nightly_rate(p_room, d);
    v_room_total := v_room_total + v_rate;
    v_taxes := v_taxes + round(v_rate * case when v_rate > 7500 then 0.18 else 0.12 end);
    d := d + 1;
  end loop;

  insert into bookings (passport_code, customer_id, property_id, room_type_id, check_in, check_out, guests, nights,
                        room_total, taxes, total, guest_name, guest_email, guest_phone, requests, payment_mode)
  values (generate_passport_code(), auth.uid(), v_room.property_id, p_room, p_check_in, p_check_out, p_guests, v_nights,
          v_room_total, v_taxes, v_room_total + v_taxes, trim(p_guest_name), nullif(trim(p_guest_email), ''),
          trim(p_guest_phone), nullif(trim(p_requests), ''), p_payment_mode)
  returning * into v_row;
  return v_row;
end $$;

create function passport_state(b bookings) returns text
language sql stable as $$
  select case
    when b.status = 'cancelled' then 'deactivated'
    when current_date < b.check_in then 'upcoming'
    when current_date > b.check_out or b.status = 'checked_out' then 'completed'
    else 'active' end
$$;

-- Public passport lookup: no guest details.
create function lookup_passport(p_code text) returns table (
  code text, status text, property_name text, destination_slug text, check_in date, check_out date
)
language sql stable security definer set search_path = public as $$
  select b.passport_code, passport_state(b), p.name, p.destination_slug, b.check_in, b.check_out
  from bookings b join properties p on p.id = b.property_id
  where b.passport_code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'))
$$;

-- ───────────────────────── Activities & Businesses ─────────────────────────
create table businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete restrict,
  slug text not null unique,
  name text not null,
  type text not null,
  destination_slug text not null references destinations,
  area text not null default '',
  address text not null default '',
  description text not null default '',
  hours text not null default '',
  contact_email text,
  contact_phone text,
  image text,
  status listing_status not null default 'in_review',
  -- Approved location (public). Only admins set it, via review_location(); submissions live in business_locations.
  lat double precision,
  lng double precision,
  zone_ids uuid[] not null default '{}',
  radius_m int not null default 500,
  notify_nearby boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index one_business_per_owner on businesses (owner_id);

create trigger businesses_guard before insert or update on businesses
  for each row execute function guard_listing_status();

-- Owners can't move their own public pin; only review_location() (admin) sets it.
create function guard_business_public_location() returns trigger
language plpgsql set search_path = public as $$
begin
  if not is_privileged() then
    if tg_op = 'INSERT' then
      new.lat := null; new.lng := null;
    elsif (new.lat, new.lng) is distinct from (old.lat, old.lng) then
      raise exception 'only an admin can approve a location';
    end if;
  end if;
  return new;
end $$;

create trigger businesses_location_guard before insert or update on businesses
  for each row execute function guard_business_public_location();

create function owns_business(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from businesses where id = b and owner_id = auth.uid())
$$;

create function business_is_live(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from businesses where id = b and status = 'live')
$$;

alter table businesses enable row level security;
create policy "businesses: public read live" on businesses for select
  using (status = 'live' or owner_id = auth.uid() or is_admin());
create policy "businesses: business vendor creates own" on businesses for insert
  with check (owner_id = auth.uid() and auth_track() = 'business');
create policy "businesses: owner updates" on businesses for update
  using (owner_id = auth.uid() or is_admin()) with check (owner_id = auth.uid() or is_admin());
create policy "businesses: admin deletes" on businesses for delete using (is_admin());

-- Submitted pins and review notes are private to the owner and admins.
create table business_locations (
  business_id uuid primary key references businesses on delete cascade,
  submitted_lat double precision not null,
  submitted_lng double precision not null,
  status location_status not null default 'pending',
  note text,
  submitted_at timestamptz not null default now()
);

create function guard_location_submission() returns trigger
language plpgsql set search_path = public as $$
begin
  if is_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.note := null; new.submitted_at := now();
  elsif (new.submitted_lat, new.submitted_lng) is distinct from (old.submitted_lat, old.submitted_lng) then
    -- Moving the pin sends it back for review.
    new.status := 'pending'; new.note := null; new.submitted_at := now();
  elsif (new.status, new.note) is distinct from (old.status, old.note) then
    raise exception 'only an admin can review a location';
  end if;
  return new;
end $$;

create trigger business_locations_guard before insert or update on business_locations
  for each row execute function guard_location_submission();

alter table business_locations enable row level security;
create policy "locations: owner, admin read" on business_locations for select
  using (owns_business(business_id) or is_admin());
create policy "locations: owner submits" on business_locations for insert
  with check (owns_business(business_id));
create policy "locations: owner, admin update" on business_locations for update
  using (owns_business(business_id) or is_admin()) with check (owns_business(business_id) or is_admin());

create table offers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  kind offer_kind not null,
  title text not null,
  description text not null default '',
  terms text not null default '',
  min_bill int check (min_bill is null or min_bill > 0),
  valid_from date not null,
  valid_until date not null,
  active boolean not null default true,
  per_passport_limit int check (per_passport_limit is null or per_passport_limit > 0),
  total_limit int check (total_limit is null or total_limit > 0),
  zone_ids uuid[] not null default '{}',
  -- Set by admins only (see guard below).
  platform_eligible boolean not null default true,
  created_at timestamptz not null default now(),
  check (valid_until >= valid_from)
);

create function guard_offer_eligibility() returns trigger
language plpgsql set search_path = public as $$
begin
  if not is_privileged() then
    if tg_op = 'INSERT' then new.platform_eligible := true;
    elsif new.platform_eligible is distinct from old.platform_eligible then
      raise exception 'only an admin can change offer eligibility';
    end if;
  end if;
  return new;
end $$;

create trigger offers_guard before insert or update on offers
  for each row execute function guard_offer_eligibility();

alter table offers enable row level security;
create policy "offers: public read live" on offers for select using (
  (active and platform_eligible and valid_until >= current_date and business_is_live(business_id))
  or owns_business(business_id) or is_admin()
);
create policy "offers: owner writes" on offers for all
  using (owns_business(business_id)) with check (owns_business(business_id));
create policy "offers: admin updates" on offers for update using (is_admin());

create table redemptions (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references offers on delete restrict,
  business_id uuid not null references businesses on delete restrict,
  booking_id uuid not null references bookings on delete restrict,
  passport_code char(8) not null,
  zone_id uuid,
  bill_amount int,
  redeemed_by uuid not null references profiles,
  redeemed_at timestamptz not null default now()
);
create index redemptions_offer on redemptions (offer_id);
create index redemptions_booking on redemptions (booking_id);

alter table redemptions enable row level security;
-- No insert policy: redemptions are created only by redeem_offer().
create policy "redemptions: business, traveller, admin read" on redemptions for select using (
  owns_business(business_id) or is_admin()
  or exists (select 1 from bookings b where b.id = booking_id and b.customer_id = auth.uid())
);

-- Brute-force protection for passport checks.
create table passport_checks (
  id bigserial primary key,
  user_id uuid not null,
  checked_at timestamptz not null default now()
);
create index passport_checks_user on passport_checks (user_id, checked_at);
alter table passport_checks enable row level security; -- no policies: functions only

-- ───────────────────────── Geofencing (admin) ─────────────────────────
create table geo_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  destination_slug text not null references destinations,
  center_lat double precision not null,
  center_lng double precision not null,
  radius_m int not null check (radius_m > 0),
  max_vendor_radius_m int not null check (max_vendor_radius_m > 0),
  active boolean not null default true
);

create table platform_settings (
  id boolean primary key default true check (id),
  min_radius_m int not null default 100,
  max_radius_m int not null default 2000,
  default_radius_m int not null default 500,
  alerts_enabled boolean not null default true,
  max_alerts_per_day int not null default 3,
  quiet_start int not null default 22 check (quiet_start between 0 and 23),
  quiet_end int not null default 7 check (quiet_end between 0 and 23),
  cooldown_hours int not null default 12
);
insert into platform_settings default values;

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  message text not null,
  zone_ids uuid[] not null default '{}',
  start_date date not null,
  end_date date not null,
  active boolean not null default true
);

create table geo_events (
  id bigserial primary key,
  offer_id uuid not null references offers on delete cascade,
  zone_id uuid references geo_zones on delete set null,
  kind geo_event_kind not null,
  customer_id uuid references profiles on delete set null,
  at timestamptz not null default now()
);
create index geo_events_offer on geo_events (offer_id, kind);

alter table geo_zones enable row level security;
create policy "zones: read" on geo_zones for select using (active or is_admin());
create policy "zones: admin writes" on geo_zones for all using (is_admin()) with check (is_admin());

alter table platform_settings enable row level security;
create policy "settings: read" on platform_settings for select using (true);
create policy "settings: admin writes" on platform_settings for update using (is_admin());

alter table campaigns enable row level security;
create policy "campaigns: read active" on campaigns for select
  using ((active and current_date between start_date and end_date) or is_admin());
create policy "campaigns: admin writes" on campaigns for all using (is_admin()) with check (is_admin());

alter table geo_events enable row level security;
create policy "geo events: business owner, admin read" on geo_events for select using (
  is_admin() or exists (select 1 from offers o where o.id = offer_id and owns_business(o.business_id))
);
create policy "geo events: travellers record own" on geo_events for insert
  with check (customer_id = auth.uid());

-- Keep business radius and zones within admin limits.
create function guard_business_geo_limits() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  s platform_settings;
  zone_cap int;
begin
  select * into s from platform_settings;
  select min(max_vendor_radius_m) into zone_cap from geo_zones where id = any(new.zone_ids);
  if exists (select 1 from unnest(new.zone_ids) z where not exists (select 1 from geo_zones g where g.id = z and g.active)) then
    raise exception 'unknown or inactive zone';
  end if;
  if new.radius_m < s.min_radius_m or new.radius_m > least(s.max_radius_m, coalesce(zone_cap, s.max_radius_m)) then
    raise exception 'radius must be between % and % m', s.min_radius_m, least(s.max_radius_m, coalesce(zone_cap, s.max_radius_m));
  end if;
  return new;
end $$;

create trigger businesses_geo_limits before insert or update of zone_ids, radius_m on businesses
  for each row execute function guard_business_geo_limits();

-- ───────────────────────── Verify & redeem ─────────────────────────
create function check_rate_limit() returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from passport_checks where user_id = auth.uid() and checked_at > now() - interval '10 minutes') >= 30 then
    raise exception 'too many passport checks, try again in a few minutes';
  end if;
  insert into passport_checks (user_id) values (auth.uid());
end $$;

-- For the signed-in business vendor: is this passport valid here, and which of MY offers can it use?
create function verify_passport(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_biz businesses;
  v_booking bookings;
  v_prop properties;
  v_status text;
  v_offers jsonb;
begin
  select * into v_biz from businesses where owner_id = auth.uid();
  if not found then raise exception 'only business vendors can verify passports'; end if;
  if v_biz.status <> 'live' then raise exception 'your business must be approved before verifying passports'; end if;
  perform check_rate_limit();

  if v_code !~ '^[A-Z0-9]{8}$' then return jsonb_build_object('status', 'invalid_format'); end if;
  select * into v_booking from bookings where passport_code = v_code;
  if not found then return jsonb_build_object('status', 'not_found', 'code', v_code); end if;
  select * into v_prop from properties where id = v_booking.property_id;

  v_status := case
    when v_booking.status = 'cancelled' then 'cancelled'
    when v_prop.destination_slug <> v_biz.destination_slug then 'wrong_destination'
    when current_date < v_booking.check_in then 'not_started'
    when current_date > v_booking.check_out or v_booking.status = 'checked_out' then 'ended'
    else 'valid' end;

  if v_status = 'valid' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id, 'title', o.title, 'kind', o.kind, 'min_bill', o.min_bill, 'terms', o.terms,
      'available', a.reason is null, 'reason', a.reason) order by o.created_at), '[]')
    into v_offers
    from offers o
    cross join lateral (select case
      when not o.active then 'Paused'
      when not o.platform_eligible then 'Not eligible on the platform'
      when current_date < o.valid_from then 'Not started yet'
      when current_date > o.valid_until then 'Expired'
      when o.total_limit is not null and (select count(*) from redemptions r where r.offer_id = o.id) >= o.total_limit then 'Total limit reached'
      when o.per_passport_limit is not null and (select count(*) from redemptions r where r.offer_id = o.id and r.booking_id = v_booking.id) >= o.per_passport_limit then 'Already used with this passport'
      end as reason) a
    where o.business_id = v_biz.id;
  end if;

  return jsonb_build_object(
    'status', v_status, 'code', v_code,
    'guest_first_name', split_part(v_booking.guest_name, ' ', 1),
    'hotel_name', v_prop.name,
    'check_in', v_booking.check_in, 'check_out', v_booking.check_out,
    'offers', coalesce(v_offers, '[]'::jsonb));
end $$;

create function redeem_offer(p_code text, p_offer uuid, p_bill_amount int default null) returns redemptions
language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_offer offers;
  v_biz businesses;
  v_booking bookings;
  v_prop properties;
  v_zone uuid;
  v_row redemptions;
begin
  select * into v_offer from offers where id = p_offer for update;
  if not found then raise exception 'offer not found'; end if;
  select * into v_biz from businesses where id = v_offer.business_id;
  if v_biz.owner_id <> auth.uid() then raise exception 'you can only redeem your own offers'; end if;
  if v_biz.status <> 'live' then raise exception 'your business must be approved before redeeming offers'; end if;

  select * into v_booking from bookings where passport_code = v_code;
  if not found then raise exception 'passport not found'; end if;
  select * into v_prop from properties where id = v_booking.property_id;

  if v_booking.status in ('cancelled', 'checked_out') or current_date < v_booking.check_in or current_date > v_booking.check_out then
    raise exception 'passport is not active today';
  end if;
  if v_prop.destination_slug <> v_biz.destination_slug then raise exception 'passport is for another destination'; end if;
  if not v_offer.active or not v_offer.platform_eligible or current_date not between v_offer.valid_from and v_offer.valid_until then
    raise exception 'offer is not available';
  end if;
  if v_offer.min_bill is not null and coalesce(p_bill_amount, 0) < v_offer.min_bill then
    raise exception 'bill must be at least ₹%', v_offer.min_bill;
  end if;
  if v_offer.total_limit is not null and (select count(*) from redemptions where offer_id = v_offer.id) >= v_offer.total_limit then
    raise exception 'offer limit reached';
  end if;
  if v_offer.per_passport_limit is not null
     and (select count(*) from redemptions where offer_id = v_offer.id and booking_id = v_booking.id) >= v_offer.per_passport_limit then
    raise exception 'already used with this passport';
  end if;

  -- Zone of the guest's hotel, for analytics.
  select g.id into v_zone from geo_zones g
  where g.active and v_prop.lat is not null
    and 2 * 6371000 * asin(sqrt(power(sin(radians(v_prop.lat - g.center_lat) / 2), 2)
        + cos(radians(g.center_lat)) * cos(radians(v_prop.lat)) * power(sin(radians(v_prop.lng - g.center_lng) / 2), 2))) <= g.radius_m
  order by g.radius_m limit 1;

  insert into redemptions (offer_id, business_id, booking_id, passport_code, zone_id, bill_amount, redeemed_by)
  values (v_offer.id, v_biz.id, v_booking.id, v_code, v_zone, p_bill_amount, auth.uid())
  returning * into v_row;
  return v_row;
end $$;

-- ───────────────────────── Admin: location approval ─────────────────────────
create function review_location(p_business uuid, p_approve boolean, p_note text default null) returns business_locations
language plpgsql security definer set search_path = public as $$
declare v_row business_locations;
begin
  if not is_admin() then raise exception 'admins only'; end if;
  update business_locations set
    status = case when p_approve then 'approved'::location_status else 'rejected'::location_status end,
    note = p_note
  where business_id = p_business and status = 'pending'
  returning * into v_row;
  if not found then raise exception 'no pending location for this business'; end if;
  if p_approve then
    update businesses set lat = v_row.submitted_lat, lng = v_row.submitted_lng where id = p_business;
  end if;
  return v_row;
end $$;

-- ───────────────────────── Saved hotels ─────────────────────────
create table saved_properties (
  customer_id uuid not null references profiles on delete cascade,
  property_id uuid not null references properties on delete cascade,
  created_at timestamptz not null default now(),
  primary key (customer_id, property_id)
);
alter table saved_properties enable row level security;
create policy "saved: own" on saved_properties for all
  using (customer_id = auth.uid()) with check (customer_id = auth.uid());

-- ───────────────────────── Grants ─────────────────────────
-- Internal helpers are not callable from the API.
revoke execute on function generate_passport_code(), check_rate_limit(), handle_new_user() from public, anon, authenticated;
-- Public lookups.
grant execute on function lookup_passport(text) to anon, authenticated;
-- Signed-in actions (each checks the caller's role itself).
revoke execute on function create_booking(uuid, date, date, int, text, text, text, text, payment_mode), verify_passport(text),
  redeem_offer(text, uuid, int), review_location(uuid, boolean, text) from public, anon;
grant execute on function create_booking(uuid, date, date, int, text, text, text, text, payment_mode), verify_passport(text),
  redeem_offer(text, uuid, int), review_location(uuid, boolean, text) to authenticated;
