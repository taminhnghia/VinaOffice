# VINAOFFICE AI — DEPLOYMENT GUIDE (V4.2.0)

## 1. Canonical Package Manager
- Sử dụng **`npm`** và **`package-lock.json`** làm lockfile chuẩn trên cả local, GitHub Actions và Vercel.
- Không chỉnh sửa thủ công `react-is@^19.0.0` hay `esbuild@^0.28.0`.

## 2. Quy trình Triển khai Vercel (Hobby Plan — `12 / 12` Functions)
1. Kiểm tra local trước khi push:
   ```bash
   npm ci
   npm run typecheck
   npm test
   npm run lint:rules
   npm run build
   ```
2. Push lên nhánh `main` của `https://github.com/taminhnghia/VinaOffice.git`.
3. Xác nhận Vercel build hoàn tất (không thêm tệp mới trong `api/` ngoài `api/_lib/` để giữ ngân sách `12/12`).
4. Sau khi deploy, kiểm tra trực tiếp:
   - `GET https://www.vinaoffice.asia/api/health` → xác nhận `"version": "4.2.0"`, `"serverlessFunctionCount": 12`, không lộ secret.
   - `GET https://www.vinaoffice.asia/api/storage/status`
   - `GET https://www.vinaoffice.asia/api/ai/status`
5. Tùy chọn: chạy smoke E2E chỉ đọc:
   ```bash
   PLAYWRIGHT_BASE_URL=https://www.vinaoffice.asia npx playwright test tests/e2e/smoke.spec.ts
   ```

## 3. Desktop Installers
Workflow `.github/workflows/build-desktop-installers.yml` tự động đóng gói Windows `.exe` và macOS `.dmg`/`.zip` khi push lên `main` hoặc tạo tag `v*` (iOS chỉ phát hành profile web-clip `.mobileconfig`).
