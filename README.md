# VinaOffice AI — V4.4.0 Stable Release Candidate

Vietnamese Digital Workplace & AI Productivity Platform (`https://www.vinaoffice.asia/`).

## Current Status (Honest Classification)
- **Version:** `4.4.0` (**Stable Release Candidate**)
- **Strategy:** Vercel First — Commercial Ready — **No Automatic Paid Service Activation**
- **Serverless Budget:** `12/12` preserved
- **Preserved Scope:** 75 utilities, 35 AI routes, 8 AI agents, 12 template categories, 6 application groups, VinaSlide Ribbon ↔ Classic mode
- **Production Dependency Audit (`npm audit --omit=dev`):** **0 critical, 0 high, 4 moderate** (build-time PWA only)
- **Tests:** **32/32 suites, 70/70 tests PASS** (`npm run typecheck`: 0 errors, `npm run lint:rules`: 0 errors)

## Quick Commands
- `npm ci --legacy-peer-deps --no-audit --no-fund` — deterministic install
- `npm run typecheck` — TypeScript check
- `npm test` — run automated unit & contract suites
- `npm run lint:rules` — lint `firestore.rules`
- `npm run build` — production Vite build + Smart PWA Cache `v44`
- `npm run test:rules` — run Firestore Rules Emulator suite (requires Java 21)

## Key V4.4 Documentation
- [docs/V44_RELEASE_REPORT.md](docs/V44_RELEASE_REPORT.md)
- [docs/DEPENDENCY_SECURITY_REPORT.md](docs/DEPENDENCY_SECURITY_REPORT.md)
- [docs/PERFORMANCE_COMPARISON_V43_V44.md](docs/PERFORMANCE_COMPARISON_V43_V44.md)
- [docs/FIRESTORE_EMULATOR_REPORT.md](docs/FIRESTORE_EMULATOR_REPORT.md)
- [docs/E2E_TEST_REPORT.md](docs/E2E_TEST_REPORT.md)
- [docs/OFFICE_COMPATIBILITY_MATRIX.md](docs/OFFICE_COMPATIBILITY_MATRIX.md)
- [docs/STORAGE_CONFIGURATION_GUIDE.md](docs/STORAGE_CONFIGURATION_GUIDE.md)
- [docs/PAYMENT_INTEGRATION_GUIDE.md](docs/PAYMENT_INTEGRATION_GUIDE.md)
- [docs/COMMERCIAL_INFRASTRUCTURE_GUIDE.md](docs/COMMERCIAL_INFRASTRUCTURE_GUIDE.md)
- [docs/DESKTOP_RELEASE_VERIFICATION.md](docs/DESKTOP_RELEASE_VERIFICATION.md)
- [docs/VERCEL_DEPLOYMENT_VERIFICATION.md](docs/VERCEL_DEPLOYMENT_VERIFICATION.md)
- [docs/PRODUCTION_ACTIVATION_CHECKLIST.md](docs/PRODUCTION_ACTIVATION_CHECKLIST.md)
- [docs/ROLLBACK_GUIDE.md](docs/ROLLBACK_GUIDE.md)
