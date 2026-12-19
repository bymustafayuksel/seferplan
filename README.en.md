# SeferPlan · Corporate Shuttle, Shift & Live Tracking Platform

**SeferPlan** is an end-to-end shuttle management and live GPS tracking platform built for **factory** and **school** transport operations. It combines a **Web app** (HR / Admin / Employee / Parent) and a **Mobile app** (Driver / Hostess / Employee / Admin) backed by **Supabase** (PostgreSQL + Auth + RLS).

[Türkçe README](./README.md) · [Live Demo](https://seferplan.vercel.app) · [Changelog](./CHANGELOG.md) · [Contributing](./CONTRIBUTING.md) · [Security](./SECURITY.md)

[![CI](https://github.com/bymustafayuksel/seferplan/actions/workflows/ci.yml/badge.svg)](https://github.com/bymustafayuksel/seferplan/actions/workflows/ci.yml)

---

## Screenshots

<p align="center">
  <img src="./servis-pilot/public/seferplan-mark-light.svg" alt="SeferPlan Logo" width="88" height="88" />
  <br />
  <strong>SeferPlan</strong>
</p>

| Login (Light Theme) | Login (Dark Theme) |
| :---: | :---: |
| ![SeferPlan Login Light](./docs/screenshots/web-login-light.png) | ![SeferPlan Login Dark](./docs/screenshots/web-login-dark.png) |

---

## Core Features

### Role-Based Experience
- **HR / Organization Admin (Web & Mobile):**
  - Real-time map showing active shuttles, live positions, stops, and approach status.
  - Compact single-page tabbed workspace: **Live Tracking**, **Trips & Passengers**, **Mileage & Billing**, and **Definitions**.
  - **Multi-Tenant & Sector Mode:** Switch organization name and operating mode (**Factory** or **School / Student**) dynamically via `companies.sector_mode`.
  - **Lifecycle Management:** Create accounts, reset passwords, deactivate/reactivate users, and safely delete users, unlinked employees, or completed/planned trial trips (`pilot_delete_user`, `pilot_delete_employee`, `pilot_delete_trip`).
  - **Excel Import & Billing Export:** Import shift/passenger schedules with preview (`exceljs`, `/api/import-excel`) and export monthly mileage & reconciliation `.xlsx` reports (`/api/hakedis`).
- **Driver / Hostess (Mobile APK & Web):**
  - One-tap trip start, background & lock-screen GPS sharing, and end-of-trip odometer entry.
  - **"Who Is at the Stop?"** summary card marking empty stops as skippable.
  - **School Mode Safety & Attendance:** `Boarded ✓` / `Dropped ✓` attendance (with Web Push notifications to parents) plus mandatory *"Vehicle checked, no student left behind"* confirmation before ending a trip.
- **Employee / Parent (Web PWA & Mobile):**
  - Live shuttle location, stop distance, and ETA calculation.
  - **"Not Riding Today"** toggle with instant undo.
  - **Stop-Based Web Push:** Free VAPID Web Push notification when the shuttle approaches within 2 stops / 350 m.

### Design & UX
- **Brand Identity:** Navy & Golden Amber palette (`#0B1120` / `#F59E0B` dark, `#F4F6F9` / `#C26A04` light; light theme default), `Nunito` typography, and the 2B Location-S pin mark.
- **Motion & Mobile Cockpit:** Full-screen R1 GPS Radar splash animation, A3 Lens Focus tab transitions, Ö2 Cockpit header bar, and Split-Dock navigation on mobile.

---

## Architecture & Repository Layout

```text
├── servis-pilot/               # Web App (Next.js 16.5.1 + React 19 + TypeScript)
│   ├── app/                    # App Router pages & API routes (/api/admin, /api/login, /api/pilot, /api/hakedis, /api/import-excel, /api/push)
│   ├── components/             # Admin, trip planning, billing, Excel wizard & map components
│   ├── lib/                    # Domain types, geospatial helpers (@turf/turf), Web Push, sector labels, login guard
│   ├── supabase/               # Database schema and ordered SQL migrations
│   ├── tests/                  # Unit & SQL integration tests (node --test)
│   ├── e2e/                    # Playwright E2E & 3-role simulation tests
│   └── public/                 # PWA manifest, Service Worker (sw.js) & brand icons
│
├── servis-sofor-mobil/         # Mobile App (Expo SDK 58 + React Native + TypeScript)
│   ├── App.tsx                 # Root app, Ö2 cockpit, Split-Dock, R1 Radar splash & A3 transitions
│   ├── src/                    # Screens, background location tracking, refresh queue, theme & icons
│   └── eas.json                # EAS Preview APK configuration
│
├── .github/workflows/ci.yml    # Automated CI for Web & Mobile
├── docs/screenshots/           # README screenshots
├── CONTRIBUTING.md             # Contribution guidelines
├── SECURITY.md                 # Vulnerability disclosure policy
└── LICENSE                     # MIT License
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Web Frontend & API** | Next.js 16.5.1 (App Router, Turbopack), React 19, TypeScript, Lucide Icons |
| **Mobile App** | Expo / React Native, `expo-location`, `expo-task-manager`, `expo-secure-store`, `lucide-react-native` |
| **Database & Auth** | Supabase (PostgreSQL, Auth, RLS, `SECURITY DEFINER` RPCs, `pg_cron`) |
| **Maps & Geo** | Leaflet, MapLibre GL, `@turf/turf` (geofencing & stop distance), OSRM |
| **Reports & Push** | `exceljs` (.xlsx import/export), `web-push` (VAPID PWA notifications) |
| **Testing & CI** | Node Test Runner (`node --test`), Playwright E2E, ESLint, TypeScript, GitHub Actions |

---

## Database Setup (Supabase SQL Order)

Run the following SQL files in order inside the Supabase SQL Editor:
1. `servis-pilot/supabase/schema.sql` — Core tables, RLS & base RPCs
2. `servis-pilot/supabase/username-login.sql` — Username login support
3. `servis-pilot/supabase/admin-management.sql` — HR record/user management RPCs
4. `servis-pilot/supabase/reliability.sql` — Active trip guards, idempotency & operation logs
5. `servis-pilot/supabase/pilot-operations.sql` — Plan editing, cancellation, odometer & GPS coverage
6. `servis-pilot/supabase/lifecycle-and-push.sql` — Account deactivation & Web Push subscriptions
7. `servis-pilot/supabase/login-rate-limit.sql` — Persistent login rate limiting (`login_attempts`)
8. `servis-pilot/supabase/multi-tenant-school.sql` — Multi-tenancy (`companies`) & School/Factory mode
9. `servis-pilot/supabase/admin-delete.sql` — User, employee & trial trip deletion RPCs
10. `servis-pilot/supabase/cleanup.sql` — Optional `pg_cron` stale location cleanup

---

## Environment Variables

Secrets are never committed. Copy each `.env.example` to `.env.local`:

**Web (`servis-pilot/.env.local`):**
```dotenv
NEXT_PUBLIC_PILOT_MODE=supabase
NEXT_PUBLIC_SUPABASE_URL=https://PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY=SUPABASE_SECRET_KEY
```

**Mobile (`servis-sofor-mobil/.env.local`):**
```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://PROJECT_ID.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=SUPABASE_PUBLISHABLE_KEY
EXPO_PUBLIC_PILOT_WEB_URL=https://seferplan.vercel.app
```

---

## Local Development & Verification

### Web (`servis-pilot`)
```bash
cd servis-pilot
npm ci
npm run dev          # http://127.0.0.1:3000
npm run typecheck    # TypeScript check
npm test             # Unit & SQL tests (21 tests)
npm run build        # Production build
npm run test:e2e     # Playwright E2E tests
```

### Mobile (`servis-sofor-mobil`)
```bash
cd servis-sofor-mobil
npm ci
npm run typecheck    # TypeScript check
npm test             # Location policy & refresh queue tests (3 tests)
npm run lint         # Expo ESLint check
npx expo start       # Expo Go preview
```

---

## Security & Privacy
- **Row Level Security (RLS)** is enabled across all tables; clients cannot write directly to tables and must go through tenant-scoped `SECURITY DEFINER` RPCs.
- Employee phone locations are never collected; only active vehicle locations are tracked and cleared once a trip ends.
- Server secret keys (`SUPABASE_SECRET_KEY`) are strictly server-only and excluded via `.gitignore`.

## License
Released under the [MIT License](./LICENSE).
