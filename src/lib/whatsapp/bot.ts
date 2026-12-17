/**
 * The WhatsApp passport bot: what it understands and what it answers.
 *
 * It knows nothing about where data lives or how messages travel. The demo page gives it the
 * browser's data; the webhook gives it the database. It also keeps no memory: every button
 * carries the passport and offer it is about, and each tap is checked again from scratch.
 */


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
  | { status: "valid"; guest: string; guests: number; until: string; hotel?: string; offers: BotOffer[] };

export type BotRedeem = { ok: true; title: string; guest: string; time: string; bill: number } | { ok: false; reason: string };

export interface BotStore {
  vendorByPhone(phone: string): Promise<BotVendor | null>;
  check(vendor: BotVendor, code: string): Promise<BotCheck>;
  redeem(vendor: BotVendor, code: string, offerId: string, bill: number): Promise<BotRedeem>;
  /** Remembers the offer the shop picked, while it types the bill amount. */
  setPending(vendor: BotVendor, code: string, offerId: string): Promise<void>;
  /** The offer picked in the last 30 minutes, if any. */
  pending(vendor: BotVendor): Promise<{ code: string; offerId: string } | null>;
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
  [/^Bill amount needed$/, "बिल की रकम चाहिए"],
  [/^Bill must be at least ₹(\d+)$/, "बिल कम से कम ₹$1 होना चाहिए"],
];
export const reasonIn = (lang: BotLang, reason = "") => (lang === "hi" ? hiReasons.reduce((out, [re, hi]) => (re.test(reason) ? reason.replace(re, hi) : out), reason) : reason);

