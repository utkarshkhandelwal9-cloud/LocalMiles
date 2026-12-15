import { loadDbCatalogue } from "@/lib/catalogue";
import { registerCatalogue } from "@/lib/queries";
import type { Metadata } from "next";
import Link from "next/link";
import { isLive } from "@/lib/launch";
import { destinations } from "@/data/destinations";
import { getDestination, searchHotels, type HotelSort } from "@/lib/queries";
import { formatDate, nightsBetween, parseDate, plural } from "@/lib/format";
import { SearchBar } from "@/components/search/SearchBar";
import { HotelCard } from "@/components/hotels/HotelCard";
import { HotelFilters } from "@/components/hotels/HotelFilters";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = { title: "Hotels" };

type Search = {
  destination?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
  type?: string;
  maxPrice?: string;
  minRating?: string;
  sort?: string;
};

export default async function HotelsPage({ searchParams }: { searchParams: Promise<Search> }) {
  registerCatalogue(await loadDbCatalogue());
  const sp = await searchParams;
  const destination = sp.destination ? getDestination(sp.destination) : undefined;
  const guests = Number(sp.guests) || undefined;
  const validDates = parseDate(sp.checkIn ?? "") && parseDate(sp.checkOut ?? "") && nightsBetween(sp.checkIn!, sp.checkOut!) > 0;

  const results = searchHotels({
    destination: destination?.slug,
    guests,
    type: sp.type,
    maxPrice: Number(sp.maxPrice) || undefined,
    minRating: Number(sp.minRating) || undefined,
    sort: sp.sort as HotelSort | undefined,
  });

  // Carry the stay details through to the hotel page so the booking panel is pre-filled.
  const stayQuery = new URLSearchParams();
  if (validDates) {
    stayQuery.set("checkIn", sp.checkIn!);
    stayQuery.set("checkOut", sp.checkOut!);
  }
  if (guests) stayQuery.set("guests", String(guests));

  const current = { ...sp, destination: destination?.slug };

  return (
    <div className="container pt-10 md:pt-14">
      <header>
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">Hotels</p>
        <h1 className="font-display text-4xl leading-tight md:text-5xl">{destination ? `Stays in ${destination.name}` : "Find your stay"}</h1>
        <p className="mt-3 text-ink-muted">
          {validDates
            ? `${formatDate(sp.checkIn!, { day: "numeric", month: "short" })} – ${formatDate(sp.checkOut!, { day: "numeric", month: "short" })} · ${plural(nightsBetween(sp.checkIn!, sp.checkOut!), "night")}`
            : "Choose your dates to see your total."}
          {guests ? ` · ${plural(guests, "guest")}` : ""} · Zero commission on every booking
        </p>
      </header>

      <div className="mt-6">
        <SearchBar
          key={`${destination?.slug}-${sp.checkIn}-${sp.checkOut}-${guests}`}
          variant="inline"
          initial={{ destination: destination?.slug, checkIn: validDates ? sp.checkIn : undefined, checkOut: validDates ? sp.checkOut : undefined, guests }}
        />
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        <QuickDest href={buildHref(sp, undefined)} active={!destination} label="Anywhere" />
        {destinations.filter((d) => isLive(d.slug)).map((d) => (
          <QuickDest key={d.slug} href={buildHref(sp, d.slug)} active={destination?.slug === d.slug} label={d.name} />
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside>
          <details className="card group p-5 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
              <span className="inline-flex items-center gap-2">
                <Icon name="filter" className="h-5 w-5" /> Sort & filter
              </span>
              <span className="text-sm text-ink-muted group-open:hidden">Show</span>
              <span className="hidden text-sm text-ink-muted group-open:inline">Hide</span>
            </summary>
            <div className="mt-6">
              <HotelFilters current={current} />
            </div>
          </details>
          <div className="sticky top-24 hidden lg:block">
            <HotelFilters current={current} />
          </div>
        </aside>

        <section aria-label="Results">
          <p className="mb-4 text-sm text-ink-muted" aria-live="polite">
            {plural(results.length, "stay")} found
          </p>
          {results.length ? (
            <div className="grid gap-5">
              {results.map((h) => (
                <HotelCard key={h.slug} hotel={h} layout="row" query={stayQuery.toString()} />
              ))}
            </div>
          ) : (
            <EmptyState icon="search" title="No stays match those filters">
              Try a higher price limit, a different type of stay, or{" "}
              <Link href="/hotels" className="font-semibold text-forest underline underline-offset-4">
                clear everything
              </Link>
              .
            </EmptyState>
          )}
        </section>
      </div>
    </div>
  );
}

function buildHref(sp: Search, destination?: string) {
  const params = new URLSearchParams();
  Object.entries({ ...sp, destination }).forEach(([k, v]) => v && params.set(k, v));
  const qs = params.toString();
  return `/hotels${qs ? `?${qs}` : ""}`;
}

function QuickDest({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      scroll={false}
      className={`inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
        active ? "border-forest bg-forest text-paper" : "border-ink/15 bg-white/50 text-ink-soft hover:border-ink/40"
      }`}
    >
      {label}
    </Link>
  );
}
