# KẾT QUẢ KIỂM THỬ — VINAOFFICE AI V3.1

Ngày cập nhật: `2026-12-21`  
Phiên bản ứng dụng: `v3.1.0`

## 1. Kiểm thử tự động đã chạy thực tế (`VERIFIED_WORKING`)

Lệnh thực thi: `npm test` (`tsx --test tests/*.test.ts`)

| Suite | Hạng mục kiểm thử | Số test | Kết quả |
| --- | --- | ---: | --- |
| 1 | Tool Registry Engine (`tests/core.test.ts`) | 5 | PASS |
| 2 | Security — `sanitizeDocumentHtml` | 1 | PASS |
| 3 | VinaSheet Formula Engine (cơ bản) | 4 | PASS |
| 4 | NetViet & Vietnamese Text Engines | 3 | PASS |
| 5 | VinaSheet `FORM-01` — Strict Error Propagation (`tests/reliability.test.ts`) | 3 | PASS |
| 6 | Financial Formulas — Version & Effective Date | 2 | PASS |
| 7 | Office Import/Export Roundtrip (DOCX, XLSX, PPTX) | 3 | PASS |
| 8 | Phase 1 — Production Data Storage Adapter (`tests/security_storage_ai.test.ts`) | 4 | PASS |
| 9 | Phase 2 — Security Hardening (RS256 JWT, Revocation, RBAC, CORS, Rate Limit) | 2 | PASS |
| 10 | Phase 4 — Unified AI Gateway & Citation Verification | 2 | PASS |
| **Tổng** | **10 suites** | **29** | **29 PASS / 0 FAIL** |

Thời lượng chạy: `~3.5s`.

## 2. Biên dịch & Kiểm tra kiểu tĩnh

- `tsc --noEmit` (`npm run lint`): xem kết quả xác nhận cuối lượt.
- `vite build` (`npm run build`): xem kết quả xác nhận cuối lượt.

## 3. Hạng mục chưa chạy trong container (`IMPLEMENTED_NOT_TESTED` / `CONFIG_REQUIRED`)

| Hạng mục | Trạng thái | Nguyên nhân / Yêu cầu |
| --- | --- | --- |
| Firestore Rules Emulator (`22` ca đối kháng trong `firestore.rules.test.ts`) | `CONFIG_REQUIRED` | Chưa cài Java / Firebase Emulator CLI trong container. Chạy trên CI hoặc máy dev có `firebase emulators:exec`. |
| Playwright E2E Smoke (`tests/e2e/smoke.spec.ts`) | `IMPLEMENTED_NOT_TESTED` | Chưa cài `@playwright/test` và Chromium trong container; cấu hình sẵn trong `playwright.config.ts` và `.github/workflows/ci.yml` (`workflow_dispatch`). |
| Upload/download thực trên R2/S3 hoặc Firebase Storage | `CONFIG_REQUIRED` | Cần cấu hình `STORAGE_PROVIDER`, bucket và credentials thật trên môi trường staging/production. |
| Kiểm thử quyền truy cập giữa 2 tài khoản độc lập trên staging | `CONFIG_REQUIRED` | Không tạo/xóa dữ liệu trên production; cần 2 tài khoản test trên dự án staging (`E2E_TEST_ACCOUNT_A_*`, `E2E_TEST_ACCOUNT_B_*`). |
