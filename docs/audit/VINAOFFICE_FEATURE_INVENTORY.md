# VINAOFFICE AI — KIỂM KÊ TÍNH NĂNG (PHASE 0)

> Tự động quét từ mã nguồn thực tế lúc: 2026-12-20T08:26:55.254Z
> Nguyên tắc: Không gán `VERIFIED_WORKING` khi chưa có bằng chứng kiểm thử tự động/thực tế.

## 1. Tổng quan số liệu thực tế

| Hạng mục | Số lượng |
| --- | ---: |
| Tổng số tệp dự án (trừ node_modules/dist/.git) | 316 |
| Components (`src/components/`) | 161 |
| Utilities (`src/utils/`) | 22 |
| Tệp dữ liệu/mẫu (`src/data/`) | 6 |
| Hooks (`src/hooks/`) | 3 |
| API modules (`api/`) | 10 |
| Express routes (`server.ts`) | 44 (34 tuyến AI) |
| Tiện ích đăng ký trong `ALL_UTILITIES` | 75 (75 ID duy nhất) |
| Collection Firestore gốc | 21 |
| Subcollection Firestore | 6 |
| Tệp TypeScript/TSX >= 2.000 dòng | 15 |

## 2. Phân bổ 75 tiện ích theo nhóm & chi phí

- **Theo nhóm:** `team`: 22, `finance`: 15, `legal`: 10, `pdf_data`: 14, `drafting`: 14
- **Theo mô hình xử lý:** `0đ`: 63, `0đ+AI`: 9, `AI`: 3

## 3. Các sản phẩm lõi (Core Products)

| Feature ID | Sản phẩm | Tệp chính | Route | Trạng thái |
| --- | --- | --- | --- | --- |
| PROD-VINADOC | VinaDoc (Soạn thảo văn bản & Xuất PDF phân trang) | `src/components/WordEditor.tsx` | `/?section=word` | `IMPLEMENTED_NOT_TESTED` |
| PROD-VINASHEET | VinaSheet (Bảng tính & Formula Engine) | `src/components/ExcelEditor.tsx` | `/?section=excel` | `IMPLEMENTED_NOT_TESTED` |
| PROD-VINASLIDE | VinaSlide (Trình chiếu & Điều khiển từ xa) | `src/components/PowerPointEditor.tsx` | `/?section=ppt` | `IMPLEMENTED_NOT_TESTED` |
| PROD-VINAPDF | VinaPDF Studio & Word → PDF Studio | `src/utils/wordToPdfEngine.ts` | `/?section=vinapdf` | `IMPLEMENTED_NOT_TESTED` |
| PROD-VINADRIVE | VinaDrive Cloud & Offline Vault | `src/components/VinaDriveCloudView.tsx` | `/?section=vinadrive` | `IMPLEMENTED_NOT_TESTED` |
| PROD-VINABOOK | VinaBook, VinaSnap (Locket) & VinaSetlog | `src/components/VinaBookChatView.tsx` | `/?section=vinabook` | `IMPLEMENTED_NOT_TESTED` |
| PROD-VINAMEET | VinaMeet · Phòng họp Video nhóm, Bảng trắng & Biên bản | `src/components/VinaMeetRoomModal.tsx` | `/?meet=ROOMCODE` | `IMPLEMENTED_NOT_TESTED` |
| PROD-NETVIET | NetViet Engine (Bộ gõ Tiếng Việt, Kiểm tra chính tả & Chuyển mã) | `src/utils/netVietEngine.ts` | `/?section=utilities&tool=vn_encoding` | `IMPLEMENTED_NOT_TESTED` |
| PROD-ADMIN-CMS | Admin CMS, Quản trị Gói & Feature Flags | `src/App.tsx` | `/?section=admin` | `IMPLEMENTED_NOT_TESTED` |
| PROD-PWA-MOBILE | PWA Offline & Hồ sơ cài đặt iOS | `src/hooks/usePWAInstall.ts` | `/api/installers/ios.mobileconfig` | `IMPLEMENTED_NOT_TESTED` |

## 4. Danh mục đầy đủ 75 tiện ích (`ALL_UTILITIES`)

