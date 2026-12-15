"use client";

import type { AuthError } from "@supabase/supabase-js";
import type { Account, BusinessVendorData, StayVendorData, VendorTrack } from "@/lib/types";
import { getState, update } from "@/lib/store";
import { newBusinessData, newStaysData } from "@/lib/vendorData";
import { fetchMyTrips } from "./trips";
import { getSupabaseBrowser } from "./client";

/**
 * Real accounts (Supabase Auth). The signed-in user is mirrored into the local app state so the
 * existing screens keep working while later phases move their data onto the database.
 */

interface ProfileRow {
  id: string;
  role: "customer" | "vendor" | "admin";
  track: VendorTrack | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Real (Supabase) users have UUID ids; demo accounts don't. */
export const isRealAccountId = (id: string | null | undefined) => !!id && UUID.test(id);

function toAccount(p: ProfileRow): Account {
  const base = { id: p.id, name: p.full_name || (p.email ?? "").split("@")[0] || "Traveller", email: p.email ?? "", phone: p.phone ?? "", passwordHash: "", createdAt: p.created_at };
  if (p.role === "vendor") return { ...base, role: "vendor", track: p.track ?? "business" };
  if (p.role === "admin") return { ...base, role: "admin" };
  return { ...base, role: "customer" };
}

export async function fetchMyAccount(): Promise<Account | null> {
  const sb = getSupabaseBrowser();
  if (!sb) return null;
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;
  const { data } = await sb.from("profiles").select("id, role, track, full_name, email, phone, created_at").eq("id", auth.user.id).maybeSingle();
  return data ? toAccount(data as ProfileRow) : null;
}

type Listing = { stays?: StayVendorData; business?: BusinessVendorData };

/**
 * A vendor's hotel or business as filed in the database, turned into the dashboard's data.
 * Only used when this device has no dashboard data for them yet (first login here, or after confirming email).
 */
async function fetchMyListing(account: Account): Promise<Listing> {
  const sb = getSupabaseBrowser();
  if (!sb || account.role !== "vendor") return {};
  const s = getState();
  if (account.track === "stays" && !s.stays[account.id]) {
    const { data: p } = await sb.from("properties").select("id, name, type, destination_slug, area, address, maps_url, summary, check_in, check_out, contact_email, contact_phone, status").eq("owner_id", account.id).maybeSingle();
    if (!p) return {};
    const { data: rooms } = await sb.from("room_types").select("name, sleeps, bed, base_price, units").eq("property_id", p.id).order("created_at");
    return {
      stays: newStaysData({
        name: p.name, type: p.type, destinationSlug: p.destination_slug, area: p.area, address: p.address, mapsUrl: p.maps_url ?? undefined,
        description: p.summary, checkIn: p.check_in, checkOut: p.check_out, email: p.contact_email ?? account.email, phone: p.contact_phone ?? account.phone,
        status: p.status === "live" ? "live" : "in-review",
        rooms: (rooms ?? []).map((r) => ({ name: r.name, sleeps: r.sleeps, bed: r.bed, basePrice: r.base_price, units: r.units })),
      }),
    };
  }
  if (account.track === "business" && !s.businesses[account.id]) {
    const { data: b } = await sb.from("businesses").select("name, type, destination_slug, area, address, maps_url, description, hours, contact_email, contact_phone, status, radius_m").eq("owner_id", account.id).maybeSingle();
    if (!b) return {};
    return {
      business: newBusinessData(
        { name: b.name, type: b.type, destinationSlug: b.destination_slug, area: b.area, address: b.address, mapsUrl: b.maps_url ?? undefined, description: b.description,
          hours: b.hours, email: b.contact_email ?? account.email, phone: b.contact_phone ?? account.phone, status: b.status === "live" ? "live" : "in-review" },
        b.radius_m,
      ),
    };
  }
  return {};
}

/** Copy the real account (and, for vendors, their listing) into local state and make it the session, or clear a real session. */
export async function mirrorSession(account: Account | null) {
  const listing = account ? await fetchMyListing(account).catch(() => ({}) as Listing) : {};
  const trips = account?.role === "customer" ? await fetchMyTrips().catch(() => null) : null;
  update((s) => {
    if (!account) {
      if (isRealAccountId(s.sessionId)) s.sessionId = null;
      return;
    }
    const i = s.accounts.findIndex((a) => a.id === account.id);
    if (i >= 0) s.accounts[i] = { ...s.accounts[i], ...account };
    else s.accounts.push(account);
    if (listing.stays) s.stays[account.id] ??= listing.stays;
    if (listing.business) s.businesses[account.id] ??= listing.business;
    if (trips) {
      // The database is the record for a real traveller's trips; keep anything only this device knows about.
      const codes = new Set(trips.bookings.map((b) => b.code));
      s.bookings = [...trips.bookings, ...s.bookings.filter((b) => !codes.has(b.code))];
      const ids = new Set(trips.memberships.map((m) => m.id));
      s.memberships = [...s.memberships.filter((m) => !ids.has(m.id)), ...trips.memberships];
    }
    s.sessionId = account.id;
  });
}

/** Turns Supabase errors into plain messages for the forms. */
export function friendlyAuthError(error: AuthError | Error | null | undefined, fallback = "Something went wrong. Please try again."): string {
  if (!error) return fallback;
  const code = "code" in error ? (error as AuthError).code : undefined;
  const msg = error.message ?? "";
  if (code === "invalid_credentials" || /invalid login credentials/i.test(msg)) return "That email and password don’t match an account.";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(msg)) return "Please confirm your email first. Check your inbox for the link we sent.";
  if (code === "user_already_exists" || /already registered/i.test(msg)) return "An account with this email already exists. Try logging in.";
  if (code === "weak_password" || /password/i.test(msg) && /weak|short|least/i.test(msg)) return "Please choose a stronger password (at least 8 characters).";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || /rate limit/i.test(msg)) return "Too many attempts. Please wait a few minutes and try again.";
  if (code === "otp_expired" || /expired|invalid.*(otp|token)/i.test(msg)) return "That code is wrong or has expired. Request a new one.";
  if (code === "sms_send_failed" || code === "phone_provider_disabled" || /phone.*(provider|disabled)|sms/i.test(msg)) return "Mobile number login isn’t switched on yet. Please use email for now.";
  if (code === "email_address_not_authorized" || /not authorized/i.test(msg)) return "We couldn’t send the confirmation email to this address yet. Please try again later or contact us.";
  if (code === "otp_disabled" || /signups not allowed for otp/i.test(msg)) return "No account uses this mobile number yet.";
  return msg || fallback;
}

/** +91 for 10-digit Indian mobile numbers; keep explicit country codes. */
export function toE164(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+")) return `+${digits}`;
  return digits.length === 10 ? `+91${digits}` : `+${digits}`;
}
