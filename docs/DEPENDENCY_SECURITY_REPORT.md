# Dependency Security Report (V4.3.0 → V4.4.0)

- **Audit Command:** `npm audit --omit=dev --json` (after regenerating `package-lock.json` via `npm install --package-lock-only --legacy-peer-deps`)
- **Date:** 2026-12-23
- **Policy:** Never run `npm audit fix --force`; never blindly downgrade `vite-plugin-pwa` to `1.1.0` (breaks Vite 8).

## Before vs After Summary
| Severity | V4.3.0 Baseline | V4.4.0 Release Candidate | Delta |
| --- | ---: | ---: | ---: |
| Critical | 0 | **0** | 0 |
| High | 5 | **0** | **-5 (100% eliminated)** |
| Moderate | 4 | **4** | 0 (build-time PWA only) |
| Low | 0 | **0** | 0 |
| **Total** | **9** | **4** | **-5** |

## Remediations Applied in V4.4.0
1. **`firebase` `13.4.0` → `13.5.1`:** Eliminated 4 `high` advisories across `firebase`, `@firebase/firestore`, `@firebase/firestore-compat`, and `@grpc/grpc-js`.
2. **Removed `xlsx@0.18.5` completely:** Eliminated 1 unpatched `high` advisory (prototype pollution / ReDoS risks on untrusted spreadsheets). Replaced with `exceljs@4.4.0`, JSZip bomb/traversal pre-validation, RFC-4180 Vietnamese CSV/TSV parser, and explicit legacy binary `.xls` (BIFF8) rejection.
3. **Pinned transitive `overrides` in `package.json`:**
   - `"unzipper": "^0.12.5"` (resolved high advisory on ExcelJS transitive dep)
   - `"uuid": "^11.1.1"` (resolved moderate advisory on ExcelJS transitive dep)

## Remaining 4 Moderate Advisories (Build-Time Only)
- `glob` (`moderate`)
- `minimatch` (`moderate`)
- `vite-plugin-pwa` (`moderate`)
- `workbox-build` (`moderate`)

**Impact:** These 4 packages execute strictly during Vite build / Service Worker generation on CI/local machines — none run inside user browser sessions or serverless API handlers. Upgrading/downgrading them via `npm audit fix --force` would downgrade `vite-plugin-pwa` to `1.1.0` and break Vite 8 compatibility. Track upstream `vite-plugin-pwa` releases for a clean non-breaking fix.