| ID | Nhóm | Giá | Nổi bật | Tên tiếng Việt | Deep Link |
| --- | --- | --- | --- | --- | --- |
| `vina_meet_room` | `team` | `0đ` | Có | VinaMeet · Phòng họp Video nhóm, Bảng trắng & Biên bản | `/?section=utilities&tool=vina_meet_room` |
| `vina_board` | `team` | `0đ` | Có | VinaBoard · Bảng trắng Tư duy & Mindmap Kéo-thả | `/?section=utilities&tool=vina_board` |
| `vina_crm_mini` | `team` | `0đ` | Có | VinaCRM Mini · Sổ Khách hàng & Đường ống Bán hàng | `/?section=utilities&tool=vina_crm_mini` |
| `vina_payroll_studio` | `finance` | `0đ` | Có | Studio Tính Lương Net ↔ Gross · BHXH & Phiếu lương ZIP | `/?section=utilities&tool=vina_payroll_studio` |
| `vina_cashflow_sme` | `finance` | `0đ` | Có | Sổ Quỹ Thu – Chi & Dòng tiền SME (0đ) | `/?section=utilities&tool=vina_cashflow_sme` |
| `vina_batch_sign_zip` | `legal` | `0đ` | Có | VinaSign Hàng loạt & Đóng gói Hồ sơ ZIP | `/?section=utilities&tool=vina_batch_sign_zip` |
| `vina_vault_search` | `team` | `0đ` | Có | VinaVault · Két Lưu trữ & Tra cứu Toàn văn | `/?section=utilities&tool=vina_vault_search` |
| `vina_meet_notes` | `team` | `0đ+AI` | Có | VinaMeet Notes · Ghi âm Họp → Đẩy sang VinaTask | `/?section=utilities&tool=vina_meet_notes` |
| `vina_expiry_alerts` | `legal` | `0đ` | Có | Cảnh báo Hạn Hợp đồng · Bảo hành · Công nợ | `/?section=utilities&tool=vina_expiry_alerts` |
| `vina_fin_slide` | `finance` | `0đ` | Có | Báo cáo Tài chính & Biểu đồ KPI → VinaSlide 1 chạm | `/?section=utilities&tool=vina_fin_slide` |
| `vina_photo_lab` | `pdf_data` | `0đ` | Có | Xưởng Ảnh Văn phòng 0đ · Tách nền & Nén ZIP | `/?section=utilities&tool=vina_photo_lab` |
| `vina_automate` | `team` | `0đ` | Có | VinaAutomate · Quy trình Tự động không cần code | `/?section=utilities&tool=vina_automate` |
| `vina_ocr_table` | `pdf_data` | `0đ+AI` | Có | VinaOCR · Trích xuất Bảng biểu & Tài liệu thông minh | `/?section=utilities&tool=vina_ocr_table` |
| `vina_task_hub` | `team` | `0đ` | Có | VinaTask · Quản lý Công việc, Sprint & Lịch biểu | `/?section=utilities&tool=vina_task_hub` |
| `vina_brand_kit` | `drafting` | `0đ` | Có | Brand Kit · Thư viện Tài sản Thương hiệu dùng chung | `/?section=utilities&tool=vina_brand_kit` |
| `vina_redact` | `pdf_data` | `0đ` | Có | VinaRedact Pro · Che mờ & Ẩn thông tin mật Ảnh/PDF | `/?section=utilities&tool=vina_redact` |
| `bank_reconcile` | `finance` | `0đ` | Có | Đối soát Sao kê Ngân hàng & Công nợ Tự động | `/?section=utilities&tool=bank_reconcile` |
| `excel_splitter` | `pdf_data` | `0đ` | Có | Tách File Excel Hàng loạt theo Nhóm & Nén ZIP | `/?section=utilities&tool=excel_splitter` |
| `brand_card` | `team` | `0đ` | Có | Studio Chữ ký Email HTML & Danh thiếp QR vCard | `/?section=utilities&tool=brand_card` |
| `capture_studio` | `team` | `0đ` | Có | Quay Màn hình / Ghi âm Cuộc họp + Mốc thời gian | `/?section=utilities&tool=capture_studio` |
| `shift_ot` | `finance` | `0đ` | Có | Xếp Ca, Tính Tăng ca OT (150/200/300%) & Phép năm | `/?section=utilities&tool=shift_ot` |
| `vina_invoice` | `finance` | `0đ` | Có | VinaInvoice Studio · Hóa đơn & Báo giá VietQR | `/?section=utilities&tool=vina_invoice` |
| `batch_stamp_seal` | `legal` | `0đ` | Có | Đóng dấu Mộc đỏ & Giáp lai PDF Hàng loạt | `/?section=utilities&tool=batch_stamp_seal` |
| `client_esign_portal` | `legal` | `0đ` | Có | Cổng Ký Hợp đồng Bảo mật Mã PIN (eSign) | `/?section=utilities&tool=client_esign_portal` |
| `contract_crosscheck` | `legal` | `0đ` | Có | Kiểm tra Chéo Hợp đồng & Pháp lý Việt Nam | `/?section=utilities&tool=contract_crosscheck` |
| `batch_file_lab` | `pdf_data` | `0đ` | Có | Xử lý Tệp Hàng loạt 0đ (Ghép · Tách · Watermark) | `/?section=utilities&tool=batch_file_lab` |
| `mini_wiki_publish` | `drafting` | `0đ` | Có | Xuất bản Tài liệu thành Trang Web & Mini Wiki | `/?section=utilities&tool=mini_wiki_publish` |
| `reminder_notes` | `team` | `0đ` | Có | Nhắc lịch & Ghi chú thông minh | `/?section=utilities&tool=reminder_notes` |
| `wps_pdf_studio` | `pdf_data` | `0đ` | Có | VinaPDF Studio Pro · Ký số · Nén · Chuyển đổi | `/?section=utilities&tool=wps_pdf_studio` |
| `word_to_pdf` | `pdf_data` | `0đ` | Có | Word → PDF (Phân trang & Canh chuẩn đẹp) | `/?section=utilities&tool=word_to_pdf` |
| `backup_vault` | `pdf_data` | `0đ` | Có | Két Sao lưu Tự động & Khôi phục (Backup Vault) | `/?section=utilities&tool=backup_vault` |
| `fillable_form` | `drafting` | `0đ` | Có | Biểu Mẫu Khóa Khung Điền Liệu (.oform) | `/?section=utilities&tool=fillable_form` |
| `master_doc` | `drafting` | `0đ` | Có | Master Document — Ghép Hồ Sơ Nhiều Chương | `/?section=utilities&tool=master_doc` |
| `live_vars_ssot` | `team` | `0đ` | Có | Kho Biến Dữ Liệu Sống Xuyên Ứng Dụng (SSoT) | `/?section=utilities&tool=live_vars_ssot` |
| `voice_form` | `drafting` | `0đ+AI` | Có | Điền Biểu mẫu bằng Giọng nói (NĐ 30) | `/?section=utilities&tool=voice_form` |
| `dispatch_ledger` | `drafting` | `0đ` | Có | Sổ Công văn & Cấp số Hiệu NĐ 30 | `/?section=utilities&tool=dispatch_ledger` |
| `text_cleaner` | `drafting` | `0đ` | Có | Làm sạch Văn bản Dán PDF / Zalo | `/?section=utilities&tool=text_cleaner` |
| `business_trip` | `drafting` | `0đ` | — | Dự toán & Quyết định Cử đi Công tác | `/?section=utilities&tool=business_trip` |
| `handover_protocol` | `drafting` | `0đ` | — | Biên bản Bàn giao Công việc & Tài sản | `/?section=utilities&tool=handover_protocol` |
| `industry_bundles` | `drafting` | `0đ` | — | Kho Mẫu Ngành nghề & NĐ 30 Liên kết | `/?section=utilities&tool=industry_bundles` |
| `mail_merge` | `drafting` | `0đ` | — | Trộn thư & Hợp đồng Hàng loạt | `/?section=utilities&tool=mail_merge` |
| `auto_profile` | `drafting` | `0đ` | — | Hồ sơ Công ty Tự điền | `/?section=utilities&tool=auto_profile` |
| `sales_quote` | `finance` | `0đ` | Có | Tạo Báo giá Bán hàng & VietQR | `/?section=utilities&tool=sales_quote` |
| `payment_voucher` | `finance` | `0đ` | Có | Phiếu Thu/Chi TT200 & VietQR | `/?section=utilities&tool=payment_voucher` |
| `vendor_quote` | `finance` | `0đ` | — | So sánh Báo giá 3 NCC & Chọn thầu | `/?section=utilities&tool=vendor_quote` |
| `vn_calculators` | `finance` | `0đ` | Có | Tính Lương Gross/Net, OT & Ngày công | `/?section=utilities&tool=vn_calculators` |
| `fct_calc` | `finance` | `0đ` | — | Thuế Nhà thầu (FCT), Chiết khấu & Quy đổi | `/?section=utilities&tool=fct_calc` |
| `vat_ledger` | `finance` | `0đ+AI` | — | Quét Hóa đơn VAT XML/PDF → VinaSheet | `/?section=utilities&tool=vat_ledger` |
| `auto_invoices` | `finance` | `AI` | — | Quét Ảnh Hóa đơn Hàng loạt (OCR) | `/?section=utilities&tool=auto_invoices` |
| `legal_audit` | `legal` | `AI` | — | Trợ lý Pháp lý & Soát Hợp đồng VN | `/?section=utilities&tool=legal_audit` |
| `bilingual_contract` | `legal` | `0đ+AI` | — | Dịch & Dàn Hợp đồng Song ngữ 2 cột | `/?section=utilities&tool=bilingual_contract` |
| `diff` | `legal` | `0đ` | — | So sánh 2 bản Hợp đồng (Redline) | `/?section=utilities&tool=diff` |
| `approval` | `legal` | `0đ` | — | Ký duyệt Nội bộ & Đóng dấu QR | `/?section=utilities&tool=approval` |
| `approval_share` | `legal` | `0đ` | — | Duyệt Nhiều cấp & Link Mật Watermark | `/?section=utilities&tool=approval_share` |
| `pdf_binder` | `pdf_data` | `0đ` | Có | Đóng gói Hồ sơ PDF (PDF Binder) | `/?section=utilities&tool=pdf_binder` |
| `pdf_toolkit` | `pdf_data` | `0đ` | — | Xử lý PDF Nhanh: Tách · Xoay · Đóng dấu | `/?section=utilities&tool=pdf_toolkit` |
| `data_cleaner` | `pdf_data` | `0đ` | Có | Làm sạch Dữ liệu Danh sách (Data Cleaner) | `/?section=utilities&tool=data_cleaner` |
| `office_labels` | `pdf_data` | `0đ` | — | Thẻ tên · Nhãn Bì thư · Tem QR Tài sản A4 | `/?section=utilities&tool=office_labels` |
| `mini_form` | `pdf_data` | `0đ` | — | Biểu mẫu Đăng ký / Khảo sát → VinaSheet | `/?section=utilities&tool=mini_form` |
| `id_ocr` | `pdf_data` | `0đ` | — | Quét CCCD gắn chip & GPKD (OCR) | `/?section=utilities&tool=id_ocr` |
| `chat_to_action` | `team` | `0đ+AI` | — | Chuỗi Chat Zalo / Email → Chốt việc | `/?section=utilities&tool=chat_to_action` |
| `weekly_report` | `team` | `0đ+AI` | — | Báo cáo Tuần & 1-1 → Tổng hợp Tháng | `/?section=utilities&tool=weekly_report` |
| `vina_snap` | `team` | `0đ` | Có | VinaSnap · Khoảnh khắc 1:1 Trực tiếp | `/?section=utilities&tool=vina_snap` |
| `vina_mood` | `team` | `0đ` | Có | VinaMood · Trạng thái & Check-in Trực tiếp | `/?section=utilities&tool=vina_mood` |
| `org_raci` | `team` | `0đ` | — | Sơ đồ Tổ chức (SVG) & Ma trận RACI | `/?section=utilities&tool=org_raci` |
| `auto_meeting` | `team` | `AI` | — | Trợ lý Biên bản Họp AI | `/?section=utilities&tool=auto_meeting` |
| `doc_to_slide` | `team` | `0đ+AI` | — | Biến VinaDoc / VinaSheet → VinaSlide | `/?section=utilities&tool=doc_to_slide` |
| `email` | `team` | `0đ+AI` | — | Trợ lý Email Công việc 1 chạm | `/?section=utilities&tool=email` |
| `command_hub` | `team` | `0đ` | — | Trung tâm KPI & Nhắc việc Hạn chót | `/?section=utilities&tool=command_hub` |
| `student_study` | `team` | `0đ` | — | Học tập, Khóa luận & Flashcard | `/?section=utilities&tool=student_study` |
| `vn_encoding` | `drafting` | `0đ` | Có | Chuyển Bảng mã & Cứu lỗi Font VN (TCVN3/VNI) | `/?section=utilities&tool=vn_encoding` |
| `clause_library` | `drafting` | `0đ` | Có | Kho Điều khoản Mẫu & Khối Chữ nhanh (Snippet) | `/?section=utilities&tool=clause_library` |
| `debt_reminder` | `finance` | `0đ` | Có | Công nợ Quá hạn, Lãi phạt & Nhắc nợ VietQR | `/?section=utilities&tool=debt_reminder` |
| `money_loan_pro` | `finance` | `0đ` | — | Đọc số Tiền Việt–Anh & Tính Lãi vay Trả góp | `/?section=utilities&tool=money_loan_pro` |
| `gantt_pro` | `team` | `0đ` | Có | Biểu đồ Gantt & Tiến độ Dự án (Trừ T7/CN) | `/?section=utilities&tool=gantt_pro` |

