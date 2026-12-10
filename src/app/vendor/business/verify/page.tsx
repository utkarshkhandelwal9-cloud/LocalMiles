"use client";

import { useCallback, useState, type FormEvent } from "react";
import { updateBusiness, useBusiness } from "@/components/vendor/business/useBusiness";
import { PageHeader } from "@/components/vendor/VendorShell";
import { Icon } from "@/components/ui/Icon";
import { offerAvailability, verifyPassport, type VerifyResult } from "@/lib/verify";
import { formatDate } from "@/lib/format";
import { newId } from "@/lib/store";
import { getDestination, getHotel } from "@/lib/queries";
import { isOfferEligible, zonesContaining } from "@/lib/geo";
import { placeCoords } from "@/data/geo";
import { QrScanner } from "@/components/scan/QrScanner";

const problems: Record<Exclude<VerifyResult["status"], "valid">, (r: VerifyResult, town: string) => { title: string; body: string }> = {
  "invalid-format": () => ({ title: "That isn’t a passport code", body: "Codes are 8 letters and numbers, like K7QM 4XPA. Ask the guest to show the code again." }),
  "not-found": () => ({ title: "No passport with this code", body: "Check each character with the guest. Passports are only issued for confirmed bookings." }),
  cancelled: () => ({ title: "Passport deactivated", body: "The booking behind this passport was cancelled, so it can’t be used." }),
  "wrong-destination": (r, town) => ({ title: "Passport is for another town", body: `This passport is for a stay in ${"destinationName" in r ? r.destinationName : "another town"}. Only stays in ${town} can use offers here.` }),
  "not-started": (r) => ({ title: "Stay hasn’t started yet", body: `This passport becomes valid on ${"booking" in r ? formatDate(r.booking.checkIn) : "check-in"}.` }),
  ended: (r) => ({ title: "Stay has ended", body: `This passport expired on ${"booking" in r ? formatDate(r.booking.checkOut) : "check-out"}.` }),
};

