/**
 * The WhatsApp passport bot: what it understands and what it answers.
 *
 * It knows nothing about where data lives or how messages travel. The demo page gives it the
 * browser's data; the webhook gives it the database. It also keeps no memory: every button
 * carries the passport and offer it is about, and each tap is checked again from scratch.
 */

import { site } from "../site";

export type BotLang = "en" | "hi";

export interface BotVendor {
  id: string;
  name: string;
  town: string;
  live: boolean;
  /** Language this number chose for replies. Missing = English. */
  lang?: BotLang;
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
  /** Remembers the language for this number. */
  setLang(vendor: BotVendor, lang: BotLang): Promise<void>;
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

// Every reply in English and Hindi. Hindi is for shop owners who prefer it; offer titles stay as the shop wrote them.
const hiReasons: [RegExp, string][] = [
  [/^Redeemed just now$/, "अभी-अभी रिडीम हुआ"],
  [/^Paused$/, "रुका हुआ है"],
  [/^Not approved by the platform$/, "LocalMiles से मंज़ूर नहीं"],
  [/^Not started yet$/, "अभी शुरू नहीं हुआ"],
  [/^Expired$/, "ख़त्म हो गया"],
  [/^Total limit reached$/, "कुल सीमा पूरी"],
  [/^Already used with this passport$/, "इस पासपोर्ट पर पहले ही इस्तेमाल हो चुका"],
  [/^Can’t be clubbed with other offers$/, "दूसरे ऑफ़र के साथ नहीं मिल सकता"],
  [/^Can’t be clubbed with “(.+)”$/, "“$1” के साथ नहीं मिल सकता"],
];
export const reasonIn = (lang: BotLang, reason = "") => (lang === "hi" ? hiReasons.reduce((out, [re, hi]) => (re.test(reason) ? reason.replace(re, hi) : out), reason) : reason);

const T = {
  en: {
    help: (name: string) => `Namaste, *${name}* 👋\n\nSend me a guest’s 8-character passport code and I’ll show the offers they can use.\n\nExample: K7QM 4XPA`,
    todayBtn: "Today’s redemptions",
    langBtn: "हिंदी में",
    langSet: "Okay, I’ll reply in English.",
    tooMany: "Too many codes checked in a short time. Please wait 10 minutes and try again.",
    notFound: (c: string) => `❌ No passport with the code *${c}*.\n\nCheck each character with the guest and send it again.`,
    cancelled: (c: string) => `❌ Passport *${c}* was deactivated because the booking was cancelled.`,
    locked: (c: string) => `🔒 Passport *${c}* isn’t unlocked yet.\n\nThe guest can unlock it on the LocalMiles site in a minute (₹99 covers every trip for a year), then send the code again.`,
    wrongTown: (town: string) => `❌ This passport is for a stay in another town. Only guests staying in ${town} can use offers here.`,
    notStarted: (d: string) => `⏳ This guest’s stay hasn’t started. The passport works from *${d}*.`,
    ended: (d: string) => `❌ This passport expired on *${d}*.`,
    valid: (c: string, guest: string, n: number, until: string) => `✅ *Valid passport* ${c}\n${guest} · ${n} ${n === 1 ? "guest" : "guests"} · until ${until}`,
    notAvailable: "Not available:",
    noOffers: "There are no offers to redeem right now.",
    which: "Which offer is the guest using?",
    choose: "Choose offer",
    more: "More offers",
    first: "Back to first offers",
    minBill: (n: string) => `⚠️ Only if the bill is ₹${n} or more.`,
    confirm: (title: string, guest: string) => `Redeem *${title}* for ${guest}?`,
    redeemBtn: "Redeem",
    backBtn: "Back to offers",
    notLinked: (brand: string) => `This number isn’t linked to a ${brand} partner.\n\nAre you a traveller? Show your passport at the counter and the shop will redeem your perk.\n\nDo you run a business? Sign up on our website, then ask us to link this number.`,
    inReview: (name: string) => `*${name}* is still being reviewed. You can redeem passports here once it’s approved.`,
    already: (c: string) => `✅ Already redeemed a moment ago for ${c}. It was counted once, so you can give the guest their perk.`,
    notRedeemed: (why: string) => `❌ Not redeemed: ${why}.`,
    redeemed: (title: string, guest: string, c: string, time: string) => `🎉 *Redeemed*\n${title}\n${guest} · ${c} · ${time}\n\nGive the guest their perk. It now shows as used on their passport.`,
    anotherBtn: "Add another offer",
    badCode: "That doesn’t look like a passport code. Codes are 8 letters and numbers, like K7QM 4XPA. Ask the guest to show it again.",
    noneToday: "No redemptions yet today. Send a passport code to start.",
    todayHead: (n: number) => `*Today: ${n} ${n === 1 ? "redemption" : "redemptions"}*`,
  },
  hi: {
    help: (name: string) => `नमस्ते, *${name}* 👋\n\nमेहमान का 8 अक्षरों वाला पासपोर्ट कोड भेजिए। मैं बताऊँगा कि वे कौन-से ऑफ़र ले सकते हैं।\n\nउदाहरण: K7QM 4XPA`,
    todayBtn: "आज के रिडीम",
    langBtn: "English",
    langSet: "ठीक है, अब मैं हिंदी में जवाब दूँगा।",
    tooMany: "थोड़ी देर में बहुत सारे कोड जाँचे गए। कृपया 10 मिनट रुककर फिर कोशिश करें।",
    notFound: (c: string) => `❌ *${c}* कोड वाला कोई पासपोर्ट नहीं मिला।\n\nमेहमान के साथ हर अक्षर मिलाकर दोबारा भेजिए।`,
    cancelled: (c: string) => `❌ पासपोर्ट *${c}* बंद है, क्योंकि बुकिंग रद्द हो गई थी।`,
    locked: (c: string) => `🔒 पासपोर्ट *${c}* अभी अनलॉक नहीं हुआ है।\n\nमेहमान LocalMiles साइट पर एक मिनट में इसे अनलॉक कर सकते हैं (₹99 में साल भर की सभी यात्राएँ)। फिर कोड दोबारा भेजिए।`,
    wrongTown: (town: string) => `❌ यह पासपोर्ट किसी दूसरे शहर में ठहरने का है। यहाँ सिर्फ़ ${town} में ठहरे मेहमान ऑफ़र ले सकते हैं।`,
    notStarted: (d: string) => `⏳ मेहमान का ठहराव अभी शुरू नहीं हुआ। पासपोर्ट *${d}* से चलेगा।`,
    ended: (d: string) => `❌ यह पासपोर्ट *${d}* को ख़त्म हो गया।`,
    valid: (c: string, guest: string, n: number, until: string) => `✅ *पासपोर्ट सही है* ${c}\n${guest} · ${n} मेहमान · ${until} तक`,
    notAvailable: "अभी नहीं मिल सकते:",
    noOffers: "अभी रिडीम करने के लिए कोई ऑफ़र नहीं है।",
    which: "मेहमान कौन-सा ऑफ़र ले रहे हैं?",
    choose: "ऑफ़र चुनें",
    more: "और ऑफ़र",
    first: "पहले ऑफ़र पर लौटें",
    minBill: (n: string) => `⚠️ सिर्फ़ तब, जब बिल ₹${n} या उससे ज़्यादा हो।`,
    confirm: (title: string, guest: string) => `${guest} के लिए *${title}* रिडीम करें?`,
    redeemBtn: "रिडीम करें",
    backBtn: "ऑफ़र पर लौटें",
    notLinked: (brand: string) => `यह नंबर किसी ${brand} पार्टनर से जुड़ा नहीं है।\n\nक्या आप यात्री हैं? काउंटर पर अपना पासपोर्ट दिखाइए, दुकान आपका ऑफ़र रिडीम कर देगी।\n\nक्या आपका कोई बिज़नेस है? हमारी वेबसाइट पर साइन अप करें, फिर हमसे यह नंबर जोड़ने को कहें।`,
    inReview: (name: string) => `*${name}* की जाँच अभी चल रही है। मंज़ूरी मिलते ही आप यहाँ पासपोर्ट रिडीम कर पाएँगे।`,
    already: (c: string) => `✅ ${c} के लिए यह अभी-अभी रिडीम हो चुका है। इसे एक ही बार गिना गया है, आप मेहमान को ऑफ़र दे सकते हैं।`,
    notRedeemed: (why: string) => `❌ रिडीम नहीं हुआ: ${why}।`,
    redeemed: (title: string, guest: string, c: string, time: string) => `🎉 *रिडीम हो गया*\n${title}\n${guest} · ${c} · ${time}\n\nमेहमान को उनका ऑफ़र दीजिए। उनके पासपोर्ट पर यह अब इस्तेमाल हुआ दिखेगा।`,
    anotherBtn: "एक और ऑफ़र",
    badCode: "यह पासपोर्ट कोड नहीं लगता। कोड में 8 अक्षर और अंक होते हैं, जैसे K7QM 4XPA। मेहमान से दोबारा दिखाने को कहिए।",
    noneToday: "आज अभी तक कुछ रिडीम नहीं हुआ। शुरू करने के लिए पासपोर्ट कोड भेजिए।",
    todayHead: (n: number) => `*आज: ${n} रिडीम*`,
  },
};
const t = (vendor: BotVendor) => T[vendor.lang ?? "en"];

const help = (vendor: BotVendor): BotReply => ({
  type: "buttons",
  body: t(vendor).help(vendor.name),
  buttons: [
    { id: "today", title: t(vendor).todayBtn },
    { id: `lang:${vendor.lang === "hi" ? "en" : "hi"}`, title: t(vendor).langBtn },
  ],
});

async function showOffers(vendor: BotVendor, code: string, store: BotStore, page = 0): Promise<BotReply> {
  const c = await store.check(vendor, code);
  const m = t(vendor);
  switch (c.status) {
    case "too-many":
      return text(m.tooMany);
    case "not-found":
      return text(m.notFound(pretty(code)));
    case "cancelled":
      return text(m.cancelled(pretty(code)));
    case "locked":
      return text(m.locked(pretty(code)));
    case "wrong-destination":
      return text(m.wrongTown(vendor.town));
    case "not-started":
      return text(m.notStarted(c.date));
    case "ended":
      return text(m.ended(c.date));
  }
  const head = m.valid(pretty(code), c.guest, c.guests, c.until);
  const usable = c.offers.filter((o) => o.ok);
  const blocked = c.offers.filter((o) => !o.ok);
  const unavailable = blocked.length ? `\n\n${m.notAvailable}\n${blocked.slice(0, 5).map((o) => `• ${cut(o.title, 60)}: ${reasonIn(vendor.lang ?? "en", o.reason)}`).join("\n")}` : "";
  if (!usable.length) return text(`${head}\n\n${m.noOffers}${unavailable}`);

  const paged = usable.length > MAX_ROWS;
  const start = paged && page * PAGE < usable.length ? page * PAGE : 0;
  const shown = paged ? usable.slice(start, start + PAGE) : usable;
  const rows: { id: string; title: string; description?: string }[] = shown.map((o) => ({
    id: `offer:${code}:${o.id}`,
    title: cut(o.title, ROW_TITLE),
    description: cut(o.title.length > ROW_TITLE ? o.title : (o.terms ?? ""), ROW_DESCRIPTION) || undefined,
  }));
  if (paged) rows.push({ id: `offers:${code}:${start + PAGE < usable.length ? start / PAGE + 1 : 0}`, title: start + PAGE < usable.length ? m.more : m.first });
  return { type: "list", body: `${head}\n\n${m.which}${unavailable}`, button: m.choose, rows };
}

async function confirmOffer(vendor: BotVendor, code: string, offerId: string, store: BotStore): Promise<BotReply> {
  const c = await store.check(vendor, code);
  const offer = c.status === "valid" ? c.offers.find((o) => o.id === offerId) : undefined;
  // An old button, or something changed since the list was sent: show the current picture.
  if (c.status !== "valid" || !offer?.ok) return showOffers(vendor, code, store);
  const m = t(vendor);
  const bill = offer.minBill ? `\n\n${m.minBill(offer.minBill.toLocaleString("en-IN"))}` : "";
  return {
    type: "buttons",
    body: `${m.confirm(offer.title, c.guest)}${offer.terms ? `\n\n${cut(offer.terms, 400)}` : ""}${bill}`,
    buttons: [
      { id: `redeem:${code}:${offerId}`, title: m.redeemBtn },
      { id: `offers:${code}:0`, title: m.backBtn },
    ],
  };
}

export async function handleMessage(phone: string, input: BotInput, store: BotStore): Promise<BotReply[]> {
  const vendor = await store.vendorByPhone(phone);
  // Unknown numbers get both languages, since we can't know their choice yet.
  if (!vendor) return [text(`${T.en.notLinked(site.name)}\n\n—\n\n${T.hi.notLinked(site.name)}`)];
  const m = t(vendor);
  if (!vendor.live) return [text(m.inReview(vendor.name))];

  // "Hindi" / "हिंदी" / "English", typed or tapped, switches the language for this number.
  const wanted: BotLang | null =
    "tap" in input ? (input.tap === "lang:hi" ? "hi" : input.tap === "lang:en" ? "en" : null) : /^\s*(hindi|हिंदी|हिन्दी)\s*$/i.test(input.text) ? "hi" : /^\s*english\s*$/i.test(input.text) ? "en" : null;
  if (wanted) {
    await store.setLang(vendor, wanted);
    const next = { ...vendor, lang: wanted };
    return [text(T[wanted].langSet), help(next)];
  }

  if ("tap" in input) {
    const [action, code = "", arg = ""] = input.tap.split(":");
    if (action === "today") return [await todaySummary(vendor, store)];
    if (isCode(code)) {
      if (action === "offers") return [await showOffers(vendor, code, store, Math.max(0, Number(arg) || 0))];
      if (action === "offer" && arg) return [await confirmOffer(vendor, code, arg, store)];
      if (action === "redeem" && arg) {
        const r = await store.redeem(vendor, code, arg);
        // A double tap, or WhatsApp resending a tap we already saved.
        if (!r.ok && r.reason === "Redeemed just now") return [text(m.already(pretty(code)))];
        if (!r.ok) return [text(m.notRedeemed(reasonIn(vendor.lang ?? "en", r.reason)))];
        return [{ type: "buttons", body: m.redeemed(r.title, r.guest, pretty(code), r.time), buttons: [{ id: `offers:${code}:0`, title: m.anotherBtn }, { id: "today", title: m.todayBtn }] }];
      }
    }
    return [help(vendor)];
  }

  const code = findCode(input.text);
  if (code) return [await showOffers(vendor, code, store)];
  if (/\btoday\b|^\s*आज\s*$/i.test(input.text)) return [await todaySummary(vendor, store)];
  // Looks like a mistyped code: some digits, roughly the right length.
  const compact = input.text.replace(/[\s-]/g, "");
  if (/^[A-Za-z0-9]{5,11}$/.test(compact) && /\d/.test(compact)) return [text(m.badCode)];
  return [help(vendor)];
}

async function todaySummary(vendor: BotVendor, store: BotStore): Promise<BotReply> {
  const rows = await store.today(vendor);
  if (!rows.length) return text(t(vendor).noneToday);
  const total = rows.reduce((n, r) => n + r.count, 0);
  return text(`${t(vendor).todayHead(total)}\n${rows.slice(0, 20).map((r) => `• ${cut(r.title, 60)}: ${r.count}`).join("\n")}`);
}
