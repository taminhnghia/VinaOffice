# Commercial Infrastructure Guide (V4.4.0)

*All external commercial services remain **LOCKED (`CONFIG_REQUIRED` / `BLOCKED` / `PLANNED`)** — zero paid services are auto-activated.*

| # | Service | Status | Required Env Vars | Estimated Cost (Reference Only — Not Billed Automatically) |
| --- | --- | --- | --- | --- |
| 1 | Gemini AI Gateway (35/35 routes) | `CONFIG_REQUIRED` | `GEMINI_API_KEY` | Free tier quota available; pay-as-you-go per token thereafter |
| 2 | Object Storage (R2 / S3 / Firebase) | `CONFIG_REQUIRED` | `STORAGE_PROVIDER`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `STORAGE_SIGNING_SECRET` | R2: 10 GB free, ~$0.015/GB-mo (zero egress) |
| 3 | Distributed Rate Limit (Upstash Redis) | `CONFIG_REQUIRED` | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Free tier up to 10k cmds/day; ~$0.20/100k cmds paid |
| 4 | VinaMeet TURN / SFU Scaling | `CONFIG_REQUIRED` | `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Free dev tiers available; metered bandwidth beyond ~6-peer mesh |
| 5 | Transactional Email (Resend / SMTP) | `CONFIG_REQUIRED` | `SMTP_OR_RESEND_API_KEY`, `MAIL_FROM_ADDRESS` | Resend: 3,000 emails/mo free; ~$20/mo Pro |
| 6 | Transactional SMS / OTP | `CONFIG_REQUIRED` | `SMS_GATEWAY_API_KEY`, `SMS_BRANDNAME` | VN Brandname registration + per-SMS telco pricing |
| 7 | Payment Gateway (payOS / Stripe / Bank) | `CONFIG_REQUIRED` | `PAYOS_*` or `STRIPE_*` | Per-transaction merchant fees (Manual transfer: free) |
| 8 | E-Invoice (VN Tax Standard) | `CONFIG_REQUIRED` | `EINVOICE_API_URL`, `EINVOICE_API_KEY`, `EINVOICE_SERIAL` | Annual package per licensed VN provider |
| 9 | Enterprise SSO (SAML / OIDC) | `PLANNED` | `SSO_ISSUER_URL`, `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET` | Included with customer IdP or commercial plan |
| 10 | NexoERP Live Gateway | `BLOCKED` | `NEXO_ERP_API_URL`, `NEXO_ERP_API_KEY`, `NEXO_ERP_WEBHOOK_SECRET` | Awaiting official API specs from NexoERP team |
| + | Error Monitoring (Sentry) | `CONFIG_REQUIRED` | `SENTRY_DSN` | Developer free tier (5k events/mo); ~$26/mo Team |
