/** The public address search engines should use for every page. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://localmiles.in").replace(/\/$/, "");
export const absolute = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
