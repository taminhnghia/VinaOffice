# VinaMail 360 — Production One-Time Setup Guide

Set server-only environment variables in Vercel (NO `VITE_` prefix for secrets):
- `APP_MODE=production`, `VITE_MAIL_MODE=production`, `APP_BASE_URL=https://www.vinaoffice.asia`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (Gmail API / Google Cloud Console)
- `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID`, `MICROSOFT_REDIRECT_URI` (Entra ID / Microsoft Graph)
- `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REDIRECT_URI`
- `MAIL_TOKEN_ENCRYPTION_KEY` (random >= 32 bytes; used for AES-256-GCM at rest)
- `MAIL_WORKER_SECRET`, `MAIL_WEBHOOK_SECRET`, `CRON_SECRET`
- Flags: `MAIL_SYNC_ENABLED`, `MAIL_SEND_ENABLED`, `MAIL_AI_ENABLED`, `MAIL_DEMO_ENABLED=false`

**Notes:**
- Free-tier quotas for Gmail API, Microsoft Graph, Cloud Storage, and background workers vary by provider and require owner verification before commercial launch.
- Do NOT run persistent IMAP IDLE inside Vercel serverless functions; deploy a separate worker/scheduler calling bounded sync jobs.
- Rollback: set `MAIL_SEND_ENABLED=false` and `MAIL_SYNC_ENABLED=false` or redeploy the previous Vercel snapshot with zero data loss.
