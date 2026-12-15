/**
 * The WhatsApp passport bot: what it understands and what it answers.
 *
 * It knows nothing about where data lives or how messages travel. The demo page gives it the
 * browser's data; the webhook gives it the database. It also keeps no memory: every button
 * carries the passport and offer it is about, and each tap is checked again from scratch.
 */

import { site } from "../site";

export interface BotVendor {
  id: string;
  name: string;
  town: string;
  live: boolean;
}

export interface BotOffer {
  id: string;
  title: string;
  terms?: string;
  minBill?: number;
  ok: boolean;
  /** Why it can't be used right now. */
  reason?: string;
}

export type BotCheck =
  | { status: "not-found" | "cancelled" | "locked" | "wrong-destination" | "too-many" }
  | { status: "not-started" | "ended"; date: string }
  | { status: "valid"; guest: string; guests: number; until: string; offers: BotOffer[] };

export type BotRedeem = { ok: true; title: string; guest: string; time: string } | { ok: false; reason: string };

export interface BotStore {
  vendorByPhone(phone: string): Promise<BotVendor | null>;
  check(vendor: BotVendor, code: string): Promise<BotCheck>;
  redeem(vendor: BotVendor, code: string, offerId: string): Promise<BotRedeem>;
  today(vendor: BotVendor): Promise<{ title: string; count: number }[]>;
}

/** Either typed text, or the id of a tapped button or list row. */
export type BotInput = { text: string } | { tap: string };

export type BotReply =
  | { type: "text"; body: string }
  | { type: "buttons"; body: string; buttons: { id: string; title: string }[] }
  | { type: "list"; body: string; button: string; rows: { id: string; title: string; description?: string }[] };

// WhatsApp's own limits.
const ROW_TITLE = 24;
const ROW_DESCRIPTION = 72;
const MAX_ROWS = 10;
const PAGE = MAX_ROWS - 1; // leaves a row for "More offers"

