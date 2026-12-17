"use client";

import { useEffect, useState } from "react";
import { Kpi, Panel } from "@/components/vendor/VendorShell";
import { getSupabaseBrowser } from "@/lib/supabase/client";

type Stats = {
  travellers: number;
  hotels: { live: number; pending: number };
  shops: { live: number; pending: number };
  bookings: number;
  bookingValue: number;
  members: number;
  redemptions: number;
  bills: number;
  perShop: { name: string; count: number; bills: number; withBill: number }[];
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** Real numbers from the database, for signed-in admins. Sample listings are left out. */
export function LiveStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (!sb) return;
    void (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [travellers, props, shops, bookings, members, reds] = await Promise.all([
        sb.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
        sb.from("properties").select("status").eq("is_sample", false),
        sb.from("businesses").select("id, name, status").eq("is_sample", false),
        sb.from("bookings").select("total, status, properties!inner(is_sample)").eq("properties.is_sample", false),
        sb.from("memberships").select("id", { count: "exact", head: true }).gte("until", today),
        sb.from("redemptions").select("business_id, bill_amount, businesses!inner(is_sample)").eq("businesses.is_sample", false),
      ]);
      const failed = [travellers, props, shops, bookings, members, reds].find((r) => r.error);
      if (failed) return setError("Couldn’t load the live numbers. Is this account an admin in the database?");
      const live = (rows: { status: string }[] | null) => ({ live: (rows ?? []).filter((r) => r.status === "live").length, pending: (rows ?? []).filter((r) => r.status !== "live").length });
      const shopRows = (shops.data ?? []) as { id: string; name: string; status: string }[];
      const redRows = (reds.data ?? []) as unknown as { business_id: string; bill_amount: number | null }[];
      const keptBookings = ((bookings.data ?? []) as unknown as { total: number; status: string }[]).filter((b) => b.status !== "cancelled");
      const perShop = shopRows
        .map((s) => {
          const mine = redRows.filter((r) => r.business_id === s.id);
          return { name: s.name, count: mine.length, bills: mine.reduce((n, r) => n + (r.bill_amount ?? 0), 0), withBill: mine.filter((r) => r.bill_amount).length };
        })
        .filter((s) => s.count > 0)
        .sort((a, b) => b.bills - a.bills || b.count - a.count);
      setStats({
        travellers: travellers.count ?? 0,
        hotels: live(props.data),
        shops: live(shopRows),
        bookings: keptBookings.length,
        bookingValue: keptBookings.reduce((n, b) => n + (b.total ?? 0), 0),
        members: members.count ?? 0,
        redemptions: redRows.length,
        bills: redRows.reduce((n, r) => n + (r.bill_amount ?? 0), 0),
        perShop,
      });
    })();
  }, []);

  if (error) return <p className="rounded-2xl border border-clay/40 bg-clay-soft p-4 text-sm" role="alert">{error}</p>;
  if (!stats) return <p className="text-sm text-ink-muted">Loading live numbers…</p>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Travellers" value={stats.travellers} sub="signed up" />
        <Kpi label="Hotels" value={stats.hotels.live} sub={`live · ${stats.hotels.pending} waiting`} />
        <Kpi label="Shops & activities" value={stats.shops.live} sub={`live · ${stats.shops.pending} waiting`} />
        <Kpi label="Bookings" value={stats.bookings} sub={`${inr(stats.bookingValue)} in stays`} />
        <Kpi label="Passports unlocked" value={stats.members} sub="₹99 members right now" />
        <Kpi label="Redemptions" value={stats.redemptions} sub="at partner shops" />
        <Kpi label="Business brought" value={inr(stats.bills)} sub="bills from LocalMiles guests" />
      </div>
      <Panel title="Business brought to each shop">
        {stats.perShop.length === 0 ? (
          <p className="p-5 text-sm text-ink-muted">No redemptions at real shops yet. Bills show here as shops redeem passports.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-ink-muted">
              <tr className="border-b border-ink/10"><th className="px-5 py-3">Shop</th><th className="px-3 py-3 text-right">Redemptions</th><th className="px-5 py-3 text-right">Bills</th></tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {stats.perShop.map((s) => (
                <tr key={s.name}>
                  <td className="px-5 py-3 font-medium">{s.name}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{s.count}</td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {inr(s.bills)}
                    {s.withBill < s.count && <span className="block text-xs text-ink-muted">{s.withBill} of {s.count} with a bill</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}
