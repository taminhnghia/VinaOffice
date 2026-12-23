# Transactional Email Setup Guide — VinaOffice AI V4.5.0

Current status: **`CONFIG_REQUIRED`** (`EMAIL_LIVE_ENABLED=false`). No emails are dispatched automatically and no sent-email state is fabricated.

## Implemented Adapter (`api/_lib/emailAdapter.ts`)
- Supports Resend and SMTP readiness detection via server env vars.
- 5 HTML-escaped branded Vietnamese templates: `verify_email`, `reset_password`, `org_invite`, `payment_receipt`, `renewal_reminder`.
- Blocks `javascript:` / non-HTTP(S) CTA URLs and escapes all dynamic fields against HTML injection.

## Owner Activation Steps
1. Create a Resend account (free tier: 3,000 emails/month) and add domain `vinaoffice.asia`.
2. Add DNS records for **SPF**, **DKIM**, and **DMARC** and wait for verified status.
3. Set `RESEND_API_KEY` and `MAIL_FROM_ADDRESS` in Vercel env vars.
4. Test delivery on staging, then enable `EMAIL_LIVE_ENABLED=true` only after approval.
5. **Rollback:** Set `EMAIL_LIVE_ENABLED=false` to halt outbound email immediately.
