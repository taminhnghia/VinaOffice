# SO SÁNH HIỆU NĂNG V4.2.0 → V4.3.0

Tất cả số liệu dưới đây được đo trực tiếp từ `npm run build` (`vite build` + `vite-plugin-pwa`) trên cùng môi trường Node `v22.24.0`. **Không ước lượng hoặc giả lập điểm Lighthouse.**

| Chỉ số đo được | V4.2.0 Baseline | V4.3.0 Public Beta Candidate | Chênh lệch |
|---|---:|---:|---:|
| Thời gian `vite build` | `6.14s` | **`5.61s`** | **`-0.53s` (`-8.6%`)** |
| Số mục PWA Precache | `153 entries` | **`23 entries`** | **`-130 entries` (`-85.0%`)** |
| Dung lượng PWA Precache | `22,978.34 KiB` | **`2,415.52 KiB`** | **`-20,562.82 KiB` (`-89.5%`)** |
| Entry `index-*.js` (raw) | `905.52 kB` | **`862.44 kB`** | **`-43.08 kB` (`-4.8%`)** |
| Entry `index-*.js` (gzip) | `237.61 kB` | **`224.07 kB`** | **`-13.54 kB` (`-5.7%`)** |
| Cảnh báo `INEFFECTIVE_DYNAMIC_IMPORT` | `1` (`officeIO.ts`) | **`0`** | **Đã loại bỏ hoàn toàn** |
| `vendor-pdf` trong `modulepreload` | Có (`1,726.11 kB`) | **Đã gỡ** (`1,526.34 kB` lazy) | **`-1,726.11 kB` tải sớm** |
| `vendor-office-io` trong `modulepreload` | Có (`968.26 kB`) | **Đã gỡ** (`968.47 kB` lazy) | **`-968.26 kB` tải sớm** |
| `vendor-charts` trong `modulepreload` | Có (`535.10 kB`) | **Đã gỡ** (`535.10 kB` lazy) | **`-535.10 kB` tải sớm** |
| Tổng JS `modulepreload` đã cắt khỏi HTML khởi động | — | — | **`-3,229.47 kB` (raw)** |

## Nguyên nhân gốc & giải pháp đã áp dụng
1. **Tách `src/utils/fileHelpers.ts` (0 dependency):** Chuyển hướng 17 file nhẹ vốn chỉ dùng `downloadBlob`, `sanitizeFilename`, `resolveWordMarginsCm`, `printDocumentReliable` khỏi `officeIO.ts`. Gỡ hẳn cảnh báo `INEFFECTIVE_DYNAMIC_IMPORT` và ngăn Rolldown kéo `xlsx`/`docx`/`mammoth`/`jszip`/`jspdf`/`pdfjs-dist` vào đồ thị khởi động.
2. **Selective Precache + Bounded Runtime Caching (`vite.config.ts`):** Loại trừ `assets/aistudio/**/*`, ảnh mẫu `tpl_*.jpg` / `slide_*.jpg` / `vina_template_*.jpg`, và chunk nặng khỏi precache cài đặt lần đầu. Chuyển editor/vendor sang `runtimeCaching` có giới hạn (`vinaoffice-editors-v43`: tối đa 24 mục, `vinaoffice-vendors-v43`: tối đa 20 mục, 30 ngày).
3. **Tinh chỉnh `build.modulePreload.resolveDependencies` & `manualChunks`:** Cắt 3 chunk nặng (`vendor-pdf`, `vendor-office-io`, `vendor-charts`) khỏi thẻ `<link rel="modulepreload">` trong `dist/index.html`; đưa `react-is` vào `vendor-react`.
4. **Lazy-load `ProductionActivationCenterModal`:** Tách modal quản trị khỏi gói khởi động chính bằng `React.lazy` + `Suspense`.

## Hạng mục đo lường còn chờ (trung thực)
- **Remaining `modulepreload` có thể tối ưu tiếp ở V4.4:** `data-templates` (`464.30 kB`) và `vendor-firebase` (`636.75 kB`) vẫn nằm trong HTML `modulepreload` khởi động; có thể tiếp tục lazy-load khi tách luồng khách chưa đăng nhập.
- **Core Web Vitals / Lighthouse (LCP, INP, CLS):** `PLANNED` — chưa đo trên trình duyệt thực tế / Vercel production URL.
