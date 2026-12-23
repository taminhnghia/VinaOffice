# Firestore Emulator Report — VinaOffice AI V4.5.0

- **Static Rules Lint (`npm run lint:rules`):** **PASS (0 errors)** via `@firebase/eslint-plugin-security-rules`.
- **Runtime Emulator Execution (`npm run test:rules`):** **BLOCKED in this container** because Java (`java`) is not installed (`java: not found`). Static lint is **NOT** counted as runtime authorization verification.
- **V4.5 Test Suite Improvements (`firestore.rules.test.ts`):**
  - Aligned every seeded document (`admins`, `users`, `documents`, `cmsConfig`, `organizations`, `meetRooms`) with exact `firestore.rules` field names and enum values (`shareMode: 'team_edit'`, `adminTier: 'super_admin'`, required `folder`, `starred`, `confidential`, `payload`, `lastEditedBy`, `plan`, `roomId`, `hostClientId`, `waitingRoomEnabled`, `notes`, `stateJson`).
  - Covers **25 `DIRTY_DOZEN_TESTS` cases** and **7 adversarial Vitest tests** (anonymous denial, two-account isolation, self-privilege escalation, collaborator hijack, unverified email spoofing, VinaMeet host/peer/signal isolation, cross-org denial, forged `cloudPaymentOrders`).
- **How to Verify:** Run `.github/workflows/ci.yml` via `workflow_dispatch` with `run_emulator_tests: true` (provisions Java 21) or run `npm run test:rules` locally with JDK 21 installed.
