import type { Hotel, HotelType, Partner, PartnerCategory } from "./types";
import { supabaseAnonKey, supabaseUrl, isSupabaseConfigured } from "./supabase/env";
import { isLive } from "./launch";
import { photo } from "@/data/photos";

/**
 * Hotels and local businesses that signed up on the site and were approved by an admin.
 * Read from the database with the public key (row-level security only returns live listings),
 * cached for a minute so a new approval shows up quickly without slowing pages down.
 */
export interface DbCatalogue {
  hotels: Hotel[];
  partners: Partner[];
  /** Guest reviews written after check-out, newest first, by hotel slug. */
  reviews?: Record<string, Hotel["reviews"]>;
}

const hotelTypeOf = (t: string): HotelType =>
  (["Boutique hotel", "Resort", "Heritage stay", "Homestay", "Riverside camp", "Lodge"] as const).find((x) => x === t) ??
  (t === "Hostel" || t === "Guesthouse" ? "Homestay" : t === "Hotel" ? "Boutique hotel" : "Lodge");

const categoryOf = (t: string): PartnerCategory =>
  /caf/i.test(t) ? "Café" : /restaurant|food|dhaba/i.test(t) ? "Restaurant" : /souvenir|shop|craft/i.test(t) ? "Souvenirs" : "Activities";

const fallbackPhoto: Record<PartnerCategory, string> = {
  Café: photo("cafeInterior"), Restaurant: photo("restaurant"), Souvenirs: photo("alley"), Activities: photo("rafting"),
};

async function rest<T>(path: string): Promise<T[]> {
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, { headers: { apikey: supabaseAnonKey }, next: { revalidate: 60 } });
    return res.ok ? ((await res.json()) as T[]) : [];
  } catch {
    return [];
  }
}

type PropRow = {
  slug: string; name: string; type: string; destination_slug: string; area: string; summary: string; description: string[]; check_in: string; check_out: string;
  amenities: string[]; highlights: string[]; policies: string[]; photos: string[]; rating: number | null; review_count: number;
  room_types: { id: string; code: string | null; name: string; sleeps: number; bed: string; size: string; base_price: number; units: number; features: string[] }[];
};
type BizRow = {
  slug: string; name: string; type: string; destination_slug: string; area: string; description: string; hours: string; image: string | null;
  offers: { title: string; description: string; terms: string; created_at: string }[];
};

export async function loadDbCatalogue(): Promise<DbCatalogue> {
  if (!isSupabaseConfigured) return { hotels: [], partners: [] };
  const [props, biz, revs] = await Promise.all([
    rest<PropRow>("properties?select=slug,name,type,destination_slug,area,summary,description,check_in,check_out,amenities,highlights,policies,photos,rating,review_count,room_types(id,code,name,sleeps,bed,size,base_price,units,features)&status=eq.live&is_sample=eq.false"),
    rest<BizRow>("businesses?select=slug,name,type,destination_slug,area,description,hours,image,offers(title,description,terms,created_at)&status=eq.live&is_sample=eq.false"),
    rest<{ guest_first_name: string; rating: number; body: string; properties: { slug: string } | null }>("stay_reviews?select=guest_first_name,rating,body,properties(slug)&order=created_at.desc&limit=300"),
  ]);
  const reviews: Record<string, Hotel["reviews"]> = {};
  for (const r of revs) {
    if (!r.properties) continue;
    (reviews[r.properties.slug] ??= []).push({ name: r.guest_first_name, from: "Stayed with LocalMiles", rating: r.rating, text: r.body });
  }
  const hotels: Hotel[] = props
    .filter((p) => isLive(p.destination_slug) && p.room_types.some((r) => r.units > 0))
    .map((p) => ({
      slug: p.slug, name: p.name, destinationSlug: p.destination_slug, area: p.area, type: hotelTypeOf(p.type),
      // Guest reviews are added by queries.ts (withGuestReviews), so start from zero here.
      rating: 0, reviewCount: 0,
      images: p.photos.length ? p.photos : [photo("terraceMountain", 1600)],
      summary: p.summary || `${p.type} in ${p.area}`, description: p.description.length ? p.description : [p.summary || ""],
      amenities: p.amenities, highlights: p.highlights, checkIn: p.check_in, checkOut: p.check_out,
      policies: p.policies.length ? p.policies : ["Government-issued photo ID required at check-in.", "Pay the property directly at check-in."],
      reviews: [],
      rooms: p.room_types.filter((r) => r.units > 0).map((r) => ({ id: r.code ?? r.id, name: r.name, sleeps: r.sleeps, bed: r.bed, size: r.size, price: r.base_price, features: r.features ?? [] })),
    }));
  const partners: Partner[] = biz
    .filter((b) => isLive(b.destination_slug) && b.offers.length > 0)
    .map((b) => {
      const o = [...b.offers].sort((x, y) => y.created_at.localeCompare(x.created_at))[0];
      const category = categoryOf(b.type);
      return {
        slug: b.slug, name: b.name, category, destinationSlug: b.destination_slug, area: b.area, image: b.image || fallbackPhoto[category],
        description: b.description, hours: b.hours,
        benefit: { headline: o.title, detail: o.description || o.title, terms: ["Show your 8-character Digital Passport code before you order or pay.", "Valid from your check-in date to your check-out date.", ...o.terms.split("\n").filter(Boolean)] },
      };
    });
  return { hotels, partners, reviews };
}
