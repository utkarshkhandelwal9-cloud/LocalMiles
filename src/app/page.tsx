import { loadDbCatalogue } from "@/lib/catalogue";
import { registerCatalogue } from "@/lib/queries";
import Link from "next/link";
import type { Metadata } from "next";
import { destinations, vibes } from "@/data/destinations";
import { photo } from "@/data/photos";
import { sampleBooking } from "@/data/sample";
import { getDestination, getDestinations, getHotel, getLivePartners, getPartner, getPartners, searchHotels } from "@/lib/queries";
import { SearchBar } from "@/components/search/SearchBar";
import { DestinationCard } from "@/components/destinations/DestinationCard";
import { HotelCard } from "@/components/hotels/HotelCard";
import { OfferCard } from "@/components/offers/OfferCard";
import { PassportCard } from "@/components/passport/PassportCard";
import { HowItWorks } from "@/components/passport/HowItWorks";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ButtonLink } from "@/components/ui/Button";
import { Photo } from "@/components/ui/Photo";
import { Icon } from "@/components/ui/Icon";

const featuredPerkSlugs = ["ganga-rapids-adventures", "tapovan-bean-house", "vjs-cafe", "laxman-jhula-crafts"];

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  registerCatalogue(await loadDbCatalogue());
  const [lead, ...rest] = getDestinations();
  const livePartners = getLivePartners();
  const featuredHotels = searchHotels({}).slice(0, 6);
  const featuredPerks = featuredPerkSlugs.map((s) => getPartner(s)!).filter(Boolean);
  const sampleHotel = getHotel(sampleBooking.hotelSlug)!;
  const sampleDestination = getDestination(sampleHotel.destinationSlug)!;

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="relative">
        <div className="relative h-[78vh] min-h-[560px] max-h-[820px] overflow-hidden bg-forest">
          <Photo src={photo("bridgeWalk", 2400)} alt="Walking across the Ganga in Rishikesh" priority />
          <div className="absolute inset-0 bg-[rgba(12,20,17,0.42)]" />
          <div className="container relative flex h-full flex-col justify-end pb-36 md:pb-40">
            <p className="mb-4 inline-flex w-fit items-center gap-2 rounded-full bg-paper/15 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-paper backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-clay-light" />
              Zero commission on every hotel
            </p>
            <h1 className="max-w-3xl font-display text-[2.75rem] leading-[1.02] text-paper sm:text-6xl md:text-7xl">
              The journey has
              <br />
              <em className="font-normal italic">just started.</em>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-paper/90">
              Every confirmed booking comes with a Digital Passport: one code that opens up perks at local cafés, restaurants, shops and adventures near your hotel.
            </p>
          </div>
        </div>
        <div className="container relative -mt-28 md:-mt-14">
          <SearchBar />
        </div>
      </section>

      {/* ── Value strip ──────────────────────────────────── */}
      <section className="container mt-14 md:mt-20">
        <dl className="grid gap-px overflow-hidden rounded-2xl border border-ink/10 bg-ink/10 sm:grid-cols-3">
          {[
            { k: "0%", v: "Commission on hotel bookings. You pay the hotel’s rate, nothing added." },
            { k: "1 code", v: "An 8-character Digital Passport with every confirmed stay." },
            { k: `${livePartners.length}`, v: `Local partners live in Rishikesh. ${destinations.length - 1} more towns coming soon.` },
          ].map((item) => (
            <div key={item.k} className="bg-paper p-6 md:p-8">
              <dt className="font-display text-4xl text-forest md:text-5xl">{item.k}</dt>
              <dd className="mt-2 text-ink-muted">{item.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── Destinations ─────────────────────────────────── */}
      <section className="container mt-24">
        <SectionHeading
          eyebrow="Where next"
          title="Places worth staying a little longer"
          description="Each destination comes with its own network of local partners."
          link={{ href: "/destinations", label: "All destinations" }}
        />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="md:row-span-2 lg:col-span-2">
            <DestinationCard destination={lead} size="lg" />
          </div>
          {rest.slice(0, 4).map((d) => (
            <DestinationCard key={d.slug} destination={d} />
          ))}
        </div>
        <div className="mt-6 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          <span className="mr-1 inline-flex h-9 shrink-0 items-center text-sm text-ink-muted">Browse by mood:</span>
          {vibes.map((v) => (
            <Link
              key={v}
              href={`/destinations?vibe=${v}`}
              className="inline-flex h-9 shrink-0 items-center rounded-full border border-ink/15 bg-white/50 px-4 text-sm font-medium text-ink-soft hover:border-ink/40"
            >
              {v}
            </Link>
          ))}
        </div>
      </section>

      {/* ── Digital Passport ─────────────────────────────── */}
      <section className="mt-24 bg-forest-dark py-20 text-paper md:py-28">
        <div className="container">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay-light">The Digital Passport</p>
              <h2 className="font-display text-4xl leading-tight md:text-5xl">Your booking is also your key to the neighbourhood</h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-paper/75">
                No app to install, no card to carry. Show your passport code at participating local businesses and enjoy perks made just for our guests.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href={`/passport/${sampleBooking.code}`} variant="light">
                  See a sample passport
                </ButtonLink>
                <ButtonLink href="/offers" variant="outline" className="border-paper/30 text-paper hover:border-paper/60 hover:bg-paper/5">
                  Browse local perks
                </ButtonLink>
              </div>
            </div>
            <PassportCard booking={sampleBooking} hotel={sampleHotel} destination={sampleDestination} perkCount={getPartners({ destination: sampleDestination.slug }).length} />
          </div>
          <div className="mt-16">
            <HowItWorks tone="dark" />
          </div>
        </div>
      </section>

      {/* ── Perks ────────────────────────────────────────── */}
      <section className="container mt-24">
        <SectionHeading
          eyebrow="Passport perks"
          title="Little extras that make a trip"
          description="A few of the benefits waiting for passport holders."
          link={{ href: "/offers", label: "All local perks" }}
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featuredPerks.map((p) => (
            <OfferCard key={p.slug} partner={p} />
          ))}
        </div>
        <Link href="/plan" className="mt-8 flex flex-col gap-4 rounded-3xl bg-clay-soft p-6 sm:flex-row sm:items-center sm:justify-between md:p-8">
          <span>
            <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-clay">
              <Icon name="sparkle" className="h-4 w-4" /> Trip builder
            </span>
            <span className="mt-2 block font-display text-2xl md:text-3xl">Not sure where to start? Get a day-by-day plan built around the perks.</span>
          </span>
          <span className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-forest px-7 font-medium text-paper">Plan my trip</span>
        </Link>
      </section>

      {/* ── Hotels ───────────────────────────────────────── */}
      <section className="container mt-24">
        <SectionHeading
          eyebrow="Loved by guests"
          title="Stays with character"
          link={{ href: "/hotels", label: "See all hotels" }}
        />
        <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {featuredHotels.map((h) => (
            <HotelCard key={h.slug} hotel={h} />
          ))}
        </div>
      </section>

      {/* ── Closing CTA ──────────────────────────────────── */}
      <section className="container mt-24">
        <div className="relative overflow-hidden rounded-2xl bg-forest">
          <Photo src={photo("rafting", 2000)} alt="Rafting on the Ganga near Rishikesh" sizes="(min-width: 1280px) 1280px, 100vw" />
          <div className="absolute inset-0 bg-[rgba(12,20,17,0.55)]" />
          <div className="relative flex flex-col items-start gap-5 p-8 text-paper md:p-14">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-paper/80">
              <Icon name="sparkle" className="h-4 w-4" /> Rishikesh perk
            </p>
            <h2 className="max-w-xl font-display text-3xl leading-tight md:text-5xl">Ride 16 km of rapids for the price of 12</h2>
            <p className="max-w-lg text-paper/85">Stay anywhere in Rishikesh through us and your passport unlocks the longer run with Ganga Rapids Adventures.</p>
            <ButtonLink href="/destinations/rishikesh" variant="light" size="lg">
              Explore Rishikesh
              <Icon name="arrowRight" className="h-5 w-5" />
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
