"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useBusiness } from "@/components/vendor/business/useBusiness";
import { PageHeader } from "@/components/vendor/VendorShell";
import { Icon } from "@/components/ui/Icon";
import { verifyPassport, type VerifyResult } from "@/lib/verify";
import { formatDate } from "@/lib/format";
import { newId, update } from "@/lib/store";
import { offerCheck, redeemOffer, type RedeemResult } from "@/lib/redeem";
import { getDestination } from "@/lib/queries";
import { QrScanner } from "@/components/scan/QrScanner";
import { reasonIn } from "@/lib/whatsapp/bot";
import { checkPassportRemote, isRealVendor, pullBusiness, redeemRemote, type RemoteOffer } from "@/lib/supabase/vendorSync";
import type { StoredBooking } from "@/lib/types";

const statusFromDb: Record<string, VerifyResult["status"]> = {
  invalid_format: "invalid-format", not_found: "not-found", cancelled: "cancelled", locked: "locked",
  wrong_destination: "wrong-destination", not_started: "not-started", ended: "ended", valid: "valid",
};

/** Real businesses: the database checks the passport (membership, dates, town, offer limits). */
async function checkRemote(input: string): Promise<{ result: VerifyResult; offers: RemoteOffer[] } | { error: string }> {
  const r = await checkPassportRemote(input);
  if ("error" in r) return r;
  const status = statusFromDb[r.status] ?? "not-found";
  if (status === "invalid-format") return { result: { status }, offers: [] };
  if (status === "not-found") return { result: { status, code: r.code ?? "" }, offers: [] };
  const booking = { code: r.code!, checkIn: r.check_in ?? "", checkOut: r.check_out ?? "", guest: { fullName: r.guest_first_name ?? "Guest" } } as StoredBooking;
  return { result: { status, code: r.code!, booking, hotelName: r.hotel_name ?? "", destinationName: "" } as VerifyResult, offers: r.offers ?? [] };
}

type Lang = "en" | "hi";
type Problem = Exclude<VerifyResult["status"], "valid">;
const problemsByLang: Record<Lang, Record<Problem, (r: VerifyResult, town: string) => { title: string; body: string }>> = {
  en: {
    "invalid-format": () => ({ title: "That isn’t a passport code", body: "Codes are 8 letters and numbers, like K7QM 4XPA. Ask the guest to show the code again." }),
    "not-found": () => ({ title: "No passport with this code", body: "Check each character with the guest. Passports are only issued for confirmed bookings." }),
    cancelled: () => ({ title: "Passport deactivated", body: "The booking behind this passport was cancelled, so it can’t be used." }),
    locked: () => ({ title: "Passport not unlocked yet", body: "This guest has a booking but hasn’t unlocked their passport. They can do it in a minute on the LocalMiles site: ₹99 covers every trip for a year." }),
    "wrong-destination": (r, town) => ({ title: "Passport is for another town", body: `This passport is for a stay in ${"destinationName" in r && r.destinationName ? r.destinationName : "another town"}. Only stays in ${town} can use offers here.` }),
    "not-started": (r) => ({ title: "Stay hasn’t started yet", body: `This passport becomes valid on ${"booking" in r ? formatDate(r.booking.checkIn) : "check-in"}.` }),
    ended: (r) => ({ title: "Stay has ended", body: `This passport expired on ${"booking" in r ? formatDate(r.booking.checkOut) : "check-out"}.` }),
  },
  hi: {
    "invalid-format": () => ({ title: "यह पासपोर्ट कोड नहीं है", body: "कोड में 8 अक्षर और अंक होते हैं, जैसे K7QM 4XPA। मेहमान से कोड दोबारा दिखाने को कहिए।" }),
    "not-found": () => ({ title: "इस कोड का कोई पासपोर्ट नहीं मिला", body: "मेहमान के साथ हर अक्षर मिलाइए। पासपोर्ट सिर्फ़ पक्की बुकिंग पर मिलता है।" }),
    cancelled: () => ({ title: "पासपोर्ट बंद है", body: "इस पासपोर्ट की बुकिंग रद्द हो गई थी, इसलिए इसे इस्तेमाल नहीं किया जा सकता।" }),
    locked: () => ({ title: "पासपोर्ट अभी अनलॉक नहीं हुआ", body: "मेहमान की बुकिंग है, पर पासपोर्ट अनलॉक नहीं है। वे LocalMiles साइट पर एक मिनट में कर सकते हैं: ₹99 में साल भर की सभी यात्राएँ।" }),
    "wrong-destination": (r, town) => ({ title: "पासपोर्ट दूसरे शहर का है", body: `यह पासपोर्ट ${"destinationName" in r && r.destinationName ? r.destinationName : "किसी दूसरे शहर"} में ठहरने का है। यहाँ सिर्फ़ ${town} में ठहरे मेहमान ऑफ़र ले सकते हैं।` }),
    "not-started": (r) => ({ title: "ठहराव अभी शुरू नहीं हुआ", body: `यह पासपोर्ट ${"booking" in r ? formatDate(r.booking.checkIn) : "चेक-इन"} से चलेगा।` }),
    ended: (r) => ({ title: "ठहराव ख़त्म हो चुका", body: `यह पासपोर्ट ${"booking" in r ? formatDate(r.booking.checkOut) : "चेक-आउट"} को ख़त्म हो गया।` }),
  },
};