const T = {
  en: {
    help: (name: string) => `Hello Buddy! 🐾 Miles here, at your service, *${name}*.\n\nSend me a guest’s 8-character passport code and I’ll sniff out the offers they can use today.\n\nExample: K7QM 4XPA`,
    todayBtn: "Today’s redemptions",
    langBtn: "हिंदी में",
    langSet: "Got it, English from here on. 🐾",
    tooMany: "🐾 Whoa, that’s a lot of codes in a short time. Let me catch my breath: try again in 10 minutes.",
    notFound: (c: string) => `🐾 I sniffed everywhere, but there’s no passport with the code *${c}*.\n\nCheck each letter and number with the guest, then send it again.`,
    cancelled: (c: string) => `❌ Passport *${c}* is switched off because the booking was cancelled. No perks on this one, sorry.`,
    locked: (c: string) => `🔒 Passport *${c}* isn’t unlocked yet.\n\nThe guest can unlock it on localmiles.in in a minute (₹99 covers every trip for a year). Then send me the code again.`,
    wrongTown: (town: string) => `🐾 This passport is for a stay in another town. Only guests staying in ${town} can use offers here.`,
    notStarted: (d: string) => `⏳ Not yet! This guest’s stay starts later. Their passport works from *${d}*.`,
    ended: (d: string) => `❌ This passport expired on *${d}*. Hope they had a lovely trip!`,
    valid: (c: string, guest: string, n: number, until: string, hotel?: string) => `✅ *Good to go!* ${c}\n${guest} · ${n} ${n === 1 ? "guest" : "guests"} · until ${until}${hotel ? `\n🏨 Staying at ${hotel}` : ""}`,
    notAvailable: "Not available right now:",
    noOffers: "No offers to redeem right now. 🐾",
    which: "Which offer is the guest using?",
    choose: "Choose offer",
    more: "More offers",
    first: "Back to first offers",
    minBill: (n: string) => `⚠️ Only if the bill is ₹${n} or more.`,
    picked: (title: string, guest: string) => `*${title}* for ${guest}.`,
    askBill: "💬 Type the total bill amount in ₹, like *850*.",
    lowBill: (n: string) => `🐾 This offer needs a bill of at least ₹${n}. Type the bill amount again, or go back to the offers.`,
    noPending: "🐾 I’m not sure which offer that bill is for. Send the guest’s passport code and pick an offer first.",
    confirm: (title: string, guest: string, bill: string) => `Redeem *${title}* for ${guest}?\nBill: *₹${bill}*`,
    redeemBtn: "Redeem",
    backBtn: "Back to offers",
    inReview: (name: string) => `🐾 Our team is still checking *${name}*. As soon as it’s approved, you can redeem passports right here.`,
    already: (c: string) => `✅ Already done! This was redeemed a moment ago for ${c} and counted once. Go ahead and give the guest their perk.`,
    notRedeemed: (why: string) => `❌ Couldn’t redeem: ${why}.`,
    redeemed: (title: string, guest: string, c: string, time: string, bill: string) => `🎉 *Redeemed!* Tail wagging.\n${title}\n${guest} · ${c} · ${time}\nBill: ₹${bill}\n\nGive the guest their perk. It now shows as used on their passport.`,
    anotherBtn: "Add another offer",
    badCode: "🐾 Hmm, that doesn’t smell like a passport code. Codes have 8 letters and numbers, like K7QM 4XPA. Ask the guest to show it again.",
    noneToday: "No redemptions yet today. Send me a passport code to get started. 🐾",
    todayHead: (n: number) => `*Today: ${n} ${n === 1 ? "redemption" : "redemptions"}* 🐾`,
    // For numbers that aren't linked to a shop: travellers, curious people, new businesses.
    menu: "Namaste! 🐾 I’m Miles, a Rishikesh street dog who knows every chai stall, café and rafting camp in town.\n\nLocalMiles helps you travel like a local: book stays straight with the hotel, then use your Digital Passport for perks at local spots.\n\nHow can I help?",
    tripBtn: "I’m travelling",
    bizBtn: "I run a business",
    talkBtn: "Talk to us",
    trip: (url: string) => `Lovely! 🐾 Here’s how it works:\n\n1. Book your stay on LocalMiles.\n2. Once the hotel confirms, unlock your Digital Passport (₹99 covers every trip for a year).\n3. Show your passport code at partner cafés, shops and tours to get your perks.\n\nWe’re live in Rishikesh, with more towns coming soon.\n\n👉 ${url}`,
    biz: (url: string) => `Hello Buddy, welcome! 🐾 Cafés, shops, tours and stays can all join LocalMiles. Hotels pay zero commission.\n\n1. Sign up: ${url}\n2. Our team checks and approves your listing.\n3. We link your WhatsApp number, and you can redeem guests’ passports right here, no login needed.`,
    talk: (email: string) => `Happy to help! 😊Write to our team at ${email} and a human (not a pet) will get back to you.`,
  },
  hi: {
    help: (name: string) => `हैलो बडी! 🐾 *${name}*, मैं माइल्स, आपकी सेवा में।\n\nमेहमान का 8 अक्षरों वाला पासपोर्ट कोड भेजिए, मैं सूँघकर बता दूँगा कि आज वे कौन-से ऑफ़र ले सकते हैं।\n\nउदाहरण: K7QM 4XPA`,
    todayBtn: "आज के रिडीम",
    langBtn: "English",
    langSet: "ठीक है, अब से हिंदी में बात करेंगे। 🐾",
    tooMany: "🐾 अरे, थोड़ी देर में बहुत सारे कोड आ गए। ज़रा साँस लेने दीजिए: 10 मिनट बाद फिर कोशिश करें।",
    notFound: (c: string) => `🐾 मैंने हर जगह सूँघा, पर *${c}* कोड वाला कोई पासपोर्ट नहीं मिला।\n\nमेहमान के साथ हर अक्षर और अंक मिलाकर दोबारा भेजिए।`,
    cancelled: (c: string) => `❌ पासपोर्ट *${c}* बंद है, क्योंकि बुकिंग रद्द हो गई थी। इस पर कोई ऑफ़र नहीं मिलेगा।`,
    locked: (c: string) => `🔒 पासपोर्ट *${c}* अभी अनलॉक नहीं हुआ है।\n\nमेहमान localmiles.in पर एक मिनट में इसे अनलॉक कर सकते हैं (₹99 में साल भर की सभी यात्राएँ)। फिर मुझे कोड दोबारा भेजिए।`,
    wrongTown: (town: string) => `🐾 यह पासपोर्ट किसी दूसरे शहर में ठहरने का है। यहाँ सिर्फ़ ${town} में ठहरे मेहमान ऑफ़र ले सकते हैं।`,
    notStarted: (d: string) => `⏳ अभी नहीं! मेहमान का ठहराव बाद में शुरू होगा। पासपोर्ट *${d}* से चलेगा।`,
    ended: (d: string) => `❌ यह पासपोर्ट *${d}* को ख़त्म हो गया। उम्मीद है उनकी यात्रा शानदार रही!`,
    valid: (c: string, guest: string, n: number, until: string, hotel?: string) => `✅ *सब ठीक है!* ${c}\n${guest} · ${n} मेहमान · ${until} तक${hotel ? `\n🏨 ${hotel} में ठहरे हैं` : ""}`,
    notAvailable: "अभी नहीं मिल सकते:",
    noOffers: "अभी रिडीम करने के लिए कोई ऑफ़र नहीं है। 🐾",
    which: "मेहमान कौन-सा ऑफ़र ले रहे हैं?",
    choose: "ऑफ़र चुनें",
    more: "और ऑफ़र",
    first: "पहले ऑफ़र पर लौटें",
    minBill: (n: string) => `⚠️ सिर्फ़ तब, जब बिल ₹${n} या उससे ज़्यादा हो।`,
    picked: (title: string, guest: string) => `${guest} के लिए *${title}*।`,
    askBill: "💬 कुल बिल की रकम ₹ में लिखिए, जैसे *850*।",
    lowBill: (n: string) => `🐾 इस ऑफ़र के लिए बिल कम से कम ₹${n} होना चाहिए। बिल की रकम फिर से लिखिए, या ऑफ़र पर लौटिए।`,
    noPending: "🐾 मुझे नहीं पता यह बिल किस ऑफ़र का है। पहले मेहमान का पासपोर्ट कोड भेजिए और ऑफ़र चुनिए।",
    confirm: (title: string, guest: string, bill: string) => `${guest} के लिए *${title}* रिडीम करें?\nबिल: *₹${bill}*`,
    redeemBtn: "रिडीम करें",
    backBtn: "ऑफ़र पर लौटें",
    inReview: (name: string) => `🐾 हमारी टीम अभी *${name}* की जाँच कर रही है। मंज़ूरी मिलते ही आप यहीं पासपोर्ट रिडीम कर पाएँगे।`,
    already: (c: string) => `✅ हो चुका है! ${c} के लिए यह अभी-अभी रिडीम हुआ और एक ही बार गिना गया। मेहमान को उनका ऑफ़र दे दीजिए।`,
    notRedeemed: (why: string) => `❌ रिडीम नहीं हुआ: ${why}।`,
    redeemed: (title: string, guest: string, c: string, time: string, bill: string) => `🎉 *रिडीम हो गया!* पूँछ हिल रही है।\n${title}\n${guest} · ${c} · ${time}\nबिल: ₹${bill}\n\nमेहमान को उनका ऑफ़र दीजिए। उनके पासपोर्ट पर यह अब इस्तेमाल हुआ दिखेगा।`,
    anotherBtn: "एक और ऑफ़र",
    badCode: "🐾 हम्म, यह पासपोर्ट कोड नहीं लगता। कोड में 8 अक्षर और अंक होते हैं, जैसे K7QM 4XPA। मेहमान से दोबारा दिखाने को कहिए।",
    noneToday: "आज अभी तक कुछ रिडीम नहीं हुआ। शुरू करने के लिए पासपोर्ट कोड भेजिए। 🐾",
    todayHead: (n: number) => `*आज: ${n} रिडीम* 🐾`,
    menu: "नमस्ते! 🐾 मैं माइल्स हूँ, ऋषिकेश का गली वाला कुत्ता। शहर की हर चाय की टपरी, कैफ़े और राफ़्टिंग कैंप मुझे पता है।\n\nLocalMiles से आप लोकल की तरह घूमते हैं: होटल सीधे बुक कीजिए, फिर अपने डिजिटल पासपोर्ट से लोकल जगहों पर ऑफ़र पाइए।\n\nबताइए, मैं क्या मदद करूँ?",
    tripBtn: "मैं यात्री हूँ",
    bizBtn: "मेरा बिज़नेस है",
    talkBtn: "हमसे बात करें",
    trip: (url: string) => `बढ़िया! 🐾 ऐसे काम करता है:\n\n1. LocalMiles पर अपना ठहराव बुक कीजिए।\n2. होटल के कन्फ़र्म करते ही अपना डिजिटल पासपोर्ट अनलॉक कीजिए (₹99 में साल भर की सभी यात्राएँ)।\n3. पार्टनर कैफ़े, दुकानों और टूर पर अपना पासपोर्ट कोड दिखाकर ऑफ़र पाइए।\n\nअभी हम ऋषिकेश में हैं, और शहर जल्द आ रहे हैं।\n\n👉 ${url}`,
    biz: (url: string) => `हैलो बडी, स्वागत है! 🐾 कैफ़े, दुकानें, टूर और होटल, सब LocalMiles से जुड़ सकते हैं। होटलों से कोई कमीशन नहीं।\n\n1. साइन अप करें: ${url}\n2. हमारी टीम आपकी लिस्टिंग जाँचकर मंज़ूर करेगी।\n3. हम आपका WhatsApp नंबर जोड़ देंगे, फिर आप यहीं बिना लॉगिन मेहमानों के पासपोर्ट रिडीम कर पाएँगे।`,
    talk: (email: string) => `ज़रूर! 😊 हमारी टीम को ${email} पर लिखिए, कोई इंसान (पालतू नहीं) आपको जवाब देगा।`,
  },
};
const t = (vendor: BotVendor) => T[vendor.lang ?? "en"];