const cut = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);
const pretty = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`;
const text = (body: string): BotReply => ({ type: "text", body });

const isCode = (s: string) => /^[A-Z0-9]{8}$/.test(s) && /[A-Z]/.test(s) && /[0-9]/.test(s);

/** Finds a passport code in whatever was typed: "m4px 7qrt", "Verify M4PX-7QRT", a passport link… */
export function findCode(input: string): string | null {
  const s = input.toUpperCase();
  const whole = s.replace(/[\s-]/g, "");
  if (isCode(whole)) return whole;
  for (const m of s.matchAll(/(?<![A-Z0-9])([A-Z0-9]{8}|[A-Z0-9]{4}[\s-][A-Z0-9]{4})(?![A-Z0-9])/g)) {
    const code = m[1].replace(/[\s-]/g, "");
    if (isCode(code)) return code;
  }
  return null;
}

const help = (vendor: BotVendor): BotReply => ({
  type: "buttons",
  body: `Namaste, *${vendor.name}* 👋\n\nSend me a guest’s 8-character passport code and I’ll show the offers they can use.\n\nExample: K7QM 4XPA`,
  buttons: [{ id: "today", title: "Today’s redemptions" }],
});

async function showOffers(vendor: BotVendor, code: string, store: BotStore, page = 0): Promise<BotReply> {
  const c = await store.check(vendor, code);
  switch (c.status) {
    case "too-many":
      return text("Too many codes checked in a short time. Please wait 10 minutes and try again.");
    case "not-found":
      return text(`❌ No passport with the code *${pretty(code)}*.\n\nCheck each character with the guest and send it again.`);
    case "cancelled":
      return text(`❌ Passport *${pretty(code)}* was deactivated because the booking was cancelled.`);
    case "locked":
      return text(`🔒 Passport *${pretty(code)}* isn’t unlocked yet.\n\nThe guest can unlock it on the LocalMiles site in a minute (₹99 covers every trip for a year), then send the code again.`);
    case "wrong-destination":
      return text(`❌ This passport is for a stay in another town. Only guests staying in ${vendor.town} can use offers here.`);
    case "not-started":
      return text(`⏳ This guest’s stay hasn’t started. The passport works from *${c.date}*.`);
    case "ended":
      return text(`❌ This passport expired on *${c.date}*.`);
  }
  const head = `✅ *Valid passport* ${pretty(code)}\n${c.guest} · ${c.guests} ${c.guests === 1 ? "guest" : "guests"} · until ${c.until}`;
  const usable = c.offers.filter((o) => o.ok);
  const blocked = c.offers.filter((o) => !o.ok);
  const unavailable = blocked.length ? `\n\nNot available:\n${blocked.slice(0, 5).map((o) => `• ${cut(o.title, 60)}: ${o.reason}`).join("\n")}` : "";
  if (!usable.length) return text(`${head}\n\nThere are no offers to redeem right now.${unavailable}`);

  const paged = usable.length > MAX_ROWS;
  const start = paged && page * PAGE < usable.length ? page * PAGE : 0;
  const shown = paged ? usable.slice(start, start + PAGE) : usable;
  const rows: { id: string; title: string; description?: string }[] = shown.map((o) => ({
    id: `offer:${code}:${o.id}`,
    title: cut(o.title, ROW_TITLE),
    description: cut(o.title.length > ROW_TITLE ? o.title : (o.terms ?? ""), ROW_DESCRIPTION) || undefined,
  }));
  if (paged) rows.push({ id: `offers:${code}:${start + PAGE < usable.length ? start / PAGE + 1 : 0}`, title: start + PAGE < usable.length ? "More offers" : "Back to first offers" });
  return { type: "list", body: `${head}\n\nWhich offer is the guest using?${unavailable}`, button: "Choose offer", rows };
}

async function confirmOffer(vendor: BotVendor, code: string, offerId: string, store: BotStore): Promise<BotReply> {
  const c = await store.check(vendor, code);
  const offer = c.status === "valid" ? c.offers.find((o) => o.id === offerId) : undefined;
  // An old button, or something changed since the list was sent: show the current picture.
  if (c.status !== "valid" || !offer?.ok) return showOffers(vendor, code, store);
  const bill = offer.minBill ? `\n\n⚠️ Only if the bill is ₹${offer.minBill.toLocaleString("en-IN")} or more.` : "";
  return {
    type: "buttons",
    body: `Redeem *${offer.title}* for ${c.guest}?${offer.terms ? `\n\n${cut(offer.terms, 400)}` : ""}${bill}`,
    buttons: [
      { id: `redeem:${code}:${offerId}`, title: "Redeem" },
      { id: `offers:${code}:0`, title: "Back to offers" },
    ],
  };
}

export async function handleMessage(phone: string, input: BotInput, store: BotStore): Promise<BotReply[]> {
  const vendor = await store.vendorByPhone(phone);
  if (!vendor) return [text(`This number isn’t linked to a ${site.name} partner.\n\nAre you a traveller? Show your passport at the counter and the shop will redeem your perk.\n\nDo you run a business? Sign up on our website, then ask us to link this number.`)];
  if (!vendor.live) return [text(`*${vendor.name}* is still being reviewed. You can redeem passports here once it’s approved.`)];

  if ("tap" in input) {
    const [action, code = "", arg = ""] = input.tap.split(":");
    if (action === "today") return [await todaySummary(vendor, store)];
    if (isCode(code)) {
      if (action === "offers") return [await showOffers(vendor, code, store, Math.max(0, Number(arg) || 0))];
      if (action === "offer" && arg) return [await confirmOffer(vendor, code, arg, store)];
      if (action === "redeem" && arg) {
        const r = await store.redeem(vendor, code, arg);
        // A double tap, or WhatsApp resending a tap we already saved.
        if (!r.ok && r.reason === "Redeemed just now") return [text(`✅ Already redeemed a moment ago for ${pretty(code)}. It was counted once, so you can give the guest their perk.`)];
        if (!r.ok) return [text(`❌ Not redeemed: ${r.reason}.`)];
        return [{ type: "buttons", body: `🎉 *Redeemed*\n${r.title}\n${r.guest} · ${pretty(code)} · ${r.time}\n\nGive the guest their perk. It now shows as used on their passport.`, buttons: [{ id: `offers:${code}:0`, title: "Add another offer" }, { id: "today", title: "Today’s redemptions" }] }];
      }
    }
    return [help(vendor)];
  }

  const code = findCode(input.text);
  if (code) return [await showOffers(vendor, code, store)];
  if (/\btoday\b/i.test(input.text)) return [await todaySummary(vendor, store)];
  // Looks like a mistyped code: some digits, roughly the right length.
  const compact = input.text.replace(/[\s-]/g, "");
  if (/^[A-Za-z0-9]{5,11}$/.test(compact) && /\d/.test(compact)) return [text("That doesn’t look like a passport code. Codes are 8 letters and numbers, like K7QM 4XPA. Ask the guest to show it again.")];
  return [help(vendor)];
}

async function todaySummary(vendor: BotVendor, store: BotStore): Promise<BotReply> {
  const rows = await store.today(vendor);
  if (!rows.length) return text("No redemptions yet today. Send a passport code to start.");
  const total = rows.reduce((n, r) => n + r.count, 0);
  return text(`*Today: ${total} ${total === 1 ? "redemption" : "redemptions"}*\n${rows.slice(0, 20).map((r) => `• ${cut(r.title, 60)}: ${r.count}`).join("\n")}`);
}
