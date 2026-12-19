# Changelog

All notable changes to **SeferPlan** are documented in this file.

## [1.0.0] - 2026-12-19

### Added
- **Web App (`servis-pilot`):** Next.js 16.5.1 + React 19 + TypeScript single-page tabbed workspace (**Canlı Takip**, **Sefer & Yolcular**, **Km & Hakediş**, **Tanımlar**).
- **Mobile App (`servis-sofor-mobil`):** Expo SDK 58 + React Native app with background/lock-screen GPS tracking, Ö2 Cockpit header, Split-Dock navigation, R1 GPS Radar splash, and A3 Lens Focus transitions.
- **Multi-Tenant & School Mode:** `companies` table, `company_id` isolation, and dynamic **Factory / School** sector mode with `Bindi ✓` / `İndi ✓` attendance and mandatory end-of-trip vehicle check.
- **Operations & Reporting:** Excel shift/passenger import wizard (`/api/import-excel`), monthly mileage & billing `.xlsx` export (`/api/hakedis`), driver *"Durakta Kim Var?"* summary, and free VAPID Web Push notifications (`/api/push`).
- **Lifecycle & Security:** Account deactivation/reactivation (`pilot_set_active`), persistent login rate limiting (`pilot_login_guard`), safe deletion for users, unlinked employees, and non-active trips (`admin-delete.sql`), plus full Supabase RLS.
- **Open-Source & CI:** MIT `LICENSE`, bilingual README (`README.md` + `README.en.md`), `CONTRIBUTING.md`, `SECURITY.md`, screenshots, and GitHub Actions CI workflow (Node.js 24).
