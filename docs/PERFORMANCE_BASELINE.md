# VINAOFFICE AI — PERFORMANCE BASELINE (V4.2.0)

> Mọi số liệu dưới đây được **đo trực tiếp** từ lệnh `npm run build` (`vite build` + Rolldown) ngày `2026-12-22`. Không có điểm Lighthouse giả lập nào được bịa đặt.

- **Thời gian Build:** `6.14s`
- **PWA Precache:** `153 entries` (`22,978.34 KiB`)
- **Trạng thái đo Core Web Vitals thực tế (LCP/CLS/INP):** `PLANNED` (chưa đo trên thiết bị thật qua production Lighthouse)

## Bảng Kích thước Chunk Chính (Thực đo)

| Chunk | Minified (kB) | Gzip (kB) | Ghi chú |
|---|---:|---:|---|
| `vendor-pdf` | `1,726.11` | `560.82` | Tải lười khi dùng PDF/xuất bản |
| `WordEditor` | `1,300.06` | `275.46` | Trình soạn thảo VinaDoc |
| `vendor-office-io` | `968.26` | `306.15` | Cảnh báo `INEFFECTIVE_DYNAMIC_IMPORT` (được import tĩnh ở nhiều view phụ) |
| `index` (shell entry) | `905.52` | `237.61` | Entry point chính sau code-splitting |
| `ExcelEditor` | `894.24` | `177.04` | Trình bảng tính VinaSheet |
| `vendor-firebase` | `636.75` | `190.25` | Firebase SDK |
| `PowerPointEditor` | `536.81` | `111.36` | VinaSlide (Ribbon + Classic Impress mode) |
| `vendor-charts` | `535.10` | `149.52` | Recharts (`react-is@19.3.1`) |
| `VinaBookChatView` | `520.80` | `101.36` | VinaBook + VinaChat + VinaSnap + VinaMood |
| `data-templates` | `464.30` | `130.08` | Dữ liệu kho mẫu |
| `vendor-react` | `389.71` | `118.61` | React 19 runtime |
| `OfficeProSuiteModals` | `240.72` | `72.87` | Bộ hộp thoại Office nâng cao |
| `VinaMeetRoomModal` | `227.31` | `52.37` | Phòng họp video + bảng trắng |
| `SalesLandingPage` | `184.10` | `47.08` | Trang giới thiệu thương mại |
| `AdminCmsView` | `186.16` | `34.65` | Quản trị + Production Activation Center |
| `VinaDriveCloudView` | `113.31` | `26.21` | VinaDrive + Vault V3 |
| `VinaPdfModuleView` | `101.13` | `23.59` | VinaPDF Studio |

## Đề xuất tối ưu cho chu kỳ sau (`PLANNED`)
1. Gỡ import tĩnh `src/utils/officeIO.ts` khỏi các panel không cần thiết để giải quyết cảnh báo `INEFFECTIVE_DYNAMIC_IMPORT`.
2. Đánh giá tách `WordEditor` và `vendor-pdf` thành chunk con theo tính năng.
3. Chạy Lighthouse trên URL production `https://www.vinaoffice.asia/` sau khi deploy V4.2.0.
