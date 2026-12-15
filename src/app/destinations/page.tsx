import type { Metadata } from "next";
import { vibes } from "@/data/destinations";
import { getDestinations } from "@/lib/queries";
import type { Vibe } from "@/lib/types";
import { DestinationCard } from "@/components/destinations/DestinationCard";
import { ChipLink } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Destinations" };

export default async function DestinationsPage({ searchParams }: { searchParams: Promise<{ vibe?: string }> }) {
  const { vibe: raw } = await searchParams;
  const vibe = vibes.includes(raw as Vibe) ? (raw as Vibe) : undefined;
  const list = getDestinations(vibe);

  return (
    <div className="container pt-12 md:pt-16">
      <header className="max-w-3xl">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">Destinations</p>
        <h1 className="font-display text-4xl leading-tight md:text-6xl">Find a place, then find its people</h1>
        <p className="mt-4 text-lg text-ink-muted">
          Every destination has hand-picked stays and a growing circle of local partners who welcome our passport holders.
        </p>
      </header>

      <div className="below-header sticky z-30 -mx-4 mt-8 border-b border-ink/10 bg-paper/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          <ChipLink href="/destinations" active={!vibe}>
            All
          </ChipLink>
          {vibes.map((v) => (
            <ChipLink key={v} href={`/destinations?vibe=${v}`} active={vibe === v}>
              {v}
            </ChipLink>
          ))}
        </div>
      </div>

      <p className="mt-6 text-sm text-ink-muted" aria-live="polite">
        {list.length} {list.length === 1 ? "destination" : "destinations"}
        {vibe ? ` for ${vibe.toLowerCase()}` : ""} · live now in Rishikesh, more towns coming soon
      </p>

      {list.length ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((d) => (
            <DestinationCard key={d.slug} destination={d} />
          ))}
        </div>
      ) : (
        <div className="mt-4">
          <EmptyState title="Nothing here yet">We’re adding more destinations soon.</EmptyState>
        </div>
      )}
    </div>
  );
}
