import type { Metadata } from "next";
import Link from "next/link";
import { stayTypes, businessTypes } from "@/lib/types";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";
import { photo } from "@/data/photos";
import { ReferralBanner } from "@/components/auth/ReferralBanner";

export const metadata: Metadata = { title: "Vendor signup" };

const tracks: { href: string; icon: IconName; title: string; body: string; image: string; types: readonly string[]; gets: string[] }[] = [
  {
    href: "/signup/vendor/stays",
    icon: "building",
    title: "Hotels & Stays",
    body: "Take bookings with zero commission and manage rooms, rates and guests.",
    image: photo("resortChalet", 1200),
    types: stayTypes,
    gets: ["Room categories & inventory", "Date-wise pricing", "Booking & guest management"],
  },
  {
    href: "/signup/vendor/business",
    icon: "compass",
    title: "Activities & Businesses",
    body: "Offer perks to our guests and verify their Digital Passport at your counter.",
    image: photo("rafting", 1200),
    types: businessTypes,
    gets: ["Create offers in minutes", "Validity & redemption limits", "Passport verification"],
  },
];

export default function VendorSignupPage() {
  return (
    <div className="container max-w-5xl py-12 md:py-16">
      <ReferralBanner role="vendor" />
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">Vendor signup</p>
      <h1 className="font-display text-4xl leading-tight md:text-5xl">What kind of business do you run?</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-muted">Pick your category. Each one gets its own setup and dashboard built for how you work.</p>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {tracks.map((t) => (
          <Link key={t.href} href={t.href} className="group card flex flex-col overflow-hidden transition-shadow hover:shadow-[0_16px_50px_-20px_rgba(0,0,0,0.4)]">
            <div className="relative aspect-[16/9] bg-sand">
              <Photo src={t.image} alt="" sizes="(min-width: 768px) 50vw, 100vw" />
            </div>
            <div className="flex flex-1 flex-col p-6 md:p-7">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-forest text-paper">
                  <Icon name={t.icon} className="h-5 w-5" />
                </span>
                <h2 className="font-display text-3xl">{t.title}</h2>
              </div>
              <p className="mt-3 text-ink-soft">{t.body}</p>
              <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Includes">
                {t.types.map((x) => (
                  <li key={x} className="rounded-full bg-sand px-2.5 py-1 text-xs font-medium text-ink-soft">{x}</li>
                ))}
              </ul>
              <ul className="mt-5 space-y-1.5 text-sm text-ink-soft">
                {t.gets.map((g) => (
                  <li key={g} className="flex items-center gap-2">
                    <Icon name="check" className="h-4 w-4 text-forest" /> {g}
                  </li>
                ))}
              </ul>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-6 font-semibold text-forest group-hover:text-clay">
                Continue as {t.title} <Icon name="arrowRight" className="h-4 w-4" />
              </span>
            </div>
          </Link>
        ))}
      </div>
      <p className="mt-8 text-[15px] text-ink-soft">
        Already registered?{" "}
        <Link href="/login/vendor" className="font-semibold text-forest underline underline-offset-4">Vendor login</Link>
      </p>
    </div>
  );
}
