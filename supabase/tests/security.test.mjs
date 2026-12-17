// Runs the BeyondTravel migration in PGlite with a stubbed Supabase auth layer, then checks the security rules.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "node:fs";

const db = new PGlite({ extensions: { pgcrypto } });
// Applies every migration in order.
const dir = new URL("../migrations/", import.meta.url);
const migration = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  create schema extensions; grant usage on schema extensions to anon, authenticated;
  create schema auth;
  grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key, email text, phone text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant execute on function auth.uid() to anon, authenticated;
`);
await db.exec(migration);
console.log("migration applied");

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`); };
const as = async (id) => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${id ?? ""}', false); set role ${id ? "authenticated" : "anon"};`);
};
const owner = () => db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
const q = async (sql, params) => (await db.query(sql, params)).rows;
const throws = async (sql, params) => { try { await db.query(sql, params); return null; } catch (e) { return e.message; } };

const ids = {};
async function signUp(name, meta) {
  const id = crypto.randomUUID();
  ids[name] = id;
  await owner();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${name}@test.dev`, JSON.stringify(meta)]);
  return id;
}

await signUp("admin", { role: "customer" });
await signUp("hotel", { role: "vendor", track: "stays", full_name: "Hotel Owner" });
await signUp("cafe", { role: "vendor", track: "business" });
await signUp("cafe2", { role: "vendor", track: "business" });
await signUp("riya", { role: "customer", full_name: "Riya Sharma" });
await signUp("mallory", { role: "admin" }); // tries to self-assign admin
await owner();
await db.exec(`update profiles set role = 'admin' where id = '${ids.admin}'`);
await db.exec(`insert into destinations (slug, name, region, is_launched) values ('rishikesh', 'Rishikesh', 'Uttarakhand', true), ('goa', 'Goa', 'Goa', false)`);
await db.exec(`insert into geo_zones (name, destination_slug, center_lat, center_lng, radius_m, max_vendor_radius_m) values ('Tapovan', 'rishikesh', 30.128, 78.322, 1200, 800)`);
const [{ id: zoneId }] = await q(`select id from geo_zones limit 1`);

ok("self-assigned admin becomes customer", (await q(`select role from profiles where id = $1`, [ids.mallory]))[0].role === "customer");

// Profiles
await as(ids.riya);
ok("traveller can't make self admin", !!(await throws(`update profiles set role = 'admin' where id = $1`, [ids.riya])));
ok("traveller sees only own profile", (await q(`select id from profiles`)).length === 1);

// Hotel vendor
await as(ids.hotel);
await q(`insert into properties (owner_id, slug, name, type, destination_slug, status, lat, lng) values ($1, 'ganga-terrace', 'Ganga Terrace', 'Hotel', 'rishikesh', 'live', 30.1302, 78.3205)`, [ids.hotel]);
const [prop] = await q(`select * from properties`);
ok("new property forced to in_review", prop.status === "in_review");
ok("owner can't make own property live", !!(await throws(`update properties set status = 'live'`)));
await q(`insert into room_types (property_id, name, sleeps, base_price, units) values ($1, 'River room', 2, 4000, 1)`, [prop.id]);
const [room] = await q(`select * from room_types`);
await q(`insert into room_rates (room_type_id, day, price) values ($1, current_date + 1, 9000)`, [room.id]);

await as(ids.riya);
ok("in-review property hidden from travellers", (await q(`select id from properties`)).length === 0);
ok("can't book unpublished property", !!(await throws(`select create_booking($1, current_date, current_date + 1, 2, 'Riya', null, '999')`, [room.id])));

await as(ids.admin);
await q(`update properties set status = 'live' where id = $1`, [prop.id]);

await as(ids.cafe);
ok("business vendor can't create a property", !!(await throws(`insert into properties (owner_id, slug, name, type, destination_slug) values ($1, 'x', 'x', 'Hotel', 'rishikesh')`, [ids.cafe])));

// Booking
await as(ids.riya);
const [booking] = await q(`select * from create_booking($1, current_date, current_date + 2, 2, 'Riya Sharma', 'riya@test.dev', '9999999999')`, [room.id]);
ok("booking created with passport code", /^[A-Z0-9]{8}$/.test(booking.passport_code) && /[A-Z]/.test(booking.passport_code) && /\d/.test(booking.passport_code), booking.passport_code);
// night 1: 4000 + 12% = 480; night 2: 9000 + 18% = 1620
ok("server-side price with per-night GST", booking.room_total === 13000 && booking.taxes === 2100 && booking.total === 15100, `${booking.room_total}+${booking.taxes}`);
ok("sold out when no rooms left", !!(await throws(`select create_booking($1, current_date + 1, current_date + 3, 1, 'Riya', null, '999')`, [room.id])));
ok("too many guests rejected", !!(await throws(`select create_booking($1, current_date + 5, current_date + 6, 3, 'Riya', null, '999')`, [room.id])));
ok("can't insert booking directly", !!(await throws(`insert into bookings (passport_code, customer_id, property_id, room_type_id, check_in, check_out, guests, nights, room_total, taxes, total, guest_name, guest_phone) values ('AAAA2222', $1, $2, $3, current_date, current_date + 1, 1, 1, 1, 0, 1, 'x', '1')`, [ids.riya, prop.id, room.id])));

await as(ids.mallory);
ok("other traveller can't see the booking", (await q(`select id from bookings`)).length === 0);
await as(ids.cafe);
ok("business vendor can't see bookings", (await q(`select id from bookings`)).length === 0);
await as(ids.hotel);
ok("hotel sees its booking", (await q(`select id from bookings`)).length === 1);
ok("hotel can't change booking price", !!(await throws(`update bookings set total = 1`)));
ok("hotel vendor can't book", !!(await throws(`select create_booking($1, current_date + 10, current_date + 11, 1, 'x', null, '1')`, [room.id])));

await as(null);
const [pub] = await q(`select * from lookup_passport($1)`, [booking.passport_code.toLowerCase()]);
ok("public passport lookup works, no guest details", pub && pub.status === "active" && !("guest_name" in pub), JSON.stringify(pub));
ok("anon can't call create_booking", !!(await throws(`select create_booking($1, current_date + 10, current_date + 11, 1, 'x', null, '1')`, [room.id])));
ok("anon can't call generate_passport_code", !!(await throws(`select generate_passport_code()`)));

// Memberships (0006): Riya paid ₹99, so her passport is unlocked.
await owner();
await q(`insert into memberships (customer_id, email, until, amount, method, payment_ref) values ($1, 'riya@test.dev', current_date + 365, 99, 'upi', 'pay_test_1')`, [ids.riya]);
await as(ids.riya);
ok("traveller sees own membership", (await q(`select id from memberships`)).length === 1);
ok("traveller can't create a membership", !!(await throws(`insert into memberships (customer_id, email, until, amount, method) values ($1, 'riya@test.dev', current_date + 999, 0, 'upi')`, [ids.riya])));
ok("traveller can't extend a membership", (await q(`update memberships set until = current_date + 999 returning id`)).length === 0);
await as(ids.mallory);
ok("other traveller can't see the membership", (await q(`select id from memberships`)).length === 0);
await as(null);
ok("public can't see memberships", (await q(`select id from memberships`)).length === 0);

// Businesses & offers
await as(ids.cafe);
await q(`insert into businesses (owner_id, slug, name, type, destination_slug, status, lat, lng) values ($1, 'vjs-cafe', 'VJs Cafe', 'Café', 'rishikesh', 'live', 1, 1)`, [ids.cafe]);
const [biz] = await q(`select * from businesses`);
ok("new business in_review with no public pin", biz.status === "in_review" && biz.lat === null);
await q(`insert into offers (business_id, kind, title, min_bill, valid_from, valid_until, platform_eligible, combinable) values ($1, 'percent', '10% off bills above ₹1,500', 1500, current_date, current_date + 180, false, true)`, [biz.id]);
await q(`insert into offers (business_id, kind, title, valid_from, valid_until, per_passport_limit, combinable) values ($1, 'complimentary', '1 free lemon tea', current_date, current_date + 180, 1, true)`, [biz.id]);
const offers = await q(`select * from offers order by created_at, title`);
const pct = offers.find((o) => o.kind === "percent"), tea = offers.find((o) => o.kind === "complimentary");
ok("vendor can't mark own offer eligible flag", pct.platform_eligible === true && !!(await throws(`update offers set platform_eligible = false where id = $1`, [pct.id])));
ok("radius above zone cap rejected", !!(await throws(`update businesses set zone_ids = array[$1::uuid], radius_m = 1500`, [zoneId])));
await q(`update businesses set zone_ids = array[$1::uuid], radius_m = 300`, [zoneId]);
await q(`insert into business_locations (business_id, submitted_lat, submitted_lng, status) values ($1, 30.1276, 78.3238, 'approved')`, [biz.id]);
ok("submitted location forced to pending", (await q(`select status from business_locations`))[0].status === "pending");
ok("vendor can't set own public pin", !!(await throws(`update businesses set lat = 30, lng = 78`)));

await as(null);
ok("in-review business hidden from public", (await q(`select id from businesses`)).length === 0);
ok("submitted pins hidden from public", (await q(`select * from business_locations`)).length === 0);

await as(ids.admin);
await q(`update businesses set status = 'live' where id = $1`, [biz.id]);
await q(`select review_location($1, true, 'Looks right')`, [biz.id]);
const [approved] = await q(`select lat, lng from businesses where id = $1`, [biz.id]);
ok("admin approval publishes the pin", approved.lat === 30.1276);

await as(ids.cafe2);
await q(`insert into businesses (owner_id, slug, name, type, destination_slug) values ($1, 'other', 'Other Cafe', 'Café', 'rishikesh')`, [ids.cafe2]);
ok("other vendor can't see VJs submitted location", (await q(`select * from business_locations`)).length === 0);
ok("other vendor can't edit VJs offers", (await q(`update offers set title = 'hacked' where business_id = $1 returning id`, [biz.id])).length === 0);
ok("other vendor can't redeem VJs offer", !!(await throws(`select redeem_offer($1, $2)`, [booking.passport_code, tea.id])));
ok("unapproved business can't verify passports", !!(await throws(`select verify_passport($1)`, [booking.passport_code])));
await as(ids.admin);
await q(`update businesses set status = 'live' where owner_id = $1`, [ids.cafe2]);
await as(ids.cafe2);
const v2 = (await q(`select verify_passport($1) as r`, [booking.passport_code]))[0].r;
ok("other vendor's verify lists only its own offers", v2.status === "valid" && v2.offers.length === 0);

// Verify & redeem
await as(ids.cafe);
const v = (await q(`select verify_passport($1) as r`, [booking.passport_code.slice(0, 4) + "-" + booking.passport_code.slice(4)]))[0].r;
ok("verify: valid with both offers", v.status === "valid" && v.offers.length === 2 && v.guest_first_name === "Riya", JSON.stringify(v.offers.map((o) => o.title)));
ok("verify: unknown code", (await q(`select verify_passport('ZZZZ2222') as r`))[0].r.status === "not_found");
ok("redeem below minimum bill rejected", !!(await throws(`select redeem_offer($1, $2, 1000)`, [booking.passport_code, pct.id])));
const [r1] = await q(`select * from redeem_offer($1, $2, 2000)`, [booking.passport_code, pct.id]);
ok("redeem with bill ₹2,000 works and records zone", r1 && r1.zone_id === zoneId);
await q(`select redeem_offer($1, $2)`, [booking.passport_code, tea.id]);
ok("free tea limited to once per passport", !!(await throws(`select redeem_offer($1, $2)`, [booking.passport_code, tea.id])));
const v3 = (await q(`select verify_passport($1) as r`, [booking.passport_code]))[0].r;
ok("verify shows tea as just redeemed", v3.offers.find((o) => o.id === tea.id).reason === "Redeemed just now");

await as(ids.admin);
await q(`update offers set platform_eligible = false where id = $1`, [pct.id]);
await as(null);
const visible = (await q(`select id from offers`)).map((o) => o.id);
ok("ineligible offer hidden from public, eligible one still listed", !visible.includes(pct.id) && visible.includes(tea.id));
await as(ids.riya);
ok("traveller sees own redemptions", (await q(`select id from redemptions`)).length === 2);
await as(ids.cafe);
ok("vendor can't redeem ineligible offer", !!(await throws(`select redeem_offer($1, $2, 2000)`, [booking.passport_code, pct.id])));

// Rate limit
await as(ids.cafe2);
let limited = false;
for (let i = 0; i < 40 && !limited; i++) limited = !!(await throws(`select verify_passport('ZZZZ2222')`));
ok("passport checks are rate-limited", limited);

// Catalogue (0004): sample listings with no owner
await owner();
const [sp] = await q(`insert into properties (owner_id, slug, name, type, destination_slug, status, is_sample, reviews) values (null, 'sample-stay', 'Sample Stay', 'Homestay', 'rishikesh', 'live', true, '[{"name":"A","from":"Delhi","rating":5,"text":"Lovely"}]') returning *`);
await q(`insert into room_types (property_id, code, name, sleeps, base_price, units) values ($1, 'garden', 'Garden room', 2, 3000, 2)`, [sp.id]);
const [sb] = await q(`insert into businesses (owner_id, slug, name, type, destination_slug, status, is_sample, lat, lng) values (null, 'sample-cafe', 'Sample Café', 'Café', 'rishikesh', 'live', true, 30.12, 78.32) returning *`);
await q(`insert into offers (business_id, kind, title, valid_from, valid_until) values ($1, 'custom', 'Free cookie', current_date, current_date + 365)`, [sb.id]);
ok("duplicate room code in a hotel rejected", !!(await throws(`insert into room_types (property_id, code, name, sleeps, base_price, units) values ($1, 'garden', 'Dup', 2, 3000, 1)`, [sp.id])));
ok("reviews must be a JSON array", !!(await throws(`update properties set reviews = '{}' where id = $1`, [sp.id])));
await as(null);
ok("public sees sample hotel, its room and reviews", (await q(`select p.reviews, r.code from properties p join room_types r on r.property_id = p.id where p.slug = 'sample-stay'`))[0]?.code === "garden");
ok("public sees sample café and its offer", (await q(`select o.title from offers o join businesses b on b.id = o.business_id where b.slug = 'sample-cafe'`)).length === 1);
await as(ids.hotel);
ok("vendor can't edit an ownerless hotel", (await q(`update properties set name = 'mine' where id = $1 returning id`, [sp.id])).length === 0);
ok("vendor can't claim an ownerless hotel", (await q(`update properties set owner_id = $2 where id = $1 returning id`, [sp.id, ids.hotel])).length === 0);
await as(ids.cafe);
ok("vendor can't edit an ownerless café's offer", (await q(`update offers set title = 'x' where business_id = $1 returning id`, [sb.id])).length === 0);
await as(ids.riya);
const [sbook] = await q(`select * from create_booking((select id from room_types where code = 'garden'), current_date + 3, current_date + 4, 2, 'Riya', null, '999')`);
ok("traveller can book a sample hotel", !!sbook?.passport_code);
await as(ids.admin);
ok("admin can edit an ownerless listing", (await q(`update properties set name = 'Sample Stay II' where id = $1 returning id`, [sp.id])).length === 1);

// Catalogue seed applies, twice (idempotent)
await owner();
const seed = readFileSync(new URL("../seed/catalogue.sql", import.meta.url), "utf8");
const execErr = async (sql) => { try { await db.exec(sql); return null; } catch (e) { return e.message; } };
const seedErr = await execErr(seed); ok("catalogue seed applies", !seedErr, seedErr ?? "");
ok("catalogue seed re-applies", !(await execErr(seed)));
await as(null);
const counts = (await q(`select (select count(*) from properties where is_sample)::int h, (select count(*) from room_types where code is not null)::int r, (select count(*) from businesses where is_sample)::int b, (select count(*) from offers o join businesses b on b.id = o.business_id where b.is_sample)::int o`))[0];
ok("public sees seeded catalogue (vendor-owned slug left alone)", counts.h === 17 && counts.b === 21 && counts.o === 21 && (await q(`select is_sample from businesses where slug = 'vjs-cafe'`))[0]?.is_sample !== true, JSON.stringify(counts));

// Locked passport: a traveller with no membership.
await as(ids.mallory);
const [mbook] = await q(`select * from create_booking((select id from room_types where code = 'garden' and property_id = $1), current_date, current_date + 1, 1, 'Mal Lory', null, '999')`, [sp.id]);
await as(ids.cafe);
const vl = (await q(`select verify_passport($1) as r`, [mbook.passport_code]))[0].r;
ok("passport without membership is locked", vl.status === "locked", vl.status);
ok("locked passport can't be redeemed", !!(await throws(`select redeem_offer($1, $2)`, [mbook.passport_code, tea.id])));
await owner();
await q(`insert into memberships (email, until, amount, method) values ('mallory@test.dev', current_date - 1, 99, 'upi')`);
await as(ids.cafe);
ok("membership that ends before the trip still locked", (await q(`select verify_passport($1) as r`, [mbook.passport_code]))[0].r.status === "locked");
await owner();
await q(`insert into memberships (email, until, amount, method) values ('mallory@test.dev', current_date + 30, 99, 'upi')`);
await as(ids.cafe);
ok("membership by email unlocks it", (await q(`select verify_passport($1) as r`, [mbook.passport_code]))[0].r.status === "valid");

// Registration (0006): signing up as a vendor files the listing for review.
const hotelMeta = { role: "vendor", track: "stays", full_name: "Asha Negi", phone: "9412000000",
  listing: { name: "River View Stay", type: "Guesthouse", destination: "rishikesh", area: "Tapovan", address: "Lane 3", rooms: "6", price: "2500", check_in: "1:00 PM", check_out: "11:00 AM", maps_url: "https://maps.app.goo.gl/x" } };
await signUp("newhotel", hotelMeta);
await signUp("newhotel2", { ...hotelMeta, full_name: "Other Owner" });
await signUp("newcafe", { role: "vendor", track: "business", full_name: "Cafe Owner", listing: { name: "Little Tapovan Café", type: "Café", destination: "rishikesh", hours: "Daily, 8 AM – 9 PM" } });
await signUp("badlisting", { role: "vendor", track: "stays", full_name: "Bad", listing: { name: "Nowhere Inn", type: "Hotel", destination: "atlantis", rooms: "2", price: "900" } });
await signUp("sneaky", { role: "customer", listing: { name: "Sneaky Hotel", type: "Hotel", destination: "rishikesh" } });
await owner();
const regs = await q(`select p.slug, p.status, p.owner_id, p.maps_url, r.units, r.base_price, r.name room from properties p left join room_types r on r.property_id = p.id where p.name = 'River View Stay' order by p.created_at`);
ok("hotel signup files the property for review with a room", regs.length === 2 && regs[0].status === "in_review" && regs[0].units === 6 && regs[0].base_price === 2500 && regs[0].maps_url, JSON.stringify(regs[0]));
ok("same hotel name gets a different link", regs[0].slug !== regs[1].slug, regs.map((r) => r.slug).join(", "));
ok("business signup files the business for review", (await q(`select status, hours from businesses where owner_id = $1`, [ids.newcafe]))[0]?.status === "in_review");
ok("unknown town: account made, no listing", (await q(`select role from profiles where id = $1`, [ids.badlisting]))[0]?.role === "vendor" && (await q(`select id from properties where owner_id = $1`, [ids.badlisting])).length === 0);
ok("customer signup can't file a listing", (await q(`select id from properties where name = 'Sneaky Hotel'`)).length === 0);
await as(ids.newhotel);
ok("new hotel owner sees own property", (await q(`select id from properties`)).filter(Boolean).length >= 1 && (await q(`select id from properties where owner_id = $1`, [ids.newhotel])).length === 1);
await as(null);
ok("unreviewed signup listing hidden from public", (await q(`select id from properties where name = 'River View Stay'`)).length === 0);

// Bookings & memberships from the website (0008).
await owner();
await db.exec(`insert into properties (slug, name, type, destination_slug, status, is_sample) values ('sample-camp', 'Sample Camp', 'Camp', 'rishikesh', 'live', true)`);
await db.exec(`insert into room_types (property_id, code, name, sleeps, base_price, units) select id, 'tent', 'Tent', 2, 3000, 1 from properties where slug = 'sample-camp'`);
const book = (who, email, cin = "current_date + 10", cout = "current_date + 12") =>
  q(`select * from book_stay('sample-camp', 'tent', ${cin}, ${cout}, 2, 'Guest ${who}', $1, '9876543210')`, [email]);
await as(null);
const [gb] = await book("A", "Guest.A@Test.dev");
ok("guest can book without an account", gb && gb.customer_id === null && gb.total === 6720 && gb.guest_email === "guest.a@test.dev", JSON.stringify(gb && { t: gb.total, e: gb.guest_email }));
ok("room sold out for the same nights", /sold out/.test(await throws(`select book_stay('sample-camp', 'tent', current_date + 11, current_date + 12, 1, 'X', 'x@test.dev', '9876543210')`) ?? ""));
ok("unknown room is reported", /unknown room/.test(await throws(`select book_stay('sample-camp', 'nope', current_date + 20, current_date + 21, 1, 'X', 'x@test.dev', '9876543210')`) ?? ""));
ok("past dates refused", !!(await throws(`select book_stay('sample-camp', 'tent', current_date - 2, current_date - 1, 1, 'X', 'x@test.dev', '9876543210')`)));
ok("public still can't read bookings", (await q(`select id from bookings`)).length === 0);
await as(ids.riya);
const [rb] = await book("Riya", "riya@test.dev", "current_date + 40", "current_date + 41");
ok("signed-in traveller's booking is linked to the account", rb.customer_id === ids.riya);
ok("traveller reads own bookings only", (await q(`select id from bookings where id in ($1, $2)`, [gb.id, rb.id])).length === 1);
await as(ids.cafe);
ok("vendor can't book as a traveller", !!(await throws(`select book_stay('sample-camp', 'tent', current_date + 50, current_date + 51, 1, 'X', 'x@test.dev', '9876543210')`)));
await as(null);
ok("guest passport starts locked", !(await q(`select private.booking_unlocked(b) u from bookings b where id = $1`, [gb.id]).catch(() => [{ u: false }]))[0]?.u);
const [m1] = await q(`select * from join_membership($1, 'demo_upi_abc123')`, [gb.passport_code]);
ok("membership joined for the guest's email", m1.email === "guest.a@test.dev" && m1.amount === 99 && m1.method === "upi");
const [m2] = await q(`select * from join_membership($1, 'demo_upi_def456')`, [gb.passport_code]);
ok("paying again for a covered trip doesn't add a year", m2.id === m1.id);
const [gb2] = await book("B", "guest.b@test.dev", "current_date + 60", "current_date + 61");
ok("bad payment reference refused", !!(await throws(`select join_membership($1, 'x')`, [gb2.passport_code])));
ok("unknown passport refused", !!(await throws(`select join_membership('ZZZZZZZZ', 'demo_upi_abc999')`)));
await owner();
ok("guest booking now unlocked", (await q(`select private.booking_unlocked(b) u from bookings b where id = $1`, [gb.id]))[0].u === true);

// Launch (0009): only launched towns take bookings.
await owner();
await db.exec(`insert into properties (slug, name, type, destination_slug, status, is_sample) values ('goa-sample', 'Goa Sample', 'Hotel', 'goa', 'live', true)`);
await db.exec(`insert into room_types (property_id, code, name, sleeps, base_price, units) select id, 'std', 'Std', 2, 3000, 3 from properties where slug = 'goa-sample'`);
await as(null);
ok("town not launched yet refuses bookings", /not open in this town/.test(await throws(`select book_stay('goa-sample', 'std', current_date + 10, current_date + 11, 1, 'X', 'goa@test.dev', '9876543210')`) ?? ""));

// Payments, confirmations and reviews (0010).
await as(null);
ok("browser can't record a paid membership", !!(await throws(`select pay_membership($1, 'pay_ABCDEF123')`, [gb2.passport_code])));
ok("browser can't read booking notices", !!(await throws(`select claim_booking_notice($1)`, [gb2.passport_code])));
await owner();
await db.exec(`set role service_role`).catch(() => {});
const [n1] = await q(`select claim_booking_notice($1) n`, [gb2.passport_code]);
const [n2] = await q(`select claim_booking_notice($1) n`, [gb2.passport_code]);
ok("server gets a new booking's notice once", n1.n?.email === "guest.b@test.dev" && n1.n?.hotel && n2.n === null);
const [due] = await q(`select membership_due($1) d`, [gb2.passport_code]);
ok("server sees the passport is due", due.d.status === "due");
await owner();
await db.exec(`update private.settings set value = 'on' where key = 'online_payments'`);
await as(null);
ok("with online payments on, the browser can't unlock for free", /pay online/.test(await throws(`select join_membership($1, 'demo_upi_zzz999')`, [gb2.passport_code]) ?? ""));
const [m3] = await q(`select * from join_membership($1, 'demo_upi_abc123')`, [gb.passport_code]);
ok("already-unlocked passports still answer", m3.id === m1.id);
await owner();
await db.exec(`set role service_role`).catch(() => {});
const [p1] = await q(`select * from pay_membership($1, 'pay_ABCDEF123')`, [gb2.passport_code]);
const [p2] = await q(`select * from pay_membership($1, 'pay_ABCDEF123')`, [gb2.passport_code]);
ok("paid membership recorded once", p1.method === "razorpay" && p1.amount === 99 && p2.id === p1.id);
await owner();
await db.exec(`update private.settings set value = 'off' where key = 'online_payments'`);
await as(null);
ok("can't review before the stay ends", /after your stay/.test(await throws(`select leave_review($1, 5, 'Great')`, [gb2.passport_code]) ?? ""));
await owner();
await db.exec(`update bookings set status = 'checked_out' where id = '${gb2.id}'`);
await as(null);
ok("bad rating refused", !!(await throws(`select leave_review($1, 9, 'x')`, [gb2.passport_code])));
const [rv] = await q(`select * from leave_review($1, 4, 'Lovely river view')`, [gb2.passport_code]);
await q(`select * from leave_review($1, 5, 'Even better on reflection')`, [gb2.passport_code]);
const reviews = await q(`select rating, guest_first_name from stay_reviews where booking_id = $1`, [gb2.id]);
ok("one review per stay, first name only", reviews.length === 1 && reviews[0].rating === 5 && reviews[0].guest_first_name === "Guest" && !!rv.id);
const [pr] = await q(`select rating, review_count from properties where id = $1`, [rv.property_id]);
ok("hotel rating follows reviews", Number(pr.rating) === 5 && pr.review_count === 1);
ok("nobody writes reviews directly", !!(await throws(`insert into stay_reviews (booking_id, property_id, guest_first_name, rating) values ($1, $2, 'X', 1)`, [gb2.id, rv.property_id])));

// Passport by code (0011).
await as(null);
const [pc] = await q(`select passport_by_code($1) p`, [gb.passport_code.toLowerCase()]);
ok("passport opens by code without email or phone", pc.p.code === gb.passport_code && pc.p.first_name === "Guest" && !JSON.stringify(pc.p).includes("@") && !!pc.p.member_until);
ok("unknown code gives nothing", (await q(`select passport_by_code('ZZZZZZZZ') p`))[0].p === null);

// WhatsApp language (0012).
await as(null);
ok("browser can't change a number's language", !!(await throws(`select wa_set_lang('919999999999', 'hi')`)));
await owner();
await db.exec(`insert into business_whatsapp_numbers (phone, business_id) values ('919811100000', '${biz.id}')`);
await db.exec(`set role service_role`).catch(() => {});
await q(`select wa_set_lang('919811100000', 'hi')`);
await q(`select wa_set_lang('919811100000', 'xx')`);
ok("number keeps its chosen language", (await q(`select wa_vendor('919811100000') v`))[0].v.lang === "hi");

// WhatsApp bill amount (0013). Earlier redemptions are moved to yesterday so an offer is free again.
await owner();
await db.exec(`update redemptions set redeemed_at = redeemed_at - interval '1 day' where booking_id = '${booking.id}'`);
await db.exec(`update offers set platform_eligible = true, per_passport_limit = null where business_id = '${biz.id}'`);
await db.exec(`set role service_role`).catch(() => {});
const wv = (await q(`select wa_check_passport('919811100000', $1, false) r`, [booking.passport_code]))[0].r;
ok("bot sees the guest's hotel", wv.hotel_name === prop.name, wv.hotel_name);
const free = wv.offers.find((o) => o.available);
ok("an offer is still open for the bill test", !!free, JSON.stringify(wv.offers.map((o) => o.reason)));
if (free) {
  await q(`select wa_set_pending('919811100000', $1, $2)`, [booking.passport_code.toLowerCase(), free.id]);
  const pend = (await q(`select wa_pending('919811100000') p`))[0].p;
  ok("bot remembers the picked offer", pend?.code === booking.passport_code && pend?.offer_id === free.id);
  ok("other numbers have nothing waiting", (await q(`select wa_pending('919800000000') p`))[0].p === null);
  ok("no bill, no redemption", (await q(`select wa_redeem('919811100000', $1, $2, null) r`, [booking.passport_code, free.id]))[0].r.ok === false);
  await owner();
  await db.exec(`update offers set min_bill = 500 where id = '${free.id}'`);
  await db.exec(`set role service_role`).catch(() => {});
  const low = (await q(`select wa_redeem('919811100000', $1, $2, 300) r`, [booking.passport_code, free.id]))[0].r;
  ok("bill below the minimum is refused", low.ok === false && /at least ₹500/.test(low.reason), low.reason);
  const good = (await q(`select wa_redeem('919811100000', $1, $2, 850) r`, [booking.passport_code, free.id]))[0].r;
  ok("redeemed with the bill", good.ok === true && good.bill === 850, JSON.stringify(good));
  await owner();
  const [saved] = await q(`select bill_amount, via from redemptions where offer_id = $1 order by redeemed_at desc limit 1`, [free.id]);
  ok("bill is saved with the redemption", saved.bill_amount === 850 && saved.via === "whatsapp");
  ok("waiting pick is cleared after redeeming", (await q(`select count(*)::int n from whatsapp_pending`))[0].n === 0);
}
await as(null);
ok("browser can't set or read a waiting pick", !!(await throws(`select wa_pending('919811100000')`)) && !!(await throws(`select wa_set_pending('919811100000', 'AAAA1111', $1)`, [pct.id])));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
