"use client";

import { useState } from "react";
import { useBusiness } from "@/components/vendor/business/useBusiness";
import { PageHeader } from "@/components/vendor/VendorShell";
import { ChipButton } from "@/components/ui/ChipButton";
import { Icon } from "@/components/ui/Icon";
import { addDays } from "@/lib/format";

const ranges = [
  { label: "All time", days: null },
  { label: "Today", days: 0 },
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
] as const;

export default function Redemptions() {
  const { data } = useBusiness();
  const [range, setRange] = useState<(typeof ranges)[number]["label"]>("All time");
  const [offerId, setOfferId] = useState("all");
  const [q, setQ] = useState("");

  const days = ranges.find((r) => r.label === range)!.days;
  const since = days === null ? "" : days === 0 ? new Date().toISOString().slice(0, 10) : addDays(new Date(), -days).toISOString();
  const term = q.trim().toLowerCase().replace(/\s/g, "");
  const offerTitles = [...new Map(data.redemptions.map((r) => [r.offerId, r.offerTitle])).entries()];
  const list = [...data.redemptions]
    .filter((r) => r.redeemedAt >= since)
    .filter((r) => offerId === "all" || r.offerId === offerId)
    .filter((r) => !term || r.code.toLowerCase().includes(term) || r.guestName.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => b.redeemedAt.localeCompare(a.redeemedAt));
  const business = list.reduce((sum, r) => sum + (r.billAmount ?? 0), 0);
  const withBill = list.filter((r) => r.billAmount).length;
  const fmt = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <div className="space-y-6">
      <PageHeader title="Redemption history" description="Every offer redeemed with a Digital Passport at your business." />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          {ranges.map((r) => (
            <ChipButton key={r.label} active={range === r.label} onClick={() => setRange(r.label)}>{r.label}</ChipButton>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select className="field sm:w-60" value={offerId} onChange={(e) => setOfferId(e.target.value)} aria-label="Filter by offer">
            <option value="all">All offers</option>
            {offerTitles.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
          <label className="relative sm:w-60">
            <span className="sr-only">Search</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Guest or code" className="field pl-9" />
          </label>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-ink/10 bg-white">
        {list.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink-muted">No redemptions match.</p>
        ) : (
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-ink-muted">
              <tr className="border-b border-ink/10"><th className="px-5 py-3">When</th><th className="px-3 py-3">Guest</th><th className="px-3 py-3">Passport</th><th className="px-3 py-3">Offer</th><th className="px-3 py-3">Staying at</th><th className="px-3 py-3 text-right">Bill</th><th className="px-5 py-3">Redeemed on</th></tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap px-5 py-3 text-ink-soft">{fmt(r.redeemedAt)}</td>
                  <td className="px-3 py-3 font-medium">{r.guestName}</td>
                  <td className="px-3 py-3 font-mono">{r.code}</td>
                  <td className="px-3 py-3">{r.offerTitle}</td>
                  <td className="px-3 py-3 text-ink-soft">{r.hotelName}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">{r.billAmount ? `₹${r.billAmount.toLocaleString("en-IN")}` : <span className="text-ink-muted">–</span>}</td>
                  <td className="px-5 py-3 text-ink-soft">{r.via === "whatsapp" ? "WhatsApp" : "Website"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="text-sm text-ink-muted">
        {list.length} {list.length === 1 ? "redemption" : "redemptions"}
        {business > 0 && (
          <>
            {" · "}
            <span className="font-semibold text-ink">₹{business.toLocaleString("en-IN")}</span> in bills from LocalMiles guests
            {withBill < list.length && ` (${withBill} of ${list.length} with a bill amount)`}
          </>
        )}
      </p>
    </div>
  );
}