/** The public address and, if set, the team's email for "Talk to us". */
const SITE = "https://localmiles.in";
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "";

/**
 * Numbers not linked to a shop: travellers, curious people and businesses thinking of joining.
 * First they pick a language, then a short menu. The bot keeps no memory, so every button carries the language.
 */
function visitor(input: BotInput): BotReply {
  const typed = "text" in input ? input.text : "";
  const lang: BotLang | null =
    "tap" in input ? (input.tap.startsWith("guest:hi") ? "hi" : input.tap.startsWith("guest:en") ? "en" : null) : /^\s*(hindi|हिंदी|हिन्दी)\s*$/i.test(typed) ? "hi" : /^\s*english\s*$/i.test(typed) ? "en" : null;
  if (!lang)
    return {
      type: "buttons",
      body: "Hello Buddy! 🐾 I’m Miles from LocalMiles.\nहैलो बडी! 🐾 मैं LocalMiles का माइल्स हूँ।\n\nEnglish or Hindi?\nअंग्रेज़ी या हिंदी?",
      buttons: [
        { id: "guest:en", title: "English" },
        { id: "guest:hi", title: "हिंदी" },
      ],
    };
  const m = T[lang];
  const pick = "tap" in input ? input.tap.split(":")[2] : undefined;
  const back = { id: `guest:${lang}`, title: lang === "hi" ? "मेन्यू" : "Menu" };
  if (pick === "trip") return { type: "buttons", body: m.trip(SITE), buttons: [back] };
  if (pick === "biz") return { type: "buttons", body: m.biz(`${SITE}/signup/vendor`), buttons: [back] };
  if (pick === "talk" && SUPPORT_EMAIL) return { type: "buttons", body: m.talk(SUPPORT_EMAIL), buttons: [back] };
  return {
    type: "buttons",
    body: m.menu,
    buttons: [
      { id: `guest:${lang}:trip`, title: m.tripBtn },
      { id: `guest:${lang}:biz`, title: m.bizBtn },
      ...(SUPPORT_EMAIL ? [{ id: `guest:${lang}:talk`, title: m.talkBtn }] : []),
    ],
  };
}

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
  const head = m.valid(pretty(code), c.guest, c.guests, c.until, c.hotel);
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

