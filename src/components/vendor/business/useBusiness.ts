"use client";

import { useSession } from "@/lib/auth";
import { update } from "@/lib/store";
import type { BusinessVendorData, OfferKind } from "@/lib/types";
import { schedulePush } from "@/lib/supabase/vendorSync";

export function useBusiness() {
  const { account, state } = useSession();
  return { account: account!, state: state!, data: state!.businesses[account!.id] };
}

export function updateBusiness(vendorId: string, mutate: (d: BusinessVendorData) => void) {
  update((s) => {
    const d = s.businesses[vendorId];
    if (d) mutate(d);
  });
  schedulePush("business", vendorId);
}

export const offerKindLabel: Record<OfferKind, string> = {
  percent: "Discount",
  complimentary: "Complimentary item",
  "special-price": "Special pricing",
  custom: "Custom",
};

export function businessOnboarding(d: BusinessVendorData) {
  return [
    { label: "Complete your business profile", done: d.profile.description.length > 30 && d.profile.address.length > 5 && d.profile.hours.length > 3, href: "/vendor/business/profile" },
    { label: "Set your business location and zones", done: !!d.geo?.location && (d.geo?.zoneIds.length ?? 0) > 0, href: "/vendor/business/location" },
    { label: "Create your first offer", done: d.offers.length > 0, href: "/vendor/business/offers/new" },
    { label: "Set validity and redemption limits", done: d.offers.some((o) => o.perPassportLimit !== null || o.totalLimit !== null), href: "/vendor/business/limits" },
    { label: "Try a passport check", done: d.redemptions.length > 0, href: "/vendor/business/verify" },
  ];
}
