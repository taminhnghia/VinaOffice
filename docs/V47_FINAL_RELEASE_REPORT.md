# VinaOffice AI — V4.7.0 Final Release Report

- **Release Version:** `4.7.0`
- **Truthful Release State:** **`CODE_COMPLETE_CANDIDATE`** *(NOT `PRODUCTION_READY` / NOT `LIVE` until blocked external runtime checks pass)*
- **Baseline Version & Reference Commit:** `4.6.0` (ref `9e2f6b9`) — *note: `.git` is not present inside this workspace container; no remote push or commit SHA generation could be executed directly from here.*
- **Strategy:** `CODE FIRST – SERVICES LAST – ONE-TIME SETUP – GO LIVE`
- **Website:** `https://www.vinaoffice.asia/`
- **Serverless Function Budget:** **`12 / 12`** preserved (exact 12 `.ts` files outside `api/_lib/`)

---

## 1. Completed V4.7.0 Features & Hardening

1. **Fail-Closed Durable Payment Repository Factory (`api/_lib/paymentRepositoryFactory.ts`):**
   - Replaced unconditional default `MemoryPaymentRepository` usage across all payment routes (`checkout`, `orders`, `orders/cancel`, `webhook/payos`, `reconcile`, `refund`, `admin/diagnostics`).
   - Production runtime (`NODE_ENV === 'production' || Boolean(VERCEL)`, outside `DEMO_MODE=true`) **strictly fails closed** (`503` / `mode: 'unavailable'`) when `FIREBASE_PROJECT_ID` or server-only credentials are missing — zero silent fallback to in-memory storage.
   - `MemoryPaymentRepository` is isolated strictly to `DEMO_MODE=true` or isolated test runs.
   - Added real credential-free connectivity probe (`probePaymentRepositoryHealth()`) invoked by `GET /api/admin/health-probe` and the new **"Kiểm tra kết nối DB thực tế"** button inside `ProductionActivationCenterModal.tsx`. `PAYMENT_DB_VERIFIED=true` alone is NEVER accepted as proof of durability.
2. **Server-Only Google OAuth2 RS256 Token Provider (`api/_lib/firestoreAuthToken.ts`):**
   - Zero extra npm dependencies (uses Node.js built-in `crypto` RS256 signing).
   - Supports raw JSON or base64 `FIREBASE_SERVICE_ACCOUNT_KEY` / `FIREBASE_STORAGE_SERVICE_ACCOUNT` or dev-only `FIRESTORE_REST_ACCESS_TOKEN`.
   - Caches access tokens and automatically refreshes 120 seconds before expiry.
   - Strict HTTPS host allowlist (`oauth2.googleapis.com`, `www.googleapis.com`) preventing SSRF; never logs private keys or access tokens.
3. **Firestore Transaction Safety (`api/_lib/paymentRepository.ts`):**
   - `commitPaymentActivationAtomic()` re-reads `order`, `event`, `txRef`, and `entitlement` **inside** the Firestore transaction.
   - Applies optimistic concurrency `currentDocument.updateTime` preconditions.
   - Bounded contention retry (`runWithContentionRetry`, up to 3 attempts on `409`/`ABORTED`/`CONTENTION`/`429`/`503`).
   - Guards against overwriting newer entitlement `expiresAtMs` values on concurrent activations.
4. **Multi-Tenant Organization Billing RBAC (`api/_lib/orgAuthz.ts`):**
   - Server-side membership verification with separate roles (`owner`, `admin`, `finance_manager`, `manager`, `editor`, `member`).
   - Rejects non-members (`NOT_A_MEMBER`), suspended members (`MEMBER_SUSPENDED`), and insufficient roles (`INSUFFICIENT_ROLE`) on `POST /api/payments/checkout` and billing operations.
5. **Unified 6-State Administration Status (`api/_lib/readinessState.ts`):**
   - Added `AdminServiceStatus`: `NOT_CONFIGURED | CONFIGURED | VERIFIED | UNAVAILABLE | DISABLED | ACTIVE`.
   - `mapReadinessToAdminStatus()` never reports `VERIFIED` or `ACTIVE` from env configuration alone without a verified runtime probe.
6. **Interactive Isolated Demo Sandbox (`src/demo/demoEnvironment.ts`, `src/components/DemoModeBanner.tsx`):**
   - Added `finance_manager` user, second org (`demo_org_nexo`), and full `DemoWorkspaceStore` CRUD (`createDocument`, `updateDocument`, `deleteDocument`, Vietnamese `searchDocuments`, authorized `reset`).
   - Mounted `<DemoModeBanner />` (renders `null` unless `isDemoModeActive()` is true).
   - Added `POST /api/demo/reset` (strictly blocked with `403` outside `DEMO_MODE`).
7. **AI Governance & i18n Completeness (`src/services/aiConsentAndQuotaService.ts`, `src/i18n.ts`):**
   - Added `OrgAiPolicy` and `AiAuditRecord` enforcement (`ORG_AI_DISABLED`, `ORG_BUDGET_EXCEEDED`, `ROLE_NOT_ALLOWED`, `CONSENT_REQUIRED`).
   - Added `findMissingTranslations()` confirming 100% VI/EN parity with zero missing or empty keys.
