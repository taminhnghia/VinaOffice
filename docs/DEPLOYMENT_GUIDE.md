# Deployment Guide — VinaOffice AI (V4.1 Stable Pilot)

## 1. Web / Vercel Production (`https://www.vinaoffice.asia/`)
1. Ensure `package.json` and `package-lock.json` are committed together (`react-is@^19.0.0` + `esbuild@^0.28.0` resolve cleanly under strict `npm install` and `npm ci` with zero `ERESOLVE` errors).
2. Vercel runs `vite build` outputting `dist/` and deploys **12 serverless functions** (`api/ai/*`, `api/utils/*`, `api/vn/*`).
3. `vercel.json` routes all 28 dispatched AI endpoints + 6 platform endpoints cleanly through `/api/ai/dispatch` while serving SPA fallback for client routes.
4. After deploy, verify `https://www.vinaoffice.asia/api/health` returns `"version": "4.1.0"`, `commitSha`, `serverlessFunctionCount: 12`, and `operatingModes`.
5. Note: Express `server.ts` WebSocket (`/ws/collab`) is **not** required on Vercel; VinaMeet uses Firestore Cloud Relay signaling + STUN mesh.

## 2. Firebase Firestore Rules
```bash
npm run lint:rules
npx firebase deploy --only firestore:rules
```
(Already linted with 0 errors and deployed live.)

## 3. CI/CD Workflows
- `.github/workflows/ci.yml`: Runs on `push`/`pull_request` (`npm ci`, `typecheck`, `npm test`, `npm run lint:rules`, `npm run build`). Includes optional `workflow_dispatch` jobs for Firestore Rules Emulator (Java 21) and Playwright E2E smoke.
- `.github/workflows/build-desktop-installers.yml`: Preserved unchanged for Windows (`.exe`), macOS (`.dmg`/`.zip`), and iOS (`.mobileconfig`) auto-releases.

## 4. Node.js & Package Manager Note
- Package manager standardized on **npm** (`package-lock.json`).
- Both strict `npm ci --dry-run` (817 packages) and fresh `npm install --dry-run` without lockfile (915 packages) exit **0** on Node `v22.24.0`.
- `@firebase/*` v0.16/v4.20 emit non-blocking `EBADENGINE` warnings for `node >=24.12.0`. Plan Node 24 LTS runner evaluation in a future maintenance cycle.