const rupees = (n: number) => n.toLocaleString("en-IN");

/** Typed bill amounts: "850", "₹850", "Rs 1,200", "850/-". Whole rupees, up to ₹9,99,999. */
export function readBill(input: string): number | null {
  const m = input.trim().match(/^(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})*|\d{1,6})(?:\.\d{1,2})?\s*(?:₹|rs\.?|\/-|rupees?)?$/i);
  if (!m) return null;
  const n = Math.round(Number(m[1].replace(/,/g, "")));
  return n > 0 && n < 1_000_000 ? n : null;
}

/** The shop picked an offer: remember it and ask for the bill. */
async function pickOffer(vendor: BotVendor, code: string, offerId: string, store: BotStore): Promise<BotReply> {
  const c = await store.check(vendor, code);
  const offer = c.status === "valid" ? c.offers.find((o) => o.id === offerId) : undefined;
  // An old button, or something changed since the list was sent: show the current picture.
  if (c.status !== "valid" || !offer?.ok) return showOffers(vendor, code, store);
  await store.setPending(vendor, code, offerId);
  const m = t(vendor);
  const bill = offer.minBill ? `\n\n${m.minBill(rupees(offer.minBill))}` : "";
  return {
    type: "buttons",
    body: `${m.picked(offer.title, c.guest)}${offer.terms ? `\n\n${cut(offer.terms, 400)}` : ""}${bill}\n\n${m.askBill}`,
    buttons: [{ id: `offers:${code}:0`, title: m.backBtn }],
  };
}

