# PS06 Flood-Safe Shelter Navigator (Hubballi)

Live hazard-avoiding flood evacuation & shelter capacity coordination PWA built from [spec.md](./spec.md).

## Stack

- **Frontend:** React, JavaScript/JSX, Vite, Tailwind CSS, React Router, Zustand
- **Map & Routing:** Leaflet (OpenStreetMap tiles online, vector `graph.json` lines offline) + custom browser-side Dijkstra routing engine over a 36-node central Hubballi road graph
- **Backend:** Python FastAPI, PostgreSQL, JWT staff/citizen sessions, role-checked API, server-sent events
- **Offline:** `vite-plugin-pwa` service worker + Dexie (IndexedDB snapshot cache & UUID-deduplicated outbox)
- **Tests:** Vitest (routing and CWC feed tests under `src/tests/`)

## Offline and location safety

The installed PWA caches its app shell, the latest shelter/hazard/contact snapshot, CWC station readings, and flood-extent GeoJSON that has already been opened online. When offline, the status banner includes shortcuts to the cached map, shelter directory, and official CWC snapshot, with the CWC snapshot timestamp shown. Offline, the map uses the local Hubballi road graph instead of map tiles; map tiles are deliberately not bulk-cached. Offline CWC readings and extents are saved snapshots, not live observations. CWC polygons are indicative forecast extents, not street-level confirmation. When downloaded forecast extents cross the local road graph, red danger-zone roads are excluded from routing and orange warning-zone roads are penalized. Shelter routing is only supported inside the locally mapped Hubballi graph area; outside it, the app does not draw a route.

## Quick Start (Local Development)

```bash
npm install
cp .env.example .env
# Replace POSTGRES_PASSWORD and JWT_SECRET with unique values in .env.
# Generate a JWT secret with: openssl rand -hex 32
docker compose up --build -d
npm test
```

The Compose stack connects the Nginx-served React app, FastAPI service, and PostgreSQL on one private Docker network. Open `http://localhost:5173`; `/api` requests (including ReLife and live update events) are proxied to FastAPI. The first backend start creates the PostgreSQL tables and inserts the synthetic Hubballi demo data. For standalone Vite development, run `npm run dev`; it proxies `/api` to `http://127.0.0.1:8000`.

## Vercel deployment

`vercel.json` deploys the Vite frontend and FastAPI backend as Vercel Services and routes `/api/*` requests to Python. Install the Neon integration for the Vercel team, create a database on its Free plan, and connect it to the `disaster-relife` project for Production. Neon supplies `DATABASE_URL`; add a strong, unique `JWT_SECRET` in Vercel Project Settings → Environment Variables. Set `VITE_API_URL` to `/api` for the frontend build. Keep secrets in Vercel settings, never in the repository. MyMemory is the default translation provider and requires no API key.

Create staff accounts from the API container; the command prompts for a password and stores only its Argon2 hash:

```bash
docker compose exec api python -m app.staff --email verifier@example.org --role verifier
docker compose exec api python -m app.staff --email admin@example.org --role shelter_admin --shelter-id 11111111-1111-4111-8111-111111111101
```

The backend listens on port `8000`; the Vite frontend runs on port `5173`. ReLife uses MyMemory for chat translations and does not require a translation API key. Its endpoint can be overridden with `MYMEMORY_TRANSLATE_URL` in the server-side `.env`. ReLife’s answers are short, rule-based guidance—not an emergency service.

The Python API replaces Supabase for this application. Existing Supabase records and staff credentials are **not migrated automatically**; export needed data and recreate staff accounts before switching a live deployment. Keep the existing Supabase project intact until that migration is verified.

`npm run reset-demo` restores the synthetic shelter, hazard, and contact records in the configured PostgreSQL database while preserving staff accounts.

## Human-supervised Response Desk

The verifier-only Response Desk runs a bounded four-stage workflow: it researches confirmed hazard aggregates, current shelter records, and a fresh snapshot of the official CWC feed; applies deterministic review rules; asks Google Gemini to draft a source-cited summary; and saves the result as a pending-review record with an audit event. It does not expose citizen report notes to Gemini. If the CWC feed is unavailable, the brief marks that source unavailable and explains the coverage limitation.

Configure `GEMINI_API_KEY` only in the server-side root `.env` to enable brief generation; `GEMINI_MODEL` defaults to `gemini-4-hydrogen`. Keep the key out of frontend variables and configure a provider quota/budget. Runs are manual by default; each verifier-triggered run makes one Gemini API request and is rate-limited to three runs per five minutes per verifier account. No background schedule is enabled. Start or recreate the API after changing the key with `docker compose up -d --force-recreate api`.

Briefs are drafts for trained staff. Reviewing or dismissing a draft only records that review; it never sends alerts, dispatches responders, changes hazard or shelter data, or declares an area safe. Staff must verify evidence and consult local incident command. The UI explicitly reports when Gemini is not configured rather than silently falling back to non-AI output.

## ReLife multilingual chat

ReLife uses MyMemory to translate incoming messages to English and return replies in the selected chat language. The language list includes English and commonly used regional and international languages. The public translation service may impose usage limits; chat text is sent to this third-party service, so avoid entering sensitive personal information.

```bash
MYMEMORY_TRANSLATE_URL=https://api.mymemory.translated.net/get
```

Put that value in the root `.env`, then restart the API with `docker compose up -d --force-recreate api`. The chat is brief, rule-based flood-safety guidance; it is not an emergency service. Voice input depends on browser speech-recognition support and microphone permission. In an immediate emergency, call 112.

## Scripts

- `npm run dev` — Start Vite dev server
- `npm test` — Run all Vitest routing and CWC flood-data tests
- `npm run build` — Build the production PWA bundle (`dist/`)
- `npm run reset-demo` — Reset synthetic data through the Python backend
- `docker compose up --build -d` — Start the frontend, Python API, and PostgreSQL network
