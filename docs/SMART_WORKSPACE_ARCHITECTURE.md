# KIẾN TRÚC SMART WORKSPACE — V4.3.0

## 1. Shell 6 Nhóm Điều Hướng Hợp Nhất (`UnifiedAppShellNav.tsx`)
Không tạo shell cạnh tranh; nâng cấp trực tiếp trên `src/config/appNavigationGroups.ts` và `src/components/UnifiedAppShellNav.tsx`:
- Giữ nguyên **6 nhóm:** Productivity, Workspace, Connect, AI Studio, Utilities, Business.
- Bổ sung chế độ giao diện **`uiMode: 'simple' | 'advanced'`** (`Cơ bản` / `Chuyên sâu`).
- Cá nhân hóa **Widget Dashboard** (`moveDashboardWidget`, `toggleDashboardWidgetVisibility`, `restoreDefaultDashboardWidgets`) với thứ tự mặc định xác định (`pinned_apps`, `recent_apps`, `onboarding_checklist`, ...).
- Tích hợp nút **Dọn cache PWA an toàn** gọi `clearSafeRuntimeCaches({ includeOutdatedOnly: true })` và cam kết **`preservedIndexedDb: true`** (không bao giờ xóa tài liệu cục bộ).

## 2. Tìm Kiếm Toàn Cục Có Phân Quyền (`src/services/universalSearchService.ts`)
- Kích hoạt qua nút **`Tìm nhanh Ctrl+K`**.
- Hỗ trợ tiếng Việt không dấu (diacritic-insensitive).
- Phạm vi tìm kiếm: `app`, `utility` (**75 tiện ích**), `template` (**12 nhóm mẫu**), `drive_file` (lọc nghiêm ngặt theo `ownerUid`), `work_object` (lọc nghiêm ngặt qua `canUserSeeObject`).
- Gắn nhãn trung thực nguồn gốc từng kết quả: `origin: 'local' | 'connected'`.
- Lưu lịch sử từ khóa gần đây (`getRecentSearchQueries` / `recordRecentSearchQuery`).
- **Trạng thái:** `UNIT_TEST_VERIFIED` (`tests/v43_workspace_perf_security.test.ts`).

## 3. Smart Clipboard Có Kiểm Soát Quyền Riêng Tư (`src/services/smartClipboardService.ts`)
- Phân tích TSV/CSV thành bảng chuẩn cho VinaSheet (`parseTextAsTableRows`).
- Đề xuất hành động thông minh theo nội dung (`resolveSmartClipboardActions`).
- Mọi hành động gửi dữ liệu ra dịch vụ AI ngoài (ví dụ `translate_with_confirm`) bắt buộc có `uploadsExternally: true` và `requiresExplicitConsent: true`.
- Đọc clipboard trình duyệt an toàn kèm fallback khi trình duyệt từ chối quyền (`safeReadBrowserClipboardText`).
- **Trạng thái:** `UNIT_TEST_VERIFIED`.

## 4. Chẩn Đoán Không Xâm Phạm Dữ Liệu (`src/utils/privacyDiagnostics.ts`)
- Schema: `vinaoffice.diagnostics.v43`.
- Cờ bảo đảm cố định: `includesDocumentContent: false`, `includesCredentials: false`.
- Hàm `redactSensitiveFields` đệ quy thay thế các khóa nhạy cảm bằng `[REDACTED]`.
- **Trạng thái:** `UNIT_TEST_VERIFIED`.
