# PS06 Flood-Safe Shelter Navigator: Project & Architecture

Team build brief · HackIgnite 1.0, JCET Hubballi · 12 December 2026

## 1. The project in brief

Ordinary map apps can send people through flooded roads, or to shelters that are already full. This web app fixes both. It shows hazards and shelters on a map, lets citizens report hazards, has an official verify them, and routes each person to the best **safe shelter** that still has room, even with poor connectivity.

**Winning demo:** show a route, report a blockage on it, verify it, and watch the route change by itself.

| Judging criterion | Weight | What earns it |
| --- | --- | --- |
| Hazard-avoiding route recalculation | 30% | Tested Dijkstra, automatic reroute, clear "no safe route" state |
| Shelter capacity and real-time coordination | 25% | Live occupancy, full shelters skipped, no over-booking |
| Verification and offline caching | 20% | Pending, confirmed, rejected and cleared states; works in airplane mode |
| Map UI/UX | 15% | Severity colours and icons, large buttons, one-tap routing |
| Demo execution | 10% | Seeded data, reset button, rehearsed script |

## 2. Users and features

| Role | Can do |
| --- | --- |
| Citizen | View map, find safe route (walk or vehicle), report hazard, see emergency contacts |
| Verifier | Review reports, confirm or reject, set severity and road segment, clear resolved hazards |
| Shelter admin | Update beds, food, medical stock and open/closed status for their own shelter |

**Mandatory:** crisis map, hazard reporting with verification, hazard-aware routing, shelter console with offline cache.

**Optional, only after the core works:** SOS pin with headcount and medical needs, then a volunteer dispatch board.

Emergency dispatch and messaging must be simulated. Label the data as synthetic.

## 3. Technology stack

| Layer | Choice | Reason |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind | Fast to build |
| Map | Leaflet with OpenStreetMap tiles | Free, no payment card |
| Routing | Own Dijkstra in TypeScript, in the browser | Works offline and is easy to explain to judges |
| Backend | Supabase: Postgres, Auth, Realtime | No server to write or host |
| Offline | vite-plugin-pwa and Dexie (IndexedDB) | Caches app and data |
| Tests and hosting | Vitest, Vercel | Proves route correctness; quick deploy |

### API keys and security setup

Only Supabase needs keys. OpenStreetMap tiles (with visible attribution) and our own Dijkstra routing need none. Each team creates its own keys, and real values never go in this doc or in Git.

| Key | Where it lives | Safe in the browser? | Used for |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env.local`, Vercel | Yes | Project address |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env.local`, Vercel | Yes, with Row Level Security on | App reads, writes and Realtime (older name: anon key) |
| `SUPABASE_SECRET_KEY` | `.env.seed` on one laptop | **No, it bypasses all security rules** | Seed and demo-reset script (older name: service_role key) |
| Database password | Password manager | **No** | Direct database access |

### Setup steps

1. Create a free project at supabase.com.
2. Copy the URL, publishable key and secret key from the project's API key settings.
3. Turn on anonymous sign-ins in the Authentication settings.
4. Create the two files below and fill in your values.
5. Add only the two `VITE_` variables to Vercel.

```env
# .env.local (frontend)
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME

# .env.seed (scripts only, never deployed)
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_SECRET_KEY=sb_secret_REPLACE_ME

# .gitignore
.env*
!.env.example
```

```ts
// src/data/supabase.ts
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (!url || !key) throw new Error('Missing Supabase settings in .env.local')

export const supabase = createClient(url, key)
```

Commit a `.env.example` with placeholders so teammates know what to fill in. Never give the secret key a `VITE_` prefix, because that publishes it in the app. If it leaks, replace it in Supabase at once.

## 4. System architecture

```text
FRONTEND (React PWA)
  Citizen map | Verifier queue | Shelter console
       |              |                |
  State store <--> Routing engine (Dijkstra)
       |
  Data layer <--> IndexedDB cache + outbox
       |          Service worker (app files)
       | HTTPS + WebSocket
BACKEND (Supabase)
  Auth (roles) | REST / RPC | Realtime
  Postgres: shelters, hazards, contacts, profiles, audit log
  Row Level Security on every table
```

The road graph is a static file, `graph.json`, shipped with the app. Hazards point to its edge IDs. The database holds only what changes.

**Main data flow:** citizen reports → saved as pending → verifier confirms → Realtime pushes the change → each open app updates edge weights → route recalculates → alert says "Route changed: bridge blocked".

## 5. Frontend design

| Route | Screen |
| --- | --- |
| `/` | Map, shelters, hazards, "Find safe shelter" button |
| `/report` | Category, severity, location pin, note |
| `/shelters` | Offline directory and emergency contacts |
| `/login` | Staff sign-in |
| `/verify` | Pending report queue with mini map |
| `/console` | Occupancy and stock controls |

