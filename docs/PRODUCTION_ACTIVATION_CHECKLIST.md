# VINAOFFICE AI — PRODUCTION ACTIVATION CHECKLIST (V4.2.0)

Đồng bộ 100% với **10 dịch vụ** trong `src/config/runtimeCapabilities.ts` và `docs/COMMERCIAL_ACTIVATION_BACKLOG.md`.

- [ ] **1. Gemini AI Gateway (`CONFIG_REQUIRED`):** Cấp `GEMINI_API_KEY`, xác nhận `/api/ai/status`, kiểm tra hạn mức chi phí ngày.
- [ ] **2. Object Storage (`CONFIG_REQUIRED`):** Cấu hình R2/S3/Firebase Storage, CORS chặt, `STORAGE_SIGNING_SECRET`, test upload/download cô lập 2 tài khoản.
- [ ] **3. Upstash Redis (`CONFIG_REQUIRED`):** Gắn `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`, test giới hạn `429`.
- [ ] **4. TURN / SFU (`CONFIG_REQUIRED`):** Gắn `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`, test cuộc gọi 2 mạng NAT khác nhau.
- [ ] **5. Email giao dịch (`CONFIG_REQUIRED`):** Xác minh SPF/DKIM/DMARC cho `vinaoffice.asia`, gắn `SMTP_OR_RESEND_API_KEY`.
- [ ] **6. SMS / OTP (`CONFIG_REQUIRED`):** Đăng ký Brandname VN, gắn `SMS_GATEWAY_API_KEY` & chống spam OTP.
- [ ] **7. Thanh toán & Hoa hồng (`CONFIG_REQUIRED`):** Hoàn tất merchant, verify HMAC webhook & idempotency trên sandbox.
- [ ] **8. Hóa đơn điện tử (`CONFIG_REQUIRED`):** Kết nối nhà cung cấp HĐĐT hợp chuẩn, test phát hành/điều chỉnh sandbox.
- [ ] **9. Enterprise SSO (`PLANNED`):** Thiết lập SAML/OIDC IdP, ánh xạ vai trò tenant & thu hồi phiên.
- [ ] **10. NexoERP Live (`BLOCKED`):** Nhận API spec + credentials chính thức, verify HMAC replay window 300s & idempotency.
