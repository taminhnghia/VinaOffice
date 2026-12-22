# VINAOFFICE AI — SECURITY VERIFICATION REPORT (V4.2.0)

- **Ngày kiểm tra:** `2026-12-22`
- **Firestore Rules Lint:** `PASS` (`0 errors, 0 warnings`)
- **Firestore Rules Deploy Status:** `LIVE_VERIFIED` (triển khai trên `ai-studio-applet-webapp-13c4d`)
- **Firestore Emulator (`npm run test:rules`):** `CONFIG_REQUIRED` (yêu cầu Java 21; chạy qua CI `workflow_dispatch`)

## 1. Kết quả `npm audit --omit=dev` (Thực đo)

- **Tổng gói production:** `754` prod / `823` total
- **Tổng lỗ hổng:** `9` (`0` critical, `5` high, `4` moderate, `0` low, `0` info)

| Gói | Mức độ | Fix khả dụng | Ghi chú đánh giá |
|---|---|---|---|
| `@grpc/grpc-js` (qua `@firebase/firestore`, `@firebase/firestore-compat`, `firebase`) | `high` | Có (`true`) | Advisory `GHSA-m9gg-hp2v-232j` (`getAuthContext`, CVSS 7.4). Lưu ý: trên trình duyệt không dùng gRPC server TLS trực tiếp, nên đánh giá nâng bản `firebase` đồng bộ ở đợt cập nhật kế tiếp. |
| `xlsx` (`0.18.5`) | `high` | Không (`false`) | Giới hạn từ upstream npm registry; chỉ parse dữ liệu phía client từ tệp người dùng tự chọn. Cân nhắc đánh giá thư viện thay thế hoặc cô lập worker ở phiên bản thương mại. |
| `glob`, `minimatch`, `workbox-build`, `vite-plugin-pwa` | `moderate` | `vite-plugin-pwa` | Chỉ nằm trong pipeline build/SW generation, không chạy xử lý input người dùng runtime. |

## 2. Kiểm soát Bảo mật Đã Xác minh (`UNIT_TEST_VERIFIED`)

1. **Zero-IAM Firebase ID Token Verification (`api/_lib/auth.ts`):** RS256 public certs, kiểm tra `iss`/`aud`/`exp`/`sub`, thu hồi phiên, không dùng wildcard CORS.
2. **Storage Signing Ownership (`POST /api/storage/sign`):** Chỉ cho phép prefix `users/${uid}/`, `drive/${uid}/`, `vinabook/media/${uid}/`; chặn traversal `..`.
3. **VinaDrive Vault V3 Isolation (`localIndexedDbStorage.ts`):** Cô lập nghiêm ngặt theo `ownerUid`, xác thực `sha256` trước khi ghi khôi phục JSON backup.
4. **Connected Workflows Isolation (`connectedObjectsService.ts`):** `filterAuthorizedRelations` kiểm tra quyền đọc **cả hai đầu** trước khi trả liên kết cho người dùng.
5. **Commercial Locks:** Toàn bộ 10 dịch vụ thương mại giữ `enabled: false` mặc định khi thiếu biến môi trường; không trả secret trong `/api/health`.
6. **NexoERP HMAC Webhook:** Timestamp replay window `300s`, `timingSafeEqual`, idempotency queue (`BLOCKED` chờ credentials thật).
