"use client";

import { useEffect, useState } from "react";
import type { Booking } from "@/lib/types";
import { useSession } from "@/lib/auth";
import { referralLink } from "@/lib/referrals";
import { todayISO } from "@/lib/format";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { sampleBooking } from "@/data/sample";
import { Icon } from "@/components/ui/Icon";

type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };

/** "Save to your phone": installs the site so the passport opens from the home screen, even without signal. */
export function SaveToPhone() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (e: Event) => (e.preventDefault(), setPrompt(e as InstallPrompt));
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => (window.removeEventListener("beforeinstallprompt", onPrompt), window.removeEventListener("appinstalled", onInstalled));
  }, []);
  if (installed || (!prompt && !ios)) return null;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <Icon name="passport" className="mt-0.5 h-6 w-6 shrink-0 text-forest" />
        <div>
          <p className="font-semibold">Keep your passport on your home screen</p>
          <p className="text-sm text-ink-muted">Opens in one tap and works without signal, handy by the river.</p>
          {help && <p className="mt-2 text-sm">On iPhone: tap the Share button in Safari, then <strong>Add to Home Screen</strong>.</p>}
        </div>
      </div>
      <button
        type="button"
        onClick={() => (prompt ? void prompt.prompt().then(() => setPrompt(null)) : setHelp(true))}
        className="shrink-0 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-paper"
      >
        Save to phone
      </button>
    </div>
  );
}

/** "Bring a friend": shares the trip, with the traveller's referral link when they have an account. */
export function BringAFriend({ town, townSlug }: { town: string; townSlug: string }) {
  const { account } = useSession();
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("https://localmiles.in");
  useEffect(() => setOrigin(window.location.origin), []);
  const link = account?.role === "customer" ? referralLink(account, origin) : `${origin}/destinations/${townSlug}`;
  const text = `I’m going to ${town} with LocalMiles: hotels with zero commission, and a ₹99 Digital Passport for perks at local cafés and shops. Come along!`;
  const share = async () => {
    if (navigator.share) {
      try {
        return await navigator.share({ title: "LocalMiles", text, url: link });
      } catch {
        return;
      }
    }
    await navigator.clipboard?.writeText(`${text} ${link}`).catch(() => undefined);
    setCopied(true);
  };
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-5">
      <p className="font-semibold">Bring a friend to {town}</p>
      <p className="mt-1 text-sm text-ink-muted">Share your trip. Friends book the same zero-commission stays and get their own passport.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noreferrer noopener" className="rounded-full bg-[#1F7A4D] px-4 py-2 text-sm font-semibold text-white">
          Share on WhatsApp
        </a>
        <button type="button" onClick={() => void share()} className="rounded-full border border-ink/20 px-4 py-2 text-sm font-semibold hover:bg-ink/5">
          {copied ? "Link copied" : "Share another way"}
        </button>
      </div>
    </div>
  );
}

/** After check-out: a quick star rating and note, saved to the hotel's reviews. */
export function LeaveReview({ booking, hotelName }: { booking: Booking & { status?: string }; hotelName: string }) {
  const storeKey = `review.${booking.code}`;
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState("");
  useEffect(() => {
    if (localStorage.getItem(storeKey)) setState("done");
  }, [storeKey]);
  const over = booking.status === "checked-out" || todayISO() >= booking.checkOut;
  const sb = getSupabaseBrowser();
  if (!over || booking.status === "cancelled" || booking.code === sampleBooking.code || !sb) return null;

  if (state === "done") {
    return (
      <p className="flex items-center gap-2 rounded-2xl bg-forest/10 p-4 text-sm text-forest" role="status">
        <Icon name="check" className="h-5 w-5" /> Thanks for reviewing {hotelName}. It helps the next traveller choose.
      </p>
    );
  }
  const send = async () => {
    if (!rating) return setError("Pick a star rating first.");
    setState("saving");
    setError("");
    const { error: e } = await sb.rpc("leave_review", { p_code: booking.code, p_rating: rating, p_body: body.trim() });
    if (e) {
      setState("idle");
      return setError(/passport not found/.test(e.message) ? "Reviews work for stays booked on LocalMiles." : "We couldn’t save your review. Please try again.");
    }
    localStorage.setItem(storeKey, String(rating));
    setState("done");
  };
  return (
    <section aria-labelledby="review-title" className="rounded-2xl border border-ink/10 bg-white p-5">
      <h2 id="review-title" className="font-semibold">How was {hotelName}?</h2>
      <p className="mt-1 text-sm text-ink-muted">Your first name and rating appear on the hotel’s page.</p>
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n === 1 ? "" : "s"}`} onClick={() => setRating(n)} className={`text-3xl leading-none ${n <= rating ? "text-[#E8A317]" : "text-ink/20"}`}>
            ★
          </button>
        ))}
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Your review</span>
        <textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 1000))} rows={3} className="field" placeholder="What made the stay good? Anything to improve?" />
      </label>
      {error && <p className="mt-2 text-sm text-clay" role="alert">{error}</p>}
      <button type="button" disabled={state === "saving"} onClick={() => void send()} className="mt-3 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-paper disabled:opacity-50">
        {state === "saving" ? "Saving…" : "Post review"}
      </button>
    </section>
  );
}
