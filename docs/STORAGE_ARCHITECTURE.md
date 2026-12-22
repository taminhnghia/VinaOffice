# VINAOFFICE AI — STORAGE ARCHITECTURE (V4.2.0)

## 1. Kiến trúc Local-First Vault V3 (`src/services/localIndexedDbStorage.ts`)

- **Database name:** giữ nguyên `vinaoffice_local_drive_v2` để **bảo toàn 100% dữ liệu V2** không cần chuyển đổi phá hủy.
- **Trường V3 cộng thêm (optional):** `tags?: string[]`, `favorite?: boolean`, `searchText?: string`, `schemaVersion?: 2 | 3`.
- **Cô lập tài khoản:** mọi thao tác đọc/ghi/đổi tên/di chuyển/xóa/khôi phục đều kiểm tra `ownerUid` nghiêm ngặt.
- **Tính năng Vault V3 đã kiểm thử (`UNIT_TEST_VERIFIED`):**
  - Gắn nhãn (`updateLocalDriveTags`), yêu thích (`toggleLocalDriveFavorite`).
  - Tìm kiếm tiếng Việt không dấu (`searchLocalDriveFiles`).
  - Phát hiện tệp trùng lặp theo SHA-256 & dung lượng có thể thu hồi (`findDuplicateLocalFiles`).
  - Yêu cầu quyền Persistent Storage (`requestPersistentStorage`).
  - Nhắc sao lưu định kỳ (`getBackupReminderStatus`, `recordBackupCompletedAt`).
  - Xuất sao lưu JSON schema `vinaoffice.local_drive_backup.v3` và khôi phục kiểm chứng SHA-256 hỗ trợ cả `v2` & `v3` với 3 chiến lược xung đột: `skip` | `keep_both` | `overwrite`.
- **6 nhãn trạng thái đồng bộ trung thực:** `local_only`, `synced_cloud`, `pending_sync`, `memory_temp`, `config_required`, `upload_failed`.

## 2. Cloud Object Storage Adapter (`api/_lib/storageAdapter.ts`)

- Trạng thái hiện tại: `CONFIG_REQUIRED` (chưa cấp biến môi trường R2/S3/Firebase Storage).
- `POST /api/storage/sign` xác thực quyền sở hữu prefix (`users/${uid}/`, `drive/${uid}/`, `vinabook/media/${uid}/`) và chặn traversal.
