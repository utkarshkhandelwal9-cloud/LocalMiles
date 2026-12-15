"use client";

import type { BookingStatus, BusinessVendorData, Offer, OfferKind, Redemption, RoomCategory, StayVendorData, StoredBooking } from "@/lib/types";
import { getState, update } from "@/lib/store";
import { getSupabaseBrowser } from "./client";
import { isRealAccountId } from "./auth";

/**
 * Keeps a real vendor's dashboard and the database in step.
 * - pull*: on opening the dashboard, the database wins (status, rooms, rates, offers, bookings, redemptions).
 * - push*: after every save in the dashboard, the vendor's own rows are written back (row-level security limits it to them).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (s: string) => UUID.test(s);
const webOnly = (urls: string[]) => urls.filter((u) => /^https:\/\//.test(u)).slice(0, 20);
const toDbKind = (k: OfferKind) => (k === "special-price" ? "special_price" : k);
const fromDbKind = (k: string): OfferKind => (k === "special_price" ? "special-price" : (k as OfferKind));
const toDbStatus = (s: BookingStatus) => s.replace("-", "_");
const fromDbStatus = (s: string) => s.replace("_", "-") as BookingStatus;

export const isRealVendor = (id: string | undefined) => !!getSupabaseBrowser() && isRealAccountId(id);

// ── Hotels & stays ─────────────────────────────────────────────

type DbRoom = { id: string; code: string | null; name: string; sleeps: number; bed: string; size: string; base_price: number; units: number; features: string[] };

/** Room id used by the website: the room code when there is one, so bookings and links stay stable. */
const roomKey = (r: { id: string; code: string | null }) => r.code ?? r.id;

export async function pullStays(vendorId: string) {
  const sb = getSupabaseBrowser();
  if (!sb || !isRealAccountId(vendorId)) return;
  const { data: p } = await sb.from("properties").select("id, slug, status").eq("owner_id", vendorId).maybeSingle();
  if (!p) return;
  const { data: rooms } = await sb.from("room_types").select("id, code, name, sleeps, bed, size, base_price, units, features").eq("property_id", p.id).order("created_at");
  const ids = (rooms ?? []).map((r) => r.id);
  const [rates, inv, bookings] = await Promise.all([
    ids.length ? sb.from("room_rates").select("room_type_id, day, price").in("room_type_id", ids) : Promise.resolve({ data: [] }),
    ids.length ? sb.from("room_inventory").select("room_type_id, day, open_units").in("room_type_id", ids) : Promise.resolve({ data: [] }),
    sb.from("bookings").select("*, room_types(code)").eq("property_id", p.id).order("check_in"),
  ]);
  const keyOf = new Map((rooms ?? []).map((r: DbRoom) => [r.id, roomKey(r)]));
  update((s) => {
    const d = s.stays[vendorId];
    if (!d) return;
    d.property.status = p.status === "live" ? "live" : "in-review";
    d.property.hotelSlug = p.status === "live" ? p.slug : undefined;
    d.rooms = (rooms ?? []).map((r: DbRoom): RoomCategory => ({ id: roomKey(r), name: r.name, sleeps: r.sleeps, bed: r.bed, size: r.size, basePrice: r.base_price, units: r.units, features: r.features ?? [] }));
    d.rates = {};
    for (const r of (rates.data ?? []) as { room_type_id: string; day: string; price: number }[]) ((d.rates[keyOf.get(r.room_type_id)!] ??= {})[r.day] = r.price);
    d.inventory = {};
    for (const r of (inv.data ?? []) as { room_type_id: string; day: string; open_units: number }[]) ((d.inventory[keyOf.get(r.room_type_id)!] ??= {})[r.day] = r.open_units);
    const fromDb: StoredBooking[] = ((bookings.data ?? []) as Record<string, any>[]).map((b) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
      code: b.passport_code, hotelSlug: p.slug, roomId: b.room_types?.code ?? b.room_type_id, checkIn: b.check_in, checkOut: b.check_out,
      guests: b.guests, nights: b.nights, roomTotal: b.room_total, taxes: b.taxes, total: b.total,
      guest: { fullName: b.guest_name, email: b.guest_email ?? "", phone: b.guest_phone, requests: b.requests ?? undefined },
      createdAt: b.created_at, status: fromDbStatus(b.status), customerId: b.customer_id ?? undefined,
    }));
    const codes = new Set(fromDb.map((b) => b.code));
    s.bookings = [...fromDb, ...s.bookings.filter((b) => !codes.has(b.code))];
  });
}

