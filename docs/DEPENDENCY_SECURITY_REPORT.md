# BÁO CÁO BẢO MẬT PHỤ THUỘC (`npm audit --omit=dev`) — V4.3.0

- **Ngày kiểm tra:** `2026-12-23`
- **Lệnh xác minh:** `npm audit --omit=dev --json`
- **Tổng số cảnh báo runtime:** **9** (`critical`: **0**, `high`: **5**, `moderate`: **4**, `low`: **0**)

## Bảng chi tiết cảnh báo

| Gói phụ thuộc | Mức độ | Fix upstream | Ảnh hưởng & Biện pháp giảm thiểu |
|---|---|---|---|
| `firebase`, `@firebase/firestore`, `@firebase/firestore-compat`, `@grpc/grpc-js` | `high` (4) | Có (nâng cấp major/breaking) | Nhánh client web + gRPC; **không chạy `npm audit fix --force`** để tránh phá vỡ tương thích Firebase/Vite 8 trong bản V4.3 Pilot. Theo dõi nâng cấp có kiểm thử emulator ở V4.4. |
| `xlsx` (`0.18.5`) | `high` (1) | **Không có bản vá trên npm** | Rủi ro Prototype Pollution / ReDoS khi phân tích tệp Excel không tin cậy. **Đã giảm thiểu trong V4.3:** chỉ phân tích tệp do người dùng chọn phía client (`local-only`), ép giới hạn `MAX_SPREADSHEET_FILE_BYTES = 15 MB` và kiểm tra an toàn ZIP (`MAX_ZIP_ENTRIES = 1,500`, `MAX_DECOMPRESSED_BYTES = 80 MB`, chặn path traversal `..`). Lộ trình dài hạn: đánh giá chuyển sang `exceljs` ở V4.4. |
| `glob`, `minimatch`, `workbox-build`, `vite-plugin-pwa` | `moderate` (4) | Có | Chỉ dùng ở **thời điểm build (SW generation)**, không thực thi trên dữ liệu người dùng cuối khi runtime. |

## Lý do KHÔNG chạy `npm audit fix --force`
- Đảm bảo khóa phiên bản ổn định của `react-is@^19.0.0`, `esbuild@^0.28.0`, `vite@8.4.2`, và `firebase` đã vượt qua `npm ci --dry-run` + `61/61` tests.
- Mọi nâng cấp major Firebase hoặc thay thế `xlsx` sẽ được thực hiện trên nhánh riêng kèm kiểm thử hồi quy đầy đủ (V4.4).

## Rào chắn bảo mật tệp không tin cậy đã xác minh (`UNIT_TEST_VERIFIED`)
- `src/utils/fileHelpers.ts`: `assertSafeImportFileSize`, `validateZipArchiveSafety`.
- `src/utils/officeIO.ts`: chặn trước khi gọi `mammoth`, `xlsx`, `jszip` trong `importDocxToHtml`, `importXlsxFile`, `importPptxToSlides`, `importLocalFileToDocument`.
- `src/utils/privacyDiagnostics.ts`: tự động che (`[REDACTED]`) các trường nhạy cảm (`apiKey`, `token`, `secret`, `password`, `documentHtml`) khi xuất báo cáo chẩn đoán.
