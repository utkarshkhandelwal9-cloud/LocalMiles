"use client";

import { useSession } from "@/lib/auth";
import { update } from "@/lib/store";
import type { StayVendorData } from "@/lib/types";
import { schedulePush } from "@/lib/supabase/vendorSync";

export function useStays() {
  const { account, state } = useSession();
  const data = state!.stays[account!.id];
  const bookings = data?.property.hotelSlug ? state!.bookings.filter((b) => b.hotelSlug === data.property.hotelSlug) : [];
  return { account: account!, state: state!, data, bookings };
}

export function updateStays(vendorId: string, mutate: (d: StayVendorData) => void) {
  update((s) => {
    const d = s.stays[vendorId];
    if (d) mutate(d);
  });
  schedulePush("stays", vendorId);
}

export function onboardingSteps(d: StayVendorData) {
  return [
    { label: "Complete your property profile", done: d.property.description.length > 30 && d.property.address.length > 5, href: "/vendor/stays/property" },
    { label: "Set up room categories", done: d.rooms.length > 0 && d.rooms.every((r) => r.basePrice > 0 && r.units > 0 && r.size), href: "/vendor/stays/rooms" },
    { label: "Add at least 3 photos", done: d.property.photos.length >= 3, href: "/vendor/stays/photos" },
    { label: "Choose your amenities", done: d.property.amenities.length >= 3, href: "/vendor/stays/photos#amenities" },
    { label: "Review prices for the next two weeks", done: Object.keys(d.rates).length > 0, href: "/vendor/stays/pricing" },
  ];
}
