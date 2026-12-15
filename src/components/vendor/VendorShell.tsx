"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { logOut, useSession } from "@/lib/auth";
import { BrandMark } from "@/components/layout/BrandMark";
import { Icon, type IconName } from "@/components/ui/Icon";
import { initials } from "@/components/layout/AccountLink";

export interface VendorNavItem {
  href: string;
  label: string;
  icon: IconName;
}

/** Frame for vendor dashboards. Each track passes its own navigation and title; nothing else is shared. */
export function VendorShell({
  nav,
  trackLabel,
  businessName,
  status,
  publicHref,
  children,
}: {
  nav: VendorNavItem[];
  trackLabel: string;
  businessName: string;
  status?: "live" | "in-review";
  publicHref?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { account } = useSession();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const root = nav[0].href;
  const isActive = (href: string) => (href === root ? pathname === href : pathname.startsWith(href));

  const sidebar = (
    <nav aria-label="Dashboard" className="flex h-full flex-col">
      <div className="px-5 pb-4 pt-5">
        <BrandMark />
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-clay">{trackLabel}</p>
        <p className="mt-0.5 font-display text-xl leading-snug">{businessName}</p>
        {status && (
        <p className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${status === "live" ? "bg-forest/10 text-forest" : "bg-clay-soft text-clay"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${status === "live" ? "bg-forest" : "bg-clay"}`} />
          {status === "live" ? "Live on site" : "In review"}
        </p>
        )}
      </div>
      <ul className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {nav.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors ${
                isActive(item.href) ? "bg-forest text-paper" : "text-ink-soft hover:bg-ink/5 hover:text-ink"
              }`}
            >
              <Icon name={item.icon} className="h-5 w-5 shrink-0" />
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="space-y-1 border-t border-ink/10 p-3">
        {publicHref && (
          <Link href={publicHref} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-soft hover:bg-ink/5">
            <Icon name="external" className="h-4 w-4" /> View public page
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            logOut();
            router.push("/login/vendor");
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-ink-soft hover:bg-ink/5"
        >
          <Icon name="logout" className="h-4 w-4" /> Log out
        </button>
        {account && (
          <div className="flex items-center gap-3 px-3 pt-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-forest text-xs font-semibold text-paper">{initials(account.name)}</span>
            <span className="min-w-0 text-sm">
              <span className="block truncate font-medium">{account.name}</span>
              <span className="block truncate text-xs text-ink-muted">{account.email}</span>
            </span>
          </div>
        )}
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F1EDE5]">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-ink/10 bg-paper lg:block">{sidebar}</aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-ink/10 bg-paper px-4 lg:hidden">
        <div className="min-w-0">
          <p className="truncate font-display text-lg leading-tight">{businessName}</p>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-clay">{trackLabel}</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-ink/5" aria-label="Open menu">
          <Icon name="menu" className="h-6 w-6" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-paper shadow-xl">
            <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-ink/5" aria-label="Close menu">
              <Icon name="close" className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-8">{children}</div>
      </main>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="font-display text-3xl leading-tight">{title}</h1>
        {description && <p className="mt-1 text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-ink/10 bg-white ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-5 py-3.5">
          <h2 className="font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kpi({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-muted">{sub}</p>}
    </div>
  );
}
