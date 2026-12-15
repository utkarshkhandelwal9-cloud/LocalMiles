import type { Account, BusinessVendorData, Membership, NearbyAlert, PartnerReview, PlatformGeo, Redemption, StayVendorData, StoredBooking } from "@/lib/types";
import { placeCoords, seedPlatformGeo } from "./geo";
import { addDays, toISODate } from "@/lib/format";
import { quote } from "@/lib/pricing";
import { getHotel } from "@/lib/queries";
import { photo } from "./photos";
import { mapsSearchUrl } from "@/lib/maps";

/**
 * Demo accounts for exploring the prototype. Password for all three is "demo1234"
 * (stored as SHA-256 of "<id>:<password>"; a real backend must use a proper password hash).
 */
export const demoAccounts = {
  customer: { id: "cust_demo", email: "riya@example.com" },
  stays: { id: "vend_stays_demo", email: "stays@example.com" },
  business: { id: "vend_biz_demo", email: "rafting@example.com" },
  cafe: { id: "vend_biz_cafe", email: "cafe@example.com" },
  admin: { id: "adm_demo", email: "admin@example.com" },
  vjs: { id: "vend_biz_vjs", email: "vjs@example.com" },
} as const;
export const DEMO_PASSWORD = "demo1234";

export interface AppState {
  version: 6;
  accounts: Account[];
  sessionId: string | null;
  bookings: StoredBooking[];
  /** customerId → saved hotel slugs */
  saved: Record<string, string[]>;
  /** vendorId → Hotels & Stays data */
  stays: Record<string, StayVendorData>;
  /** vendorId → Activities & Businesses data */
  businesses: Record<string, BusinessVendorData>;
  /** V2: geofencing controlled by the platform admin. */
  platform: PlatformGeo;
  /** V2: customerId → traveller preferences. */
  prefs: Record<string, { nearbyAlerts: boolean }>;
  /** V2: customerId → location-based alerts delivered (simulated). */
  alerts: Record<string, NearbyAlert[]>;
  /** Yearly passport memberships (₹99). */
  memberships: Membership[];
}

