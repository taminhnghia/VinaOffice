// Auto-generated from verified ALL_UTILITIES inventory (75 tools).
// Verified against src/components/OfficeUtilitiesDirectory.tsx by tests/core.test.ts.

export type ToolProcessingMode = "local" | "cloud" | "hybrid";
export type ToolCategory = "drafting" | "finance" | "legal" | "pdf_data" | "team";
export type ToolPricingTier = "0đ" | "0đ+AI" | "AI";

export interface RegisteredToolItem {
  id: string;
  productId: string;
  category: ToolCategory;
  pricing: ToolPricingTier;
  processingMode: ToolProcessingMode;
  featured: boolean;
  titleVi: string;
  titleEn: string;
  descVi: string;
}

export const TOOL_REGISTRY_ITEMS: readonly RegisteredToolItem[] = [
  {
    "id": "vina_meet_room",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaMeet · Phòng họp Video nhóm, Bảng trắng & Biên bản",
    "titleEn": "VinaMeet · Group Video, Live Whiteboard & Minutes",
    "descVi": "Họp video nhiều người qua mã/link mời, chia sẻ màn hình, bảng trắng vẽ thời gian thực, ghim tài liệu, phòng chờ, ghi hình .webm & đẩy đầu việc sang VinaTask."
  },
  {
    "id": "vina_board",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaBoard · Bảng trắng Tư duy & Mindmap Kéo-thả",
    "titleEn": "VinaBoard · Interactive Whiteboard & Mindmap",
    "descVi": "Vẽ sơ đồ tư duy, SWOT, dán thẻ ghi chú màu & xuất 1 chạm sang ảnh PNG HD, VinaSlide hoặc bảng việc VinaTask."
  },
  {
    "id": "vina_crm_mini",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaCRM Mini · Sổ Khách hàng & Đường ống Bán hàng",
    "titleEn": "VinaCRM Mini · Customer & Deal Pipeline",
    "descVi": "Quản lý đối tác 360°, tra cứu MST tự điền thông tin, theo dõi Pipeline Kanban & sinh Báo giá / Hợp đồng VinaDoc 1 chạm."
  },
  {
    "id": "vina_payroll_studio",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Studio Tính Lương Net ↔ Gross · BHXH & Phiếu lương ZIP",
    "titleEn": "VN Payroll Net ↔ Gross & Batch Payslips ZIP",
    "descVi": "Tính chuẩn thuế TNCN 7 bậc, trần BHXH/BHTN 4 vùng → xuất Bảng lương tổng hợp VinaSheet (=SUM) & Phiếu lương từng nhân sự ZIP."
  },
  {
    "id": "vina_cashflow_sme",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Sổ Quỹ Thu – Chi & Dòng tiền SME (0đ)",
    "titleEn": "SME Cashbook & Cashflow Tracker (0đ)",
    "descVi": "Ghi nhanh phiếu thu/chi theo danh mục, vẽ biểu đồ dòng tiền tháng, cảnh báo âm quỹ & xuất Sổ Quỹ VinaSheet chuẩn công thức."
  },
  {
    "id": "vina_batch_sign_zip",
    "productId": "vina_business",
    "category": "legal",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaSign Hàng loạt & Đóng gói Hồ sơ ZIP",
    "titleEn": "VinaSign Batch Stamp & ZIP Packager",
    "descVi": "Trộn danh sách từ VinaSheet/CSV kèm con dấu đỏ, mã QR xác thực & Brand Kit → xuất trọn bộ ZIP sẵn sàng in PDF."
  },
  {
    "id": "vina_vault_search",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaVault · Két Lưu trữ & Tra cứu Toàn văn",
    "titleEn": "VinaVault · Full-Text Archive Search",
    "descVi": "Tìm xuyên toàn bộ nội dung VinaDoc, ô bảng tính VinaSheet & slide bằng tiếng Việt không dấu, gắn nhãn lưu trữ (Ctrl+Shift+F)."
  },
  {
    "id": "vina_meet_notes",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ+AI",
    "processingMode": "hybrid",
    "featured": true,
    "titleVi": "VinaMeet Notes · Ghi âm Họp → Đẩy sang VinaTask",
    "titleEn": "VinaMeet Notes · Record & Push to VinaTask",
    "descVi": "Ghi âm trực tiếp hoặc tải tệp audio, tự tách người nói & đầu việc rồi đẩy thẳng sang bảng Kanban VinaTask 1 chạm."
  },
  {
    "id": "vina_expiry_alerts",
    "productId": "vina_business",
    "category": "legal",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Cảnh báo Hạn Hợp đồng · Bảo hành · Công nợ",
    "titleEn": "Contract, Warranty & Receivable Alerts",
    "descVi": "Tự quét mốc hạn từ VinaDoc & VinaSheet, đếm ngược quá hạn / ≤7 ngày / ≤30 ngày, gia hạn +1 năm & soạn thư nhắc 1 chạm."
  },
  {
    "id": "vina_fin_slide",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Báo cáo Tài chính & Biểu đồ KPI → VinaSlide 1 chạm",
    "titleEn": "Financial KPI Dashboard → 1-Click VinaSlide",
    "descVi": "Nạp số liệu P&L từ VinaSheet, xem trước biểu đồ Doanh thu/Chi phí/Lợi nhuận & dựng ngay bộ Slide Ban Giám đốc theo Brand Kit."
  },
  {
    "id": "vina_photo_lab",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Xưởng Ảnh Văn phòng 0đ · Tách nền & Nén ZIP",
    "titleEn": "Zero-Cost Office Photo Lab & Batch Compress",
    "descVi": "Tách nền chữ ký/con dấu thành PNG trong suốt, căn thẳng & tăng nét ảnh scan tài liệu, nén hàng loạt ảnh tải về ZIP ngay trên trình duyệt."
  },
  {
    "id": "vina_automate",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaAutomate · Quy trình Tự động không cần code",
    "titleEn": "VinaAutomate · No-Code Workflow Builder",
    "descVi": "Nhập thông tin 1 lần → Tự sinh đồng bộ Hợp đồng/Báo giá VinaDoc + Bảng tính VinaSheet có =SUM() theo Brand Kit."
  },
  {
    "id": "vina_ocr_table",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ+AI",
    "processingMode": "hybrid",
    "featured": true,
    "titleVi": "VinaOCR · Trích xuất Bảng biểu & Tài liệu thông minh",
    "titleEn": "VinaOCR · Smart Table & Document Extractor",
    "descVi": "Quét ảnh bảng giá, hóa đơn giấy bằng AI hoặc tách bảng CSV/Text 0đ qua Web Worker → xuất thẳng VinaSheet & VinaDoc."
  },
  {
    "id": "vina_task_hub",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaTask · Quản lý Công việc, Sprint & Lịch biểu",
    "titleEn": "VinaTask · Sprint Board & Calendar Hub",
    "descVi": "Kanban · Danh sách · Lịch biểu tháng, tự quét đầu việc từ tài liệu VinaDoc & xuất Báo cáo hiệu suất tuần 1 chạm."
  },
  {
    "id": "vina_brand_kit",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Brand Kit · Thư viện Tài sản Thương hiệu dùng chung",
    "titleEn": "Brand Kit · Shared Brand Asset Library",
    "descVi": "Lưu logo, bảng màu, phông chữ, tiêu đề công văn & thông tin pháp lý để áp dụng đồng bộ 1 chạm cho VinaDoc và VinaSlide."
  },
  {
    "id": "vina_redact",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaRedact Pro · Che mờ & Ẩn thông tin mật Ảnh/PDF",
    "titleEn": "VinaRedact Pro · Local Image & PDF Redaction",
    "descVi": "Che mờ (Blur/Ô vuông/Bôi đen) CCCD, STK, bảng lương trực tiếp tại trình duyệt + đóng chữ chéo chống lạm dụng, xuất PNG/PDF phẳng an toàn."
  },
  {
    "id": "bank_reconcile",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Đối soát Sao kê Ngân hàng & Công nợ Tự động",
    "titleEn": "Auto Bank Statement & Invoice Reconciler",
    "descVi": "Tải 2 file Excel/CSV sao kê ngân hàng & bảng hóa đơn, tự khớp theo mã đơn/số tiền, lọc chênh lệch & chưa thanh toán rồi xuất thẳng VinaSheet."
  },
  {
    "id": "excel_splitter",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Tách File Excel Hàng loạt theo Nhóm & Nén ZIP",
    "titleEn": "Batch Excel Splitter by Column & ZIP",
    "descVi": "Tách 1 file Excel tổng (bảng lương, doanh số chi nhánh) theo cột Phòng ban/Chi nhánh thành hàng loạt file .xlsx riêng và đóng gói 1 file .ZIP."
  },
  {
    "id": "brand_card",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Studio Chữ ký Email HTML & Danh thiếp QR vCard",
    "titleEn": "HTML Email Signature & QR vCard Studio",
    "descVi": "Tạo chữ ký Email chuẩn thương hiệu dán thẳng vào Gmail/Outlook giữ nguyên bố cục + tạo mã QR Danh thiếp (.VCF) quét lưu danh bạ ngay."
  },
  {
    "id": "capture_studio",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Quay Màn hình / Ghi âm Cuộc họp + Mốc thời gian",
    "titleEn": "Screen & Voice Recorder with Timeline Markers",
    "descVi": "Ghi âm họp hoặc quay màn hình hướng dẫn trực tiếp trên trình duyệt, gắn mốc giờ quan trọng lúc đang ghi và xuất biên bản sang VinaDoc."
  },
  {
    "id": "shift_ot",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Xếp Ca, Tính Tăng ca OT (150/200/300%) & Phép năm",
    "titleEn": "Vietnam Labor Code Shift, OT & Leave Calculator",
    "descVi": "Tính công thực tế, tăng ca ngày thường 150%, cuối tuần 200%, Lễ/Tết 300%, phụ cấp ca đêm +30% và quỹ phép năm → xuất VinaSheet có sẵn công thức."
  },
  {
    "id": "vina_invoice",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaInvoice Studio · Hóa đơn & Báo giá VietQR",
    "titleEn": "VinaInvoice Studio · VietQR Quotes & Invoices",
    "descVi": "Lập hóa đơn & báo giá 1-chạm có VAT 0/8/10%, tự đọc tiền chữ và gắn mã VietQR tự điền số tiền, xuất ra VinaDoc/VinaSheet."
  },
  {
    "id": "batch_stamp_seal",
    "productId": "vina_business",
    "category": "legal",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Đóng dấu Mộc đỏ & Giáp lai PDF Hàng loạt",
    "titleEn": "Batch Red Stamp & Cross-Page PDF Seal",
    "descVi": "Tải PDF nhiều trang, khắc mộc tròn chuẩn 3.6cm, ký tay trực tiếp và tự động cắt lát đóng dấu giáp lai dọc mép phải xuyên mọi trang."
  },
  {
    "id": "client_esign_portal",
    "productId": "vina_business",
    "category": "legal",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Cổng Ký Hợp đồng Bảo mật Mã PIN (eSign)",
    "titleEn": "PIN-Protected Client eSign Portal",
    "descVi": "Tạo phiên ký hợp đồng có mã PIN cho đối tác rà soát, ký tay trực tiếp và gắn chứng thư mã băm SHA-256 kèm dấu thời gian."
  },
  {
    "id": "contract_crosscheck",
    "productId": "vina_business",
    "category": "legal",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Kiểm tra Chéo Hợp đồng & Pháp lý Việt Nam",
    "titleEn": "Vietnamese Contract Cross-Check Audit",
    "descVi": "Tự động đối chiếu tiền số với tiền bằng chữ, kiểm tra trình tự ngày hiệu lực, độ dài MST/CCCD, đủ điều khoản pháp lý & xuất biên bản."
  },
  {
    "id": "batch_file_lab",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Xử lý Tệp Hàng loạt 0đ (Ghép · Tách · Watermark)",
    "titleEn": "Local Batch File Lab (Merge · Split · Watermark)",
    "descVi": "Ghép nhiều tệp PDF & ảnh PNG/JPG thành 1 hồ sơ, tách trang theo phạm vi và đóng Watermark bảo mật hoàn toàn tại trình duyệt."
  },
  {
    "id": "mini_wiki_publish",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Xuất bản Tài liệu thành Trang Web & Mini Wiki",
    "titleEn": "Publish Document to Standalone Mini Wiki",
    "descVi": "Biến tài liệu VinaDoc nhiều Sub-Tab thành tệp trang Web .HTML độc lập có mục lục bên trái, ô tìm kiếm nhanh & tùy chọn khóa mật khẩu."
  },
  {
    "id": "reminder_notes",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Nhắc lịch & Ghi chú thông minh",
    "titleEn": "Schedule Reminders & Quick Notes",
    "descVi": "Hẹn giờ báo chuông, lặp lịch ngày/tuần, ghim ghi chú màu & xuất nhanh ra VinaDoc."
  },
  {
    "id": "wps_pdf_studio",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaPDF Studio Pro · Ký số · Nén · Chuyển đổi",
    "titleEn": "VinaPDF Studio Pro · Annotate · Sign · Compress",
    "descVi": "Tô sáng highlight, ghi chú, ký tay, đóng mộc đỏ trực tiếp trên PDF, nén nhẹ & chuyển sang Doc/Sheet."
  },
  {
    "id": "word_to_pdf",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Word → PDF (Phân trang & Canh chuẩn đẹp)",
    "titleEn": "Word → PDF (Smart Pagination & Layout)",
    "descVi": "Chuyển .docx/.doc/.md sang PDF không cắt dòng, tự lặp tiêu đề bảng, canh lề NĐ 30, cân trang & xem trước."
  },
  {
    "id": "backup_vault",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Két Sao lưu Tự động & Khôi phục (Backup Vault)",
    "titleEn": "Auto-Backup & Recovery Vault",
    "descVi": "Tự chụp bản nháp khôi phục cục bộ mỗi 90 giây chống mất bài khi cúp điện, tải .JSON khôi phục."
  },
  {
    "id": "fillable_form",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Biểu Mẫu Khóa Khung Điền Liệu (.oform)",
    "titleEn": "Locked Fillable Forms Studio (.oform)",
    "descVi": "Khóa bố cục NĐ 30 chỉ cho nhập vào ô trống, tự kiểm tra MST/CCCD/SĐT, đọc tiền bằng chữ & gắn VietQR."
  },
  {
    "id": "master_doc",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Master Document — Ghép Hồ Sơ Nhiều Chương",
    "titleEn": "Master Document Compiler",
    "descVi": "Gộp nhiều tài liệu VinaDoc thành 1 hồ sơ đồng bộ, tự tạo Trang bìa, Mục lục & Danh mục Bảng/Hình."
  },
  {
    "id": "live_vars_ssot",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Kho Biến Dữ Liệu Sống Xuyên Ứng Dụng (SSoT)",
    "titleEn": "Live Cross-App Variables Hub (SSoT)",
    "descVi": "Định nghĩa {{TEN_KHACH_HANG}}, {{GIA_TRI_HOP_DONG}} (liên kết ô VinaSheet) → đồng bộ cả Doc/Sheet/Slide 1 chạm."
  },
  {
    "id": "voice_form",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ+AI",
    "processingMode": "hybrid",
    "featured": true,
    "titleVi": "Điền Biểu mẫu bằng Giọng nói (NĐ 30)",
    "titleEn": "Voice-to-Form Instant Drafter",
    "descVi": "Nói 1 câu → tự tách số tiền, lý do, phòng ban ra giấy tạm ứng, nghỉ phép, đề nghị."
  },
  {
    "id": "dispatch_ledger",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Sổ Công văn & Cấp số Hiệu NĐ 30",
    "titleEn": "Dispatch Ledger & Auto Codes",
    "descVi": "Tự tăng số hiệu CV/QĐ/TB/TTr, chèn quốc hiệu đầu trang & xuất sổ ra VinaSheet."
  },
  {
    "id": "text_cleaner",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Làm sạch Văn bản Dán PDF / Zalo",
    "titleEn": "Smart Paste Text Cleaner",
    "descVi": "Nối dòng gãy, xóa khoảng trắng thừa, sửa dấu câu tiếng Việt chỉ với 1 bấm."
  },
  {
    "id": "business_trip",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Dự toán & Quyết định Cử đi Công tác",
    "titleEn": "Business Trip Order & Budget",
    "descVi": "Tính vé, khách sạn, per-diem & sinh trọn bộ Quyết định NĐ 30 + bảng dự toán."
  },
  {
    "id": "handover_protocol",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Biên bản Bàn giao Công việc & Tài sản",
    "titleEn": "3-Party Handover Protocol",
    "descVi": "Đủ 3 bảng Công việc · Tài khoản · Thiết bị kèm chữ ký 3 bên khi nghỉ việc/chuyển vị trí."
  },
  {
    "id": "industry_bundles",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Kho Mẫu Ngành nghề & NĐ 30 Liên kết",
    "titleEn": "Smart Industry Bundles (Decree 30)",
    "descVi": "Điền 1 form sinh trọn bộ Tờ trình + Quyết định + Hợp đồng + Nghiệm thu cho 6 ngành."
  },
  {
    "id": "mail_merge",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Trộn thư & Hợp đồng Hàng loạt",
    "titleEn": "Smart Mail Merge",
    "descVi": "Trộn bảng VinaSheet vào mẫu Hợp đồng, Phiếu lương & xuất PDF tách trang A4."
  },
  {
    "id": "auto_profile",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Hồ sơ Công ty Tự điền",
    "titleEn": "Company Auto-Fill Profile",
    "descVi": "Lưu MST, Địa chỉ, Người đại diện 1 lần → Tự điền vào mọi hợp đồng, báo cáo mới."
  },
  {
    "id": "sales_quote",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Tạo Báo giá Bán hàng & VietQR",
    "titleEn": "Sales Quotation & Deposit VietQR",
    "descVi": "Chiết khấu dòng/đơn, VAT 8%/10%, đọc tiền bằng chữ, gắn VietQR đặt cọc & in PDF."
  },
  {
    "id": "payment_voucher",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Phiếu Thu/Chi TT200 & VietQR",
    "titleEn": "TT200 Payment Voucher & VietQR",
    "descVi": "Tự đọc số tiền Việt–Anh chính xác, gắn VietQR chuyển khoản & xuất VinaDoc A4."
  },
  {
    "id": "vendor_quote",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "So sánh Báo giá 3 NCC & Chọn thầu",
    "titleEn": "3-Vendor Quote Matrix & Proposal",
    "descVi": "Chấm điểm trọng số giá–tiến độ–bảo hành, xuất Tờ trình chọn thầu VinaDoc & VinaSheet."
  },
  {
    "id": "vn_calculators",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Tính Lương Gross/Net, OT & Ngày công",
    "titleEn": "VN Salary Gross/Net, OT & Workdays",
    "descVi": "Tính BHXH, thuế TNCN, tăng ca BLLĐ 2019, lãi chậm trả & xuất VinaDoc/VinaSheet."
  },
  {
    "id": "fct_calc",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Thuế Nhà thầu (FCT), Chiết khấu & Quy đổi",
    "titleEn": "FCT Tax, Stacked Discounts & FX/Units",
    "descVi": "Tính thuế FCT Gross/Net (TT 103), chiết khấu kép & quy đổi tỷ giá/đơn vị tức thì."
  },
  {
    "id": "vat_ledger",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ+AI",
    "processingMode": "hybrid",
    "featured": false,
    "titleVi": "Quét Hóa đơn VAT XML/PDF → VinaSheet",
    "titleEn": "Batch VAT XML/PDF → VinaSheet",
    "descVi": "Bóc tách MST, thuế GTGT, cảnh báo lệch/trùng số hóa đơn & xuất bảng kê VinaSheet."
  },
  {
    "id": "auto_invoices",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "AI",
    "processingMode": "cloud",
    "featured": false,
    "titleVi": "Quét Ảnh Hóa đơn Hàng loạt (OCR)",
    "titleEn": "Batch Receipt Photo OCR",
    "descVi": "Chọn 1–12 ảnh chứng từ giấy → tự lập Bảng kê Kế toán VinaSheet kèm =SUM()."
  },
  {
    "id": "legal_audit",
    "productId": "vina_business",
    "category": "legal",
    "pricing": "AI",
    "processingMode": "cloud",
    "featured": false,
    "titleVi": "Trợ lý Pháp lý & Soát Hợp đồng VN",
    "titleEn": "Vietnam Legal Contract Auditor",
    "descVi": "Rà soát rủi ro phạt vi phạm, thanh toán, bất khả kháng theo Luật VN & gợi ý sửa."
  },
  {
    "id": "bilingual_contract",
    "productId": "vina_business",
    "category": "legal",
    "pricing": "0đ+AI",
    "processingMode": "hybrid",
    "featured": false,
    "titleVi": "Dịch & Dàn Hợp đồng Song ngữ 2 cột",
    "titleEn": "Bilingual 2-Column Contract Studio",
    "descVi": "Đối chiếu từng điều khoản Việt ⇄ Anh/Nhật/Hàn/Trung & xuất bảng 2 cột A4 chuẩn in."
  },
  {
    "id": "diff",
    "productId": "vina_business",
    "category": "legal",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "So sánh 2 bản Hợp đồng (Redline)",
    "titleEn": "Contract Redline Diff",
    "descVi": "Tô đỏ điều khoản bị xóa, tô xanh nội dung thêm & xuất báo cáo đối chiếu chi tiết."
  },
  {
    "id": "approval",
    "productId": "vina_business",
    "category": "legal",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Ký duyệt Nội bộ & Đóng dấu QR",
    "titleEn": "Digital Approval & QR Seal",
    "descVi": "Ký tay, tạo con dấu tròn đỏ công ty, bảng duyệt 3 cấp & mã QR xác thực văn bản."
  },
  {
    "id": "approval_share",
    "productId": "vina_business",
    "category": "legal",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Duyệt Nhiều cấp & Link Mật Watermark",
    "titleEn": "Multi-Level Approval & Protected Links",
    "descVi": "Luồng duyệt tuần tự, chia sẻ đối tác có mật khẩu/hết hạn, watermark & nhật ký xem."
  },
  {
    "id": "pdf_binder",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Đóng gói Hồ sơ PDF (PDF Binder)",
    "titleEn": "PDF Dossier Binder",
    "descVi": "Gộp nhiều PDF + ảnh hóa đơn + VinaDoc thành 1 tập, tự tạo bìa mục lục & đánh số trang."
  },
  {
    "id": "pdf_toolkit",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Xử lý PDF Nhanh: Tách · Xoay · Đóng dấu",
    "titleEn": "Quick PDF Toolkit: Split · Rotate · Mark",
    "descVi": "Tách/trích trang, xoay 90°/180°, xóa trang & đóng dấu chìm ngay tại trình duyệt."
  },
  {
    "id": "data_cleaner",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Làm sạch Dữ liệu Danh sách (Data Cleaner)",
    "titleEn": "List & Sheet Data Cleaner",
    "descVi": "Lọc trùng lặp, chuẩn hóa SĐT VN, kiểm tra Email/MST/CCCD & tách Họ đệm + Tên."
  },
  {
    "id": "office_labels",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Thẻ tên · Nhãn Bì thư · Tem QR Tài sản A4",
    "titleEn": "A4 Event Badges, Labels & Asset QR",
    "descVi": "Kéo danh sách từ VinaSheet ra lưới A4 thẻ hội nghị, nhãn bì thư & tem QR kiểm kê."
  },
  {
    "id": "mini_form",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Biểu mẫu Đăng ký / Khảo sát → VinaSheet",
    "titleEn": "Internal Registration / Survey Form",
    "descVi": "Tạo phiếu đăng ký tăng ca/sự kiện, thống kê biểu đồ trực quan & xuất VinaSheet."
  },
  {
    "id": "id_ocr",
    "productId": "vina_utilities",
    "category": "pdf_data",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Quét CCCD gắn chip & GPKD (OCR)",
    "titleEn": "CCCD Chip QR & Business License OCR",
    "descVi": "Đọc mã QR CCCD gắn chip chính xác 100% & OCR tiếng Việt ngay tại máy."
  },
  {
    "id": "chat_to_action",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ+AI",
    "processingMode": "hybrid",
    "featured": false,
    "titleVi": "Chuỗi Chat Zalo / Email → Chốt việc",
    "titleEn": "Zalo / Email Thread → Action Brief",
    "descVi": "Tách nhanh quyết định, người phụ trách & hạn chót ra Biên bản VinaDoc/VinaSheet."
  },
  {
    "id": "weekly_report",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ+AI",
    "processingMode": "hybrid",
    "featured": false,
    "titleVi": "Báo cáo Tuần & 1-1 → Tổng hợp Tháng",
    "titleEn": "Weekly & 1-1 Log → Monthly Report",
    "descVi": "Ghi nhanh 3 mục mỗi tuần & gộp 4 tuần thành Báo cáo Tổng kết Tháng chuẩn sếp duyệt."
  },
  {
    "id": "vina_snap",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaSnap · Khoảnh khắc 1:1 Trực tiếp",
    "titleEn": "VinaSnap · Live 1:1 Moments",
    "descVi": "Chụp nhanh ảnh 1:1 bằng Camera hoặc tải ảnh, gắn thẻ chú thích 4 phong cách & phản hồi thẳng vào VinaChat."
  },
  {
    "id": "vina_mood",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "VinaMood · Trạng thái & Check-in Trực tiếp",
    "titleEn": "VinaMood · Live Status & Check-in Hub",
    "descVi": "Cập nhật tâm trạng, việc đang làm, địa điểm, hẹn giờ tự ẩn & đồng bộ tức thì lên danh bạ VinaChat."
  },
  {
    "id": "org_raci",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Sơ đồ Tổ chức (SVG) & Ma trận RACI",
    "titleEn": "Org Chart SVG & RACI Matrix",
    "descVi": "Dựng sơ đồ phòng ban vector sắc nét & bảng RACI phân công vai trò chèn VinaDoc/VinaSlide."
  },
  {
    "id": "auto_meeting",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "AI",
    "processingMode": "cloud",
    "featured": false,
    "titleVi": "Trợ lý Biên bản Họp AI",
    "titleEn": "AI Meeting Minutes Assistant",
    "descVi": "Ghi âm hoặc dán ghi chú cuộc họp → Biên bản VinaDoc có sơ đồ & Bảng giao việc VinaSheet."
  },
  {
    "id": "doc_to_slide",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ+AI",
    "processingMode": "hybrid",
    "featured": false,
    "titleVi": "Biến VinaDoc / VinaSheet → VinaSlide",
    "titleEn": "1-Click Doc/Sheet → VinaSlide",
    "descVi": "Chuyển báo cáo hoặc bảng số liệu thành bộ slide thuyết trình kèm KPI & ghi chú diễn giả."
  },
  {
    "id": "email",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ+AI",
    "processingMode": "hybrid",
    "featured": false,
    "titleVi": "Trợ lý Email Công việc 1 chạm",
    "titleEn": "1-Click Executive Email Composer",
    "descVi": "Chuyển báo cáo VinaDoc/VinaSheet thành email gửi sếp, đối tác hoặc song ngữ lịch sự."
  },
  {
    "id": "command_hub",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Trung tâm KPI & Nhắc việc Hạn chót",
    "titleEn": "KPI & Deadline Command Hub",
    "descVi": "Theo dõi KPI phòng ban, tiến độ công việc & hạn chót tự động quét từ tài liệu."
  },
  {
    "id": "student_study",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Học tập, Khóa luận & Flashcard",
    "titleEn": "Student Thesis & Flashcards",
    "descVi": "Căn lề khóa luận chuẩn đại học + APA/IEEE, tóm tắt bài giảng & thẻ ôn thi Flashcard."
  },
  {
    "id": "vn_encoding",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Chuyển Bảng mã & Cứu lỗi Font VN (TCVN3/VNI)",
    "titleEn": "VN Font Encoding Converter (TCVN3/VNI)",
    "descVi": "Cứu 100% văn bản cũ lỗi phông .VnTime / VNI-Times sang Unicode chuẩn tức thì."
  },
  {
    "id": "clause_library",
    "productId": "vina_productivity",
    "category": "drafting",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Kho Điều khoản Mẫu & Khối Chữ nhanh (Snippet)",
    "titleEn": "Contract Clause & Quick Snippet Library",
    "descVi": "Lưu sẵn điều khoản Bất khả kháng, Phạt 8%, NDA, Thông tin TK & Chữ ký — chèn 1 chạm."
  },
  {
    "id": "debt_reminder",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Công nợ Quá hạn, Lãi phạt & Nhắc nợ VietQR",
    "titleEn": "Overdue Debt, Late Penalty & VietQR Notice",
    "descVi": "Tính ngày quá hạn, lãi chậm trả & xuất Thư/Công văn nhắc nợ 3 cấp độ kèm mã VietQR."
  },
  {
    "id": "money_loan_pro",
    "productId": "vina_business",
    "category": "finance",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": false,
    "titleVi": "Đọc số Tiền Việt–Anh & Tính Lãi vay Trả góp",
    "titleEn": "Bilingual Money-to-Words & Loan Schedule",
    "descVi": "Đọc số tiền ra chữ Việt/Anh chuẩn chứng từ & lập lịch trả góp dư nợ giảm dần ra VinaSheet."
  },
  {
    "id": "gantt_pro",
    "productId": "vina_communication_work",
    "category": "team",
    "pricing": "0đ",
    "processingMode": "local",
    "featured": true,
    "titleVi": "Biểu đồ Gantt & Tiến độ Dự án (Trừ T7/CN)",
    "titleEn": "Gantt Chart & Project Timeline Pro",
    "descVi": "Tự tính ngày làm việc trừ cuối tuần, vẽ biểu đồ Gantt SVG sắc nét & xuất VinaDoc/VinaSheet."
  }
] as const;
