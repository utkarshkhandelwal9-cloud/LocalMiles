"use client";

import { useEffect, useState, type FormEvent } from "react";
import { update, useAppState, newId } from "@/lib/store";
import { currentAccount } from "@/lib/auth-core";
import { mapsSearchUrl } from "@/lib/maps";
import { offerAvailability } from "@/lib/verify";
import { isOfferEligible } from "@/lib/geo";
import { getHotel } from "@/lib/queries";
import { formatDate, formatPrice, todayISO } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";
import { VegMark } from "./VegMark";
import type { AppState } from "@/data/seed";
import type { Partner } from "@/lib/types";

/** The vendor-managed data behind a public partner page, if a vendor runs it. */
function useManaged(slug: string) {
  const s = useAppState();
  const entry = s ? Object.entries(s.businesses).find(([, b]) => b.profile.partnerSlug === slug) : undefined;
  return { s, vendorId: entry?.[0], biz: entry?.[1] };
}

/** Maps link and cost for two, next to the opening hours. */
export function PartnerQuickInfo({ partner, town }: { partner: Partner; town: string }) {
  const { biz } = useManaged(partner.slug);
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <a href={biz?.profile.mapsUrl ?? mapsSearchUrl(partner.name, partner.area, town)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-forest underline-offset-4 hover:underline">
        <Icon name="pin" className="h-4 w-4" /> Directions on Google Maps
      </a>
      {biz?.profile.costForTwo && <span className="text-ink-muted">{formatPrice(biz.profile.costForTwo)} for two (approx.)</span>}
    </p>
  );
}