## 5. Danh mục 44 tuyến Express (`server.ts`)

| Method | Path | Phân loại |
| --- | --- | --- |
| `POST` | `/api/social/upload-media` | SocialMedia |
| `GET` | `/api/social/media/:filename` | SocialMedia |
| `GET` | `/api/health` | Health |
| `GET` | `/api/meet/ice-config` | Meet |
| `POST` | `/api/ai/word` | AI |
| `POST` | `/api/ai/excel` | AI |
| `POST` | `/api/ai/slides` | AI |
| `POST` | `/api/ai/support` | AI |
| `POST` | `/api/ai/excel-ocr` | AI |
| `POST` | `/api/ai/transcribe` | AI |
| `POST` | `/api/ai/word-redline` | AI |
| `POST` | `/api/ai/word-to-slides` | AI |
| `POST` | `/api/ai/excel-copilot` | AI |
| `POST` | `/api/ai/word-copilot` | AI |
| `POST` | `/api/ai/word-proofing` | AI |
| `POST` | `/api/ai/ocr-extract` | AI |
| `GET` | `/api/ai/tts-stream` | AI |
| `POST` | `/api/ai/tts` | AI |
| `POST` | `/api/ai/meeting-minutes` | AI |
| `POST` | `/api/ai/batch-invoice-ocr` | AI |
| `POST` | `/api/ai/excel-to-doc` | AI |
| `POST` | `/api/ai/id-extract` | AI |
| `POST` | `/api/ai/email-draft` | AI |
| `POST` | `/api/ai/vat-invoice-scan` | AI |
| `POST` | `/api/ai/legal-contract-audit` | AI |
| `POST` | `/api/ai/doc-to-slides` | AI |
| `POST` | `/api/ai/study-assistant` | AI |
| `POST` | `/api/ai/voice-to-form` | AI |
| `POST` | `/api/ai/bilingual-contract` | AI |
| `POST` | `/api/ai/chat-to-action` | AI |
| `POST` | `/api/ai/weekly-to-monthly` | AI |
| `POST` | `/api/ai/knowledge` | AI |
| `POST` | `/api/ai/phone-scan` | AI |
| `GET` | `/api/vn/tax-lookup` | VietnamData |
| `POST` | `/api/ai/meeting-diarize` | AI |
| `GET` | `/api/vn/vcb-rates` | VietnamData |
| `GET` | `/api/utils/weather` | Utils |
| `GET` | `/api/utils/geocode` | Utils |
| `POST` | `/api/ai/apex/translate` | AI |
| `POST` | `/api/ai/apex/doc-qa` | AI |
| `POST` | `/api/ai/apex/nl2formula` | AI |
| `POST` | `/api/ai/apex/slide-apex` | AI |
| `GET` | `/api/installers/ios.mobileconfig` | Installer |
| `GET` | `*` | SPA |

