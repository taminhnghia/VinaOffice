# Performance Comparison (V4.3.0 vs V4.4.0)

*All numbers below are exact measured outputs from Vite production builds in this workspace (`Node v22.24.0`). No synthetic Lighthouse or CWV scores are fabricated.*

| Metric | V4.3.0 Baseline | V4.4.0 Release Candidate | Change |
| --- | ---: | ---: | ---: |
| Vite production build time | `5.61s` | **`4.58s`** | **-18.4%** |
| PWA precache entries | `23 entries` | `23 entries` | `0` |
| PWA precache size | `2,415.52 KiB` | `2,419.50 KiB` | `+3.98 KiB` |
| Entry chunk (`index-*.js`) | `862.44 kB` (`224.07 kB` gzip) | `866.61 kB` (`225.67 kB` gzip) | `+4.17 kB` (`+1.60 kB` gzip) |
| Startup `modulepreload`: `data-templates` | `464.30 kB` (preloaded) | **Removed from startup `modulepreload`** | **-464.34 kB (-129.55 kB gzip)** |
| Remaining startup `modulepreload` chunks | `rolldown-runtime`, `data-templates`, `vendor-react`, `vendor-firebase`, `vendor-icons` | `rolldown-runtime`, `vendor-react`, `vendor-firebase`, `vendor-icons` | **-1 heavy chunk** |
| Lazy `vendor-office-io` chunk | `xlsx` + `docx` + `mammoth` + `jszip` | `exceljs` + `docx` + `mammoth` + `jszip` (`1,479.41 kB` / `423.14 kB` gzip) | Lazy-only (never preloaded on startup) |

## Architectural Improvements
- Extracted pure zero-asset `src/data/workspaceTemplateMeta.ts` and lazy-loaded `src/data/workspaceTemplates.ts` inside `src/App.tsx`.
- Excluded `data-templates` from `modulePreload.resolveDependencies` in `vite.config.ts`.
- Bumped Smart PWA Cache identifiers to `v44` (`vinaoffice-shell-v44`, `vinaoffice-editors-v44`, `vinaoffice-vendors-v44`). Safe cache cleanup preserves IndexedDB (`vinaoffice_local_drive_v2`) 100%.

## Remaining Unmeasured Metrics (Pending Live Staging)
- Real-user Core Web Vitals (LCP, INP, CLS, TTFB) and Lighthouse mobile/desktop scores are **NOT** recorded because live staging browser profiling is not available in this container.
