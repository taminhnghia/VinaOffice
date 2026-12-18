export interface AppReleaseEntry {
  version: string;
  date: string;
  titleVi: string;
  titleEn: string;
  highlightsVi: string[];
  highlightsEn: string[];
}

export const APP_VERSION = '1.5.0';
export const APP_VERSION_TAG = `v${APP_VERSION}`;
export const APP_BUILD_DATE = '2026-12-17';

export const APP_RELEASE_HISTORY: AppReleaseEntry[] = [
  {
    version: '1.5.0',
    date: '17/12/2026',
    titleVi: 'Khởi động Siêu tốc, Tải dữ liệu tức thì (SWR) & Nâng cấp Trung tâm Tiện ích',
    titleEn: 'Turbo Fast Startup, Instant SWR Data Hydration & Upgraded Utilities Hub',
    highlightsVi: [
      'Tách gói tải lười (Code-Splitting & Lazy Load) cho 45+ hộp thoại, thư viện đọc/ghi Office & PDF giúp giảm mạnh dung lượng tải ban đầu và khởi động gần như tức thì.',
      'Tối ưu phông chữ không chặn hiển thị, bật nén Gzip + bộ nhớ đệm bất biến (Immutable Cache) cho tài nguyên tĩnh và rút gọn màn hình khởi động.',
      'Tải nhanh dữ liệu theo cơ chế SWR (Stale-While-Revalidate): hiện ngay hồ sơ, hạn gói, dung lượng VinaDrive & tài liệu gần đây ở khung hình đầu tiên trong khi đồng bộ ngầm với Cloud.',
      'Nâng cấp Trung tâm Tiện ích: tìm kiếm tiếng Việt không dấu siêu nhanh (phím /), thanh Dùng gần đây (Recently Used), lọc 0đ/AI và nạp trước thông minh khi di chuột.',
    ],
    highlightsEn: [
      'Deep code-splitting & lazy loading across 45+ modals, secondary views, and Office/PDF parsers for dramatically faster cold & warm startup.',
      'Non-blocking secondary fonts, Firebase preconnect hints, Gzip compression, immutable asset caching, and instant repeat-session startup.',
      'Stale-While-Revalidate (SWR) local hydration displays profile, plan quota, CMS banners & recent docs instantly while Firestore syncs silently.',
      'Upgraded Utilities Hub with diacritic-insensitive instant search (/ shortcut), Recently Used bar, 0đ/AI filter chips & hover prefetching.',
    ],
  },
  {
    version: '1.4.0',
    date: '17/12/2026',
    titleVi: 'Nâng cấp toàn diện 4 bộ Office & Kho mẫu Giáo án – Đề án – Tham luận',
    titleEn: 'Major 4-App Office Upgrade & Vivid Academic/Proposal Templates',
    highlightsVi: [
      'VinaDoc: Lệnh gõ nhanh / nâng cao (/callout, /checklist, /ky2ben, /baogia, /swot, /nd30) & Chấm điểm chuẩn hóa 1 chạm Nghị định 30/2020/NĐ-CP.',
      'VinaSheet: Chế độ Bảng Kanban kéo-thả đồng bộ 2 chiều với bảng tính & Biểu mẫu nhập liệu (Sheet-to-Form).',
      'VinaSlide: Studio Sơ đồ Doanh nghiệp SVG (Phễu, OrgChart, SWOT, Lộ trình, Lưu đồ) & Màn hình Diễn giả 2 màn hình kèm đồng hồ đếm ngược.',
      'VinaPDF: Đóng dấu Giáp lai chia mép tự động, Watermark cá nhân hóa hàng loạt xuất ZIP & So sánh điểm ảnh trực quan.',
      'Kho mẫu mới: 6 mẫu Giáo án CV 5512, Kế hoạch Dự án, Đề án Chuyển đổi số, Bài Tham luận Hội nghị & Slide tương tác 5E + Executive.',
    ],
    highlightsEn: [
      'VinaDoc: Enhanced / slash blocks & 1-click Decree 30/2020/ND-CP Compliance Grader.',
      'VinaSheet: Drag-and-drop Kanban board & auto-generated Sheet-to-Form data entry.',
      'VinaSlide: Editable SVG Business Diagrams & Dual-Screen Presenter Console with countdown timer.',
      'VinaPDF: Split-edge red seal, personalized batch watermark ZIP exporter & pixel visual diff.',
      'Templates: 6 rich Vietnamese templates for Lesson Plans, Project Plans, Proposals & Conferences.',
    ],
  },
  {
    version: '1.3.0',
    date: '16/12/2026',
    titleVi: 'Đăng nhập Google an toàn trên Windows/macOS & Tự động nâng cấp qua GitHub',
    titleEn: 'RFC 8252 System-Browser Google Auth & Auto-Update Desktop Installers',
    highlightsVi: [
      'Chuyển luồng đăng nhập Google trên ứng dụng Windows/macOS sang trình duyệt hệ thống chuẩn RFC 8252, khắc phục triệt để chặn bảo mật.',
      'Tự động biên dịch & phát hành bộ cài .exe / .dmg qua GitHub Actions kèm tự động cập nhật phần mềm.',
    ],
    highlightsEn: [
      'System-browser loopback Google OAuth handoff for Windows/macOS desktop apps.',
      'Automated GitHub Actions desktop installer releases & seamless auto-updates.',
    ],
  },
  {
    version: '1.2.0',
    date: '15/12/2026',
    titleVi: 'Menu trái ẩn/hiện kiểu thanh icon & Bộ công cụ VinaSlide/VinaSheet Ultimate',
    titleEn: 'Collapsible Icon-Rail Sidebar & VinaSlide/VinaSheet Ultimate Studios',
    highlightsVi: [
      'Bổ sung nút thu gọn / mở rộng menu bên trái sang thanh icon gọn gàng kèm phím chuyển nhanh.',
      'VinaSlide Morph mượt mà, ghi hình bài thuyết trình .webm & VinaSheet Dashboard, Gantt, Đối soát 2 bảng.',
    ],
    highlightsEn: [
      'Collapsible desktop sidebar with compact icon rail and instant expand controls.',
      'VinaSlide Morph + live .webm recording and VinaSheet Dashboard, Gantt & 2-Way Reconcile.',
    ],
  },
];
