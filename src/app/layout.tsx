import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Fraunces, DM_Sans, JetBrains_Mono } from "next/font/google";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { site } from "@/lib/site";
import { HideOnVendor } from "@/components/layout/HideOnVendor";
import { SupabaseSessionSync } from "@/components/auth/SupabaseSessionSync";
import { CatalogueRegistry } from "@/components/layout/CatalogueRegistry";
import { ServiceWorker } from "@/components/layout/ServiceWorker";
import { loadDbCatalogue } from "@/lib/catalogue";
import { SITE_URL } from "@/lib/seo";
import { photo } from "@/data/photos";
import { registerCatalogue } from "@/lib/queries";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display", axes: ["opsz", "SOFT"] });
const sans = DM_Sans({ subsets: ["latin"], variable: "--font-sans" });
/** Only for the LocalMiles name in the logo. */
const brand = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-brand", weight: "800" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["500", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  openGraph: { type: "website", siteName: site.name, locale: "en_IN", images: [{ url: photo("bridgeWalk", 1200), alt: "Walking across the Ganga in Rishikesh" }] },
  twitter: { card: "summary_large_image" },
  // Set GOOGLE_SITE_VERIFICATION in Vercel to prove ownership in Google Search Console.
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
  title: { default: `${site.name} — ${site.tagline}`, template: `%s · ${site.name}` },
  description: site.description,
  appleWebApp: { capable: true, title: "LocalMiles", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#F5F1EA" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const catalogue = await loadDbCatalogue();
  registerCatalogue(catalogue);
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable} ${mono.variable} ${brand.variable}`}>
      <body className="flex min-h-screen flex-col">
        <SupabaseSessionSync />
        <CatalogueRegistry data={catalogue} />
        <ServiceWorker />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-forest focus:px-4 focus:py-2 focus:text-paper">
          Skip to content
        </a>
        <HideOnVendor>
          <SiteHeader />
        </HideOnVendor>
        <main id="main" className="flex-1">
          {children}
        </main>
        <HideOnVendor>
          <SiteFooter />
        </HideOnVendor>
      </body>
    </html>
  );
}
