import { loadDbCatalogue } from "@/lib/catalogue";
import { registerCatalogue } from "@/lib/queries";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLive } from "@/lib/launch";
import { hotels } from "@/data/hotels";
import { getDestination, getHotel, getPartners } from "@/lib/queries";
import { parseDate } from "@/lib/format";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Photo } from "@/components/ui/Photo";
import { Rating } from "@/components/ui/Rating";
import { Icon } from "@/components/ui/Icon";
import { Tag } from "@/components/ui/Chip";
import { OfferCard } from "@/components/offers/OfferCard";
import { HotelBookingProvider } from "@/components/hotels/BookingContext";
import { RoomList } from "@/components/hotels/RoomList";
import { BookingPanel, MobileBookingBar } from "@/components/hotels/BookingPanel";
import { SaveButton } from "@/components/account/SaveButton";
import { HotelBadges, HotelVerificationDetails } from "@/components/hotels/HotelTrust";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ checkIn?: string; checkOut?: string; guests?: string; room?: string }>;
};

export function generateStaticParams() {
  return hotels.map((h) => ({ slug: h.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  registerCatalogue(await loadDbCatalogue());
  const h = getHotel((await params).slug);
  if (!h) return {};
  return {
    title: `${h.name}, ${h.area}: book with zero commission`,
    description: h.summary,
    alternates: { canonical: `/hotels/${h.slug}` },
    openGraph: { images: h.images[0] ? [{ url: h.images[0], alt: h.name }] : undefined },
  };
}

export default async function HotelPage({ params, searchParams }: Props) {
  registerCatalogue(await loadDbCatalogue());
  const hotel = getHotel((await params).slug);
  if (!hotel) notFound();
  if (!isLive(hotel.destinationSlug)) redirect(`/destinations/${hotel.destinationSlug}`);
  const sp = await searchParams;
  const destination = getDestination(hotel.destinationSlug)!;
  const perks = getPartners({ destination: destination.slug });
  const datesOk = parseDate(sp.checkIn ?? "") && parseDate(sp.checkOut ?? "") && sp.checkOut! > sp.checkIn!;

  return (
    <HotelBookingProvider
      hotel={hotel}
      initial={{
        checkIn: datesOk ? sp.checkIn : undefined,
        checkOut: datesOk ? sp.checkOut : undefined,
        guests: Number(sp.guests) || undefined,
        roomId: sp.room,
      }}
    >
      <div className="container pb-24 pt-6 lg:pb-0">
        <Breadcrumbs
          items={[
            { href: "/hotels", label: "Hotels" },
            { href: `/destinations/${destination.slug}`, label: destination.name },
            { label: hotel.name },
          ]}
        />

        <header className="mt-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">{hotel.type}</p>
            <h1 className="mt-1 font-display text-4xl leading-tight md:text-5xl">{hotel.name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-soft">
              <span className="inline-flex items-center gap-1">
                <Icon name="pin" className="h-4 w-4" /> {hotel.area}, {destination.name}
                {destination.region !== destination.name && `, ${destination.region}`}
              </span>
              <Rating value={hotel.rating} count={hotel.reviewCount} />
              <HotelBadges hotelSlug={hotel.slug} name={hotel.name} area={hotel.area} town={destination.name} />
            </p>
          </div>
          <SaveButton hotelSlug={hotel.slug} />
        </header>

        {/* Gallery: swipeable on mobile, mosaic on desktop */}
        <div className="-mx-4 mt-6 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 scrollbar-none sm:-mx-6 sm:px-6 md:mx-0 md:grid md:h-[460px] md:grid-cols-4 md:grid-rows-2 md:overflow-visible md:px-0">
          {hotel.images.map((src, i) => (
            <div
              key={src + i}
              className={`relative w-[85%] shrink-0 snap-center overflow-hidden rounded-2xl bg-sand aspect-[4/3] md:aspect-auto md:w-auto ${
                i === 0 ? "md:col-span-2 md:row-span-2" : i === 1 ? "md:col-span-2" : ""
              }`}
            >
              <Photo src={src} alt={`${hotel.name}, photo ${i + 1}`} priority={i === 0} sizes={i === 0 ? "(min-width: 768px) 50vw, 85vw" : "(min-width: 768px) 25vw, 85vw"} />
            </div>
          ))}
        </div>

        <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0 space-y-14">
            <section>
              <p className="font-display text-2xl leading-snug">{hotel.summary}</p>
              <div className="mt-4 space-y-4 leading-relaxed text-ink-soft">
                {hotel.description.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <ul className="mt-6 flex flex-wrap gap-2">
                {hotel.highlights.map((h) => (
                  <li key={h}>
                    <Tag tone="forest">{h}</Tag>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="amenities">
              <h2 id="amenities" className="font-display text-3xl">Amenities</h2>
              <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {hotel.amenities.map((a) => (
                  <li key={a} className="flex items-center gap-3 text-ink-soft">
                    <Icon name="check" className="h-5 w-5 text-forest" />
                    {a}
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="rooms">
              <h2 id="rooms" className="font-display text-3xl">Choose your room</h2>
              <p className="mt-1 text-ink-muted">Prices are the hotel’s own nightly rate. We add no commission.</p>
              <div className="mt-5">
                <RoomList />
              </div>
            </section>

            <section aria-labelledby="perks" className="rounded-2xl bg-forest-dark p-6 text-paper md:p-8">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-clay-light">
                <Icon name="passport" className="h-4 w-4" /> Included with this stay
              </p>
              <h2 id="perks" className="mt-2 font-display text-3xl">Your Digital Passport unlocks {perks.length} perks in {destination.name}</h2>
              <ul className="mt-6 divide-y divide-paper/10">
                {perks.map((p) => (
                  <li key={p.slug} className="flex items-center justify-between gap-4 py-3.5">
                    <div>
                      <p className="font-semibold">{p.benefit.headline}</p>
                      <p className="text-sm text-paper/65">
                        {p.name} · {p.category} · {p.area}
                      </p>
                    </div>
                    <Link href={`/offers/${p.slug}`} className="shrink-0 text-sm font-semibold text-paper/80 underline-offset-4 hover:text-paper hover:underline">
                      Details
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="reviews">
              <h2 id="reviews" className="font-display text-3xl">What guests say</h2>
              <p className="mt-2">
                <Rating value={hotel.rating} count={hotel.reviewCount} />
              </p>
              <ul className="mt-5 grid gap-4 md:grid-cols-2">
                {hotel.reviews.map((r) => (
                  <li key={r.name} className="card p-5">
                    <p className="leading-relaxed text-ink-soft">“{r.text}”</p>
                    <p className="mt-4 text-sm">
                      <span className="font-semibold">{r.name}</span>
                      <span className="text-ink-muted"> · {r.from} · {r.rating.toFixed(1)}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="policies">
              <h2 id="policies" className="font-display text-3xl">Good to know</h2>
              <dl className="mt-5 grid grid-cols-2 gap-4 sm:max-w-md">
                <div className="card p-4">
                  <dt className="field-label">Check-in</dt>
                  <dd className="font-semibold">From {hotel.checkIn}</dd>
                </div>
                <div className="card p-4">
                  <dt className="field-label">Check-out</dt>
                  <dd className="font-semibold">By {hotel.checkOut}</dd>
                </div>
              </dl>
              <ul className="mt-5 space-y-2 text-ink-soft">
                {hotel.policies.map((p) => (
                  <li key={p} className="flex gap-2">
                    <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                    {p}
                  </li>
                ))}
              </ul>
              <HotelVerificationDetails hotelSlug={hotel.slug} />
            </section>
          </div>

          <aside className="lg:sticky lg:top-24 lg:h-fit">
            <BookingPanel perkCount={perks.length} />
          </aside>
        </div>

        <section className="mt-20">
          <h2 className="font-display text-3xl">Around {destination.name}</h2>
          <p className="mt-1 text-ink-muted">Partners where your passport works.</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {perks.slice(0, 3).map((p) => (
              <OfferCard key={p.slug} partner={p} showDestination={false} />
            ))}
          </div>
        </section>
      </div>
      <MobileBookingBar />
    </HotelBookingProvider>
  );
}
