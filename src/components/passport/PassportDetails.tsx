"use client";

import Link from "next/link";
import type { Booking } from "@/lib/types";
import { getDestination, getHotel, getPartners } from "@/lib/queries";
import { formatDate, formatPrice, nightsBetween, plural } from "@/lib/format";
import { planToQuery } from "@/lib/tripPlanner";
import { PassportCard } from "./PassportCard";
import { PassportPerks } from "./PassportPerks";
import { UsedPerks } from "./UsedPerks";
import { Icon } from "@/components/ui/Icon";
import { UnlockPassport } from "./UnlockPassport";
import { BringAFriend, LeaveReview, SaveToPhone } from "./PassportExtras";
import { useAppState } from "@/lib/store";
import { passportUnlocked } from "@/lib/membership";

/** The full passport view: card, how to use it, perks and the stay it belongs to. */
export function PassportDetails({ booking }: { booking: Booking & { status?: string } }) {
  const s = useAppState();
  const cancelled = booking.status === "cancelled";
  // Until the browser data has loaded, show the passport as it was booked rather than flashing a lock.
  const locked = !!s && !cancelled && !passportUnlocked(s, booking);
  const hotel = getHotel(booking.hotelSlug);
  const destination = hotel && getDestination(hotel.destinationSlug);
  if (!hotel || !destination) return null;
  const room = hotel.rooms.find((r) => r.id === booking.roomId);
  const perks = getPartners({ destination: destination.slug });

  return (
    <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-14">
      <div className="min-w-0 space-y-10">
        <UnlockPassport booking={booking} perkCount={perks.length} town={destination.name} />
        <PassportCard booking={booking} hotel={hotel} destination={destination} perkCount={perks.length} locked={locked} />
        <LeaveReview booking={booking} hotelName={hotel.name} />
        {!cancelled && <SaveToPhone />}

        {cancelled && (
          <p className="flex items-start gap-3 rounded-xl bg-clay-soft p-4 text-sm text-ink" role="alert">
            <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-clay" />
            The booking behind this passport was cancelled, so partners can’t accept this code.
          </p>
        )}
        <UsedPerks code={booking.code} />
        {!cancelled && <BringAFriend town={destination.name} townSlug={destination.slug} />}
        {!cancelled && (
        <section aria-labelledby="perks-title">
          <h2 id="perks-title" className="font-display text-3xl">
            {locked ? "Perks waiting for you" : "Your perks"} in {destination.name}
          </h2>
          <p className="mb-6 mt-1 text-ink-muted">Valid {formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}.</p>
          <PassportPerks perks={perks} />
        </section>
        )}
      </div>

      <aside className="space-y-6 lg:sticky lg:top-24 lg:h-fit">
        <section className="card p-6">
          <h2 className="font-display text-2xl">How to use it</h2>
          <ol className="mt-4 space-y-4 text-[15px] text-ink-soft">
            {[
              "Visit any partner listed on your passport during your stay.",
              "Before you order or pay, tell them you’re a passport holder.",
              `Show your QR code, or read out your code: ${booking.code}.`,
              "The partner applies your perk. That’s it.",
            ].map((t, i) => (
              <li key={t} className="flex gap-3">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-semibold text-paper">{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
          {!cancelled && (
            <Link
              href={`/plan?${planToQuery({ destination: destination.slug, start: booking.checkIn, nights: Math.max(1, nightsBetween(booking.checkIn, booking.checkOut)), guests: booking.guests, budget: 0, interests: ["food", "culture"], hotel: hotel.slug })}`}
              className="mt-5 flex items-center justify-center gap-2 rounded-full bg-forest px-5 py-3 font-semibold text-paper hover:bg-forest-light"
            >
              <Icon name="sparkle" className="h-4 w-4" /> Plan my days with these perks
            </Link>
          )}
        </section>

        <section className="card p-6">
          <h2 className="field-label">Linked booking</h2>
          <Link href={`/hotels/${hotel.slug}`} className="font-display text-xl hover:text-forest">
            {hotel.name}
          </Link>
          <p className="text-sm text-ink-muted">
            {hotel.area}, {destination.name}
          </p>
          <dl className="mt-4 space-y-2 text-[15px]">
            <Row label="Room" value={room?.name ?? "—"} />
            <Row label="Dates" value={`${formatDate(booking.checkIn, { day: "numeric", month: "short" })} – ${formatDate(booking.checkOut, { day: "numeric", month: "short", year: "numeric" })}`} />
            <Row label="Stay" value={`${plural(booking.nights, "night")} · ${plural(booking.guests, "guest")}`} />
            <Row label="Total" value={formatPrice(booking.total)} />
            <Row label="Commission" value={formatPrice(0)} />
          </dl>
        </section>

        <p className="flex gap-2 text-sm text-ink-muted">
          <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
          Perks are offered by independent local businesses and may change with season or availability.
        </p>
      </aside>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
