"use client";

import { useEffect, type ReactNode } from "react";
import { isRealVendor, pullBusiness } from "@/lib/supabase/vendorSync";
import { RequireAccount } from "@/components/account/RequireAccount";
import { VendorShell, type VendorNavItem } from "@/components/vendor/VendorShell";
import { useBusiness } from "@/components/vendor/business/useBusiness";

const nav: VendorNavItem[] = [
  { href: "/vendor/business", label: "Overview", icon: "grid" },
  { href: "/vendor/business/verify", label: "Verify passport", icon: "scan" },
  { href: "/vendor/business/whatsapp", label: "WhatsApp", icon: "chat" },
  { href: "/vendor/business/offers", label: "Offers", icon: "tag" },
  { href: "/vendor/business/limits", label: "Validity & limits", icon: "clock" },
  { href: "/vendor/business/insights", label: "Insights", icon: "layers" },
  { href: "/vendor/business/reviews", label: "Reviews", icon: "star" },
  { href: "/vendor/business/promotions", label: "Promotions", icon: "sparkle" },
  { href: "/vendor/business/menu", label: "Menu & photos", icon: "utensils" },
  { href: "/vendor/business/profile", label: "Business profile", icon: "building" },
  { href: "/vendor/business/location", label: "Location & geofencing", icon: "pin" },
  { href: "/vendor/business/analytics", label: "Location analytics", icon: "compass" },
  { href: "/vendor/business/redemptions", label: "Redemption history", icon: "history" },
  { href: "/vendor/business/refer", label: "Refer a business", icon: "gift" },
  { href: "/vendor/business/settings", label: "Account settings", icon: "settings" },
];

function Frame({ children }: { children: ReactNode }) {
  const { data, account } = useBusiness();
  // Real accounts: load the latest from the database whenever the dashboard opens or the tab comes back into view.
  useEffect(() => {
    if (!isRealVendor(account?.id)) return;
    const sync = () => void pullBusiness(account.id).catch(() => undefined);
    sync();
    window.addEventListener("focus", sync);
    return () => window.removeEventListener("focus", sync);
  }, [account?.id]);
  if (!data) return <p className="p-8">We couldn’t find your business data.</p>;
  return (
    <VendorShell
      nav={nav}
      trackLabel="Activities & Businesses"
      businessName={data.profile.name}
      status={data.profile.status}
      publicHref={data.profile.partnerSlug ? `/offers/${data.profile.partnerSlug}` : undefined}
    >
      {children}
    </VendorShell>
  );
}

export default function BusinessLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAccount role="vendor" track="business">
      <Frame>{children}</Frame>
    </RequireAccount>
  );
}
