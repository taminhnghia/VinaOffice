import type { DocType, ExcelPayload, PptPayload, WordPayload } from '../types';
import { VN_OFFICE_TEMPLATES_52, type VnTemplateFillFields } from './vnOfficeTemplates50';
import { buildVnExcelTemplate } from '../components/ExcelAdvancedModals';

export interface WorkspaceTemplateItem {
  id: string;
  docType: DocType;
  category: 'enterprise' | 'student' | 'finance' | 'marketing' | 'legal';
  categoryLabel: string;
  title: string;
  subtitle: string;
  buildPayload: () => WordPayload | ExcelPayload | PptPayload;
}

function defaultFill(subject: string): VnTemplateFillFields {
  const now = new Date();
  return {
    company: 'CÔNG TY CỔ PHẦN VINAOFFICE',
    docNumber: `${now.getFullYear()}/01`,
    city: 'TP. Hồ Chí Minh',
    dateStr: `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`,
    signerTitle: 'Giám đốc Điều hành',
    signerName: 'Nguyễn Minh Tuấn',
    counterparty: 'Trần Minh Anh',
    subject,
    amount: '25.000.000 đ',
  };
}

function buildWordFromCatalog(templateId: string, subject: string): WordPayload {
  const tpl = VN_OFFICE_TEMPLATES_52.find((t) => t.id === templateId) || VN_OFFICE_TEMPLATES_52[0];
  return {
    html: tpl.buildBody(defaultFill(subject)),
    pageSize: 'A4',
    orientation: 'portrait',
    margins: 'vn_official',
    fontFamily: 'Times New Roman',
    lineSpacing: 1.35,
    headerText: '',
    footerText: 'VinaOffice AI',
    showPageNumbers: true,
    pageNumberPosition: 'footer_right',
    pageNumberFormat: 'page_of_total',
    pageNumberStartAt: 1,
    differentFirstPage: false,
    viewMode: 'print',
    zoom: 100,
  };
}

function buildExcelFromCatalog(templateId: string): ExcelPayload {
  const sheet = buildVnExcelTemplate(templateId);
  return {
    activeSheetId: sheet.id,
    sheets: [sheet],
  };
}

function buildPptDeck(
  theme: PptPayload['theme'],
  slides: PptPayload['slides']
): PptPayload {
  return {
    theme,
    transition: 'fade',
    activeSlideIndex: 0,
    slides,
  };
}

