# VinaMail 360 Pro (V4.8.0) — Standalone Background Worker Setup

Vercel Serverless functions are short-lived and unsuitable for persistent IMAP IDLE sockets or continuous sync loops. VinaMail 360 Pro ships a standalone Node.js worker under `worker/`.

## Files
- `worker/mailWorker.ts` — Startup config validation, `/healthz` HTTP endpoint, bounded concurrency loop, periodic lease renewal, redacted JSON structured logging, and graceful `SIGTERM`/`SIGINT` shutdown.
- `worker/Dockerfile` — Container packaging template for Cloud Run, Railway, Fly.io, Render, or Docker VPS.

## Required Server Environment Variables
- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT_KEY` (or `FIRESTORE_REST_ACCESS_TOKEN`)
- `MAIL_TOKEN_ENCRYPTION_KEY` (or `MAIL_TOKEN_ENCRYPTION_KEYS` + `MAIL_TOKEN_ACTIVE_KEY_ID`)
- `MAIL_WORKER_SECRET`
- `MAIL_WORKER_ID` (default: `vinamail-worker-1`)
- `MAIL_WORKER_PORT` (default: `8080`)
- `MAIL_WORKER_POLL_MS` (default: `5000`)
- `MAIL_WORKER_CONCURRENCY` (default: `4`)
- `MAIL_WORKER_LEASE_MS` (default: `60000`)
- Optional: `MAIL_SEND_ENABLED=false` (keep `false` until explicit owner go-live approval)

## Cron Fallback (Optional)
For low-volume OAuth polling without a 24/7 worker, invoke `POST /api/mail/jobs/run` with header:
`Authorization: Bearer <CRON_SECRET>`

## Build & Run
```bash
docker build -f worker/Dockerfile -t vinamail-worker:4.8.0 .
docker run -p 8080:8080 --env-file .env.worker vinamail-worker:4.8.0
curl http://localhost:8080/healthz
```

## Status
Container build and live Firestore-backed worker polling remain **CONFIG_REQUIRED / UNVERIFIED** until deployed with authorized production credentials.