const copy = {
  en: {
    title: "Verify a Digital Passport", desc: "Scan the guest’s passport QR code, or type the 8-character code. Spaces and lowercase are fine.",
    scan: "Scan passport QR code", or: "or type the code", label: "Passport code", check: "Check code", another: "Check another code",
    valid: "Valid passport", guest: "Guest", staying: "Staying at", until: "Valid until", bill: "Bill amount (optional)", people: "People (optional)",
    insights: "Only used for your own insights (average bill, group size). Guests never see it.", choose: "Choose the offer to redeem",
    none: "You have no offers yet.", justNow: "Redeemed just now", perPass: (n: number) => `Up to ${n} per passport`, noLimit: "No per-passport limit",
    club: "Can be clubbed", noClub: "Can’t be clubbed", done: "Done", redeem: "Redeem",
    wa: "Redeem on WhatsApp instead", waBody: "No login needed: send the guest’s code and pick the offer. Try the preview.",
    rule: "A passport is valid from the guest’s check-in date to their check-out date, only for stays in your town, and only while the booking is active.",
    toggle: "हिंदी में देखें",
  },
  hi: {
    title: "डिजिटल पासपोर्ट जाँचें", desc: "मेहमान के पासपोर्ट का QR कोड स्कैन करें, या 8 अक्षरों वाला कोड लिखें। स्पेस या छोटे अक्षर चलेंगे।",
    scan: "पासपोर्ट QR कोड स्कैन करें", or: "या कोड लिखें", label: "पासपोर्ट कोड", check: "कोड जाँचें", another: "दूसरा कोड जाँचें",
    valid: "पासपोर्ट सही है", guest: "मेहमान", staying: "कहाँ ठहरे हैं", until: "कब तक चलेगा", bill: "बिल की रकम (ज़रूरी नहीं)", people: "कितने लोग (ज़रूरी नहीं)",
    insights: "सिर्फ़ आपकी अपनी जानकारी के लिए (औसत बिल, ग्रुप का साइज़)। मेहमान इसे नहीं देखते।", choose: "रिडीम करने के लिए ऑफ़र चुनें",
    none: "आपके पास अभी कोई ऑफ़र नहीं है।", justNow: "अभी-अभी रिडीम हुआ", perPass: (n: number) => `एक पासपोर्ट पर ${n} बार तक`, noLimit: "पासपोर्ट पर कोई सीमा नहीं",
    club: "दूसरे ऑफ़र के साथ मिल सकता है", noClub: "दूसरे ऑफ़र के साथ नहीं मिल सकता", done: "हो गया", redeem: "रिडीम करें",
    wa: "WhatsApp पर रिडीम करें", waBody: "लॉगिन की ज़रूरत नहीं: मेहमान का कोड भेजें और ऑफ़र चुनें। प्रीव्यू आज़माएँ।",
    rule: "पासपोर्ट मेहमान के चेक-इन से चेक-आउट तक चलता है, सिर्फ़ आपके शहर में ठहरने पर, और तभी तक जब तक बुकिंग चालू है।",
    toggle: "View in English",
  },
};