export async function pushStays(vendorId: string) {
  const sb = getSupabaseBrowser();
  const d = getState().stays[vendorId];
  if (!sb || !d || !isRealAccountId(vendorId)) return;
  const { data: p } = await sb.from("properties").select("id").eq("owner_id", vendorId).maybeSingle();
  if (!p) return;
  const pr = d.property;
  await sb.from("properties").update({
    name: pr.name, type: pr.type, area: pr.area, address: pr.address, summary: pr.description.slice(0, 280), description: pr.description ? [pr.description] : [],
    check_in: pr.checkIn, check_out: pr.checkOut, contact_email: pr.contactEmail || null, contact_phone: pr.contactPhone || null,
    amenities: pr.amenities, photos: webOnly(pr.photos), maps_url: pr.mapsUrl ?? null,
  }).eq("id", p.id);

  const { data: existing } = await sb.from("room_types").select("id, code").eq("property_id", p.id);
  const dbId = new Map((existing ?? []).map((r) => [roomKey(r), r.id]));
  for (const r of d.rooms) {
    const row = { name: r.name, sleeps: r.sleeps, bed: r.bed, size: r.size, base_price: Math.max(1, r.basePrice), units: Math.max(0, r.units), features: r.features };
    if (dbId.has(r.id)) await sb.from("room_types").update(row).eq("id", dbId.get(r.id)!);
    else {
      const { data: made } = await sb.from("room_types").insert({ ...row, property_id: p.id, code: isUuid(r.id) ? null : r.id }).select("id").single();
      if (made) dbId.set(r.id, made.id);
    }
  }
  // Rooms removed in the dashboard. Rooms with bookings are kept (the database refuses), with no rooms left to sell.
  for (const [key, id] of dbId) {
    if (!d.rooms.some((r) => r.id === key)) {
      const { error } = await sb.from("room_types").delete().eq("id", id);
      if (error) await sb.from("room_types").update({ units: 0 }).eq("id", id);
    }
  }
  const rates = d.rooms.flatMap((r) => Object.entries(d.rates[r.id] ?? {}).filter(([, v]) => v > 0).map(([day, price]) => ({ room_type_id: dbId.get(r.id)!, day, price })));
  const inv = d.rooms.flatMap((r) => Object.entries(d.inventory[r.id] ?? {}).map(([day, open_units]) => ({ room_type_id: dbId.get(r.id)!, day, open_units: Math.max(0, open_units) })));
  if (rates.length) await sb.from("room_rates").upsert(rates.filter((x) => x.room_type_id));
  if (inv.length) await sb.from("room_inventory").upsert(inv.filter((x) => x.room_type_id));
}

/** The hotel changes a booking's status (checked in, checked out, cancelled). */
export async function pushBookingStatus(code: string, status: BookingStatus) {
  const sb = getSupabaseBrowser();
  if (!sb) return;
  await sb.from("bookings").update({ status: toDbStatus(status) }).eq("passport_code", code);
}

// ── Activities & businesses ────────────────────────────────────

type DbOffer = {
  id: string; kind: string; title: string; description: string; terms: string; valid_from: string; valid_until: string; active: boolean;
  per_passport_limit: number | null; total_limit: number | null; combinable: boolean; created_at: string; zone_ids: string[];
};

const offerFromDb = (o: DbOffer): Offer => ({
  id: o.id, kind: fromDbKind(o.kind), title: o.title, description: o.description, terms: o.terms, validFrom: o.valid_from, validUntil: o.valid_until,
  active: o.active, perPassportLimit: o.per_passport_limit, totalLimit: o.total_limit, combinable: o.combinable, createdAt: o.created_at, zoneIds: o.zone_ids,
});

export async function pullBusiness(vendorId: string) {
  const sb = getSupabaseBrowser();
  if (!sb || !isRealAccountId(vendorId)) return;
  const { data: b } = await sb.from("businesses").select("id, status").eq("owner_id", vendorId).maybeSingle();
  if (!b) return;
  const [offers, reds] = await Promise.all([
    sb.from("offers").select("*").eq("business_id", b.id).order("created_at", { ascending: false }),
    sb.from("redemptions").select("id, offer_id, passport_code, zone_id, bill_amount, redeemed_at, via, offers(title), bookings(guest_name, properties(name))").eq("business_id", b.id).order("redeemed_at"),
  ]);
  update((s) => {
    const d = s.businesses[vendorId];
    if (!d) return;
    d.profile.status = b.status === "live" ? "live" : "in-review";
    d.offers = ((offers.data ?? []) as DbOffer[]).map(offerFromDb);
    d.redemptions = ((reds.data ?? []) as Record<string, any>[]).map((r): Redemption => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
      id: r.id, offerId: r.offer_id, offerTitle: r.offers?.title ?? "Offer", code: r.passport_code, guestName: r.bookings?.guest_name ?? "Guest",
      hotelName: r.bookings?.properties?.name ?? "", redeemedAt: r.redeemed_at, zoneId: r.zone_id ?? undefined, billAmount: r.bill_amount ?? undefined, via: r.via,
    }));
  });
}

