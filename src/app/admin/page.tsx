"use client";

import Link from "next/link";
import { useAdmin, useBusinessVendors } from "@/components/admin/useAdmin";
import { Kpi, PageHeader, Panel } from "@/components/vendor/VendorShell";
import { GeoMap, MapLegend } from "@/components/geo/GeoMap";
import { activeCampaigns } from "@/lib/geo";
import { getDestination } from "@/lib/queries";
import { LiveStats } from "@/components/admin/LiveStats";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { isRealAccountId } from "@/lib/supabase/auth";

export default function AdminOverview() {
  const { state, account } = useAdmin();
  const real = !!getSupabaseBrowser() && isRealAccountId(account.id);
  const vendors = useBusinessVendors();
  const zones = state.platform.zones;
  const pending = vendors.filter((v) => v.data.geo?.status === "pending");
  const blocked = Object.values(state.platform.offerEligibility).filter((v) => v === false).length;
  const live = activeCampaigns(state, zones.map((z) => z.id));
  const rishikesh = zones.filter((z) => z.destinationSlug === "rishikesh");

  return (
    <div className="space-y-6">
      <PageHeader title="Admin console" description="You control geofence zones, permitted radius, vendor locations, offer eligibility and alert rules. Vendors and travellers can’t change these." />
      {real && (
        <section className="space-y-3">
          <h2 className="font-display text-xl">LocalMiles today</h2>
          <LiveStats />
        </section>
      )}
      {real && <h2 className="font-display text-xl">Geofencing (preview data)</h2>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Active zones" value={zones.filter((z) => z.active).length} sub={`of ${zones.length}`} />
        <Kpi label="Locations to review" value={pending.length} />
        <Kpi label="Offers made ineligible" value={blocked} />
        <Kpi label="Live campaigns" value={live.length} />
      </div>

      {pending.length > 0 && (
        <Panel title="Waiting for your approval" action={<Link href="/admin/approvals" className="text-sm font-semibold text-forest">Review</Link>}>
          <ul className="divide-y divide-ink/10">
            {pending.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  <span className="font-medium">{v.data.profile.name}</span>
                  <span className="text-ink-muted"> · {v.data.profile.area}, {getDestination(v.data.profile.destinationSlug)?.name}</span>
                </span>
                <span className="rounded-full bg-[#F6E7C8] px-2.5 py-0.5 text-xs font-semibold text-[#8A5A00]">Pending</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Rishikesh zones and approved partners">
        <div className="space-y-3 p-5">
          <GeoMap
            label="Rishikesh zones"
            zones={rishikesh.map((z) => ({ ...z, tone: z.active ? "default" : "muted" }))}
            pins={vendors
              .filter((v) => v.data.profile.destinationSlug === "rishikesh" && (v.data.geo?.approved || v.data.geo?.location))
              .map((v) => ({ id: v.id, at: (v.data.geo!.approved ?? v.data.geo!.location)!, label: v.data.profile.name, tone: v.data.geo!.status === "approved" ? "business" : "pending" }))}
          />
          <MapLegend items={[{ tone: "zone", label: "Zone" }, { tone: "business", label: "Approved location" }, { tone: "pending", label: "Pending approval" }]} />
        </div>
      </Panel>
    </div>
  );
}
