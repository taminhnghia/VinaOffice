# BÁO CÁO SẴN SÀNG PRODUCTION — VINAOFFICE AI V3.1

Cập nhật: `2026-12-21` · Phiên bản: `v3.1.0` · Website: `https://vinaoffice.asia`

## 1. Bảng phân loại tổng thể theo tiêu chí nghiệm thu

| Phân hệ / Hạng mục | Trạng thái | Ghi chú & bằng chứng |
| --- | --- | --- |
| VinaSheet `FORM-01` error propagation & hàm thuế theo ngày hiệu lực | `VERIFIED_WORKING` | Đã sửa `src/utils/formulaEngine.ts`, PASS 100% trong `tests/reliability.test.ts` |
| DOCX / XLSX / PPTX import/export roundtrip cơ bản | `VERIFIED_WORKING` | PASS 3/3 test trong `tests/reliability.test.ts` |
| Storage Adapter (`R2/S3` SigV4 + kiểm tra sẵn sàng + checksum + quota + rollback manifest) | `VERIFIED_WORKING` | PASS 4/4 test trong `tests/security_storage_ai.test.ts` |
| Kết nối kho lưu trữ bền vững thực tế (R2/S3/Firebase Storage) | `CONFIG_REQUIRED` | Cần cấp credentials môi trường (`STORAGE_PROVIDER`, `S3_*` hoặc `FIREBASE_STORAGE_BUCKET` + Admin creds) |
| Upload resumable multipart trực tiếp từ trình duyệt lên object storage | `PLANNED` | Đã định nghĩa interface `ResumableSession`; cần triển khai endpoint session/chunk với bucket thật |
| Xác thực Firebase ID Token không cần IAM (`api/_lib/auth.ts`) | `VERIFIED_WORKING` | Đã kiểm thử ký/xác thực RS256, expired, wrong-aud, session revocation |
| Phân quyền VinaMeet WebSocket (`host` / `co_host` / `participant` / `guest`, revocation) | `VERIFIED_WORKING` | Đã bỏ tin tưởng `msg.userId` từ client trong `server.ts` |
| Bật bắt buộc đăng nhập trên production (`REQUIRE_AUTH_FOR_PROTECTED_APIS=true`, `WS_REQUIRE_AUTH=true`) | `CONFIG_REQUIRED` | Cần bật theo từng giai đoạn sau khi client gửi kèm `Authorization: Bearer <idToken>` đồng bộ |
| Firestore Rules Emulator (`22` ca đối kháng) | `CONFIG_REQUIRED` | Container chưa có Firebase Emulator CLI; cấu hình sẵn trong `firestore.rules.test.ts` |
| Unified AI Gateway (`api/_lib/aiGateway.ts`) + kiểm chứng trích dẫn VinaKnowledge | `VERIFIED_WORKING` | PASS unit tests; `api/ai/knowledge.ts` và `/api/ai/status` đã nâng cấp |
| Chuyển đổi 28 route AI từ Express sang Vercel Serverless | `PLANNED` | Hiện mới có `7/35` route trên `api/ai/*` (xem mục 2) |
| `GEMINI_API_KEY` trên môi trường production | `CONFIG_REQUIRED` | Khi chưa có key, VinaKnowledge trả fallback cục bộ kèm thông báo rõ ràng |
| Unified Workspace (`src/types/workspace.ts`, `UnifiedWorkspaceBar.tsx`) | `IMPLEMENTED_NOT_TESTED` | Thành phần tái sử dụng sẵn sàng; tích hợp sâu bộ lọc vào `App.tsx` là bước tiếp theo |
| Commercial Website (`SalesLandingPage.tsx`, `EnterpriseViews.tsx`) | `VERIFIED_WORKING` | Đồng bộ 75 tiện ích từ Tool Registry, tách Local/Cloud/AI, thêm VinaMeet/VinaSnap/VinaMood/Nét Việt |
| GitHub Actions CI & Playwright E2E Smoke | `IMPLEMENTED_NOT_TESTED` | Đã tạo `.github/workflows/ci.yml`, `playwright.config.ts`, `tests/e2e/smoke.spec.ts` |
| Kết nối NexoERP (`https://nexoerp.asia`) | `BLOCKED` | Chưa có đặc tả API & khóa HMAC chính thức từ phía NexoERP |

