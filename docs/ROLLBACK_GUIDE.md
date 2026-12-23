# VINAOFFICE AI — ROLLBACK GUIDE (V4.3.0)

## 1. Rollback Ứng dụng Web (Vercel)
1. Vào **Vercel Dashboard → Project VinaOffice → Deployments**.
2. Chọn bản triển khai V4.2.0 ổn định gần nhất (`18133419188985bb7191d4c17392399e21670f90` hoặc commit trước V4.3.0) → nhấn **Promote to Production / Instant Rollback**.
3. Kiểm tra lại `GET https://www.vinaoffice.asia/api/health` trả về `version: "4.2.0"`.

## 2. An toàn Dữ liệu Người dùng & PWA Cache Khi Rollback
- **VinaDrive Vault V3 → V2:** `DB_NAME` vẫn là `vinaoffice_local_drive_v2`. Mọi trường V3 (`tags`, `favorite`, `searchText`, `schemaVersion`) là tùy chọn nên mã nguồn V4.2/V4.1 vẫn đọc nguyên vẹn tệp đã lưu.
- **Khôi phục Backup:** `restoreLocalDriveBackupJson` hỗ trợ cả hai schema `vinaoffice.local_drive_backup.v2` và `v3`.
- **Smart PWA Cache V4.3:** Cache mới sử dụng định danh `vinaoffice-shell-v43`, `vinaoffice-editors-v43`, `vinaoffice-vendors-v43`. Khi rollback hoặc làm mới cache bằng nút **Dọn cache PWA an toàn** (`clearSafeRuntimeCaches`), dữ liệu **IndexedDB** và `localStorage` của người dùng luôn được giữ nguyên (`preservedIndexedDb: true`).
- **Firestore Rules:** Không có thay đổi phá hủy schema Firestore trong chu kỳ V4.3.0.

## 3. Rollback Git
```bash
git revert <v43-commit-sha>
git push origin main
```
