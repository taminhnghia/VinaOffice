# VINAOFFICE AI — ROLLBACK GUIDE (V4.2.0)

## 1. Rollback Ứng dụng Web (Vercel)
1. Vào **Vercel Dashboard → Project VinaOffice → Deployments**.
2. Chọn bản triển khai V4.1.0 ổn định gần nhất (`444558f` hoặc commit trước V4.2.0) → nhấn **Promote to Production / Instant Rollback**.
3. Kiểm tra lại `GET https://www.vinaoffice.asia/api/health`.

## 2. An toàn Dữ liệu Người dùng Khi Rollback
- **VinaDrive Vault V3 → V2:** `DB_NAME` vẫn là `vinaoffice_local_drive_v2`. Mọi trường V3 (`tags`, `favorite`, `searchText`, `schemaVersion`) là tùy chọn nên mã nguồn V4.1 vẫn đọc được nguyên vẹn tệp đã lưu.
- **Khôi phục Backup:** `restoreLocalDriveBackupJson` hỗ trợ cả hai schema `vinaoffice.local_drive_backup.v2` và `v3`.
- **Firestore Rules:** Không có thay đổi phá hủy schema Firestore trong chu kỳ V4.2.0.

## 3. Rollback Git
```bash
git revert <v42-commit-sha>
git push origin main
```
