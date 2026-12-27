# VinaOffice AI — Fast Track Production Go-Live Checklist (`V4.8.0`)

Website mục tiêu: `https://www.vinaoffice.asia/`  
Repository tham chiếu: `https://github.com/taminhnghia/VinaOffice` (baseline `8db3f207`)  
Firebase hiện có: Project `ai-studio-applet-webapp-13c4d` · Firestore DB `ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5`

---

## 1. Các lỗi chặn Go-Live đã được khắc phục trong mã nguồn

1. **Sửa lỗi CI `ERESOLVE` & đồng bộ Node.js 24**
   - Nguyên nhân gốc: `.github/workflows/ci.yml` cài `@firebase/rules-unit-testing@4.0.1` + `firebase-tools@13.35.1` + `vitest@2.1.8` không tương thích với `firebase@13.5.1` và `vite@8.4.2`.
   - Đã đồng bộ:
     - `.nvmrc` = `24`
     - `package.json`: `"engines": { "node": ">=24.12.0" }`, giữ nguyên `"version": "4.8.0"`, thêm script `npm run test:serverless`.
     - `.github/workflows/ci.yml`: chuyển cả 3 job sang `node-version: 24`, nâng bộ emulator lên `firebase-tools@16.0.1 @firebase/rules-unit-testing@6.0.0 vitest@5.1.2`.
     - Ghi chú rõ `--legacy-peer-deps` chỉ còn dùng cho cảnh báo upstream `@firebase/eslint-plugin-security-rules@0.0.2` → `@typescript-eslint/parser@8.75.0` (`peer typescript < 6.1.0`) trong khi ứng dụng dùng `typescript@7.0.2`.

2. **Sửa lỗi `FUNCTION_INVOCATION_FAILED` đang xảy ra trực tiếp trên `https://www.vinaoffice.asia/`**
   - Kết quả probe thực tế trên production:
     - `GET /api/vn/vcb-rates` → `HTTP 200` (hoạt động)
     - `GET /api/utils/weather` → `HTTP 200` (hoạt động)
     - `GET /api/vn/tax-lookup` → `HTTP 400` (validation hoạt động)
     - `POST /api/ai/knowledge` → `HTTP 400` (validation hoạt động)
     - `GET /api/ai/status` và `GET /api/ai/dispatch?route=...` → **`FUNCTION_INVOCATION_FAILED` (`hnd1`)**
   - Nguyên nhân gốc (tái hiện 100% bằng Node native ESM strip-only mode):
     - Constructor parameter properties (`ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`) tại:
       - `api/_lib/paymentStore.ts` (`PaymentLedgerStore`)
       - `api/_lib/mailProviderEngine.ts` (`GmailRestClient`, `MicrosoftGraphMailClient`, `ZohoMailRestClient`)
       - `api/_lib/mailImapSmtp.ts` (`LineSocket`)
     - Thiếu đuôi `.ts` (`ERR_MODULE_NOT_FOUND`) tại:
       - `src/services/paymentFoundationService.ts:1` (`./subscriptionService` → `./subscriptionService.ts`)
   - Đã khắc phục toàn bộ và xác minh **12/12** Vercel serverless functions khởi chạy thành công qua `npm run test:serverless`.

3. **Tổng hợp biến môi trường Production**
   - Tạo file `.env.production.example` (không chứa bất kỳ khóa bí mật thật nào).
   - Khóa an toàn mặc định: `DEMO_MODE=false`, `VITE_DEMO_MODE=false`, `PAYMENT_LIVE_ENABLED=false`, `PAYMENT_OWNER_APPROVED=false`, `EMAIL_LIVE_ENABLED=false`, `MAIL_SYNC_ENABLED=false`, `MAIL_SEND_ENABLED=false`.

---

## 2. Trạng thái kết nối dịch vụ (trung thực theo thực tế)

