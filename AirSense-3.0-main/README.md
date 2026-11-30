# AirSense India

Environmental intelligence platform for India — combining methane hotspot detection, air quality index (AQI) monitoring, weather dispersion context, source classification, and predictive analytics.

**Live Demo:** [https://airsense-6-7-main-g2fc.vercel.app](https://airsense-6-7-main-g2fc.vercel.app)

## Features

- **Methane & AQI Monitoring:** Track methane concentration hotspots (ppb) and city-level AQI (PM2.5, PM10, NO2, SO2, CO, O3) across India.
- **Interactive Maps & Visualizations:** Explore spatial hotspots and dispersion patterns with Leaflet maps and Recharts time-series charts, plus a 3D atmospheric landing experience.
- **Weather & Dispersion Context:** Correlate methane and AQI readings with temperature, humidity, wind speed, and wind direction.
- **Source Classification & Predictions:** Analyze probable emission sources (agriculture, livestock, landfill, wastewater, oil & gas, coal mining, wetlands, industrial) and forward risk trends.
- **Alerts & Reporting:** View environmental alerts and generate printable / Save-as-PDF and CSV reports.
- **CSV / JSON Data Upload:** Validate and batch-import custom environmental observation datasets.
- **Guest Demo Mode:** Explore the full platform without credentials using built-in reference datasets when Supabase is not configured or when signing in as a guest.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router v7
- **Mapping & Charts:** Leaflet, React-Leaflet, Recharts, Three.js, GSAP, Lucide React
- **Data & Parsing:** PapaParse
- **Backend / Auth / Database:** Supabase (PostgreSQL + Row Level Security + Auth + Edge Functions)

## Local Setup

All application commands must be run from the app root (`AirSense-3.0-main/`):

```bash
cd AirSense-3.0-main
npm install
```

Create a `.env` file in `AirSense-3.0-main/` with placeholder values replaced by your Supabase project credentials:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Start the development server:

```bash
npm run dev
```

## Supabase Setup

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Apply the database schema migration in `supabase/migrations/20260821143258_create_airsense_india_schema.sql` using the Supabase SQL Editor or Supabase CLI (`supabase db push`).
3. Enable Email/Password authentication under **Authentication → Providers** in the Supabase Dashboard.
4. *(Optional)* Deploy the Edge Function in `supabase/functions/google-api-proxy/` if you are using the Google Air Quality / Geocoding proxy.
5. Copy your project's **Project URL** and **anon public key** into `AirSense-3.0-main/.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## Scripts

Run from `AirSense-3.0-main/`:

- `npm run dev` — start Vite dev server
- `npm run typecheck` — run TypeScript type checking
- `npm run lint` — run ESLint
- `npm run build` — build production bundle into `dist/`