8. **Dispatched Routes & Version Synchronization (`api/_lib/aiRouteHandlers.ts`, `server.ts`, `vercel.json`, `src/config/masterData.ts`, `.env.example`):**
   - Synchronized `package.json`, `/api/health`, `/api/master-data`, `src/version.ts`, `vite.config.ts` (`v470`), `src/utils/safePwaUpdate.ts` (`v470`), and `UnifiedAppShellNav.tsx` to **`4.7.0`**.
   - Exposed `repositoryMode` on `/api/health` (minimal, credential-free) and `adminStatuses` on `GET /api/admin/diagnostics`.
   - Added 3 dispatched routes preserving exact **12/12** serverless budget: `POST /api/payments/refund`, `GET /api/admin/health-probe`, `POST /api/demo/reset`.
   - Added `FIRESTORE_DATABASE_ID=` and `FIREBASE_SERVICE_ACCOUNT_KEY=` to `.env.example`.
9. **CI & Responsive E2E Updates (`.github/workflows/ci.yml`, `tests/e2e/smoke.spec.ts`):**
   - Added VI/EN translation completeness check, production `npm audit --omit=dev --audit-level=high` gate, and `actions/upload-artifact@v4` report retention.
   - Added responsive viewport checks (`360×800`, `390×844`, `768×1024`, `1280×720`) and demo isolation assertions to `tests/e2e/smoke.spec.ts`.

---

## 2. Verification Results (Executed Locally)

| Check | Status | Evidence / Result |
| :--- | :--- | :--- |
| Deterministic install dry-run | **PASS** | `npm ci --dry-run --legacy-peer-deps --no-audit --no-fund` exited `0` |
| TypeScript check | **PASS** | `npm run typecheck` (`tsc --noEmit`) — `0` errors |
| VI/EN translation parity | **PASS** | `findMissingTranslations()` — `missingInEn: []`, `missingInVi: []`, `emptyValues: []` |
| Firestore Rules static lint | **PASS** | `npm run lint:rules` — `0` errors |
| Automated unit & contract tests | **PASS** | **`48/48` suites, `104/104` tests PASS** (`0` fail, `0` cancelled, `0` skipped, `0` todo; ~72s) |
| Production Vite build | **PASS** | `npm run build` — built in `5.68s`; `dist/assets/spreadsheetWorkerRuntime-BVU8OlC3.js` (`1016K`) emitted; PWA `v470` generated |
| Vercel serverless budget | **PASS** | Exact **`12/12`** `.ts` files outside `api/_lib/` |
| Production dependency audit | **PASS (0 high/critical)** | `npm audit --omit=dev --json` → **`0 critical, 0 high, 3 moderate, 0 low, 0 info`** (build-time PWA deps) |
| Secret exposure scan | **PASS** | Zero `process.env.VITE_*` / `import.meta.env.VITE_*` secret reads across `api/` and `src/` |

---

## 3. Skipped / Blocked Checks & Remaining Blockers

| Check / Blocker | Status | Reason / Action Required |
| :--- | :--- | :--- |
| Firestore Rules Emulator runtime test | **BLOCKED (`NO_JAVA`)** | Java 21 runtime is unavailable in this container. Run via GitHub Actions `workflow_dispatch` (`run_emulator_tests: true`). |
| Live Staging Playwright E2E | **BLOCKED (`NO_PLAYWRIGHT`)** | Playwright & Chromium binaries are not installed in this container and require `STAGING_BASE_URL` + isolated staging accounts. Run via GitHub Actions (`run_e2e_smoke: true`). |
| Git commit / push & live Vercel SHA check | **PENDING (`NO_GIT`)** | Workspace container has no `.git` directory or remote credentials. Commit/push via GitHub panel, then confirm deployed SHA matches `GET /api/health` (`version: "4.7.0"`). |
| Real payOS v2, Resend, Gemini, Firestore DB connectivity | **PENDING OWNER CONFIG** | Not auto-activated per `CODE FIRST – SERVICES LAST` policy. Configure server env vars once in Vercel, then run `GET /api/admin/health-probe` and sandbox end-to-end tests. |
| Desktop installer artifacts | **PENDING CI** | Trigger desktop build workflow after committing V4.7.0. |

---

## 4. Demo Workflow Verification

- Demo mode is strictly gated by `DEMO_MODE=true` (server) / `VITE_DEMO_MODE=true` (client).
- Outside demo mode, `GET /api/demo/bootstrap` and `POST /api/demo/reset` return **`403`** (verified by automated tests).
- Inside demo mode, `DemoWorkspaceStore` supports isolated CRUD (`word`, `excel`, `ppt`, `pdf`), Vietnamese search/filtering, and authorized reset with audit logging.
- AI responses in demo mode explicitly carry `isDemoSample: true`, `processedByAi: false`, and `[MẪU DEMO — KHÔNG PHẢI AI TRỰC TIẾP]`.

---

## 5. Required One-Time Production Configuration (Owner Controlled)

Set server-only variables in Vercel (never prefix with `VITE_`):
- `FIREBASE_PROJECT_ID`, `FIRESTORE_DATABASE_ID`, `FIREBASE_SERVICE_ACCOUNT_KEY` (JSON or base64)
- `GEMINI_API_KEY` (server-side AI routes)
- `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` (keep `PAYMENT_LIVE_ENABLED=false` until sandbox + probe pass)
- `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS`, `EMAIL_ALLOWED_DOMAINS`
- `OWNER_ADMIN_EMAILS` (verified admin access to `/api/admin/diagnostics` and `/api/admin/health-probe`)
- Keep `DEMO_MODE` unset / `false` in production.

---

## 6. Rollback Readiness

- All payment collections and mutations remain fail-closed (`PAYMENT_LIVE_ENABLED=false` by default; `503` if durable repository is unavailable in production).
- Zero destructive database migrations or document deletions exist (`deleteCustomerDocsOnExpiry: false`).
- Smart PWA cache is versioned (`v470`), allowing instant rollback by redeploying the previous Vercel deployment (`V4.6.0` / `9e2f6b9`) with zero data loss.
