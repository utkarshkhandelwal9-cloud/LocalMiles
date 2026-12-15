export type Vibe = "Mountains" | "Beaches" | "Heritage" | "Backwaters" | "Adventure" | "Spiritual";

export interface Destination {
  slug: string;
  name: string;
  region: string;
  tagline: string;
  description: string;
  vibes: Vibe[];
  heroImage: string;
  gallery: string[];
  bestTime: string;
  highlights: string[];
}

export type HotelType = "Boutique hotel" | "Resort" | "Heritage stay" | "Homestay" | "Riverside camp" | "Lodge";

export interface Room {
  id: string;
  name: string;
  sleeps: number;
  bed: string;
  size: string;
  price: number;
  features: string[];
}

export interface Hotel {
  slug: string;
  name: string;
  destinationSlug: string;
  area: string;
  type: HotelType;
  rating: number;
  reviewCount: number;
  images: string[];
  summary: string;
  description: string[];
  amenities: string[];
  highlights: string[];
  rooms: Room[];
  checkIn: string;
  checkOut: string;
  policies: string[];
  reviews: { name: string; from: string; rating: number; text: string }[];
}

export type PartnerCategory = "Café" | "Restaurant" | "Souvenirs" | "Activities";

export interface Partner {
  slug: string;
  name: string;
  category: PartnerCategory;
  destinationSlug: string;
  area: string;
  image: string;
  description: string;
  hours: string;
  benefit: {
    headline: string;
    detail: string;
    terms: string[];
  };
}

export interface GuestDetails {
  fullName: string;
  email: string;
  phone: string;
  requests?: string;
}

export interface Booking {
  /** 8-character alphanumeric Digital Passport code. */
  code: string;
  hotelSlug: string;
  roomId: string;
  checkIn: string; // yyyy-mm-dd
  checkOut: string; // yyyy-mm-dd
  guests: number;
  nights: number;
  roomTotal: number;
  taxes: number;
  total: number;
  guest: GuestDetails;
  createdAt: string; // ISO
}

/**
 * Yearly LocalMiles membership. ₹99 unlocks the Digital Passport on every trip that starts while it lasts.
 * Keyed by the guest's email, so it works for bookings made signed in or signed out.
 */
export interface Membership {
  id: string;
  email: string;
  startedAt: string; // ISO
  /** Last day (yyyy-mm-dd) a trip may start on and still be covered. */
  until: string;
  amount: number;
  /** "upi" = paid; "intro" = given free to travellers who booked before memberships existed. */
  method: "upi" | "intro";
  paymentRef?: string;
}

// ── Accounts & vendors ────────────────────────────────────────────

export type BookingStatus = "confirmed" | "checked-in" | "checked-out" | "cancelled";

/** Booking as stored by the platform (customer + hotel vendor views). */
export interface StoredBooking extends Booking {
  status: BookingStatus;
  customerId?: string;
}

export type VendorTrack = "stays" | "business";

export const stayTypes = ["Hotel", "Hostel", "Resort", "Homestay", "Guesthouse"] as const;
export type StayType = (typeof stayTypes)[number];

export const businessTypes = ["Café", "Restaurant", "Rafting operator", "Adventure activity", "Souvenir shop", "Other local business"] as const;
export type BusinessType = (typeof businessTypes)[number];

interface AccountBase {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  phone: string;
  createdAt: string;
  /** Account whose referral link this account signed up with. */
  referredBy?: string;
}

export interface CustomerAccount extends AccountBase {
  role: "customer";
}

export interface VendorAccount extends AccountBase {
  role: "vendor";
  track: VendorTrack;
}

/** Platform admin (V2): manages geofence zones, radius rules, location approvals, offer eligibility and campaigns. */
export interface AdminAccount extends AccountBase {
  role: "admin";
}

export type Account = CustomerAccount | VendorAccount | AdminAccount;

// Hotels & Stays vendor data ─────────────────────────────────────

export interface StayProperty {
  name: string;
  type: StayType;
  destinationSlug: string;
  area: string;
  address: string;
  description: string;
  checkIn: string;
  checkOut: string;
  contactEmail: string;
  contactPhone: string;
  amenities: string[];
  photos: string[];
  /** Google Maps link to the property, shown to travellers. */
  mapsUrl?: string;
  /** Legal documents checked by the platform before the property is marked verified. */
  verification?: StayVerification;
  /** Linked public listing, when the property is live on the customer site. */
  hotelSlug?: string;
  status: "live" | "in-review";
}

export const stayDocs = [
  { key: "tourism", label: "Tourism department registration", hint: "Uttarakhand Tourism (UTDB) hotel or homestay registration number", required: true },
  { key: "trade", label: "Trade licence", hint: "Issued by the municipal body", required: true },
  { key: "fire", label: "Fire safety NOC", hint: "Required for most hotels; homestays may be exempt", required: false },
  { key: "gst", label: "GSTIN", hint: "If your turnover requires GST registration", required: false },
  { key: "pan", label: "Business PAN", hint: "PAN of the business or owner", required: true },
  { key: "police", label: "Police verification / Form C registration", hint: "Needed to host foreign guests", required: false },
] as const;
export type StayDocKey = (typeof stayDocs)[number]["key"];

export interface StayVerification {
  status: "not-submitted" | "pending" | "verified" | "rejected";
  /** Document number and the uploaded file's name (files stay in the browser in this prototype). */
  documents: Partial<Record<StayDocKey, { number: string; fileName?: string }>>;
  submittedAt?: string;
  reviewedAt?: string;
  note?: string;
}

