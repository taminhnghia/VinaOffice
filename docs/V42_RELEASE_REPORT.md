# VINAOFFICE AI — V4.2.0 PUBLIC BETA CANDIDATE RELEASE REPORT

- **Phiên bản:** `4.2.0` (`package.json`: `vinaoffice-ai@4.2.0`, `src/version.ts`, `/api/health`)
- **Ngày phát hành:** `2026-12-22`
- **Chiến lược:** `VERCEL FIRST – COMMERCIAL LATER`
- **Ngân sách Serverless Vercel:** `12 / 12` functions (bảo toàn 100%, không thêm function mới)
- **Canonical Package Manager:** `npm` (`package-lock.json`; `npm ci --dry-run` exit 0)
- **Định danh lỗi đã giữ cố định:** `react-is@^19.0.0` (`19.3.1`), `esbuild@^0.28.0` (`0.28.2`)

## 1. Bảng Tổng hợp 8 Nhãn Trạng thái Trung thực

| Hạng mục | Trạng thái | Bằng chứng xác thực |
|---|---|---|
| Release metadata (`package.json`, `version.ts`, `/api/health`) | `UNIT_TEST_VERIFIED` | `tests/v42_platform.test.ts` + `tests/v41_contracts.test.ts` |
| Unified 6-Group Application Shell (`appNavigationGroups.ts`, `UnifiedAppShellNav.tsx`) | `UNIT_TEST_VERIFIED` | `tests/v42_platform.test.ts` + `vite build` |
| VinaDoc / VinaSheet / VinaSlide (Ribbon ↔ Cổ điển) / VinaPDF | `UNIT_TEST_VERIFIED` | `tests/core.test.ts`, `tests/reliability.test.ts`, `vite build` |
| VinaDrive Vault V3 (tags, favorite, trùng SHA-256, restore kiểm checksum) | `UNIT_TEST_VERIFIED` | `tests/v42_platform.test.ts` + `VinaDriveCloudView.tsx` |
| Connected Objects & `filterAuthorizedRelations` chống rò rỉ liên tài khoản | `UNIT_TEST_VERIFIED` | `tests/v42_platform.test.ts` + `tests/v32_v40_platform.test.ts` |
| 75 Utilities Registry & 12 Template Categories (reference-only) | `UNIT_TEST_VERIFIED` | `tests/core.test.ts`, `tests/v32_v40_platform.test.ts`, `tests/v42_platform.test.ts` |
| Firestore Rules Lint & Deployed Live | `LIVE_VERIFIED` | `npm run lint:rules` (0 errors) + rule deploy live trước đó |
| Production Build (`vite build` + `tsc --noEmit`) | `UNIT_TEST_VERIFIED` | Build `6.14s`, 153 precache entries, 0 lỗi TS |
| Playwright E2E Spec (`tests/e2e/smoke.spec.ts`) | `IMPLEMENTED` | Chưa chạy trên trình duyệt đối với URL production `www.vinaoffice.asia` |
| Live `/api/health` trên `https://www.vinaoffice.asia/api/health` | `CONFIG_REQUIRED` | Cần push commit mới lên GitHub để Vercel build & kiểm chứng live |
| Gemini AI live, Object Storage, Redis, TURN, Email, SMS, Payments, E-invoice | `CONFIG_REQUIRED` | Khóa an toàn trong `ProductionActivationCenterModal` |
| Enterprise SSO | `PLANNED` | Chưa kích hoạt cho gói Public Beta |
| NexoERP Live API | `BLOCKED` | Chờ credentials/API chính thức từ đội ngũ NexoERP |

## 2. Kết quả Kiểm thử Thực tế

- `npm test`: **23 / 23 suites, 53 / 53 tests PASS, 0 failures** (`68.3s`).
- `npm run lint:rules`: **0 errors, 0 warnings**.
- `npm run build` (`vite build`): **PASS** (`6.14s`, `dist/sw.js` generated, `153` precache entries / `22,978.34 KiB`).
- `npm ci --dry-run --no-audit --no-fund`: **Exit code 0**.

## 3. Hạn chế Đã biết (Trung thực)

1. `bun.lock` vẫn còn trong workspace cục bộ; hướng dẫn và CI sử dụng `package-lock.json` (`npm`) làm nguồn duy nhất.
2. Một số chunk lớn (`vendor-pdf`, `WordEditor`, `vendor-office-io`, `index`) được ghi nhận nguyên trạng trong `docs/PERFORMANCE_BASELINE.md`.
3. `npm audit --omit=dev` ghi nhận 9 cảnh báo gián tiếp/phụ thuộc (0 critical, 5 high, 4 moderate — chi tiết tại `docs/SECURITY_VERIFICATION_REPORT.md`).
4. Desktop installers workflow (`.github/workflows/build-desktop-installers.yml`) đóng gói Windows `.exe` và macOS `.dmg`/`.zip` tự động qua GitHub Actions; iOS chỉ đính kèm profile cấu hình `.mobileconfig` (không phải app App Store gốc).
