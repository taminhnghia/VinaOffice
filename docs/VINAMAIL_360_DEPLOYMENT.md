# VinaMail 360 — Deployment Guide (Vercel)

- Preserved exact **`12/12`** Vercel serverless function budget (no extra `.ts` files outside `api/_lib/`).
- All `/api/mail/*` endpoints rewrite to `/api/ai/dispatch?route=mail/*` in `vercel.json`.
- Direct browser navigation & refresh on `/mail` and `/mail/*` are handled by the SPA fallback rewrite and `App.tsx` pathname detection.
- Production mode (`VITE_MAIL_MODE=production`) starts empty and never silently falls back to demo fixtures.
