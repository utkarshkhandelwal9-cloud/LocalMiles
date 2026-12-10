"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { onboardingSteps, useStays } from "@/components/vendor/stays/useStays";
import { Kpi, PageHeader, Panel } from "@/components/vendor/VendorShell";
import { Onboarding } from "@/components/vendor/Onboarding";
import { BookingStatusBadge, setBookingStatus } from "@/components/vendor/stays/StatusBadge";
import { availableUnits, bookedCount, dateRange, isActiveBooking, openUnits } from "@/lib/stays";
import { addDays, formatDate, formatPrice, todayISO } from "@/lib/format";
import { update } from "@/lib/store";
import type { StoredBooking } from "@/lib/types";

export default function StaysOverviewPage() {
  return (
    <Suspense>
      <StaysOverview />
    </Suspense>
  );
}

function StaysOverview() {
  const { state, data, bookings } = useStays();
  const welcome = useSearchParams().get("welcome");
  const today = todayISO();
  const in30 = addDays(new Date(), 30).toISOString().slice(0, 10);
  const active = bookings.filter(isActiveBooking);
  const arrivals = active.filter((b) => b.checkIn === today && b.status === "confirmed");
  const departures = active.filter((b) => b.checkOut === today && b.status === "checked-in");
  const inHouse = active.filter((b) => b.status === "checked-in");
  const slug = data.property.hotelSlug;
  const openTonight = data.rooms.reduce((n, r) => n + openUnits(data, r.id, today), 0);
  const bookedTonight = data.rooms.reduce((n, r) => n + bookedCount(state.bookings, slug, r.id, today), 0);
  const occupancy = openTonight ? Math.round((bookedTonight / openTonight) * 100) : 0;
  const upcoming = active.filter((b) => b.checkIn > today && b.checkIn <= in30).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  const revenue30 = upcoming.reduce((n, b) => n + b.roomTotal, 0);
  const days = dateRange(new Date(), 7);
  const steps = onboardingSteps(data);
  const showSetup = welcome || data.property.status === "in-review" || steps.some((s) => !s.done);

  return (
    <div className="space-y-6">
      <PageHeader title={welcome ? `Welcome, ${data.property.name}` : "Overview"} description={formatDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} actions={<Link href="/vendor/stays/checkin" className="rounded-full bg-forest px-5 py-2.5 font-semibold text-paper">Scan guest passport</Link>} />
      {data.property.verification?.status !== "verified" && (
        <Link href="/vendor/stays/verification" className="mb-6 block rounded-2xl border border-clay/40 bg-clay-soft px-5 py-4 text-sm">
          <span className="font-semibold">{data.property.verification?.status === "pending" ? "Your documents are under review." : "Get the Verified badge."}</span>{" "}
          {data.property.verification?.status === "pending" ? "We’ll let you know once they’re checked." : "Add your tourism registration and licences so travellers can book with confidence."}
        </Link>
      )}

      {showSetup && (
        <Onboarding
          title={data.property.status === "in-review" ? "Get your property ready for review" : "Finish setting up"}
          intro={
            data.property.status === "in-review"
              ? "Your listing goes live once our team reviews it. Complete these steps so guests see a full, accurate listing."
              : "A few details are still missing from your listing."
          }
          steps={steps}
        />
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Arrivals today" value={arrivals.length} />
        <Kpi label="Departures today" value={departures.length} />
        <Kpi label="In house" value={inHouse.length} sub={`${inHouse.reduce((n, b) => n + b.guests, 0)} guests`} />
        <Kpi label="Occupancy tonight" value={`${occupancy}%`} sub={`${bookedTonight} of ${openTonight} rooms`} />
        <Kpi label="Next 30 days" value={formatPrice(revenue30)} sub={`${upcoming.length} bookings · 0% commission`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Today at the front desk">
          {arrivals.length + departures.length === 0 ? (
            <p className="px-5 py-6 text-sm text-ink-muted">No arrivals or departures today.</p>
          ) : (
            <ul className="divide-y divide-ink/10">
              {arrivals.map((b) => (
                <DeskRow key={b.code} booking={b} kind="Arriving" action="Check in" onAction={() => setBookingStatus(update, b.code, "checked-in")} rooms={data.rooms} />
              ))}
              {departures.map((b) => (
                <DeskRow key={b.code} booking={b} kind="Departing" action="Check out" onAction={() => setBookingStatus(update, b.code, "checked-out")} rooms={data.rooms} />
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Upcoming bookings" action={<Link href="/vendor/stays/bookings" className="text-sm font-semibold text-forest">View all</Link>}>
          {upcoming.length === 0 ? (
            <p className="px-5 py-6 text-sm text-ink-muted">No bookings in the next 30 days.</p>
          ) : (
            <ul className="divide-y divide-ink/10">
              {upcoming.slice(0, 5).map((b) => (
                <li key={b.code} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{b.guest.fullName}</p>
                    <p className="text-ink-muted">
                      {formatDate(b.checkIn, { day: "numeric", month: "short" })} – {formatDate(b.checkOut, { day: "numeric", month: "short" })} · {data.rooms.find((r) => r.id === b.roomId)?.name}
                    </p>
                  </div>
                  <BookingStatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Availability · next 7 days" action={<Link href="/vendor/stays/inventory" className="text-sm font-semibold text-forest">Manage inventory</Link>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-ink-muted">
                <th className="px-5 py-2.5 font-semibold">Room category</th>
                {days.map((d) => (
                  <th key={d} className="px-2 py-2.5 text-center font-semibold">{formatDate(d, { weekday: "short", day: "numeric" })}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {data.rooms.map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-2.5 font-medium">{r.name}</td>
                  {days.map((d) => {
                    const left = availableUnits(state, data, r.id, d);
                    return (
                      <td key={d} className="px-2 py-2.5 text-center tabular-nums">
                        <span className={`inline-flex min-w-9 justify-center rounded-md px-1.5 py-0.5 ${left === 0 ? "bg-clay-soft font-semibold text-clay" : "bg-forest/5"}`}>
                          {left}/{openUnits(data, r.id, d)}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-ink/10 px-5 py-2.5 text-xs text-ink-muted">Rooms left / rooms open for sale.</p>
      </Panel>
    </div>
  );
}

function DeskRow({ booking, kind, action, onAction, rooms }: { booking: StoredBooking; kind: string; action: string; onAction: () => void; rooms: { id: string; name: string }[] }) {
  return (
    <li className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
      <div className="min-w-0">
        <p className="font-medium">
          {booking.guest.fullName} <span className="font-normal text-ink-muted">· {kind}</span>
        </p>
        <p className="text-ink-muted">
          {rooms.find((r) => r.id === booking.roomId)?.name} · {booking.guests} guests · {booking.code}
        </p>
      </div>
      <button type="button" onClick={onAction} className="inline-flex h-9 shrink-0 items-center rounded-full bg-forest px-4 text-sm font-medium text-paper hover:bg-forest-light">
        {action}
      </button>
    </li>
  );
}
