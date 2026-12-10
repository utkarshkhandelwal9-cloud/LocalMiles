"use client";

import Link from "next/link";
import { useState } from "react";
import { useBusiness } from "@/components/vendor/business/useBusiness";
import { Kpi, PageHeader, Panel } from "@/components/vendor/VendorShell";
import { businessInsights } from "@/lib/insights";
import { formatDate, formatPrice } from "@/lib/format";

export default function Insights() {
  const { state, data } = useBusiness();
  const [days, setDays] = useState<7 | 30>(30);
  const i = businessInsights(state, data, days);
  const maxDay = Math.max(1, ...i.daily.map((d) => d.redemptions));
  const maxWeek = Math.max(1, ...i.byWeekday.map((d) => d.count));
  const maxBand = Math.max(1, ...i.hourBands.map((d) => d.count));
  const maxOffer = Math.max(1, ...i.byOffer.map((d) => d.count));
  const maxHotel = Math.max(1, ...i.byHotel.map((d) => d.count));
  const busiest = [...i.byWeekday].sort((a, b) => b.count - a.count)[0];
  const peak = [...i.hourBands].sort((a, b) => b.count - a.count)[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Insights"
        description="How passport holders find you, when they come and what they spend."
        actions={
          <div className="inline-flex rounded-full border border-ink/15 bg-white p-1" role="group" aria-label="Period">
            {([7, 30] as const).map((d) => (
              <button key={d} type="button" onClick={() => setDays(d)} aria-pressed={days === d} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${days === d ? "bg-forest text-paper" : "text-ink-muted"}`}>
                Last {d} days
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Passport visits" value={i.visits} sub={i.redemptionsChange === null ? `${i.redemptions} offers redeemed` : `${i.redemptions} redemptions · ${i.redemptionsChange >= 0 ? "+" : ""}${i.redemptionsChange}% vs previous`} />
        <Kpi label="Guests served" value={i.guests} sub={`${i.returningPct}% came back more than once`} />
        <Kpi label="Spend by passport guests" value={formatPrice(i.revenue)} sub={i.avgBill ? `Avg bill ${formatPrice(i.avgBill)} · from ${i.billCoverage}% of visits` : "Enter bill amounts when you redeem"} />
        <Kpi label="Page views" value={i.views} sub={`${i.conversion}% of views became visits`} />
      </div>

      <Panel title="Visits per day">
        <div className="p-5">
          <div className="flex h-40 items-end gap-[3px]" role="img" aria-label={`Passport redemptions per day over the last ${days} days`}>
            {i.daily.map((d) => (
              <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
                <div className="rounded-t bg-forest/80 group-hover:bg-forest" style={{ height: `${(d.redemptions / maxDay) * 100}%`, minHeight: d.redemptions ? 4 : 0 }} />
                <span className="pointer-events-none absolute -top-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-2 py-1 text-xs text-paper group-hover:block">
                  {formatDate(d.date, { day: "numeric", month: "short" })}: {d.redemptions} redeemed · {d.views} views
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-ink-muted">
            <span>{formatDate(i.daily[0].date, { day: "numeric", month: "short" })}</span>
            <span>Today</span>
          </div>
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Offer performance" action={<Link href="/vendor/business/offers" className="text-sm font-semibold text-forest">Manage offers</Link>}>
          <ul className="space-y-3 p-5">
            {i.byOffer.map((o) => (
              <Bar key={o.id} label={o.title} value={o.count} max={maxOffer} />
            ))}
            {i.byOffer.length === 0 && <p className="text-sm text-ink-muted">No offers yet.</p>}
          </ul>
        </Panel>
        <Panel title="Hotels sending you guests">
          <ul className="space-y-3 p-5">
            {i.byHotel.map((h) => (
              <Bar key={h.name} label={h.name} value={h.count} max={maxHotel} tone="clay" />
            ))}
            {i.byHotel.length === 0 && <p className="text-sm text-ink-muted">No visits in this period.</p>}
          </ul>
        </Panel>
        <Panel title="Busiest days">
          <div className="p-5">
            <div className="flex h-32 items-end gap-2">
              {i.byWeekday.map((d) => (
                <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-xs tabular-nums text-ink-muted">{d.count}</span>
                  <div className={`w-full rounded-t ${d === busiest && d.count ? "bg-clay" : "bg-forest/70"}`} style={{ height: `${(d.count / maxWeek) * 100}%`, minHeight: d.count ? 4 : 0 }} />
                  <span className="text-xs font-medium">{d.label}</span>
                </div>
              ))}
            </div>
            {busiest.count > 0 && <p className="mt-3 text-sm text-ink-soft">{busiest.label} is your busiest day. Consider a weekday-only offer to fill quieter days.</p>}
          </div>
        </Panel>
        <Panel title="Time of day">
          <ul className="space-y-3 p-5">
            {i.hourBands.map((b) => (
              <Bar key={b.label} label={`${b.label} (${b.sub})`} value={b.count} max={maxBand} />
            ))}
            {peak.count > 0 && <p className="pt-1 text-sm text-ink-soft">Most passport guests come in the {peak.label.toLowerCase()}.</p>}
          </ul>
        </Panel>
      </div>

      <Panel title="Your passport guests">
        <dl className="grid grid-cols-2 gap-5 p-5 sm:grid-cols-4">
          <Stat label="Average group" value={i.avgParty ? `${i.avgParty} people` : "–"} />
          <Stat label="Average stay in town" value={i.avgNights ? `${i.avgNights} nights` : "–"} />
          <Stat label="Returning guests" value={`${i.returning} of ${i.guests}`} />
          <Stat label="Rating" value={i.reviewCount ? `${i.rating} ★ (${i.reviewCount})` : "No reviews yet"} />
        </dl>
        <p className="border-t border-ink/10 px-5 py-3 text-xs text-ink-muted">
          Figures are combined across guests. We don’t share travellers’ contact details; reach them through <Link href="/vendor/business/promotions" className="font-semibold text-forest">Promotions</Link>, which only go to travellers who opted in.
        </p>
      </Panel>
    </div>
  );
}

function Bar({ label, value, max, tone = "forest" }: { label: string; value: number; max: number; tone?: "forest" | "clay" }) {
  return (
    <li className="text-sm">
      <div className="flex justify-between gap-3">
        <span className="truncate">{label}</span>
        <span className="shrink-0 font-semibold tabular-nums">{value}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-ink/5">
        <div className={`h-2 rounded-full ${tone === "clay" ? "bg-clay" : "bg-forest"}`} style={{ width: `${(value / max) * 100}%` }} />
      </div>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">{label}</dt>
      <dd className="mt-1 text-lg font-semibold">{value}</dd>
    </div>
  );
}
