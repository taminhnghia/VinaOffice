# Dependency Security Report — VinaOffice AI V4.5.0

## Summary (`npm audit --omit=dev --json`)
| Version | Critical | High | Moderate | Total |
|---|---|---|---|---|
| V4.3.0 baseline | 0 | 5 | 4 | 9 |
| V4.4.0 | 0 | 0 | 4 | 4 |
| **V4.5.0** | **0** | **0** | **3** | **3** |

## Fixes Applied in V4.4–V4.5
- Replaced vulnerable `xlsx@0.18.5` completely with `exceljs@4.4.0` (0 `xlsx` references remain).
- Upgraded `firebase` `13.4.0` → `13.5.1`.
- Pinned `package.json` `overrides`:
  - `"unzipper": "^0.12.5"` (resolved ExcelJS transitive High advisory)
  - `"uuid": "^11.1.1"` (resolved ExcelJS transitive Moderate advisory)
  - `"minimatch": "^11.0.12"` (**new in V4.5** — resolved nested `minimatch` Moderate advisory inside `glob`)

## Remaining 3 Moderate Advisories (Build-Time Only)
1. `glob` (`9.0.0 - 13.0.6`) — `GHSA-3g3m-2fjr-6pw4` (AbortSignal cancellation bypass during build-time filesystem globs)
2. `workbox-build@7.4.1` (depends on `glob@11.1.0`)
3. `vite-plugin-pwa@2.0.0` (depends on `workbox-build@7.4.1`)

**Why not force-downgraded/overridden:** `npm audit fix --force` proposes downgrading `vite-plugin-pwa` from `2.0.0` to `1.1.0` (breaking Vite 8). Forcing `glob@15` into `workbox-build@7.4.1` introduces an untested major API jump. These packages run exclusively at **build time in Node.js** and are **not shipped to end-user browsers**.
