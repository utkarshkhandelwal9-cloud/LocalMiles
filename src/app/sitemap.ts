import type { MetadataRoute } from "next";
import { posts } from "@/data/blog";
import { destinations } from "@/data/destinations";
import { loadDbCatalogue } from "@/lib/catalogue";
import { isLive } from "@/lib/launch";
import { getHotelsByDestination, getLivePartners, registerCatalogue } from "@/lib/queries";
import { absolute } from "@/lib/seo";

export const revalidate = 3600;

/** Every public page search engines should know about. Towns that aren't open yet stay listed, at a lower priority. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  registerCatalogue(await loadDbCatalogue());
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "daily" | "weekly" | "monthly" = "weekly", lastModified: Date = now) => ({
    url: absolute(path), lastModified, changeFrequency, priority,
  });
  const live = destinations.filter((d) => isLive(d.slug));
  return [
    page("/", 1, "daily"),
    page("/destinations", 0.8),
    page("/hotels", 0.8, "daily"),
    page("/offers", 0.7, "daily"),
    page("/plan", 0.5, "monthly"),
    page("/blog", 0.8, "weekly"),
    page("/privacy", 0.2, "monthly"),
    page("/terms", 0.2, "monthly"),
    ...posts.map((p) => page(`/blog/${p.slug}`, 0.8, "monthly", new Date(p.updated ?? p.published))),
    ...destinations.map((d) => page(`/destinations/${d.slug}`, isLive(d.slug) ? 0.9 : 0.3, isLive(d.slug) ? "weekly" : "monthly")),
    ...live.flatMap((d) => getHotelsByDestination(d.slug).map((h) => page(`/hotels/${h.slug}`, 0.7))),
    ...getLivePartners().map((p) => page(`/offers/${p.slug}`, 0.5)),
    page("/signup/vendor", 0.4, "monthly"),
  ];
}