/** Builds the demo dataset with dates relative to today, so the demo always has live, upcoming and past stays. */
export function seedState(today = new Date()): AppState {
  const rel = (n: number) => toISODate(addDays(today, n));
  const createdAt = addDays(today, -120).toISOString();

  const booking = (
    code: string,
    hotelSlug: string,
    roomId: string,
    from: number,
    to: number,
    guests: number,
    guest: { fullName: string; email: string; phone: string; requests?: string },
    status: StoredBooking["status"],
    customerId?: string,
  ): StoredBooking => {
    const hotel = getHotel(hotelSlug)!;
    const room = hotel.rooms.find((r) => r.id === roomId)!;
    const nights = to - from;
    const q = quote(room.price, nights);
    return {
      code,
      hotelSlug,
      roomId,
      checkIn: rel(from),
      checkOut: rel(to),
      guests,
      nights,
      roomTotal: q.roomTotal,
      taxes: q.taxes,
      total: q.total,
      guest,
      createdAt: addDays(today, from - 21).toISOString(),
      status,
      customerId,
    };
  };

  const riya = { fullName: "Riya Sharma", email: demoAccounts.customer.email, phone: "9820012345" };

  const bookings: StoredBooking[] = [
    // Demo customer: one stay happening now, one upcoming, one in the past.
    booking("M4PX7QRT", "ganga-terrace-retreat", "river", -1, 2, 2, { ...riya, requests: "Late check-out if possible" }, "checked-in", demoAccounts.customer.id),
    booking("G7HD2KNA", "casa-saudade", "pool", 40, 44, 2, riya, "confirmed", demoAccounts.customer.id),
    booking("J3RW8TBC", "haveli-chandni", "courtyard", -90, -87, 2, riya, "checked-out", demoAccounts.customer.id),
    // Other guests at the demo hotel (Ganga Terrace Retreat).
    booking("P9KZ4VDM", "ganga-terrace-retreat", "family", 0, 3, 4, { fullName: "Arjun Mehta", email: "arjun.mehta@example.com", phone: "9811122233", requests: "Travelling with two children" }, "confirmed"),
    booking("T2QX6HJR", "ganga-terrace-retreat", "valley", 1, 4, 2, { fullName: "Neha Kapoor", email: "neha.k@example.com", phone: "9876501234" }, "confirmed"),
    booking("W5NC8PEA", "ganga-terrace-retreat", "river", 3, 5, 2, { fullName: "Daniel Brooks", email: "daniel.b@example.com", phone: "9900011122", requests: "Airport pickup from Dehradun" }, "confirmed"),
    booking("Y8BG3MSK", "ganga-terrace-retreat", "valley", 7, 10, 1, { fullName: "Kavya Iyer", email: "kavya.iyer@example.com", phone: "9845098450" }, "confirmed"),
    booking("U3FA9RZD", "ganga-terrace-retreat", "river", -2, 1, 2, { fullName: "Imran Sheikh", email: "imran.s@example.com", phone: "9930012345" }, "checked-in"),
    booking("H6VT9QAE", "ganga-terrace-retreat", "river", -6, -3, 2, { fullName: "Rohan Das", email: "rohan.das@example.com", phone: "9831098310" }, "checked-out"),
    booking("C4MJ7XWN", "ganga-terrace-retreat", "family", 12, 14, 3, { fullName: "Sana Qureshi", email: "sana.q@example.com", phone: "9123456780" }, "cancelled"),
  ];

  const ganga = getHotel("ganga-terrace-retreat")!;
  const unitsByRoom: Record<string, number> = { valley: 6, river: 8, family: 3 };

  const stays: StayVendorData = {
    property: {
      name: ganga.name,
      type: "Hotel",
      destinationSlug: ganga.destinationSlug,
      area: ganga.area,
      address: "Tapovan, Laxman Jhula Road, Rishikesh, Uttarakhand 249192",
      description: ganga.description.join("\n\n"),
      checkIn: ganga.checkIn,
      checkOut: ganga.checkOut,
      contactEmail: demoAccounts.stays.email,
      contactPhone: "9758012345",
      amenities: ganga.amenities,
      photos: ganga.images,
      hotelSlug: ganga.slug,
      status: "live",
      mapsUrl: mapsSearchUrl(ganga.name, "Tapovan", "Rishikesh"),
      verification: {
        status: "verified",
        documents: {
          tourism: { number: "UTDB/RSK/2021/0457", fileName: "utdb-registration.pdf" },
          trade: { number: "NNR/TL/2023/1189", fileName: "trade-licence.pdf" },
          fire: { number: "UKFS/NOC/2024/0332", fileName: "fire-noc.pdf" },
          gst: { number: "05AAKFG1234M1Z8", fileName: "gst-certificate.pdf" },
          pan: { number: "AAKFG1234M", fileName: "pan.pdf" },
          police: { number: "FRRO-C/RSK/0921", fileName: "form-c-registration.pdf" },
        },
        submittedAt: addDays(today, -60).toISOString(),
        reviewedAt: addDays(today, -57).toISOString(),
      },
    },
    rooms: ganga.rooms.map((r) => ({
      id: r.id,
      name: r.name,
      sleeps: r.sleeps,
      bed: r.bed,
      size: r.size,
      basePrice: r.price,
      units: unitsByRoom[r.id] ?? 4,
      features: r.features,
    })),
    inventory: { family: { [rel(5)]: 2, [rel(6)]: 2 } },
    rates: {
      // Weekend uplift and a festival peak, so date-wise pricing has something to show.
      river: { [rel(4)]: 6900, [rel(5)]: 6900, [rel(11)]: 6900, [rel(12)]: 6900 },
      valley: { [rel(4)]: 5400, [rel(5)]: 5400 },
    },
  };

  const business: BusinessVendorData = {
    profile: {
      name: "Ganga Rapids Adventures",
      type: "Rafting operator",
      destinationSlug: "rishikesh",
      area: "Shivpuri",
      address: "Badrinath Road, Shivpuri, Rishikesh 249192",
      description: "Certified river guides running Grade III–IV rafting on the Ganga since 2009, with full safety kit and a riverside briefing.",
      hours: "Daily, 8:00 AM – 3:00 PM",
      contactEmail: demoAccounts.business.email,
      contactPhone: "9412012345",
      partnerSlug: "ganga-rapids-adventures",
      status: "live",
      mapsUrl: mapsSearchUrl("Ganga Rapids Adventures", "Shivpuri", "Rishikesh"),
    },
    offers: [
      {
        id: "off_rafting",
        kind: "special-price",
        title: "16 km rafting at the 12 km price",
        description: "Book the Brahmpuri 12 km run and ride the full 16 km stretch from Shivpuri.",
        terms: "Subject to river conditions. Minimum age 14.",
        validFrom: rel(-60),
        validUntil: rel(150),
        active: true,
        perPassportLimit: 1,
        totalLimit: null,
        createdAt,
        zoneIds: ["z_shivpuri"],
        combinable: true,
      },
      {
        id: "off_gopro",
        kind: "complimentary",
        title: "Free GoPro video of your run",
        description: "Our guide films your run and shares the edit the same evening.",
        terms: "One video per raft.",
        validFrom: rel(-30),
        validUntil: rel(60),
        active: true,
        perPassportLimit: 1,
        totalLimit: 40,
        createdAt,
        combinable: true,
      },
      {
        id: "off_cliff",
        kind: "percent",
        title: "10% off cliff jumping",
        description: "Ten percent off the cliff jumping add-on at Shivpuri.",
        terms: "Add-on to any rafting booking.",
        validFrom: rel(-10),
        validUntil: rel(90),
        active: false,
        perPassportLimit: null,
        totalLimit: null,
        createdAt,
      },
    ],
    redemptions: [
      { id: "red_1", offerId: "off_rafting", offerTitle: "16 km rafting at the 12 km price", code: "H6VT9QAE", guestName: "Rohan Das", hotelName: "Ganga Terrace Retreat", redeemedAt: addDays(today, -4).toISOString(), zoneId: "z_tapovan" },
      { id: "red_2", offerId: "off_gopro", offerTitle: "Free GoPro video of your run", code: "H6VT9QAE", guestName: "Rohan Das", hotelName: "Ganga Terrace Retreat", redeemedAt: addDays(today, -4).toISOString(), zoneId: "z_tapovan" },
      { id: "red_3", offerId: "off_rafting", offerTitle: "16 km rafting at the 12 km price", code: "U3FA9RZD", guestName: "Imran Sheikh", hotelName: "Ganga Terrace Retreat", redeemedAt: addDays(today, -1).toISOString(), zoneId: "z_tapovan" },
      { id: "red_4", offerId: "off_gopro", offerTitle: "Free GoPro video of your run", code: "R2KD8WXA", guestName: "Meera Joshi", hotelName: "Shivpuri Riverside Camp", redeemedAt: addDays(today, -9).toISOString(), zoneId: "z_shivpuri" },
      { id: "red_5", offerId: "off_rafting", offerTitle: "16 km rafting at the 12 km price", code: "R2KD8WXA", guestName: "Meera Joshi", hotelName: "Shivpuri Riverside Camp", redeemedAt: addDays(today, -9).toISOString(), zoneId: "z_shivpuri" },
    ],
    geo: {
      location: placeCoords["ganga-rapids-adventures"],
      approved: placeCoords["ganga-rapids-adventures"],
      status: "approved",
      submittedAt: addDays(today, -40).toISOString(),
      zoneIds: ["z_shivpuri", "z_tapovan"],
      radiusM: 800,
      notifyNearby: true,
    },
    geoStats: {
      off_rafting: { z_shivpuri: { views: 214, notifications: 61 } },
      off_gopro: { z_shivpuri: { views: 188, notifications: 0 }, z_tapovan: { views: 96, notifications: 0 } },
    },
  };

  const s: AppState = {
    version: 6,
    accounts: [
      {
        id: demoAccounts.customer.id,
        role: "customer",
        email: demoAccounts.customer.email,
        passwordHash: "cdf99dfd89b7e97c773cc5747058e81b568fe0a71af8fb33c1c18da8ad0e3a40",
        name: "Riya Sharma",
        phone: "9820012345",
        createdAt,
      },
      {
        id: demoAccounts.stays.id,
        role: "vendor",
        track: "stays",
        email: demoAccounts.stays.email,
        passwordHash: "f6d57af3bdb17bb6bb4df4025049fb97911159bbf0f0c49fd59882d590e5cfa9",
        name: "Vikram Negi",
        phone: "9758012345",
        createdAt,
      },
      {
        id: demoAccounts.business.id,
        role: "vendor",
        track: "business",
        email: demoAccounts.business.email,
        passwordHash: "93cac1716f99c313bcf2fe481209d318b4aa275b2d0c18e5384a79c62cb31689",
        name: "Deepak Rawat",
        phone: "9412012345",
        createdAt,
      },
      cafeAccount(createdAt),
      vjsAccount(createdAt),
      adminAccount(createdAt),
    ],
    sessionId: null,
    bookings,
    saved: { [demoAccounts.customer.id]: ["vembanad-lake-house", "old-manali-cedar-lodge", "mall-road-manor"] },
    stays: { [demoAccounts.stays.id]: stays },
    businesses: { [demoAccounts.business.id]: business, [demoAccounts.cafe.id]: cafeBusiness(today), [demoAccounts.vjs.id]: vjsBusiness(today) },
    ...geoSeed(today),
    memberships: [],
  };
  s.memberships = introMemberships(s.bookings, today);
  return s;
}

