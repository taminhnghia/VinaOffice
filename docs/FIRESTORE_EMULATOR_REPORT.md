# Firestore Emulator Report — VinaSheet Upgrade (`v4.8.0-rc.1`)

## Static Security Lint (`npm run lint:rules`)
- **Result:** `PASS` (`eslint firestore.rules` exited with code `0`, zero warnings/errors).

## New Rules & Indexes Added
- `/documents/{docId}/sheetChunks/{chunkId}`: validated by `isValidSheetChunk()`, inherits parent document RBAC (`canReadDocData` / `canEditDocData` / `isAdmin`), immutable (`allow update: if false`), `dataJson.size() <= 850000`, delete limited to owner/admin.
- `/documents/{docId}/revisions/{revId}`: validated by `isValidSheetRevision()`, inherits parent document RBAC, immutable (`allow update: if false`), `parentRevision < revision`, delete limited to owner/admin.
- Composite indexes added to `firestore.indexes.json` for `sheetChunks` and `revisions` (`docId ASC, revision DESC`).

## Adversarial Emulator Test Suite (`firestore.rules.test.ts`)
Added test case `VS024–VS027`:
- Owner create allowed, chunk update denied (immutable)
- Listed collaborator create revision allowed
- Stranger read/write denied on `sheetChunks` and `revisions`
- `team_view` viewer write denied; collaborator delete of revision denied

## Execution Status in This Container
- **Java 21 Firestore Emulator:** **BLOCKED** (Java 21 runtime is not installed in this container).
- **CI Integration:** `.github/workflows/ci.yml` has been updated with `set -o pipefail` and automatic `firestore_rules_emulator` execution on pushes and PRs so real emulator results are captured in CI.
