# Master Data Registry (V4.6.0)

- **Source of Truth:** `src/config/masterData.ts` (`MASTER_DATA_VERSION = '4.6.0'`)
- **API Endpoint:** `GET /api/master-data` (dispatched inside 12/12 budget)
- **Seed CLI:** `scripts/seed-master-data.mjs`
  - `node scripts/seed-master-data.mjs --target=demo` (isolated synthetic demo fixtures only)
  - `node scripts/seed-master-data.mjs --target=production-init` (metadata catalogs only; zero demo data, non-destructive)
- **Centralized Definitions:** app registry summary, 7 roles & permission matrix, 5 plans/pricing/entitlements/quotas, data retention policy, default feature flags, 5 email templates, 10 service providers, standard error codes, and 5 official release classification states.
