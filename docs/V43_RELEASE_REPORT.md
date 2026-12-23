# VINAOFFICE AI — BÁO CÁO PHÁT HÀNH V4.3.0 (PUBLIC BETA CANDIDATE)

- **Phiên bản:** `4.3.0` (`2026-12-23`)
- **Nền tảng cơ sở (Baseline):** V4.2.0 (`18133419188985bb7191d4c17392399e21670f90`)
- **Chiến lược:** `VERCEL FIRST – COMMERCIAL LATER` (không tự động kích hoạt dịch vụ trả phí mới)
- **Phân loại phát hành:** **Public Beta Candidate** (chưa gắn nhãn *Public Beta Verified* vì chưa chạy kiểm tra live trên `https://www.vinaoffice.asia/api/health`, Playwright E2E trên staging/live và Firestore Emulator trên Java 21)

## Tóm tắt kết quả xác minh thực tế

| Cổng kiểm tra | Kết quả đo được | Nhãn trạng thái |
|---|---|---|
| `npm ci --dry-run` | Exit code `0` (giữ `react-is@^19.0.0`, `esbuild@^0.28.0`) | `UNIT_TEST_VERIFIED` |
| `npm run typecheck` (`tsc --noEmit`) | Exit code `0` (`0` lỗi) | `UNIT_TEST_VERIFIED` |
| `npm test` | **29/29 suites, 61/61 tests PASS**, `0` fail, `0` skip (`67.6s`) | `UNIT_TEST_VERIFIED` |
| `npm run lint:rules` (`eslint firestore.rules`) | `0` lỗi, `0` cảnh báo | `UNIT_TEST_VERIFIED` |
| `npm run build` (`vite build`) | `✓ built in 5.61s`, `0` cảnh báo `INEFFECTIVE_DYNAMIC_IMPORT` | `UNIT_TEST_VERIFIED` |
| PWA Precache | **23 entries (`2,415.52 KiB`)**, giảm **-89.5%** so với V4.2 (`153 entries / 22,978.34 KiB`) | `UNIT_TEST_VERIFIED` |
| Vercel Serverless Budget | `12 / 12` hàm (`api/ai/dispatch.ts` + `vercel.json` rewrites) | `UNIT_TEST_VERIFIED` |
| `firestore.rules` triển khai live | Đã deploy từ chu kỳ trước (không đổi schema phá hủy trong V4.3) | `LIVE_VERIFIED` |
| Firestore Rules Emulator (Java 21) | Chưa có Java 21 trong sandbox nội bộ; chạy qua CI `workflow_dispatch` | `CONFIG_REQUIRED` |
| Playwright E2E (`tests/e2e/smoke.spec.ts`) | Đã cập nhật kiểm tra `4.3.0`, `360×740` & `390×844`; chưa chạy trên live URL | `IMPLEMENTED` |
| Xác minh `https://www.vinaoffice.asia/api/health` | Chờ push GitHub và triển khai Vercel để đối chiếu SHA/version live | `CONFIG_REQUIRED` |
| Dịch vụ thương mại (10 dịch vụ) | Khóa an toàn trong `runtimeCapabilities.ts` | `CONFIG_REQUIRED` / `BLOCKED` / `PLANNED` |

## Bảo toàn toàn vẹn hệ sinh thái
- Giữ nguyên **75 tiện ích**, **35 AI routes**, **8 trợ lý AI giám sát**, **12 nhóm mẫu tiếng Việt**, **6 nhóm điều hướng hợp nhất**, **VinaSlide chế độ Cổ điển ↔ Ribbon**, **VinaDrive Local-First Vault V3**, và toàn bộ ứng dụng hiện hữu.
- Không thêm bất kỳ serverless function nào ngoài ngân sách **12/12**.

## Các hạng mục chính V4.3.0
1. **Tách `src/utils/fileHelpers.ts` & rào chắn tệp không tin cậy:** Gỡ bỏ phụ thuộc nặng (`xlsx`, `docx`, `mammoth`, `jszip`, `jspdf`, `pdfjs-dist`) khỏi 17 module nhẹ; áp dụng giới hạn `25 MB` (tài liệu), `15 MB` (bảng tính), `1,500` entries ZIP, `80 MB` giải nén và chặn path traversal (`..`).
2. **Smart PWA Cache V4.3 (`vite.config.ts`, `safePwaUpdate.ts`):** Giảm precache `-89.5%`, gỡ `vendor-pdf` / `vendor-office-io` / `vendor-charts` khỏi `modulepreload` khởi động (`-3,229.47 kB` JS tải sớm), thêm công cụ dọn cache an toàn bảo toàn IndexedDB.
3. **Smart Workspace, Universal Search & Smart Clipboard:** Thêm chế độ `Cơ bản`/`Chuyên sâu`, sắp xếp/ẩn/khôi phục widget, tìm kiếm toàn cục `Ctrl+K` không dấu có phân quyền, Smart Clipboard có bước xác nhận trước khi gửi dữ liệu ra AI ngoài.
4. **Quy trình kết nối & Chẩn đoán bảo mật quyền riêng tư:** Bổ sung vòng đời `WorkflowExecutionRecord` (phê duyệt, tiến bước, thử lại, hủy), phân biệt rõ chữ ký số mật mã (`cryptographic_digital_signature`) và con dấu hình ảnh (`visual_stamp_only`), cùng `privacyDiagnostics.ts` tự động che thông tin nhạy cảm.
