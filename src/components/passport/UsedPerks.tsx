"use client";

import { useAppState } from "@/lib/store";
import { Icon } from "@/components/ui/Icon";

/** Perks already redeemed with this passport, on the website or over WhatsApp. */
export function UsedPerks({ code }: { code: string }) {
  const state = useAppState();
  const used = state
    ? Object.values(state.businesses)
        .flatMap((b) => b.redemptions.filter((r) => r.code === code).map((r) => ({ ...r, place: b.profile.name })))
        .sort((a, b) => b.redeemedAt.localeCompare(a.redeemedAt))
    : [];
  if (!used.length) return null;
  return (
    <section aria-labelledby="used-title">
      <h2 id="used-title" className="font-display text-3xl">Perks you’ve used</h2>
      <ul className="mt-4 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white">
        {used.map((r) => (
          <li key={r.id} className="flex items-start gap-3 px-5 py-4">
            <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
            <div>
              <p className="font-medium">{r.offerTitle}</p>
              <p className="text-sm text-ink-muted">
                {r.place} · {new Date(r.redeemedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