## 6. Danh sách 15 tệp lớn cần tách module dần (>= 2.000 dòng)

| Tệp | Số dòng | Dung lượng |
| --- | ---: | ---: |
| `src/components/WordEditor.tsx` | 13,620 | 647 KB |
| `src/components/ExcelEditor.tsx` | 7,911 | 374 KB |
| `src/App.tsx` | 7,826 | 354 KB |
| `src/components/VinaBookChatView.tsx` | 6,696 | 300 KB |
| `src/components/PowerPointEditor.tsx` | 5,420 | 248 KB |
| `server.ts` | 4,454 | 194 KB |
| `src/services/officeStore.ts` | 4,220 | 147 KB |
| `src/components/SalesLandingPage.tsx` | 3,189 | 174 KB |
| `src/data/richSlideTemplates.ts` | 2,860 | 110 KB |
| `src/components/VinaBookRichHelpers.tsx` | 2,548 | 93 KB |
| `src/components/VinaMeetRoomModal.tsx` | 2,470 | 108 KB |
| `src/components/VinaDriveCloudView.tsx` | 2,406 | 107 KB |
| `src/components/OfficeProSuiteModals.tsx` | 2,378 | 114 KB |
| `src/components/VinaSheetUltimateStudioModal.tsx` | 2,208 | 101 KB |
| `src/components/AdminCmsExtraTabs.tsx` | 2,112 | 93 KB |
