# VinaSheet Schema v2 & Migration Plan

## Schema Evolution (`v1` → `v2`)
Existing v1 workbooks stored only `cells: Record<string, string>` and `styles: Record<string, CellStyle>` inside a single `documents/{docId}` payload.

Schema v2 (`src/types.ts`, `src/utils/vinasheetSchema.ts`) is **100% additive and backward-compatible**:
- `ExcelPayload`: optional `schemaVersion?: 1 | 2`, `dateSystem?: '1900' | '1904'`, `revision?: number`, `chunked?: boolean`, `fidelityWarnings?: ExcelFidelityWarning[]`
- `ExcelSheet`: optional `schemaVersion?: 1 | 2`, `cellMeta?: Record<string, ExcelCellMeta>`, `rowCountHint?: number`, `autoFilterRange?: string`, `fidelityWarnings?: ExcelFidelityWarning[]`

## Idempotent Migration
- `readExcelPayloadCompat(raw)` accepts both v1 and v2 documents transparently without deleting unknown fields.
- `migrateExcelPayloadToV2(payload)` infers sparse `cellMeta` (leading zeros marked `isTextForced: true`, formulas classified as `VALID | STALE | UNSUPPORTED | ERROR`, dates, booleans, errors, numbers). Running it twice produces identical output.

## Chunked Subcollection Layout (No 1MB Limit, No 250k Docs)
- `/documents/{docId}/sheetChunks/{chunkId}` — 100-row blocks (sub-split if serialized size approaches `380 KB`, hard capped at `850 KB` in both client and `firestore.rules`). Immutable (`allow update: if false`).
- `/documents/{docId}/revisions/{revId}` — atomic logical commit manifest referencing the exact `chunkIds[]` and `contentHash`. Written **last** after all chunk batches commit so readers never observe half-old/half-new sheets. Immutable (`allow update: if false`).

## Dry-Run & Rollback
Use `migrateLegacySpreadsheetDocDryRun()` before writing any chunked revision:
1. Measure `legacyBytes`, `exceedsInlineLimit`, `chunkCount`, `maxSingleChunkBytes`.
2. Keep the original `payload` field on `documents/{docId}` intact until an authenticated reopen of the new revision succeeds.
3. Rollback requires only pointing back to `parentRevision` or deleting the unverified manifest (owner/admin only).
