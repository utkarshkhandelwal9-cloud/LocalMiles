"use client";

import { useBookings } from "@/lib/bookings";
import { getDestination, getHotel } from "@/lib/queries";
import { formatDate } from "@/lib/format";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { PassportDetails } from "./PassportDetails";
import { useAppState } from "@/lib/store";
import { passportUnlocked } from "@/lib/membership";

export function ConfirmationView({ code }: { code: string }) {
  const { hydrated, findByCode } = useBookings();
  const state = useAppState();
  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-sand/60" aria-busy="true" />;

  const booking = findByCode(code);
  if (!booking) {
    return (
      <EmptyState icon="passport" title="We couldn’t find that booking">
        <p>Bookings in this preview are saved in this browser only. Try opening it from My Passport.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/passport">My Passport</ButtonLink>
          <ButtonLink href="/hotels" variant="outline">Find a hotel</ButtonLink>
        </div>
      </EmptyState>
    );
  }

  const hotel = getHotel(booking.hotelSlug)!;
  const destination = getDestination(hotel.destinationSlug)!;

  return (
    <>
      <header className="mb-10 max-w-3xl">
        <p className="inline-flex items-center gap-2 rounded-full bg-forest/10 px-3 py-1.5 text-sm font-semibold text-forest">
          <Icon name="check" className="h-4 w-4" /> Booking confirmed
        </p>
        <h1 className="mt-4 font-display text-4xl leading-tight md:text-5xl">
          You’re going to {destination.name}, {booking.guest.fullName.split(" ")[0]}.
        </h1>
        <p className="mt-3 text-lg text-ink-muted">
          {hotel.name} is expecting you on {formatDate(booking.checkIn, { weekday: "long", day: "numeric", month: "long" })}. Your confirmation will be sent to{" "}
          <span className="font-medium text-ink">{booking.guest.email}</span>. {state && !passportUnlocked(state, booking) ? "Unlock your Digital Passport below to use local perks: ₹99 covers every trip for a year." : "Your Digital Passport is ready below."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href={`/passport/${booking.code}`}>
            <Icon name="passport" className="h-5 w-5" /> Open my passport
          </ButtonLink>
          <ButtonLink href={`/offers?destination=${destination.slug}`} variant="outline">
            Browse perks in {destination.name}
          </ButtonLink>
        </div>
      </header>
      <PassportDetails booking={booking} />
    </>
  );
}
