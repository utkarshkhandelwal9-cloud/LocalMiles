import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Fraunces, DM_Sans, JetBrains_Mono } from "next/font/google";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { site } from "@/lib/site";
import { HideOnVendor } from "@/components/layout/HideOnVendor";
import { SupabaseSessionSync } from "@/components/auth/SupabaseSessionSync";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display", axes: ["opsz", "SOFT"] });
const sans = DM_Sans({ subsets: ["latin"], variable: "--font-sans" });
/** Only for the LocalMiles name in the logo. */
const brand = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-brand", weight: "800" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["500", "700"] });

export const metadata: Metadata = {
  title: { default: `${site.name} — ${site.tagline}`, template: `%s · ${site.name}` },
  description: site.description,
};

export const viewport: Viewport = { themeColor: "#F5F1EA" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable} ${mono.variable} ${brand.variable}`}>
      <body className="flex min-h-screen flex-col">
        <SupabaseSessionSync />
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
