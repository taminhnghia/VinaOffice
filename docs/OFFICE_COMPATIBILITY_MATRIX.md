# Office Compatibility Matrix — VinaOffice AI V4.5.0

| Format / Feature | Engine | Status | Notes |
|---|---|---|---|
| `.xlsx` Multi-sheet import/export | `exceljs@4.4.0` + JSZip pre-validation | `UNIT_TEST_VERIFIED` | Preserves formulas, styles, VND/percent/number formats, notes, widths, heights, merges |
| Large `.xlsx` (1,050 rows verified) | `spreadsheetWorkerRuntime.ts` (module Web Worker) | `UNIT_TEST_VERIFIED` | Emitted as lazy chunk `dist/assets/spreadsheetWorkerRuntime-*.js` with main-thread fallback |
| Corrupted `.xlsx` / ZIP bomb / path traversal | JSZip safety gate | `UNIT_TEST_VERIFIED` | Rejected cleanly before ExcelJS parsing |
| Legacy binary `.xls` (BIFF8 / OLE2) | Explicit guard | `UNIT_TEST_VERIFIED` | Rejected with Vietnamese guidance to save as `.xlsx`/`.csv` |
| `.csv` / `.tsv` UTF-8 (BOM, CRLF, `;`, quotes) | Pure RFC-4180 parser | `UNIT_TEST_VERIFIED` | Preserves Vietnamese diacritics |
| `.docx` import/export | `mammoth` + `docx` + JSZip safety | `IMPLEMENTED` | Existing V4.4 parity preserved |
| `.pptx` / VinaSlide Classic ↔ Ribbon | Native slide engine | `IMPLEMENTED` | Classic menu & workspace toggle preserved |
| `.pdf` | `pdfjs-dist` + `pdf-lib` + `jspdf` | `IMPLEMENTED` | Lazy chunk `vendor-pdf` excluded from startup preload |
