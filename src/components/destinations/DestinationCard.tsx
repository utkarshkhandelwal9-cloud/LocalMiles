import Link from "next/link";
import type { Destination } from "@/lib/types";
import { destinationStartingPrice, getHotelsByDestination, getPartners } from "@/lib/queries";
import { formatPrice } from "@/lib/format";
import { Photo } from "@/components/ui/Photo";
import { isLive } from "@/lib/launch";

export function DestinationCard({ destination, size = "md" }: { destination: Destination; size?: "md" | "lg" }) {
  const hotelCount = getHotelsByDestination(destination.slug).length;
  const perkCount = getPartners({ destination: destination.slug }).length;
  const live = isLive(destination.slug);
  return (
    <Link
      href={`/destinations/${destination.slug}`}
      className={`group relative block overflow-hidden rounded-2xl ${live ? "bg-forest" : "bg-ink"} ${size === "lg" ? "aspect-[4/5] md:aspect-auto md:h-full md:min-h-[520px]" : "aspect-[4/5]"}`}
    >
      <Photo
        src={destination.heroImage}
        alt={`${destination.name}, ${destination.region}`}
        sizes={size === "lg" ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"}
        className={`transition-transform duration-700 group-hover:scale-[1.03] ${live ? "" : "grayscale"}`}
      />
      {!live && (
        <span className="absolute left-4 top-4 z-10 rounded-full bg-paper px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink">
          Coming soon
        </span>
      )}
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(15,22,19,0.85),rgba(15,22,19,0.1)_55%,transparent)]" />
      <div className="absolute inset-x-0 bottom-0 p-5 text-paper md:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-paper/75">{destination.region}</p>
        <h3 className={`mt-1 font-display leading-tight ${size === "lg" ? "text-4xl md:text-5xl" : "text-3xl"}`}>{destination.name}</h3>
        <p className="mt-1.5 text-sm text-paper/85">{destination.tagline}</p>
        {live ? (
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-paper/75">
            <span>{hotelCount} stays from {formatPrice(destinationStartingPrice(destination.slug))}</span>
            <span>{perkCount} local perks</span>
          </div>
        ) : (
          <p className="mt-4 text-xs text-paper/75">Bookings and perks open soon</p>
        )}
      </div>
    </Link>
  );
}
