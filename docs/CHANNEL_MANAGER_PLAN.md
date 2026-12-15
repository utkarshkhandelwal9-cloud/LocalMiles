# Channel manager connection: backend plan

**Goal:** a hotel ticks "LocalMiles" in its channel manager (STAAH, eZee, AxisRooms and so on). From then on its rooms and prices flow to us automatically, and our bookings flow straight back into its PMS, with no double-selling and no manual updates.

**Status:** plan only. Nothing here is built yet.

---

## 1. Before we start: what has to exist first

A channel manager can't talk to a website whose data lives in each visitor's browser. That's the current prototype. It needs a real server and database.

That work was already started and then set aside on 5 Dec 2026, when the code went back to the prototype for a vendor demo. It's saved in `~/Downloads/detour-backup-2026-12-05-1620`, and the Supabase project (`beyondtravel`, Mumbai) still exists with its tables. The roadmap there runs from A to H:

| Phase | What | Needed for this? |
|---|---|---|
| A. Foundation (schema, security rules) | Done, then set aside | **Yes**, bring back |
| B. Real logins | Done, then set aside | **Yes**, bring back |
| C. Hotels and rooms read from the database | Done, then set aside | **Yes**, bring back |
| D. Bookings checked and saved on the server | Not built | **Yes**, must be built first |
| E–F. Businesses and admin | Not built | No |

**So the order is:** bring back A–C, then build D, then this plan. Everything below assumes D exists.

The earlier database already has what we build on:
- `properties`, `room_types` (with `units` and `base_price`)
- `room_inventory` (open rooms per room per day)
- `room_rates` (price per room per day)
- `bookings`, created only through `create_booking()`. That function locks the room, checks every night is free, works out prices and GST on the server, and issues the passport code.

---

## 2. How the connection works

```
 Hotel's PMS ──► Channel manager ──(1) rooms, prices, rules──► LocalMiles API ──► database
                       ▲                                                              │
                       └───────────(2) new / changed / cancelled bookings ◄───────────┘
```

1. **Rooms and prices in ("ARI": availability, rates and inventory).** The channel manager sends us updates whenever anything changes at the hotel. For example: "Valley Room, 20–24 Feb: 2 rooms left, ₹4,800, minimum 2 nights." We save them and the site shows them right away.
2. **Bookings out.** When a guest books on LocalMiles, we send the booking to the channel manager. It records it in the hotel's PMS and lowers availability on every other site (Booking.com, MakeMyTrip and so on).

Channel managers deliver bookings in one of two ways, and we must support both:
- **They collect:** they ask us every few minutes for new bookings, then confirm they received them.
- **We deliver:** we send each booking to their address and retry until they accept it.

---

## 3. Design principles

1. **One core, one small adapter per channel manager.** Each channel manager has its own message format. Some use the OpenTravel standard (`OTA_HotelAvailNotifRQ`, `OTA_HotelRateAmountNotifRQ`, `OTA_HotelResNotifRQ`); others use their own JSON. An adapter only translates to and from our own simple format, so adding the second channel manager is a few days of work, not a new system.
2. **For a connected room, the channel manager is the only source of truth.** Its rooms and prices can't be edited in our hotel dashboard; the screen shows "Managed by STAAH". Otherwise the two would overwrite each other.
3. **Keep every message.** Every incoming and outgoing message is stored before it's acted on. This lets us ignore repeats, replay a message after a bug fix, and show a channel manager exactly what we received during certification.
4. **Never lose a booking.** A booking is saved in our database and queued for sending in the same step. Sending happens afterwards with retries. If the channel manager is down, the booking still exists and goes out when it's back.
5. **All dates are hotel dates, India time (Asia/Kolkata).** "20 Feb" means the night of 20 Feb at the hotel, whatever the guest's time zone.
6. **Server only.** These endpoints run on the server with private credentials. Nothing about them reaches the browser.

---

## 4. Database changes

These are new tables and columns added on top of the earlier schema. Names are a draft.

### 4.1 Connections and room matching

