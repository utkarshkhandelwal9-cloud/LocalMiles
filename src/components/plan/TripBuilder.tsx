"use client";

import Link from "next/link";
import { isLive } from "@/lib/launch";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { destinations } from "@/data/destinations";
import { useAppState } from "@/lib/store";
import { currentAccount } from "@/lib/auth-core";
import { liveOffersForDestination } from "@/lib/offers";
import { getHotel } from "@/lib/queries";
import { defaultStayDates, formatDate, formatPrice, nightsBetween, plural, todayISO } from "@/lib/format";
import { budgets, buildPlan, interests, planFromQuery, planToQuery, type Interest, type PlanItem, type TripInput, type TripPlan } from "@/lib/tripPlanner";
import { Icon } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";
import { buttonClass } from "@/components/ui/Button";

export function TripBuilder() {
  const router = useRouter();
  const params = useSearchParams();
  const state = useAppState();
  const fromUrl = useMemo(() => planFromQuery(new URLSearchParams(params.toString())), [params]);

  const [draft, setDraft] = useState<TripInput>(
    () =>
      fromUrl ?? {
        destination: params.get("d") ?? "rishikesh",
        start: defaultStayDates().checkIn,
        nights: 3,
        guests: 2,
        budget: 0,
        interests: ["food"],
      },
  );

  const plan = useMemo(() => (fromUrl ? buildPlan(fromUrl, liveOffersForDestination(state, fromUrl.destination)) : undefined), [fromUrl, state]);

  // Travellers with a booking can plan around it.
  const me = state ? currentAccount(state) : undefined;
  const today = todayISO();
  const myStay =
    me?.role === "customer"
      ? state!.bookings
          .filter((b) => b.customerId === me.id && b.status !== "cancelled" && b.checkOut >= today)
          .sort((a, b) => a.checkIn.localeCompare(b.checkIn))[0]
      : undefined;
  const myHotel = myStay && getHotel(myStay.hotelSlug);

  const go = (input: TripInput) => {
    setDraft(input);
    router.replace(`/plan?${planToQuery(input)}`, { scroll: false });
    requestAnimationFrame(() => document.getElementById("your-plan")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    go({ ...draft, hotel: undefined });
  };
  const toggle = (id: Interest) =>
    setDraft((d) => ({ ...d, interests: d.interests.includes(id) ? d.interests.filter((x) => x !== id) : [...d.interests, id] }));

  return (
    <div className="container pt-12 md:pt-16">
      <header className="max-w-3xl print:hidden">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">Trip builder</p>
        <h1 className="font-display text-4xl leading-tight md:text-6xl">Plan your days around the perks</h1>
        <p className="mt-4 text-lg text-ink-muted">
          Tell us where, when and what you like. We’ll pick a stay and lay out each day with the cafés, adventures and sights your Digital Passport unlocks.
        </p>
      </header>

      {myStay && myHotel && (
        <button
          type="button"
          onClick={() =>
            go({ destination: myHotel.destinationSlug, start: myStay.checkIn < today ? today : myStay.checkIn, nights: Math.max(1, nightsBetween(myStay.checkIn < today ? today : myStay.checkIn, myStay.checkOut)), guests: myStay.guests, budget: 0, interests: draft.interests, hotel: myHotel.slug })
          }
          className="mt-8 flex w-full max-w-3xl items-center gap-4 rounded-2xl border border-forest/30 bg-forest/5 p-4 text-left hover:border-forest print:hidden"
        >
          <Icon name="passport" className="h-6 w-6 shrink-0 text-forest" />
          <span>
            <span className="block font-semibold">Plan around your stay at {myHotel.name}</span>
            <span className="block text-sm text-ink-muted">
              {formatDate(myStay.checkIn, { day: "numeric", month: "short" })} – {formatDate(myStay.checkOut, { day: "numeric", month: "short" })} · passport {myStay.code}
            </span>
          </span>
          <Icon name="compass" className="ml-auto h-5 w-5 text-forest" />
        </button>
      )}

      <form onSubmit={submit} className="card mt-8 grid gap-5 p-5 md:grid-cols-2 md:p-7 lg:grid-cols-4 print:hidden" aria-label="Trip details">
        <label className="block">
          <span className="field-label">Where</span>
          <select className="field mt-1.5 w-full" value={draft.destination} onChange={(e) => setDraft({ ...draft, destination: e.target.value })}>
            {destinations.map((d) => (
              <option key={d.slug} value={d.slug} disabled={!isLive(d.slug)}>
                {d.name}
                {isLive(d.slug) ? "" : " (coming soon)"}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="field-label">Arriving</span>
          <input type="date" className="field mt-1.5 w-full" min={today} value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="field-label">Nights</span>
            <select className="field mt-1.5 w-full" value={draft.nights} onChange={(e) => setDraft({ ...draft, nights: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="field-label">Guests</span>
            <select className="field mt-1.5 w-full" value={draft.guests} onChange={(e) => setDraft({ ...draft, guests: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          <span className="field-label">Budget</span>
          <select className="field mt-1.5 w-full" value={draft.budget} onChange={(e) => setDraft({ ...draft, budget: Number(e.target.value) })}>
            {budgets.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="md:col-span-2 lg:col-span-3">
          <legend className="field-label">You’re into</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {interests.map((x) => {
              const on = draft.interests.includes(x.id);
              return (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(x.id)}
                  className={`h-9 rounded-full border px-4 text-sm font-medium ${on ? "border-forest bg-forest text-paper" : "border-ink/15 bg-white/50 text-ink-soft hover:border-ink/40"}`}
                >
                  {x.label}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="flex items-end">
          <button type="submit" className={buttonClass("accent", "lg", "w-full")}>
            <Icon name="sparkle" className="h-4 w-4" /> Build my plan
          </button>
        </div>
      </form>

      {fromUrl && !plan && <p className="mt-10 text-ink-muted">We couldn’t find a stay for that group here. Try fewer guests or another destination.</p>}
      {plan && <PlanView plan={plan} />}
    </div>
  );
}

function PlanView({ plan }: { plan: TripPlan }) {
  const [copied, setCopied] = useState(false);
  const { destination, stay, input } = plan;
  const fixed = !!input.hotel;
  const share = () => {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  const whatsapp = () => window.open(`https://wa.me/?text=${encodeURIComponent(`Our ${destination.name} trip plan: ${window.location.href}`)}`, "_blank", "noopener");

  return (
    <section id="your-plan" className="mt-14 scroll-mt-24" aria-labelledby="plan-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-clay">Your plan</p>
          <h2 id="plan-title" className="mt-1 font-display text-3xl md:text-4xl">
            {plural(input.nights, "night")} in {destination.name}
          </h2>
          <p className="mt-1 text-ink-muted">
            {formatDate(input.start, { day: "numeric", month: "short" })} – {formatDate(plan.checkOut, { day: "numeric", month: "short", year: "numeric" })} · {plural(input.guests, "guest")} ·{" "}
            <span className="font-semibold text-forest">{plural(plan.perksInPlan, "passport perk")} in your plan</span>
            {plan.perksAvailable > plan.perksInPlan && <> (of {plan.perksAvailable} in town)</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={share} className={buttonClass("outline", "sm")}>
            <Icon name="copy" className="h-4 w-4" /> {copied ? "Link copied" : "Copy plan link"}
          </button>
          <button type="button" onClick={whatsapp} className={buttonClass("outline", "sm")}>
            Share on WhatsApp
          </button>
          <button type="button" onClick={() => window.print()} className={buttonClass("ghost", "sm")}>
            Print
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <ol className="space-y-6">
          {plan.days.map((day) => (
            <li key={day.date} className="card overflow-hidden">
              <div className="flex items-baseline justify-between gap-3 border-b border-ink/10 bg-sand/40 px-5 py-3">
                <h3 className="font-semibold">{day.label}</h3>
                <span className="text-sm text-ink-muted">{formatDate(day.date, { weekday: "long", day: "numeric", month: "short" })}</span>
              </div>
              <ul className="divide-y divide-ink/10">
                {day.slots.map((s) => (
                  <li key={s.time + s.item.title} className="grid grid-cols-[88px_1fr] gap-3 px-5 py-4">
                    <span className="pt-0.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">{s.time}</span>
                    <PlanLine item={s.item} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:h-fit">
          <div className="card overflow-hidden">
            <div className="relative aspect-[16/9] bg-sand">
              <Photo src={stay.hotel.images[0]} alt={stay.hotel.name} sizes="360px" />
            </div>
            <div className="p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-clay">{fixed ? "Your stay" : "Where to stay"}</p>
              <Link href={`/hotels/${stay.hotel.slug}`} className="mt-1 block font-display text-2xl hover:underline">
                {stay.hotel.name}
              </Link>
              <p className="text-sm text-ink-muted">
                {stay.hotel.type} · {stay.hotel.area} · {stay.hotel.rating ? `${stay.hotel.rating} ★` : "New"}
              </p>
              {!fixed && (
                <>
                  <p className="mt-3 text-sm">
                    {stay.rooms > 1 ? `${stay.rooms} × ${stay.room.name}` : stay.room.name} · from <span className="font-semibold">{formatPrice(stay.perNight)}</span> a night
                  </p>
                  <p className="text-sm text-ink-muted">About {formatPrice(stay.total)} for the stay · zero commission</p>
                  {stay.rooms > 1 && <p className="mt-2 text-sm text-ink-muted">Book {stay.rooms} rooms for your group of {input.guests}.</p>}
                  {stay.overBudget && <p className="mt-2 text-sm text-clay">Nothing here fits that budget for your group, so this is the best-value option.</p>}
                  <Link href={plan.bookHref} className={buttonClass("primary", "md", "mt-4 w-full print:hidden")}>
                    Book this stay & unlock the perks
                  </Link>
                </>
              )}
            </div>
          </div>

          {plan.alternatives.length > 0 && (
            <div className="card p-5 print:hidden">
              <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">Other good fits</h3>
              <ul className="mt-3 space-y-3">
                {plan.alternatives.map((o) => (
                  <li key={o.hotel.slug} className="flex items-center justify-between gap-3 text-sm">
                    <Link href={`/hotels/${o.hotel.slug}?${new URLSearchParams({ checkIn: input.start, checkOut: plan.checkOut, guests: String(input.guests), room: o.room.id })}`} className="font-medium hover:underline">
                      {o.hotel.name}
                      <span className="block text-ink-muted">{o.hotel.area} · {o.hotel.rating ? `${o.hotel.rating} ★` : "New"}</span>
                    </Link>
                    <span className="shrink-0">{formatPrice(o.perNight)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl bg-clay-soft p-5 text-sm">
            <p className="flex items-center gap-2 font-semibold text-clay">
              <Icon name="passport" className="h-4 w-4" /> How the perks work
            </p>
            <p className="mt-1 text-ink-soft">
              {fixed ? "Your" : "Book any stay here and your"} Digital Passport is active from check-in to check-out. Show its QR code at each place marked “Passport perk”.
            </p>
            <p className="mt-2 text-ink-soft">Best time to visit {destination.name}: {destination.bestTime}.</p>
          </div>
        </aside>
      </div>
    </section>
  );
}

function PlanLine({ item }: { item: PlanItem }) {
  if (item.kind === "perk") {
    return (
      <div>
        <Link href={item.href!} className="font-semibold hover:underline">
          {item.title}
        </Link>
        <p className="text-sm text-ink-muted">
          {item.detail}
          {item.near && <> · near your stay</>}
        </p>
        <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-forest/10 px-2.5 py-1 text-xs font-semibold text-forest">
          <Icon name="gift" className="h-3.5 w-3.5" /> Passport perk: {item.perk}
        </p>
      </div>
    );
  }
  if (item.kind === "stay") {
    return (
      <div>
        <p className="flex items-center gap-2 font-semibold">
          <Icon name="bed" className="h-4 w-4 text-clay" />
          {item.href ? <Link href={item.href} className="hover:underline">{item.title}</Link> : item.title}
        </p>
        {item.detail && <p className="text-sm text-ink-muted">{item.detail}</p>}
      </div>
    );
  }
  return (
    <div>
      <p className={item.kind === "sight" ? "font-semibold" : "text-ink-soft"}>{item.title}</p>
      {item.detail && <p className="text-sm text-ink-muted">{item.detail}</p>}
      {item.attraction && <p className="mt-1 text-sm text-ink-soft">{item.attraction.about}</p>}
      {item.tip && (
        <p className="mt-1.5 flex gap-1.5 text-xs text-clay">
          <Icon name="info" className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {item.tip}
        </p>
      )}
    </div>
  );
}
