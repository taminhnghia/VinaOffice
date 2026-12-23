# VINAOFFICE AI — COMMERCIAL ACTIVATION BACKLOG (V4.3.0)

Toàn bộ 10 dịch vụ thương mại dưới đây được khóa an toàn trong `src/config/runtimeCapabilities.ts` và hiển thị read-only tại **Trung tâm Kích hoạt Sản xuất (`ProductionActivationCenterModal`, lazy-loaded từ V4.3.0)**. **Không tự động mua hoặc bật bất kỳ dịch vụ trả phí nào.**

| # | Dịch vụ | Biến môi trường cần cấu hình | Trạng thái | Bước mở khóa đầu tiên |
|---:|---|---|---|---|
| 1 | Gemini AI Gateway | `GEMINI_API_KEY` | `CONFIG_REQUIRED` | Thêm key trên Vercel env & xác nhận `/api/ai/status` |
| 2 | Object Storage (R2/S3/Firebase Storage) | `STORAGE_PROVIDER`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `STORAGE_SIGNING_SECRET` | `CONFIG_REQUIRED` | Tạo bucket riêng tư + test cô lập 2 tài khoản |
| 3 | Upstash Redis Rate Limiting | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | `CONFIG_REQUIRED` | Bật REST TLS database & test 429 |
| 4 | TURN / SFU Scaling (VinaMeet) | `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | `CONFIG_REQUIRED` | Test cuộc gọi 2 mạng NAT khác nhau |
| 5 | Transactional Email (SMTP/Resend) | `SMTP_OR_RESEND_API_KEY`, `MAIL_FROM_ADDRESS` | `CONFIG_REQUIRED` | Xác minh SPF/DKIM/DMARC cho `vinaoffice.asia` |
| 6 | Transactional SMS / OTP | `SMS_GATEWAY_API_KEY`, `SMS_BRANDNAME` | `CONFIG_REQUIRED` | Ký hợp đồng Brandname VN + giới hạn chống spam |
| 7 | Payment Gateway & Affiliate Payouts | `PAYMENT_GATEWAY_PROVIDER`, `PAYMENT_WEBHOOK_SECRET` | `CONFIG_REQUIRED` | Xác minh HMAC webhook & idempotency sandbox |
| 8 | E-Invoice (HĐĐT chuẩn Thuế VN) | `EINVOICE_API_URL`, `EINVOICE_API_KEY`, `EINVOICE_SERIAL` | `CONFIG_REQUIRED` | Test phát hành/điều chỉnh sandbox |
| 9 | Enterprise SSO (SAML / OIDC) | `SSO_ISSUER_URL`, `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET` | `PLANNED` | Cấu hình IdP & thu hồi phiên khi offboard |
| 10 | NexoERP Live Gateway | `NEXO_ERP_API_URL`, `NEXO_ERP_API_KEY`, `NEXO_ERP_WEBHOOK_SECRET` | `BLOCKED` | Chờ API spec & credentials chính thức từ NexoERP |
