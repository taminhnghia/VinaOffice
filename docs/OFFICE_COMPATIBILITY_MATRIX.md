# Core Office Compatibility Matrix (V4.6.0)

| App | Supported & Tested | Limitations / Notes |
| --- | --- | --- |
| VinaDoc | Editing, layout, tables, images, fonts, autosave, DOCX & PDF export | Full Word macro/VBA execution not supported on web |
| VinaSheet | Formulas, styles, merges, notes, VND format, CSV (BOM/semicolon/CRLF), 1,000+ rows, ExcelJS Web Worker (`spreadsheetWorkerRuntime-*.js`) | Legacy binary `.xls` (BIFF8/OLE2) intentionally rejected with clear message |
| VinaSlide | Ribbon ↔ Classic toggle, layouts, playback, speaker notes, PPTX export | Complex proprietary PowerPoint 3D transitions not reproduced 1:1 |
| VinaPDF | Viewing, merge, split, rotate, watermark, form tools | Enterprise HSM hardware e-signature out of scope |
| Nét Việt | Web-level Telex/VNI/Unicode helper inside compatible editors | Not an OS-wide system keyboard driver |
