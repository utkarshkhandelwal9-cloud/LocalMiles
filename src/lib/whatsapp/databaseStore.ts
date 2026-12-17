import { formatDate } from "@/lib/format";
import type { BotCheck, BotOffer, BotStore } from "./bot";

/** Server only: calls the wa_* database functions from supabase/migrations/0005_whatsapp.sql. */
export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const res = await fetch(`${process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${fn} failed: ${res.status}`);
  const body = await res.text();
  return (body ? JSON.parse(body) : null) as T;
}

interface CheckRow {
  status: string;
  guest_first_name: string;
  guests: number;
  check_in: string;
  check_out: string;
  hotel_name: string | null;
  offers: { id: string; title: string; terms: string; min_bill: number | null; available: boolean; reason: string | null }[];
}

const day = (iso: string) => formatDate(iso, { day: "numeric", month: "short" });

export function databaseBotStore(phone: string, typed: boolean): BotStore {
  return {
    vendorByPhone: (p) => rpc("wa_vendor", { p_phone: p }),
    async check(_vendor, code): Promise<BotCheck> {
      const r = await rpc<CheckRow>("wa_check_passport", { p_phone: phone, p_code: code, p_count: typed });
      switch (r.status) {
        case "valid":
          return {
            status: "valid",
            guest: r.guest_first_name,
            guests: r.guests,
            until: day(r.check_out),
            hotel: r.hotel_name ?? undefined,
            offers: r.offers.map((o): BotOffer => ({ id: o.id, title: o.title, terms: o.terms, minBill: o.min_bill ?? undefined, ok: o.available, reason: o.reason ?? undefined })),
          };
        case "not_started":
          return { status: "not-started", date: day(r.check_in) };
        case "ended":
          return { status: "ended", date: day(r.check_out) };
        case "cancelled":
          return { status: "cancelled" };
        case "locked":
          return { status: "locked" };
        case "wrong_destination":
          return { status: "wrong-destination" };
        case "too_many":
          return { status: "too-many" };
        default:
          return { status: "not-found" };
      }
    },
    async redeem(_vendor, code, offerId, bill) {
      const r = await rpc<{ ok: true; title: string; guest_first_name: string; redeemed_at: string; bill: number } | { ok: false; reason: string }>("wa_redeem", { p_phone: phone, p_code: code, p_offer: offerId, p_bill: bill });
      if (!r.ok) return r;
      return { ok: true, title: r.title, guest: r.guest_first_name, bill: r.bill, time: new Date(r.redeemed_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) };
    },
    setPending: async (_vendor, code, offerId) => void (await rpc("wa_set_pending", { p_phone: phone, p_code: code, p_offer: offerId })),
    async pending() {
      const p = await rpc<{ code: string; offer_id: string } | null>("wa_pending", { p_phone: phone });
      return p ? { code: p.code, offerId: p.offer_id } : null;
    },
    today: () => rpc("wa_today", { p_phone: phone }),
    setLang: async (_vendor, lang) => void (await rpc("wa_set_lang", { p_phone: phone, p_lang: lang })),
  };
}