export async function pushBusiness(vendorId: string) {
  const sb = getSupabaseBrowser();
  const d = getState().businesses[vendorId];
  if (!sb || !d || !isRealAccountId(vendorId)) return;
  const { data: b } = await sb.from("businesses").select("id").eq("owner_id", vendorId).maybeSingle();
  if (!b) return;
  const pr = d.profile;
  await sb.from("businesses").update({
    name: pr.name, type: pr.type, area: pr.area, address: pr.address, description: pr.description, hours: pr.hours,
    contact_email: pr.contactEmail || null, contact_phone: pr.contactPhone || null, maps_url: pr.mapsUrl ?? null,
  }).eq("id", b.id);

  const renamed = new Map<string, string>();
  for (const o of d.offers) {
    const row = {
      kind: toDbKind(o.kind), title: o.title, description: o.description, terms: o.terms, valid_from: o.validFrom, valid_until: o.validUntil,
      active: o.active, per_passport_limit: o.perPassportLimit, total_limit: o.totalLimit, combinable: !!o.combinable,
    };
    if (isUuid(o.id)) await sb.from("offers").update(row).eq("id", o.id);
    else {
      const { data: made } = await sb.from("offers").insert({ ...row, business_id: b.id }).select("id").single();
      if (made) renamed.set(o.id, made.id);
    }
  }
  const { data: dbOffers } = await sb.from("offers").select("id").eq("business_id", b.id);
  const keep = new Set([...d.offers.map((o) => renamed.get(o.id) ?? o.id)]);
  for (const o of dbOffers ?? []) {
    if (!keep.has(o.id)) {
      // Offers that were already used stay in the records, paused.
      const { error } = await sb.from("offers").delete().eq("id", o.id);
      if (error) await sb.from("offers").update({ active: false }).eq("id", o.id);
    }
  }
  if (renamed.size) {
    update((s) => {
      const x = s.businesses[vendorId];
      if (!x) return;
      for (const o of x.offers) o.id = renamed.get(o.id) ?? o.id;
      for (const r of x.redemptions) r.offerId = renamed.get(r.offerId) ?? r.offerId;
    });
  }
}

// ── Passport checks at a business (database rules) ─────────────

export type RemoteOffer = { id: string; title: string; available: boolean; reason: string | null; terms: string };
export type RemoteCheck = {
  status: "invalid_format" | "not_found" | "cancelled" | "locked" | "wrong_destination" | "not_started" | "ended" | "valid";
  code?: string; guest_first_name?: string; hotel_name?: string; check_in?: string; check_out?: string; offers?: RemoteOffer[];
};

export async function checkPassportRemote(code: string): Promise<RemoteCheck | { error: string }> {
  const sb = getSupabaseBrowser()!;
  const { data, error } = await sb.rpc("verify_passport", { p_code: code });
  if (error) return { error: /approved/i.test(error.message) ? "Your business must be approved by LocalMiles before you can check passports." : /too many/i.test(error.message) ? "Too many checks in a few minutes. Please wait and try again." : "We couldn’t check this code. Please try again." };
  return data as RemoteCheck;
}

export async function redeemRemote(code: string, offerId: string, bill?: number): Promise<{ ok: true } | { ok: false; reason: string }> {
  const sb = getSupabaseBrowser()!;
  const { error } = await sb.rpc("redeem_offer", { p_code: code, p_offer: offerId, p_bill_amount: bill ?? null });
  return error ? { ok: false, reason: error.message.replace(/^.*?: /, "") } : { ok: true };
}

// ── Debounced pushes from the dashboard's save helpers ─────────

const timers = new Map<string, ReturnType<typeof setTimeout>>();
export function schedulePush(kind: "stays" | "business", vendorId: string) {
  if (!isRealVendor(vendorId)) return;
  const key = `${kind}:${vendorId}`;
  clearTimeout(timers.get(key));
  timers.set(key, setTimeout(() => void (kind === "stays" ? pushStays(vendorId) : pushBusiness(vendorId)).catch(() => undefined), 700));
}
