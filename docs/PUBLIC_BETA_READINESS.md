# ĐÁNH GIÁ SẴN SÀNG PUBLIC BETA — V4.3.0

**Kết luận phát hành hiện tại:** **`Public Beta Candidate`** *(chưa gắn nhãn **Public Beta Verified**)*

## Tiêu chí đã đạt (`UNIT_TEST_VERIFIED` / `LIVE_VERIFIED`)
- Clean dependency resolution: `npm ci --dry-run` exit `0`, giữ `react-is@^19.0.0`, `esbuild@^0.28.0`.
- Type safety: `npm run typecheck` (`tsc --noEmit`) exit `0`.
- Automated tests: **29/29 suites, 61/61 tests PASS**, `0` fail, `0` skip.
- Firestore rules lint: `0` lỗi; rules đã deploy live.
- Production build: `5.61s`, `0` cảnh báo `INEFFECTIVE_DYNAMIC_IMPORT`, precache giảm **-89.5%** (`23 entries / 2,415.52 KiB`).
- Serverless budget: `12 / 12` hàm trên Vercel Hobby.
- Bảo toàn 100% mô-đun cốt lõi: 75 tiện ích, 35 AI routes, 8 AI agents, 12 nhóm mẫu, 6 nhóm điều hướng.
- Trung thực thương mại: 10 dịch vụ ngoài được khóa an toàn, không tự động phát sinh chi phí.

## Lý do chưa nâng lên `Public Beta Verified`
| Hạng mục còn chờ | Trạng thái | Hành động cần thiết |
|---|---|---|
| Kiểm tra live `https://www.vinaoffice.asia/api/health` trả `4.3.0` | `CONFIG_REQUIRED` | Push commit V4.3 lên `main` và xác nhận Vercel deploy |
| Thực thi Playwright E2E trên URL staging/live (`tests/e2e/smoke.spec.ts`) | `IMPLEMENTED` | Chạy sau khi triển khai V4.3 lên Vercel |
| Thực thi `firestore.rules.test.ts` trên Java 21 Emulator | `CONFIG_REQUIRED` | Chạy job `workflow_dispatch` trong GitHub Actions |
| Đánh giá nâng cấp `firebase` / thay thế `xlsx@0.18.5` | `PLANNED` | Lên kế hoạch V4.4 sau khi Pilot ổn định |
| Đo Core Web Vitals thực tế (LCP/INP/CLS) | `PLANNED` | Thu thập sau khi phát hành Beta Candidate |

## Khuyến nghị ưu tiên cho V4.4
1. **P0:** Push V4.3, xác nhận Vercel deploy, chạy Playwright smoke (`360×740`, `390×844`, Desktop) và Java 21 Firestore Emulator.
2. **P1:** Giảm `modulepreload` khởi động tiếp theo (`data-templates` `464 kB`, `vendor-firebase` `637 kB`) & đo Lighthouse thực tế.
3. **P1:** Đánh giá lộ trình thay thế `xlsx@0.18.5` (không có patch npm) và nâng cấp nhánh `firebase` an toàn.
4. **P2:** Kích hoạt từng bước `GEMINI_API_KEY` + Cloudflare R2/S3 + Upstash Redis theo nhu cầu thương mại thực tế.