export const WORKSPACE_TEMPLATES: WorkspaceTemplateItem[] = [
  // ---- WORD ----
  {
    id: 'ws_word_khoaluan',
    docType: 'word',
    category: 'student',
    categoryLabel: 'Sinh viên · Luận văn',
    title: 'Khóa luận / Luận văn Tốt nghiệp ĐH',
    subtitle: 'Trang bìa, Lời cam đoan, Mục lục & khung 3 Chương chuẩn đại học',
    buildPayload: () => buildWordFromCatalog('stu_khoaluan_full', 'Ứng dụng AI tối ưu vận hành doanh nghiệp vừa và nhỏ tại Việt Nam'),
  },
  {
    id: 'ws_word_cv_ats',
    docType: 'word',
    category: 'student',
    categoryLabel: 'Sinh viên · Tuyển dụng',
    title: 'CV Xin việc & Thực tập sinh chuẩn ATS',
    subtitle: 'Bố cục gọn gàng, nổi bật GPA, Đồ án & Kỹ năng chuyên môn',
    buildPayload: () => buildWordFromCatalog('stu_cv_fresher', 'Chuyên viên Phân tích Dữ liệu / Quản trị Kinh doanh'),
  },
  {
    id: 'ws_word_congvan',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Hành chính NĐ 30',
    title: 'Công văn Hành chính chuẩn NĐ 30/2020',
    subtitle: 'Quốc hiệu, tiêu ngữ, số ký hiệu, nơi nhận & chữ ký chuẩn mực',
    buildPayload: () => buildWordFromCatalog('adm_congvan', 'Đề nghị phối hợp triển khai kế hoạch chuyển đổi số năm 2026'),
  },
  {
    id: 'ws_word_imc',
    docType: 'word',
    category: 'marketing',
    categoryLabel: 'Marketing · Startup',
    title: 'Kế hoạch Chiến dịch Marketing (IMC)',
    subtitle: 'Mục tiêu SMART, phân bổ ngân sách đa kênh & cam kết KPI',
    buildPayload: () => buildWordFromCatalog('mkt_imc_plan', 'Chiến dịch Ra mắt Sản phẩm Mùa Tựu trường 2026'),
  },
  {
    id: 'ws_word_thuenha',
    docType: 'word',
    category: 'legal',
    categoryLabel: 'Pháp lý · BĐS',
    title: 'Hợp đồng Thuê nhà / Căn hộ & Đặt cọc',
    subtitle: 'Điều khoản đặt cọc, điện nước, bàn giao nội thất rõ ràng',
    buildPayload: () => buildWordFromCatalog('leg_thue_nha', 'Căn hộ B12-08, Khu đô thị Vinhomes Central Park, TP.HCM'),
  },
  {
    id: 'ws_word_nda',
    docType: 'word',
    category: 'legal',
    categoryLabel: 'Pháp lý · Doanh nghiệp',
    title: 'Thỏa thuận Bảo mật Song ngữ (NDA)',
    subtitle: 'Bảo vệ bí mật kinh doanh, mã nguồn & dữ liệu khách hàng Việt–Anh',
    buildPayload: () => buildWordFromCatalog('leg_nda_bilingual', 'Hợp tác phát triển nền tảng phần mềm quản trị doanh nghiệp'),
  },

  // ---- EXCEL PRO ----
  {
    id: 'ws_excel_payroll',
    docType: 'excel',
    category: 'finance',
    categoryLabel: 'Kế toán · Nhân sự',
    title: 'Bảng lương BHXH & Thuế TNCN 7 bậc',
    subtitle: 'Công thức động trích nộp 10.5%, =THUETNCN() & =DOCSO()',
    buildPayload: () => buildExcelFromCatalog('vn_payroll'),
  },
  {
    id: 'ws_excel_cashflow',
    docType: 'excel',
    category: 'finance',
    categoryLabel: 'Tài chính · P&L',
    title: 'Quản lý Dòng tiền & P&L 4 Quý',
    subtitle: 'Doanh thu, giá vốn, chi phí vận hành, EBT & biên lợi nhuận %',
    buildPayload: () => buildExcelFromCatalog('vn_cashflow'),
  },
  {
    id: 'ws_excel_inventory',
    docType: 'excel',
    category: 'enterprise',
    categoryLabel: 'Kho vận · Vận hành',
    title: 'Quản lý Xuất – Nhập – Tồn Kho',
    subtitle: 'Tự động tính tồn cuối kỳ & cảnh báo =IF() hàng cần nhập gấp',
    buildPayload: () => buildExcelFromCatalog('vn_inventory'),
  },
  {
    id: 'ws_excel_gpa',
    docType: 'excel',
    category: 'student',
    categoryLabel: 'Sinh viên · Đại học',
    title: 'Bảng tính Điểm GPA Hệ 4 & Xếp loại',
    subtitle: 'Quy đổi điểm hệ 10 → hệ 4 theo tín chỉ và tự động xếp loại học lực',
    buildPayload: () => buildExcelFromCatalog('vn_student_gpa'),
  },
  {
    id: 'ws_excel_budget',
    docType: 'excel',
    category: 'student',
    categoryLabel: 'Sinh viên · Cá nhân',
    title: 'Quản lý Chi tiêu Cá nhân 50/30/20',
    subtitle: 'Theo dõi dự kiến vs thực chi hàng tháng & cảnh báo vượt hạn mức',
    buildPayload: () => buildExcelFromCatalog('vn_student_budget'),
  },
  {
    id: 'ws_excel_kpi',
    docType: 'excel',
    category: 'marketing',
    categoryLabel: 'Kinh doanh · Sales',
    title: 'Bảng Doanh số KPI & Hoa hồng Sales',
    subtitle: 'Tự động tính % hoàn thành chỉ tiêu & bậc thưởng hoa hồng 2%–5%',
    buildPayload: () => buildExcelFromCatalog('vn_kpi_sales'),
  },

  // ---- POWERPOINT ----
  {
    id: 'ws_ppt_pitch',
    docType: 'ppt',
    category: 'marketing',
    categoryLabel: 'Startup · Gọi vốn',
    title: 'Pitch Deck Startup Gọi vốn (4 Slide)',
    subtitle: 'Trang bìa, Bài toán thị trường, Chỉ số KPI & Lộ trình tăng trưởng',
    buildPayload: () =>
      buildPptDeck('navy', [
        {
          id: 'p1',
          title: 'Trang bìa Pitch Deck',
          layout: 'title',
          speakerNotes: 'Giới thiệu sứ mệnh sản phẩm và lý do thị trường cần giải pháp ngay lúc này.',
          elements: [
            { id: 'p1_h', type: 'heading', x: 8, y: 26, w: 84, h: 24, content: 'PITCH DECK GỌI VỐN SEED / SERIES A', fontSize: 38, bold: true, align: 'left' },
            { id: 'p1_s', type: 'text', x: 8, y: 54, w: 78, h: 18, content: 'Giải pháp công nghệ tự động hóa quy trình văn phòng cho 900.000+ doanh nghiệp & sinh viên Việt Nam.', fontSize: 18, align: 'left' },
          ],
        },
        {
          id: 'p2',
          title: 'Vấn đề & Giải pháp',
          layout: 'two-column',
          speakerNotes: 'So sánh nỗi đau hiện tại và lợi thế cạnh tranh vượt trội của sản phẩm.',
          elements: [
            { id: 'p2_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: 'Vấn đề thị trường & Giải pháp đột phá', fontSize: 30, bold: true, align: 'left' },
            { id: 'p2_l', type: 'bullets', x: 6, y: 26, w: 42, h: 60, content: 'Chi phí bản quyền bộ công cụ ngoại còn cao.\nThiếu mẫu hành chính NĐ 30, kế toán VN.\nKhó cộng tác nhanh giữa Desktop và Mobile.', fontSize: 16, align: 'left' },
            { id: 'p2_r', type: 'bullets', x: 52, y: 26, w: 42, h: 60, content: 'Hợp nhất Word · Excel Pro · PowerPoint trên Web.\nKho 80+ mẫu chuẩn Việt Nam điền tự động.\nChi phí tối ưu chỉ từ 19.000đ/tháng.', fontSize: 16, align: 'left' },
          ],
        },
        {
          id: 'p3',
          title: 'Chỉ số Tăng trưởng KPI',
          layout: 'kpi',
          speakerNotes: 'Trình bày traction thực tế chứng minh Product-Market Fit.',
          elements: [
            { id: 'p3_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: 'Kết quả tăng trưởng nổi bật (Traction)', fontSize: 30, bold: true, align: 'left' },
            { id: 'p3_k1', type: 'kpi', x: 6, y: 30, w: 27, h: 46, content: '45.000+', subContent: 'Người dùng hoạt động hàng tháng (MAU)', bg: '#1e3a8a', color: '#ffffff', borderRadius: 12 },
            { id: 'p3_k2', type: 'kpi', x: 36.5, y: 30, w: 27, h: 46, content: '+180%', subContent: 'Tăng trưởng doanh thu ARR theo năm', bg: '#065f46', color: '#ffffff', borderRadius: 12 },
            { id: 'p3_k3', type: 'kpi', x: 67, y: 30, w: 27, h: 46, content: '94%', subContent: 'Tỷ lệ gia hạn gói khách hàng doanh nghiệp', bg: '#9a3412', color: '#ffffff', borderRadius: 12 },
          ],
        },
        {
          id: 'p4',
          title: 'Lộ trình & Đề xuất đầu tư',
          layout: 'bullets',
          speakerNotes: 'Kêu gọi vốn và phân bổ nguồn lực trong 18 tháng tới.',
          elements: [
            { id: 'p4_h', type: 'heading', x: 6, y: 10, w: 88, h: 14, content: 'Lộ trình 18 tháng & Sử dụng vốn', fontSize: 30, bold: true, align: 'left' },
            { id: 'p4_b', type: 'bullets', x: 6, y: 28, w: 86, h: 56, content: '45% R&D sản phẩm và tối ưu trải nghiệm đa nền tảng.\n35% Mở rộng kênh B2B SME & khối trường đại học.\n20% Hạ tầng Cloud, bảo mật & hỗ trợ khách hàng 24/7.', fontSize: 18, align: 'left' },
          ],
        },
      ]),
  },
  {
    id: 'ws_ppt_thesis',
    docType: 'ppt',
    category: 'student',
    categoryLabel: 'Sinh viên · Bảo vệ',
    title: 'Slide Bảo vệ Khóa luận / Tiểu luận (4 Slide)',
    subtitle: 'Bố cục học thuật trang trọng: Mở đầu, Phương pháp, Kết quả, Kết luận',
    buildPayload: () =>
      buildPptDeck('minimal', [
        {
          id: 't1',
          title: 'Trang bìa Bảo vệ Khóa luận',
          layout: 'title',
          speakerNotes: 'Kính chào Hội đồng chấm khóa luận, giới thiệu họ tên và đề tài nghiên cứu.',
          elements: [
            { id: 't1_h', type: 'heading', x: 8, y: 24, w: 84, h: 28, content: 'BẢO VỆ KHÓA LUẬN TỐT NGHIỆP ĐẠI HỌC', fontSize: 36, bold: true, align: 'center' },
            { id: 't1_s', type: 'text', x: 10, y: 56, w: 80, h: 20, content: 'Đề tài: Chuyển đổi số quy trình quản trị tại Doanh nghiệp Việt Nam\nSinh viên thực hiện: Trần Minh Anh · GVHD: TS. Nguyễn Minh Tuấn', fontSize: 17, align: 'center' },
          ],
        },
        {
          id: 't2',
          title: 'Mục tiêu & Phương pháp',
          layout: 'bullets',
          speakerNotes: 'Trình bày 3 mục tiêu nghiên cứu và phương pháp thu thập mẫu khảo sát.',
          elements: [
            { id: 't2_h', type: 'heading', x: 6, y: 10, w: 88, h: 14, content: '1. Mục tiêu & Phương pháp Nghiên cứu', fontSize: 28, bold: true, align: 'left' },
            { id: 't2_b', type: 'bullets', x: 6, y: 28, w: 88, h: 58, content: 'Hệ thống hóa cơ sở lý thuyết về năng suất số trong tổ chức.\nKhảo sát định lượng N = 250 nhân sự văn phòng & sinh viên.\nPhân tích dữ liệu bằng mô hình hồi quy và đề xuất giải pháp thực tiễn.', fontSize: 18, align: 'left' },
          ],
        },
        {
          id: 't3',
          title: 'Kết quả chính',
          layout: 'kpi',
          speakerNotes: 'Nhấn mạnh 3 phát hiện số liệu quan trọng nhất từ nghiên cứu.',
          elements: [
            { id: 't3_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: '2. Kết quả Khảo sát Thực nghiệm', fontSize: 28, bold: true, align: 'left' },
            { id: 't3_k1', type: 'kpi', x: 6, y: 30, w: 27, h: 46, content: '86%', subContent: 'Mẫu khảo sát ưu tiên công cụ web đa nền tảng', bg: '#1d4ed8', color: '#ffffff', borderRadius: 12 },
            { id: 't3_k2', type: 'kpi', x: 36.5, y: 30, w: 27, h: 46, content: '3.2x', subContent: 'Tốc độ hoàn thiện văn bản khi có kho mẫu chuẩn', bg: '#047857', color: '#ffffff', borderRadius: 12 },
            { id: 't3_k3', type: 'kpi', x: 67, y: 30, w: 27, h: 46, content: 'p < 0.01', subContent: 'Mức ý nghĩa thống kê kiểm định giả thuyết', bg: '#4338ca', color: '#ffffff', borderRadius: 12 },
          ],
        },
        {
          id: 't4',
          title: 'Kết luận & Cảm ơn',
          layout: 'title',
          speakerNotes: 'Tổng kết đóng góp của đề tài và kính mời Hội đồng đặt câu hỏi.',
          elements: [
            { id: 't4_h', type: 'heading', x: 8, y: 32, w: 84, h: 20, content: 'TRÂN TRỌNG CẢM ƠN QUÝ HỘI ĐỒNG!', fontSize: 34, bold: true, align: 'center' },
            { id: 't4_s', type: 'text', x: 12, y: 56, w: 76, h: 16, content: 'Kính mong nhận được ý kiến đóng góp và câu hỏi phản biện từ Quý Thầy/Cô.', fontSize: 17, align: 'center' },
          ],
        },
      ]),
  },
  {
    id: 'ws_ppt_quarterly',
    docType: 'ppt',
    category: 'enterprise',
    categoryLabel: 'Doanh nghiệp · Báo cáo',
    title: 'Báo cáo Tổng kết Kinh doanh Quý (4 Slide)',
    subtitle: 'Executive Summary, Kết quả KPI, Phân tích & Kế hoạch Quý tới',
    buildPayload: () =>
      buildPptDeck('emerald', [
        {
          id: 'q1',
          title: 'Báo cáo Tổng kết Quý',
          layout: 'title',
          speakerNotes: 'Mở đầu cuộc họp giao ban tổng kết quý với Ban Giám đốc.',
          elements: [
            { id: 'q1_h', type: 'heading', x: 8, y: 28, w: 84, h: 24, content: 'BÁO CÁO TỔNG KẾT KINH DOANH QUÝ II', fontSize: 36, bold: true, align: 'left' },
            { id: 'q1_s', type: 'text', x: 8, y: 56, w: 76, h: 16, content: 'Đánh giá chỉ tiêu doanh thu, hiệu quả vận hành & kế hoạch hành động Quý III.', fontSize: 18, align: 'left' },
          ],
        },
        {
          id: 'q2',
          title: 'KPI Doanh thu & Lợi nhuận',
          layout: 'kpi',
          speakerNotes: 'Các chỉ số tài chính trọng yếu đạt và vượt kế hoạch đề ra.',
          elements: [
            { id: 'q2_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: 'Điểm nhấn Tài chính Quý II', fontSize: 30, bold: true, align: 'left' },
            { id: 'q2_k1', type: 'kpi', x: 6, y: 30, w: 27, h: 46, content: '18,6 Tỷ', subContent: 'Doanh thu thuần (112% kế hoạch)', bg: '#065f46', color: '#ffffff', borderRadius: 12 },
            { id: 'q2_k2', type: 'kpi', x: 36.5, y: 30, w: 27, h: 46, content: '24,5%', subContent: 'Biên lợi nhuận ròng sau tối ưu chi phí', bg: '#0f766e', color: '#ffffff', borderRadius: 12 },
            { id: 'q2_k3', type: 'kpi', x: 67, y: 30, w: 27, h: 46, content: '320+', subContent: 'Khách hàng doanh nghiệp ký mới', bg: '#1e40af', color: '#ffffff', borderRadius: 12 },
          ],
        },
        {
          id: 'q3',
          title: 'Trọng tâm Quý III',
          layout: 'bullets',
          speakerNotes: 'Ba mục tiêu ưu tiên cho quý tiếp theo.',
          elements: [
            { id: 'q3_h', type: 'heading', x: 6, y: 10, w: 88, h: 14, content: 'Kế hoạch Hành động Trọng tâm Quý III', fontSize: 28, bold: true, align: 'left' },
            { id: 'q3_b', type: 'bullets', x: 6, y: 28, w: 88, h: 56, content: 'Đẩy mạnh gói doanh nghiệp mở rộng và chăm sóc khách hàng cũ.\nChuẩn hóa quy trình SOP giao nhận & thanh toán tự động.\nTuyển dụng bổ sung nhân sự chủ chốt cho khối Kinh doanh & CSKH.', fontSize: 18, align: 'left' },
          ],
        },
      ]),
  },
];