## 2. Kiểm kê AI Routes — Express (`server.ts`) vs Vercel Serverless (`api/ai/*`)

- **Đã triển khai trên Vercel Serverless (`vinaoffice.asia`) — 7 route:**
  - `GET /api/ai/status`
  - `POST /api/ai/bilingual-contract`
  - `POST /api/ai/knowledge` (đã qua Unified AI Gateway + kiểm chứng citations)
  - `POST /api/ai/phone-scan`
  - `POST /api/ai/transcribe`
  - `POST /api/ai/tts`
  - `GET /api/ai/tts-stream`
- **Chỉ tồn tại trên Express (`server.ts`), CHƯA triển khai trên Vercel Serverless — 28 route (`PLANNED`):**
  - `POST /api/ai/apex/doc-qa`, `/api/ai/apex/nl2formula`, `/api/ai/apex/slide-apex`, `/api/ai/apex/translate`
  - `POST /api/ai/batch-invoice-ocr`, `/api/ai/chat-to-action`, `/api/ai/doc-to-slides`, `/api/ai/email-draft`
  - `POST /api/ai/excel`, `/api/ai/excel-copilot`, `/api/ai/excel-ocr`, `/api/ai/excel-to-doc`
  - `POST /api/ai/id-extract`, `/api/ai/legal-contract-audit`, `/api/ai/meeting-diarize`, `/api/ai/meeting-minutes`
  - `POST /api/ai/ocr-extract`, `/api/ai/slides`, `/api/ai/study-assistant`, `/api/ai/support`
  - `POST /api/ai/vat-invoice-scan`, `/api/ai/voice-to-form`, `/api/ai/weekly-to-monthly`
  - `POST /api/ai/word`, `/api/ai/word-copilot`, `/api/ai/word-proofing`, `/api/ai/word-redline`, `/api/ai/word-to-slides`

## 3. Biến môi trường cần cấu hình trước khi mở rộng Production

Xem mẫu đầy đủ (không chứa secret) tại `.env.example`:
- **AI Gateway:** `GEMINI_API_KEY`, `AI_GATEWAY_DEFAULT_TIMEOUT_MS`, `AI_DAILY_QUOTA_PER_USER`
- **Storage Adapter (R2/S3):** `STORAGE_PROVIDER=r2_s3`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `STORAGE_PUBLIC_BASE_URL`
- **Hoặc Dev/Preview Fallback tạm thời (không bền vững):** `STORAGE_ALLOW_EPHEMERAL_FALLBACK=true`
- **Auth & CORS:** `FIREBASE_PROJECT_ID`, `ALLOWED_ORIGINS`, `REQUIRE_AUTH_FOR_PROTECTED_APIS`, `WS_REQUIRE_AUTH`
- **VinaMeet TURN (tùy chọn cho mạng doanh nghiệp/4G strict NAT):** `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`

## 4. Rủi ro còn lại & ưu tiên phiên bản kế tiếp (V3.2)

1. **Di chuyển 28 AI routes sang `api/ai/*`** dùng chung `api/_lib/aiGateway.ts` để đảm bảo parity trên `vinaoffice.asia`.
2. **Triển khai bucket R2/S3 production** + script chạy migration từ `os.tmpdir()` (hỗ trợ dry-run và rollback) + resumable upload trực tiếp từ browser.
3. **Đồng bộ `Authorization: Bearer <idToken>`** ở mọi lời gọi client trước khi bật `REQUIRE_AUTH_FOR_PROTECTED_APIS=true` và `WS_REQUIRE_AUTH=true`.
4. **Tích hợp `UnifiedWorkspaceBar` vào `src/App.tsx`** kèm chia nhỏ các file lớn > 2.000 dòng (`WordEditor.tsx`, `ExcelEditor.tsx`, `PowerPointEditor.tsx`, `App.tsx`).
5. **Chạy Firestore Rules Emulator + Playwright E2E 2 tài khoản** trên dự án Firebase staging độc lập.
6. **Chuyển rate limit & quota sang kho bền vững** (Redis / Upstash / DB) khi scale đa instance.
