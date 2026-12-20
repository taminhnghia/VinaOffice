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

## 2. Giới hạn đã biết
- Rate limiter in-memory chỉ có hiệu lực trên 1 instance Node.js (khi mở rộng horizontal scaling cần Redis/Cloud Armor).
- Media VinaBook hiện lưu tạm trong `os.tmpdir()` (xem backlog `REL-01`).
