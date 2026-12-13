import type { Interest, Slot } from "@/lib/tripPlanner";

/**
 * Things to see and do in each destination, used by the trip builder and the
 * destination pages. Compiled from public travel guides and official tourism
 * pages (cross-checked across several sources) and written in our own words.
 * Hours change often, so we only state closures that are officially published.
 */
export interface Attraction {
  id: string;
  destinationSlug: string;
  name: string;
  area: string;
  about: string;
  interest: Interest;
  /** Best times of day, in order of preference. */
  slots: Slot[];
  duration: string;
  free?: boolean;
  /** Weekdays it is closed (0 = Sunday). */
  closed?: number[];
  /** Takes most of a day (morning and afternoon). */
  dayTrip?: boolean;
  /** A partner whose passport perk covers this, so we don't list it twice. */
  coveredBy?: string;
  tip?: string;
}

export const attractions: Attraction[] = [
  // ── Rishikesh ─────────────────────────────────────
  { id: "rsk-aarti", destinationSlug: "rishikesh", name: "Ganga Aarti at Triveni Ghat", area: "Triveni Ghat", about: "Lamps, chants and bells at the river’s edge as the sun goes down. The town’s best-loved ritual.", interest: "culture", slots: ["Evening"], duration: "1 hr", free: true, tip: "Arrive 30 minutes early for a spot on the steps." },
  { id: "rsk-beatles", destinationSlug: "rishikesh", name: "The Beatles Ashram", area: "Swarg Ashram", about: "The overgrown ashram where the Beatles stayed in 1968, now covered in murals and meditation domes.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "1.5 hrs" },
  { id: "rsk-laxman", destinationSlug: "rishikesh", name: "Laxman Jhula & Ram Jhula walk", area: "Laxman Jhula", about: "Cross the iron suspension bridges and wander the riverside lanes of temples, ashrams and stalls between them.", interest: "culture", slots: ["Afternoon", "Morning"], duration: "2 hrs", free: true },
  { id: "rsk-rafting", destinationSlug: "rishikesh", name: "White-water rafting from Shivpuri", area: "Shivpuri", about: "Grade III–IV rapids on the Ganga with a guided crew. The reason many people come.", interest: "adventure", slots: ["Morning"], duration: "3–4 hrs", coveredBy: "ganga-rapids-adventures" },
  { id: "rsk-neergarh", destinationSlug: "rishikesh", name: "Neer Garh waterfall trail", area: "Neer Garh", about: "A short forest climb to a series of cool pools. A good half-day without a guide.", interest: "adventure", slots: ["Morning", "Afternoon"], duration: "2–3 hrs" },
  { id: "rsk-kunjapuri", destinationSlug: "rishikesh", name: "Sunrise at Kunjapuri Temple", area: "Kunjapuri", about: "A hilltop temple with a wide view of the Himalayan peaks as the sun comes up.", interest: "culture", slots: ["Morning"], duration: "3 hrs incl. drive", free: true, tip: "Leave by 5 AM to catch sunrise." },
  { id: "rsk-neelkanth", destinationSlug: "rishikesh", name: "Neelkanth Mahadev Temple", area: "Neelkanth", about: "A revered Shiva temple in the forested hills, reached by a winding drive or an old pilgrim trail.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "4 hrs incl. drive", free: true },
  { id: "rsk-yoga", destinationSlug: "rishikesh", name: "Drop-in yoga class", area: "Tapovan", about: "The ‘yoga capital’ has open classes most mornings. Try one at an ashram or studio.", interest: "relaxed", slots: ["Morning"], duration: "1.5 hrs" },
  { id: "rsk-rajaji", destinationSlug: "rishikesh", name: "Rajaji National Park safari", area: "Chilla", about: "Jeep safari through sal forest for elephants, deer and hundreds of bird species.", interest: "adventure", slots: ["Morning", "Afternoon"], duration: "3 hrs", tip: "The park usually closes during the monsoon months." },
  { id: "rsk-cafes", destinationSlug: "rishikesh", name: "Café hopping in Tapovan", area: "Tapovan", about: "Rooftop cafés with river views, bakeries and long lunches. Tapovan’s favourite pastime.", interest: "food", slots: ["Afternoon"], duration: "2 hrs", coveredBy: "tapovan-bean-house" },

  // ── Goa ───────────────────────────────────────────
  { id: "goa-bomjesus", destinationSlug: "goa", name: "Old Goa churches", area: "Old Goa", about: "The Basilica of Bom Jesus and Sé Cathedral, part of a UNESCO World Heritage site from Portuguese times.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "2–3 hrs", free: true },
  { id: "goa-fontainhas", destinationSlug: "goa", name: "Fontainhas Latin Quarter walk", area: "Panjim", about: "Narrow lanes of yellow, blue and ochre houses with tiled roofs and tiny bakeries.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "2 hrs", free: true },
  { id: "goa-aguada", destinationSlug: "goa", name: "Fort Aguada", area: "Candolim", about: "A 17th-century Portuguese fort and lighthouse above the sea.", interest: "culture", slots: ["Afternoon", "Morning"], duration: "1.5 hrs" },
  { id: "goa-chapora", destinationSlug: "goa", name: "Sunset at Chapora Fort", area: "Vagator", about: "Ruined ramparts with a sweeping view over Vagator beach and the river mouth.", interest: "relaxed", slots: ["Evening"], duration: "1.5 hrs", free: true },
  { id: "goa-anjuna", destinationSlug: "goa", name: "Anjuna flea market", area: "Anjuna", about: "Wednesday market of clothes, jewellery, spices and live music by the beach.", interest: "shopping", slots: ["Afternoon"], duration: "2–3 hrs", closed: [0, 1, 2, 4, 5, 6], free: true },
  { id: "goa-nightmarket", destinationSlug: "goa", name: "Saturday night market, Arpora", area: "Arpora", about: "Food stalls, crafts and a stage, every Saturday evening in season.", interest: "shopping", slots: ["Evening"], duration: "2–3 hrs", closed: [0, 1, 2, 3, 4, 5] },
  { id: "goa-palolem", destinationSlug: "goa", name: "Palolem beach & kayaking", area: "Palolem", about: "A calm crescent bay in the south, good for swimming and paddling out to the rocks.", interest: "relaxed", slots: ["Morning", "Afternoon"], duration: "Half day", free: true },
  { id: "goa-baga", destinationSlug: "goa", name: "Water sports at Baga", area: "Baga", about: "Parasailing, jet skis and banana rides on North Goa’s busiest beach.", interest: "adventure", slots: ["Morning", "Afternoon"], duration: "2 hrs" },
  { id: "goa-dudhsagar", destinationSlug: "goa", name: "Dudhsagar Falls day trip", area: "Mollem", about: "A four-tiered waterfall in the Western Ghats, reached by jeep through the national park.", interest: "adventure", slots: ["Morning"], duration: "Full day", dayTrip: true, tip: "Jeep access is usually closed in the monsoon." },
  { id: "goa-spice", destinationSlug: "goa", name: "Spice plantation tour", area: "Ponda", about: "A guided walk through pepper, cardamom and cashew, usually with a Goan lunch.", interest: "food", slots: ["Morning"], duration: "3 hrs" },

  // ── Jaipur ────────────────────────────────────────
  { id: "jai-amber", destinationSlug: "jaipur", name: "Amber Fort", area: "Amer", about: "A honey-coloured hill fort of mirrored halls and courtyards above Maota Lake.", interest: "culture", slots: ["Morning"], duration: "3 hrs", tip: "Go early to beat the heat and the crowds." },
  { id: "jai-jaigarh", destinationSlug: "jaipur", name: "Jaigarh Fort", area: "Amer", about: "The fort above Amber, home to the Jaivana cannon and long views of the Aravallis.", interest: "culture", slots: ["Afternoon", "Morning"], duration: "1.5 hrs" },
  { id: "jai-hawa", destinationSlug: "jaipur", name: "Hawa Mahal", area: "Old City", about: "The famous honeycomb façade with 953 small windows, built so royal women could watch the street.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "1 hr" },
  { id: "jai-city", destinationSlug: "jaipur", name: "City Palace", area: "Old City", about: "Still partly home to the royal family, with museums of textiles, arms and the colourful Peacock Gate.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "2 hrs" },
  { id: "jai-jantar", destinationSlug: "jaipur", name: "Jantar Mantar", area: "Old City", about: "An 18th-century observatory of giant stone instruments, including a huge sundial. UNESCO-listed.", interest: "culture", slots: ["Afternoon", "Morning"], duration: "1 hr" },
  { id: "jai-albert", destinationSlug: "jaipur", name: "Albert Hall Museum", area: "Ram Niwas Garden", about: "Indo-Saracenic museum with an Egyptian mummy and decorative arts. Lit up beautifully at night.", interest: "culture", slots: ["Afternoon", "Evening"], duration: "1.5 hrs" },
  { id: "jai-nahargarh", destinationSlug: "jaipur", name: "Sunset at Nahargarh Fort", area: "Nahargarh", about: "The ridge-top fort where the whole pink city glows at dusk.", interest: "relaxed", slots: ["Evening"], duration: "2 hrs", coveredBy: "nahargarh-view-rooftop" },
  { id: "jai-bazaars", destinationSlug: "jaipur", name: "Johari & Bapu Bazaar", area: "Johari Bazaar", about: "Gems, silver, block prints and mojaris in the old city’s busiest markets.", interest: "shopping", slots: ["Afternoon", "Evening"], duration: "2 hrs", coveredBy: "johari-block-prints" },
  { id: "jai-patrika", destinationSlug: "jaipur", name: "Patrika Gate", area: "Jawahar Circle", about: "A painted gateway in every colour imaginable. A favourite photo stop.", interest: "culture", slots: ["Morning", "Evening"], duration: "45 min", free: true },
  { id: "jai-bagru", destinationSlug: "jaipur", name: "Block printing in Bagru", area: "Bagru", about: "A village of hand block printers where you can try printing your own fabric.", interest: "shopping", slots: ["Morning"], duration: "3 hrs" },

  // ── Alleppey ──────────────────────────────────────
  { id: "alp-houseboat", destinationSlug: "alleppey", name: "Houseboat cruise on Vembanad Lake", area: "Punnamada", about: "Drift past paddy fields, villages and coconut groves on a traditional kettuvallam.", interest: "relaxed", slots: ["Afternoon", "Morning"], duration: "3–4 hrs (or overnight)" },
  { id: "alp-canoe", destinationSlug: "alleppey", name: "Canoe or kayak through narrow canals", area: "Kainakary", about: "Small boats slip into village waterways the big houseboats can’t reach.", interest: "adventure", slots: ["Morning"], duration: "2–3 hrs", coveredBy: "backwater-kayak-collective" },
  { id: "alp-beach", destinationSlug: "alleppey", name: "Alleppey Beach & old pier", area: "Alleppey town", about: "A long sandy beach with the ruins of a 150-year-old pier. Lovely at sunset.", interest: "relaxed", slots: ["Evening"], duration: "1.5 hrs", free: true },
  { id: "alp-lighthouse", destinationSlug: "alleppey", name: "Alleppey Lighthouse", area: "Alleppey town", about: "Climb the spiral stairs for a view over the coast and the town’s canals.", interest: "culture", slots: ["Afternoon", "Morning"], duration: "45 min" },
  { id: "alp-marari", destinationSlug: "alleppey", name: "Marari Beach", area: "Mararikulam", about: "A quiet fishing-village beach a short drive north, with hardly any crowds.", interest: "relaxed", slots: ["Afternoon", "Morning"], duration: "Half day", free: true },
  { id: "alp-krishnapuram", destinationSlug: "alleppey", name: "Krishnapuram Palace", area: "Kayamkulam", about: "An 18th-century Kerala palace with gabled roofs and a huge Gajendra Moksham mural.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "1.5 hrs + drive" },
  { id: "alp-ambalappuzha", destinationSlug: "alleppey", name: "Ambalappuzha Sri Krishna Temple", area: "Ambalappuzha", about: "A classic Kerala temple known for its sweet rice payasam offering.", interest: "culture", slots: ["Morning", "Evening"], duration: "1 hr", free: true, tip: "Traditional dress code applies inside." },
  { id: "alp-kuttanad", destinationSlug: "alleppey", name: "Kuttanad paddy fields", area: "Kuttanad", about: "Farmland below sea level, where rice grows behind dykes. Best seen by cycle or boat.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "2 hrs", free: true },
  { id: "alp-toddy", destinationSlug: "alleppey", name: "Kerala meal at a toddy shop", area: "Alleppey town", about: "Spicy fish curry, tapioca and karimeen at a local toddy shop. A real taste of the backwaters.", interest: "food", slots: ["Afternoon", "Evening"], duration: "1.5 hrs", coveredBy: "kuttanad-kitchen" },

  // ── Manali ────────────────────────────────────────
  { id: "man-hadimba", destinationSlug: "manali", name: "Hadimba Devi Temple", area: "Dhungri", about: "A 16th-century wooden temple with carved doors, standing in a cedar forest.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "1 hr", free: true, tip: "Go early; it gets crowded by late morning in peak season." },
  { id: "man-oldmanali", destinationSlug: "manali", name: "Old Manali village & cafés", area: "Old Manali", about: "Stone-and-wood houses, apple orchards and laid-back cafés above the Manalsu stream.", interest: "food", slots: ["Afternoon", "Evening"], duration: "2–3 hrs" },
  { id: "man-mall", destinationSlug: "manali", name: "Mall Road evening stroll", area: "Mall Road", about: "The town’s busy centre for shawls, street food and people-watching.", interest: "shopping", slots: ["Evening"], duration: "1.5 hrs", free: true },
  { id: "man-vashisht", destinationSlug: "manali", name: "Vashisht hot springs & temple", area: "Vashisht", about: "Natural sulphur springs beside an old stone temple across the river.", interest: "relaxed", slots: ["Morning", "Afternoon"], duration: "1.5 hrs", free: true },
  { id: "man-jogini", destinationSlug: "manali", name: "Jogini Falls hike", area: "Vashisht", about: "An easy walk through orchards and pine to a tall waterfall.", interest: "adventure", slots: ["Morning"], duration: "3 hrs" },
  { id: "man-solang", destinationSlug: "manali", name: "Solang Valley", area: "Solang Valley", about: "Meadows for paragliding and zorbing in summer, and skiing and snow play in winter.", interest: "adventure", slots: ["Morning", "Afternoon"], duration: "Half day", coveredBy: "solang-sky-flyers" },
  { id: "man-rohtang", destinationSlug: "manali", name: "Atal Tunnel & Rohtang Pass", area: "Rohtang", about: "A high Himalayan pass with snow for much of the year, reached through the Atal Tunnel road.", interest: "adventure", slots: ["Morning"], duration: "Full day", dayTrip: true, tip: "Rohtang needs an online vehicle permit and usually closes in winter." },
  { id: "man-manikaran", destinationSlug: "manali", name: "Manikaran Sahib day trip", area: "Parvati Valley", about: "A gurudwara and temple town on hot springs, about 80 km away in the Parvati Valley.", interest: "culture", slots: ["Morning"], duration: "Full day", dayTrip: true },
  { id: "man-rafting", destinationSlug: "manali", name: "Rafting on the Beas", area: "Pirdi", about: "A shorter, gentler rafting run on the Beas river near Kullu.", interest: "adventure", slots: ["Morning", "Afternoon"], duration: "2 hrs" },
  { id: "man-weaves", destinationSlug: "manali", name: "Kullu shawl weavers", area: "Mall Road", about: "Watch handloom weaving and pick up a patterned Kullu shawl or cap.", interest: "shopping", slots: ["Afternoon"], duration: "1 hr", coveredBy: "himachali-weaves" },

  // ── Agra ──────────────────────────────────────────
  { id: "agr-taj", destinationSlug: "agra", name: "Taj Mahal at sunrise", area: "Taj Ganj", about: "The marble mausoleum in the soft early light, before the crowds.", interest: "culture", slots: ["Morning"], duration: "3 hrs", closed: [5], tip: "Closed on Fridays. Gates open about 30 minutes before sunrise." },
  { id: "agr-fort", destinationSlug: "agra", name: "Agra Fort", area: "Agra Fort", about: "A red sandstone fortress-palace where Shah Jahan spent his last years looking out at the Taj.", interest: "culture", slots: ["Afternoon", "Morning"], duration: "2 hrs" },
  { id: "agr-mehtab", destinationSlug: "agra", name: "Sunset at Mehtab Bagh", area: "Near Mehtab Bagh", about: "Gardens across the Yamuna with a straight-on view of the Taj. Good even on Fridays.", interest: "relaxed", slots: ["Evening"], duration: "1.5 hrs" },
  { id: "agr-babytaj", destinationSlug: "agra", name: "Itimad-ud-Daulah (‘Baby Taj’)", area: "Yamuna east bank", about: "A small, intricately inlaid tomb often called the draft for the Taj Mahal.", interest: "culture", slots: ["Afternoon", "Morning"], duration: "1 hr" },
  { id: "agr-fatehpur", destinationSlug: "agra", name: "Fatehpur Sikri", area: "Fatehpur Sikri", about: "Akbar’s abandoned red-stone capital, an hour from Agra, with the vast Buland Darwaza gate.", interest: "culture", slots: ["Morning"], duration: "Half day + drive" },
  { id: "agr-akbar", destinationSlug: "agra", name: "Akbar’s Tomb, Sikandra", area: "Sikandra", about: "A grand garden tomb where deer and peacocks roam the lawns.", interest: "culture", slots: ["Afternoon"], duration: "1.5 hrs" },
  { id: "agr-kinari", destinationSlug: "agra", name: "Kinari Bazaar & petha shops", area: "Kinari Bazaar", about: "The old market for wedding finery, spices and Agra’s famous petha sweets.", interest: "shopping", slots: ["Evening", "Afternoon"], duration: "1.5 hrs" },
  { id: "agr-inlay", destinationSlug: "agra", name: "Marble inlay workshop", area: "Taj Ganj", about: "See craftsmen set semi-precious stones into marble, the same pietra dura art as the Taj.", interest: "shopping", slots: ["Afternoon"], duration: "1 hr", coveredBy: "kinari-marble-inlay" },

  // ── Amritsar ──────────────────────────────────────
  { id: "amr-golden", destinationSlug: "amritsar", name: "Golden Temple (Harmandir Sahib)", area: "Heritage Street", about: "The gilded shrine on its sacred pool, open around the clock to everyone.", interest: "culture", slots: ["Evening", "Morning"], duration: "2 hrs", free: true, tip: "Cover your head and remove shoes. Night visits are especially beautiful." },
  { id: "amr-langar", destinationSlug: "amritsar", name: "Langar at the Golden Temple", area: "Heritage Street", about: "Sit with thousands of others for a free community meal served by volunteers.", interest: "food", slots: ["Afternoon", "Morning"], duration: "1 hr", free: true },
  { id: "amr-jallianwala", destinationSlug: "amritsar", name: "Jallianwala Bagh", area: "Heritage Street", about: "The memorial garden to the 1919 massacre, with bullet marks still in the walls.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "1 hr", free: true },
  { id: "amr-partition", destinationSlug: "amritsar", name: "Partition Museum", area: "Town Hall", about: "Personal stories, letters and objects from the 1947 partition. Moving and well curated.", interest: "culture", slots: ["Afternoon", "Morning"], duration: "1.5 hrs" },
  { id: "amr-wagah", destinationSlug: "amritsar", name: "Attari–Wagah border ceremony", area: "Attari", about: "The daily flag-lowering ceremony at the border, full of drums, high kicks and crowds cheering.", interest: "culture", slots: ["Afternoon"], duration: "4 hrs incl. drive", free: true, tip: "It starts late afternoon and the time shifts with the season. Leave Amritsar by about 2:30 PM." },
  { id: "amr-gobindgarh", destinationSlug: "amritsar", name: "Gobindgarh Fort", area: "Gobindgarh", about: "A restored 18th-century fort with museums and an evening light-and-sound show.", interest: "culture", slots: ["Evening", "Afternoon"], duration: "2 hrs" },
  { id: "amr-durgiana", destinationSlug: "amritsar", name: "Durgiana Temple", area: "Lohgarh", about: "A Hindu temple set in a lake, built in the style of the Golden Temple.", interest: "culture", slots: ["Morning", "Evening"], duration: "45 min", free: true },
  { id: "amr-kulcha", destinationSlug: "amritsar", name: "Amritsari kulcha breakfast", area: "Lawrence Road", about: "Crisp stuffed kulchas with chole and butter, the city’s signature breakfast.", interest: "food", slots: ["Morning"], duration: "1 hr", coveredBy: "lawrence-road-kulcha-house" },
  { id: "amr-hall", destinationSlug: "amritsar", name: "Hall Bazaar shopping", area: "Hall Bazaar", about: "Phulkari embroidery, juttis and dry fruit in the old city’s main market.", interest: "shopping", slots: ["Afternoon", "Evening"], duration: "1.5 hrs", coveredBy: "hall-bazaar-phulkari" },

  // ── Shimla ────────────────────────────────────────
  { id: "shm-ridge", destinationSlug: "shimla", name: "The Ridge & Mall Road", area: "The Mall", about: "The open square and promenade at the heart of town, with mountain views and colonial buildings.", interest: "relaxed", slots: ["Evening", "Afternoon"], duration: "2 hrs", free: true },
  { id: "shm-christ", destinationSlug: "shimla", name: "Christ Church", area: "The Ridge", about: "A neo-Gothic church from the 1850s with stained-glass windows, a landmark on the Ridge.", interest: "culture", slots: ["Afternoon", "Morning"], duration: "30 min", free: true },
  { id: "shm-jakhoo", destinationSlug: "shimla", name: "Jakhoo Temple", area: "Jakhoo Hill", about: "Shimla’s highest point, with a giant Hanuman statue. Walk up through the cedars or take the ropeway.", interest: "adventure", slots: ["Morning"], duration: "2 hrs", tip: "Keep food and glasses out of reach of the monkeys." },
  { id: "shm-viceregal", destinationSlug: "shimla", name: "Viceregal Lodge", area: "Observatory Hill", about: "The former summer seat of the British viceroys, now an institute with guided tours and lawns.", interest: "culture", slots: ["Morning", "Afternoon"], duration: "1.5 hrs" },
  { id: "shm-toytrain", destinationSlug: "shimla", name: "Kalka–Shimla toy train ride", area: "Shimla station", about: "A UNESCO-listed mountain railway of tunnels and bridges. Even a short stretch is fun.", interest: "relaxed", slots: ["Morning", "Afternoon"], duration: "2–3 hrs" },
  { id: "shm-kufri", destinationSlug: "shimla", name: "Kufri & Mahasu Peak", area: "Kufri", about: "Pine slopes about an hour away, with snow in winter and pony rides up to Mahasu Peak.", interest: "adventure", slots: ["Morning", "Afternoon"], duration: "Half day", coveredBy: "kufri-pine-trails" },
  { id: "shm-naldehra", destinationSlug: "shimla", name: "Naldehra meadows", area: "Naldehra", about: "Deodar forest and rolling meadows around one of India’s oldest golf courses.", interest: "relaxed", slots: ["Afternoon", "Morning"], duration: "Half day" },
  { id: "shm-lakkar", destinationSlug: "shimla", name: "Lakkar Bazaar", area: "The Ridge", about: "A lane of wooden handicrafts, walking sticks and souvenirs just off the Ridge.", interest: "shopping", slots: ["Afternoon", "Evening"], duration: "1 hr", free: true },
];

export function attractionsFor(destinationSlug: string) {
  return attractions.filter((a) => a.destinationSlug === destinationSlug);
}
