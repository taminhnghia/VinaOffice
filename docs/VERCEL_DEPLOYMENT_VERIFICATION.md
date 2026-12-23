# XÁC MINH TRIỂN KHAI VERCEL — V4.3.0

- **Trang web chính:** `https://www.vinaoffice.asia/`
- **Endpoint kiểm tra sức khỏe:** `GET https://www.vinaoffice.asia/api/health`
- **Ngân sách hàm serverless (Vercel Hobby):** **`12 / 12`** (`SERVERLESS_FUNCTION_COUNT = 12` trong `api/_lib/aiRouteHandlers.ts`, kiểm thử tự động PASS trong `tests/v43_workspace_perf_security.test.ts`).
- **Trạng thái local build parity:** `UNIT_TEST_VERIFIED` (`package.json`, `src/version.ts`, và `/api/health` handler đều đồng bộ phiên bản **`4.3.0`**; `npm ci --dry-run` exit `0`; `npm run build` hoàn tất trong `5.61s`).
- **Trạng thái kiểm tra live URL:** **`CONFIG_REQUIRED`** (chưa xác nhận `https://www.vinaoffice.asia/api/health` trả `4.3.0` trong sandbox này vì mã V4.3 chưa được push/deploy lên GitHub `main` → Vercel).

## Danh sách kiểm tra ngay sau khi push lên GitHub `main`
1. Kiểm tra Vercel Build Log sử dụng `npm` + `package-lock.json` (không có cảnh báo `ERESOLVE`).
2. Xác nhận `GET https://www.vinaoffice.asia/api/health` trả HTTP `200`, `version: "4.3.0"`, `serverlessFunctionCount: 12` và không lộ bí mật môi trường.
3. Xác nhận `GET /api/storage/status` và `GET /api/ai/status` báo trung thực trạng thái cấu hình hiện hữu.
4. Kiểm tra build desktop (`.github/workflows/build-desktop-installers.yml`): **`IMPLEMENTED`** — giữ nguyên cấu hình workflow, chưa kích hoạt chạy tạo installer trong chu kỳ web-first này.
