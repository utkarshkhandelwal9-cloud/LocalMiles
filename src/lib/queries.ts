import { destinations } from "@/data/destinations";
import { hotels as staticHotels } from "@/data/hotels";
import { partners as staticPartners } from "@/data/partners";
import type { Hotel, HotelType, Partner, PartnerCategory, Vibe } from "./types";
import { isLive } from "./launch";

/**
 * Listings approved in the database are added to the built-in catalogue at runtime.
 * Server pages call `registerCatalogue(await loadDbCatalogue())`; the root layout does the same for the browser.
 */
let extraHotels: Hotel[] = [];
let extraPartners: Partner[] = [];
let guestReviews: Record<string, Hotel["reviews"]> = {};
export function registerCatalogue(c: { hotels: Hotel[]; partners: Partner[]; reviews?: Record<string, Hotel["reviews"]> }) {
  guestReviews = c.reviews ?? {};
  extraHotels = c.hotels.filter((h) => !staticHotels.some((x) => x.slug === h.slug));
  extraPartners = c.partners.filter((p) => !staticPartners.some((x) => x.slug === p.slug));
}
/** Guest reviews from the database come first, then the listing's own; rating and count blend both. */
function withGuestReviews(h: Hotel): Hotel {
  const extra = guestReviews[h.slug];
  if (!extra?.length) return h;
  const count = h.reviewCount + extra.length;
  const rating = Math.round(((h.rating * h.reviewCount + extra.reduce((n, r) => n + r.rating, 0)) / count) * 10) / 10;
  return { ...h, reviews: [...extra.filter((r) => r.text), ...h.reviews], rating, reviewCount: count };
}
const hotelsAll = () => (extraHotels.length ? [...staticHotels, ...extraHotels] : staticHotels).map(withGuestReviews);
const partnersAll = () => (extraPartners.length ? [...staticPartners, ...extraPartners] : staticPartners);

export function getDestination(slug: string) {
  return destinations.find((d) => d.slug === slug);
}

/** Live towns first, then the ones coming soon. */
export function getDestinations(vibe?: Vibe) {
  const list = vibe ? destinations.filter((d) => d.vibes.includes(vibe)) : destinations;
  return [...list.filter((d) => isLive(d.slug)), ...list.filter((d) => !isLive(d.slug))];
}

export const liveDestinations = () => destinations.filter((d) => isLive(d.slug));

export function getHotel(slug: string) {
  return hotelsAll().find((h) => h.slug === slug);
}

export function getHotelsByDestination(slug: string) {
  return hotelsAll().filter((h) => h.destinationSlug === slug);
}

export function lowestPrice(hotelSlug: string) {
  const hotel = getHotel(hotelSlug);
  return hotel ? Math.min(...hotel.rooms.map((r) => r.price)) : 0;
}

export function destinationStartingPrice(slug: string) {
  const prices = getHotelsByDestination(slug).map((h) => lowestPrice(h.slug));
  return prices.length ? Math.min(...prices) : 0;
}

export const hotelTypes: HotelType[] = ["Boutique hotel", "Resort", "Heritage stay", "Homestay", "Lodge", "Riverside camp"];

export type HotelSort = "recommended" | "price-asc" | "price-desc" | "rating";

export interface HotelSearch {
  destination?: string;
  guests?: number;
  type?: string;
  maxPrice?: number;
  minRating?: number;
  sort?: HotelSort;
}

export function searchHotels(q: HotelSearch) {
  let list = hotelsAll().filter((h) => isLive(h.destinationSlug));
  if (q.destination) list = list.filter((h) => h.destinationSlug === q.destination);
  if (q.guests) list = list.filter((h) => h.rooms.some((r) => r.sleeps >= q.guests!));
  if (q.type) list = list.filter((h) => h.type === q.type);
  if (q.maxPrice) list = list.filter((h) => lowestPrice(h.slug) <= q.maxPrice!);
  if (q.minRating) list = list.filter((h) => h.rating >= q.minRating!);
  switch (q.sort) {
    case "price-asc":
      list.sort((a, b) => lowestPrice(a.slug) - lowestPrice(b.slug));
      break;
    case "price-desc":
      list.sort((a, b) => lowestPrice(b.slug) - lowestPrice(a.slug));
      break;
    case "rating":
      list.sort((a, b) => b.rating - a.rating);
      break;
    default:
      list.sort((a, b) => b.rating * Math.log(b.reviewCount) - a.rating * Math.log(a.reviewCount));
  }
  return list;
}

export function getPartner(slug: string) {
  return partnersAll().find((p) => p.slug === slug);
}

/** Perks travellers can use today (live towns only). */
export function getLivePartners(filter: { destination?: string; category?: PartnerCategory } = {}) {
  return getPartners(filter).filter((p) => isLive(p.destinationSlug));
}

export function getPartners(filter: { destination?: string; category?: PartnerCategory } = {}) {
  return partnersAll().filter(
    (p) => (!filter.destination || p.destinationSlug === filter.destination) && (!filter.category || p.category === filter.category),
  );
}