```text
src/
  pages/      Map, Report, Shelters, Login, Verify, Console
  components/ MapView, HazardLayer, ShelterLayer, RouteLayer,
              RoutePanel, OfflineBanner, SeverityBadge
  routing/    graph.ts, weights.ts, dijkstra.ts, findShelter.ts
  data/       supabase.ts, realtime.ts, cache.ts, outbox.ts
  store/      useAppStore.ts
  seed/       graph.json
  tests/      routing.test.ts
supabase/
  schema.sql, policies.sql, seed.sql
```

## 6. Backend design

```sql
create table profiles (
  id uuid primary key references auth.users,
  role text not null check (role in ('verifier','shelter_admin')),
  shelter_id uuid
);

create table shelters (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  node_id text not null,
  lat float8, lng float8,
  beds_total int not null check (beds_total >= 0),
  beds_used int not null default 0
    check (beds_used between 0 and beds_total),
  food_packets int default 0 check (food_packets >= 0),
  medical_kits int default 0 check (medical_kits >= 0),
  is_open boolean default true,
  updated_at timestamptz default now()
);

create table hazards (
  id uuid primary key,
  category text check (category in
    ('waterlogging','blocked_bridge','power_line','other')),
  severity text check (severity in ('low','medium','high')),
  status text not null default 'pending'
    check (status in ('pending','confirmed','rejected','cleared')),
  edge_id text,
  lat float8 not null, lng float8 not null,
  note text,
  reported_by uuid default auth.uid(),
  created_at timestamptz default now()
);

create table contacts (
  id serial primary key, name text, phone text
);

create table audit_log (
  id bigserial primary key,
  actor uuid, action text, target uuid,
  at timestamptz default now()
);
```

| Operation | How | Who |
| --- | --- | --- |
| List shelters, contacts, confirmed hazards | Select | Everyone |
| Submit report | Insert, status forced to pending | Anonymous sign-in |
| Confirm, reject, clear | RPC `review_hazard(id, status, severity, edge_id)` | Verifier |
| Change occupancy | RPC `change_beds(shelter_id, delta)`, one atomic update | That shelter's admin |
| Update stock or open status | RPC `update_stock(...)` | That shelter's admin |

Realtime subscriptions cover `shelters` and `hazards`.

## 7. Routing algorithm

**Graph:** nodes are junctions `{id, lat, lng}`. Edges are roads `{id, from, to, metres, walk, drive, oneWay}`. Build about 30 to 40 nodes over central Hubballi, with several alternate paths and at least one bridge.

| Confirmed hazard | Effect on the road segment |
| --- | --- |
| High severity, blocked bridge or power line | Removed |
| Medium | Travel cost × 3 |
| Low | Travel cost × 1.3 |
| Pending or rejected | No effect |

These multipliers are our own design choice, so state that to judges.

1. Snap the user's location to the nearest node.
2. Remove edges not allowed for the travel mode. Vehicles obey one-way; pedestrians do not.
3. Apply the hazard effects.
4. Run Dijkstra once from the user's node.
5. Keep shelters that are open and have free beds for the whole group.
6. Return the cheapest reachable one, plus the next best as backup.
7. If none is reachable, say so and show emergency contacts. Never draw an unsafe route.

Rerun this whenever a hazard or shelter changes.

## 8. Offline behaviour

- The service worker caches the app and `graph.json`.
- IndexedDB keeps the latest shelters, confirmed hazards and contacts.
- Offline routing uses the cached data and shows "last updated at …" so nobody treats it as live.
- Reports made offline wait in an outbox and send on reconnect. The ID is created on the phone, so a retry cannot duplicate a report.
- Do not bulk-download OpenStreetMap tiles, because their usage policy forbids it. Offline, draw the road graph as lines.

## 9. Security and reliability

- Row Level Security enforces roles. Hiding a button is not security.
- Staff accounts are created by the team; there is no public staff sign-up.
- Keep the Supabase service key out of the frontend.
- Limit reports per user and show report text as plain text.
- Record every review and stock change in the audit log.

| Person A: routing | Person B: map and UI | Person C: backend | Person D: offline and demo |
| --- | --- | --- | --- |
| Road graph | App shell, map | Schema, seed | PWA setup |
| Dijkstra and tests | Layers, report form | Auth, policies, RPCs | Cache |
| Shelter selection, reroute | Verifier and console screens | Realtime | Outbox |
| Full integration (all) | | | |
| Edge cases | Polish | Reset script | Demo script, slides |
| Freeze, rehearse, record a backup video (all) | | | |

With three people, share Person D's work between B and C.

## 11. Demo and test scenarios

**Demo (about 3 minutes):** find a route → report a blockage on it → confirm as verifier → route changes → mark that shelter full → app picks another → go offline → directory and routing still work.

Test these unseen cases:

- Every route is blocked.
- All shelters are full or closed.
- A group of six, but the nearest shelter has four beds.
- A hazard is cleared and the shorter route returns.
- A pending report must not change the route.
- Walking and driving give different routes on a one-way road.
- Two updates to the same shelter happen at once.

## 12. Future scope

Municipal water-level sensors, official disaster-authority feeds, SMS reporting, Kannada and Hindi support, and a larger real road network from OpenStreetMap.
