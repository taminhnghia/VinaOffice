# BÁO CÁO KIỂM THỬ DI TRÚ & KHÔI PHỤC VINADRIVE VAULT — V4.3.0

- **Tên cơ sở dữ liệu IndexedDB:** `vinaoffice_local_drive_v2` (tương thích ngược V2 → V3)
- **Trạng thái kiểm thử tự động:** `UNIT_TEST_VERIFIED` (`tests/v41_contracts.test.ts` & `tests/v42_platform.test.ts` nằm trong bộ `61/61` tests PASS)

## Các kiểm chứng đã vượt qua
1. **Tương thích cộng thêm V2 → V3:** Bản ghi V2 thiếu các trường `tags`, `favorite`, `searchText`, `schemaVersion` vẫn đọc bình thường; dữ liệu mới ghi chuẩn `schemaVersion: 3`.
2. **Cô lập tuyệt đối giữa các tài khoản (`ownerUid`):** Kiểm thử `user_a` không thể liệt kê, tìm kiếm (`runUniversalSearch`) hoặc truy cập tệp cục bộ của `user_b`.
3. **Toàn vẹn dữ liệu SHA-256:** Phát hiện trùng lặp theo hash SHA-256; kiểm tra hash khi xác minh tệp và từ chối khôi phục nếu tệp sao lưu JSON bị chỉnh sửa/giả mạo.
4. **Chiến lược khôi phục xung đột:** Hỗ trợ đầy đủ 3 chế độ `skip`, `keep_both`, `overwrite` với cả schema `vinaoffice.local_drive_backup.v2` và `v3`.
5. **An toàn khi dọn cache PWA V4.3:** `clearSafeRuntimeCaches()` chỉ xóa `CacheStorage` cũ/runtime và bảo đảm **`preservedIndexedDb: true`**.

## Hạn chế trung thực & lưu ý sản xuất
- IndexedDB nằm trên trình duyệt người dùng — nếu thiết bị hết dung lượng đĩa và trình duyệt chưa cấp quyền *persistent storage*, hệ điều hành có thể thu hồi dữ liệu cục bộ.
- Để có độ bền đa thiết bị thương mại, cần cấu hình Object Storage (R2 / S3 / Firebase Storage) — hiện ở trạng thái **`CONFIG_REQUIRED`**.
