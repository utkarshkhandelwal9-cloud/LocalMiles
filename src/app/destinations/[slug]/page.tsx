import { loadDbCatalogue } from "@/lib/catalogue";
import { registerCatalogue } from "@/lib/queries";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { attractionsFor } from "@/data/attractions";
import { destinations } from "@/data/destinations";
import { getDestination, getHotelsByDestination, getPartners } from "@/lib/queries";
import { HotelCard } from "@/components/hotels/HotelCard";
import { OfferCard } from "@/components/offers/OfferCard";
import { SearchBar } from "@/components/search/SearchBar";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Photo } from "@/components/ui/Photo";
import { Tag } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { ButtonLink } from "@/components/ui/Button";
import { isLive } from "@/lib/launch";
import { posts } from "@/data/blog";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return destinations.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  registerCatalogue(await loadDbCatalogue());
  const d = getDestination((await params).slug);
  if (!d) return {};
  return {
    title: isLive(d.slug) ? `${d.name} hotels, things to do and local perks` : `${d.name}, ${d.region} (coming soon)`,
    description: d.description,
    alternates: { canonical: `/destinations/${d.slug}` },
    openGraph: { images: [{ url: d.heroImage, alt: d.name }] },
  };
}

export default async function DestinationPage({ params }: Props) {
  registerCatalogue(await loadDbCatalogue());
  const destination = getDestination((await params).slug);
  if (!destination) notFound();
  if (!isLive(destination.slug)) return <ComingSoon destination={destination} />;
  const guides = posts.filter((g) => g.destinationSlug === destination.slug);
  const stays = getHotelsByDestination(destination.slug);
  const perks = getPartners({ destination: destination.slug });

  return (
    <>
      <section className="relative h-[62vh] min-h-[440px] max-h-[680px] overflow-hidden bg-forest">
        <Photo src={destination.heroImage} alt={`${destination.name}, ${destination.region}`} priority />
        <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(12,20,17,0.8),rgba(12,20,17,0.15)_60%)]" />
        <div className="container relative flex h-full flex-col justify-end pb-10 text-paper md:pb-14">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-paper/80">{destination.region}</p>
          <h1 className="mt-2 font-display text-5xl leading-none md:text-7xl">{destination.name}</h1>
          <p className="mt-3 text-lg text-paper/90 md:text-xl">{destination.tagline}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {destination.vibes.map((v) => (
              <Tag key={v} tone="light">
                {v}
              </Tag>
            ))}
          </div>
        </div>
      </section>

      <div className="container">
        <div className="pt-6">
          <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/destinations", label: "Destinations" }, { label: destination.name }]} />
        </div>

        <section className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="font-display text-2xl leading-relaxed text-ink md:text-[1.75rem]">{destination.description}</p>
            <div className="mt-8 grid grid-cols-3 gap-3">
              {destination.gallery.map((src, i) => (
                <div key={src} className="relative aspect-[4/5] overflow-hidden rounded-xl bg-sand">
                  <Photo src={src} alt={`${destination.name} photo ${i + 1}`} sizes="(min-width: 1024px) 20vw, 33vw" />
                </div>
              ))}
            </div>
          </div>
          <aside className="card h-fit p-6">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">Good to know</h2>
            <p className="mt-4 flex items-center gap-2 text-[15px]">
              <Icon name="calendar" className="h-5 w-5 text-forest" />
              Best time to visit: <span className="font-semibold">{destination.bestTime}</span>
            </p>
            <h3 className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">Don’t miss</h3>
            <ul className="mt-3 space-y-2.5">
              {destination.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 text-[15px]">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
                  {h}
                </li>
              ))}
            </ul>
            <div className="mt-6 rounded-xl bg-clay-soft p-4 text-sm text-ink">
              <p className="flex items-center gap-2 font-semibold text-clay">
                <Icon name="passport" className="h-4 w-4" /> {perks.length} passport perks here
              </p>
              <p className="mt-1 text-ink-soft">Book any stay in {destination.name} to unlock them all.</p>
            </div>
            <Link href={`/plan?d=${destination.slug}`} className="mt-4 flex items-center justify-center gap-2 rounded-full bg-forest px-5 py-3 font-semibold text-paper hover:bg-forest-light">
              <Icon name="sparkle" className="h-4 w-4" /> Plan a trip to {destination.name}
            </Link>
          </aside>
        </section>

        <section className="mt-20" aria-labelledby="things-to-do">
          <SectionHeading
            eyebrow="Things to do"
            title={<span id="things-to-do">Explore {destination.name}</span>}
            link={{ href: `/plan?d=${destination.slug}`, label: "Build a day-by-day plan" }}
          />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {attractionsFor(destination.slug).map((a) => (
              <li key={a.id} className="card p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-clay">{a.area}</p>
                <h3 className="mt-1 font-semibold">{a.name}</h3>
                <p className="mt-1.5 text-sm text-ink-soft">{a.about}</p>
                <p className="mt-3 text-xs text-ink-muted">
                  {a.duration}
                  {a.free && " · free"}
                  {a.coveredBy && " · passport perk available"}
                </p>
                {a.tip && <p className="mt-1.5 text-xs text-clay">{a.tip}</p>}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-20" aria-labelledby="stays">
          <SectionHeading eyebrow="Where to stay" title={<span id="stays">Stays in {destination.name}</span>} />
          <div className="mb-8">
            <SearchBar variant="inline" initial={{ destination: destination.slug }} />
          </div>
          <div className="grid gap-5">
            {stays.map((h) => (
              <HotelCard key={h.slug} hotel={h} layout="row" />
            ))}
          </div>
        </section>

        <section className="mt-20" aria-labelledby="perks">
          <SectionHeading
            eyebrow="Passport perks"
            title={<span id="perks">Local partners in {destination.name}</span>}
            description="Show your Digital Passport code to enjoy these during your stay."
            link={{ href: `/offers?destination=${destination.slug}`, label: "View on perks page" }}
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {perks.map((p) => (
              <OfferCard key={p.slug} partner={p} showDestination={false} />
            ))}
          </div>
        </section>

        {guides.length > 0 && (
          <section className="mt-20" aria-labelledby="guides">
            <SectionHeading eyebrow="From the blog" title={<span id="guides">Plan your {destination.name} trip</span>} link={{ href: "/blog", label: "Read the blog" }} />
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {guides.map((g) => (
                <li key={g.slug}>
                  <Link href={`/blog/${g.slug}`} className="block h-full rounded-2xl border border-ink/10 bg-white p-5 hover:border-ink/25">
                    <p className="font-medium leading-snug">{g.title}</p>
                    <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{g.description}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

/** A town we haven't opened yet: black-and-white, no stays or perks to book. */
function ComingSoon({ destination }: { destination: NonNullable<ReturnType<typeof getDestination>> }) {
  return (
    <>
      <section className="relative h-[62vh] min-h-[440px] max-h-[680px] overflow-hidden bg-ink">
        <Photo src={destination.heroImage} alt={`${destination.name}, ${destination.region}`} priority className="grayscale" />
        <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(10,10,10,0.85),rgba(10,10,10,0.2)_60%)]" />
        <div className="container relative flex h-full flex-col justify-end pb-10 text-paper md:pb-14">
          <p className="mb-4 w-fit rounded-full bg-paper px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-ink">Coming soon</p>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-paper/80">{destination.region}</p>
          <h1 className="mt-2 font-display text-5xl leading-none md:text-7xl">{destination.name}</h1>
          <p className="mt-3 text-lg text-paper/90 md:text-xl">{destination.tagline}</p>
        </div>
      </section>

      <div className="container">
        <div className="pt-6">
          <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/destinations", label: "Destinations" }, { label: destination.name }]} />
        </div>
        <section className="mt-10 max-w-3xl">
          <p className="font-display text-2xl leading-relaxed md:text-[1.75rem]">{destination.description}</p>
          <p className="mt-6 text-lg text-ink-muted">
            We’re signing up hotels and local partners in {destination.name} now. Bookings and Digital Passport perks open here soon. Until then, LocalMiles is live in Rishikesh.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/destinations/rishikesh" size="lg">
              Explore Rishikesh
            </ButtonLink>
            <ButtonLink href="/signup/vendor" variant="outline" size="lg">
              Run a hotel or shop in {destination.name}? Join early
            </ButtonLink>
          </div>
        </section>
      </div>
    </>
  );
}
