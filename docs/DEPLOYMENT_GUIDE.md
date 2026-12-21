# Deployment Guide — VinaOffice AI (V4.0)

## 1. Web / Vercel Production (`https://vinaoffice.asia`)
1. Commit `package-lock.json` and push to `main` (triggers `.github/workflows/ci.yml`).
2. Vercel runs `vite build` outputting `dist/` and deploys **12 serverless functions** (`api/ai/*`, `api/utils/*`, `api/vn/*`).
3. `vercel.json` routes all 28 dispatched AI endpoints + 6 platform endpoints cleanly through `/api/ai/dispatch` while serving SPA fallback for client routes.
4. Note: Express `server.ts` WebSocket (`/ws/collab`) is **not** used on Vercel; VinaMeet automatically uses Firestore Cloud Relay signaling.

## 2. Firebase Firestore Rules
```bash
npm run lint:rules
npx firebase deploy --only firestore:rules
```
(Already linted with 0 errors and deployed live in this cycle.)

## 3. CI/CD Workflows
- `.github/workflows/ci.yml`: Runs on `push`/`pull_request` (`npm ci --legacy-peer-deps`, `typecheck`, `npm test`, `npm run lint:rules`, `npm run build`). Includes optional `workflow_dispatch` jobs for Firestore Rules Emulator (Java 21) and Playwright E2E smoke.
- `.github/workflows/build-desktop-installers.yml`: Preserved unchanged for Windows (`.exe`), macOS (`.dmg`/`.zip`), and iOS (`.mobileconfig`) auto-releases.

## 4. Node.js Note
Local & CI run **Node 22** with `--legacy-peer-deps` because `@firebase/*` v0.16/v4.20 declare `engines.node >= 24.12.0`. Plan Node 24 LTS runner evaluation in a future maintenance cycle.
