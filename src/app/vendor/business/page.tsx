"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { businessOnboarding, useBusiness } from "@/components/vendor/business/useBusiness";
import { Kpi, PageHeader, Panel } from "@/components/vendor/VendorShell";
import { Onboarding } from "@/components/vendor/Onboarding";
import { Icon } from "@/components/ui/Icon";
import { offerAvailability } from "@/lib/verify";
import { addDays, formatDate, formatPrice, todayISO } from "@/lib/format";
import { businessInsights } from "@/lib/insights";

export default function BusinessOverviewPage() {
  return (
    <Suspense>
      <BusinessOverview />
    </Suspense>
  );
}

function BusinessOverview() {
  const { state, data } = useBusiness();
  const insight = businessInsights(state, data, 30);
  const maxDay = Math.max(1, ...insight.daily.map((d) => d.redemptions));
  const latestReviews = [...(data.reviews ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const needsReply = (data.reviews ?? []).filter((r) => !r.reply).length;
  const welcome = useSearchParams().get("welcome");
  const today = todayISO();
  const weekAgo = addDays(new Date(), -7).toISOString();
  const live = data.offers.filter((o) => offerAvailability(data, o).ok);
  const todayCount = data.redemptions.filter((r) => r.redeemedAt.slice(0, 10) === today).length;
  const weekCount = data.redemptions.filter((r) => r.redeemedAt >= weekAgo).length;
  const guests = new Set(data.redemptions.map((r) => r.code)).size;
  const recent = [...data.redemptions].sort((a, b) => b.redeemedAt.localeCompare(a.redeemedAt)).slice(0, 5);
  const steps = businessOnboarding(data);
  const showSetup = welcome || data.profile.status === "in-review" || steps.some((s) => !s.done);

  return (
    <div className="space-y-6">
      <PageHeader title={welcome ? `Welcome, ${data.profile.name}` : `Hello, ${data.profile.name}`} description={formatDate(today, { weekday: "long", day: "numeric", month: "long" })} />

      <Link href="/vendor/business/verify" className="group flex items-center justify-between gap-4 rounded-2xl bg-forest p-6 text-paper md:p-8">
        <span>
          <span className="block font-display text-3xl">Verify a passport</span>
          <span className="mt-1 block text-paper/80">A guest showed you their code? Check it and redeem an offer in seconds.</span>
        </span>
        <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-paper text-forest transition-transform group-hover:translate-x-1">
          <Icon name="scan" className="h-7 w-7" />
        </span>
      </Link>

      {showSetup && (
        <Onboarding
          title={data.profile.status === "in-review" ? "Get ready to welcome passport holders" : "Finish setting up"}
          intro={data.profile.status === "in-review" ? "Your business appears to travellers once our team reviews it. These steps make sure guests know what you offer." : "A few things are still missing."}
          steps={steps}
        />
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Redeemed today" value={todayCount} sub={`${weekCount} in the last 7 days`} />
        <Kpi label="Passport guests (30 days)" value={insight.guests} sub={`${guests} served in total · ${insight.returningPct}% returning`} />
        <Kpi label="Spend by passport guests" value={formatPrice(insight.revenue)} sub={insight.avgBill ? `Last 30 days · avg bill ${formatPrice(insight.avgBill)}` : "Add bill amounts when you redeem"} />
        <Kpi label="Rating" value={insight.reviewCount ? `${insight.rating} ★` : "–"} sub={`${insight.reviewCount} reviews · ${live.length} of ${data.offers.length} offers live`} />
      </div>

      <Panel title="Last 30 days" action={<Link href="/vendor/business/insights" className="text-sm font-semibold text-forest">Open insights</Link>}>
        <div className="grid gap-6 p-5 md:grid-cols-[2fr_1fr]">
          <div>
            <div className="flex h-24 items-end gap-[3px]" role="img" aria-label="Passport redemptions per day, last 30 days">
              {insight.daily.map((d) => (
                <div key={d.date} title={`${formatDate(d.date, { day: "numeric", month: "short" })}: ${d.redemptions}`} className="flex-1 rounded-t bg-forest/75" style={{ height: `${(d.redemptions / maxDay) * 100}%`, minHeight: d.redemptions ? 3 : 0 }} />
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-muted">Passport redemptions per day</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-1">
            <div><dt className="text-ink-muted">Page views</dt><dd className="font-semibold">{insight.views} <span className="font-normal text-ink-muted">({insight.conversion}% visited)</span></dd></div>
            <div><dt className="text-ink-muted">Busiest day</dt><dd className="font-semibold">{[...insight.byWeekday].sort((a, b) => b.count - a.count)[0]?.label ?? "–"}</dd></div>
            <div><dt className="text-ink-muted">Top hotel sending guests</dt><dd className="font-semibold">{insight.byHotel[0]?.name ?? "–"}</dd></div>
            <div><dt className="text-ink-muted">Promotions reached</dt><dd className="font-semibold">{insight.promoReach} travellers</dd></div>
          </dl>
        </div>
      </Panel>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/vendor/business/promotions", icon: "sparkle" as const, title: "Send a promotion", body: "Reach passport holders in town" },
          { href: "/vendor/business/reviews", icon: "star" as const, title: needsReply ? `${needsReply} reviews to answer` : "Reviews", body: "Reply publicly to guests" },
          { href: "/vendor/business/menu", icon: "utensils" as const, title: "Menu & photos", body: "What travellers see before they visit" },
          { href: "/vendor/business/refer", icon: "gift" as const, title: "Refer a business", body: "Earn a featured boost" },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="flex items-start gap-3 rounded-2xl border border-ink/10 bg-white p-4 hover:border-forest/40">
            <Icon name={q.icon} className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
            <span><span className="block font-semibold">{q.title}</span><span className="block text-sm text-ink-muted">{q.body}</span></span>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Your offers" action={<Link href="/vendor/business/offers" className="text-sm font-semibold text-forest">Manage</Link>}>
          {data.offers.length === 0 ? (
            <div className="p-5 text-sm text-ink-muted">
              No offers yet. <Link href="/vendor/business/offers/new" className="font-semibold text-forest">Create your first offer</Link>
            </div>
          ) : (
            <ul className="divide-y divide-ink/10">
              {data.offers.map((o) => {
                const a = offerAvailability(data, o);
                return (
                  <li key={o.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <Link href={`/vendor/business/offers/${o.id}`} className="font-medium hover:underline">{o.title}</Link>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${a.ok ? "bg-forest/10 text-forest" : "bg-ink/10 text-ink-muted"}`}>{a.ok ? "Live" : a.reason}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        {latestReviews.length > 0 && (
          <Panel title="Latest reviews" action={<Link href="/vendor/business/reviews" className="text-sm font-semibold text-forest">See all</Link>} className="lg:col-span-2">
            <ul className="divide-y divide-ink/10">
              {latestReviews.map((r) => (
                <li key={r.id} className="px-5 py-3 text-sm">
                  <p><span className="font-medium">{r.name}</span> <span className="text-clay">{"★".repeat(r.rating)}</span> <span className="text-ink-muted">· {formatDate(r.createdAt.slice(0, 10), { day: "numeric", month: "short" })}</span></p>
                  <p className="text-ink-soft">{r.text}</p>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <Panel title="Recent redemptions" action={<Link href="/vendor/business/redemptions" className="text-sm font-semibold text-forest">See all</Link>}>
          {recent.length === 0 ? (
            <p className="p-5 text-sm text-ink-muted">No redemptions yet.</p>
          ) : (
            <ul className="divide-y divide-ink/10">
              {recent.map((r) => (
                <li key={r.id} className="px-5 py-3 text-sm">
                  <p className="font-medium">{r.guestName} <span className="font-mono text-xs text-ink-muted">{r.code}</span></p>
                  <p className="text-ink-muted">{r.offerTitle} · {formatDate(r.redeemedAt.slice(0, 10), { day: "numeric", month: "short" })}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
