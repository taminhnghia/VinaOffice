# VINAOFFICE AI — MOBILE & PWA COMPATIBILITY MATRIX (V4.2.0)

| Hạng mục | Viewport / Môi trường | Trạng thái | Ghi chú |
|---|---|---|---|
| Landing & Unified 6-Group Shell (`UnifiedAppShellNav`) | `390×844` (Mobile) / Desktop | `IMPLEMENTED` | Dải ghim cuộn ngang 1 dòng, drawer thu gọn mặc định; có test Playwright overflow |
| VinaDoc / VinaSheet / VinaSlide | `360px` – `1920px` | `IMPLEMENTED` | VinaSlide hỗ trợ chuyển đổi Ribbon ↔ Cổ điển |
| VinaDrive Vault V3 | Desktop & Mobile Web | `UNIT_TEST_VERIFIED` | Nút hành động `flex-wrap`, cảnh báo trung thực khi IndexedDB không khả dụng |
| VinaBook / VinaChat / VinaSnap / VinaMood | Mobile Web & Desktop | `IMPLEMENTED` | Giữ nguyên giao diện hiện hữu |
| Safe PWA Update (`SafePwaUpdateBanner`) | Web / PWA (`registerType: 'prompt'`) | `UNIT_TEST_VERIFIED` | Không tự tải lại khi có bản thảo đang chỉnh sửa; `/api/*` loại khỏi navigation fallback |
| Windows Desktop Installer (`.exe`) | GitHub Actions `windows-latest` | `IMPLEMENTED` | Đóng gói tự động qua `.github/workflows/build-desktop-installers.yml` |
| macOS Desktop Installer (`.dmg` / `.zip`) | GitHub Actions `macos-latest` | `IMPLEMENTED` | Đóng gói tự động qua `.github/workflows/build-desktop-installers.yml` |
| iOS / iPadOS Native App | App Store | `PLANNED` | Hiện chỉ đính kèm file cấu hình web-clip `VinaOffice-AI-iOS.mobileconfig` (không phải native app) |

> Kiểm thử trực tiếp trên thiết bị iOS Safari & Android Chrome vật lý chưa thực hiện trong môi trường build này (`PLANNED`).
