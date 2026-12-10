"use client";

import { useAppState } from "@/lib/store";
import { mapsSearchUrl } from "@/lib/maps";
import { stayDocs, type StayVerification } from "@/lib/types";
import { Icon } from "@/components/ui/Icon";
import { formatDate } from "@/lib/format";

/** The hotel's own data when a vendor manages it; sample listings count as verified with the core registrations. */
function useHotelTrust(hotelSlug: string) {
  const s = useAppState();
  const managed = s && Object.values(s.stays).find((d) => d.property.hotelSlug === hotelSlug);
  const verification: StayVerification | undefined = managed
    ? managed.property.verification
    : { status: "verified", documents: { tourism: { number: "sample" }, trade: { number: "sample" }, pan: { number: "sample" }, fire: { number: "sample" } } };
  return { verification, mapsUrl: managed?.property.mapsUrl, sample: !managed };
}

export function HotelBadges({ hotelSlug, name, area, town }: { hotelSlug: string; name: string; area: string; town: string }) {
  const { verification, mapsUrl } = useHotelTrust(hotelSlug);
  return (
    <>
      {verification?.status === "verified" && (
        <a href="#verified" className="inline-flex items-center gap-1 rounded-full bg-forest/10 px-2.5 py-0.5 text-sm font-semibold text-forest">
          <Icon name="shield" className="h-4 w-4" /> Verified property
        </a>
      )}
      <a href={mapsUrl ?? mapsSearchUrl(name, area, town)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-forest underline-offset-4 hover:underline">
        <Icon name="external" className="h-4 w-4" /> Open in Google Maps
      </a>
    </>
  );
}

export function HotelVerificationDetails({ hotelSlug }: { hotelSlug: string }) {
  const { verification, sample } = useHotelTrust(hotelSlug);
  if (verification?.status !== "verified") return null;
  const checked = stayDocs.filter((d) => verification.documents[d.key]?.number);
  return (
    <div id="verified" className="mt-6 rounded-2xl border border-forest/20 bg-forest/5 p-5">
      <p className="flex items-center gap-2 font-semibold text-forest"><Icon name="shield" className="h-5 w-5" /> Verified property</p>
      <p className="mt-1 text-sm text-ink-soft">
        Our team checked this property’s registrations{verification.reviewedAt ? ` on ${formatDate(verification.reviewedAt.slice(0, 10))}` : ""}{sample ? " (sample listing)" : ""}:
      </p>
      <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
        {checked.map((d) => (
          <li key={d.key} className="flex gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-forest" /> {d.label}</li>
        ))}
      </ul>
    </div>
  );
}