/** A second partner (café) whose new location is waiting for admin approval. */
function cafeBusiness(today: Date): BusinessVendorData {
  const rel = (n: number) => toISODate(addDays(today, n));
  return {
    profile: {
      name: "Tapovan Bean House",
      type: "Café",
      destinationSlug: "rishikesh",
      area: "Tapovan",
      address: "Laxman Jhula Road, Tapovan, Rishikesh 249192",
      description: "A sunlit café above the Laxman Jhula road with single-origin coffee from Coorg and bakes from their own oven.",
      hours: "Daily, 7:30 AM – 9:00 PM",
      contactEmail: demoAccounts.cafe.email,
      contactPhone: "9412098765",
      partnerSlug: "tapovan-bean-house",
      status: "live",
      mapsUrl: mapsSearchUrl("Tapovan Bean House", "Tapovan", "Rishikesh"),
    },
    offers: [
      { id: "off_cafe10", kind: "percent", title: "10% off your bill", description: "Ten percent off everything on the menu, including coffee beans to take home.", terms: "Dine-in and takeaway.", validFrom: rel(-30), validUntil: rel(120), active: true, perPassportLimit: null, totalLimit: null, createdAt: addDays(today, -30).toISOString(), zoneIds: ["z_tapovan"], combinable: false },
      { id: "off_cookie", kind: "complimentary", title: "Free cookie with any coffee", description: "A freshly baked cookie with any hot or cold coffee.", terms: "One per passport per day.", validFrom: rel(-30), validUntil: rel(120), active: true, perPassportLimit: 3, totalLimit: 200, createdAt: addDays(today, -30).toISOString(), zoneIds: ["z_tapovan"], combinable: false },
    ],
    redemptions: [],
    geo: {
      location: { lat: 30.1291, lng: 78.3224 },
      approved: null,
      status: "pending",
      submittedAt: addDays(today, -1).toISOString(),
      zoneIds: ["z_tapovan"],
      radiusM: 300,
      notifyNearby: true,
    },
    geoStats: {},
  };
}

