# Dependency Security Report (V4.6.0)

- `npm audit --omit=dev --json`: **`{"info":0,"low":0,"moderate":3,"high":0,"critical":0,"total":3}`**
- **0 Critical, 0 High vulnerabilities.**
- **3 Moderate items:** transitive build-time chain `glob` → `workbox-build` → `vite-plugin-pwa`. We deliberately do NOT run `npm audit fix --force` to avoid breaking Vite 8 / PWA bundling.
- Zero `xlsx` dependency (replaced by `exceljs: 4.4.0` + `safeXlsxAdapter.ts`).
- `react-is@^19.0.0` and `esbuild@^0.28.0` pinned cleanly; `npm ci --dry-run --legacy-peer-deps` PASS.
- Zero `VITE_` secret fallbacks anywhere in `api/`, `src/`, `server.ts`, or `index.html`.
