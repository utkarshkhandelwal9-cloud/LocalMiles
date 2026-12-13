import { getDestination, getHotel, getHotelsByDestination } from "./queries";
import { attractionsFor, type Attraction } from "@/data/attractions";
import { addDays, parseDate, toISODate } from "./format";
import type { LiveOffer } from "./offers";
import type { Destination, Hotel, Partner, PartnerCategory, Room } from "./types";

/**
 * Rule-based trip builder: turns a destination, dates, budget and interests into a
 * day-by-day plan made only of things on the platform (our hotels, passport perks and
 * the destination's "Don't miss" list). No AI, so it can't invent places or prices.
 */

export const interests = [
  { id: "food", label: "Cafés & food" },
  { id: "adventure", label: "Adventure" },
  { id: "culture", label: "Culture & sights" },
  { id: "shopping", label: "Shopping & crafts" },
  { id: "relaxed", label: "Relaxed pace" },
] as const;
export type Interest = (typeof interests)[number]["id"];

export const budgets = [
  { value: 0, label: "Any budget" },
  { value: 3500, label: "Under ₹3,500 a night" },
  { value: 6000, label: "Under ₹6,000 a night" },
  { value: 10000, label: "Under ₹10,000 a night" },
] as const;

export interface TripInput {
  destination: string;
  start: string; // yyyy-mm-dd
  nights: number;
  guests: number;
  budget: number; // max per night, 0 = any
  interests: Interest[];
  /** Fixed hotel, when planning around an existing booking. */
  hotel?: string;
}

export type Slot = "Morning" | "Midday" | "Afternoon" | "Evening";

export interface PlanItem {
  kind: "perk" | "sight" | "stay" | "free";
  title: string;
  detail?: string;
  href?: string;
  partner?: Partner;
  /** The passport offer to use here. */
  perk?: string;
  near?: boolean;
  tip?: string;
  attraction?: Attraction;
}

export interface PlanDay {
  date: string;
  label: string;
  slots: { time: Slot; item: PlanItem }[];
}

export interface StayOption {
  hotel: Hotel;
  room: Room;
  /** Rooms of this type needed for the group. */
  rooms: number;
  perNight: number;
  total: number;
  overBudget: boolean;
}

export interface TripPlan {
  input: TripInput;
  destination: Destination;
  stay: StayOption;
  alternatives: StayOption[];
  days: PlanDay[];
  perksInPlan: number;
  perksAvailable: number;
  checkOut: string;
  bookHref: string;
}

const categoryInterest: Record<PartnerCategory, Interest> = {
  Café: "food",
  Restaurant: "food",
  Activities: "adventure",
  Souvenirs: "shopping",
};

const categorySlots: Record<PartnerCategory, Slot[]> = {
  Activities: ["Morning", "Afternoon"],
  Café: ["Morning", "Afternoon"],
  Souvenirs: ["Afternoon", "Evening"],
  Restaurant: ["Evening", "Afternoon"],
};

function stayOption(hotel: Hotel, guests: number, nights: number, budget: number): StayOption | undefined {
  // Cheapest way to sleep the group: one room if one fits, otherwise several of the same room.
  const best = hotel.rooms
    .map((room) => ({ room, rooms: Math.ceil(guests / room.sleeps) }))
    .filter((o) => o.rooms <= 3)
    .sort((a, b) => a.room.price * a.rooms - b.room.price * b.rooms)[0];
  if (!best) return undefined;
  const perNight = best.room.price * best.rooms;
  return { hotel, room: best.room, rooms: best.rooms, perNight, total: perNight * nights, overBudget: budget > 0 && perNight > budget };
}

