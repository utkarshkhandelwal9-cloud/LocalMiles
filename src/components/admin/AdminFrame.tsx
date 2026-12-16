"use client";

import type { ReactNode } from "react";
import { RequireAccount } from "@/components/account/RequireAccount";
import { VendorShell, type VendorNavItem } from "@/components/vendor/VendorShell";

const nav: VendorNavItem[] = [
  { href: "/admin", label: "Overview", icon: "grid" },
  { href: "/admin/zones", label: "Geofence zones", icon: "pin" },
  { href: "/admin/rules", label: "Radius & alert rules", icon: "settings" },
  { href: "/admin/listings", label: "New listings", icon: "building" },
  { href: "/admin/whatsapp", label: "WhatsApp numbers", icon: "chat" },
  { href: "/admin/approvals", label: "Location approvals", icon: "check" },
  { href: "/admin/verification", label: "Hotel verification", icon: "shield" },
  { href: "/admin/offers", label: "Offer eligibility", icon: "tag" },
  { href: "/admin/campaigns", label: "Campaigns", icon: "sparkle" },
  { href: "/admin/settings", label: "Account settings", icon: "user" },
];

export function AdminFrame({ children }: { children: ReactNode }) {
  return (
    <RequireAccount role="admin">
      <VendorShell nav={nav} trackLabel="Platform admin" businessName="Admin console">
        {children}
      </VendorShell>
    </RequireAccount>
  );
}
