"use client";

import type { Booking, BookingStatus, Membership, StoredBooking } from "@/lib/types";
import { getSupabaseBrowser } from "./client";

/** Database booking row (with the hotel slug and room code the website uses). */
type BookingRow = {
  passport_code: string; customer_id: string | null; check_in: string; check_out: string; guests: number; nights: number;
  room_total: number; taxes: number; total: number; guest_name: string; guest_email: string | null; guest_phone: string;
  requests: string | null; status: string; created_at: string;
  properties?: { slug: string } | null; room_types?: { code: string | null } | null;
};
type MembershipRow = { id: string; email: string; started_at: string; until: string; amount: number; method: string; payment_ref: string | null };

const statusOf = (s: string): BookingStatus => (s === "checked_in" ? "checked-in" : s === "checked_out" ? "checked-out" : (s as BookingStatus));

export function toMembership(m: MembershipRow): Membership {
  return { id: m.id, email: m.email, startedAt: m.started_at, until: m.until, amount: m.amount, method: m.method === "intro" ? "intro" : "upi", paymentRef: m.payment_ref ?? undefined };
}

function toBooking(b: BookingRow, hotelSlug: string, roomId: string): StoredBooking {
  return {
    code: b.passport_code, hotelSlug, roomId, checkIn: b.check_in, checkOut: b.check_out, guests: b.guests, nights: b.nights,
    roomTotal: b.room_total, taxes: b.taxes, total: b.total,
    guest: { fullName: b.guest_name, email: b.guest_email ?? "", phone: b.guest_phone, requests: b.requests ?? undefined },
    createdAt: b.created_at, status: statusOf(b.status), customerId: b.customer_id ?? undefined,
  };
}

export type SaveResult = { ok: true; booking: StoredBooking } | { ok: false; error: string } | { ok: "local" };

const friendly = (msg: string) => {
  if (/sold out/i.test(msg)) return "This room just sold out for part of your stay. Please choose other dates or another room.";
  if (/in the past/i.test(msg)) return "Check-in can’t be in the past. Please change your dates.";
  if (/too many guests/i.test(msg)) return "Too many guests for this room. Please pick a bigger room.";
  if (/only traveller/i.test(msg)) return "You’re logged in as a partner. Log out, or use a traveller account, to book a stay.";
  if (/too many bookings/i.test(msg)) return "You’ve made several bookings today with this email. Please contact us to book more.";
  if (/not available/i.test(msg)) return "This property isn’t taking bookings right now.";
  return "We couldn’t confirm your booking. Please check your connection and try again.";
};

/**
 * Books the room in the database. Prices and availability are checked there, and the passport code comes from there.
 * Returns "local" for a listing that exists only in this preview (not in the database), so the caller can keep the demo flow.
 */
export async function bookInDatabase(b: Omit<Booking, "code" | "createdAt" | "roomTotal" | "taxes" | "total" | "nights">): Promise<SaveResult> {
  const sb = getSupabaseBrowser();
  if (!sb) return { ok: "local" };
  const { data, error } = await sb.rpc("book_stay", {
    p_hotel: b.hotelSlug, p_room: b.roomId, p_check_in: b.checkIn, p_check_out: b.checkOut, p_guests: b.guests,
    p_guest_name: b.guest.fullName, p_guest_email: b.guest.email, p_guest_phone: b.guest.phone, p_requests: b.guest.requests || null,
  });
  if (error) return /unknown room/i.test(error.message) ? { ok: "local" } : { ok: false, error: friendly(error.message) };
  return { ok: true, booking: toBooking(data as BookingRow, b.hotelSlug, b.roomId) };
}

/** Records the yearly membership for the guest behind this passport. Returns null when the booking isn't in the database. */
export async function joinInDatabase(code: string, paymentRef: string): Promise<{ membership: Membership } | { error: string } | null> {
  const sb = getSupabaseBrowser();
  if (!sb) return null;
  const { data, error } = await sb.rpc("join_membership", { p_code: code, p_payment_ref: paymentRef });
  if (error) return /passport not found/i.test(error.message) ? null : { error: "We couldn’t record your membership. Please try again." };
  return { membership: toMembership(data as MembershipRow) };
}

/** A signed-in traveller's trips and memberships, for showing them on any device. */
export async function fetchMyTrips(): Promise<{ bookings: StoredBooking[]; memberships: Membership[] }> {
  const sb = getSupabaseBrowser();
  if (!sb) return { bookings: [], memberships: [] };
  const [b, m] = await Promise.all([
    sb.from("bookings").select("*, properties(slug), room_types(code)").order("created_at", { ascending: false }).limit(200),
    sb.from("memberships").select("id, email, started_at, until, amount, method, payment_ref"),
  ]);
  const bookings = ((b.data ?? []) as BookingRow[])
    .filter((r) => r.properties?.slug && r.room_types?.code)
    .map((r) => toBooking(r, r.properties!.slug, r.room_types!.code!));
  return { bookings, memberships: ((m.data ?? []) as MembershipRow[]).map(toMembership) };
}

/**
 * A passport opened from its code on a device that didn't make the booking (e.g. the email link).
 * The database never shares the guest's email, so the booking is keyed to a stand-in address made from the code.
 */
export async function fetchPassportByCode(code: string): Promise<{ booking: StoredBooking; membership?: Membership } | null> {
  const sb = getSupabaseBrowser();
  if (!sb) return null;
  const { data } = await sb.rpc("passport_by_code", { p_code: code });
  if (!data) return null;
  const p = data as {
    code: string; hotel_slug: string; room: string; check_in: string; check_out: string; guests: number; nights: number; room_total: number;
    taxes: number; total: number; first_name: string; status: string; created_at: string; member_until: string | null;
  };
  const email = `passport-${p.code.toLowerCase()}@guest.localmiles.in`;
  const booking: StoredBooking = {
    code: p.code, hotelSlug: p.hotel_slug, roomId: p.room, checkIn: p.check_in, checkOut: p.check_out, guests: p.guests, nights: p.nights,
    roomTotal: p.room_total, taxes: p.taxes, total: p.total, guest: { fullName: p.first_name, email, phone: "" }, createdAt: p.created_at, status: statusOf(p.status),
  };
  const membership: Membership | undefined = p.member_until
    ? { id: `remote-${p.code}`, email, startedAt: p.created_at, until: p.member_until, amount: 99, method: "upi" }
    : undefined;
  return { booking, membership };
}
