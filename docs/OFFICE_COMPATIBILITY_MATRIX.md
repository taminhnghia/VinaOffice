# Office Compatibility Matrix (V4.4.0)

| Format | Import | Export | Verified Status | Security & Fidelity Notes |
| --- | :---: | :---: | --- | --- |
| `.xlsx` (OpenXML Spreadsheet) | Yes | Yes | `UNIT_TEST_VERIFIED` | Migrated from `xlsx@0.18.5` to `exceljs@4.4.0` via `src/utils/safeXlsxAdapter.ts` + `src/workers/spreadsheetWorker.ts`. Pre-validates 15 MB cap, ZIP bomb & path traversal via JSZip. Preserves multi-sheet formulas (`=SUM`, cross-sheet refs), VND/percent/number `numFmt`, bold/italic/color/bg/align, dates, notes, column widths, row heights, merges, and Vietnamese Unicode. |
| `.xls` (Legacy BIFF8 Binary) | **Rejected** | No | `UNIT_TEST_VERIFIED` | Explicitly rejected with clear Vietnamese guidance (`save as .xlsx or .csv`) for security. |
| `.csv` / `.tsv` (UTF-8) | Yes | Yes | `UNIT_TEST_VERIFIED` | Pure RFC-4180 parser in `safeXlsxAdapter.ts` preserving Vietnamese UTF-8, stripping BOM, and handling escaped quotes. |
| `.docx` (Word OpenXML) | Yes | Yes | `UNIT_TEST_VERIFIED` | `docx` + `mammoth` roundtrip verified (`tests/reliability.test.ts`); 25 MB + ZIP bomb/traversal guard preserved. |
| `.pptx` (PowerPoint OpenXML) | Yes | Yes | `UNIT_TEST_VERIFIED` | `JSZip` slide XML ordering + Vietnamese text verified; VinaSlide supports Ribbon ↔ Classic LibreOffice Impress layout toggle. |
| `.pdf` | Yes | Yes | `IMPLEMENTED_NOT_TESTED` (browser) | `pdfjs-dist` + `pdf-lib` + `jspdf` lazy-loaded in `vendor-pdf`. |
