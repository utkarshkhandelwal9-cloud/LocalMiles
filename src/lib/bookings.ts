"use client";

import { useCallback } from "react";
import type { Booking, StoredBooking } from "./types";
import { sampleBooking } from "@/data/sample";
import { update, useAppState } from "./store";
import { currentAccount } from "./auth";

/** Saves a confirmed booking. Its Digital Passport exists from this moment. */
export function saveBooking(booking: Booking | StoredBooking) {
  update((s) => {
    const account = currentAccount(s);
    const stored: StoredBooking = {
      status: "confirmed",
      customerId: account?.role === "customer" ? account.id : undefined,
      ...booking,
    };
    s.bookings = [stored, ...s.bookings.filter((b) => b.code !== booking.code)];
  });
}

/** Passports visible in this browser: the signed-in customer's, or every booking made here when signed out. */
export function useBookings() {
  const s = useAppState();
  const hydrated = s !== null;
  const account = s ? currentAccount(s) : undefined;
  const bookings: StoredBooking[] = !s
    ? []
    : account?.role === "customer"
      ? s.bookings.filter((b) => isCustomersBooking(b, account.id, account.email))
      : s.bookings.filter((b) => !b.customerId && !isSeedGuest(b));
  const findByCode = useCallback(
    (code: string): StoredBooking | undefined =>
      code === sampleBooking.code ? { ...sampleBooking, status: "confirmed" } : s?.bookings.find((b) => b.code === code),
    [s],
  );
  return { bookings, hydrated, findByCode };
}

export function isCustomersBooking(b: StoredBooking, customerId: string, email: string) {
  return b.customerId === customerId || (!b.customerId && b.guest.email.toLowerCase() === email.toLowerCase());
}

// Seeded bookings for other demo guests shouldn't show up as "your passports" for a signed-out visitor.
function isSeedGuest(b: StoredBooking) {
  return b.guest.email.endsWith("@example.com") && b.hotelSlug === "ganga-terrace-retreat";
}
