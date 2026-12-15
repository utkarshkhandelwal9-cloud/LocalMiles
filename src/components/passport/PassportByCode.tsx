"use client";

import { useEffect, useState } from "react";
import { saveBooking, useBookings } from "@/lib/bookings";
import { fetchPassportByCode } from "@/lib/supabase/trips";
import { update } from "@/lib/store";
import { sampleBooking } from "@/data/sample";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { PassportDetails } from "./PassportDetails";

export function PassportByCode({ code }: { code: string }) {
  const { hydrated, findByCode } = useBookings();
  const local = hydrated ? findByCode(code) : undefined;
  const [lookup, setLookup] = useState<"idle" | "loading" | "done">("idle");
  // Not on this device: fetch it from the database (e.g. opened from the confirmation email).
  useEffect(() => {
    if (!hydrated || local || lookup !== "idle") return;
    setLookup("loading");
    void fetchPassportByCode(code)
      .then((r) => {
        if (!r) return;
        saveBooking(r.booking);
        if (r.membership) update((s) => void (s.memberships.some((m) => m.id === r.membership!.id) || s.memberships.push(r.membership!)));
      })
      .catch(() => undefined)
      .finally(() => setLookup("done"));
  }, [hydrated, local, lookup, code]);
  if (!hydrated || (!local && lookup !== "done")) return <div className="h-96 animate-pulse rounded-2xl bg-sand/60" aria-busy="true" />;
  const booking = findByCode(code);

  if (!booking) {
    return (
      <EmptyState icon="passport" title={`No passport found for ${code}`}>
        <p>Check the code on your booking confirmation email.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/passport#find">Try another code</ButtonLink>
          <ButtonLink href="/hotels" variant="outline">Find a hotel</ButtonLink>
        </div>
      </EmptyState>
    );
  }

  return (
    <>
      {booking.code === sampleBooking.code && (
        <p className="mb-6 flex items-center gap-2 rounded-xl bg-clay-soft px-4 py-3 text-sm text-ink">
          <Icon name="info" className="h-4 w-4 shrink-0 text-clay" />
          This is a sample passport. Book a stay to get your own code.
        </p>
      )}
      <PassportDetails booking={booking} />
    </>
  );
}
