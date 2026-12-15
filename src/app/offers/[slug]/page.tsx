import { loadDbCatalogue } from "@/lib/catalogue";
import { registerCatalogue } from "@/lib/queries";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isLive } from "@/lib/launch";
import { partners } from "@/data/partners";
import { getDestination, getHotelsByDestination, getPartner, getPartners } from "@/lib/queries";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Photo } from "@/components/ui/Photo";
import { Icon } from "@/components/ui/Icon";
import { ButtonLink } from "@/components/ui/Button";
import { OfferCard, categoryIcon } from "@/components/offers/OfferCard";
import { HotelCard } from "@/components/hotels/HotelCard";
import { ClubbingNote, PartnerExtras, PartnerQuickInfo } from "@/components/offers/PartnerLive";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return partners.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  registerCatalogue(await loadDbCatalogue());
  const p = getPartner((await params).slug);
  return p ? { title: `${p.benefit.headline} at ${p.name}`, description: p.description } : {};
}

export default async function OfferPage({ params }: Props) {
  registerCatalogue(await loadDbCatalogue());
  const partner = getPartner((await params).slug);
  if (!partner) notFound();
  if (!isLive(partner.destinationSlug)) redirect(`/destinations/${partner.destinationSlug}`);
  const destination = getDestination(partner.destinationSlug)!;
  const nearby = getPartners({ destination: destination.slug }).filter((p) => p.slug !== partner.slug);
  const stays = getHotelsByDestination(destination.slug);

  return (
    <div className="container pt-6">
      <Breadcrumbs items={[{ href: "/offers", label: "Local perks" }, { href: `/offers?destination=${destination.slug}`, label: destination.name }, { label: partner.name }]} />

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-14">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand lg:aspect-auto lg:min-h-[520px]">
          <Photo src={partner.image} alt={partner.name} priority sizes="(min-width: 1024px) 55vw, 100vw" />
        </div>

        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
            <Icon name={categoryIcon[partner.category]} className="h-4 w-4" /> {partner.category} · {partner.area}, {destination.name}
          </p>
          <h1 className="mt-2 font-display text-4xl leading-tight md:text-5xl">{partner.name}</h1>
          <p className="mt-3 text-lg leading-relaxed text-ink-soft">{partner.description}</p>
          <p className="mt-3 inline-flex items-center gap-2 text-sm text-ink-muted">
            <Icon name="clock" className="h-4 w-4" /> {partner.hours}
          </p>
          <PartnerQuickInfo partner={partner} town={destination.name} />

          <section className="mt-8 overflow-hidden rounded-2xl border-2 border-dashed border-clay/40 bg-clay-soft/50" aria-labelledby="perk">
            <div className="p-6">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-clay">
                <Icon name="passport" className="h-4 w-4" /> Passport perk
              </p>
              <h2 id="perk" className="mt-2 font-display text-3xl leading-tight text-ink">
                {partner.benefit.headline}
              </h2>
              <p className="mt-2 text-ink-soft">{partner.benefit.detail}</p>
            </div>
            <div className="border-t border-dashed border-clay/40 p-6">
              <h3 className="field-label">Terms</h3>
              <ul className="mt-2 space-y-1.5 text-sm text-ink-soft">
                {partner.benefit.terms.map((t) => (
                  <li key={t} className="flex gap-2">
                    <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
                    {t}
                  </li>
                ))}
              </ul>
              <ClubbingNote partner={partner} />
            </div>
          </section>

          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href={`/hotels?destination=${destination.slug}`} variant="accent">
              Stay in {destination.name} to unlock
            </ButtonLink>
            <ButtonLink href="/passport" variant="outline">
              I have a passport
            </ButtonLink>
          </div>
        </div>
      </div>

      <PartnerExtras partner={partner} />

      <section className="mt-20">
        <h2 className="font-display text-3xl">Stays that unlock this perk</h2>
        <div className="mt-6 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {stays.map((h) => (
            <HotelCard key={h.slug} hotel={h} />
          ))}
        </div>
      </section>

      {nearby.length > 0 && (
        <section className="mt-20">
          <h2 className="font-display text-3xl">More perks in {destination.name}</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {nearby.map((p) => (
              <OfferCard key={p.slug} partner={p} showDestination={false} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