export default function Verify() {
  const { account, state, data } = useBusiness();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const [bill, setBill] = useState("");
  const [party, setParty] = useState("");
  const town = state.businesses[account.id].profile.destinationSlug;
  const townName = getDestination(town)?.name ?? town;

  const stayZone = (hotelSlug: string) => {
    const at = placeCoords[getHotel(hotelSlug)?.slug ?? ""];
    return at ? zonesContaining(state, at)[0]?.id : undefined;
  };

  const check = (e: FormEvent) => {
    e.preventDefault();
    setDone([]);
    setResult(verifyPassport(state, data, input));
  };
  const onScan = useCallback(
    (code: string) => {
      setScanning(false);
      setInput(`${code.slice(0, 4)} ${code.slice(4)}`);
      setDone([]);
      setResult(verifyPassport(state, data, code));
    },
    [state, data],
  );
  const reset = () => {
    setInput("");
    setResult(null);
    setDone([]);
    setBill("");
    setParty("");
  };
  // Clubbing: in one visit, a second offer can only be added when every offer involved allows clubbing.
  const clubBlock = (offerId: string) => {
    if (!done.length) return null;
    const offer = data.offers.find((o) => o.id === offerId);
    const others = done.map((id) => data.offers.find((o) => o.id === id)).filter(Boolean);
    if (!offer?.combinable) return "Can’t be clubbed with other offers";
    const strict = others.find((o) => !o!.combinable);
    return strict ? `Can’t be clubbed with “${strict.title}”` : null;
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Verify a Digital Passport" description="Scan the guest’s passport QR code, or type the 8-character code. Spaces and lowercase are fine." />

      {scanning ? (
        <QrScanner onCode={onScan} onClose={() => setScanning(false)} />
      ) : (
        <button type="button" onClick={() => (setScanning(true), setResult(null))} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-forest px-6 py-5 text-lg font-semibold text-paper">
          <Icon name="scan" className="h-7 w-7" /> Scan passport QR code
        </button>
      )}
      <p className="text-center text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">or type the code</p>

      <form onSubmit={check} className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">Passport code</span>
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
        <button type="submit" disabled={!input.trim()} className="h-16 rounded-2xl bg-forest px-8 text-lg font-semibold text-paper disabled:opacity-40">Check code</button>
      </form>

      {result && result.status !== "valid" && (() => {
        const p = problems[result.status](result, townName);
        return (
          <div className="flex gap-4 rounded-2xl border border-clay/40 bg-clay-soft p-5" role="alert">
            <Icon name="alert" className="h-6 w-6 shrink-0 text-clay" />
            <div>
              <p className="font-semibold">{p.title}</p>
              <p className="mt-1 text-sm text-ink-soft">{p.body}</p>
              <button type="button" onClick={reset} className="mt-3 text-sm font-semibold text-forest">Check another code</button>
            </div>
          </div>
        );
      })()}

      {result?.status === "valid" && (
        <div className="overflow-hidden rounded-2xl border border-forest/30 bg-white" role="status">
          <div className="flex items-center gap-3 bg-forest px-5 py-4 text-paper">
            <Icon name="check" className="h-6 w-6" />
            <div>
              <p className="font-semibold">Valid passport</p>
              <p className="font-mono text-sm text-paper/80">{result.code.slice(0, 4)} {result.code.slice(4)}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-4 border-b border-ink/10 px-5 py-4 text-sm sm:grid-cols-3">
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Guest</dt><dd className="font-medium">{result.booking.guest.fullName}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Staying at</dt><dd>{result.hotelName}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Valid until</dt><dd>{formatDate(result.booking.checkOut)}</dd></div>
          </dl>
          <div className="grid grid-cols-2 gap-3 border-b border-ink/10 px-5 py-4">
            <label className="text-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Bill amount (optional)</span>
              <span className="mt-1 flex h-11 items-center rounded-xl border border-ink/20 bg-white px-3 focus-within:border-forest">
                ₹<input value={bill} onChange={(e) => setBill(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))} inputMode="numeric" className="ml-1 w-full outline-none" placeholder="1800" />
              </span>
            </label>
            <label className="text-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">People (optional)</span>
              <input value={party} onChange={(e) => setParty(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))} inputMode="numeric" className="mt-1 h-11 w-full rounded-xl border border-ink/20 bg-white px-3 outline-none focus:border-forest" placeholder="2" />
            </label>
            <p className="col-span-2 text-xs text-ink-muted">Only used for your own insights (average bill, group size). Guests never see it.</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-sm font-semibold">Choose the offer to redeem</p>
            {data.offers.length === 0 && <p className="mt-2 text-sm text-ink-muted">You have no offers yet.</p>}
            <ul className="mt-3 space-y-2">
              {data.offers.map((o) => {
                const avail = offerAvailability(data, o, result.code);
                const eligible = avail.ok && !isOfferEligible(state, account.id, o.id) ? { ok: false as const, reason: "Not approved by the platform" } : avail;
                const club = eligible.ok ? clubBlock(o.id) : null;
                const a = club ? { ok: false as const, reason: club } : eligible;
                const justDone = done.includes(o.id);
                return (
                  <li key={o.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 px-4 py-3">
                    <div>
                      <p className="font-medium">{o.title}</p>
                      <p className="text-xs text-ink-muted">
                        {justDone ? "Redeemed just now" : a.ok ? (o.perPassportLimit ? `Up to ${o.perPassportLimit} per passport` : "No per-passport limit") : a.reason}
                        {!justDone && a.ok && <> · {o.combinable ? "Can be clubbed" : "Can’t be clubbed"}</>}
                      </p>
                    </div>
                    {justDone ? (
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-forest"><Icon name="check" className="h-4 w-4" /> Done</span>
                    ) : (
                      <button
                        type="button"
                        disabled={!a.ok}
                        onClick={() => {
                          updateBusiness(account.id, (b) =>
                            void b.redemptions.push({ id: newId("red"), offerId: o.id, offerTitle: o.title, code: result.code, guestName: result.booking.guest.fullName, hotelName: result.hotelName, redeemedAt: new Date().toISOString(), zoneId: stayZone(result.booking.hotelSlug), billAmount: Number(bill) || undefined, partySize: Number(party) || undefined }),
                          );
                          setDone((d) => [...d, o.id]);
                        }}
                        className="shrink-0 rounded-full bg-clay px-4 py-2 text-sm font-semibold text-white disabled:bg-ink/10 disabled:text-ink-muted"
                      >
                        Redeem
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <button type="button" onClick={reset} className="mt-4 text-sm font-semibold text-forest">Check another code</button>
          </div>
        </div>
      )}

      {!result && (
        <p className="text-xs text-ink-muted">A passport is valid from the guest’s check-in date to their check-out date, only for stays in your town, and only while the booking is active.</p>
      )}
    </div>
  );
}
