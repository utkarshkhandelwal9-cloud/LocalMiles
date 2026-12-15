-- Move internal helpers out of the API-exposed `public` schema (Supabase advisors 0011, 0028, 0029).
-- Only these stay callable through the API: create_booking, lookup_passport, verify_passport, redeem_offer, review_location.
-- RLS policies and triggers reference functions by OID, so they keep working after the move.

create schema if not exists private;
-- Policies run as the caller, so anon/authenticated need to resolve the policy helpers; the schema is not exposed by the API.
grant usage on schema private to anon, authenticated;

alter function public.auth_role() set schema private;
alter function public.is_admin() set schema private;
alter function public.auth_track() set schema private;
alter function public.is_privileged() set schema private;
alter function public.owns_property(uuid) set schema private;
alter function public.room_property(uuid) set schema private;
alter function public.property_is_live(uuid) set schema private;
alter function public.owns_business(uuid) set schema private;
alter function public.business_is_live(uuid) set schema private;
alter function public.rooms_left(uuid, date) set schema private;
alter function public.nightly_rate(uuid, date) set schema private;
alter function public.passport_state(public.bookings) set schema private;
alter function public.generate_passport_code() set schema private;
alter function public.check_rate_limit() set schema private;
alter function public.handle_new_user() set schema private;
alter function public.guard_profile_update() set schema private;
alter function public.guard_listing_status() set schema private;
alter function public.guard_booking_update() set schema private;
alter function public.guard_business_public_location() set schema private;
alter function public.guard_location_submission() set schema private;
alter function public.guard_offer_eligibility() set schema private;
alter function public.guard_business_geo_limits() set schema private;

-- Every function resolves names in public + private (and extensions for pgcrypto). Fixed search paths (advisor 0011).
alter function private.auth_role() set search_path = public, private;
alter function private.is_admin() set search_path = public, private;
alter function private.auth_track() set search_path = public, private;
alter function private.is_privileged() set search_path = public, private;
alter function private.owns_property(uuid) set search_path = public, private;
alter function private.room_property(uuid) set search_path = public, private;
alter function private.property_is_live(uuid) set search_path = public, private;
alter function private.owns_business(uuid) set search_path = public, private;
alter function private.business_is_live(uuid) set search_path = public, private;
alter function private.rooms_left(uuid, date) set search_path = public, private;
alter function private.nightly_rate(uuid, date) set search_path = public, private;
alter function private.passport_state(public.bookings) set search_path = public, private;
alter function private.generate_passport_code() set search_path = public, private, extensions;
alter function private.check_rate_limit() set search_path = public, private;
alter function private.handle_new_user() set search_path = public, private;
alter function private.guard_profile_update() set search_path = public, private;
alter function private.guard_listing_status() set search_path = public, private;
alter function private.guard_booking_update() set search_path = public, private;
alter function private.guard_business_public_location() set search_path = public, private;
alter function private.guard_location_submission() set search_path = public, private;
alter function private.guard_offer_eligibility() set search_path = public, private;
alter function private.guard_business_geo_limits() set search_path = public, private;
alter function public.create_booking(uuid, date, date, int, text, text, text, text, public.payment_mode) set search_path = public, private;
alter function public.lookup_passport(text) set search_path = public, private;
alter function public.verify_passport(text) set search_path = public, private;
alter function public.redeem_offer(text, uuid, int) set search_path = public, private;
alter function public.review_location(uuid, boolean, text) set search_path = public, private;

-- Internal-only: nobody calls these directly (triggers fire regardless of EXECUTE).
revoke execute on function
  private.rooms_left(uuid, date), private.nightly_rate(uuid, date), private.passport_state(public.bookings),
  private.generate_passport_code(), private.check_rate_limit(), private.handle_new_user(),
  private.guard_profile_update(), private.guard_listing_status(), private.guard_booking_update(),
  private.guard_business_public_location(), private.guard_location_submission(), private.guard_offer_eligibility(),
  private.guard_business_geo_limits()
from public, anon, authenticated;
