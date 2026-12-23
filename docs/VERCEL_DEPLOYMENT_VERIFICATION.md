# Vercel Deployment Verification (V4.4.0)

- **Production Domain:** `https://www.vinaoffice.asia/`
- **Serverless Budget:** **`12/12`** *(preserved — zero new files added under `api/`)*
- **Live Verification Status:** **PENDING** *(this sandbox cannot directly query or deploy to your live Vercel project after local edits).*

## Post-Push Verification Checklist
1. Push commit to `main` and confirm Vercel build runs `npm ci --legacy-peer-deps` + `vite build` cleanly.
2. Verify `GET https://www.vinaoffice.asia/api/health` returns:
   - `ok: true`
   - `version: "4.4.0"`
   - `serverlessFunctionCount: 12`
   - `commitSha` matching your pushed GitHub commit SHA
   - `payment.configured: false` (`mode: "config_required"`)
   - `sentry.configured` boolean (no secret values leaked)
3. Confirm `npm audit --omit=dev` shows `0 critical, 0 high, 4 moderate` (build-time PWA only).
4. Confirm `dist/index.html` does **not** contain `<link rel="modulepreload">` for `data-templates-*.js`.
