# VINAOFFICE AI — UPGRADE BACKLOG (PHASES 0–8)

## Hoàn thành / Đang triển khai trong đợt V3.0 này

- [x] **P0 / Phase 0:** Kiểm kê tự động toàn bộ source code, 75 utilities, 44 Express routes, 27 collection/subcollection/sentinel Firestore, 15 tệp lớn >= 2.000 dòng.
- [ ] **P1 / Phase 1:** Gia cố bảo mật `server.ts` (security headers an toàn iframe, WS `maxPayload`, rate-limit riêng cho AI/upload, path boundary check, Range header check, enriched `/api/health`).
- [ ] **P1 / Phase 2:** Xây dựng Centralized Tool Registry Engine (`src/services/toolRegistry.ts`) quản lý metadata sản phẩm, chuỗi công cụ thông minh (Smart Tool Chains), chế độ xử lý (`local`/`cloud`/`hybrid`), tìm kiếm tiếng Việt không dấu, công cụ liên quan & deep link.
- [ ] **P1 / QA Baseline:** Thiết lập `tests/core.test.ts` chạy thực tế bằng `tsx --test` kiểm tra `toolRegistry`, `sanitizeDocumentHtml`, `formulaEngine`, `netVietEngine`, `vietnameseTextUtils` và `wordToPdfEngine`.

## Backlog ưu tiên tiếp theo (Chưa triển khai trong container này)

### P0 — Production Durability & Scale
1. **Bền vững hóa media VinaBook (REL-01):** Di chuyển lưu trữ upload video/audio từ `os.tmpdir()` sang Cloud Storage / S3-compatible bucket với signed URL và lifecycle cleanup.
2. **Kiểm thử Firestore Rules tự động bằng Emulator:** Thiết lập `@firebase/rules-unit-testing` trong CI để kiểm chứng cô lập tenant/owner và quyền RBAC `hasAdminPerm`.

### P1 — Architecture Modularization (Phase 2–3)
3. **Tách nhỏ các tệp lớn (`> 4.000` dòng):**
   - `WordEditor.tsx` (13.620 dòng) → tách toolbar, page layout, comments/track changes, AI panel.
   - `ExcelEditor.tsx` (7.911 dòng) → tách formula bar, ribbon, chart studio, pivot dialog.
   - `App.tsx` (7.826 dòng) → tách routing/deep-link, admin CMS panel, lazy modal host.
   - `VinaBookChatView.tsx` (6.696 dòng) → tách feed composer, chat view, stories/locket.
   - `server.ts` (4.454 dòng) → tách `routes/ai.ts`, `routes/social.ts`, `ws/meetHub.ts`, `ws/collabHub.ts`.
4. **Hợp nhất AI Gateway (Phase 4):** Gom các helper gọi Gemini, retry/timeout, quota tracking và logging ẩn danh về một module trung tâm ở server.

### P2 — Product Expansion (Phase 5–8)
5. **VinaMeet SFU & TURN mặc định:** Cấu hình TURN cluster production và tích hợp SFU khi phòng họp vượt quá 8 thành viên.
6. **VinaPDF Web Worker:** Đẩy luồng phân trang & render raster PDF dài (> 50 trang) sang Worker để tránh nghẽn main thread.
7. **NEXO ERP Deep Connector:** Đồng bộ SSO/Webhook 2 chiều có ký số HMAC giữa VinaOffice AI và `https://nexoerp.asia` (cần thông số API ERP thực tế từ chủ dự án).
8. **E2E Regression Suite:** Bổ sung Playwright kiểm thử các luồng quan trọng (tạo/lưu doc, đăng bài VinaBook có ảnh, VinaDoc → PDF, tham gia VinaMeet 2 tab).
