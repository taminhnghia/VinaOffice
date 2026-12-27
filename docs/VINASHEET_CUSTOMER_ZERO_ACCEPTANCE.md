# VinaSheet Customer Zero Acceptance Guide (TIM & Mr. Dot)

## Pilot Reference
- **Source of Truth (during validation):** Google Sheets `1betcVzZf6d4fvKR1BTSj7lqFsyMfjtJB6pXvNgoIYzg`, tab `Pilot T01`.
- **Current Pilot T01 Status:** **NOT RUN / BLOCKED** (this environment has no authorized Google Sheets access or real user session).
- **Synthetic Benchmark Status:** **PASS** on synthetic Pilot T01-shaped fixture (`VS028–VS034`: 10 rows `VO001–VO010`, `HOLD=8`, `PUBLISHED=1`, `PUBLISHED_HISTORY=1`, `'000123'`, multiline caption, `UNVERIFIED` media flag, duplicate publishing guard, dry-run diff).

## Independent Acceptance Checklist (Mr. Dot)
1. **Import without truncation:** Export `Pilot T01` from Google Sheets as `.xlsx` or `.csv` and import into VinaSheet (use the 8-step CSV Wizard for `.csv`). Verify row count is 10 (`VO001–VO010`) and all 9 columns are intact.
2. **Leading-zero & multiline fidelity:** Confirm text ID `000123` stays `000123` (never `123`) and Vietnamese multiline captions + marker `PILOT-2712-1935` are preserved after save and export.
3. **Formulas & Dashboard:** Confirm `COUNTA=10`, `COUNTIF HOLD=8`, `PUBLISHED=1`, `PUBLISHED_HISTORY=1` match between the sheet and **Quản trị nội dung** panel.
4. **Duplicate publishing guard:** Attempt to change a `PUBLISHED` or `PUBLISHED_HISTORY` row back to `READY` without an override reason — confirm VinaSheet blocks it.
5. **Cloud save & independent reopen:** Sign in as an authorized user, edit a cell, wait for **"Đã lưu lên đám mây"**, hard-refresh (`Ctrl+Shift+R`), then reopen the document in a separate incognito/second browser context and verify identical data.
6. **Export round-trip:** Export `.xlsx` and safe `.csv` (UTF-8 BOM, formula-injection escaped) and reopen in Excel/Google Sheets to verify zero corruption.
7. **Rollback check:** Verify original Google Sheet remains untouched as the authoritative record until final sign-off.
