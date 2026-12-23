# Firestore Emulator Test Report (V4.4.0)

- **Overall Status:** **BLOCKED (Java 21 not installed in this container)**
- **Static Rules Lint (`npm run lint:rules`):** **PASS (0 errors)**
- **Suite File Upgraded:** `firestore.rules.test.ts`

## Critical Defect Fixed in V4.4.0
In V4.3.0, `firestore.rules.test.ts` only exported the static `DIRTY_DOZEN_TESTS` metadata array and contained **zero runnable Vitest test cases**. Running `npx vitest run firestore.rules.test.ts` in CI would have failed with `"No test suite found"`.

## What Was Added
- Preserved `export const DIRTY_DOZEN_TESTS` (expanded from 22 to **25 adversarial cases**, adding anonymous read denial, cross-organization isolation, and client-forged `cloudPaymentOrders`).
- Added a full runnable `describe('VinaOffice AI Firestore Security Rules (Emulator Adversarial Suite)', ...)` using `@firebase/rules-unit-testing` + `vitest`:
  1. Anonymous read/write denial on `/documents`, `/users`, `/admins`, `/trialLeads`.
  2. Two-account isolation on private documents and user profiles.
  3. Self-privilege escalation blocks on `/users`, `/admins`, and `/cmsConfig/global`.
  4. Collaborator ownership/`shareMode` hijack and immutable `type` tampering blocks.
  5. Unverified email spoofing and `trialLeads` scraping blocks.
  6. Non-host VinaMeet `hostUid` hijack, peer impersonation, and third-party signal snooping blocks.
  7. Cross-organization `/organizations/{orgId}` isolation (`ownerUid`) and forged client-side `/cloudPaymentOrders` status/amount blocks.

## How to Run (CI / Owner Machine)
1. Trigger `.github/workflows/ci.yml` via `workflow_dispatch` with `run_emulator_tests: true` (uses Temurin Java 21 automatically).
2. Or locally with Java 21 installed: `npm run test:rules`.
