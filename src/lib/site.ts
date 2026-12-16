/**
 * Brand name and tagline. The logo (Miles the dog plus the name) is in components/layout/BrandMark.tsx.
 */
export const site = {
  name: "LocalMiles",
  tagline: "Explore like a local",
  description:
    "Book hotels with zero commission and unlock a Digital Passport of local perks at the cafés, restaurants, shops and adventures around your stay.",
};

export const nav = [
  { href: "/destinations", label: "Destinations" },
  { href: "/hotels", label: "Hotels" },
  { href: "/offers", label: "Local perks" },
  { href: "/plan", label: "Plan a trip" },
  { href: "/nearby", label: "Nearby" },
  { href: "/blog", label: "Guides" },
  { href: "/passport", label: "My Passport" },
] as const;