export default function Verify() {
  const { account, state, data } = useBusiness();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const [bill, setBill] = useState("");
  const [party, setParty] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => setLang(localStorage.getItem("verify.lang") === "hi" ? "hi" : "en"), []);
  const switchLang = () => {
    const next = lang === "hi" ? "en" : "hi";
    localStorage.setItem("verify.lang", next);
    setLang(next);
  };
  const t = copy[lang];
  const live = isRealVendor(account.id);
  const [remoteOffers, setRemoteOffers] = useState<RemoteOffer[] | null>(null);
  const [notice, setNotice] = useState("");
  const runCheck = useCallback(
    async (code: string) => {
      setDone([]);
      setNotice("");
      if (!live) return setResult(verifyPassport(state, data, code));
      const r = await checkRemote(code);
      if ("error" in r) return setNotice(r.error);
      setResult(r.result);
      setRemoteOffers(r.offers);
    },
    [live, state, data],
  );
  const town = state.businesses[account.id].profile.destinationSlug;
  const townName = getDestination(town)?.name ?? town;

  const check = (e: FormEvent) => {
    e.preventDefault();
    void runCheck(input);
  };
  const onScan = useCallback(
    (code: string) => {
      setScanning(false);
      setInput(`${code.slice(0, 4)} ${code.slice(4)}`);
      void runCheck(code);
    },
    [runCheck],
  );
  const reset = () => {
    setNotice("");
    setRemoteOffers(null);
    setInput("");
    setResult(null);
    setDone([]);
    setBill("");
    setParty("");
  };
  const redeem = async (offerId: string) => {
    if (result?.status !== "valid") return;
    if (live) {
      const r = await redeemRemote(result.code, offerId, Number(bill) || undefined);
      if (!r.ok) return setNotice(r.reason);
      setDone((d) => [...d, offerId]);
      void pullBusiness(account.id);
      return;
    }
    let outcome: RedeemResult = { ok: false, reason: "Please try again" };
    update((s) => void (outcome = redeemOffer(s, account.id, { code: result.code, offerId, id: newId("red"), via: "website", billAmount: Number(bill) || undefined, partySize: Number(party) || undefined })));
    // If it was refused, the list below already shows why.
    if ((outcome as RedeemResult).ok) setDone((d) => [...d, offerId]);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6" lang={lang}>
      <PageHeader
        title={t.title}
        description={t.desc}
        actions={<button type="button" onClick={switchLang} lang={lang === "hi" ? "en" : "hi"} className="rounded-full border border-ink/20 px-4 py-2 text-sm font-semibold hover:bg-ink/5">{t.toggle}</button>}
      />

      {scanning ? (
        <QrScanner onCode={onScan} onClose={() => setScanning(false)} />
      ) : (
        <button type="button" onClick={() => (setScanning(true), setResult(null))} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-forest px-6 py-5 text-lg font-semibold text-paper">
          <Icon name="scan" className="h-7 w-7" /> {t.scan}
        </button>
      )}
      <p className="text-center text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">{t.or}</p>

      <form onSubmit={check} className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">{t.label}</span>
          <input
            value={input}
            onChange={(e) => (setInput(e.target.value.toUpperCase()), setResult(null))}
            placeholder="K7QM 4XPA"
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="h-16 w-full rounded-2xl border border-ink/20 bg-white px-5 font-mono text-3xl tracking-[0.2em] outline-none focus:border-forest"
          />
        </label>
        <button type="submit" disabled={!input.trim()} className="h-16 rounded-2xl bg-forest px-8 text-lg font-semibold text-paper disabled:opacity-40">{t.check}</button>
      </form>

      {notice && (
        <p className="rounded-2xl border border-clay/40 bg-clay-soft p-4 text-sm" role="alert">
          {notice}
        </p>
      )}

      {result && result.status !== "valid" && (() => {
        const p = problemsByLang[lang][result.status](result, townName);
        return (
          <div className="flex gap-4 rounded-2xl border border-clay/40 bg-clay-soft p-5" role="alert">
            <Icon name="alert" className="h-6 w-6 shrink-0 text-clay" />
            <div>
              <p className="font-semibold">{p.title}</p>
              <p className="mt-1 text-sm text-ink-soft">{p.body}</p>
              <button type="button" onClick={reset} className="mt-3 text-sm font-semibold text-forest">{t.another}</button>
            </div>
          </div>
        );
      })()}

      {result?.status === "valid" && (
        <div className="overflow-hidden rounded-2xl border border-forest/30 bg-white" role="status">
          <div className="flex items-center gap-3 bg-forest px-5 py-4 text-paper">
            <Icon name="check" className="h-6 w-6" />
            <div>
              <p className="font-semibold">{t.valid}</p>
              <p className="font-mono text-sm text-paper/80">{result.code.slice(0, 4)} {result.code.slice(4)}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-4 border-b border-ink/10 px-5 py-4 text-sm sm:grid-cols-3">
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">{t.guest}</dt><dd className="font-medium">{result.booking.guest.fullName}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">{t.staying}</dt><dd>{result.hotelName}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">{t.until}</dt><dd>{formatDate(result.booking.checkOut)}</dd></div>
          </dl>
          <div className="grid grid-cols-2 gap-3 border-b border-ink/10 px-5 py-4">
            <label className="text-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{t.bill}</span>
              <span className="mt-1 flex h-11 items-center rounded-xl border border-ink/20 bg-white px-3 focus-within:border-forest">
                ₹<input value={bill} onChange={(e) => setBill(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))} inputMode="numeric" className="ml-1 w-full outline-none" placeholder="1800" />
              </span>
            </label>
            <label className="text-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{t.people}</span>
              <input value={party} onChange={(e) => setParty(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))} inputMode="numeric" className="mt-1 h-11 w-full rounded-xl border border-ink/20 bg-white px-3 outline-none focus:border-forest" placeholder="2" />
            </label>
            <p className="col-span-2 text-xs text-ink-muted">{t.insights}</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-sm font-semibold">{t.choose}</p>
            {(live ? remoteOffers ?? [] : data.offers).length === 0 && <p className="mt-2 text-sm text-ink-muted">{t.none}</p>}
            <ul className="mt-3 space-y-2">
              {(live ? (remoteOffers ?? []).map((r) => ({ ...data.offers.find((o) => o.id === r.id), id: r.id, title: r.title, perPassportLimit: data.offers.find((o) => o.id === r.id)?.perPassportLimit ?? null, combinable: data.offers.find((o) => o.id === r.id)?.combinable, remote: r })) : data.offers.map((o) => ({ ...o, remote: undefined as RemoteOffer | undefined }))).map((o) => {
                const a = o.remote ? (o.remote.available ? ({ ok: true } as const) : ({ ok: false, reason: o.remote.reason ?? "Not available" } as const)) : offerCheck(state, account.id, data.offers.find((x) => x.id === o.id)!, result.code);
                const justDone = done.includes(o.id);
                return (
                  <li key={o.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 px-4 py-3">
                    <div>
                      <p className="font-medium">{o.title}</p>
                      <p className="text-xs text-ink-muted">
                        {justDone ? t.justNow : a.ok ? (o.perPassportLimit ? t.perPass(o.perPassportLimit) : t.noLimit) : reasonIn(lang, a.reason)}
                        {!justDone && a.ok && <> · {o.combinable ? t.club : t.noClub}</>}
                      </p>
                    </div>
                    {justDone ? (
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-forest"><Icon name="check" className="h-4 w-4" /> {t.done}</span>
                    ) : (
                      <button
                        type="button"
                        disabled={!a.ok}
                        onClick={() => void redeem(o.id)}
                        className="shrink-0 rounded-full bg-clay px-4 py-2 text-sm font-semibold text-white disabled:bg-ink/10 disabled:text-ink-muted"
                      >
                        {t.redeem}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <button type="button" onClick={reset} className="mt-4 text-sm font-semibold text-forest">{t.another}</button>
          </div>
        </div>
      )}

      {!result && (
        <Link href="/demo/whatsapp" className="flex items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-white p-5 hover:border-ink/25">
          <span>
            <span className="block font-semibold">{t.wa}</span>
            <span className="mt-1 block text-sm text-ink-soft">{t.waBody}</span>
          </span>
          <Icon name="arrowRight" className="h-5 w-5 shrink-0" />
        </Link>
      )}
      {!result && (
        <p className="text-xs text-ink-muted">{t.rule}</p>
      )}
    </div>
  );
}