export interface RoomCategory {
  id: string;
  name: string;
  sleeps: number;
  bed: string;
  size: string;
  basePrice: number;
  /** Physical rooms of this category. */
  units: number;
  features: string[];
}

export interface StayVendorData {
  property: StayProperty;
  rooms: RoomCategory[];
  /** roomId → date → rooms open for sale (defaults to units). */
  inventory: Record<string, Record<string, number>>;
  /** roomId → date → nightly price (defaults to basePrice). */
  rates: Record<string, Record<string, number>>;
}

// Activities & Businesses vendor data ────────────────────────────

export interface BusinessProfile {
  name: string;
  type: BusinessType;
  destinationSlug: string;
  area: string;
  address: string;
  description: string;
  hours: string;
  contactEmail: string;
  contactPhone: string;
  /** Google Maps link to the business, shown to travellers. */
  mapsUrl?: string;
  /** Menu shown on the partner page (cafés and restaurants). */
  menu?: MenuSection[];
  /** A few lines on the look and feel of the place. */
  ambience?: string;
  /** Photos of the space, shown as a gallery on the partner page. */
  gallery?: string[];
  /** Approximate cost for two, in rupees (food places). */
  costForTwo?: number;
  /** Linked public partner page, when live. */
  partnerSlug?: string;
  status: "live" | "in-review";
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  description?: string;
  veg?: boolean;
  popular?: boolean;
}

export interface MenuSection {
  id: string;
  name: string;
  items: MenuItem[];
}

export type OfferKind = "percent" | "complimentary" | "special-price" | "custom";

export interface Offer {
  id: string;
  kind: OfferKind;
  title: string;
  description: string;
  terms: string;
  validFrom: string; // yyyy-mm-dd
  validUntil: string; // yyyy-mm-dd
  active: boolean;
  /** Max redemptions per passport; null = unlimited. */
  perPassportLimit: number | null;
  /** Max redemptions overall; null = unlimited. */
  totalLimit: number | null;
  createdAt: string;
  /** V2: geofence zones this offer is shown in. Empty or missing = all of the business's zones. */
  zoneIds?: string[];
  /** Whether a guest may club this offer with the business's other offers in the same visit. Missing = no. */
  combinable?: boolean;
}

export interface Redemption {
  id: string;
  offerId: string;
  offerTitle: string;
  code: string;
  guestName: string;
  hotelName: string;
  redeemedAt: string; // ISO
  /** V2: zone the guest's stay is in, for location analytics. */
  zoneId?: string;
  /** Bill amount the vendor entered at redemption (optional), for revenue insights. */
  billAmount?: number;
  /** Number of people in the group (optional). */
  partySize?: number;
  /** Where the vendor redeemed it. Missing = website. */
  via?: "website" | "whatsapp";
}

export interface PartnerReview {
  id: string;
  name: string;
  customerId?: string;
  /** Passport code used at the visit, which makes this a verified review. */
  code?: string;
  rating: number;
  text: string;
  createdAt: string;
  reply?: { text: string; at: string };
}

/** A promotional message a partner sends to opted-in passport holders in town. */
export interface Promo {
  id: string;
  title: string;
  message: string;
  offerId?: string;
  sentAt: string;
  reach: number;
  opens: number;
}

export interface BusinessVendorData {
  profile: BusinessProfile;
  offers: Offer[];
  redemptions: Redemption[];
  /** V2: location & geofencing, managed by the business (approval by the platform admin). */
  geo?: BusinessGeo;
  /** V2: offerId → zoneId → nearby impressions and notifications. */
  geoStats?: Record<string, Record<string, GeoStat>>;
  reviews?: PartnerReview[];
  promos?: Promo[];
  /** yyyy-mm-dd → partner page views. */
  pageViews?: Record<string, number>;
}

// V2 Location & geofencing ──────────────────────────────────────

export interface LatLng {
  lat: number;
  lng: number;
}

/** A geographical zone defined by the platform admin. */
export interface GeoZone {
  id: string;
  name: string;
  destinationSlug: string;
  center: LatLng;
  radiusM: number;
  /** Largest geofence radius a business in this zone may set. */
  maxVendorRadiusM: number;
  active: boolean;
}

export type LocationStatus = "unset" | "pending" | "approved" | "rejected";

export interface BusinessGeo {
  /** Location the business submitted most recently. */
  location: LatLng | null;
  /** Location approved by the admin; this is what travellers see. */
  approved: LatLng | null;
  status: LocationStatus;
  reviewNote?: string;
  submittedAt?: string;
  zoneIds: string[];
  radiusM: number;
  notifyNearby: boolean;
}

export interface GeoStat {
  views: number;
  notifications: number;
}

export interface GeoSettings {
  minRadiusM: number;
  maxRadiusM: number;
  defaultRadiusM: number;
}

export interface NotificationRules {
  enabled: boolean;
  maxPerDay: number;
  /** Hours (0–23) during which no alerts are sent. */
  quietStart: number;
  quietEnd: number;
  /** Minimum hours between two alerts for the same business. */
  cooldownHours: number;
}

export interface Campaign {
  id: string;
  name: string;
  message: string;
  zoneIds: string[];
  startDate: string;
  endDate: string;
  active: boolean;
}

export interface PlatformGeo {
  zones: GeoZone[];
  settings: GeoSettings;
  rules: NotificationRules;
  campaigns: Campaign[];
  /** "vendorId:offerId" → false when the admin has made an offer ineligible. */
  offerEligibility: Record<string, boolean>;
}

export interface NearbyAlert {
  id: string;
  at: string;
  key: string; // business key the cooldown applies to
  title: string;
  body: string;
  href: string;
}
