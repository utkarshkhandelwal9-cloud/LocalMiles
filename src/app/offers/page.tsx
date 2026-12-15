import { loadDbCatalogue } from "@/lib/catalogue";
import { registerCatalogue } from "@/lib/queries";
import type { Metadata } from "next";
import { destinations } from "@/data/destinations";
import { isLive } from "@/lib/launch";
import { partnerCategories } from "@/data/partners";
import { getDestination, getLivePartners } from "@/lib/queries";
import type { PartnerCategory } from "@/lib/types";
import { plural } from "@/lib/format";
import { OfferCard, categoryIcon } from "@/components/offers/OfferCard";
import { ChipLink } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Local perks" };

type Search = { destination?: string; category?: string };

function href(sp: Search) {
  const p = new URLSearchParams();
  if (sp.destination) p.set("destination", sp.destination);
  if (sp.category) p.set("category", sp.category);
  const qs = p.toString();
  return `/offers${qs ? `?${qs}` : ""}`;
}

export default async function OffersPage({ searchParams }: { searchParams: Promise<Search> }) {
  registerCatalogue(await loadDbCatalogue());
  const sp = await searchParams;
  const destination = sp.destination ? getDestination(sp.destination) : undefined;
  const category = partnerCategories.includes(sp.category as PartnerCategory) ? (sp.category as PartnerCategory) : undefined;
  const list = getLivePartners({ destination: destination?.slug, category });
  const current = { destination: destination?.slug, category };

  return (
    <div className="container pt-12 md:pt-16">
      <header className="grid gap-6 md:grid-cols-[1.5fr_1fr] md:items-end">
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">Local perks</p>
          <h1 className="font-display text-4xl leading-tight md:text-6xl">Benefits from the people who make a place</h1>
          <p className="mt-4 text-lg text-ink-muted">
            Cafés, restaurants, souvenir shops and activity providers who welcome our guests. Every perk is unlocked with the Digital Passport from your hotel booking.
          </p>
        </div>
        <div className="card flex gap-3 p-5 text-sm">
          <Icon name="passport" className="mt-0.5 h-5 w-5 shrink-0 text-clay" />
          <p className="text-ink-soft">
            <span className="font-semibold text-ink">How to unlock:</span> book any hotel in the destination. Your passport code arrives with your confirmation.
          </p>
        </div>
      </header>

      <div className="below-header sticky z-30 -mx-4 mt-10 space-y-3 border-b border-ink/10 bg-paper/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex gap-2 overflow-x-auto scrollbar-none" aria-label="Filter by category">
          <ChipLink href={href({ ...current, category: undefined })} active={!category}>
            All perks
          </ChipLink>
          {partnerCategories.map((c) => (
            <ChipLink key={c} href={href({ ...current, category: c })} active={category === c}>
              <Icon name={categoryIcon[c]} className="h-4 w-4" />
              {c}
            </ChipLink>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto scrollbar-none" aria-label="Filter by destination">
          <ChipLink href={href({ ...current, destination: undefined })} active={!destination}>
            Everywhere
          </ChipLink>
          {destinations.filter((d) => isLive(d.slug)).map((d) => (
            <ChipLink key={d.slug} href={href({ ...current, destination: d.slug })} active={destination?.slug === d.slug}>
              {d.name}
            </ChipLink>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted" aria-live="polite">
          {plural(list.length, "perk")}
          {destination ? ` in ${destination.name}` : ""}
        </p>
        {destination && (
          <ButtonLink href={`/hotels?destination=${destination.slug}`} size="sm" variant="outline">
            Stays in {destination.name}
          </ButtonLink>
        )}
      </div>

      {list.length ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <OfferCard key={p.slug} partner={p} showDestination={!destination} />
          ))}
        </div>
      ) : (
        <div className="mt-4">
          <EmptyState icon="gift" title="No perks match yet">
            We’re still signing up {category?.toLowerCase() ?? "partners"} in {destination?.name ?? "this area"}. Try another category.
          </EmptyState>
        </div>
      )}
    </div>
  );
}
