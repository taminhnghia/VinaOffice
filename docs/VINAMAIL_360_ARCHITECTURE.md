# VinaMail 360 — Architecture

- **Module:** Native VinaOffice 5.0 Unified Email & Communication Hub (`src/components/mail/`, `src/mail/`, `api/_lib/mailServer.ts`).
- **Routing:** Direct SPA navigation via `/mail` and `/mail/*` in `src/App.tsx` (lazy-loaded `VinaMail360View`). Vercel SPA rewrites handle refresh with zero 404.
- **Serverless Budget:** Preserved exact **`12/12`** Vercel serverless functions by dispatching `/api/mail/*` through `/api/ai/dispatch`.
- **17 Modules:** Mail Center, Multi-Account Manager, Unified Inbox, Mail Composer, Smart Search, Calendar Center, Contacts Center, Task Center, Shared Inbox, Mail Automation, AI Mail Assistant, Attachment Center, Notification Center, Email Analytics, Security Center, Administration Center, Integration Center.
- **Environment Isolation:**
  - `demo`: deterministic isolated dataset (`.example` domains) with quota-safe `localStorage` overlay (`vinamail_demo_v1_overlay`). Zero real external delivery.
  - `production`: starts empty, never seeds demo data, refuses unconfigured external provider calls (`PROVIDER_NOT_CONFIGURED`).
