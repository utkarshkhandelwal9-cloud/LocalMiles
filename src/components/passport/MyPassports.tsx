"use client";

import Link from "next/link";
import { useBookings } from "@/lib/bookings";
import { getDestination, getHotel } from "@/lib/queries";
import { formatDate } from "@/lib/format";
import { passportStatus, splitCode } from "@/lib/passport";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { sampleBooking } from "@/data/sample";
import { useAppState } from "@/lib/store";
import { passportUnlocked } from "@/lib/membership";

const statusText = { upcoming: "Upcoming", active: "Active now", completed: "Completed", deactivated: "Deactivated" } as const;

export function MyPassports() {
  const { bookings: all, hydrated } = useBookings();
  const state = useAppState();
  const bookings = all.filter((b) => b.status !== "cancelled");
  if (!hydrated) return <div className="h-40 animate-pulse rounded-2xl bg-sand/60" aria-busy="true" />;

  if (!bookings.length) {
    return (
      <EmptyState icon="passport" title="No passports yet">
        <p>Book any hotel and your Digital Passport will appear here as soon as the booking is confirmed.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/hotels">Find a hotel</ButtonLink>
          <ButtonLink href={`/passport/${sampleBooking.code}`} variant="outline">
            See a sample
          </ButtonLink>
        </div>
      </EmptyState>
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {bookings.map((b) => {
        const hotel = getHotel(b.hotelSlug);
        const destination = hotel && getDestination(hotel.destinationSlug);
        if (!hotel || !destination) return null;
        const status = passportStatus(b);
        const locked = !!state && !passportUnlocked(state, b);
        const [x, y] = splitCode(b.code);
        return (
          <li key={b.code}>
            <Link href={`/passport/${b.code}`} className="group flex h-full flex-col rounded-2xl bg-forest p-6 text-paper transition-colors hover:bg-forest-light">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-paper/60">Digital Passport</p>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${locked ? "bg-paper text-forest" : status === "active" ? "bg-clay text-white" : "bg-paper/15"}`}>
                  {locked ? "Perks locked" : statusText[status]}
                </span>
              </div>
              <p className="mt-5 font-mono text-3xl font-bold tracking-[0.12em]">
                {x}
                <span className="mx-2 text-paper/35">·</span>
                {y}
              </p>
              <p className="mt-5 font-display text-xl">{destination.name}</p>
              <p className="text-sm text-paper/70">
                {hotel.name} · {formatDate(b.checkIn, { day: "numeric", month: "short" })} – {formatDate(b.checkOut, { day: "numeric", month: "short", year: "numeric" })}
              </p>
              <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-paper/80 group-hover:text-paper">
                Open passport <Icon name="arrowRight" className="h-4 w-4" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