/** Sample partner: VJs Cafe in Tapovan, Rishikesh, with a month of activity so its dashboard has something to show. */
function vjsBusiness(today: Date): BusinessVendorData {
  const rel = (n: number) => toISODate(addDays(today, n));
  const createdAt = addDays(today, -45).toISOString();
  const activity = vjsActivity(today);
  return {
    profile: {
      name: "VJs Cafe",
      type: "Café",
      destinationSlug: "rishikesh",
      area: "Tapovan",
      address: "Near Laxman Jhula Road, Tapovan, Rishikesh 249192",
      description: "A relaxed Tapovan café with river-facing seating, fresh bakes and all-day comfort food.",
      hours: "Daily, 8:00 AM – 10:00 PM",
      contactEmail: demoAccounts.vjs.email,
      contactPhone: "9412055501",
      partnerSlug: "vjs-cafe",
      status: "live",
      mapsUrl: mapsSearchUrl("VJs Cafe", "Tapovan", "Rishikesh"),
      costForTwo: 700,
      ambience:
        "Floor cushions and low wooden tables on a terrace that looks down to the Ganga, fairy lights after sunset and a shelf of books to borrow. Quiet in the mornings for working, lively with acoustic music on weekend evenings.",
      gallery: [photo("cafeInterior"), photo("terraceRestaurant"), photo("coffeeCups"), photo("restaurantInterior"), photo("strawberryDessert"), photo("pizza")],
      menu: [
        {
          id: "m_bev",
          name: "Coffee & tea",
          items: [
            { id: "i1", name: "Lemon ginger honey tea", price: 120, veg: true, popular: true },
            { id: "i2", name: "Masala chai", price: 80, veg: true },
            { id: "i3", name: "Cappuccino", price: 180, veg: true },
            { id: "i4", name: "Cold brew with jaggery", price: 220, veg: true, description: "Brewed overnight, sweetened with local jaggery." },
          ],
        },
        {
          id: "m_bfast",
          name: "All-day breakfast",
          items: [
            { id: "i5", name: "Himalayan breakfast plate", price: 380, veg: true, popular: true, description: "Aloo paratha, curd, pickle, fruit and chai." },
            { id: "i6", name: "Banana pancakes", price: 290, veg: true, description: "With honey and roasted nuts." },
            { id: "i7", name: "Shakshuka with sourdough", price: 340, veg: false },
          ],
        },
        {
          id: "m_mains",
          name: "Bowls & mains",
          items: [
            { id: "i8", name: "Buddha bowl", price: 420, veg: true, description: "Quinoa, roasted vegetables, hummus and tahini." },
            { id: "i9", name: "Wood-fired margherita", price: 450, veg: true, popular: true },
            { id: "i10", name: "Pahadi rajma chawal", price: 320, veg: true },
          ],
        },
        {
          id: "m_bakes",
          name: "From the oven",
          items: [
            { id: "i11", name: "Banana walnut bread", price: 160, veg: true },
            { id: "i12", name: "Apple crumble with ice cream", price: 260, veg: true },
          ],
        },
      ],
    },
    offers: [
      {
        id: "off_vjs_10",
        kind: "percent",
        title: "10% off bills above ₹1,500",
        description: "Ten percent off your total bill when it comes to more than ₹1,500.",
        terms: "Bill must be above ₹1,500 before taxes. Show your Digital Passport before you pay.",
        validFrom: rel(-40),
        validUntil: rel(180),
        active: true,
        perPassportLimit: null,
        totalLimit: null,
        createdAt,
        zoneIds: ["z_tapovan"],
        combinable: true,
      },
      {
        id: "off_vjs_tea",
        kind: "complimentary",
        title: "1 free lemon tea",
        description: "One complimentary lemon tea for passport holders.",
        terms: "One per passport. Show your Digital Passport when you order.",
        validFrom: rel(-40),
        validUntil: rel(180),
        active: true,
        perPassportLimit: 1,
        totalLimit: null,
        createdAt,
        zoneIds: ["z_tapovan"],
        combinable: true,
      },
    ],
    redemptions: activity.redemptions,
    reviews: activity.reviews,
    pageViews: activity.pageViews,
    promos: [
      { id: "promo_1", title: "Live acoustic night this Saturday", message: "Acoustic set on the terrace from 7 PM. Passport holders get the free lemon tea all evening.", offerId: "off_vjs_tea", sentAt: addDays(today, -9).toISOString(), reach: 38, opens: 21 },
      { id: "promo_2", title: "New: wood-fired pizzas", message: "Our new oven is here. Show your passport for 10% off bills above ₹1,500.", offerId: "off_vjs_10", sentAt: addDays(today, -3).toISOString(), reach: 44, opens: 29 },
    ],
    geo: {
      location: { lat: 30.1276, lng: 78.3238 },
      approved: { lat: 30.1276, lng: 78.3238 },
      status: "approved",
      submittedAt: createdAt,
      zoneIds: ["z_tapovan"],
      radiusM: 300,
      notifyNearby: true,
    },
    geoStats: { off_vjs_10: { z_tapovan: { views: 412, notifications: 96 } }, off_vjs_tea: { z_tapovan: { views: 388, notifications: 0 } } },
  };
}

