# TEST RESULTS — VINAOFFICE AI

- **Date:** 2026-12-20
- **Command:** `npm test` (`tsx --test tests/*.test.ts`)
- **Total Suites:** 4
- **Total Tests:** 13
- **Passed:** 13
- **Failed:** 0
- **Build Check:** `compile_applet` — **Build succeeded**
- **Type Check:** `tsc --noEmit` — **Passed (exit code 0)**

## Suites Covered
1. **Tool Registry Engine** (5/5 passed): 1:1 parity with `ALL_UTILITIES` (75 unique IDs), stats consistency, Vietnamese diacritic-insensitive search (`đ`/`Đ`), Admin CMS `disabledToolIds` filtering, smart tool chains & deep links.
2. **Security — `sanitizeDocumentHtml`** (1/1 passed): strips `<script>`, `<iframe>`, `on*` handlers, `javascript:`, `data:text/html`, preserves safe formatting.
3. **VinaSheet Formula Engine** (4/4 passed): column conversion, `parseCellRef`, `expandRange`, `SUM`/`IF`/direct `#CYCLE!`, Vietnamese 7-bracket PIT tax, number-to-Vietnamese words.
4. **NetViet & Vietnamese Text Engines** (3/3 passed): diacritic stripping, case transforms, Telex keystrokes (`modern`), Unicode ↔ TCVN3 round-trip, Vietnamese typography normalization.

## Real Issues Discovered During Testing
- **`FORM-01` (Medium — Backlog):** `evaluateCell` detects direct circular references (`=C2` ↔ `=C1` → `#CYCLE!`), whereas arithmetic expressions containing circular references (`=C2+1` ↔ `=C1+1`) currently coerce `#CYCLE!` to `0` via `toNumber()`. Documented in `docs/audit/VINAOFFICE_TECHNICAL_AUDIT.md`.

## Not Yet Automated
- Browser E2E flows (Playwright) for VinaDoc/VinaSheet/VinaMeet 2-tab calls.
- Firebase Firestore Rules Emulator unit tests (`@firebase/rules-unit-testing`).
