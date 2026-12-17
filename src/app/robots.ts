import type { MetadataRoute } from "next";
import { absolute } from "@/lib/seo";

/** Public pages are open to search engines; accounts, dashboards, bookings and passports are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/auth/", "/admin", "/vendor", "/account", "/login", "/signup/customer", "/signup/vendor/", "/reset-password", "/book/", "/booking/", "/passport/", "/demo/", "/pwa-icon/"],
      },
    ],
    sitemap: absolute("/sitemap.xml"),
    host: absolute("/"),
  };
}
