"use client";

import { useSession } from "@/lib/auth";
import { referralCode, vendorReferrals, VENDOR_REWARD_DAYS } from "@/lib/referrals";
import { site } from "@/lib/site";
import { Kpi, PageHeader, Panel } from "./VendorShell";
import { ReferShare } from "@/components/account/ReferShare";
import { formatDate } from "@/lib/format";

/** Refer & earn for vendors of either track: invite another business; earn featured placement when it goes live. */
export function VendorRefer({ businessName }: { businessName: string }) {
  const { account, state } = useSession();
  if (!account || !state) return null;
  const code = referralCode(account);
  const { list, featuredDays } = vendorReferrals(state, account.id);

  return (
    <div className="space-y-6">
      <PageHeader title="Refer a business" description={`Know a hotel, café or activity operator that should be on ${site.name}? Invite them.`} />
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Invited" value={list.length} />
        <Kpi label="Now live" value={list.filter((r) => r.live).length} />
        <Kpi label="Featured boost earned" value={`${featuredDays} days`} sub={`${VENDOR_REWARD_DAYS} days per business that goes live`} />
      </div>
      <Panel title="Your invite">
        <div className="space-y-4 p-5">
          <ReferShare code={code} path={`/signup/vendor?ref=${code}`} message={`${businessName} is on ${site.name}: zero-commission bookings and passport guests who come looking for local places. Join here:`} />
          <ul className="grid gap-3 text-sm sm:grid-cols-3">
            <li className="rounded-xl bg-paper p-4"><p className="font-semibold">1. They sign up</p><p className="text-ink-muted">Using your link or code. Listing is free with zero commission.</p></li>
            <li className="rounded-xl bg-paper p-4"><p className="font-semibold">2. They go live</p><p className="text-ink-muted">After our team reviews their listing.</p></li>
            <li className="rounded-xl bg-paper p-4"><p className="font-semibold">3. You get featured</p><p className="text-ink-muted">{VENDOR_REWARD_DAYS} days at the top of your town’s listings with a Featured badge.</p></li>
          </ul>
        </div>
      </Panel>
      <Panel title="Businesses you invited">
        {list.length === 0 ? (
          <p className="p-5 text-sm text-ink-muted">No one yet. Neighbours you already work with are the best place to start.</p>
        ) : (
          <ul className="divide-y divide-ink/10">
            {list.map((r) => (
              <li key={r.name + r.joinedAt} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span><span className="font-medium">{r.name}</span> <span className="text-ink-muted">· {r.track} · joined {formatDate(r.joinedAt.slice(0, 10))}</span></span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.live ? "bg-forest/10 text-forest" : "bg-clay-soft text-clay"}`}>{r.live ? `Live · +${VENDOR_REWARD_DAYS} days` : "In review"}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
