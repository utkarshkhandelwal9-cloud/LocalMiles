/** Google Maps links for hotels, cafés and activity businesses. */

const MAPS_HOSTS = ["maps.app.goo.gl", "goo.gl", "maps.google.com", "www.google.com", "google.com", "www.google.co.in", "google.co.in"];

/** Accepts the links Google Maps gives you from "Share" (maps.app.goo.gl/…) or the address bar (google.com/maps/…). */
export function isMapsUrl(input: string) {
  try {
    const u = new URL(input.trim());
    if (u.protocol !== "https:" || !MAPS_HOSTS.includes(u.hostname)) return false;
    if (u.hostname === "maps.app.goo.gl") return u.pathname.length > 1;
    if (u.hostname === "goo.gl") return u.pathname.startsWith("/maps");
    if (u.hostname === "maps.google.com") return true;
    return u.pathname.startsWith("/maps");
  } catch {
    return false;
  }
}

/** A Google Maps search for the place, used until the business pastes its own link. */
export function mapsSearchUrl(...parts: string[]) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.filter(Boolean).join(", "))}`;
}
