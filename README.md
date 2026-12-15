# LocalMiles — travel platform prototype

*Explore like a local*

Zero-commission hotel booking with a **Digital Passport**: every confirmed booking issues a unique
8-character code that guests show at partner cafés, restaurants, souvenir shops and activity providers.

Built with Next.js 15 (App Router), TypeScript and Tailwind CSS. All content is dummy data; there is no
backend, payment gateway or real booking system yet. Accounts, bookings, vendor data and redemptions are
saved together in the browser's localStorage (`app.state.v2`), so every role works in one browser.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000 (currently running on 3001)
npm run build      # production build
npm run typecheck
```

Node was installed for this project at `~/.local/node`. If `node` isn't on your PATH, run
`export PATH=~/.local/node/bin:$PATH` first.

## Pages

| Route | Page |
| --- | --- |
| `/` | Homepage: hero search, zero-commission value, destinations, passport explainer, perks, hotels |
| `/destinations` | Destination discovery, filterable by mood (`?vibe=`) |
| `/destinations/[slug]` | Destination detail: stays and local partners |
| `/hotels` | Search and listings. Filters and sort live in the URL (`destination`, `checkIn`, `checkOut`, `guests`, `type`, `maxPrice`, `minRating`, `sort`) |
| `/hotels/[slug]` | Hotel detail: gallery, rooms, perks unlocked, reviews, booking panel |
| `/book/[slug]` | Booking flow: guest details → review → confirm |
| `/booking/confirmed?code=` | Confirmation, issues the Digital Passport |
| `/passport` | My passports and lookup by code |
| `/passport/[code]` | Digital Passport view (`/passport/K7QM4XPA` is a built-in sample) |
| `/offers` | Partner perks, filterable by category and destination |
| `/offers/[slug]` | Partner detail and perk terms |

## Accounts and roles (V1)

Demo logins (password `demo1234`, or use the one-click demo buttons on the login pages):

| Role | Email | Lands on |
| --- | --- | --- |
| Traveller | riya@example.com | `/account` |
| Hotels & Stays vendor (Ganga Terrace Retreat) | stays@example.com | `/vendor/stays` |
| Activities & Businesses vendor (Ganga Rapids Adventures) | rafting@example.com | `/vendor/business` |
| Activities & Businesses vendor (Tapovan Bean House) | cafe@example.com | `/vendor/business` |
| Activities & Businesses vendor (VJs Cafe, Tapovan: 10% off bills above ₹1,500; 1 free lemon tea) | vjs@example.com | `/vendor/business` |
| Platform admin | admin@example.com | `/admin` (log in at `/login/admin`) |

**Vendor architecture rule:** one signup entry point (`/signup/vendor`). Once a vendor picks
**Hotels & Stays** or **Activities & Businesses**, onboarding, dashboard, routes and data are fully separate.
Only the account frame (`VendorShell`, `AccountSettings`) is shared. Never mix hotel inventory with offer management.

| Route | Page |
| --- | --- |
| `/login`, `/signup` | Choose traveller or business |
| `/login/customer`, `/signup/customer` | Traveller login / signup |
| `/login/vendor`, `/signup/vendor` | Vendor login / single vendor entry point |
| `/signup/vendor/stays`, `/signup/vendor/business` | Track-specific registration |
| `/account/*` | Traveller: overview, bookings, Digital Passport, partner offers, saved, settings |
| `/vendor/stays/*` | Hotel: overview, property, room categories, inventory, date-wise pricing, bookings, guests, photos & amenities, settings |
| `/vendor/business/*` | Partner: overview, verify passport, offers (+new/edit), validity & limits, redemption history, profile, settings |

How the pieces connect:

- A hotel's room categories, open rooms and date-wise prices (`src/lib/stays.ts`) drive what travellers see and pay
  on the hotel page and at checkout, including sold-out dates.
- A passport is only issued for a confirmed booking and is deactivated if the booking is cancelled.
- Partners verify a code (`src/lib/verify.ts`): it must exist, be active, be for a stay in the partner's town and be within
  the stay dates. Offers enforce their validity window, per-passport limit and total limit on redemption.
- New vendor listings start **in review** and don't appear publicly; the demo vendors are linked to live listings.
- Passwords are SHA-256 hashed in the browser for the prototype only. A real backend must handle auth.
- "Reset demo data" in any vendor's Account settings restores the seed.

## V2: Location & geofencing

Geofencing is a **management feature for activity/business vendors and the platform admin only**.

| Role | Can do | Where |
| --- | --- | --- |
| Platform admin | Create/edit zones, permitted radius range, alert rules (daily cap, quiet hours, cooldown), approve or reject vendor locations, make offers ineligible, run campaigns | `/admin/*` |
| Activity / business vendor | Set GPS location (map click, coordinates or device GPS; goes to admin approval), pick eligible zones in its town, set alert radius inside the admin's limits, attach offers to zones, see location analytics | `/vendor/business/location`, `/vendor/business/analytics`, offer form |
| Hotel vendor | No geofencing (dashboard unchanged) | — |
| Traveller | Discover nearby offers (list or map) with distances, redeem with the Digital Passport, opt in/out of nearby alerts | `/nearby`, `/account/settings` |

Rules enforced in `src/lib/geo.ts`:

- Travellers only see a vendor's offers nearby once the admin has approved its location. A moved pin goes back to "pending", and the last approved location stays live meanwhile.
- An offer is "available here" when the traveller's point is inside one of the offer's zones. If the offer has no zones of its own, the business's zones are used.
- Ineligible offers are hidden everywhere and can't be redeemed at verification.
- Alerts are simulated in-app. They only go to opted-in travellers inside a zone and within the business radius, and they follow the admin's rules.
- Role checks happen on every write: `adminUpdate` (admin only), `vendorGeoUpdate` (only the signed-in vendor's own business), `setNearbyAlerts` (only the signed-in traveller). Admin-controlled data (`platform`) is stored apart from vendor data.
- The map is a schematic SVG drawn from coordinates (`src/components/geo/GeoMap.tsx`), with no external map service. Coordinates are approximate demo values (`src/data/geo.ts`).
- Saved V1 data (version 2) is upgraded automatically to version 3 (`upgradeState` in `src/data/seed.ts`).

## Structure

```
src/
  app/                 routes (above)
  components/
    layout/            header, footer, brand placeholder
    ui/                buttons, chips, icons, photo, rating, headings, empty states
    search/            search bar and date/guest fields
    destinations/      destination card
    hotels/            hotel card, filters, room list, booking panel and context
    booking/           booking flow, summary, steps
    passport/          passport card, details, perks, lookup, list, confirmation
    offers/            offer card
    auth/              login/signup forms, shared field components
    account/           traveller area shell, guards, trip cards, save button, settings
    vendor/            vendor shell, onboarding, reset; stays/ and business/ per track
    admin/             admin console frame and hooks
    geo/               schematic map, nearby explorer, alerts toggle
  data/                destinations, hotels, partners, photos, sample booking, seed (demo accounts & vendor data)
  lib/                 types, queries, formatting, pricing, passport codes, site config,
                       store (localStorage app state), auth, bookings, stays (rates/inventory),
                       verify (passport checks & offer limits), offers, geo (zones, distance,
                       eligibility, alerts, role-checked writes)
```

## Swapping things later

- **Brand:** the name “LocalMiles” and tagline “Explore like a local” live in `src/lib/site.ts`; the logo (Miles the dog plus the name) is `src/components/layout/BrandMark.tsx` and `Miles.tsx`; browser and phone icons are `src/app/icon.svg`, `favicon.ico` and `apple-icon.png`.
- **Data:** replace the functions in `src/lib/queries.ts` with API calls; pages only use those.
- **Persistence:** everything goes through `src/lib/store.ts`; swap it (and `src/lib/auth.ts`) for a real API.
- **Passport codes** come from `generatePassportCode()` in `src/lib/passport.ts` (8 characters,
  letters and digits, no look-alike characters such as 0/O or 1/I). Real codes should be issued server-side.
- **Photos:** Unsplash URLs in `src/data/photos.ts`.
