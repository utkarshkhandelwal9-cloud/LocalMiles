import type { AppState } from "@/data/seed";
import type { Account } from "./types";
import { passportStatus } from "./passport";

/**
 * Refer & earn.
 * - Travellers: invite a friend; when the friend completes their first stay, both get travel credit.
 * - Vendors (hotels and businesses): invite another business; when it goes live, the inviter earns a featured boost.
 * Credit is shown in the account now; spending it at checkout comes with online payments.
 */
export const TRAVELLER_REWARD = 250; // ₹ travel credit, each side
export const VENDOR_REWARD_DAYS = 30; // days of featured placement per business that goes live

const REF_KEY = "referral.pending";
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Stable, readable referral code per account: name letters + 4 characters from the account id. */
export function referralCode(account: Pick<Account, "id" | "name">) {
  const letters = account.name.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4).padEnd(3, "X");
  let h = 2166136261;
  for (const c of account.id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  let tail = "";
  for (let i = 0; i < 4; i++) (tail += ALPHABET[h % ALPHABET.length]), (h = Math.floor(h / ALPHABET.length) + 7919 * (i + 1));
  return `${letters}${tail}`;
}

export function findByReferralCode(s: AppState, code: string) {
  const c = code.trim().toUpperCase();
  return c ? s.accounts.find((a) => a.role !== "admin" && referralCode(a) === c) : undefined;
}

export function referralLink(account: Account, origin: string) {
  return account.role === "vendor" ? `${origin}/signup/vendor?ref=${referralCode(account)}` : `${origin}/signup/customer?ref=${referralCode(account)}`;
}

/** Remembers a ?ref= code for this browser session, so it survives the steps of a signup. */
export function rememberReferral(code: string) {
  try {
    sessionStorage.setItem(REF_KEY, code.trim().toUpperCase());
  } catch {
    /* ignore */
  }
}

export function pendingReferral(): string | null {
  try {
    return sessionStorage.getItem(REF_KEY);
  } catch {
    return null;
  }
}

export function clearReferral() {
  try {
    sessionStorage.removeItem(REF_KEY);
  } catch {
    /* ignore */
  }
}

/** Referrer for a new account of this role, if the pending code is valid (travellers invite travellers, vendors invite vendors). */
export function referrerFor(s: AppState, role: "customer" | "vendor") {
  const code = pendingReferral();
  const a = code ? findByReferralCode(s, code) : undefined;
  return a && a.role === role ? a.id : undefined;
}

export interface TravellerReferral {
  name: string;
  joinedAt: string;
  status: "joined" | "booked" | "completed";
}

function completedStay(s: AppState, customerId: string) {
  return s.bookings.some((b) => b.customerId === customerId && (b.status === "checked-out" || (b.status !== "cancelled" && passportStatus(b) === "completed")));
}

export function travellerReferrals(s: AppState, customerId: string) {
  const friends: TravellerReferral[] = s.accounts
    .filter((a) => a.role === "customer" && a.referredBy === customerId)
    .map((a) => ({
      name: a.name.split(" ")[0],
      joinedAt: a.createdAt,
      status: completedStay(s, a.id) ? "completed" : s.bookings.some((b) => b.customerId === a.id && b.status !== "cancelled") ? "booked" : "joined",
    }));
  const me = s.accounts.find((a) => a.id === customerId);
  const welcome = me?.referredBy && completedStay(s, customerId) ? TRAVELLER_REWARD : 0;
  const earned = friends.filter((f) => f.status === "completed").length * TRAVELLER_REWARD + welcome;
  const pending = friends.filter((f) => f.status !== "completed").length * TRAVELLER_REWARD + (me?.referredBy && !welcome ? TRAVELLER_REWARD : 0);
  return { friends, earned, pending, invitedBy: me?.referredBy ? s.accounts.find((a) => a.id === me.referredBy)?.name.split(" ")[0] : undefined };
}

export interface VendorReferral {
  name: string;
  track: "Hotels & Stays" | "Activities & Businesses";
  live: boolean;
  joinedAt: string;
}

export function vendorReferrals(s: AppState, vendorId: string) {
  const list: VendorReferral[] = s.accounts
    .filter((a) => a.role === "vendor" && a.referredBy === vendorId)
    .map((a) => {
      const stay = s.stays[a.id];
      const biz = s.businesses[a.id];
      return {
        name: stay?.property.name ?? biz?.profile.name ?? a.name,
        track: a.role === "vendor" && a.track === "stays" ? "Hotels & Stays" : "Activities & Businesses",
        live: (stay?.property.status ?? biz?.profile.status) === "live",
        joinedAt: a.createdAt,
      };
    });
  return { list, featuredDays: list.filter((r) => r.live).length * VENDOR_REWARD_DAYS };
}
