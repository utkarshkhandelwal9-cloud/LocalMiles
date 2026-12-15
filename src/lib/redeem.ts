import type { AppState } from "@/data/seed";
import { placeCoords } from "@/data/geo";
import type { Offer, Redemption } from "./types";
import { isOfferEligible, zonesContaining } from "./geo";
import { offerAvailability, verifyPassport, type OfferAvailability } from "./verify";

/**
 * The one place that decides whether an offer can be redeemed and records it.
 * The website and the WhatsApp bot both use it, so they can never disagree.
 */

/** Offers redeemed within this window count as one visit (for clubbing). */
const VISIT_MS = 3 * 60 * 60 * 1000;
/** The same offer twice within this window is treated as a double tap. */
const DOUBLE_TAP_MS = 2 * 60 * 1000;

export function offerCheck(s: AppState, vendorId: string, offer: Offer, code: string, now = new Date()): OfferAvailability {
  const business = s.businesses[vendorId];
  const recent = business.redemptions.filter((r) => r.code === code && now.getTime() - new Date(r.redeemedAt).getTime() < VISIT_MS);
  if (recent.some((r) => r.offerId === offer.id && now.getTime() - new Date(r.redeemedAt).getTime() < DOUBLE_TAP_MS)) return { ok: false, reason: "Redeemed just now" };
  const available = offerAvailability(business, offer, code);
  if (!available.ok) return available;
  if (!isOfferEligible(s, vendorId, offer.id)) return { ok: false, reason: "Not approved by the platform" };
  // Clubbing: in one visit, a second offer can only be added when every offer involved allows it.
  if (recent.length) {
    if (!offer.combinable) return { ok: false, reason: "Can’t be clubbed with other offers" };
    const strict = recent.map((r) => business.offers.find((o) => o.id === r.offerId)).find((o) => o && !o.combinable);
    if (strict) return { ok: false, reason: `Can’t be clubbed with “${strict.title}”` };
  }
  return { ok: true };
}

export interface RedeemInput {
  code: string;
  offerId: string;
  id: string;
  via: NonNullable<Redemption["via"]>;
  billAmount?: number;
  partySize?: number;
}

export type RedeemResult = { ok: true; redemption: Redemption } | { ok: false; reason: string };

/** Re-checks every rule against the current data, then records the redemption in `draft`. */
export function redeemOffer(draft: AppState, vendorId: string, input: RedeemInput): RedeemResult {
  const business = draft.businesses[vendorId];
  const check = business && verifyPassport(draft, business, input.code);
  if (!check || check.status !== "valid") return { ok: false, reason: "This passport can’t be used here today" };
  const offer = business.offers.find((o) => o.id === input.offerId);
  if (!offer) return { ok: false, reason: "This offer no longer exists" };
  const available = offerCheck(draft, vendorId, offer, check.code);
  if (!available.ok) return available;
  const at = placeCoords[check.booking.hotelSlug];
  const redemption: Redemption = {
    id: input.id,
    offerId: offer.id,
    offerTitle: offer.title,
    code: check.code,
    guestName: check.booking.guest.fullName,
    hotelName: check.hotelName,
    redeemedAt: new Date().toISOString(),
    zoneId: at ? zonesContaining(draft, at)[0]?.id : undefined,
    billAmount: input.billAmount,
    partySize: input.partySize,
    via: input.via,
  };
  business.redemptions.push(redemption);
  return { ok: true, redemption };
}