```sql
create type channel_provider as enum ('staah', 'ezee', 'axisrooms', 'djubo', 'hotelogix', 'siteminder', 'cloudbeds');
create type connection_status as enum ('requested', 'mapping', 'testing', 'live', 'paused', 'disconnected');

-- One row per hotel per channel manager.
create table channel_connections (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties on delete cascade,
  provider channel_provider not null,
  external_hotel_code text not null,          -- the hotel's ID in the channel manager
  status connection_status not null default 'requested',
  prices_include_tax boolean not null default false,
  last_ari_at timestamptz,                    -- last update received (for alerts)
  created_at timestamptz not null default now(),
  unique (provider, external_hotel_code),
  unique (property_id)                        -- one channel manager per hotel
);

-- Price plans: the same room can sell as "room only", "with breakfast" or "non-refundable".
create table rate_plans (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties on delete cascade,
  name text not null,                         -- e.g. "Room only", "Breakfast included"
  meal_plan text not null default 'room_only',
  refundable boolean not null default true,
  cancel_days int,                            -- free cancellation up to N days before
  is_default boolean not null default false
);

-- Our room or plan ↔ their code. The hotel sets these up once, in their channel manager.
create table channel_room_map (
  connection_id uuid not null references channel_connections on delete cascade,
  room_type_id uuid not null references room_types on delete cascade,
  external_room_code text not null,
  primary key (connection_id, external_room_code)
);
create table channel_rate_map (
  connection_id uuid not null references channel_connections on delete cascade,
  rate_plan_id uuid not null references rate_plans on delete cascade,
  external_rate_code text not null,
  primary key (connection_id, external_rate_code)
);
```

### 4.2 Prices and booking rules per day

Today's `room_rates` holds one price per room per day. Channel managers send a price per room, **per price plan**, per day, and sometimes per number of guests. We also need their booking rules.

```sql
-- Replaces room_rates for connected hotels (keep room_rates for manual hotels).
create table daily_rates (
  room_type_id uuid not null references room_types on delete cascade,
  rate_plan_id uuid not null references rate_plans on delete cascade,
  day date not null,
  price int not null check (price > 0),       -- for the room's standard occupancy
  price_single int,                           -- optional lower price for 1 guest
  extra_adult int,                            -- optional charge per extra adult
  min_stay int not null default 1,
  max_stay int,
  closed boolean not null default false,      -- "stop sell"
  closed_to_arrival boolean not null default false,
  closed_to_departure boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (room_type_id, rate_plan_id, day)
);
```

The existing `room_inventory.open_units` already means "rooms we may sell on this day". For connected hotels, the channel manager sets it directly; it's already net of bookings made everywhere else.

### 4.3 Message log and booking queue

```sql
create table channel_messages (
  id bigint generated always as identity primary key,
  connection_id uuid references channel_connections on delete set null,
  direction text not null check (direction in ('in', 'out')),
  kind text not null,                         -- 'ari', 'booking_new', 'booking_modify', 'booking_cancel', 'ack'
  external_id text,                           -- their message ID, for ignoring repeats
  payload text not null,                      -- raw XML/JSON, guest details masked after 90 days
  status text not null default 'received',    -- received / applied / rejected / failed
  error text,
  created_at timestamptz not null default now(),
  unique (connection_id, direction, external_id)
);

create table booking_outbox (
  id bigint generated always as identity primary key,
  booking_id uuid not null references bookings on delete cascade,
  connection_id uuid not null references channel_connections,
  kind text not null check (kind in ('new', 'modify', 'cancel')),
  status text not null default 'pending',     -- pending / sent / confirmed / failed / needs_attention
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  external_booking_ref text,                  -- the PMS booking number, once confirmed
  last_error text,
  created_at timestamptz not null default now()
);
create index booking_outbox_due on booking_outbox (status, next_attempt_at);
```

`bookings` also gets a `rate_plan_id` column, plus a `sync_status` column so the traveller and hotel can see "Confirmed with hotel".

**Security rules (RLS):** hotel owners can **read** their own connection, room matching and booking sync status. Only server code writes to these tables; there are no write rules for any signed-in user.

---

## 5. The pieces of server code

All of it lives in the Next.js app on Vercel (Mumbai region, as set in `vercel.json`) and uses a server-only Supabase key.

| Piece | Path (draft) | What it does |
|---|---|---|
| **Rooms and prices in** | `POST /api/channels/[provider]/ari` | Checks the channel manager's credentials, saves the raw message, translates it, then writes availability, prices and rules for the date range in one transaction. Replies with success, or with a clear error per room or date, in the format their certification expects. |
| **Bookings collected by them** | `POST /api/channels/[provider]/reservations` | Returns bookings waiting in the queue for that hotel, and marks them confirmed when they acknowledge them. |
| **Bookings sent by us** | Scheduled job, every minute | Picks due rows from `booking_outbox`, sends them, and retries with growing gaps (1 min, 5 min, 30 min, 2 h…). After about 6 failed attempts it marks the row "needs attention" and alerts the hotel and us. |
| **Health check** | Scheduled job, hourly | Flags live connections that haven't sent an update in 24 hours, and bookings stuck unconfirmed for more than 15 minutes. |
| **Adapters** | `src/server/channels/<provider>.ts` | One file per channel manager: `parseAri(raw) → AriUpdate[]`, `formatBooking(booking) → payload`, `parseAck(raw)`. |

