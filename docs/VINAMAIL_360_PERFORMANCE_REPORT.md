# VinaMail 360 Pro (V4.8.0) — Performance & Scalability Report

## Architectural Optimizations
- **Zero Extra Runtime Dependencies:** The IMAP/SMTP/MIME engine uses built-in Node.js modules (`node:tls`, `node:net`, `node:crypto`, `node:dns/promises`), adding zero bytes to browser bundles and zero `npm audit` risk.
- **Browser/Server Separation:** Real network provider adapters and crypto primitives stay strictly inside `api/_lib/` and `worker/`; the browser receives only lightweight capability metadata and UI components.
- **Bounded Sync & Job Leases:** Sync workers claim one job at a time with explicit lease expiration and exponential backoff retry capped at `MAX_RETRY_BACKOFF_MS`, avoiding runaway polling or duplicate processing.
- **Firestore Composite Indexes (`firestore.indexes.json`):** Added 8 targeted composite indexes covering `mailAccounts`, `mailMessages`, `mailSyncJobs`, `mailSendJobs`, `mailFolders`, and `mailAuditLogs` to prevent unindexed scans.
- **Opt-In Stress-Test Generator (`src/mail/stressDataset.ts`):** Generates **10 organizations, 50 accounts, and 100,000 compact metadata records** using `.example` domains only when explicitly triggered (never loaded by default).

## Local Benchmark & Build Verification
- Executed inside automated unit test suite `tests/vinamail360_pro.test.ts` and available inside Demo Settings.
- Live Firestore multi-region latency and 100k-row browser scroll profiling (Playwright/Chromium) are **UNVERIFIED / BLOCKED** in this container due to lack of Chromium and live database credentials.