/** A month of believable sample activity for VJs Cafe (deterministic, relative to today). */
function vjsActivity(today: Date) {
  let seed = 20261208;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const first = ["Aarav", "Ishita", "Kabir", "Meera", "Rahul", "Sneha", "Tom", "Ananya", "Vikram", "Lena", "Arjun", "Priya", "Noah", "Zoya", "Dev", "Sara", "Karan", "Emma", "Nikhil", "Tara"];
  const last = ["Sharma", "Verma", "Kapoor", "Iyer", "Singh", "Nair", "Becker", "Rao", "Mehta", "Khan", "Gupta", "Fischer", "Das", "Joshi"];
  const hotels = ["Ganga Terrace Retreat", "Ganga Terrace Retreat", "Ganga Terrace Retreat", "Shivpuri Riverside Camp", "Shivpuri Riverside Camp"];
  const codeChars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const code = () => Array.from({ length: 8 }, (_, i) => (i === 3 ? pick([..."23456789"]) : pick([...codeChars]))).join("");

  const guests = Array.from({ length: 34 }, () => ({ name: `${pick(first)} ${pick(last)}`, code: code(), hotel: pick(hotels) }));
  const redemptions: Redemption[] = [];
  const pageViews: Record<string, number> = {};
  for (let d = 29; d >= 0; d--) {
    const day = addDays(today, -d);
    const weekend = [0, 6].includes(day.getDay());
    pageViews[toISODate(day)] = Math.round(5 + rand() * 6 + (weekend ? 6 : 0));
    const visitsToday = Math.round(rand() * 2 + (weekend ? 2 : 0.6));
    for (let v = 0; v < visitsToday; v++) {
      const g = guests[Math.floor(rand() * guests.length)];
      const hour = pick([9, 10, 11, 13, 14, 16, 17, 18, 19, 19, 20, 20, 21]);
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, Math.floor(rand() * 60)).toISOString();
      const bill = Math.round((600 + rand() * 1900) / 10) * 10;
      const party = pick([1, 2, 2, 2, 3, 4]);
      const usedTea = redemptions.some((r) => r.code === g.code && r.offerId === "off_vjs_tea");
      const base = { code: g.code, guestName: g.name, hotelName: g.hotel, redeemedAt: at, zoneId: "z_tapovan", billAmount: bill, partySize: party };
      if (!usedTea) redemptions.push({ id: `red_vjs_${redemptions.length}`, offerId: "off_vjs_tea", offerTitle: "1 free lemon tea", ...base });
      if (bill > 1500) redemptions.push({ id: `red_vjs_${redemptions.length}`, offerId: "off_vjs_10", offerTitle: "10% off bills above ₹1,500", ...base });
    }
  }
  const reviewTexts: [number, string][] = [
    [5, "Best view of the Ganga in Tapovan. The free lemon tea with the passport was a sweet welcome."],
    [5, "Came three times during our stay. The Himalayan breakfast plate is excellent and the staff are lovely."],
    [4, "Great pizza and a calm terrace to work from in the morning. Gets busy on weekend evenings."],
    [5, "Showed the QR on my phone and the discount was applied in seconds. Lovely acoustic night on Saturday."],
    [4, "Cosy place, good coffee. Wish they had a few more vegan options."],
    [5, "Our favourite spot in Rishikesh. Banana bread is a must."],
  ];
  const reviews: PartnerReview[] = reviewTexts.map(([rating, text], i) => ({
    id: `rev_vjs_${i}`,
    name: guests[i * 3].name.split(" ")[0] + " " + guests[i * 3].name.split(" ")[1][0] + ".",
    code: guests[i * 3].code,
    rating,
    text,
    createdAt: addDays(today, -(2 + i * 4)).toISOString(),
    reply: i === 2 ? { text: "Thank you! We’re adding more seating on the upper terrace for weekends.", at: addDays(today, -9).toISOString() } : undefined,
  }));
  return { redemptions, reviews, pageViews };
}