Our own simple format, which every adapter translates to and from:

```ts
type AriUpdate = {
  roomCode: string; rateCode?: string;
  from: string; to: string;                 // yyyy-mm-dd, inclusive
  available?: number; price?: number; priceSingle?: number;
  minStay?: number; maxStay?: number;
  closed?: boolean; closedToArrival?: boolean; closedToDeparture?: boolean;
};
```

### Changes to booking

`create_booking()` stays the single way to book. For a connected hotel it also:
1. Checks the day-by-day rules: stop sell, minimum stay, and no arrival or departure on closed days.
2. Lowers `room_inventory.open_units` for each night right away, so the next guest can't take the same room before the channel manager sends a fresh number.
3. Adds a `booking_outbox` row in the **same** transaction, so a booking can't exist without being queued.

Cancellations and changes queue a `cancel` or `modify` row the same way.

---

## 6. Edge cases we must handle

| Case | What we do |
|---|---|
| Same message arrives twice | Ignore it, because we've already seen its message ID. |
| Updates arrive out of order | Store their timestamp per room and day, and skip anything older than what we have. |
| A guest books the last room just as another site sells it | The channel manager may reject our booking. Mark it "needs attention", alert the hotel and our team at once, and have a process to rebook the guest or refund. Hotels see this in their dashboard. |
| The channel manager is down | Bookings still succeed on our side, wait in the queue and are sent with retries. Hotels see "waiting to sync". |
| Prices with or without tax | Each connection has a `prices_include_tax` flag, set during setup. GST (12% up to ₹7,500 a night, 18% above) is applied the same way in every case. |
| Price changes between viewing and booking | Already handled: the server recalculates the price when booking. |
| Huge updates (a full year of prices) | Save them in bulk, in one transaction per message, within their timeout (usually 30–60 s). |
| A hotel disconnects | Pause selling its rooms until it switches back to manual, so we never sell old data. |

---

## 7. Privacy and paperwork

- **Guest details:** we send the guest's name, phone and email to the hotel's systems. That's normal and needed, but the **privacy policy must say so** (India's DPDP Act). Message logs mask guest details after 90 days.
- **Credentials:** each channel manager's credentials are kept in Vercel environment variables or Supabase Vault, never in code or in chat. Where offered, also limit incoming traffic to their IP addresses.
- **Partner agreement:** each channel manager signs an agreement with us. Read it for fees (some charge per connected hotel), data rules and uptime promises.

---

## 8. Build steps and rough effort

Estimates assume one developer who knows the codebase. Approval times depend on each channel manager.

| Step | What | Rough effort |
|---|---|---|
| 0 | Bring back phases A–C and build D (real bookings on the server) | 2–3 weeks |
| 1 | New tables, security rules, price plans in the hotel dashboard | 1 week |
| 2 | Our core: message log, saving rooms and prices, booking queue, retries, health checks | 1–2 weeks |
| 3 | First adapter, for the channel manager most of our pilot hotels use, tested against its test system | 1–2 weeks |
| 4 | Their certification tests (price changes, sold-out dates, rules, new, changed and cancelled bookings) | 1–3 weeks, mostly waiting on them |
| 5 | One pilot hotel live, watched daily for 2 weeks | 2 weeks |
| 6 | Open to all hotels on that channel manager, then build the second adapter | 1 week each after that |

**First hotel live: about 2–3 months from today**, mostly because of step 0 and the partner's approval and testing time. Apply to the partner programs **now**, while step 0 is being built.

---

## 9. Decisions still needed

1. **Which channel manager first?** Decide from the survey of the pilot hotels (most used wins).
2. **Direct connections or a connectivity hub?** A hub is a service that connects us once to many channel managers. It's faster to reach many, but costs a monthly fee and adds a middleman. Direct is cheaper long-term. Suggestion: go direct for the first one, then decide.
3. **Price plans at launch:** only "room only" and "with breakfast", or whatever the hotel sends?
4. **Payment:** pay at hotel only (as today), or online payment before connecting? Channel managers handle "hotel collects" bookings fine, so this doesn't block anything.
