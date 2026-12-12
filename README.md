# PS06 Flood-Safe Shelter Navigator (Hubballi)

Live hazard-avoiding flood evacuation & shelter capacity coordination PWA built from [spec.md](./spec.md).

## Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Zustand
- **Map & Routing:** Leaflet (OpenStreetMap tiles online, vector `graph.json` lines offline) + custom browser-side Dijkstra routing engine over a 36-node central Hubballi road graph
- **Backend:** Supabase (Postgres, Anonymous + Staff Auth, Atomic RPCs, Row Level Security, Realtime)
- **Offline:** `vite-plugin-pwa` service worker + Dexie (IndexedDB snapshot cache & UUID-deduplicated outbox)
- **Tests:** Vitest (`src/tests/routing.test.ts`)

## Quick Start (Local Development)

```bash
npm install
npm test
npm run dev
```

When `.env.local` is not configured yet, the app automatically runs in **Local Demo Backend** mode (persisted in IndexedDB with cross-tab `BroadcastChannel` realtime sync) so all citizen, verifier, shelter admin, and offline flows work immediately.

## Connecting Live Supabase Backend

1. Create a project at [supabase.com](https://supabase.com) and enable **Anonymous Sign-Ins** in **Authentication → Providers**.
2. In the Supabase SQL Editor, run these three scripts in order:
   1. `supabase/schema.sql`
   2. `supabase/policies.sql`
   3. `supabase/seed.sql`
3. Create staff users in **Authentication → Users** (there is no public staff sign-up) and link their roles in `public.profiles`:
   ```sql
   insert into public.profiles (id, role, shelter_id) values
     ('<VERIFIER_USER_UUID>', 'verifier', null),
     ('<ADMIN_USER_UUID>', 'shelter_admin', '11111111-1111-4111-8111-111111111101');
   ```
4. Copy `.env.example` to `.env.local` for the frontend (only `VITE_` keys):
   ```env
   VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
   ```
5. Optionally create `.env.seed` on the demo host laptop (never prefix with `VITE_` or deploy) and reset seeded data anytime:
   ```bash
   npm run reset-demo
   ```

## Scripts

- `npm run dev` — Start Vite dev server
- `npm test` — Run all Vitest routing & unseen edge-case tests
- `npm run build` — Type-check (`tsc -b`) and build production PWA bundle (`dist/`)
- `npm run reset-demo` — Reset Postgres demo state using `.env.seed`
