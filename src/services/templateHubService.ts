export type TemplateCategoryId =
  | 'administrative'
  | 'hr_labor'
  | 'sales_marketing'
  | 'accounting_tax'
  | 'contracts_legal'
  | 'projects_operations'
  | 'education_lesson_plan'
  | 'university_thesis'
  | 'real_estate'
  | 'healthcare_clinic'
  | 'startup_sme'
  | 'personal_productivity';

export interface VietnameseTemplateMeta {
  id: string;
  category: TemplateCategoryId;
  titleVi: string;
  version: string;
  author: string;
  effectiveDate?: string;
  legalSourceRef?: string;
  inputsRequired: string[];
  format: 'doc' | 'sheet' | 'slide' | 'pdf';
  isReferenceOnly: true;
  disclaimerVi: string;
}

const DEFAULT_DISCLAIMER_VI =
  'Mẫu chỉ mang tính tham khảo hỗ trợ soạn thảo. Vui lòng rà soát lại quy định pháp luật hiện hành hoặc ý kiến chuyên môn trước khi ký ban hành.';

export const TEMPLATE_CATEGORIES: ReadonlyArray<{ id: TemplateCategoryId; labelVi: string }> = [
  { id: 'administrative', labelVi: 'Hành chính – Công văn' },
  { id: 'hr_labor', labelVi: 'Nhân sự – Lao động' },
  { id: 'sales_marketing', labelVi: 'Kinh doanh – Marketing' },
  { id: 'accounting_tax', labelVi: 'Kế toán – Thuế' },
  { id: 'contracts_legal', labelVi: 'Hợp đồng – Pháp lý' },
  { id: 'projects_operations', labelVi: 'Dự án – Vận hành' },
  { id: 'education_lesson_plan', labelVi: 'Giáo dục – Giáo án' },
  { id: 'university_thesis', labelVi: 'Đại học – Tiểu luận' },
  { id: 'real_estate', labelVi: 'Bất động sản' },
  { id: 'healthcare_clinic', labelVi: 'Y tế – Phòng khám' },
  { id: 'startup_sme', labelVi: 'Khởi nghiệp – SME' },
  { id: 'personal_productivity', labelVi: 'Cá nhân – Năng suất' },
];

export const VIETNAMESE_TEMPLATE_HUB_CATALOG: readonly VietnameseTemplateMeta[] = [
  { id: 'tpl_nd30_notice', category: 'administrative', titleVi: 'Thông báo nội bộ chuẩn thể thức hành chính', version: '2.1.0', author: 'VinaOffice Editorial', effectiveDate: '2020-03-05', legalSourceRef: 'Tham khảo Nghị định 30/2020/NĐ-CP', inputsRequired: ['Tên cơ quan', 'Số hiệu', 'Trích yếu', 'Nội dung chính'], format: 'doc', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_hr_offer', category: 'hr_labor', titleVi: 'Thư mời nhận việc & Checklist hội nhập', version: '1.3.0', author: 'VinaOffice Editorial', inputsRequired: ['Họ tên ứng viên', 'Vị trí', 'Ngày nhận việc', 'Mức thu nhập dự kiến'], format: 'doc', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_sales_quote', category: 'sales_marketing', titleVi: 'Báo giá dịch vụ & Điều khoản thanh toán', version: '1.5.0', author: 'VinaOffice Editorial', inputsRequired: ['Tên khách hàng', 'Danh mục sản phẩm', 'Thuế suất GTGT', 'Hiệu lực báo giá'], format: 'sheet', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_tax_vat_ledger', category: 'accounting_tax', titleVi: 'Bảng kê hóa đơn GTGT đầu vào – đầu ra', version: '1.4.0', author: 'VinaOffice Finance Team', effectiveDate: '2024-01-01', legalSourceRef: 'Tham khảo Thông tư kế toán SME', inputsRequired: ['Kỳ kê khai', 'MST đơn vị', 'Danh sách hóa đơn'], format: 'sheet', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_nda_bilingual', category: 'contracts_legal', titleVi: 'Thỏa thuận bảo mật thông tin (NDA) song ngữ', version: '1.2.0', author: 'VinaOffice Editorial', inputsRequired: ['Bên A', 'Bên B', 'Thời hạn bảo mật', 'Cơ quan tài phán'], format: 'doc', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_project_charter', category: 'projects_operations', titleVi: 'Đề cương dự án & Kế hoạch triển khai', version: '1.6.0', author: 'VinaOffice Editorial', inputsRequired: ['Tên dự án', 'Mục tiêu', 'Ngân sách dự kiến', 'Mốc tiến độ'], format: 'slide', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_edu_5512', category: 'education_lesson_plan', titleVi: 'Kế hoạch bài dạy 4 hoạt động (mẫu tham khảo)', version: '1.5.0', author: 'VinaOffice Education', legalSourceRef: 'Tham khảo Công văn 5512/BGDĐT-GDTrH', inputsRequired: ['Môn học', 'Lớp', 'Tên bài học', 'Mục tiêu năng lực'], format: 'doc', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_uni_thesis', category: 'university_thesis', titleVi: 'Khung báo cáo tiểu luận & Bảo vệ đề tài', version: '1.1.0', author: 'VinaOffice Education', inputsRequired: ['Đề tài', 'Giảng viên hướng dẫn', 'Danh mục tài liệu tham khảo'], format: 'slide', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_re_deposit', category: 'real_estate', titleVi: 'Biên bản ghi nhận đặt cọc thuê mặt bằng', version: '1.0.0', author: 'VinaOffice Editorial', inputsRequired: ['Thông tin bên cho thuê', 'Địa chỉ mặt bằng', 'Số tiền cọc', 'Ngày bàn giao'], format: 'doc', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_health_intake', category: 'healthcare_clinic', titleVi: 'Phiếu tiếp nhận lịch hẹn & Lưu ý khám bệnh', version: '1.0.0', author: 'VinaOffice Editorial', inputsRequired: ['Họ tên', 'Thời gian hẹn', 'Chuyên khoa'], format: 'pdf', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_sme_pitch', category: 'startup_sme', titleVi: 'Bộ slide gọi vốn & Kế hoạch dòng tiền SME', version: '1.4.0', author: 'VinaOffice Editorial', inputsRequired: ['Tên sản phẩm', 'Vấn đề thị trường', 'Mô hình doanh thu', 'Kế hoạch 12 tháng'], format: 'slide', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
  { id: 'tpl_personal_weekly', category: 'personal_productivity', titleVi: 'Bảng kế hoạch tuần & Đánh giá OKR cá nhân', version: '1.2.0', author: 'VinaOffice Editorial', inputsRequired: ['Tuần làm việc', '3 ưu tiên chính', 'Chỉ số hoàn thành'], format: 'sheet', isReferenceOnly: true, disclaimerVi: DEFAULT_DISCLAIMER_VI },
];