| Module / Dịch vụ | Trạng thái mã nguồn | Trạng thái kết nối Live | Ghi chú |
| --- | --- | --- | --- |
| **VinaSheet** | Sẵn sàng (Worker, XLSX an toàn, Cloud Sync chunks, CSV Wizard, Master Data) | Chờ deploy bản mới + Rules | Cần deploy `firestore.rules` & `firestore.indexes.json` |
| **VinaDocs** | Sẵn sàng (NĐ30, DOCX/PDF export, Cloud Sync) | Hoạt động trên Firebase hiện có | Kiểm thử sau khi deploy |
| **VinaSlide** | Sẵn sàng (7 Tab, Cloud Sync) | Hoạt động trên Firebase hiện có | Kiểm thử sau khi deploy |
| **VinaDrive** | Sẵn sàng (Quản lý tệp/thư mục, phân quyền Firestore) | Chờ cấu hình Storage bền vững nếu dùng file >1MB | `FIREBASE_STORAGE_BUCKET` đã có |
| **VinaMail 360 Pro** | Sẵn sàng ở chế độ báo trạng thái trung thực | **Chưa kết nối Live** | `syncEnabled=false`, `sendEnabled=false`, cần `MAIL_TOKEN_ENCRYPTION_KEYS` + OAuth |
| **Gemini AI Gateway** | Sẵn sàng (35/35 routes qua 12/12 serverless functions) | **Cần redeploy bản vá** | `/api/ai/dispatch` đang lỗi `FUNCTION_INVOCATION_FAILED` trên live |
| **payOS (Thanh toán)** | Sẵn sàng (code + repository factory) | **Đang KHÓA an toàn** | `PAYMENT_LIVE_ENABLED=false`, `PAYMENT_OWNER_APPROVED=false` |
| **Resend (Email giao dịch)** | Sẵn sàng adapter REST | **Đang KHÓA an toàn** | `EMAIL_LIVE_ENABLED=false`, chờ xác minh domain & key |
| **Firebase Auth / Firestore** | Kết nối sẵn `ai-studio-applet-webapp-13c4d` | Cần Owner thêm domain & deploy rules | `tmn26101980@gmail.com` là Super Admin đã xác minh email |

---

## 3. Các bước BẮT BUỘC Owner cần thực hiện để hoàn tất Go-Live

1. **Commit & Push lên GitHub (môi trường này không có thư mục `.git`)**
   - Đưa toàn bộ thay đổi từ bản này vào nhánh `main` của `https://github.com/taminhnghia/VinaOffice` (hoặc tạo PR kiểm tra CI trước khi merge).
2. **Xác nhận GitHub Actions CI XANH (bao gồm Java 21 Firestore Emulator)**
   - Xác nhận job `verify` (typecheck, i18n, unit tests, `test:serverless`, `lint:rules`, `build`) PASS.
   - Xác nhận job `firestore_rules_emulator` (Node 24 + Java 21 + `@firebase/rules-unit-testing@6.0.0` + `vitest@5.1.2`) PASS thực tế.
3. **Firebase Console (`ai-studio-applet-webapp-13c4d`)**
   - Authentication → Settings → Authorized domains: đảm bảo có `www.vinaoffice.asia` và `vinaoffice.asia`.
   - Deploy `firestore.rules` và `firestore.indexes.json` vào database `ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5`:
     ```bash
     firebase deploy --only firestore:rules,firestore:indexes --project ai-studio-applet-webapp-13c4d
     ```
   - Rà soát bảo mật `firestore.rules` trước khi bật cho người dùng thật.
4. **Vercel Project Settings**
   - Đặt **Node.js Version = 24.x** trong Settings → General.
   - Nạp biến môi trường từ `.env.production.example` (bắt buộc nhóm A: `FIREBASE_PROJECT_ID`, `FIRESTORE_DATABASE_ID`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `OWNER_ADMIN_EMAILS`, `GEMINI_API_KEY`, `ALLOWED_ORIGINS`, `DEMO_MODE=false`, `VITE_DEMO_MODE=false`).
   - Giữ `PAYMENT_LIVE_ENABLED=false`, `PAYMENT_OWNER_APPROVED=false`, `EMAIL_LIVE_ENABLED=false` cho đến khi kiểm thử xong.
5. **Xác minh sau triển khai trên `https://www.vinaoffice.asia/`**
   - Kiểm tra commit SHA khớp tại: `GET https://www.vinaoffice.asia/api/health` (phải trả `HTTP 200`, `version: "4.8.0"`, `serverlessFunctionCount: 12`).
   - Kiểm tra `GET https://www.vinaoffice.asia/api/ai/status` (phải trả `HTTP 200`).
   - Kiểm tra `GET https://www.vinaoffice.asia/api/mail/status` (phải trả `HTTP 200` với cờ `syncEnabled: false`, `sendEnabled: false`).
   - Đăng nhập Google trên desktop + mobile, thử tạo/lưu/tải lại 1 tài liệu ở VinaDocs, VinaSheet, VinaSlide và xác nhận đồng bộ đa thiết bị.