const vjsAccount = (createdAt: string): Account => ({
  id: demoAccounts.vjs.id,
  role: "vendor",
  track: "business",
  email: demoAccounts.vjs.email,
  passwordHash: "38c2eaba0224441c1ba2d4ea926c393ae8c9644827badc83d9a66b4a989d6fc6",
  name: "Vijay Joshi",
  phone: "9412055501",
  createdAt,
});

const cafeAccount = (createdAt: string): Account => ({
  id: demoAccounts.cafe.id,
  role: "vendor",
  track: "business",
  email: demoAccounts.cafe.email,
  passwordHash: "7599f65efb95619daee0cfed209dd5b591bdfefb83bcad7f70deaaeeab8e9c22",
  name: "Anita Bisht",
  phone: "9412098765",
  createdAt,
});

const adminAccount = (createdAt: string): Account => ({
  id: demoAccounts.admin.id,
  role: "admin",
  email: demoAccounts.admin.email,
  passwordHash: "25963780f8afd4545a7d733e72e2d2de1cf9b4c79e76a357079cf37f3d4ce909",
  name: "Platform Admin",
  phone: "9000000000",
  createdAt,
});

function geoSeed(today: Date) {
  return {
    platform: seedPlatformGeo(toISODate(today), (n) => toISODate(addDays(today, n))),
    prefs: { [demoAccounts.customer.id]: { nearbyAlerts: true } } as AppState["prefs"],
    alerts: {} as AppState["alerts"],
  };
}

