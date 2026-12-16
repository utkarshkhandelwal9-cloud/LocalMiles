import type { PhotoKey } from "./photos";

/**
 * Travel guides, written for travellers and for search engines.
 * Each post is a list of simple blocks, so the page can lay them out and link to hotels and perks.
 * Facts that change (prices, timings, closures) are worded as "check locally"; update `updated` when a post is revised.
 */
export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "list"; items: string[] }
  | { type: "tip"; text: string }
  | { type: "cta"; text: string; href: string; label: string };

export interface Post {
  slug: string;
  title: string;
  /** Shown in search results: about 150 characters. */
  description: string;
  destinationSlug?: string;
  published: string; // yyyy-mm-dd
  updated?: string;
  photo: PhotoKey;
  photoAlt: string;
  tags: string[];
  body: Block[];
}

export const posts: Post[] = [
  {
    slug: "things-to-do-in-rishikesh",
    title: "15 things to do in Rishikesh, from Ganga Aarti to river cafés",
    description: "A local-first guide to Rishikesh: evening Ganga Aarti, rafting, the Beatles Ashram, waterfalls, yoga, cafés and the best sunrise spots.",
    destinationSlug: "rishikesh",
    published: "2026-12-16",
    photo: "bridgeWalk",
    photoAlt: "Walking across a suspension bridge over the Ganga in Rishikesh",
    tags: ["Rishikesh", "Things to do"],
    body: [
      { type: "p", text: "Rishikesh sits where the Ganga leaves the Himalayan foothills and runs out onto the plains. It is a pilgrimage town, a yoga capital and an adventure base all at once, and the best days here mix a little of each. This list is written the way a local friend would show you around: start slow, eat well, and leave time to sit by the river." },
      { type: "h2", text: "By the river" },
      { type: "list", items: [
        "Watch the evening Ganga Aarti. The best known ceremonies are at Triveni Ghat and at Parmarth Niketan near Ram Jhula. Arrive about 30 to 45 minutes before sunset to find a place on the steps.",
        "Walk across Ram Jhula and look around the old Laxman Jhula area. The original Laxman Jhula bridge has been closed for safety for some years, so check locally for the current crossing.",
        "Sit on the white sand at one of the quieter beaches upstream of the bridges in the late afternoon. The water is cold and fast even when it looks calm, so swim only where locals say it is safe.",
        "Take a dip at Triveni Ghat early in the morning, when the town is still waking up.",
      ] },
      { type: "h2", text: "Adventure" },
      { type: "list", items: [
        "Go white-water rafting from Shivpuri or Marine Drive. The season usually runs from about September to June and stops during the monsoon.",
        "Try cliff jumping or body surfing on a guided rafting trip, only with the guide's go-ahead.",
        "Book a bungee jump, giant swing or flying fox at one of the licensed jump zones outside town.",
        "Hike to Neer Garh waterfall, a short walk through the forest from the Laxman Jhula side, with pools that are best after the rains.",
      ] },
      { type: "cta", text: "Planning to raft? Read our full guide to seasons, stretches and safety.", href: "/blog/river-rafting-in-rishikesh", label: "Rafting guide" },
      { type: "h2", text: "Calm and culture" },
      { type: "list", items: [
        "Visit the Beatles Ashram (Chaurasi Kutia), where the band stayed in 1968. Its meditation domes are covered in murals. There is an entry ticket.",
        "Join a drop-in yoga or meditation class. Many ashrams and studios in Tapovan and around Ram Jhula welcome beginners.",
        "Ride up to Kunjapuri Devi temple before dawn for sunrise over the Himalayan peaks on a clear day.",
        "Spend an evening at a kirtan or a sound bath, both common in Tapovan.",
      ] },
      { type: "h2", text: "Food and shopping" },
      { type: "list", items: [
        "Café-hop in Tapovan for river views, fresh bread and long lunches.",
        "Eat a thali at a local bhojanalaya. Rishikesh is a vegetarian town, and food near the ghats is meat-free and usually alcohol-free.",
        "Browse the lanes near the bridges for brass, rudraksha beads, books on yoga and handmade clothes.",
      ] },
      { type: "tip", text: "With a LocalMiles Digital Passport, partner cafés, shops and adventure companies in Rishikesh give you a perk when you show your code. One ₹99 passport covers every trip you take for a year." },
      { type: "h2", text: "Getting around" },
      { type: "p", text: "The town is spread along both banks of the river. Shared autos run between the main areas, and walking is the easiest way to get around Tapovan and the Ram Jhula side. Jolly Grant airport near Dehradun is about an hour's drive away, and Rishikesh and Haridwar both have railway stations." },
      { type: "cta", text: "Find a zero-commission stay close to the river.", href: "/destinations/rishikesh", label: "Stays in Rishikesh" },
    ],
  },
  {
    slug: "river-rafting-in-rishikesh",
    title: "River rafting in Rishikesh: seasons, stretches and safety",
    description: "When to raft the Ganga in Rishikesh, which stretch to choose (Brahmpuri, Shivpuri, Marine Drive), the famous rapids, and how to pick a safe operator.",
    destinationSlug: "rishikesh",
    published: "2026-12-16",
    photo: "rafting",
    photoAlt: "A raft paddling through white water",
    tags: ["Rishikesh", "Adventure"],
    body: [
      { type: "p", text: "Rafting on the Ganga is the reason many people come to Rishikesh. The river is big, cold and green, with rapids that are exciting but forgiving for first-timers on the shorter stretches. Here is what to know before you book." },
      { type: "h2", text: "When to go" },
      { type: "p", text: "Rafting usually opens around September or October once the monsoon floods drop, and runs until about the end of June. It is closed during the monsoon months, when the water is too high and fast. Spring (March to May) brings warm days and the most fun water levels; winter rafting is calmer and the water is very cold, so ask for a wetsuit." },
      { type: "h2", text: "Choosing a stretch" },
      { type: "p", text: "Trips start upstream and finish in Rishikesh. Distances are approximate and operators name the stretches slightly differently." },
      { type: "list", items: [
        "Brahmpuri to Rishikesh, about 9 km: short and gentle, good for families and nervous first-timers.",
        "Shivpuri to Rishikesh, about 16 km: the most popular trip, with well known rapids such as Roller Coaster and Golf Course, and usually a chance to jump in and float.",
        "Marine Drive to Rishikesh, about 25 km: everything on the Shivpuri stretch plus more river, for a half day out.",
        "Kaudiyala to Rishikesh, about 35 km: a full day, for people who already know they love it.",
      ] },
      { type: "h2", text: "Staying safe" },
      { type: "list", items: [
        "Book with a licensed operator that has trained guides, good rafts and a safety kayak on harder stretches.",
        "Always wear the life jacket and helmet you are given, fastened properly, for the whole trip.",
        "Tell the guide if you can't swim. You don't need to be a swimmer, but the guide should know.",
        "Listen to the safety briefing and follow commands on the water. Most problems come from people ignoring them.",
        "Operators set minimum ages and may refuse very young children or anyone unwell. Ask before booking.",
      ] },
      { type: "tip", text: "Wear quick-dry clothes and sandals that strap on, and leave phones and jewellery at the hotel. Bring a change of clothes for the ride back." },
      { type: "h2", text: "Where to stay" },
      { type: "p", text: "Riverside camps around Shivpuri put you right at the start of the most popular stretch, with bonfires and quiet nights. If you'd rather walk to cafés after rafting, stay in Tapovan or near Ram Jhula and take the operator's transfer upstream." },
      { type: "cta", text: "Compare riverside camps and town stays with no booking commission.", href: "/destinations/rishikesh", label: "See stays" },
    ],
  },
  {
    slug: "best-time-to-visit-rishikesh",
    title: "Best time to visit Rishikesh: a month-by-month guide",
    description: "Weather, festivals and rafting season in Rishikesh through the year, so you can choose between cool winter days, warm spring, and the green monsoon.",
    destinationSlug: "rishikesh",
    published: "2026-12-16",
    photo: "mountainsClouds",
    photoAlt: "Mountains rising above the clouds in the Himalayan foothills",
    tags: ["Rishikesh", "Planning"],
    body: [
      { type: "p", text: "There is no bad month to visit Rishikesh, but each season feels very different. The short answer: October to April is the most comfortable, March to June is best for rafting, and July to September is lush, quiet and rainy." },
      { type: "h2", text: "October and November" },
      { type: "p", text: "Clear skies after the rains, pleasant days and cooler evenings. Rafting reopens and the town is busy again. Diwali usually falls in this window, and the ghats glow with lamps." },
      { type: "h2", text: "December to February" },
      { type: "p", text: "Sunny, crisp days and cold nights, which can drop to single digits. Mornings are often misty by the river. It's a lovely time for yoga, walks and café afternoons; pack warm layers and choose a room with hot water and blankets." },
      { type: "h2", text: "March and April" },
      { type: "p", text: "Spring is many people's favourite: warm days, flowering trees and good rafting. The International Yoga Festival is usually held in early March, and Holi brings colour to the streets. Book early around these dates." },
      { type: "h2", text: "May and June" },
      { type: "p", text: "Hot afternoons, but the river is at its most fun for rafting and the water is welcome. Start early, rest in the middle of the day, and head out again for the evening aarti." },
      { type: "h2", text: "July to September" },
      { type: "p", text: "The monsoon turns the hills green and the river brown and powerful. Rafting is closed, and landslides can block mountain roads further up, so keep plans flexible. It's quiet, with good room rates, and the waterfalls are at their best." },
      { type: "tip", text: "Whenever you come, the evening Ganga Aarti runs every day of the year. It's the one thing we'd never skip." },
      { type: "cta", text: "Ready to pick dates? See what's free in Rishikesh.", href: "/hotels?destination=rishikesh", label: "Check stays" },
    ],
  },
  {
    slug: "where-to-stay-in-rishikesh",
    title: "Where to stay in Rishikesh: Tapovan, Ram Jhula, Laxman Jhula or Shivpuri?",
    description: "A plain-English comparison of Rishikesh's main areas to stay in, for cafés and yoga, temples and aarti, quiet river camps, or easy transport.",
    destinationSlug: "rishikesh",
    published: "2026-12-16",
    photo: "tentView",
    photoAlt: "A tent looking out over hills at sunset",
    tags: ["Rishikesh", "Where to stay"],
    body: [
      { type: "p", text: "Rishikesh is small, but the area you choose shapes your trip: busy and social, spiritual and traditional, or quiet by the river. Here's how they compare." },
      { type: "h2", text: "Tapovan: cafés, yoga and travellers" },
      { type: "p", text: "Up the hill from the Laxman Jhula area, Tapovan is where most yoga schools and river-view cafés are. It's lively, walkable and good for meeting other travellers. Expect some road noise near the main street; rooms a few lanes back are quieter." },
      { type: "h2", text: "Laxman Jhula area: temples and markets" },
      { type: "p", text: "The lanes around the old bridge are full of temples, shops and small cafés, with views across the river. It's atmospheric and busy, close to Tapovan on foot." },
      { type: "h2", text: "Ram Jhula and Swarg Ashram: ashrams and aarti" },
      { type: "p", text: "The east bank around Ram Jhula is home to large ashrams, including Parmarth Niketan with its riverside aarti. The pedestrian area is calm, vegetarian and traditional. A good choice if the spiritual side of Rishikesh is why you're here." },
      { type: "h2", text: "Shivpuri: riverside camps" },
      { type: "p", text: "About half an hour upstream, Shivpuri is where the popular rafting trips start. Stays here are mostly tented camps and lodges by the water, with bonfires and starry nights. You'll need a taxi into town." },
      { type: "h2", text: "Near Triveni Ghat and the main town" },
      { type: "p", text: "Closer to the bus and railway stations, with easy transport and the Triveni Ghat aarti nearby. Practical for short stays or late arrivals, though less scenic." },
      { type: "tip", text: "On LocalMiles you pay the hotel directly with zero booking commission, and every booking comes with a Digital Passport for perks at local places nearby." },
      { type: "cta", text: "Browse stays by area in Rishikesh.", href: "/destinations/rishikesh", label: "Rishikesh stays" },
    ],
  },
  {
    slug: "how-the-localmiles-digital-passport-works",
    title: "How the LocalMiles Digital Passport works",
    description: "Book a zero-commission stay, unlock your Digital Passport for ₹99 a year, and get perks at local cafés, shops and adventures. Here's how it works.",
    published: "2026-12-16",
    photo: "coffeeCups",
    photoAlt: "Coffee cups on a café table",
    tags: ["LocalMiles", "How it works"],
    body: [
      { type: "p", text: "LocalMiles was started to make travel better for both sides of the counter: travellers get a better trip, and the small hotels, cafés and shops that make a town special keep more of what they earn." },
      { type: "h2", text: "1. Book with zero commission" },
      { type: "p", text: "Hotels on LocalMiles pay no booking commission, so the price you see goes to the hotel. You pay them directly when you arrive." },
      { type: "h2", text: "2. Get your passport code" },
      { type: "p", text: "Every confirmed booking comes with an 8-character code. It's your booking reference at check-in, and your Digital Passport in town." },
      { type: "h2", text: "3. Unlock it once for the year" },
      { type: "p", text: "Unlock the passport for ₹99. That covers every trip that starts in the next 12 months, so the next one is already included." },
      { type: "h2", text: "4. Show it at local places" },
      { type: "p", text: "Partner cafés, restaurants, shops and adventure companies near your stay give you a perk: a discount, a free chai, a better price. Show the QR code or read out your code before you order. The passport works from check-in to check-out." },
      { type: "tip", text: "Save the passport to your phone's home screen from the passport page. It opens in one tap and works without signal." },
      { type: "cta", text: "Run a café, shop or stay? Join LocalMiles for free.", href: "/signup/vendor", label: "List your business" },
    ],
  },
];

export const getPost = (slug: string) => posts.find((p) => p.slug === slug);
export const postsNewestFirst = () => [...posts].sort((a, b) => (b.updated ?? b.published).localeCompare(a.updated ?? a.published));
