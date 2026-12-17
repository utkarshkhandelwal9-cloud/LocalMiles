import Link from "next/link";
import { destinations } from "@/data/destinations";
import { site } from "@/lib/site";
import { BrandMark } from "./BrandMark";

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-forest-dark text-paper/80">
      <div className="container grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
        <div className="max-w-sm">
          <BrandMark tone="light" />
          <p className="mt-1 font-display text-lg italic text-paper">{site.tagline}</p>
          <p className="mt-4 text-sm leading-relaxed">{site.description}</p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-paper/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-paper">
            0% commission on every hotel booking
          </p>
        </div>
        <FooterCol title="Explore" links={[
          { href: "/destinations", label: "All destinations" },
          { href: "/hotels", label: "Find a hotel" },
          { href: "/offers", label: "Local perks" },
          { href: "/blog", label: "Blog" },
        ]} />
        <FooterCol title="Destinations" links={destinations.map((d) => ({ href: `/destinations/${d.slug}`, label: d.name }))} />
        <FooterCol title="Your trips" links={[
          { href: "/passport", label: "My Digital Passport" },
          { href: "/passport#find", label: "Find a passport by code" },
          { href: "/passport/K7QM4XPA", label: "See a sample passport" },
          { href: "/account", label: "My account" },
        ]} />
        <FooterCol title="For businesses" links={[
          { href: "/signup/vendor", label: "List your hotel or business" },
          { href: "/login/vendor", label: "Vendor login" },
        ]} />
      </div>
      <div className="border-t border-paper/10">
        <div className="container flex flex-col gap-2 py-6 text-xs text-paper/60 md:flex-row md:justify-between">
          <p>© {new Date().getFullYear()} {site.name}. Now live in Rishikesh. Some listings are samples while we sign up local partners.</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1"><Link href="/privacy" className="hover:text-paper">Privacy</Link><Link href="/terms" className="hover:text-paper">Terms</Link><Link href="/data-deletion" className="hover:text-paper">Delete your data</Link><span>Photography via Unsplash.</span></p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-paper">{title}</h3>
      <ul className="space-y-2.5 text-sm">
        {links.map((l) => (
          <li key={l.label}>
            <Link href={l.href} className="hover:text-paper">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