/** Everyone who booked before memberships existed gets a free year, so nothing they had stops working. */
function introMemberships(bookings: StoredBooking[], today: Date, have: Membership[] = []): Membership[] {
  const known = new Set(have.map((m) => m.email));
  const until = toISODate(addDays(today, 365));
  const out: Membership[] = [];
  for (const b of bookings) {
    const email = b.guest.email.trim().toLowerCase();
    if (known.has(email)) continue;
    known.add(email);
    out.push({ id: `mem_intro_${out.length + have.length}`, email, startedAt: today.toISOString(), until, amount: 0, method: "intro" });
  }
  return out;
}

/** Upgrade older saved data (V1 = version 2, V2 = version 3, versions 4 and 5) without losing anything the user created. */
export function upgradeState(old: Omit<AppState, "version" | "platform" | "prefs" | "alerts" | "memberships"> & { version: number } & Partial<AppState>, today = new Date()): AppState {
  const fresh = seedState(today);
  const createdAt = addDays(today, -120).toISOString();
  const s = (old.platform ? { ...old, version: 6 } : { ...old, version: 6, ...geoSeed(today) }) as AppState;
  // Version 6: yearly memberships. Travellers who already booked keep their passports working.
  s.memberships ??= [];
  s.memberships.push(...introMemberships(s.bookings, today, s.memberships));
  if (!s.accounts.some((a) => a.id === demoAccounts.vjs.id) && !s.accounts.some((a) => a.email === demoAccounts.vjs.email)) {
    s.accounts.push(vjsAccount(addDays(today, -7).toISOString()));
    s.businesses[demoAccounts.vjs.id] = fresh.businesses[demoAccounts.vjs.id];
  }
  if (!s.accounts.some((a) => a.id === demoAccounts.admin.id)) s.accounts.push(adminAccount(createdAt));
  if (!s.accounts.some((a) => a.id === demoAccounts.cafe.id)) {
    s.accounts.push(cafeAccount(createdAt));
    s.businesses[demoAccounts.cafe.id] = fresh.businesses[demoAccounts.cafe.id];
  }
  for (const [id, b] of Object.entries(s.businesses)) {
    if (b.geo) continue;
    const seeded = fresh.businesses[id];
    b.geo = seeded?.geo ?? { location: null, approved: null, status: "unset", zoneIds: [], radiusM: s.platform.settings.defaultRadiusM, notifyNearby: true };
    b.geoStats = seeded?.geoStats ?? {};
    if (seeded) b.offers.forEach((o) => (o.zoneIds ??= seeded.offers.find((x) => x.id === o.id)?.zoneIds));
  }
  // Version 5: menus, photos, maps links, clubbing rules, reviews, promos and hotel verification for the sample vendors.
  for (const [id, b] of Object.entries(s.businesses)) {
    const seeded = fresh.businesses[id];
    if (!seeded) continue;
    const p = seeded.profile;
    b.profile.mapsUrl ??= p.mapsUrl;
    b.profile.menu ??= p.menu;
    b.profile.ambience ??= p.ambience;
    b.profile.gallery ??= p.gallery;
    b.profile.costForTwo ??= p.costForTwo;
    b.offers.forEach((o) => (o.combinable ??= seeded.offers.find((x) => x.id === o.id)?.combinable));
    b.reviews ??= seeded.reviews;
    b.promos ??= seeded.promos;
    b.pageViews ??= seeded.pageViews;
    if (id === demoAccounts.vjs.id && b.redemptions.length === 0) {
      b.redemptions = seeded.redemptions;
      b.geoStats = seeded.geoStats;
    }
  }
  for (const [id, st] of Object.entries(s.stays)) {
    const seeded = fresh.stays[id];
    if (!seeded) continue;
    st.property.mapsUrl ??= seeded.property.mapsUrl;
    st.property.verification ??= seeded.property.verification;
  }
  return s;
}

/** Photo library vendors can pick from in the prototype (stands in for uploads). */
export const vendorPhotoLibrary = [
  photo("terraceMountain"),
  photo("roomLight"),
  photo("room"),
  photo("roomWood"),
  photo("roomSpa"),
  photo("hotelPool"),
  photo("hotelPool2"),
  photo("poolPalms"),
  photo("resortChalet"),
  photo("tropicalResort"),
  photo("bridgeWalk"),
  photo("mistyPeaks"),
];