/** The shop typed the bill: check it against the picked offer and ask to confirm. */
async function confirmBill(vendor: BotVendor, amount: number, store: BotStore): Promise<BotReply> {
  const m = t(vendor);
  const p = await store.pending(vendor);
  if (!p) return text(m.noPending);
  const c = await store.check(vendor, p.code);
  const offer = c.status === "valid" ? c.offers.find((o) => o.id === p.offerId) : undefined;
  if (c.status !== "valid" || !offer?.ok) return showOffers(vendor, p.code, store);
  if (offer.minBill && amount < offer.minBill) return { type: "buttons", body: m.lowBill(rupees(offer.minBill)), buttons: [{ id: `offers:${p.code}:0`, title: m.backBtn }] };
  return {
    type: "buttons",
    body: m.confirm(offer.title, c.guest, rupees(amount)),
    buttons: [
      { id: `redeem:${p.code}:${p.offerId}:${amount}`, title: m.redeemBtn },
      { id: `offers:${p.code}:0`, title: m.backBtn },
    ],
  };
}

export async function handleMessage(phone: string, input: BotInput, store: BotStore): Promise<BotReply[]> {
  const vendor = await store.vendorByPhone(phone);
  if (!vendor) return [visitor(input)];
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
    const [action, code = "", arg = "", billArg = ""] = input.tap.split(":");
    if (action === "today") return [await todaySummary(vendor, store)];
    if (isCode(code)) {
      if (action === "offers") return [await showOffers(vendor, code, store, Math.max(0, Number(arg) || 0))];
      if (action === "offer" && arg) return [await pickOffer(vendor, code, arg, store)];
      // Buttons from before the bill step have no amount: ask for it.
      if (action === "redeem" && arg && !readBill(billArg)) return [await pickOffer(vendor, code, arg, store)];
      if (action === "redeem" && arg) {
        const r = await store.redeem(vendor, code, arg, readBill(billArg)!);
        // A double tap, or WhatsApp resending a tap we already saved.
        if (!r.ok && r.reason === "Redeemed just now") return [text(m.already(pretty(code)))];
        if (!r.ok) return [text(m.notRedeemed(reasonIn(vendor.lang ?? "en", r.reason)))];
        return [{ type: "buttons", body: m.redeemed(r.title, r.guest, pretty(code), r.time, rupees(r.bill)), buttons: [{ id: `offers:${code}:0`, title: m.anotherBtn }, { id: "today", title: m.todayBtn }] }];
      }
    }
    return [help(vendor)];
  }

  const code = findCode(input.text);
  if (code) return [await showOffers(vendor, code, store)];
  const bill = readBill(input.text);
  if (bill !== null) return [await confirmBill(vendor, bill, store)];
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
