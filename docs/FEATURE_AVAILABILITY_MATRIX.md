# VINAOFFICE AI — FEATURE AVAILABILITY MATRIX (V4.2.0)

Sử dụng đúng 8 nhãn trạng thái chuẩn: `IMPLEMENTED` | `UNIT_TEST_VERIFIED` | `INTEGRATION_TEST_VERIFIED` | `E2E_VERIFIED` | `LIVE_VERIFIED` | `CONFIG_REQUIRED` | `BLOCKED` | `PLANNED`.

| Nhóm | Tính năng / Module | Chế độ | Trạng thái | Ghi chú |
|---|---|---|---|---|
| Productivity | VinaDoc, VinaSheet, VinaSlide (Ribbon ↔ Cổ điển), VinaPDF | LOCAL | `UNIT_TEST_VERIFIED` | Hoạt động không cần dịch vụ trả phí |
| Productivity | Kho mẫu 12 nhóm tiếng Việt (`isReferenceOnly`) | LOCAL | `UNIT_TEST_VERIFIED` | Đầy đủ disclaimer tham khảo |
| Workspace | Unified 6-Group Shell (`UnifiedAppShellNav`) | LOCAL | `UNIT_TEST_VERIFIED` | Ghim, gần đây, checklist khởi đầu |
| Workspace | VinaDrive Vault V3 (IndexedDB + SHA-256 + Restore) | LOCAL | `UNIT_TEST_VERIFIED` | Tương thích ngược V2, cảnh báo trung thực |
| Workspace | Cloud Object Storage (R2/S3/Firebase Storage) | COMMERCIAL | `CONFIG_REQUIRED` | Khóa an toàn khi thiếu credentials |
| Workspace | VinaTask, VinaBoard, Connected Workflows | LOCAL | `UNIT_TEST_VERIFIED` | `filterAuthorizedRelations` chống rò rỉ |
| Connect | VinaBook, VinaChat, VinaSnap, VinaMood | CONNECTED | `IMPLEMENTED` | Chạy trên Firestore hiện hữu |
| Connect | VinaMeet Firestore Signaling + STUN (~6 người) | CONNECTED | `LIVE_VERIFIED` | Firestore Rules đã deploy live |
| Connect | VinaMeet TURN / SFU mở rộng | COMMERCIAL | `CONFIG_REQUIRED` | Cần `TURN_URLS` / credentials |
| AI Studio | 35/35 AI Routes Parity (`12/12` Vercel functions) | CONNECTED | `UNIT_TEST_VERIFIED` | Fallback trung thực / `503 CONFIG_REQUIRED` khi thiếu `GEMINI_API_KEY` |
| AI Studio | 8 Trợ lý AI giám sát & VinaKnowledge | CONNECTED | `UNIT_TEST_VERIFIED` | Yêu cầu xác nhận người dùng & trích dẫn nguồn |
| Utilities | 75 Registered Utilities & Nét Việt Engine | LOCAL | `UNIT_TEST_VERIFIED` | Bảo toàn 100% số lượng 75 tiện ích |
| Business | VinaCRM Mini, Sổ Quỹ SME, Lương Net/Gross, VAT | LOCAL | `UNIT_TEST_VERIFIED` | Không tự tạo giao dịch thật |
| Business | Upstash Redis, Email, SMS, Thanh toán, HĐĐT | COMMERCIAL | `CONFIG_REQUIRED` | Khóa an toàn trong Activation Center |
| Business | Enterprise SSO (SAML / OIDC) | COMMERCIAL | `PLANNED` | Dự kiến sau giai đoạn Public Beta |
| Business | NexoERP Live Gateway | COMMERCIAL | `BLOCKED` | Chờ API spec & credentials từ NexoERP |
