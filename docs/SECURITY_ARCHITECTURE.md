# SECURITY ARCHITECTURE — VINAOFFICE AI

## 1. Defense-in-Depth Layers

### Frontend / Client
- **HTML Sanitization:** `src/utils/sanitizeHtml.ts` (`sanitizeDocumentHtml`) dùng allowlist tag/attr/class khi xử lý nội dung rich text & AI output, loại bỏ `<script>`, `<iframe>`, `on*` handler, `javascript:`, `vbscript:`, `data:text/html` và `data:image/svg+xml`.
- **No Exposed Secrets:** Mọi AI API key (`GEMINI_API_KEY`) và thông tin TURN (`TURN_USERNAME`, `TURN_CREDENTIAL`) chỉ đọc ở server-side (`process.env`).
- **Iframe Preview Compatibility:** Không đặt `X-Frame-Options` để bảo đảm hoạt động ổn định trong môi trường nhúng AI Studio.

### Backend (`server.ts`)
- **HTTP Security Headers:**
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: microphone=(self), camera=(self), display-capture=(self), autoplay=(self)`
- **Rate Limiting (In-memory sliding window per IP):**
  - Chung `/api/*` (non-GET): 90 req/phút
  - AI endpoints (`/api/ai/*`): 45 req/phút
  - Media upload (`/api/social/upload-media`): 20 req/phút
- **WebSocket Protection (`/ws/collab`):**
  - Giới hạn khung dữ liệu `maxPayload: 2 * 1024 * 1024` (2 MB).
  - Các lệnh điều phối phòng họp nhạy cảm (`meet:host_action`: khóa phòng, phòng chờ, duyệt/từ chối, tắt tiếng, đuổi khỏi phòng) được xác minh quyền Host ở phía server.
- **Media Upload & Serving Safety:**
  - Chỉ chấp nhận MIME allowlist (`mp4`, `webm`, `mov`, `ogg`, `weba`, `m4a`, `mp3`), giới hạn 28 MB.
  - Tên tệp được tạo bằng timestamp + `crypto.randomBytes(6).toString('hex')`.
  - Serving endpoint kiểm tra regex allowlist, ranh giới `path.resolve` + `path.sep`, và kiểm tra tính hợp lệ của HTTP `Range` (`start <= end`, không `NaN`).

### Firebase Firestore (`firestore.rules`)
- Default-deny net mặc định cho toàn bộ database.
- Cô lập dữ liệu theo `ownerId == request.auth.uid` / `authorId == request.auth.uid`.
- Chống leo thang đặc quyền: cấm tự sửa role/quyền quản trị; kiểm tra `hasAdminPerm(...)` tách theo từng chức năng.
- Ràng buộc schema bằng `hasAll` / `hasOnly` và kiểm tra server timestamp `request.time`.

## 2. Bổ sung V3.1 (2026-12-21)
- **Zero-IAM Firebase ID Token Verification (`api/_lib/auth.ts`):** Xác thực chữ ký `RS256` qua Google public certs (`iss`, `aud`, `exp`, `iat`, `sub`), hoạt động trên cả Express, Vercel Serverless và dự án Starter Tier mà không cần quyền IAM Admin SDK.
- **VinaMeet Server-Side Authorization (`server.ts`):**
  - Không tin tưởng `msg.userId` hoặc cờ `isHost` do client gửi; `meet:join` chờ xác thực `idToken` trước khi cấp định danh.
  - Phân tách rõ 4 vai trò: `host`, `co_host`, `participant`, `guest`. Chỉ `host` được cấp/thu hồi `co_host`; `host` và `co_host` được duyệt phòng chờ, khóa phòng, tắt tiếng, đuổi khỏi phòng.
  - Thu hồi quyền (`revokedUserIds`) chặn tái gia nhập sau khi bị đuổi khỏi phòng họp.
- **CORS Allowlist & Daily AI Quota:** Thay thế `*` trên `/api/ai/knowledge` và `/api/ai/status` bằng allowlist origin (`https://vinaoffice.asia`, `ALLOWED_ORIGINS`, preview/localhost); giới hạn hạn mức AI theo ngày/người dùng và ghi sự kiện audit không chứa secrets/PII.
- **Citation Verification (`api/_lib/aiGateway.ts`):** `verifyCitationsAgainstCorpus` lọc bỏ mọi `docId` AI trả về nếu không nằm trong danh sách tài liệu người dùng thực sự được cấp quyền gửi vào.
- **Storage Adapter Transparency (`api/_lib/storageAdapter.ts`):** Chặn path traversal, xác minh SHA-256 checksum, kiểm tra quota phía server và trả `503 CONFIG_REQUIRED` trung thực thay vì giả lập upload bền vững thành công.
- **Firestore Rules Adversarial Suite (`firestore.rules.test.ts`):** Mở rộng lên 22 ca kiểm thử (bao gồm cô lập 2 tài khoản độc lập và chống chiếm quyền VinaMeet).

## 3. Giới hạn đã biết & bước tiếp theo
- Rate limiter, quota ledger, session revocation và audit buffer hiện chạy in-memory (cần Redis/DB bền vững khi mở rộng multi-instance).
- Chế độ bắt buộc auth (`REQUIRE_AUTH_FOR_PROTECTED_APIS=true`, `WS_REQUIRE_AUTH=true`) mặc định `false` để không làm gián đoạn website hiện hữu trong giai đoạn chuyển đổi client.
- Media VinaBook cần cấu hình `STORAGE_PROVIDER=r2_s3` (hoặc Firebase Storage server credentials) để chuyển khỏi `os.tmpdir()`.
- Firestore Rules Emulator và Playwright E2E 2 tài khoản chưa chạy trong container này (xem `docs/TEST_RESULTS.md`).

