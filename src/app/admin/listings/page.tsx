"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdmin } from "@/components/admin/useAdmin";
import { PageHeader, Panel } from "@/components/vendor/VendorShell";
import { ChipButton } from "@/components/ui/ChipButton";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { isRealAccountId } from "@/lib/supabase/auth";
import { getDestination } from "@/lib/queries";
import { isLive } from "@/lib/launch";

type Row = {
  kind: "properties" | "businesses";
  id: string;
  name: string;
  type: string;
  destination_slug: string;
  area: string;
  address: string;
  status: "in_review" | "live" | "suspended";
  created_at: string;
  contact_email: string | null;
  contact_phone: string | null;
  maps_url: string | null;
  extra: string;
};

const badge: Record<Row["status"], { text: string; cls: string }> = {
  in_review: { text: "Waiting", cls: "bg-[#F6E7C8] text-[#8A5A00]" },
  live: { text: "Live", cls: "bg-forest/10 text-forest" },
  suspended: { text: "Not approved", cls: "bg-clay-soft text-clay" },
};

/** New hotels and businesses from sign-up. Approving one makes it public (and bookable, for hotels in launched towns). */
export default function ListingApprovals() {
  const { account } = useAdmin();
  const sb = getSupabaseBrowser();
  const real = !!sb && isRealAccountId(account.id);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<"in_review" | "all">("in_review");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    if (!sb || !real) return;
    const common = "id, name, type, destination_slug, area, address, status, created_at, contact_email, contact_phone, maps_url";
    const [p, b] = await Promise.all([
      sb.from("properties").select(`${common}, room_types(units, base_price)`).eq("is_sample", false).order("created_at", { ascending: false }),
      sb.from("businesses").select(`${common}, hours, offers(id)`).eq("is_sample", false).order("created_at", { ascending: false }),
    ]);
    if (p.error || b.error) return setError("Couldn’t load listings. Is this account an admin in the database?");
    setRows([
      ...(p.data ?? []).map((r: any) => ({ ...r, kind: "properties" as const, extra: `${r.room_types.reduce((n: number, x: any) => n + x.units, 0)} rooms · from ₹${Math.min(...r.room_types.map((x: any) => x.base_price), Infinity).toLocaleString("en-IN")}` })), // eslint-disable-line @typescript-eslint/no-explicit-any
      ...(b.data ?? []).map((r: any) => ({ ...r, kind: "businesses" as const, extra: `${r.hours || "Hours not set"} · ${r.offers.length} offer${r.offers.length === 1 ? "" : "s"}` })), // eslint-disable-line @typescript-eslint/no-explicit-any
    ].sort((x, y) => y.created_at.localeCompare(x.created_at)));
  }, [sb, real]);

  useEffect(() => void load(), [load]);

  const decide = async (r: Row, status: Row["status"]) => {
    setBusy(r.id);
    setError("");
    const { error: e } = await sb!.from(r.kind).update({ status }).eq("id", r.id);
    setBusy("");
    if (e) return setError(`Couldn’t update ${r.name}: ${e.message}`);
    void load();
  };

  if (!real) {
    return (
      <div className="space-y-6">
        <PageHeader title="New listings" description="Approve hotels and businesses that signed up on LocalMiles." />
        <p className="rounded-2xl border border-dashed border-ink/20 bg-white p-8 text-center text-sm text-ink-muted">
          This screen works with real sign-ups, so it needs a real admin account. Sign up with your own email, then make that account an admin in the database.
        </p>
      </div>
    );
  }

  const list = (rows ?? []).filter((r) => filter === "all" || r.status === "in_review");
  const waiting = (rows ?? []).filter((r) => r.status === "in_review").length;

  return (
    <div className="space-y-6">
      <PageHeader title="New listings" description="Hotels and businesses that signed up. Approving makes them public; hotels in Rishikesh can then be booked. Their owners see the change the next time they open their dashboard." />
      <div className="flex gap-2">
        <ChipButton active={filter === "in_review"} onClick={() => setFilter("in_review")}>Waiting <span className="opacity-60">{waiting}</span></ChipButton>
        <ChipButton active={filter === "all"} onClick={() => setFilter("all")}>All</ChipButton>
      </div>
      {error && <p className="rounded-2xl border border-clay/40 bg-clay-soft p-4 text-sm" role="alert">{error}</p>}
      {rows === null && !error && <p className="text-sm text-ink-muted">Loading…</p>}
      {rows && list.length === 0 && <p className="rounded-2xl border border-dashed border-ink/20 bg-white p-8 text-center text-sm text-ink-muted">Nothing waiting for review.</p>}
      {list.map((r) => (
        <Panel key={r.id} title={r.name} action={<span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge[r.status].cls}`}>{badge[r.status].text}</span>}>
          <div className="grid gap-4 p-5 text-sm sm:grid-cols-[1fr_auto] sm:items-end">
            <dl className="grid gap-2 sm:grid-cols-2">
              <div><dt className="text-xs uppercase tracking-wider text-ink-muted">{r.kind === "properties" ? "Hotel" : "Business"}</dt><dd>{r.type} · {r.extra}</dd></div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-ink-muted">Where</dt>
                <dd>
                  {[r.address, r.area, getDestination(r.destination_slug)?.name ?? r.destination_slug].filter(Boolean).join(", ")}
                  {!isLive(r.destination_slug) && <span className="ml-1 text-ink-muted">(town not open yet)</span>}
                  {r.maps_url && <> · <a href={r.maps_url} target="_blank" rel="noreferrer noopener" className="font-semibold text-forest">Map</a></>}
                </dd>
              </div>
              <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Contact</dt><dd>{[r.contact_email, r.contact_phone].filter(Boolean).join(" · ") || "—"}</dd></div>
              <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Signed up</dt><dd>{new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</dd></div>
            </dl>
            <div className="flex gap-2">
              {r.status !== "live" && <button type="button" disabled={busy === r.id} onClick={() => void decide(r, "live")} className="rounded-full bg-forest px-4 py-2 font-semibold text-paper disabled:opacity-50">Approve</button>}
              {r.status === "in_review" && <button type="button" disabled={busy === r.id} onClick={() => void decide(r, "suspended")} className="rounded-full border border-clay/40 px-4 py-2 font-semibold text-clay hover:bg-clay-soft disabled:opacity-50">Reject</button>}
              {r.status === "live" && <button type="button" disabled={busy === r.id} onClick={() => window.confirm(`Take ${r.name} off the site?`) && void decide(r, "suspended")} className="rounded-full border border-ink/20 px-4 py-2 font-semibold hover:bg-ink/5 disabled:opacity-50">Take offline</button>}
            </div>
          </div>
        </Panel>
      ))}
    </div>
  );
}
