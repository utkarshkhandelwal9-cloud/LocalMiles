"use client";

import { useEffect, type ReactNode } from "react";
import { isRealVendor, pullStays } from "@/lib/supabase/vendorSync";
import { RequireAccount } from "@/components/account/RequireAccount";
import { VendorShell, type VendorNavItem } from "@/components/vendor/VendorShell";
import { useStays } from "@/components/vendor/stays/useStays";

const nav: VendorNavItem[] = [
  { href: "/vendor/stays", label: "Overview", icon: "grid" },
  { href: "/vendor/stays/checkin", label: "Guest check-in", icon: "scan" },
  { href: "/vendor/stays/property", label: "Property profile", icon: "building" },
  { href: "/vendor/stays/verification", label: "Legal verification", icon: "shield" },
  { href: "/vendor/stays/rooms", label: "Room categories", icon: "bed" },
  { href: "/vendor/stays/inventory", label: "Room inventory", icon: "layers" },
  { href: "/vendor/stays/pricing", label: "Date-wise pricing", icon: "rupee" },
  { href: "/vendor/stays/bookings", label: "Bookings", icon: "calendar" },
  { href: "/vendor/stays/guests", label: "Guest details", icon: "users" },
  { href: "/vendor/stays/photos", label: "Photos & amenities", icon: "image" },
  { href: "/vendor/stays/refer", label: "Refer a business", icon: "gift" },
  { href: "/vendor/stays/settings", label: "Account settings", icon: "settings" },
];

function Frame({ children }: { children: ReactNode }) {
  const { data, account } = useStays();
  // Real accounts: load the latest from the database whenever the dashboard opens or the tab comes back into view.
  useEffect(() => {
    if (!isRealVendor(account?.id)) return;
    const sync = () => void pullStays(account.id).catch(() => undefined);
    sync();
    window.addEventListener("focus", sync);
    return () => window.removeEventListener("focus", sync);
  }, [account?.id]);
  if (!data) return <p className="p-8">We couldn’t find your property data.</p>;
  return (
    <VendorShell
      nav={nav}
      trackLabel="Hotels & Stays"
      businessName={data.property.name}
      status={data.property.status}
      publicHref={data.property.hotelSlug ? `/hotels/${data.property.hotelSlug}` : undefined}
    >
      {children}
    </VendorShell>
  );
}

export default function StaysLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAccount role="vendor" track="stays">
      <Frame>{children}</Frame>
    </RequireAccount>
  );
}
