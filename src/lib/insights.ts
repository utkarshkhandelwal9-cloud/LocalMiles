import type { AppState } from "@/data/seed";
import type { BusinessVendorData, Redemption } from "./types";
import { addDays, toISODate } from "./format";
import { getHotel } from "./queries";

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function weekday(iso: string) {
  return (new Date(iso).getDay() + 6) % 7; // Monday = 0
}

function pct(part: number, whole: number) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

/** Everything the partner analytics page shows, for the last `days` days. Guest data is aggregated; no contact details. */
export function businessInsights(s: AppState, b: BusinessVendorData, days = 30, now = new Date()) {
  const from = addDays(now, -(days - 1));
  const fromISO = toISODate(from);
  const prevFromISO = toISODate(addDays(now, -(2 * days - 1)));
  const inRange = b.redemptions.filter((r) => r.redeemedAt.slice(0, 10) >= fromISO);
  const prevRange = b.redemptions.filter((r) => r.redeemedAt.slice(0, 10) >= prevFromISO && r.redeemedAt.slice(0, 10) < fromISO);

  // Daily series
  const daily = Array.from({ length: days }, (_, i) => {
    const d = toISODate(addDays(from, i));
    return { date: d, redemptions: inRange.filter((r) => r.redeemedAt.slice(0, 10) === d).length, views: b.pageViews?.[d] ?? 0 };
  });

  // Visits = distinct passport + day (several offers redeemed in one visit count once).
  const visitKey = (r: Redemption) => `${r.code}:${r.redeemedAt.slice(0, 10)}`;
  const visits = new Map<string, Redemption[]>();
  inRange.forEach((r) => visits.set(visitKey(r), [...(visits.get(visitKey(r)) ?? []), r]));
  const visitList = [...visits.values()];

  // Guests and loyalty
  const byCode = new Map<string, number>();
  visitList.forEach((v) => byCode.set(v[0].code, (byCode.get(v[0].code) ?? 0) + 1));
  const guests = byCode.size;
  const returning = [...byCode.values()].filter((n) => n > 1).length;

  // Spend (only where the bill amount was entered)
  const bills = visitList.map((v) => v.find((r) => r.billAmount)?.billAmount).filter((x): x is number => !!x);
  const revenue = bills.reduce((a, x) => a + x, 0);
  const parties = visitList.map((v) => v.find((r) => r.partySize)?.partySize).filter((x): x is number => !!x);

  // Breakdowns
  const byOffer = b.offers
    .map((o) => ({ id: o.id, title: o.title, count: inRange.filter((r) => r.offerId === o.id).length }))
    .sort((a, x) => x.count - a.count);
  const byWeekday = WEEKDAYS.map((label, i) => ({ label, count: visitList.filter((v) => weekday(v[0].redeemedAt) === i).length }));
  const hourBands = [
    { label: "Morning", sub: "before 12", test: (h: number) => h < 12 },
    { label: "Afternoon", sub: "12–5 pm", test: (h: number) => h >= 12 && h < 17 },
    { label: "Evening", sub: "5–9 pm", test: (h: number) => h >= 17 && h < 21 },
    { label: "Night", sub: "after 9 pm", test: (h: number) => h >= 21 },
  ].map((band) => ({ label: band.label, sub: band.sub, count: visitList.filter((v) => band.test(new Date(v[0].redeemedAt).getHours())).length }));
  const hotelCounts = new Map<string, number>();
  visitList.forEach((v) => hotelCounts.set(v[0].hotelName, (hotelCounts.get(v[0].hotelName) ?? 0) + 1));
  const byHotel = [...hotelCounts.entries()].map(([name, count]) => ({ name, count })).sort((a, x) => x.count - a.count);

  // Stay length of guests (from their booking, when known)
  const nights = [...byCode.keys()].map((code) => s.bookings.find((x) => x.code === code)?.nights).filter((x): x is number => !!x);

  const views = daily.reduce((a, d) => a + d.views, 0);
  const reviews = b.reviews ?? [];
  const rating = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;

  return {
    days,
    daily,
    redemptions: inRange.length,
    redemptionsChange: prevRange.length ? Math.round(((inRange.length - prevRange.length) / prevRange.length) * 100) : null,
    visits: visitList.length,
    guests,
    returning,
    returningPct: pct(returning, guests),
    revenue,
    avgBill: bills.length ? Math.round(revenue / bills.length) : 0,
    billCoverage: pct(bills.length, visitList.length),
    avgParty: parties.length ? Math.round((parties.reduce((a, x) => a + x, 0) / parties.length) * 10) / 10 : 0,
    avgNights: nights.length ? Math.round((nights.reduce((a, x) => a + x, 0) / nights.length) * 10) / 10 : 0,
    views,
    conversion: pct(visitList.length, views),
    byOffer,
    byWeekday,
    hourBands,
    byHotel,
    rating: Math.round(rating * 10) / 10,
    reviewCount: reviews.length,
    promoReach: (b.promos ?? []).reduce((a, p) => a + p.reach, 0),
  };
}

/** Passport holders who could receive a promo from this business right now: stays active in its town, alerts switched on. */
export function promoAudience(s: AppState, b: BusinessVendorData, today = toISODate(new Date())) {
  const ids = new Set<string>();
  for (const bk of s.bookings) {
    if (!bk.customerId || bk.status === "cancelled" || bk.status === "checked-out") continue;
    if (bk.checkIn > today || bk.checkOut < today) continue;
    if (getHotel(bk.hotelSlug)?.destinationSlug !== b.profile.destinationSlug) continue;
    if (!s.prefs[bk.customerId]?.nearbyAlerts) continue;
    ids.add(bk.customerId);
  }
  return [...ids];
}
