"use client";

import { useEffect, useRef, useState } from "react";
import type { Booking } from "@/lib/types";
import { useAppState, newId, update } from "@/lib/store";
import { MEMBERSHIP_PRICE, joinMembership, membershipFor, passportUnlocked } from "@/lib/membership";
import { formatDate, formatPrice, plural } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { sampleBooking } from "@/data/sample";
import { fetchPassportByCode, joinInDatabase } from "@/lib/supabase/trips";
import { onlinePayments, payForPassport } from "@/lib/payments";

const UPI_APPS = ["Google Pay", "PhonePe", "Paytm", "Other UPI app"] as const;

/**
 * The yearly membership offer, shown with a passport whose perks are still locked.
 * Payment is pretend in this preview: a real version would open the guest's UPI app through a payment provider.
 */
export function UnlockPassport({ booking, perkCount, town }: { booking: Booking & { status?: string }; perkCount: number; town: string }) {
  const s = useAppState();
  const [app, setApp] = useState<(typeof UPI_APPS)[number]>("Google Pay");
  const [phase, setPhase] = useState<"idle" | "paying" | "done">("idle");
  const [payError, setPayError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!s || booking.code === sampleBooking.code || booking.status === "cancelled") return null;
  const unlocked = passportUnlocked(s, booking);
  const member = membershipFor(s, booking.guest.email, booking.checkIn);

  if (unlocked) {
    if (phase !== "done" && member?.method !== "upi") return null;
    return (
      <p className="flex items-start gap-3 rounded-2xl bg-forest/10 p-4 text-[15px] text-forest" role="status">
        <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0" />
        <span>
          {phase === "done" && <strong className="font-semibold">Passport unlocked. </strong>}
          You’re a LocalMiles member until <strong className="font-semibold">{formatDate(member!.until)}</strong>. Every trip that starts by then is unlocked, with nothing more to pay.
        </span>
      </p>
    );
  }

  const current = membershipFor(s, booking.guest.email);
  const keep = (m: { id: string; email: string; startedAt: string; until: string; amount: number; method: "upi" | "intro"; paymentRef?: string }) =>
    update((d) => void (d.memberships = [...d.memberships.filter((x) => x.id !== m.id), { ...m, email: booking.guest.email.toLowerCase() }]));
  const pay = () => {
    setPhase("paying");
    setPayError("");
    if (onlinePayments) {
      void payForPassport(booking.code, booking.guest.email).then(async (r) => {
        if ("cancelled" in r) return setPhase("idle");
        if ("error" in r) {
          setPayError(r.error);
          return setPhase("idle");
        }
        if ("membership" in r) keep(r.membership);
        else {
          const p = await fetchPassportByCode(booking.code).catch(() => null);
          if (p?.membership) keep(p.membership);
        }
        setPhase("done");
      });
      return;
    }
    timer.current = setTimeout(async () => {
      const ref = `demo_upi_${Date.now().toString(36)}`;
      const saved = await joinInDatabase(booking.code, ref);
      if (saved && "error" in saved) {
        setPayError(saved.error);
        return setPhase("idle");
      }
      update((d) => {
        if (!saved) return void joinMembership(d, booking.guest.email, ref, newId("mem")); // preview-only booking
        d.memberships = [...d.memberships.filter((m) => m.id !== saved.membership.id), saved.membership];
      });
      setPhase("done");
    }, 1800);
  };

  return (
    <section aria-labelledby="unlock-title" className="overflow-hidden rounded-[1.5rem] border-2 border-clay/30 bg-white">
      <div className="p-6 md:p-8">
        <p className="inline-flex items-center gap-2 rounded-full bg-clay-soft px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-clay">
          <Icon name="lock" className="h-3.5 w-3.5" /> Perks locked
        </p>
        <h2 id="unlock-title" className="mt-4 font-display text-3xl leading-tight md:text-4xl">
          Unlock your passport for {formatPrice(MEMBERSHIP_PRICE)} a year
        </h2>
        <p className="mt-2 text-ink-muted">
          {current
            ? `Your membership ends on ${formatDate(current.until)}, before this trip starts. Renew to add another year.`
            : "Your stay is booked either way. Unlock the passport to use local perks on this trip and every trip in the next 12 months."}
        </p>
        <ul className="mt-5 space-y-2.5 text-[15px]">
          {[
            `Perks at ${plural(perkCount, "local place")} in ${town}`,
            "Every trip that starts in the next 12 months is included",
            "Your room is still paid to the hotel, as you chose",
          ].map((t) => (
            <li key={t} className="flex gap-2.5">
              <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
              {t}
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-ink/10 bg-paper/60 p-6 md:p-8">
        {!onlinePayments && (
        <fieldset disabled={phase === "paying"}>
          <legend className="field-label">Pay with UPI</legend>
          <div className="flex flex-wrap gap-2">
            {UPI_APPS.map((a) => (
              <label key={a} className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-forest ${app === a ? "border-forest bg-forest text-paper" : "border-ink/15 bg-white hover:border-ink/40"}`}>
                <input type="radio" name="upi-app" value={a} checked={app === a} onChange={() => setApp(a)} className="sr-only" />
                {a}
              </label>
            ))}
          </div>
        </fieldset>
        )}
        <button
          type="button"
          onClick={pay}
          disabled={phase === "paying"}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-clay px-7 font-semibold text-white transition-colors hover:bg-clay-light disabled:cursor-wait disabled:opacity-80"
        >
          {phase === "paying" ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
              {onlinePayments ? "Waiting for payment…" : <>Approve {formatPrice(MEMBERSHIP_PRICE)} in {app === "Other UPI app" ? "your UPI app" : app}…</>}
            </>
          ) : (
            <>Pay {formatPrice(MEMBERSHIP_PRICE)} and unlock</>
          )}
        </button>
        {payError && (
          <p className="mt-3 rounded-xl bg-clay-soft px-4 py-3 text-sm" role="alert">
            {payError}
          </p>
        )}
        <p className="mt-3 flex items-start gap-2 text-xs text-ink-muted">
          <Icon name="info" className="mt-px h-3.5 w-3.5 shrink-0" />
          {onlinePayments ? "Secure payment by Razorpay: UPI, cards or netbanking. One payment, no auto-renewal." : "Preview: no money is charged. In the real app this opens your UPI app."}
        </p>
      </div>
    </section>
  );
}
