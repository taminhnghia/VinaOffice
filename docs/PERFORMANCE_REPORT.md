# Performance & PWA Report (V4.6.0)

- **Production Vite Build:** `✓ built in 5.69s` with deep route/editor/modal code-splitting.
- **Dedicated Spreadsheet Web Worker:** emitted separately as lazy `dist/assets/spreadsheetWorkerRuntime-*.js` so ExcelJS parsing never freezes the UI thread.
- **Smart PWA Cache:** bumped to isolated `vinaoffice-shell-v460`, `vinaoffice-editors-v460`, `vinaoffice-vendors-v460` — updates never wipe unsaved user work or IndexedDB Vault V3 files.
- **Firebase Efficiency:** startup avoids unnecessary global listeners; master data and billing catalogs served cleanly via lightweight JSON endpoints.
