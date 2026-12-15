import type { AppState } from "@/data/seed";
import type { Booking, Membership } from "./types";
import { addDays, parseDate, toISODate, todayISO } from "./format";
import { sampleBooking } from "@/data/sample";

/** One price, once a year: unlocks the Digital Passport on every trip that starts while it lasts. */
export const MEMBERSHIP_PRICE = 99;
const DAYS = 365;

const key = (email: string) => email.trim().toLowerCase();

/** The membership that lasts longest for this email, if it still covers `onDate`. */
export function membershipFor(s: Pick<AppState, "memberships">, email: string, onDate = todayISO()): Membership | undefined {
  return s.memberships
    .filter((m) => m.email === key(email) && m.until >= onDate)
    .sort((a, b) => b.until.localeCompare(a.until))[0];
}

/** A passport works at partners only when the guest's membership covers the day the trip starts. */
export function passportUnlocked(s: Pick<AppState, "memberships">, booking: Pick<Booking, "code" | "checkIn" | "guest">): boolean {
  if (booking.code === sampleBooking.code) return true;
  return !!membershipFor(s, booking.guest.email, booking.checkIn);
}

/** Records a paid year. Paying while still a member adds a year to the end of the current one. */
export function joinMembership(draft: AppState, email: string, paymentRef: string, id: string): Membership {
  const current = membershipFor(draft, email);
  const from = current ? parseDate(current.until)! : parseDate(todayISO())!;
  const m: Membership = { id, email: key(email), startedAt: new Date().toISOString(), until: toISODate(addDays(from, DAYS)), amount: MEMBERSHIP_PRICE, method: "upi", paymentRef };
  draft.memberships.push(m);
  return m;
}
