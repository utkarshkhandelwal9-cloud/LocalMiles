import type { AppState } from "@/data/seed";
import type { BusinessVendorData, Offer, StoredBooking } from "./types";
import { getDestination, getHotel } from "./queries";
import { todayISO } from "./format";
import { isValidCodeFormat, normaliseCode } from "./passport";
import { passportUnlocked } from "./membership";

export type VerifyResult =
  | { status: "invalid-format" }
  | { status: "not-found"; code: string }
  | { status: "cancelled" | "locked" | "not-started" | "ended" | "wrong-destination" | "valid"; code: string; booking: StoredBooking; hotelName: string; destinationName: string };

/** Checks a Digital Passport code for use at a partner business today. */
export function verifyPassport(s: AppState, business: BusinessVendorData, input: string, today = todayISO()): VerifyResult {
  const code = normaliseCode(input);
  if (!isValidCodeFormat(code)) return { status: "invalid-format" };
  const booking = s.bookings.find((b) => b.code === code);
  if (!booking) return { status: "not-found", code };
  const hotel = getHotel(booking.hotelSlug);
  const destination = hotel && getDestination(hotel.destinationSlug);
  const base = { code, booking, hotelName: hotel?.name ?? "Unknown hotel", destinationName: destination?.name ?? "" };
  if (booking.status === "cancelled") return { status: "cancelled", ...base };
  if (hotel?.destinationSlug !== business.profile.destinationSlug) return { status: "wrong-destination", ...base };
  if (!passportUnlocked(s, booking)) return { status: "locked", ...base };
  if (today < booking.checkIn) return { status: "not-started", ...base };
  if (today > booking.checkOut || booking.status === "checked-out") return { status: "ended", ...base };
  return { status: "valid", ...base };
}

export function redemptionCount(business: BusinessVendorData, offerId: string, code?: string) {
  return business.redemptions.filter((r) => r.offerId === offerId && (!code || r.code === code)).length;
}

export type OfferAvailability = { ok: true } | { ok: false; reason: string };

export function offerAvailability(business: BusinessVendorData, offer: Offer, code?: string, today = todayISO()): OfferAvailability {
  if (!offer.active) return { ok: false, reason: "Paused" };
  if (today < offer.validFrom) return { ok: false, reason: "Not started yet" };
  if (today > offer.validUntil) return { ok: false, reason: "Expired" };
  if (offer.totalLimit !== null && redemptionCount(business, offer.id) >= offer.totalLimit) return { ok: false, reason: "Total limit reached" };
  if (code && offer.perPassportLimit !== null && redemptionCount(business, offer.id, code) >= offer.perPassportLimit)
    return { ok: false, reason: "Already used with this passport" };
  return { ok: true };
}