/** Says plainly whether the partner's offers can be clubbed, offer by offer. */
export function ClubbingNote({ partner }: { partner: Partner }) {
  const { s, vendorId, biz } = useManaged(partner.slug);
  if (!biz || !vendorId || !s) {
    return (
      <p className="mt-3 flex gap-2 text-sm text-ink-soft">
        <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-clay" /> Can’t be clubbed with other offers or discounts.
      </p>
    );
  }
  const live = biz.offers.filter((o) => offerAvailability(biz, o).ok && isOfferEligible(s, vendorId, o.id));
  if (!live.length) return null;
  return (
    <div className="mt-4">
      <h3 className="field-label">All passport offers here</h3>
      <ul className="mt-2 space-y-2 text-sm">
        {live.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/70 px-3 py-2">
            <span className="font-medium">{o.title}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${o.combinable ? "bg-forest/10 text-forest" : "bg-clay-soft text-clay"}`}>
              {o.combinable ? "Can be clubbed" : "Can’t be clubbed"}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink-muted">Offers marked “can be clubbed” can be used together in one visit. Others are one per bill.</p>
    </div>
  );
}

/** Ambience, photos, menu and reviews, managed by the partner from its dashboard. */
export function PartnerExtras({ partner }: { partner: Partner }) {
  const { s, vendorId, biz } = useManaged(partner.slug);

  // Count a page view once per browser session (feeds the partner's Insights).
  useEffect(() => {
    if (!vendorId) return;
    const key = `viewed:${partner.slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    const today = todayISO();
    update((st) => {
      const b = st.businesses[vendorId];
      if (b) (b.pageViews ??= {})[today] = (b.pageViews[today] ?? 0) + 1;
    });
  }, [vendorId, partner.slug]);

  if (!biz || !s) return null;
  const p = biz.profile;
  const reviews = [...(biz.reviews ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const avg = reviews.length ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10 : 0;

  return (
    <div className="mt-16 space-y-16">
      {(p.ambience || (p.gallery?.length ?? 0) > 0) && (
        <section aria-labelledby="vibe">
          <h2 id="vibe" className="font-display text-3xl">The place</h2>
          {p.ambience && <p className="mt-3 max-w-3xl text-lg leading-relaxed text-ink-soft">{p.ambience}</p>}
          {p.gallery && p.gallery.length > 0 && (
            <ul className="-mx-4 mt-6 flex snap-x gap-3 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-4">
              {p.gallery.map((src, i) => (
                <li key={src} className="relative aspect-[4/3] w-64 shrink-0 snap-start overflow-hidden rounded-2xl bg-sand sm:w-auto">
                  <Photo src={src} alt={`${p.name}, photo ${i + 1}`} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 16rem" />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {p.menu && p.menu.some((sec) => sec.items.length) && (
        <section aria-labelledby="menu">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="menu" className="font-display text-3xl">Menu</h2>
            {p.costForTwo && <p className="text-sm text-ink-muted">About {formatPrice(p.costForTwo)} for two</p>}
          </div>
          <div className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
            {p.menu.filter((sec) => sec.items.length).map((sec) => (
              <div key={sec.id}>
                <h3 className="border-b border-ink/10 pb-2 text-xs font-semibold uppercase tracking-[0.16em] text-clay">{sec.name}</h3>
                <ul className="mt-3 space-y-3">
                  {sec.items.map((it) => (
                    <li key={it.id} className="flex justify-between gap-4">
                      <div>
                        <p className="font-medium"><VegMark veg={it.veg} />{it.name}{it.popular && <span className="ml-2 rounded-full bg-clay-soft px-2 py-0.5 text-[11px] font-semibold text-clay">Popular</span>}</p>
                        {it.description && <p className="text-sm text-ink-muted">{it.description}</p>}
                      </div>
                      <span className="shrink-0 tabular-nums">{formatPrice(it.price)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-ink-muted">Prices set by {p.name}; taxes may apply. Passport offers are applied on the final bill.</p>
        </section>
      )}

      <section aria-labelledby="partner-reviews">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="partner-reviews" className="font-display text-3xl">Reviews from passport holders</h2>
          {reviews.length > 0 && <p className="text-ink-soft"><span className="font-semibold text-ink">{avg} ★</span> · {reviews.length} reviews</p>}
        </div>
        <ReviewForm state={s} vendorId={vendorId!} partnerName={p.name} town={p.destinationSlug} />
        {reviews.length === 0 ? (
          <p className="mt-4 text-ink-muted">No reviews yet.</p>
        ) : (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {reviews.slice(0, 8).map((r) => (
              <li key={r.id} className="card p-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="font-semibold">{r.name}</span>
                  <span className="text-clay" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}<span className="text-ink/20">{"★".repeat(5 - r.rating)}</span></span>
                  {r.code && <span className="inline-flex items-center gap-1 text-xs font-semibold text-forest"><Icon name="check" className="h-3 w-3" /> Verified visit</span>}
                  <span className="text-ink-muted">{formatDate(r.createdAt.slice(0, 10), { month: "short", year: "numeric" })}</span>
                </div>
                <p className="mt-2 text-ink-soft">{r.text}</p>
                {r.reply && <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-sm"><span className="font-semibold">Reply from {p.name}:</span> {r.reply.text}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Signed-in travellers with a passport for this town can review; it's marked verified if they redeemed an offer here. */
function ReviewForm({ state, vendorId, partnerName, town }: { state: AppState; vendorId: string; partnerName: string; town: string }) {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const me = currentAccount(state);
  if (!me || me.role !== "customer") {
    return <p className="mt-3 text-sm text-ink-muted">Visited with your Digital Passport? <a href="/login/customer" className="font-semibold text-forest">Log in</a> to leave a review.</p>;
  }
  const today = todayISO();
  const myPassports = state.bookings.filter((b) => b.customerId === me.id && b.status !== "cancelled" && b.checkIn <= today && getHotel(b.hotelSlug)?.destinationSlug === town);
  if (!myPassports.length) return <p className="mt-3 text-sm text-ink-muted">Reviews are open to travellers who have stayed in town with a Digital Passport.</p>;
  const biz = state.businesses[vendorId];
  if (sent || biz.reviews?.some((r) => r.customerId === me.id)) return <p className="mt-3 text-sm text-forest">Thanks, your review is published.</p>;
  const visited = biz.redemptions.find((r) => myPassports.some((b) => b.code === r.code));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 10) return;
    update((s) => {
      (s.businesses[vendorId].reviews ??= []).push({
        id: newId("rev"),
        name: `${me.name.split(" ")[0]} ${me.name.split(" ")[1]?.[0] ?? ""}.`.replace(" .", ""),
        customerId: me.id,
        code: visited?.code,
        rating,
        text: text.trim(),
        createdAt: new Date().toISOString(),
      });
    });
    setSent(true);
  };

  return (
    <form onSubmit={submit} className="mt-5 max-w-2xl space-y-3 rounded-2xl border border-ink/10 bg-white p-5">
      <p className="font-semibold">Review {partnerName}</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} stars`} onClick={() => setRating(n)} className={`text-2xl ${n <= rating ? "text-clay" : "text-ink/20"}`}>★</button>
        ))}
      </div>
      <textarea rows={3} maxLength={500} className="field h-auto w-full py-3" value={text} onChange={(e) => setText(e.target.value)} placeholder="What did you have? How was the service and the place?" />
      <div className="flex items-center gap-3">
        <button type="submit" disabled={text.trim().length < 10} className="rounded-full bg-forest px-5 py-2 font-semibold text-paper disabled:opacity-40">Publish review</button>
        <span className="text-xs text-ink-muted">{visited ? "Marked as a verified visit." : "Shown without the verified-visit mark (no passport redemption found here)."}</span>
      </div>
    </form>
  );
}
