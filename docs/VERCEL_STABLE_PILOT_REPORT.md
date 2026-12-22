# VERCEL STABLE PILOT REPORT — VINAOFFICE AI V4.1

- **Project:** VinaOffice AI (`https://www.vinaoffice.asia/`)
- **Version:** `4.1.0`
- **Build Date:** `2026-12-22`
- **Strategy:** Vercel First — Commercial Ready Later (Zero new paid services activated automatically)

## 1. Root Causes Fixed in V4.1

| Issue | Source | Fix | Verification |
| --- | --- | --- | --- |
| Rolldown failed to resolve `react-is` | GitHub Actions run `50783102981` | Installed `react-is@^19.0.0` (`19.3.1` matching React 19 / Recharts 3.11.3) | `VERIFIED_WORKING` (`vite build` succeeded) |
| Vercel `npm install` `ERESOLVE` (`esbuild@0.25.12` vs `vite@8.4.2`) | Vercel commit `2be9e16` | Upgraded `esbuild` devDependency to `^0.28.0` (`0.28.2`), synced `package-lock.json` | `VERIFIED_WORKING` (`npm ci --dry-run` & fresh `npm install --dry-run` exit 0) |
| `ai/apex/translate` false `400` | Payload `{ mode, targetLang, payload }` | Updated `requiredAnyField` to `['text', 'payload', 'content', 'entries']` + strict `503 CONFIG_REQUIRED` without key | `VERIFIED_WORKING` (`tests/v41_contracts.test.ts`) |
| `POST /api/storage/sign` missing ownership check | Accepted any valid JWT for any key | Added `isAuthorizedForStorageKey(actorUid, rawKey)` restricting to `users/${uid}/`, `drive/${uid}/`, `vinabook/media/${uid}/` | `VERIFIED_WORKING` (`tests/v41_contracts.test.ts`) |
| VinaDrive `>380KB` index-only fake upload & `_info.txt` download | `VinaDriveCloudView.tsx` | Replaced with full byte-for-byte `vinaoffice_local_drive_v2` IndexedDB isolated by `ownerUid` + `workspaceScope` | `VERIFIED_WORKING` (local tests + build) |
| Unmigrated `fetch('/api/ai/...')` callers | 18 modal/editor components | Migrated 26 calls to `authFetch` with automatic token attach & 401 refresh | `VERIFIED_WORKING` (`tsc --noEmit` + build) |
| Forced SW reload losing unsaved work | `src/main.tsx` / `vite.config.ts` | Switched to `registerType: 'prompt'`, `SafePwaUpdateBanner`, `/api/*` excluded from nav fallback | `VERIFIED_WORKING` |

## 2. Vercel Hosting Budget
- **Output directory:** `dist` (Vite static SPA)
- **Serverless functions count:** **12 / 12** (Hobby-safe via `api/ai/dispatch.ts` + explicit `vercel.json` rewrites)
- **Always-on Express requirement:** **None** on Vercel (VinaMeet uses Firestore signaling + STUN mesh)
- **Deployment health metadata:** `GET /api/health` returns `version: "4.1.0"`, `commitSha`, `serverlessFunctionCount: 12`, `turn.configured`, `operatingModes`.

## 3. Remaining External Items (Non-Blocking for Pilot)
- `CONFIG_REQUIRED`: `GEMINI_API_KEY` (live AI/OCR/translate), Durable Object Storage (R2/S3/Firebase Storage), Upstash Redis, TURN/SFU, Payment Gateway/E-Invoice, Transactional Email/SMS.
- `BLOCKED`: NexoERP Live Integration (awaiting official API credentials & spec).
- `PLANNED`: Enterprise SSO (SAML/OIDC).

## 4. Next Action
Push commit containing `package.json`, `package-lock.json`, and V4.1 updates to GitHub `main` and confirm green Vercel deployment + `/api/health` returning `"version": "4.1.0"`.