export function buildPlan(input: TripInput, offers: LiveOffer[]): TripPlan | undefined {
  const destination = getDestination(input.destination);
  const start = parseDate(input.start);
  if (!destination || !start) return undefined;
  const nights = Math.min(7, Math.max(1, Math.round(input.nights) || 1));
  const guests = Math.min(8, Math.max(1, Math.round(input.guests) || 1));
  const wants = new Set(input.interests);

  // ── Where to stay ──────────────────────────────────
  const options = getHotelsByDestination(destination.slug)
    .map((h) => stayOption(h, guests, nights, input.budget))
    .filter((o): o is StayOption => !!o)
    // Within budget: best rated first. Over budget: cheapest first.
    .sort((a, b) => Number(a.overBudget) - Number(b.overBudget) || (a.overBudget ? a.perNight - b.perNight : b.hotel.rating - a.hotel.rating || a.perNight - b.perNight));
  const fixed = input.hotel ? getHotel(input.hotel) : undefined;
  const stay = (fixed && stayOption(fixed, 1, nights, 0)) || options[0];
  if (!stay) return undefined;
  const alternatives = fixed ? [] : options.filter((o) => o.hotel.slug !== stay.hotel.slug && !o.overBudget).slice(0, 2);

  // ── What to do ─────────────────────────────────────
  const byPartner = new Map<string, { partner: Partner; perks: string[] }>();
  for (const o of offers) {
    const e = byPartner.get(o.partner.slug) ?? { partner: o.partner, perks: [] };
    e.perks.push(o.title);
    byPartner.set(o.partner.slug, e);
  }
  const near = (p: Partner) => stay.hotel.area.toLowerCase().includes(p.area.toLowerCase()) || p.area.toLowerCase().includes(stay.hotel.area.toLowerCase());
  const score = (interest: Interest, isNear: boolean) => (wants.has(interest) ? 10 : 0) + (isNear ? 2 : 0);

  type Candidate = { item: PlanItem; slots: Slot[]; score: number };
  const perkCandidates: Candidate[] = [...byPartner.values()].map(({ partner, perks }) => ({
    item: {
      kind: "perk",
      title: partner.name,
      detail: `${partner.category} · ${partner.area}`,
      href: `/offers/${partner.slug}`,
      partner,
      perk: perks.join(" + "),
      near: near(partner),
    },
    slots: categorySlots[partner.category],
    score: score(categoryInterest[partner.category], near(partner)) + 3, // perks edge out sights at equal interest
  }));
  // Sights and experiences from our attractions list, minus any a partner's perk already covers.
  const atHotel = (area: string) => {
    const a = area.toLowerCase();
    const h = stay.hotel.area.toLowerCase();
    return a.includes(h) || h.includes(a);
  };
  const sightCandidates: Candidate[] = attractionsFor(destination.slug)
    .filter((a) => !(a.coveredBy && byPartner.has(a.coveredBy)))
    .map((a) => ({
      item: {
        kind: "sight",
        title: a.name,
        detail: `${a.area} · ${a.duration}${a.free ? " · free" : ""}`,
        tip: a.tip,
        near: atHotel(a.area),
        attraction: a,
      },
      slots: a.slots,
      score: score(a.interest, atHotel(a.area)),
    }));
  // Activities get first pick of the mornings, then everything else by how well it matches.
  const byScore = (a: Candidate, b: Candidate) => b.score - a.score;
  const isActivity = (c: Candidate) => c.item.partner?.category === "Activities";
  // Day trips (a full day away) only on trips with at least two full days, and only if they match an interest.
  const fullDays = Math.max(0, nights - 1);
  const dayTrips = sightCandidates
    .filter((c) => c.item.attraction?.dayTrip && wants.has(c.item.attraction.interest))
    .sort(byScore)
    .slice(0, fullDays >= 4 ? 2 : fullDays >= 2 ? 1 : 0);
  const singles = sightCandidates.filter((c) => !c.item.attraction?.dayTrip);
  const pool = [...perkCandidates.filter(isActivity).sort(byScore), ...dayTrips, ...[...perkCandidates.filter((c) => !isActivity(c)), ...singles].sort(byScore)];

  // ── Day by day ─────────────────────────────────────
  const relaxed = wants.has("relaxed");
  const days: PlanDay[] = [];
  for (let i = 0; i <= nights; i++) {
    const date = toISODate(addDays(start, i));
    const first = i === 0;
    const last = i === nights;
    const open: Slot[] = first ? ["Evening"] : last ? ["Morning"] : relaxed ? ["Morning", "Evening"] : ["Morning", "Afternoon", "Evening"];
    days.push({
      date,
      label: first ? "Arrival" : last ? "Departure" : `Day ${i + 1}`,
      slots: [
        ...(first ? [{ time: "Afternoon" as Slot, item: { kind: "stay" as const, title: `Check in at ${stay.hotel.name}`, detail: `From ${stay.hotel.checkIn} · ${stay.hotel.area}`, href: `/hotels/${stay.hotel.slug}` } }] : []),
        ...open.map((time) => ({ time, item: { kind: "free" as const, title: "" } })),
        ...(last ? [{ time: "Midday" as Slot, item: { kind: "stay" as const, title: `Check out of ${stay.hotel.name}`, detail: `By ${stay.hotel.checkOut}` } }] : []),
      ],
    });
  }
  // Fill the open slots, best-matching first, keeping each place to one visit.
  const order: Slot[] = ["Morning", "Midday", "Afternoon", "Evening"];
  const isFree = (day: PlanDay, t: Slot) => day.slots.find((s) => s.time === t && s.item.kind === "free" && !s.item.title);
  for (const c of pool) {
    const a = c.item.attraction;
    let placed = false;
    for (const want of c.slots) {
      for (const day of days) {
        if (a?.closed?.includes(parseDate(day.date)!.getDay())) continue;
        const fullDay = day.label.startsWith("Day");
        if (a?.dayTrip) {
          // Day trips need a full day's morning and afternoon.
          const am = fullDay && isFree(day, "Morning");
          const pm = fullDay && isFree(day, "Afternoon");
          if (am && pm) {
            am.item = c.item;
            pm.item = { kind: "sight", title: `${a.name} (continued)`, detail: "Back by evening" };
            placed = true;
            break;
          }
          continue;
        }
        const slot = isFree(day, want);
        // Arrival evening and departure morning: only things close to the hotel, or an easy evening sight on arrival.
        const ok = fullDay || c.item.near || (day.label === "Arrival" && c.item.kind === "sight" && want === "Evening");
        if (slot && ok) {
          slot.item = c.item;
          placed = true;
          break;
        }
      }
      if (placed) break;
    }
  }
  for (const day of days) {
    for (const s of day.slots) {
      if (s.item.kind === "free" && !s.item.title) {
        const lastDay = day.label === "Departure";
        s.item = {
          kind: "free",
          title: lastDay ? `Slow breakfast and packing up` : s.time === "Evening" ? `Easy evening around ${stay.hotel.area}` : `Free time in ${stay.hotel.area}`,
          detail: relaxed && !lastDay ? "Kept open for a slower pace" : undefined,
        };
      }
    }
    day.slots.sort((a, b) => order.indexOf(a.time) - order.indexOf(b.time));
  }

  const checkOut = toISODate(addDays(start, nights));
  const q = new URLSearchParams({ checkIn: input.start, checkOut, guests: String(Math.min(guests, stay.room.sleeps)), room: stay.room.id });
  return {
    input: { ...input, nights, guests },
    destination,
    stay,
    alternatives,
    days,
    perksInPlan: days.flatMap((d) => d.slots).filter((s) => s.item.kind === "perk").length,
    perksAvailable: byPartner.size,
    checkOut,
    bookHref: `/hotels/${stay.hotel.slug}?${q}`,
  };
}

/** Plans live in the URL, so they can be shared and reopened. */
export function planToQuery(i: TripInput) {
  const q = new URLSearchParams({ d: i.destination, from: i.start, n: String(i.nights), g: String(i.guests) });
  if (i.budget) q.set("b", String(i.budget));
  if (i.interests.length) q.set("i", i.interests.join(","));
  if (i.hotel) q.set("h", i.hotel);
  return q.toString();
}

export function planFromQuery(q: URLSearchParams): TripInput | undefined {
  const destination = q.get("d");
  const start = q.get("from");
  if (!destination || !start || !getDestination(destination) || !parseDate(start)) return undefined;
  const ids = interests.map((x) => x.id as string);
  return {
    destination,
    start,
    nights: Number(q.get("n")) || 3,
    guests: Number(q.get("g")) || 2,
    budget: Number(q.get("b")) || 0,
    interests: (q.get("i") ?? "").split(",").filter((x): x is Interest => ids.includes(x)),
    hotel: q.get("h") ?? undefined,
  };
}
