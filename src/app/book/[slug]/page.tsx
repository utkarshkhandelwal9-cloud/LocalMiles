import { loadDbCatalogue } from "@/lib/catalogue";
import { registerCatalogue } from "@/lib/queries";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isLive } from "@/lib/launch";
import { getDestination, getHotel, getPartners } from "@/lib/queries";
import { Checkout } from "@/components/booking/Checkout";

export const metadata: Metadata = { title: "Complete your booking", robots: { index: false } };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ room?: string; checkIn?: string; checkOut?: string; guests?: string }>;
};

export default async function BookPage({ params, searchParams }: Props) {
  registerCatalogue(await loadDbCatalogue());
  const hotel = getHotel((await params).slug);
  if (!hotel) notFound();
  if (!isLive(hotel.destinationSlug)) redirect(`/destinations/${hotel.destinationSlug}`);
  const sp = await searchParams;
  const destination = getDestination(hotel.destinationSlug)!;
  return (
    <Checkout
      hotel={hotel}
      destination={destination}
      perkCount={getPartners({ destination: destination.slug }).length}
      roomId={sp.room}
      checkIn={sp.checkIn}
      checkOut={sp.checkOut}
      guests={Number(sp.guests) || 0}
    />
  );
}
