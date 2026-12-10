"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useSession } from "@/lib/auth";
import { Icon, type IconName } from "@/components/ui/Icon";

const tabs: { href: string; label: string; icon: IconName }[] = [
  { href: "/account", label: "Overview", icon: "compass" },
  { href: "/account/bookings", label: "My bookings", icon: "bed" },
  { href: "/account/passport", label: "Digital Passport", icon: "passport" },
  { href: "/account/offers", label: "Partner offers", icon: "gift" },
  { href: "/nearby", label: "Nearby", icon: "pin" },
  { href: "/account/saved", label: "Saved", icon: "heart" },
  { href: "/account/refer", label: "Refer & earn", icon: "gift" },
  { href: "/account/settings", label: "Profile & settings", icon: "settings" },
];

export function AccountShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { account } = useSession();
  return (
    <div className="container pt-8 md:pt-12">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-clay">My account</p>
      <p className="mt-1 font-display text-3xl md:text-4xl">Hello, {account?.name.split(" ")[0]}</p>
      <nav aria-label="Account" className="below-header sticky z-30 -mx-4 mt-6 border-b border-ink/10 bg-paper px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <ul className="flex gap-1 overflow-x-auto scrollbar-none">
          {tabs.map((t) => {
            const active = t.href === "/account" ? pathname === t.href : pathname.startsWith(t.href);
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-[15px] whitespace-nowrap transition-colors ${
                    active ? "border-clay font-semibold text-ink" : "border-transparent text-ink-muted hover:text-ink"
                  }`}
                >
                  <Icon name={t.icon} className="h-4 w-4" /> {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="pt-8">{children}</div>
    </div>
  );
}
