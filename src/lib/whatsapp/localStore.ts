import type { AppState } from "@/data/seed";
import { formatDate, toISODate, todayISO } from "@/lib/format";
import { getDestination } from "@/lib/queries";
import { offerCheck, redeemOffer, type RedeemResult } from "@/lib/redeem";
import { getState, newId, update } from "@/lib/store";
import { verifyPassport } from "@/lib/verify";
import type { BotCheck, BotLang, BotStore } from "./bot";

const digits = (phone: string) => phone.replace(/\D/g, "").slice(-10);
const firstName = (name: string) => name.trim().split(/\s+/)[0];
const day = (iso: string) => formatDate(iso, { day: "numeric", month: "short" });

export function vendorForPhone(s: AppState, phone: string) {
  return s.accounts.find((a) => a.role === "vendor" && a.track === "business" && digits(a.phone) === digits(phone) && s.businesses[a.id]);
}

const LANG_KEY = "wa.demo.lang";
function langs(): Record<string, BotLang> {
  try {
    return JSON.parse(localStorage.getItem(LANG_KEY) ?? "{}");
  } catch {
    return {};
  }
}

// The demo remembers a picked offer only while the page is open.
const picks = new Map<string, { code: string; offerId: string; at: number }>();
const pendingPicks = () => picks;

/** Connects the bot to the same browser data the website uses, for the demo page. */
export const localBotStore: BotStore = {
  async vendorByPhone(phone) {
    const s = getState();
    const account = vendorForPhone(s, phone);
    if (!account) return null;
    const { profile } = s.businesses[account.id];
    return { id: account.id, name: profile.name, town: getDestination(profile.destinationSlug)?.name ?? profile.destinationSlug, live: profile.status === "live", lang: langs()[account.id] };
  },
  async setLang(vendor, lang) {
    // The demo keeps the choice per business on this device.
    localStorage.setItem(LANG_KEY, JSON.stringify({ ...langs(), [vendor.id]: lang }));
  },
  async check(vendor, code): Promise<BotCheck> {
    const s = getState();
    const r = verifyPassport(s, s.businesses[vendor.id], code);
    if (r.status === "invalid-format" || r.status === "not-found") return { status: "not-found" };
    if (r.status === "not-started") return { status: r.status, date: day(r.booking.checkIn) };
    if (r.status === "ended") return { status: r.status, date: day(r.booking.checkOut) };
    if (r.status !== "valid") return { status: r.status };
    return {
      status: "valid",
      guest: firstName(r.booking.guest.fullName),
      guests: r.booking.guests,
      until: day(r.booking.checkOut),
      hotel: r.hotelName,
      offers: s.businesses[vendor.id].offers.map((o) => {
        const c = offerCheck(s, vendor.id, o, code);
        return { id: o.id, title: o.title, terms: o.terms, ok: c.ok, reason: c.ok ? undefined : c.reason };
      }),
    };
  },
  async redeem(vendor, code, offerId, bill) {
    let result: RedeemResult = { ok: false, reason: "Please try again" };
    update((s) => void (result = redeemOffer(s, vendor.id, { code, offerId, id: newId("red"), via: "whatsapp", billAmount: bill })));
    const r = result as RedeemResult;
    if (!r.ok) return r;
    pendingPicks().delete(vendor.id);
    return { ok: true, title: r.redemption.offerTitle, guest: firstName(r.redemption.guestName), bill, time: new Date(r.redemption.redeemedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) };
  },
  async setPending(vendor, code, offerId) {
    pendingPicks().set(vendor.id, { code, offerId, at: Date.now() });
  },
  async pending(vendor) {
    const p = pendingPicks().get(vendor.id);
    return p && Date.now() - p.at < 30 * 60_000 ? { code: p.code, offerId: p.offerId } : null;
  },
  async today(vendor) {
    const counts = new Map<string, number>();
    for (const r of getState().businesses[vendor.id].redemptions) if (toISODate(new Date(r.redeemedAt)) === todayISO()) counts.set(r.offerTitle, (counts.get(r.offerTitle) ?? 0) + 1);
    return [...counts].map(([title, count]) => ({ title, count }));
  },
};
