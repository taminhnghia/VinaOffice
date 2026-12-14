import type { DocType, ExcelPayload, PptPayload, WordPayload } from '../types';
import { VN_OFFICE_TEMPLATES_52, type VnTemplateFillFields } from './vnOfficeTemplates50';
import { buildVnExcelTemplate } from '../components/ExcelAdvancedModals';
import {
  TEMPLATE_VISUAL_ASSETS,
  WORD_PAGE_BREAK_HTML,
  buildBarChartSvgHtml,
  buildCompanySignatureBlockHtml,
  buildDonutChartSvgHtml,
  buildGanttRoadmapSvgHtml,
  buildKpiStripHtml,
  buildOrgChartSvgHtml,
  buildProcessFlowSvgHtml,
  buildVisualBannerHtml,
  loadCompanyProfile,
} from '../utils/automationEngine';
import tplCompanyProfileImg from '../assets/images/vina_template_profile_1797106058013.jpg';
import tplFinanceDeskImg from '../assets/images/vina_template_finance_1797106056958.jpg';

export interface WorkspaceTemplateItem {
  id: string;
  docType: DocType;
  category: 'enterprise' | 'student' | 'finance' | 'marketing' | 'legal';
  categoryLabel: string;
  title: string;
  subtitle: string;
  previewImage?: string;
  visualHighlights?: string;
  buildPayload: () => WordPayload | ExcelPayload | PptPayload;
}

function defaultFill(subject: string): VnTemplateFillFields {
  const now = new Date();
  const profile = loadCompanyProfile();
  return {
    company: profile.companyName || 'CÔNG TY CỔ PHẦN VINAOFFICE',
    docNumber: `${now.getFullYear()}/01`,
    city: profile.city || 'TP. Hồ Chí Minh',
    dateStr: `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`,
    signerTitle: profile.representativeTitle || 'Giám đốc Điều hành',
    signerName: profile.representative || 'Nguyễn Minh Tuấn',
    counterparty: 'Trần Minh Anh',
    subject,
    amount: '25.000.000 đ',
  };
}

function upcomingDate(daysAhead: number): string {
  const dt = new Date(Date.now() + daysAhead * 86_400_000);
  return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
}

function buildVisualWordPayload(html: string, headerText: string, fontFamily = 'Plus Jakarta Sans'): WordPayload {
  return {
    html,
    pageSize: 'A4',
    orientation: 'portrait',
    margins: 'normal',
    fontFamily,
    lineSpacing: 1.45,
    headerText,
    footerText: loadCompanyProfile().companyName || 'VinaOffice AI',
    showPageNumbers: true,
    pageNumberPosition: 'footer_right',
    pageNumberFormat: 'page_of_total',
    pageNumberStartAt: 1,
    differentFirstPage: false,
    viewMode: 'print',
    zoom: 100,
  };
}

function buildWordFromCatalog(templateId: string, subject: string, bannerUrl?: string, bannerCaption?: string, extraSvg?: string): WordPayload {
  const tpl = VN_OFFICE_TEMPLATES_52.find((t) => t.id === templateId) || VN_OFFICE_TEMPLATES_52[0];
  const baseHtml = tpl.buildBody(defaultFill(subject));
  const prefix = bannerUrl ? buildVisualBannerHtml(bannerUrl, bannerCaption || subject) : '';
  const suffix = extraSvg || '';
  return {
    html: `${prefix}${baseHtml}${suffix}`,
    pageSize: 'A4',
    orientation: 'portrait',
    margins: 'vn_official',
    fontFamily: 'Times New Roman',
    lineSpacing: 1.35,
    headerText: '',
    footerText: loadCompanyProfile().companyName || 'VinaOffice AI',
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
    chartConfig: {
      type: 'bar',
      labelCol: 'A',
      valueCol: templateId === 'vn_cashflow' ? 'B' : templateId === 'vn_payroll' ? 'G' : 'C',
      startRow: 2,
      endRow: 6,
      title: `Biểu đồ trực quan · ${sheet.name}`,
    },
  };
}

function buildPptDeck(theme: PptPayload['theme'], slides: PptPayload['slides']): PptPayload {
  return {
    theme,
    transition: 'fade',
    activeSlideIndex: 0,
    slides,
  };
}

export const WORKSPACE_TEMPLATES: WorkspaceTemplateItem[] = [
  // ---- FLAGSHIP VISUAL WORD TEMPLATES (Ảnh bìa + Biểu đồ SVG + Sơ đồ + Bảng KPI) ----
  {
    id: 'ws_word_exec_quarterly',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Báo cáo · Ảnh + Biểu đồ',
    title: 'Báo cáo Kết quả Kinh doanh & Tài chính Quý',
    subtitle: 'Ảnh bìa doanh nghiệp, dải KPI, biểu đồ cột doanh thu 4 quý & cơ cấu chi phí',
    previewImage: TEMPLATE_VISUAL_ASSETS.executiveReport,
    visualHighlights: 'Ảnh bìa · 2 Biểu đồ SVG · KPI',
    buildPayload: () => {
      const profile = loadCompanyProfile();
      const html = `
        ${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.executiveReport, `Báo cáo điều hành doanh nghiệp — ${profile.companyName}`)}
        <h1>BÁO CÁO TỔNG KẾT KINH DOANH &amp; TÀI CHÍNH QUÝ</h1>
        <p><strong>Đơn vị:</strong> ${profile.companyName} · <strong>Người trình bày:</strong> ${profile.representative} (${profile.representativeTitle})</p>
        ${buildKpiStripHtml([
          { label: 'Doanh thu thuần', value: '24,8 Tỷ', delta: '+28,4% so với cùng kỳ', color: '#1d4ed8' },
          { label: 'Lợi nhuận gộp', value: '9,4 Tỷ', delta: 'Biên gộp đạt 37,9%', color: '#047857' },
          { label: 'Khách hàng mới', value: '412 DN', delta: 'Tỷ lệ giữ chân 94,2%', color: '#b45309' },
        ])}
        <h2>1. Biểu đồ Tăng trưởng Doanh thu 4 Quý</h2>
        ${buildBarChartSvgHtml('Doanh thu hợp nhất theo Quý', 'Tỷ VNĐ', [
          { label: 'Quý I', value: 16.4, color: '#3b82f6' },
          { label: 'Quý II', value: 19.2, color: '#2563eb' },
          { label: 'Quý III', value: 21.6, color: '#1d4ed8' },
          { label: 'Quý IV', value: 24.8, color: '#0f766e' },
        ])}
        ${WORD_PAGE_BREAK_HTML}
        <h2>2. Cơ cấu Nguồn thu theo Mảng Kinh doanh</h2>
        ${buildDonutChartSvgHtml('Tỷ trọng doanh thu theo khối sản phẩm', '24,8 Tỷ', [
          { label: 'Giải pháp Doanh nghiệp (B2B SaaS)', value: 11.4, color: '#1d4ed8' },
          { label: 'Dịch vụ Triển khai & Tích hợp', value: 6.8, color: '#0f766e' },
          { label: 'Gói Chuyên gia & Đào tạo', value: 4.1, color: '#d97706' },
          { label: 'Hợp đồng Bảo trì & Mở rộng', value: 2.5, color: '#6366f1' },
        ])}
        <h2>3. Bảng Kế hoạch &amp; Mốc Nghiệm thu Quý tới</h2>
        <table>
          <thead><tr><th>STT</th><th>Hạng mục trọng tâm</th><th>Phụ trách</th><th>Hạn hoàn thành</th><th>Ngân sách dự kiến</th></tr></thead>
          <tbody>
            <tr><td>1</td><td>Mở rộng kênh đại lý B2B tại Hà Nội &amp; Đà Nẵng</td><td>Khối Kinh doanh</td><td>${upcomingDate(5)}</td><td>450.000.000 VNĐ</td></tr>
            <tr><td>2</td><td>Nâng cấp hạ tầng đám mây tự động hóa OCR &amp; Báo cáo</td><td>Phòng Công nghệ</td><td>${upcomingDate(12)}</td><td>320.000.000 VNĐ</td></tr>
            <tr><td>3</td><td>Nghiệm thu hợp đồng đối tác chiến lược quý tới</td><td>Ban Giám đốc</td><td>${upcomingDate(21)}</td><td>180.000.000 VNĐ</td></tr>
          </tbody>
        </table>
        ${buildCompanySignatureBlockHtml(profile)}
      `;
      return buildVisualWordPayload(html, 'Báo cáo Kết quả Kinh doanh Quý');
    },
  },
  {
    id: 'ws_word_tech_proposal',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Dự án · Sơ đồ + Gantt',
    title: 'Đề xuất Dự án Chuyển đổi số & Lộ trình Gantt',
    subtitle: 'Ảnh kiến trúc hệ thống, sơ đồ quy trình 4 bước, biểu đồ Gantt & báo giá chi tiết',
    previewImage: TEMPLATE_VISUAL_ASSETS.techRoadmap,
    visualHighlights: 'Ảnh kiến trúc · Sơ đồ quy trình · Gantt',
    buildPayload: () => {
      const profile = loadCompanyProfile();
      const html = `
        ${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.techRoadmap, 'Kiến trúc tổng thể giải pháp chuyển đổi số & tự động hóa dữ liệu')}
        <h1>HỒ SƠ ĐỀ XUẤT DỰ ÁN CHUYỂN ĐỔI SỐ DOANH NGHIỆP</h1>
        <p><strong>Đơn vị đề xuất:</strong> ${profile.companyName} (MST: ${profile.taxCode}) · <strong>Hạn phản hồi đề xuất:</strong> ${upcomingDate(6)}</p>
        <h2>1. Quy trình Triển khai Chuẩn 4 Giai đoạn</h2>
        ${buildProcessFlowSvgHtml('Sơ đồ quy trình triển khai hệ thống (12 tuần)', [
          { num: 'GIAI ĐOẠN 1', title: 'Khảo sát & BA', detail: 'Chốt yêu cầu & quy trình', color: '#1d4ed8' },
          { num: 'GIAI ĐOẠN 2', title: 'Thiết kế & Core', detail: 'Kiến trúc API & dữ liệu', color: '#0f766e' },
          { num: 'GIAI ĐOẠN 3', title: 'Tích hợp & UAT', detail: 'Kiểm thử & đào tạo đội ngũ', color: '#d97706' },
          { num: 'GIAI ĐOẠN 4', title: 'Go-Live & SLA', detail: 'Vận hành & hỗ trợ 24/7', color: '#4f46e5' },
        ])}
        <h2>2. Lộ trình Thực hiện Chi tiết (Biểu đồ Gantt)</h2>
        ${buildGanttRoadmapSvgHtml('Tiến độ dự kiến theo 6 mốc (Tháng 1 – Tháng 6)', [
          { name: 'Phân tích nghiệp vụ & UI/UX', owner: 'BA & Design Team', startCol: 0, spanCols: 2, color: '#2563eb' },
          { name: 'Phát triển lõi tự động hóa AI', owner: 'Backend & AI Team', startCol: 1, spanCols: 3, color: '#0f766e' },
          { name: 'Di trú dữ liệu & kiểm thử UAT', owner: 'QA & DevOps', startCol: 3, spanCols: 2, color: '#d97706' },
          { name: 'Đào tạo nhân sự & bàn giao chính thức', owner: 'PM & Customer Success', startCol: 4, spanCols: 2, color: '#4f46e5' },
        ])}
        ${WORD_PAGE_BREAK_HTML}
        <h2>3. Dự toán Ngân sách &amp; Lịch Thanh toán</h2>
        <table>
          <thead><tr><th>Đợt</th><th>Mốc bàn giao nghiệm thu</th><th>Tỷ lệ</th><th>Giá trị (VNĐ)</th><th>Hạn thanh toán</th></tr></thead>
          <tbody>
            <tr><td>Đợt 1</td><td>Ký kết hợp đồng &amp; chốt tài liệu thiết kế SRS</td><td>30%</td><td>165.000.000 VNĐ</td><td>${upcomingDate(4)}</td></tr>
            <tr><td>Đợt 2</td><td>Bàn giao bản chạy thử UAT đầy đủ phân hệ</td><td>40%</td><td>220.000.000 VNĐ</td><td>${upcomingDate(25)}</td></tr>
            <tr><td>Đợt 3</td><td>Nghiệm thu Go-Live &amp; chuyển giao mã nguồn</td><td>30%</td><td>165.000.000 VNĐ</td><td>${upcomingDate(45)}</td></tr>
          </tbody>
        </table>
        <h2>4. Cam kết Chất lượng Dịch vụ (SLA) &amp; Bảo hành</h2>
        <ul>
          <li>Cam kết thời gian hoạt động hệ thống (Uptime) tối thiểu <strong>99,9%</strong>, sao lưu tự động hàng ngày trên hạ tầng đám mây bảo mật.</li>
          <li>Bảo hành kỹ thuật miễn phí <strong>12 tháng</strong> kể từ ngày nghiệm thu và hỗ trợ đào tạo nhân sự vận hành trực tiếp.</li>
        </ul>
        ${buildCompanySignatureBlockHtml(profile)}
      `;
      return buildVisualWordPayload(html, 'Đề xuất Dự án Chuyển đổi số');
    },
  },
  {
    id: 'ws_word_meeting_okr',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Họp · Sơ đồ Phân công',
    title: 'Biên bản Họp Chiến lược & Phân công OKR',
    subtitle: 'Ảnh phòng họp điều hành, sơ đồ cơ cấu phụ trách & bảng đầu việc có hạn chót rõ ràng',
    previewImage: TEMPLATE_VISUAL_ASSETS.strategyMeeting,
    visualHighlights: 'Ảnh phòng họp · Sơ đồ tổ chức · Bảng việc',
    buildPayload: () => {
      const profile = loadCompanyProfile();
      const html = `
        ${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.strategyMeeting, `Cuộc họp giao ban điều hành & thống nhất mục tiêu OKR — ${profile.companyName}`)}
        <h1>BIÊN BẢN HỌP BAN GIÁM ĐỐC &amp; GIAO VIỆC OKR</h1>
        <p><strong>Chủ trì:</strong> ${profile.representative} (${profile.representativeTitle}) · <strong>Địa điểm:</strong> Phòng họp tầng 12 / Trực tuyến</p>
        <h2>1. Sơ đồ Phân công Trách nhiệm Khối Phòng ban</h2>
        ${buildOrgChartSvgHtml('Cơ cấu điều phối thực thi mục tiêu Quý', 'Ban Giám đốc Điều hành', profile.representative, [
          { role: 'Kinh doanh & Đối tác', lead: 'Mục tiêu +30% doanh số', color: '#1d4ed8' },
          { role: 'Sản phẩm & Kỹ thuật', lead: 'Ra mắt bộ tự động hóa v2', color: '#0f766e' },
          { role: 'Marketing & Thương hiệu', lead: '15.000 khách hàng tiềm năng', color: '#d97706' },
          { role: 'Tài chính & Pháp chế', lead: 'Tối ưu dòng tiền & hợp đồng', color: '#4f46e5' },
        ])}
        <h2>2. Các Quyết nghị Đã Thống nhất</h2>
        <ul>
          <li>Phê duyệt ngân sách triển khai chiến dịch chuyển đổi số và chuẩn hóa bộ mẫu doanh nghiệp trong quý này.</li>
          <li>Áp dụng quy trình đối soát hóa đơn điện tử hàng tuần và báo cáo dòng tiền tự động mỗi sáng thứ Hai.</li>
        </ul>
        ${WORD_PAGE_BREAK_HTML}
        <h2>3. Bảng Giao việc Chi tiết (Action Items)</h2>
        <table>
          <thead><tr><th>STT</th><th>Đầu việc cụ thể</th><th>Người phụ trách</th><th>Hạn chót</th><th>Mức ưu tiên</th></tr></thead>
          <tbody>
            <tr><td>1</td><td>Hoàn thiện bộ hợp đồng mẫu song ngữ &amp; quy chế bảo mật NDA</td><td>Phòng Pháp chế</td><td>${upcomingDate(3)}</td><td>Cao</td></tr>
            <tr><td>2</td><td>Tổng hợp bảng kê hóa đơn đầu vào &amp; báo cáo P&amp;L tháng</td><td>Phòng Kế toán</td><td>${upcomingDate(6)}</td><td>Cao</td></tr>
            <tr><td>3</td><td>Thiết kế bộ Slide giới thiệu sản phẩm cho hội thảo khách hàng</td><td>Team Marketing</td><td>${upcomingDate(10)}</td><td>Trung bình</td></tr>
          </tbody>
        </table>
        ${buildCompanySignatureBlockHtml(profile)}
      `;
      return buildVisualWordPayload(html, 'Biên bản Họp Chiến lược & OKR');
    },
  },
  {
    id: 'ws_word_imc',
    docType: 'word',
    category: 'marketing',
    categoryLabel: 'Marketing · Ảnh + Biểu đồ',
    title: 'Kế hoạch Chiến dịch Marketing (IMC) Trực quan',
    subtitle: 'Ảnh chiến lược thương hiệu, biểu đồ phân bổ ngân sách đa kênh, phễu chuyển đổi & KPI',
    previewImage: TEMPLATE_VISUAL_ASSETS.marketingGrowth,
    visualHighlights: 'Ảnh thương hiệu · Donut ngân sách · Phễu IMC',
    buildPayload: () => {
      const profile = loadCompanyProfile();
      const html = `
        ${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.marketingGrowth, 'Kế hoạch truyền thông tích hợp đa kênh (Integrated Marketing Communications)')}
        <h1>KẾ HOẠCH CHIẾN DỊCH MARKETING TÍCH HỢP (IMC)</h1>
        <p><strong>Thương hiệu:</strong> ${profile.companyName} · <strong>Ngày khởi chạy dự kiến:</strong> ${upcomingDate(8)}</p>
        ${buildKpiStripHtml([
          { label: 'Tổng ngân sách', value: '600 Triệu', delta: 'Phân bổ 4 kênh chủ lực', color: '#1d4ed8' },
          { label: 'Mục tiêu tiếp cận', value: '2,4 Triệu', delta: 'Lượt hiển thị chất lượng', color: '#047857' },
          { label: 'Leads mục tiêu', value: '8.500+', delta: 'CPL mục tiêu ≤ 70.000đ', color: '#b45309' },
        ])}
        <h2>1. Cơ cấu Phân bổ Ngân sách Đa kênh</h2>
        ${buildDonutChartSvgHtml('Phân bổ ngân sách chiến dịch (Triệu VNĐ)', '600 Tr', [
          { label: 'Performance Ads (Search & Social)', value: 240, color: '#1d4ed8' },
          { label: 'KOL / KOC & Content Video ngắn', value: 180, color: '#0f766e' },
          { label: 'PR Báo chí & Sự kiện Ra mắt', value: 110, color: '#d97706' },
          { label: 'CRM, Email & Dự phòng tối ưu', value: 70, color: '#6366f1' },
        ])}
        ${WORD_PAGE_BREAK_HTML}
        <h2>2. Phễu Hành trình Khách hàng (Conversion Funnel)</h2>
        ${buildProcessFlowSvgHtml('Quy trình chuyển đổi khách hàng đa điểm chạm', [
          { num: 'NHẬN BIẾT', title: '2,4M Reach', detail: 'Video ngắn & PR báo chí', color: '#2563eb' },
          { num: 'QUAN TÂM', title: '120K Visit', detail: 'Landing page & Case study', color: '#0f766e' },
          { num: 'CHUYỂN ĐỔI', title: '8.500 Leads', detail: 'Dùng thử & tư vấn 1-1', color: '#d97706' },
          { num: 'TRUNG THÀNH', title: '1.200+ KH', detail: 'CSKH & giới thiệu chéo', color: '#4f46e5' },
        ])}
        <h2>3. Bảng KPI Chi tiết theo Giai đoạn</h2>
        <table>
          <thead><tr><th>Giai đoạn</th><th>Hoạt động chính</th><th>KPI cam kết</th><th>Hạn nghiệm thu</th></tr></thead>
          <tbody>
            <tr><td>Teasing</td><td>Ra mắt bộ nhận diện &amp; 15 video giới thiệu</td><td>800.000 lượt xem tự nhiên</td><td>${upcomingDate(7)}</td></tr>
            <tr><td>Booming</td><td>Chạy quảng cáo chuyển đổi &amp; livestream sự kiện</td><td>5.000 đăng ký dùng thử</td><td>${upcomingDate(18)}</td></tr>
            <tr><td>Sustain</td><td>Retargeting, hội thảo doanh nghiệp &amp; chăm sóc CRM</td><td>Tỷ lệ chuyển đổi trả phí ≥ 14%</td><td>${upcomingDate(30)}</td></tr>
          </tbody>
        </table>
        ${buildCompanySignatureBlockHtml(profile)}
      `;
      return buildVisualWordPayload(html, 'Kế hoạch Marketing IMC');
    },
  },
  {
    id: 'ws_word_finance_analysis',
    docType: 'word',
    category: 'finance',
    categoryLabel: 'Tài chính · Biểu đồ P&L',
    title: 'Báo cáo Phân tích Tài chính & Dòng tiền 2026',
    subtitle: 'Ảnh bìa tài chính tối giản, biểu đồ dòng tiền 6 tháng, chỉ số thanh khoản & bảng P&L',
    previewImage: TEMPLATE_VISUAL_ASSETS.financeAnalytics,
    visualHighlights: 'Ảnh tài chính · Biểu đồ 6 tháng · Bảng P&L',
    buildPayload: () => {
      const profile = loadCompanyProfile();
      const html = `
        ${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.financeAnalytics, 'Báo cáo phân tích tài chính, dòng tiền & hiệu quả đầu tư doanh nghiệp')}
        <h1>BÁO CÁO PHÂN TÍCH TÀI CHÍNH &amp; DÒNG TIỀN</h1>
        <p><strong>Đơn vị báo cáo:</strong> ${profile.companyName} · <strong>Kỳ đối soát đến ngày:</strong> ${upcomingDate(14)}</p>
        ${buildKpiStripHtml([
          { label: 'Doanh thu thực hiện', value: '19,85 Tỷ', delta: 'Đạt 110,3% kế hoạch', color: '#1d4ed8' },
          { label: 'Lợi nhuận trước thuế', value: '6,25 Tỷ', delta: 'Vượt +38,9% chỉ tiêu', color: '#047857' },
          { label: 'Dòng tiền ròng T6', value: '+1,28 Tỷ', delta: 'Tăng 2,06× so với T1', color: '#0f766e' },
        ])}
        <h2>1. Biểu đồ Dòng tiền Ròng 6 Tháng</h2>
        ${buildBarChartSvgHtml('Dòng tiền ròng hoạt động kinh doanh 6 tháng gần nhất', 'Triệu VNĐ', [
          { label: 'Tháng 1', value: 620, color: '#0284c7' },
          { label: 'Tháng 2', value: 740, color: '#0284c7' },
          { label: 'Tháng 3', value: 890, color: '#1d4ed8' },
          { label: 'Tháng 4', value: 950, color: '#1d4ed8' },
          { label: 'Tháng 5', value: 1120, color: '#0f766e' },
          { label: 'Tháng 6', value: 1280, color: '#047857' },
        ])}
        ${WORD_PAGE_BREAK_HTML}
        <h2>2. Bảng Tổng hợp Kết quả Hoạt động (P&amp;L)</h2>
        <table>
          <thead><tr><th>Chỉ tiêu tài chính</th><th>Kế hoạch</th><th>Thực hiện</th><th>Hoàn thành (%)</th></tr></thead>
          <tbody>
            <tr><td>Doanh thu thuần bán hàng &amp; dịch vụ</td><td>18.000.000.000 VNĐ</td><td>19.850.000.000 VNĐ</td><td>110,3%</td></tr>
            <tr><td>Giá vốn hàng bán &amp; vận hành hạ tầng</td><td>8.100.000.000 VNĐ</td><td>8.420.000.000 VNĐ</td><td>103,9%</td></tr>
            <tr><td>Chi phí bán hàng &amp; quản lý doanh nghiệp</td><td>5.400.000.000 VNĐ</td><td>5.180.000.000 VNĐ</td><td>95,9%</td></tr>
            <tr><td><strong>Lợi nhuận trước thuế (EBT)</strong></td><td><strong>4.500.000.000 VNĐ</strong></td><td><strong>6.250.000.000 VNĐ</strong></td><td><strong>138,9%</strong></td></tr>
          </tbody>
        </table>
        <h2>3. Nhận định &amp; Khuyến nghị Quản trị Dòng tiền</h2>
        <ul>
          <li>Biên lợi nhuận trước thuế đạt <strong>31,5%</strong> nhờ kiểm soát tốt chi phí quản lý (-4,1% so với dự toán).</li>
          <li>Duy trì quỹ dự phòng thanh khoản tương đương tối thiểu <strong>3 tháng chi phí vận hành</strong> và tự động hóa đối chiếu công nợ khách hàng trước ngày 25 hàng tháng.</li>
        </ul>
        ${buildCompanySignatureBlockHtml(profile)}
      `;
      return buildVisualWordPayload(html, 'Báo cáo Phân tích Tài chính');
    },
  },
  {
    id: 'ws_word_khoaluan',
    docType: 'word',
    category: 'student',
    categoryLabel: 'Sinh viên · Luận văn + Biểu đồ',
    title: 'Khóa luận / Luận văn Tốt nghiệp ĐH (Kèm Biểu đồ)',
    subtitle: 'Trang bìa, Lời cam đoan, khung 3 Chương chuẩn ĐH kèm sơ đồ nghiên cứu & biểu đồ khảo sát',
    previewImage: TEMPLATE_VISUAL_ASSETS.techRoadmap,
    visualHighlights: 'Sơ đồ nghiên cứu · Biểu đồ khảo sát',
    buildPayload: () =>
      buildWordFromCatalog(
        'stu_khoaluan_full',
        'Ứng dụng AI tối ưu vận hành doanh nghiệp vừa và nhỏ tại Việt Nam',
        undefined,
        undefined,
        `${WORD_PAGE_BREAK_HTML}
        <h2>PHỤ LỤC: SƠ ĐỒ KHUNG NGHIÊN CỨU &amp; KẾT QUẢ KHẢO SÁT (N = 250)</h2>
        ${buildProcessFlowSvgHtml('Quy trình thực hiện đề tài nghiên cứu', [
          { num: 'BƯỚC 1', title: 'Tổng quan lý thuyết', detail: 'Hệ thống tài liệu tham khảo', color: '#1d4ed8' },
          { num: 'BƯỚC 2', title: 'Thu thập dữ liệu', detail: 'Khảo sát 250 doanh nghiệp', color: '#0f766e' },
          { num: 'BƯỚC 3', title: 'Phân tích mô hình', detail: 'Kiểm định Cronbach & hồi quy', color: '#d97706' },
          { num: 'BƯỚC 4', title: 'Đề xuất giải pháp', detail: 'Hàm ý quản trị thực tiễn', color: '#4f46e5' },
        ])}
        ${buildBarChartSvgHtml('Mức độ hài lòng theo nhóm tính năng tự động hóa (%)', '% đồng ý', [
          { label: 'Soạn mẫu NĐ30', value: 92, color: '#1d4ed8' },
          { label: 'OCR Hóa đơn', value: 88, color: '#0f766e' },
          { label: 'Đọc/Ghi âm AI', value: 85, color: '#2563eb' },
          { label: 'Đồng bộ Cloud', value: 94, color: '#047857' },
        ])}`
      ),
  },
  {
    id: 'ws_word_cv_ats',
    docType: 'word',
    category: 'student',
    categoryLabel: 'Sinh viên · Tuyển dụng',
    title: 'CV Xin việc & Thực tập sinh chuẩn ATS',
    subtitle: 'Bố cục gọn gàng, nổi bật GPA, Đồ án, biểu đồ năng lực & Kỹ năng chuyên môn',
    buildPayload: () =>
      buildWordFromCatalog(
        'stu_cv_fresher',
        'Chuyên viên Phân tích Dữ liệu / Quản trị Kinh doanh',
        undefined,
        undefined,
        `${WORD_PAGE_BREAK_HTML}
        <h2>PHỤ LỤC NĂNG LỰC CHUYÊN MÔN &amp; ĐÁNH GIÁ KỸ NĂNG</h2>
        ${buildBarChartSvgHtml('Biểu đồ mức độ thành thạo kỹ năng chuyên môn', 'Điểm / 100', [
          { label: 'Excel & SQL', value: 92, color: '#047857' },
          { label: 'Phân tích BI', value: 86, color: '#1d4ed8' },
          { label: 'Thuyết trình', value: 88, color: '#2563eb' },
          { label: 'Tiếng Anh', value: 84, color: '#4f46e5' },
        ])}`
      ),
  },
  {
    id: 'ws_word_congvan',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Hành chính NĐ 30',
    title: 'Công văn Hành chính chuẩn NĐ 30/2020',
    subtitle: 'Quốc hiệu, tiêu ngữ, số ký hiệu, nơi nhận & chữ ký chuẩn mực theo hồ sơ công ty',
    buildPayload: () => buildWordFromCatalog('adm_congvan', 'Đề nghị phối hợp triển khai kế hoạch chuyển đổi số năm 2026'),
  },
  {
    id: 'ws_word_thuenha',
    docType: 'word',
    category: 'legal',
    categoryLabel: 'Pháp lý · BĐS',
    title: 'Hợp đồng Thuê nhà / Căn hộ & Đặt cọc',
    subtitle: 'Điều khoản đặt cọc, điện nước, bàn giao nội thất rõ ràng & tự bắt hạn thanh toán',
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
    subtitle: 'Công thức động trích nộp 10.5%, =THUETNCN(), =DOCSO() & biểu đồ quỹ lương',
    previewImage: TEMPLATE_VISUAL_ASSETS.financeAnalytics,
    visualHighlights: 'Công thức thuế · Biểu đồ động',
    buildPayload: () => buildExcelFromCatalog('vn_payroll'),
  },
  {
    id: 'ws_excel_cashflow',
    docType: 'excel',
    category: 'finance',
    categoryLabel: 'Tài chính · P&L',
    title: 'Quản lý Dòng tiền & P&L 4 Quý',
    subtitle: 'Doanh thu, giá vốn, chi phí vận hành, EBT, biên lợi nhuận % & biểu đồ trực quan',
    previewImage: TEMPLATE_VISUAL_ASSETS.executiveReport,
    visualHighlights: 'P&L 4 Quý · Xuất sang Word/Slide',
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

  // ---- POWERPOINT (Upgraded with Editorial Photography + Visual KPI Cards) ----
  {
    id: 'ws_ppt_pitch',
    docType: 'ppt',
    category: 'marketing',
    categoryLabel: 'Startup · Ảnh + KPI',
    title: 'Pitch Deck Startup Gọi vốn (4 Slide Full Ảnh)',
    subtitle: 'Trang bìa ảnh kiến trúc, Bài toán thị trường, Chỉ số KPI & Lộ trình tăng trưởng',
    previewImage: TEMPLATE_VISUAL_ASSETS.techRoadmap,
    visualHighlights: '4 Slide · Ảnh minh họa · KPI',
    buildPayload: () =>
      buildPptDeck('navy', [
        {
          id: 'p1',
          title: 'Trang bìa Pitch Deck',
          layout: 'title',
          speakerNotes: 'Giới thiệu sứ mệnh sản phẩm và lý do thị trường cần giải pháp ngay lúc này.',
          elements: [
            { id: 'p1_img', type: 'image', x: 56, y: 12, w: 38, h: 76, content: 'Kiến trúc công nghệ đám mây', imageUrl: TEMPLATE_VISUAL_ASSETS.techRoadmap, borderRadius: 14 },
            { id: 'p1_h', type: 'heading', x: 6, y: 22, w: 46, h: 28, content: 'PITCH DECK GỌI VỐN SEED / SERIES A', fontSize: 34, bold: true, align: 'left' },
            { id: 'p1_s', type: 'text', x: 6, y: 54, w: 46, h: 24, content: 'Nền tảng tự động hóa văn phòng Word · Excel · Slides chuẩn Việt Nam cho 900.000+ doanh nghiệp.', fontSize: 16, align: 'left' },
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
            { id: 'p2_r', type: 'bullets', x: 52, y: 26, w: 42, h: 60, content: 'Hợp nhất VinaDoc · VinaSheet Pro · VinaSlide trên Web.\nKho 80+ mẫu chuẩn Việt Nam điền tự động.\nTrợ lý AI bóc băng họp, OCR hóa đơn & Đọc to Studio.', fontSize: 16, align: 'left' },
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
            { id: 'p4_img', type: 'image', x: 62, y: 24, w: 32, h: 60, content: 'Phòng họp chiến lược điều hành', imageUrl: TEMPLATE_VISUAL_ASSETS.strategyMeeting, borderRadius: 12 },
            { id: 'p4_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: 'Lộ trình 18 tháng & Sử dụng vốn', fontSize: 28, bold: true, align: 'left' },
            { id: 'p4_b', type: 'bullets', x: 6, y: 26, w: 52, h: 58, content: '45% R&D sản phẩm và tự động hóa AI đa nền tảng.\n35% Mở rộng kênh B2B SME & khối trường đại học.\n20% Hạ tầng Cloud, bảo mật & hỗ trợ 24/7.', fontSize: 17, align: 'left' },
          ],
        },
      ]),
  },
  {
    id: 'ws_ppt_quarterly',
    docType: 'ppt',
    category: 'enterprise',
    categoryLabel: 'Doanh nghiệp · Full Ảnh',
    title: 'Báo cáo Tổng kết Kinh doanh Quý (4 Slide)',
    subtitle: 'Ảnh bìa tòa nhà doanh nghiệp, Điểm nhấn Tài chính KPI & Kế hoạch Quý tới',
    previewImage: TEMPLATE_VISUAL_ASSETS.executiveReport,
    visualHighlights: 'Ảnh bìa doanh nghiệp · KPI',
    buildPayload: () =>
      buildPptDeck('emerald', [
        {
          id: 'q1',
          title: 'Báo cáo Tổng kết Quý',
          layout: 'title',
          speakerNotes: 'Mở đầu cuộc họp giao ban tổng kết quý với Ban Giám đốc.',
          elements: [
            { id: 'q1_img', type: 'image', x: 54, y: 12, w: 40, h: 76, content: 'Toàn cảnh trung tâm tài chính', imageUrl: TEMPLATE_VISUAL_ASSETS.executiveReport, borderRadius: 14 },
            { id: 'q1_h', type: 'heading', x: 6, y: 24, w: 45, h: 28, content: 'BÁO CÁO TỔNG KẾT KINH DOANH QUÝ', fontSize: 32, bold: true, align: 'left' },
            { id: 'q1_s', type: 'text', x: 6, y: 56, w: 45, h: 20, content: 'Đánh giá chỉ tiêu doanh thu, biên lợi nhuận & kế hoạch hành động Quý tới.', fontSize: 16, align: 'left' },
          ],
        },
        {
          id: 'q2',
          title: 'KPI Doanh thu & Lợi nhuận',
          layout: 'kpi',
          speakerNotes: 'Các chỉ số tài chính trọng yếu đạt và vượt kế hoạch đề ra.',
          elements: [
            { id: 'q2_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: 'Điểm nhấn Tài chính Nổi bật', fontSize: 30, bold: true, align: 'left' },
            { id: 'q2_k1', type: 'kpi', x: 6, y: 30, w: 27, h: 46, content: '24,8 Tỷ', subContent: 'Doanh thu thuần (112% kế hoạch)', bg: '#065f46', color: '#ffffff', borderRadius: 12 },
            { id: 'q2_k2', type: 'kpi', x: 36.5, y: 30, w: 27, h: 46, content: '24,5%', subContent: 'Biên lợi nhuận ròng sau tối ưu chi phí', bg: '#0f766e', color: '#ffffff', borderRadius: 12 },
            { id: 'q2_k3', type: 'kpi', x: 67, y: 30, w: 27, h: 46, content: '412+', subContent: 'Khách hàng doanh nghiệp ký mới', bg: '#1e40af', color: '#ffffff', borderRadius: 12 },
          ],
        },
        {
          id: 'q3',
          title: 'Trọng tâm Quý tới',
          layout: 'bullets',
          speakerNotes: 'Ba mục tiêu ưu tiên cho quý tiếp theo.',
          elements: [
            { id: 'q3_img', type: 'image', x: 62, y: 24, w: 32, h: 60, content: 'Minh họa tăng trưởng tài chính', imageUrl: TEMPLATE_VISUAL_ASSETS.financeAnalytics, borderRadius: 12 },
            { id: 'q3_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: 'Kế hoạch Hành động Trọng tâm', fontSize: 28, bold: true, align: 'left' },
            { id: 'q3_b', type: 'bullets', x: 6, y: 26, w: 52, h: 58, content: 'Đẩy mạnh gói doanh nghiệp mở rộng và chăm sóc khách hàng cũ.\nChuẩn hóa quy trình SOP giao nhận & đối soát tự động.\nMở rộng đội ngũ Kinh doanh & Chăm sóc Khách hàng.', fontSize: 17, align: 'left' },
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
    subtitle: 'Bố cục học thuật trang trọng kèm hình ảnh minh họa, số liệu KPI & kết luận',
    previewImage: TEMPLATE_VISUAL_ASSETS.strategyMeeting,
    visualHighlights: '4 Slide học thuật · KPI',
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
  // =========================================================================
  // BỘ 8 MẪU CAO CẤP MỚI BỔ SUNG (VINADOC · VINASHEET · VINASLIDE)
  // =========================================================================
  {
    id: 'ws_word_company_profile',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Doanh nghiệp · Năng lực',
    title: 'Hồ sơ Năng lực Doanh nghiệp Hiện đại (Company Profile)',
    subtitle: 'Bìa kiến trúc sang trọng, thẻ KPI thành tựu, sơ đồ tổ chức, năng lực cốt lõi & bảng dự án tiêu biểu',
    previewImage: tplCompanyProfileImg,
    visualHighlights: 'Ảnh bìa cao cấp · KPI · Sơ đồ Tổ chức · Bảng Dự án',
    buildPayload: () => {
      const profile = loadCompanyProfile();
      const company = profile.companyName || 'CÔNG TY CỔ PHẦN GIẢI PHÁP CÔNG NGHỆ VINA';
      const banner = buildVisualBannerHtml(
        tplCompanyProfileImg,
        `COMPANY PROFILE · HỒ SƠ NĂNG LỰC DOANH NGHIỆP — ${company}`
      );
      const kpis = buildKpiStripHtml([
        { label: 'Năm kinh nghiệm', value: '12+ Năm', delta: 'Top 10 ngành', color: '#1d4ed8' },
        { label: 'Khách hàng B2B', value: '680+', delta: '96% tái ký', color: '#047857' },
        { label: 'Đội ngũ chuyên gia', value: '185 Nhân sự', delta: 'Chứng chỉ quốc tế', color: '#4338ca' },
        { label: 'Dự án triển khai', value: '1.250+', delta: '63 tỉnh thành', color: '#b45309' },
      ]);
      const orgSvg = buildOrgChartSvgHtml(
        'Sơ đồ Cơ cấu Tổ chức & Điều hành',
        company,
        `Ban Tổng Giám đốc · ${profile.representative || 'Nguyễn Minh Tuấn'}`,
        [
          { role: 'Khối Công nghệ & R&D', lead: 'Giám đốc Công nghệ (85 nhân sự)', color: '#1d4ed8' },
          { role: 'Khối Kinh doanh B2B', lead: 'Giám đốc Kinh doanh (60 nhân sự)', color: '#047857' },
          { role: 'Khối Tài chính – Hành chính', lead: 'Giám đốc Tài chính (40 nhân sự)', color: '#4338ca' },
        ]
      );
      const html = `
        ${banner}
        ${kpis}
        <h2 style="font-size:15pt;color:#0f172a;margin:18px 0 8px 0;border-bottom:2px solid #1d4ed8;padding-bottom:4px;">1. THƯ NGỎ &amp; TẦM NHÌN CHIẾN LƯỢC</h2>
        <p style="text-align:justify;line-height:1.6;">Kính gửi Quý Đối tác và Quý Khách hàng, <strong>${company}</strong> tự hào đồng hành cùng hàng trăm doanh nghiệp Việt Nam tối ưu hóa năng suất vận hành, chuẩn hóa quy trình tài chính – hành chính và nâng cao năng lực cạnh tranh bền vững.</p>
        <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:10.5pt;">
          <tr style="background:#f8fafc;">
            <td style="border:1px solid #cbd5e1;padding:10px;width:33%;vertical-align:top;"><strong style="color:#1d4ed8;">Tầm nhìn 2030</strong><br/>Trở thành nền tảng giải pháp quản trị hàng đầu khu vực Đông Nam Á.</td>
            <td style="border:1px solid #cbd5e1;padding:10px;width:33%;vertical-align:top;"><strong style="color:#047857;">Sứ mệnh</strong><br/>Đơn giản hóa nghiệp vụ phức tạp bằng công nghệ tin cậy, chi phí hợp lý.</td>
            <td style="border:1px solid #cbd5e1;padding:10px;width:34%;vertical-align:top;"><strong style="color:#4338ca;">Giá trị cốt lõi</strong><br/>Tận tâm · Minh bạch · Hiệu quả đo lường được · Bảo mật tuyệt đối.</td>
          </tr>
        </table>
        <h2 style="font-size:15pt;color:#0f172a;margin:18px 0 8px 0;border-bottom:2px solid #1d4ed8;padding-bottom:4px;">2. CƠ CẤU TỔ CHỨC &amp; NĂNG LỰC NHÂN SỰ</h2>
        ${orgSvg}
        ${WORD_PAGE_BREAK_HTML}
        <h2 style="font-size:15pt;color:#0f172a;margin:14px 0 8px 0;border-bottom:2px solid #1d4ed8;padding-bottom:4px;">3. DANH MỤC DỊCH VỤ &amp; DỰ ÁN TIÊU BIỂU</h2>
        <table style="width:100%;border-collapse:collapse;font-size:10.5pt;margin:10px 0;">
          <thead>
            <tr style="background:#1e3a8a;color:#ffffff;">
              <th style="border:1px solid #1e3a8a;padding:8px;text-align:left;">Nhóm giải pháp</th>
              <th style="border:1px solid #1e3a8a;padding:8px;text-align:left;">Khách hàng tiêu biểu</th>
              <th style="border:1px solid #1e3a8a;padding:8px;text-align:left;">Kết quả bàn giao</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="border:1px solid #cbd5e1;padding:8px;"><strong>Số hóa Hành chính &amp; Ký số</strong></td><td style="border:1px solid #cbd5e1;padding:8px;">Tập đoàn Sản xuất &amp; Logistics Miền Nam</td><td style="border:1px solid #cbd5e1;padding:8px;">Giảm 72% thời gian trình ký hồ sơ nội bộ</td></tr>
            <tr style="background:#f8fafc;"><td style="border:1px solid #cbd5e1;padding:8px;"><strong>Tự động hóa Kế toán &amp; Đối soát</strong></td><td style="border:1px solid #cbd5e1;padding:8px;">Hệ thống Bán lẻ 45 Chi nhánh</td><td style="border:1px solid #cbd5e1;padding:8px;">Khóa sổ tài chính nhanh gấp 3 lần</td></tr>
            <tr><td style="border:1px solid #cbd5e1;padding:8px;"><strong>Tư vấn Chuẩn hóa SOP &amp; KPI</strong></td><td style="border:1px solid #cbd5e1;padding:8px;">Công ty Thương mại Dịch vụ Quốc tế</td><td style="border:1px solid #cbd5e1;padding:8px;">100% quy trình phòng ban số hóa tập trung</td></tr>
          </tbody>
        </table>
        ${buildCompanySignatureBlockHtml(profile)}
      `;
      return buildVisualWordPayload(html, `Hồ sơ Năng lực — ${company}`);
    },
  },
  {
    id: 'ws_word_sla_contract',
    docType: 'word',
    category: 'legal',
    categoryLabel: 'Pháp chế · Song ngữ',
    title: 'Hợp đồng Dịch vụ & Phụ lục SLA Song ngữ (Việt–Anh)',
    subtitle: 'Bố cục 2 cột Việt–Anh chuẩn pháp lý, bảng tiến độ thanh toán, cam kết SLA 99,9% & điều khoản bảo mật NDA',
    previewImage: tplFinanceDeskImg,
    visualHighlights: 'Song ngữ 2 cột · Bảng SLA · Bảo mật NDA · Chuẩn ký số',
    buildPayload: () => {
      const f = defaultFill('HỢP ĐỒNG CUNG CẤP DỊCH VỤ & CAM KẾT SLA');
      const html = `
        <div style="text-align:center;margin-bottom:14px;">
          <div style="font-size:11pt;font-weight:700;text-transform:uppercase;color:#1e293b;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM · SOCIALIST REPUBLIC OF VIETNAM</div>
          <div style="font-size:10pt;color:#475569;margin-top:2px;">Độc lập - Tự do - Hạnh phúc · Independence - Freedom - Happiness</div>
          <h1 style="font-size:16pt;font-weight:800;color:#0f172a;margin:14px 0 4px 0;">HỢP ĐỒNG CUNG CẤP DỊCH VỤ / SERVICE AGREEMENT</h1>
          <div style="font-size:10.5pt;color:#475569;">Số / No.: <strong>${f.docNumber}/HĐDV-SLA</strong> — ${f.city}, ${f.dateStr}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:10.2pt;margin:12px 0;">
          <thead>
            <tr style="background:#0f172a;color:#ffffff;">
              <th style="border:1px solid #0f172a;padding:8px;width:50%;text-align:left;">TIẾNG VIỆT (VIETNAMESE)</th>
              <th style="border:1px solid #0f172a;padding:8px;width:50%;text-align:left;">ENGLISH VERSION</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>BÊN A (BÊN SỬ DỤNG DỊCH VỤ):</strong><br/>Tên: ${f.company}<br/>MST: 0312345678<br/>Đại diện: ${f.signerName} (${f.signerTitle})</td>
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>PARTY A (THE CLIENT):</strong><br/>Entity: ${f.company}<br/>Tax ID: 0312345678<br/>Rep.: ${f.signerName} (${f.signerTitle})</td>
            </tr>
            <tr style="background:#f8fafc;">
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>BÊN B (BÊN CUNG CẤP DỊCH VỤ):</strong><br/>Tên: CÔNG TY TNHH GIẢI PHÁP ĐỐI TÁC B<br/>MST: 0109876543<br/>Đại diện: ${f.counterparty} (Giám đốc)</td>
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>PARTY B (THE PROVIDER):</strong><br/>Entity: PARTNER B SOLUTIONS CO., LTD<br/>Tax ID: 0109876543<br/>Rep.: ${f.counterparty} (Director)</td>
            </tr>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>Điều 1. Phạm vi &amp; Giá trị Hợp đồng:</strong><br/>Tổng giá trị (đã gồm VAT 8%): <strong>108.000.000 VNĐ</strong> (Bằng chữ: <em>Một trăm lẻ tám triệu đồng chẵn</em>). Thanh toán 50% khi ký và 50% khi nghiệm thu.</td>
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>Article 1. Scope &amp; Contract Value:</strong><br/>Total contract fee (incl. 8% VAT): <strong>108,000,000 VND</strong> (In words: <em>One hundred and eight million Vietnam Dong</em>). Paid 50% upfront and 50% upon sign-off.</td>
            </tr>
            <tr style="background:#f8fafc;">
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>Điều 2. Cam kết Chất lượng (SLA) &amp; Phạt vi phạm:</strong><br/>Độ ổn định hệ thống tối thiểu 99,9%/tháng; thời gian phản hồi sự cố khẩn cấp ≤ 2 giờ. Vi phạm tiến độ chịu phạt 0,5%/tuần (tối đa 8% giá trị hợp đồng).</td>
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>Article 2. Service Level Agreement (SLA) &amp; Remedies:</strong><br/>Minimum 99.9% monthly uptime; critical incident response ≤ 2 hours. Delay penalty is 0.5% per week (capped at 8% of contract value).</td>
            </tr>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>Điều 3. Bảo mật (NDA) &amp; Giải quyết tranh chấp:</strong><br/>Hai bên cam kết bảo mật tuyệt đối dữ liệu trong 03 năm kể từ ngày chấm dứt hợp đồng. Mọi tranh chấp giải quyết tại Tòa án có thẩm quyền tại Việt Nam.</td>
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>Article 3. Confidentiality (NDA) &amp; Dispute Resolution:</strong><br/>Both Parties shall keep all confidential information strictly private for 03 years post-termination. Disputes shall be settled at the competent court in Vietnam.</td>
            </tr>
          </tbody>
        </table>
        <table style="width:100%;margin-top:20px;text-align:center;font-size:10.5pt;">
          <tr>
            <td style="width:50%;"><strong>ĐẠI DIỆN BÊN A / FOR PARTY A</strong><br/><em>(Ký, ghi rõ họ tên &amp; đóng dấu)</em><br/><br/><br/><br/><strong>${f.signerName}</strong></td>
            <td style="width:50%;"><strong>ĐẠI DIỆN BÊN B / FOR PARTY B</strong><br/><em>(Ký, ghi rõ họ tên &amp; đóng dấu)</em><br/><br/><br/><br/><strong>${f.counterparty}</strong></td>
          </tr>
        </table>
      `;
      return buildVisualWordPayload(html, `Hợp đồng Dịch vụ Song ngữ — ${f.docNumber}`, 'Times New Roman');
    },
  },
  {
    id: 'ws_word_okr_plan',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Quản trị · OKR',
    title: 'Kế hoạch Kinh doanh & Quản trị OKR Năm 2026',
    subtitle: 'Trọn bộ mục tiêu OKR 4 quý, biểu đồ tiến độ Gantt, phân bổ ngân sách phòng ban & chỉ số đo lường',
    previewImage: TEMPLATE_VISUAL_ASSETS.strategyMeeting,
    visualHighlights: 'KPI Mục tiêu · Lộ trình Gantt · Bảng OKR 4 Quý',
    buildPayload: () => {
      const profile = loadCompanyProfile();
      const banner = buildVisualBannerHtml(
        TEMPLATE_VISUAL_ASSETS.strategyMeeting,
        'KẾ HOẠCH KINH DOANH & QUẢN TRỊ OKR NĂM 2026 — ANNUAL BUSINESS PLAN'
      );
      const kpis = buildKpiStripHtml([
        { label: 'Mục tiêu Doanh thu', value: '68,0 Tỷ', delta: '+38% YoY', color: '#1d4ed8' },
        { label: 'Biên EBITDA mục tiêu', value: '24,0%', delta: '+3.2% điểm', color: '#047857' },
        { label: 'Khách hàng mới', value: '520 SME', delta: '43/tháng', color: '#7c3aed' },
        { label: 'Chỉ số NPS hài lòng', value: '≥ 72', delta: 'Chuẩn xuất sắc', color: '#d97706' },
      ]);
      const gantt = buildGanttRoadmapSvgHtml(
        'Lộ trình Thực thi Trọng tâm 4 Quý (2026)',
        [
          { name: 'Chuẩn hóa sản phẩm & Kho mẫu', owner: 'Sản phẩm', startCol: 0, spanCols: 2, color: '#1d4ed8' },
          { name: 'Mở rộng Kênh B2B & Đại lý', owner: 'Kinh doanh', startCol: 1, spanCols: 2, color: '#047857' },
          { name: 'Tự động hóa CSKH & Gia hạn', owner: 'CSKH', startCol: 2, spanCols: 2, color: '#7c3aed' },
          { name: 'Tối ưu lợi nhuận & Tổng kết', owner: 'Tài chính', startCol: 3, spanCols: 1, color: '#d97706' },
        ],
        ['Q1', 'Q2', 'Q3', 'Q4']
      );
      const html = `
        ${banner}
        ${kpis}
        <h2 style="font-size:14.5pt;color:#0f172a;margin:16px 0 8px 0;">1. MA TRẬN MỤC TIÊU &amp; KẾT QUẢ THEN CHỐT (OKR)</h2>
        <table style="width:100%;border-collapse:collapse;font-size:10.5pt;margin:10px 0;">
          <thead>
            <tr style="background:#0f172a;color:#fff;">
              <th style="border:1px solid #0f172a;padding:8px;text-align:left;">Mục tiêu (Objective)</th>
              <th style="border:1px solid #0f172a;padding:8px;text-align:left;">Kết quả then chốt (Key Results)</th>
              <th style="border:1px solid #0f172a;padding:8px;text-align:left;">Phụ trách</th>
              <th style="border:1px solid #0f172a;padding:8px;text-align:center;">Hạn mốc</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="border:1px solid #cbd5e1;padding:8px;"><strong>O1. Tăng tốc doanh thu B2B</strong></td><td style="border:1px solid #cbd5e1;padding:8px;">KR1: Ký mới 520 hợp đồng năm · KR2: Tỷ lệ gia hạn đạt ≥ 92%</td><td style="border:1px solid #cbd5e1;padding:8px;">Khối Kinh doanh</td><td style="border:1px solid #cbd5e1;padding:8px;text-align:center;">${upcomingDate(90)}</td></tr>
            <tr style="background:#f8fafc;"><td style="border:1px solid #cbd5e1;padding:8px;"><strong>O2. Vận hành tinh gọn</strong></td><td style="border:1px solid #cbd5e1;padding:8px;">KR1: 100% quy trình hành chính ký số · KR2: Giảm 30% chi phí in ấn</td><td style="border:1px solid #cbd5e1;padding:8px;">Hành chính – KT</td><td style="border:1px solid #cbd5e1;padding:8px;text-align:center;">${upcomingDate(150)}</td></tr>
            <tr><td style="border:1px solid #cbd5e1;padding:8px;"><strong>O3. Dẫn đầu trải nghiệm KH</strong></td><td style="border:1px solid #cbd5e1;padding:8px;">KR1: Phản hồi hỗ trợ &lt; 15 phút · KR2: Điểm hài lòng NPS ≥ 72</td><td style="border:1px solid #cbd5e1;padding:8px;">Khối CSKH</td><td style="border:1px solid #cbd5e1;padding:8px;text-align:center;">${upcomingDate(240)}</td></tr>
          </tbody>
        </table>
        ${gantt}
        ${buildCompanySignatureBlockHtml(profile)}
      `;
      return buildVisualWordPayload(html, 'Kế hoạch Kinh doanh & OKR 2026');
    },
  },
  {
    id: 'ws_word_sop_handbook',
    docType: 'word',
    category: 'enterprise',
    categoryLabel: 'Hành chính · SOP',
    title: 'Sổ tay Quy trình Vận hành Chuẩn (SOP) & Ma trận RACI',
    subtitle: 'Lưu đồ xử lý công việc 5 bước bằng SVG, bảng phân quyền trách nhiệm RACI & danh mục kiểm tra (Checklist)',
    previewImage: TEMPLATE_VISUAL_ASSETS.techRoadmap,
    visualHighlights: 'Lưu đồ SVG · Bảng RACI · Sẵn sàng xuất Mini Wiki',
    buildPayload: () => {
      const profile = loadCompanyProfile();
      const flowSvg = buildProcessFlowSvgHtml('Lưu đồ Quy trình Phê duyệt & Ban hành Hồ sơ Chuẩn', [
        { num: '01', title: 'Khởi tạo', detail: 'Chọn biểu mẫu chuẩn', color: '#1d4ed8' },
        { num: '02', title: 'Kiểm tra', detail: 'Soát pháp lý & số liệu', color: '#0369a1' },
        { num: '03', title: 'Trình ký', detail: 'Duyệt lãnh đạo / PIN', color: '#047857' },
        { num: '04', title: 'Đóng dấu', detail: 'Mộc đỏ & giáp lai', color: '#b45309' },
        { num: '05', title: 'Ban hành', detail: 'Lưu trữ & phát hành', color: '#4338ca' },
      ]);
      const html = `
        <div style="border-bottom:3px solid #1d4ed8;padding-bottom:10px;margin-bottom:14px;">
          <div style="font-size:10pt;font-weight:700;color:#1d4ed8;letter-spacing:0.08em;">STANDARD OPERATING PROCEDURE · MÃ TÀI LIỆU: SOP-OPS-01</div>
          <h1 style="font-size:18pt;font-weight:800;color:#0f172a;margin:6px 0 4px 0;">SỔ TAY QUY TRÌNH VẬN HÀNH CHUẨN PHÒNG BAN</h1>
          <div style="font-size:10pt;color:#475569;">Phiên bản: 2.0 · Hiệu lực từ: ${upcomingDate(0)} · Phạm vi áp dụng: Toàn Công ty</div>
        </div>
        <h2 style="font-size:13.5pt;color:#0f172a;margin:14px 0 6px 0;">1. MỤC ĐÍCH &amp; NGUYÊN TẮC ÁP DỤNG</h2>
        <p style="line-height:1.6;">Quy trình này nhằm chuẩn hóa toàn bộ luồng tiếp nhận, rà soát, trình ký và lưu trữ hồ sơ giữa các phòng ban, đảm bảo mọi văn bản ban hành đúng quy định pháp luật và tiến độ cam kết SLA.</p>
        ${flowSvg}
        <h2 style="font-size:13.5pt;color:#0f172a;margin:16px 0 6px 0;">2. MA TRẬN PHÂN QUYỀN TRÁCH NHIỆM (RACI)</h2>
        <table style="width:100%;border-collapse:collapse;font-size:10pt;margin:8px 0;">
          <thead>
            <tr style="background:#1e293b;color:#fff;">
              <th style="border:1px solid #1e293b;padding:7px;text-align:left;">Bước thực hiện</th>
              <th style="border:1px solid #1e293b;padding:7px;text-align:center;">Chuyên viên</th>
              <th style="border:1px solid #1e293b;padding:7px;text-align:center;">Trưởng phòng</th>
              <th style="border:1px solid #1e293b;padding:7px;text-align:center;">Pháp chế / KT</th>
              <th style="border:1px solid #1e293b;padding:7px;text-align:center;">Ban Giám đốc</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="border:1px solid #cbd5e1;padding:7px;">Soạn thảo &amp; đính kèm chứng từ</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;"><strong>R</strong></td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">A</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">C</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">I</td></tr>
            <tr style="background:#f8fafc;"><td style="border:1px solid #cbd5e1;padding:7px;">Kiểm tra chéo số liệu &amp; pháp lý</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">C</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">I</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;"><strong>R / A</strong></td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">I</td></tr>
            <tr><td style="border:1px solid #cbd5e1;padding:7px;">Phê duyệt &amp; Ký số / Đóng dấu</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">I</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">C</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">I</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:center;"><strong>A / R</strong></td></tr>
          </tbody>
        </table>
        <p style="font-size:9.5pt;color:#64748b;"><em>Ghi chú: R = Thực hiện (Responsible) · A = Phê duyệt cuối (Accountable) · C = Tham vấn (Consulted) · I = Nhận thông báo (Informed).</em></p>
        ${buildCompanySignatureBlockHtml(profile)}
      `;
      return buildVisualWordPayload(html, 'Sổ tay Quy trình SOP-OPS-01');
    },
  },
  {
    id: 'ws_excel_project_roi',
    docType: 'excel',
    category: 'finance',
    categoryLabel: 'Tài chính · Đầu tư',
    title: 'Bảng tính Dòng tiền, Điểm hòa vốn & ROI Dự án',
    subtitle: 'Tự động tính tổng vốn đầu tư, dòng tiền ròng từng năm, thời gian hoàn vốn và tỷ suất hoàn vốn ROI%',
    previewImage: tplFinanceDeskImg,
    visualHighlights: 'Công thức sống =SUM() · Dòng tiền tích lũy · Tự tính ROI%',
    buildPayload: (): ExcelPayload => ({
      activeSheetId: 'roi_sheet_1',
      sheets: [
        {
          id: 'roi_sheet_1',
          name: 'Dòng tiền & ROI Dự án',
          freezeRow1: true,
          showDataBars: true,
          colWidths: { A: 230, B: 130, C: 130, D: 130, E: 130, F: 145 },
          cells: {
            A1: 'Hạng mục Tài chính (VNĐ)',
            B1: 'Năm 0 (Đầu tư)',
            C1: 'Năm 1',
            D1: 'Năm 2',
            E1: 'Năm 3',
            F1: 'Tổng cộng 3 năm',
            A2: 'Vốn đầu tư ban đầu (CAPEX)',
            B2: '-450000000',
            C2: '0',
            D2: '0',
            E2: '0',
            F2: '=SUM(B2:E2)',
            A3: 'Doanh thu dự kiến',
            B3: '0',
            C3: '420000000',
            D3: '680000000',
            E3: '920000000',
            F3: '=SUM(B3:E3)',
            A4: 'Chi phí vận hành (OPEX)',
            B4: '0',
            C4: '-210000000',
            D4: '-290000000',
            E4: '-360000000',
            F4: '=SUM(B4:E4)',
            A5: 'Chi phí Marketing & Bán hàng',
            B5: '-35000000',
            C5: '-65000000',
            D5: '-85000000',
            E5: '-95000000',
            F5: '=SUM(B5:E5)',
            A6: 'Dòng tiền ròng hàng năm',
            B6: '=SUM(B2:B5)',
            C6: '=SUM(C2:C5)',
            D6: '=SUM(D2:D5)',
            E6: '=SUM(E2:E5)',
            F6: '=SUM(B6:E6)',
            A7: 'Dòng tiền tích lũy (Hòa vốn)',
            B7: '=B6',
            C7: '=B7+C6',
            D7: '=C7+D6',
            E7: '=D7+E6',
            F7: '=E7',
            A9: 'Tỷ suất sinh lời ròng (ROI %)',
            B9: '=F6/ABS(B6)',
            C9: 'Đánh giá:',
            D9: '=IF(B9>0.5,"Khả thi cao","Cần tối ưu")',
          },
          styles: {
            A1: { bold: true, bg: '#0f172a', color: '#ffffff' },
            B1: { bold: true, bg: '#0f172a', color: '#ffffff', align: 'right' },
            C1: { bold: true, bg: '#0f172a', color: '#ffffff', align: 'right' },
            D1: { bold: true, bg: '#0f172a', color: '#ffffff', align: 'right' },
            E1: { bold: true, bg: '#0f172a', color: '#ffffff', align: 'right' },
            F1: { bold: true, bg: '#0f764a', color: '#ffffff', align: 'right' },
            B2: { format: 'vnd' }, C2: { format: 'vnd' }, D2: { format: 'vnd' }, E2: { format: 'vnd' }, F2: { format: 'vnd', bold: true },
            B3: { format: 'vnd' }, C3: { format: 'vnd' }, D3: { format: 'vnd' }, E3: { format: 'vnd' }, F3: { format: 'vnd', bold: true },
            B4: { format: 'vnd' }, C4: { format: 'vnd' }, D4: { format: 'vnd' }, E4: { format: 'vnd' }, F4: { format: 'vnd', bold: true },
            B5: { format: 'vnd' }, C5: { format: 'vnd' }, D5: { format: 'vnd' }, E5: { format: 'vnd' }, F5: { format: 'vnd', bold: true },
            A6: { bold: true, bg: '#ecfdf5' },
            B6: { bold: true, bg: '#ecfdf5', format: 'vnd' },
            C6: { bold: true, bg: '#ecfdf5', format: 'vnd' },
            D6: { bold: true, bg: '#ecfdf5', format: 'vnd' },
            E6: { bold: true, bg: '#ecfdf5', format: 'vnd' },
            F6: { bold: true, bg: '#d1fae5', format: 'vnd', color: '#065f46' },
            A7: { bold: true, bg: '#eff6ff' },
            B7: { bold: true, bg: '#eff6ff', format: 'vnd' },
            C7: { bold: true, bg: '#eff6ff', format: 'vnd' },
            D7: { bold: true, bg: '#eff6ff', format: 'vnd' },
            E7: { bold: true, bg: '#eff6ff', format: 'vnd' },
            F7: { bold: true, bg: '#dbeafe', format: 'vnd', color: '#1e40af' },
            A9: { bold: true },
            B9: { bold: true, format: 'percent', color: '#047857', bg: '#ecfdf5' },
            D9: { bold: true, color: '#047857' },
          },
        },
      ],
      chartConfig: { type: 'bar', labelCol: 'A', valueCol: 'F', startRow: 2, endRow: 6, title: 'Tổng hợp Dòng tiền Dự án 3 Năm' },
    }),
  },
  {
    id: 'ws_excel_hr_attendance',
    docType: 'excel',
    category: 'enterprise',
    categoryLabel: 'Nhân sự · Chấm công',
    title: 'Bảng Chấm công, Tăng ca (OT) & Tính lương Tự động',
    subtitle: 'Tự động tính lương ngày công, hệ số tăng ca 150%/200%, trích BHXH 10,5%, thuế =THUETNCN() & thực lĩnh',
    previewImage: TEMPLATE_VISUAL_ASSETS.financeAnalytics,
    visualHighlights: 'Công thức tăng ca OT · BHXH · =THUETNCN() tự động',
    buildPayload: (): ExcelPayload => ({
      activeSheetId: 'hr_ot_1',
      sheets: [
        {
          id: 'hr_ot_1',
          name: 'Chấm công & Lương OT',
          freezeRow1: true,
          showDataBars: true,
          colWidths: { A: 175, B: 120, C: 85, D: 85, E: 125, F: 120, G: 115, H: 135 },
          cells: {
            A1: 'Họ và tên Nhân sự',
            B1: 'Lương cơ bản',
            C1: 'Công thực',
            D1: 'Giờ OT (150%)',
            E1: 'Tổng thu nhập',
            F1: 'BHXH (10,5%)',
            G1: 'Thuế TNCN',
            H1: 'Thực lĩnh (VNĐ)',
            A2: 'Nguyễn Minh Tuấn',
            B2: '24000000',
            C2: '22',
            D2: '8',
            E2: '=ROUND((B2/22)*C2+(B2/176)*1.5*D2,0)',
            F2: '=ROUND(B2*0.105,0)',
            G2: '=THUETNCN(E2-F2)',
            H2: '=E2-F2-G2',
            A3: 'Trần Thảo Vy',
            B3: '18500000',
            C3: '21.5',
            D3: '6',
            E3: '=ROUND((B3/22)*C3+(B3/176)*1.5*D3,0)',
            F3: '=ROUND(B3*0.105,0)',
            G3: '=THUETNCN(E3-F3)',
            H3: '=E3-F3-G3',
            A4: 'Lê Hoàng Nam',
            B4: '16000000',
            C4: '22',
            D4: '12',
            E4: '=ROUND((B4/22)*C4+(B4/176)*1.5*D4,0)',
            F4: '=ROUND(B4*0.105,0)',
            G4: '=THUETNCN(E4-F4)',
            H4: '=E4-F4-G4',
            A5: 'Phạm Quỳnh Anh',
            B5: '14500000',
            C5: '20',
            D5: '4',
            E5: '=ROUND((B5/22)*C5+(B5/176)*1.5*D5,0)',
            F5: '=ROUND(B5*0.105,0)',
            G5: '=THUETNCN(E5-F5)',
            H5: '=E5-F5-G5',
            A6: 'TỔNG QUỸ LƯƠNG THÁNG',
            B6: '=SUM(B2:B5)',
            C6: '=AVERAGE(C2:C5)',
            D6: '=SUM(D2:D5)',
            E6: '=SUM(E2:E5)',
            F6: '=SUM(F2:F5)',
            G6: '=SUM(G2:G5)',
            H6: '=SUM(H2:H5)',
          },
          styles: {
            A1: { bold: true, bg: '#0f764a', color: '#ffffff' },
            B1: { bold: true, bg: '#0f764a', color: '#ffffff', align: 'right' },
            C1: { bold: true, bg: '#0f764a', color: '#ffffff', align: 'center' },
            D1: { bold: true, bg: '#0f764a', color: '#ffffff', align: 'center' },
            E1: { bold: true, bg: '#0f764a', color: '#ffffff', align: 'right' },
            F1: { bold: true, bg: '#0f764a', color: '#ffffff', align: 'right' },
            G1: { bold: true, bg: '#0f764a', color: '#ffffff', align: 'right' },
            H1: { bold: true, bg: '#065f46', color: '#ffffff', align: 'right' },
            B2: { format: 'vnd' }, E2: { format: 'vnd' }, F2: { format: 'vnd' }, G2: { format: 'vnd' }, H2: { format: 'vnd', bold: true, color: '#065f46' },
            B3: { format: 'vnd' }, E3: { format: 'vnd' }, F3: { format: 'vnd' }, G3: { format: 'vnd' }, H3: { format: 'vnd', bold: true, color: '#065f46' },
            B4: { format: 'vnd' }, E4: { format: 'vnd' }, F4: { format: 'vnd' }, G4: { format: 'vnd' }, H4: { format: 'vnd', bold: true, color: '#065f46' },
            B5: { format: 'vnd' }, E5: { format: 'vnd' }, F5: { format: 'vnd' }, G5: { format: 'vnd' }, H5: { format: 'vnd', bold: true, color: '#065f46' },
            A6: { bold: true, bg: '#ecfdf5' },
            B6: { bold: true, bg: '#ecfdf5', format: 'vnd' },
            E6: { bold: true, bg: '#ecfdf5', format: 'vnd' },
            F6: { bold: true, bg: '#ecfdf5', format: 'vnd' },
            G6: { bold: true, bg: '#ecfdf5', format: 'vnd' },
            H6: { bold: true, bg: '#d1fae5', format: 'vnd', color: '#065f46' },
          },
        },
      ],
      chartConfig: { type: 'bar', labelCol: 'A', valueCol: 'H', startRow: 2, endRow: 5, title: 'So sánh Thực lĩnh theo Nhân sự' },
    }),
  },
  {
    id: 'ws_ppt_board_review',
    docType: 'ppt',
    category: 'enterprise',
    categoryLabel: 'Lãnh đạo · HĐQT',
    title: 'Slide Báo cáo Hội đồng Quản trị & Chiến lược (5 Slide)',
    subtitle: 'Bố cục điều hành sắc nét: Trang bìa kiến trúc, Điểm nhấn tài chính KPI, Tăng trưởng, Rủi ro & Quyết nghị',
    previewImage: tplCompanyProfileImg,
    visualHighlights: '5 Slide 16:9 · Thẻ KPI · Đề xuất Quyết nghị HĐQT',
    buildPayload: () =>
      buildPptDeck('navy', [
        {
          id: 'b1',
          title: 'Trang bìa Báo cáo HĐQT',
          layout: 'title',
          speakerNotes: 'Chào mừng Quý Thành viên Hội đồng Quản trị tới phiên họp đánh giá kết quả kinh doanh và định hướng chiến lược.',
          elements: [
            { id: 'b1_img', type: 'image', x: 54, y: 12, w: 41, h: 76, content: 'Trụ sở điều hành doanh nghiệp', imageUrl: tplCompanyProfileImg, borderRadius: 14 },
            { id: 'b1_h', type: 'heading', x: 6, y: 22, w: 44, h: 30, content: 'BÁO CÁO HỘI ĐỒNG QUẢN TRỊ & CHIẾN LƯỢC', fontSize: 32, bold: true, align: 'left' },
            { id: 'b1_s', type: 'text', x: 6, y: 56, w: 44, h: 22, content: 'Tổng kết hiệu quả tài chính, tiến độ các dự án trọng điểm và đề xuất phân bổ ngân sách Quý tới.', fontSize: 16, align: 'left' },
          ],
        },
        {
          id: 'b2',
          title: 'Kết quả Tài chính Trọng yếu',
          layout: 'kpi',
          speakerNotes: 'Nhấn mạnh 3 chỉ số vượt kế hoạch: Doanh thu thuần, Biên EBITDA và Dòng tiền dương.',
          elements: [
            { id: 'b2_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: '01 · Điểm nhấn Tài chính & Tăng trưởng', fontSize: 28, bold: true, align: 'left' },
            { id: 'b2_k1', type: 'kpi', x: 6, y: 30, w: 27, h: 46, content: '42,6 Tỷ', subContent: 'Doanh thu lũy kế (+31% so với cùng kỳ)', bg: '#1e3a8a', color: '#ffffff', borderRadius: 12 },
            { id: 'b2_k2', type: 'kpi', x: 36.5, y: 30, w: 27, h: 46, content: '26,2%', subContent: 'Biên lợi nhuận EBITDA sau tối ưu vận hành', bg: '#047857', color: '#ffffff', borderRadius: 12 },
            { id: 'b2_k3', type: 'kpi', x: 67, y: 30, w: 27, h: 46, content: '94,5%', subContent: 'Tỷ lệ giữ chân khách hàng doanh nghiệp', bg: '#4338ca', color: '#ffffff', borderRadius: 12 },
          ],
        },
        {
          id: 'b3',
          title: 'Tiến độ Dự án Trọng điểm',
          layout: 'bullets',
          speakerNotes: 'Điểm qua 3 sáng kiến cốt lõi đang tạo đòn bẩy tăng trưởng chính.',
          elements: [
            { id: 'b3_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: '02 · Tiến độ Sáng kiến Chiến lược', fontSize: 28, bold: true, align: 'left' },
            { id: 'b3_b', type: 'bullets', x: 6, y: 26, w: 54, h: 58, content: 'Hoàn tất chuyển đổi số 100% quy trình ký duyệt & hóa đơn VietQR.\nMở rộng mạng lưới 18 đại lý phân phối tại Hà Nội, Đà Nẵng & TP.HCM.\nTối ưu 22% chi phí mua sắm tập trung nhờ quy trình so sánh báo giá.', fontSize: 17, align: 'left' },
            { id: 'b3_img', type: 'image', x: 63, y: 26, w: 31, h: 56, content: 'Bàn làm việc phân tích tài chính', imageUrl: tplFinanceDeskImg, borderRadius: 12 },
          ],
        },
        {
          id: 'b4',
          title: 'Quản trị Rủi ro & Giải pháp',
          layout: 'bullets',
          speakerNotes: 'Trình bày thẳng thắn các rủi ro thị trường và phương án phòng ngừa cụ thể.',
          elements: [
            { id: 'b4_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: '03 · Nhận diện Rủi ro & Biện pháp Kiểm soát', fontSize: 28, bold: true, align: 'left' },
            { id: 'b4_b', type: 'bullets', x: 6, y: 26, w: 88, h: 58, content: 'Công nợ phải thu kéo dài → Áp dụng nhắc nợ tự động kèm mã VietQR theo hạn mốc.\nBiến động chi phí đầu vào → Khóa hợp đồng khung nguyên tắc 12 tháng với 3 nhà cung cấp.\nAn toàn dữ liệu nội bộ → Mã hóa tệp mật và phân quyền theo từng phòng ban.', fontSize: 18, align: 'left' },
          ],
        },
        {
          id: 'b5',
          title: 'Kiến nghị HĐQT Phê duyệt',
          layout: 'title',
          speakerNotes: 'Xin ý kiến biểu quyết của HĐQT đối với ngân sách mở rộng quý tới.',
          elements: [
            { id: 'b5_h', type: 'heading', x: 8, y: 24, w: 84, h: 20, content: '04 · KIẾN NGHỊ HỘI ĐỒNG QUẢN TRỊ PHÊ DUYỆT', fontSize: 30, bold: true, align: 'center' },
            { id: 'b5_s', type: 'text', x: 10, y: 50, w: 80, h: 26, content: '1. Phê duyệt ngân sách mở rộng thị trường B2B Quý tới (2,4 Tỷ VNĐ).\n2. Thông qua chính sách thưởng KPI vượt chỉ tiêu cho khối Kinh doanh & Kỹ thuật.', fontSize: 18, align: 'center' },
          ],
        },
      ]),
  },
  {
    id: 'ws_ppt_sales_proposal',
    docType: 'ppt',
    category: 'marketing',
    categoryLabel: 'Kinh doanh · Chào thầu',
    title: 'Slide Chào thầu & Đề xuất Giải pháp B2B (5 Slide)',
    subtitle: 'Trình bày bài toán khách hàng, kiến trúc giải pháp, lộ trình triển khai 4 tuần & gói báo giá minh bạch',
    previewImage: tplFinanceDeskImg,
    visualHighlights: '5 Slide Chào thầu · Gói giá 3 cấp · Lộ trình triển khai',
    buildPayload: () =>
      buildPptDeck('emerald', [
        {
          id: 'sp1',
          title: 'Trang bìa Đề xuất Giải pháp',
          layout: 'title',
          speakerNotes: 'Giới thiệu ngắn gọn mục tiêu buổi trình bày giải pháp dành riêng cho Quý Doanh nghiệp.',
          elements: [
            { id: 'sp1_img', type: 'image', x: 54, y: 12, w: 41, h: 76, content: 'Đề xuất giải pháp doanh nghiệp', imageUrl: tplFinanceDeskImg, borderRadius: 14 },
            { id: 'sp1_h', type: 'heading', x: 6, y: 22, w: 44, h: 28, content: 'ĐỀ XUẤT GIẢI PHÁP CHUYỂN ĐỔI SỐ VẬN HÀNH', fontSize: 31, bold: true, align: 'left' },
            { id: 'sp1_s', type: 'text', x: 6, y: 55, w: 44, h: 22, content: 'Thiết kế riêng cho Quý Công ty — Tối ưu 65% thời gian xử lý văn bản, hợp đồng & tài chính.', fontSize: 16, align: 'left' },
          ],
        },
        {
          id: 'sp2',
          title: 'Thách thức Hiện tại & Giá trị Đem lại',
          layout: 'bullets',
          speakerNotes: 'Liên hệ trực tiếp với các điểm nghẽn mà đội ngũ khách hàng đang gặp phải.',
          elements: [
            { id: 'sp2_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: 'Bài toán Khách hàng & Đề xuất Giải pháp', fontSize: 28, bold: true, align: 'left' },
            { id: 'sp2_b', type: 'bullets', x: 6, y: 26, w: 88, h: 58, content: 'Văn bản hành chính thiếu đồng bộ → Bộ mẫu chuẩn Nghị định 30 & Biến sống đồng bộ toàn hồ sơ.\nChậm trễ khâu ký duyệt & đóng dấu → Đóng dấu giáp lai PDF & Cổng Ký xác thực mã PIN.\nKhó đối soát báo giá & công nợ → Hóa đơn VietQR tự điền số tiền & bảng dòng tiền tự động.', fontSize: 18, align: 'left' },
          ],
        },
        {
          id: 'sp3',
          title: 'Cam kết Hiệu quả Đo lường',
          layout: 'kpi',
          speakerNotes: 'Đưa ra các cam kết định lượng rõ ràng sau 30 ngày đưa vào sử dụng.',
          elements: [
            { id: 'sp3_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: 'Hiệu quả Cam kết Sau 30 Ngày Triển khai', fontSize: 28, bold: true, align: 'left' },
            { id: 'sp3_k1', type: 'kpi', x: 6, y: 30, w: 27, h: 46, content: '-70%', subContent: 'Thời gian soạn & kiểm tra chéo hợp đồng', bg: '#1d4ed8', color: '#ffffff', borderRadius: 12 },
            { id: 'sp3_k2', type: 'kpi', x: 36.5, y: 30, w: 27, h: 46, content: '0đ', subContent: 'Chi phí đầu tư phần cứng & máy chủ riêng', bg: '#047857', color: '#ffffff', borderRadius: 12 },
            { id: 'sp3_k3', type: 'kpi', x: 67, y: 30, w: 27, h: 46, content: '5 Phút', subContent: 'Nhân sự làm quen và vận hành ngay trên web', bg: '#0f172a', color: '#ffffff', borderRadius: 12 },
          ],
        },
        {
          id: 'sp4',
          title: 'Lộ trình Triển khai 4 Tuần',
          layout: 'bullets',
          speakerNotes: 'Nhấn mạnh tính gọn nhẹ, không làm gián đoạn công việc hiện tại của khách hàng.',
          elements: [
            { id: 'sp4_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: 'Lộ trình Triển khai Tinh gọn (4 Tuần)', fontSize: 28, bold: true, align: 'left' },
            { id: 'sp4_b', type: 'bullets', x: 6, y: 26, w: 88, h: 58, content: 'Tuần 1: Khảo sát biểu mẫu hiện hữu & chuẩn hóa bộ mẫu thương hiệu Công ty.\nTuần 2: Thiết lập tài khoản phòng ban, phân quyền & cấu hình hồ sơ pháp nhân.\nTuần 3: Đào tạo thực hành 90 phút cho Hành chính, Kế toán & Kinh doanh.\nTuần 4: Vận hành chính thức, nghiệm thu & đồng hành hỗ trợ SLA 1-1.', fontSize: 18, align: 'left' },
          ],
        },
        {
          id: 'sp5',
          title: 'Bước tiếp theo & Liên hệ',
          layout: 'title',
          speakerNotes: 'Mời khách hàng xác nhận phạm vi dùng thử 14 ngày để ký hợp đồng chính thức.',
          elements: [
            { id: 'sp5_h', type: 'heading', x: 8, y: 26, w: 84, h: 20, content: 'SẴN SÀNG ĐỒNG HÀNH CÙNG QUÝ DOANH NGHIỆP', fontSize: 32, bold: true, align: 'center' },
            { id: 'sp5_s', type: 'text', x: 12, y: 52, w: 76, h: 20, content: 'Đề xuất bước tiếp theo: Kích hoạt dùng thử thực tế cho nhóm 10 nhân sự trong 7 ngày · Xuất hóa đơn VAT đầy đủ.', fontSize: 17, align: 'center' },
          ],
        },
      ]),
  },
  // =========================================================================
  // BỘ 4 MẪU CAO CẤP HẠNG SANG — CHUẨN IN ẤN ĐA TRANG A4 & THUYẾT TRÌNH PRO
  // =========================================================================
  {
    id: 'ws_word_decree30_dispatch',
    docType: 'word',
    category: 'legal',
    categoryLabel: 'Hành chính · NĐ 30',
    title: 'Tờ trình & Công văn Ban hành Chuẩn Nghị định 30/2020 (2 Trang A4)',
    subtitle: 'Trình bày đúng thể thức Quốc hiệu, Tiêu ngữ, Số/Ký hiệu, bảng dự toán ngân sách & khu vực ký duyệt – Nơi nhận chuẩn hành chính',
    previewImage: tplCompanyProfileImg,
    visualHighlights: 'Chuẩn Nghị định 30 · 2 Trang A4 đầy đủ · Bảng dự toán & Nơi nhận',
    buildPayload: () => {
      const f = defaultFill('Về việc phê duyệt Kế hoạch Triển khai Chuyển đổi số Văn phòng Giai đoạn 2026');
      const html = `
        <table style="width:100%;border-collapse:collapse;margin-bottom:14px;border:none;">
          <tr>
            <td style="width:45%;text-align:center;vertical-align:top;border:none;padding:0;">
              <div style="font-size:11.5pt;font-weight:700;text-transform:uppercase;color:#0f172a;">${f.company}</div>
              <div style="width:90px;height:1.5px;background:#0f172a;margin:4px auto 8px auto;"></div>
              <div style="font-size:11pt;">Số: <strong>${f.docNumber}/TTr-HĐQT</strong></div>
            </td>
            <td style="width:55%;text-align:center;vertical-align:top;border:none;padding:0;">
              <div style="font-size:11.5pt;font-weight:700;text-transform:uppercase;color:#0f172a;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
              <div style="font-size:12pt;font-weight:700;color:#0f172a;margin-top:2px;">Độc lập - Tự do - Hạnh phúc</div>
              <div style="width:140px;height:1.5px;background:#0f172a;margin:4px auto 8px auto;"></div>
              <div style="font-size:11pt;font-style:italic;">${f.city}, ${f.dateStr}</div>
            </td>
          </tr>
        </table>
        <div style="text-align:center;margin:16px 0 12px 0;">
          <h1 style="font-size:15pt;font-weight:800;letter-spacing:0.03em;color:#0f172a;margin:0;">TỜ TRÌNH</h1>
          <div style="font-size:12pt;font-weight:700;color:#1e293b;margin-top:4px;">${f.subject}</div>
          <div style="width:160px;height:1px;background:#64748b;margin:8px auto 0 auto;"></div>
        </div>
        <p style="text-indent:28px;font-size:12.5pt;margin:10px 0;"><strong>Kính gửi:</strong> Hội đồng Quản trị và Ban Tổng Giám đốc ${f.company}.</p>
        <p style="text-indent:28px;text-align:justify;font-size:12pt;line-height:1.55;">Căn cứ Nghị định số 30/2020/NĐ-CP ngày 05 tháng 3 năm 2020 của Chính phủ về công tác văn thư; Căn cứ Điều lệ tổ chức và hoạt động cùng Kế hoạch Kinh doanh năm tài chính 2026 của Công ty, Khối Hành chính – Công nghệ kính trình Ban Lãnh đạo phê duyệt phương án chuẩn hóa toàn bộ hệ thống soạn thảo, bảng tính, ký duyệt và lưu trữ điện tử với các nội dung cụ thể như sau:</p>
        <h2 style="font-size:12.5pt;font-weight:700;color:#0f172a;margin:14px 0 6px 0;">I. SỰ CẦN THIẾT VÀ MỤC TIÊU TRIỂN KHAI</h2>
        <p style="text-indent:28px;text-align:justify;font-size:12pt;line-height:1.55;">1. Thống nhất 100% biểu mẫu công văn, tờ trình, hợp đồng thương mại và báo cáo tài chính theo quy chuẩn thương hiệu và thể thức văn bản hành chính hiện hành.</p>
        <p style="text-indent:28px;text-align:justify;font-size:12pt;line-height:1.55;">2. Rút ngắn tối thiểu 65% thời gian kiểm tra chéo số liệu, đối soát hợp đồng song ngữ và quy trình trình ký đóng dấu giáp lai giữa các phòng ban.</p>
        <h2 style="font-size:12.5pt;font-weight:700;color:#0f172a;margin:14px 0 6px 0;">II. DỰ TOÁN KINH PHÍ &amp; TIẾN ĐỘ THỰC HIỆN</h2>
        <table style="width:100%;border-collapse:collapse;font-size:11pt;margin:10px 0;">
          <thead>
            <tr style="background:#0f172a;color:#ffffff;">
              <th style="border:1px solid #0f172a;padding:7px;text-align:center;width:8%;">STT</th>
              <th style="border:1px solid #0f172a;padding:7px;text-align:left;">Hạng mục triển khai</th>
              <th style="border:1px solid #0f172a;padding:7px;text-align:center;width:18%;">Thời gian</th>
              <th style="border:1px solid #0f172a;padding:7px;text-align:right;width:22%;">Dự toán (VNĐ)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="border:1px solid #94a3b8;padding:7px;text-align:center;">1</td><td style="border:1px solid #94a3b8;padding:7px;">Chuẩn hóa kho 80 biểu mẫu &amp; nhận diện thương hiệu Công ty</td><td style="border:1px solid #94a3b8;padding:7px;text-align:center;">Tuần 1 – 2</td><td style="border:1px solid #94a3b8;padding:7px;text-align:right;">18.500.000</td></tr>
            <tr style="background:#f8fafc;"><td style="border:1px solid #94a3b8;padding:7px;text-align:center;">2</td><td style="border:1px solid #94a3b8;padding:7px;">Triển khai bản quyền phần mềm văn phòng cho 50 nhân sự (12 tháng)</td><td style="border:1px solid #94a3b8;padding:7px;text-align:center;">Tuần 2</td><td style="border:1px solid #94a3b8;padding:7px;text-align:right;">42.000.000</td></tr>
            <tr><td style="border:1px solid #94a3b8;padding:7px;text-align:center;">3</td><td style="border:1px solid #94a3b8;padding:7px;">Đào tạo vận hành, kiểm định bảo mật &amp; chuyển đổi hồ sơ cũ</td><td style="border:1px solid #94a3b8;padding:7px;text-align:center;">Tuần 3 – 4</td><td style="border:1px solid #94a3b8;padding:7px;text-align:right;">11.500.000</td></tr>
            <tr style="background:#eff6ff;font-weight:700;"><td colspan="3" style="border:1px solid #94a3b8;padding:8px;text-align:right;">TỔNG CỘNG KINH PHÍ DỰ KIẾN (ĐÃ BAO GỒM VAT)</td><td style="border:1px solid #94a3b8;padding:8px;text-align:right;color:#1d4ed8;">72.000.000</td></tr>
          </tbody>
        </table>
        ${WORD_PAGE_BREAK_HTML}
        <h2 style="font-size:12.5pt;font-weight:700;color:#0f172a;margin:8px 0 6px 0;">III. PHÂN CÔNG TỔ CHỨC THỰC HIỆN &amp; KIẾN NGHỊ</h2>
        <p style="text-indent:28px;text-align:justify;font-size:12pt;line-height:1.55;">1. Phòng Hành chính – Pháp chế chủ trì rà soát thể thức, ban hành danh mục mẫu dùng chung toàn Công ty và theo dõi tỷ lệ áp dụng hàng tháng.</p>
        <p style="text-indent:28px;text-align:justify;font-size:12pt;line-height:1.55;">2. Phòng Kế toán – Tài chính thực hiện giải ngân theo từng đợt nghiệm thu thực tế và đối chiếu chứng từ hóa đơn VAT hợp lệ.</p>
        <p style="text-indent:28px;text-align:justify;font-size:12pt;line-height:1.55;">Kính trình Ban Tổng Giám đốc xem xét, phê duyệt để các bộ phận liên quan kịp thời triển khai theo đúng tiến độ đề ra. Trân trọng!</p>
        <table style="width:100%;border-collapse:collapse;margin-top:26px;border:none;">
          <tr>
            <td style="width:48%;vertical-align:top;border:none;padding:0;font-size:10.5pt;color:#334155;">
              <div style="font-weight:700;font-style:italic;margin-bottom:4px;">Nơi nhận:</div>
              <div>- Như trên (để báo cáo);</div>
              <div>- Phòng Kế toán – Tài chính;</div>
              <div>- Các Trưởng bộ phận (để thực hiện);</div>
              <div>- Lưu: VT, HC-TH.</div>
            </td>
            <td style="width:52%;text-align:center;vertical-align:top;border:none;padding:0;font-size:11.5pt;">
              <div style="font-weight:700;text-transform:uppercase;">PHÊ DUYỆT CỦA ${f.signerTitle}</div>
              <div style="font-style:italic;font-size:10.5pt;color:#475569;margin-top:2px;">(Ký, ghi rõ họ tên và đóng dấu)</div>
              <div style="height:78px;"></div>
              <div style="font-weight:700;color:#0f172a;">${f.signerName}</div>
            </td>
          </tr>
        </table>
      `;
      return {
        ...buildVisualWordPayload(html, '', 'Times New Roman'),
        margins: 'vn_official',
        footerText: `${f.company} · Tài liệu chuẩn NĐ 30/2020/NĐ-CP`,
      };
    },
  },
  {
    id: 'ws_word_exec_investment_memo',
    docType: 'word',
    category: 'finance',
    categoryLabel: 'Điều hành · Đầu tư',
    title: 'Hồ sơ Đề xuất Đầu tư & Thẩm định Ban Điều hành (2 Trang A4)',
    subtitle: 'Bố cục chuẩn tạp chí tài chính: Executive Summary, thẻ KPI 4 chỉ số, phân tích dòng tiền 3 năm & phiếu biểu quyết HĐQT',
    previewImage: tplFinanceDeskImg,
    visualHighlights: 'Bố cục Executive · Biểu đồ SVG · Dự phóng 3 năm · Phiếu duyệt',
    buildPayload: () => {
      const profile = loadCompanyProfile();
      const company = profile.companyName || 'CÔNG TY CỔ PHẦN VINAOFFICE';
      const kpis = buildKpiStripHtml([
        { label: 'Tổng vốn đề xuất', value: '4,8 Tỷ', delta: 'Giải ngân 2 đợt', color: '#1e3a8a' },
        { label: 'IRR Dự phóng', value: '34,5%', delta: 'Vượt ngưỡng 18%', color: '#047857' },
        { label: 'Thời gian hoàn vốn', value: '17 Tháng', delta: 'Từ Q2/2026', color: '#4338ca' },
        { label: 'NPV (r = 12%)', value: '+3,92 Tỷ', delta: 'Khả thi cao', color: '#b45309' },
      ]);
      const chartSvg = buildBarChartSvgHtml(
        'Dự phóng Doanh thu & Lợi nhuận Ròng Giai đoạn 2026–2028',
        'Tỷ VNĐ',
        [
          { label: 'Năm 2026', value: 6.4, color: '#2563eb' },
          { label: 'Năm 2027', value: 11.8, color: '#0284c7' },
          { label: 'Năm 2028', value: 18.5, color: '#047857' },
        ]
      );
      const html = `
        <div style="border-left:5px solid #1e3a8a;padding:12px 16px;background:#f8fafc;border-radius:0 8px 8px 0;margin-bottom:16px;">
          <div style="font-size:9.5pt;font-weight:700;letter-spacing:0.12em;color:#1e3a8a;text-transform:uppercase;">EXECUTIVE INVESTMENT MEMORANDUM · MÃ DỰ ÁN: INV-2026-08</div>
          <h1 style="font-size:19pt;font-weight:800;color:#0f172a;margin:6px 0 4px 0;">HỒ SƠ ĐỀ XUẤT ĐẦU TƯ MỞ RỘNG TRUNG TÂM VẬN HÀNH SỐ</h1>
          <div style="font-size:10pt;color:#475569;">Đơn vị trình: <strong>${company}</strong> · Ngày lập: ${upcomingDate(0)} · Phân loại: Tài liệu Ban Điều hành</div>
        </div>
        ${kpis}
        <div class="word-callout" style="margin:14px 0;">
          <strong>Tóm tắt Điều hành (Executive Summary):</strong> Khoản đầu tư 4,8 tỷ VNĐ nhằm mở rộng hạ tầng cung ứng và tự động hóa bán hàng B2B khu vực miền Nam dự kiến mang lại doanh thu lũy kế 36,7 tỷ VNĐ trong 36 tháng, đạt điểm hòa vốn ở tháng thứ 17 và tỷ suất sinh lời nội bộ IRR 34,5%.
        </div>
        <h2 style="font-size:13.5pt;color:#0f172a;margin:16px 0 8px 0;border-bottom:2px solid #e2e8f0;padding-bottom:4px;">1. DỰ PHÓNG TÀI CHÍNH TRỌNG YẾU (2026 – 2028)</h2>
        ${chartSvg}
        ${WORD_PAGE_BREAK_HTML}
        <h2 style="font-size:13.5pt;color:#0f172a;margin:8px 0 8px 0;border-bottom:2px solid #e2e8f0;padding-bottom:4px;">2. MA TRẬN PHÂN TÍCH RỦI RO &amp; PHƯƠNG ÁN PHÒNG NGỪA</h2>
        <table style="width:100%;border-collapse:collapse;font-size:10.5pt;margin:10px 0;">
          <thead>
            <tr style="background:#0f172a;color:#ffffff;">
              <th style="border:1px solid #0f172a;padding:8px;text-align:left;">Nhóm rủi ro</th>
              <th style="border:1px solid #0f172a;padding:8px;text-align:center;">Mức độ</th>
              <th style="border:1px solid #0f172a;padding:8px;text-align:left;">Giải pháp kiểm soát &amp; dự phòng</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="border:1px solid #cbd5e1;padding:8px;"><strong>Chậm tiến độ nghiệm thu</strong></td><td style="border:1px solid #cbd5e1;padding:8px;text-align:center;color:#b45309;font-weight:700;">Trung bình</td><td style="border:1px solid #cbd5e1;padding:8px;">Chia 4 mốc KPI kiểm định theo tháng; giữ lại 15% giá trị bảo hành nhà thầu.</td></tr>
            <tr style="background:#f8fafc;"><td style="border:1px solid #cbd5e1;padding:8px;"><strong>Biến động chi phí vận hành</strong></td><td style="border:1px solid #cbd5e1;padding:8px;text-align:center;color:#047857;font-weight:700;">Thấp</td><td style="border:1px solid #cbd5e1;padding:8px;">Trích quỹ dự phòng 10% ngân sách CAPEX và ký hợp đồng khung cố định đơn giá.</td></tr>
            <tr><td style="border:1px solid #cbd5e1;padding:8px;"><strong>Cạnh tranh giá trên thị trường</strong></td><td style="border:1px solid #cbd5e1;padding:8px;text-align:center;color:#b45309;font-weight:700;">Trung bình</td><td style="border:1px solid #cbd5e1;padding:8px;">Tập trung gói dịch vụ giá trị gia tăng trọn gói kèm SLA cam kết 99,9%.</td></tr>
          </tbody>
        </table>
        <h2 style="font-size:13.5pt;color:#0f172a;margin:16px 0 8px 0;border-bottom:2px solid #e2e8f0;padding-bottom:4px;">3. Ý KIẾN THẨM ĐỊNH &amp; PHÊ DUYỆT</h2>
        ${buildCompanySignatureBlockHtml(profile)}
      `;
      return buildVisualWordPayload(html, `Investment Memo · INV-2026-08 — ${company}`);
    },
  },
  {
    id: 'ws_word_bilingual_commercial_contract',
    docType: 'word',
    category: 'legal',
    categoryLabel: 'Thương mại · Song ngữ',
    title: 'Hợp đồng Mua bán Hàng hóa Song ngữ Việt–Anh Cao cấp (2 Trang A4)',
    subtitle: 'Bố cục 2 cột Việt–Anh đối chiếu từng điều khoản, bảng danh mục hàng hóa VAT, điều kiện giao nhận Incoterms & bảo hành',
    previewImage: tplCompanyProfileImg,
    visualHighlights: '2 Cột Việt–Anh · Bảng Hàng hóa VAT · 2 Trang A4 Chuẩn Ký',
    buildPayload: () => {
      const f = defaultFill('HỢP ĐỒNG MUA BÁN HÀNG HÓA THƯƠNG MẠI');
      const html = `
        <div style="text-align:center;border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:14px;">
          <div style="font-size:10pt;font-weight:700;letter-spacing:0.06em;color:#334155;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM · SOCIALIST REPUBLIC OF VIETNAM</div>
          <h1 style="font-size:16pt;font-weight:800;color:#0f172a;margin:8px 0 3px 0;">HỢP ĐỒNG MUA BÁN HÀNG HÓA / COMMERCIAL SALES CONTRACT</h1>
          <div style="font-size:10.5pt;color:#475569;">Số / Contract No.: <strong>${f.docNumber}/HĐMB-EN</strong> · Ngày / Date: ${upcomingDate(0)}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:10pt;margin-bottom:12px;">
          <thead>
            <tr style="background:#1e293b;color:#ffffff;">
              <th style="border:1px solid #1e293b;padding:7px;width:50%;text-align:left;">PHẦN TIẾNG VIỆT (VIETNAMESE)</th>
              <th style="border:1px solid #1e293b;padding:7px;width:50%;text-align:left;">ENGLISH COUNTERPART</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:8px;vertical-align:top;"><strong>BÊN BÁN (BÊN A):</strong> ${f.company}<br/>Đại diện: ${f.signerName} – ${f.signerTitle}<br/>Địa chỉ: ${f.city}, Việt Nam</td>
              <td style="border:1px solid #cbd5e1;padding:8px;vertical-align:top;"><strong>THE SELLER (PARTY A):</strong> ${f.company}<br/>Represented by: ${f.signerName} – ${f.signerTitle}<br/>Address: ${f.city}, Vietnam</td>
            </tr>
            <tr style="background:#f8fafc;">
              <td style="border:1px solid #cbd5e1;padding:8px;vertical-align:top;"><strong>BÊN MUA (BÊN B):</strong> CÔNG TY TNHH THƯƠNG MẠI QUỐC TẾ BETA<br/>Đại diện: ${f.counterparty} – Giám đốc Mua hàng</td>
              <td style="border:1px solid #cbd5e1;padding:8px;vertical-align:top;"><strong>THE BUYER (PARTY B):</strong> BETA INTERNATIONAL TRADING CO., LTD<br/>Represented by: ${f.counterparty} – Procurement Director</td>
            </tr>
          </tbody>
        </table>
        <h2 style="font-size:11.5pt;font-weight:700;color:#0f172a;margin:10px 0 6px 0;">ĐIỀU 1. DANH MỤC HÀNG HÓA &amp; GIÁ TRỊ / ARTICLE 1. GOODS &amp; CONTRACT VALUE</h2>
        <table style="width:100%;border-collapse:collapse;font-size:10pt;margin-bottom:10px;">
          <thead>
            <tr style="background:#0f172a;color:#ffffff;">
              <th style="border:1px solid #0f172a;padding:6px;text-align:center;">STT</th>
              <th style="border:1px solid #0f172a;padding:6px;text-align:left;">Mô tả hàng hóa / Description</th>
              <th style="border:1px solid #0f172a;padding:6px;text-align:center;">SL / Qty</th>
              <th style="border:1px solid #0f172a;padding:6px;text-align:right;">Đơn giá (VNĐ)</th>
              <th style="border:1px solid #0f172a;padding:6px;text-align:right;">Thành tiền (VNĐ)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">1</td><td style="border:1px solid #cbd5e1;padding:6px;">Thiết bị Hội nghị Thông minh Pro / Smart Conference Kit</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">10</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">14.500.000</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">145.000.000</td></tr>
            <tr style="background:#f8fafc;"><td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">2</td><td style="border:1px solid #cbd5e1;padding:6px;">Gói lắp đặt &amp; bảo hành mở rộng 24 tháng / 24-Month Warranty</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">01</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">15.000.000</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">15.000.000</td></tr>
            <tr><td colspan="4" style="border:1px solid #cbd5e1;padding:6px;text-align:right;font-weight:700;">Thuế GTGT (VAT 8%)</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;font-weight:700;">12.800.000</td></tr>
            <tr style="background:#eff6ff;"><td colspan="4" style="border:1px solid #cbd5e1;padding:7px;text-align:right;font-weight:800;color:#1e3a8a;">TỔNG GIÁ TRỊ THANH TOÁN / GRAND TOTAL</td><td style="border:1px solid #cbd5e1;padding:7px;text-align:right;font-weight:800;color:#1e3a8a;">172.800.000</td></tr>
          </tbody>
        </table>
        ${WORD_PAGE_BREAK_HTML}
        <table style="width:100%;border-collapse:collapse;font-size:10pt;margin:6px 0 18px 0;">
          <tbody>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:9px;width:50%;vertical-align:top;"><strong>Điều 2. Giao hàng &amp; Bảo hành:</strong><br/>Giao hàng tận nơi trong vòng 07 ngày làm việc kể từ ngày nhận đặt cọc 40%. Hàng hóa mới 100%, nguyên niêm phong và được bảo hành chính hãng 24 tháng.</td>
              <td style="border:1px solid #cbd5e1;padding:9px;width:50%;vertical-align:top;"><strong>Article 2. Delivery &amp; Warranty:</strong><br/>Delivered onsite within 07 business days from receipt of 40% deposit. All goods are 100% brand-new, factory-sealed, covered by a 24-month official warranty.</td>
            </tr>
            <tr style="background:#f8fafc;">
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>Điều 3. Bất khả kháng &amp; Luật áp dụng:</strong><br/>Hợp đồng chịu sự điều chỉnh của Pháp luật Việt Nam. Trong trường hợp có sai khác giữa hai ngôn ngữ, bản Tiếng Việt có giá trị ưu tiên áp dụng.</td>
              <td style="border:1px solid #cbd5e1;padding:9px;vertical-align:top;"><strong>Article 3. Force Majeure &amp; Governing Law:</strong><br/>This Contract is governed by the Laws of Vietnam. In case of any discrepancy between the two versions, the Vietnamese text shall prevail.</td>
            </tr>
          </tbody>
        </table>
        <table style="width:100%;margin-top:22px;text-align:center;font-size:10.5pt;border:none;">
          <tr>
            <td style="width:50%;border:none;"><strong>ĐẠI DIỆN BÊN BÁN / FOR THE SELLER</strong><br/><em>(Ký, ghi rõ họ tên &amp; đóng dấu)</em><br/><br/><br/><br/><strong>${f.signerName}</strong></td>
            <td style="width:50%;border:none;"><strong>ĐẠI DIỆN BÊN MUA / FOR THE BUYER</strong><br/><em>(Ký, ghi rõ họ tên &amp; đóng dấu)</em><br/><br/><br/><br/><strong>${f.counterparty}</strong></td>
          </tr>
        </table>
      `;
      return buildVisualWordPayload(html, `Hợp đồng Thương mại Song ngữ · ${f.docNumber}`, 'Times New Roman');
    },
  },
  {
    id: 'ws_ppt_investor_pitch_pro',
    docType: 'ppt',
    category: 'finance',
    categoryLabel: 'Gọi vốn · Series A',
    title: 'Bộ Slide Gọi vốn & Tăng trưởng Doanh nghiệp Cao cấp (6 Slide)',
    subtitle: 'Trọn bộ 6 slide chuẩn quỹ đầu tư: Tầm nhìn, Bài toán & Giải pháp, Dung lượng Thị trường TAM/SAM/SOM, Traction & Đề nghị gọi vốn',
    previewImage: TEMPLATE_VISUAL_ASSETS.strategyMeeting,
    visualHighlights: '6 Slide 16:9 · Thẻ KPI Quỹ đầu tư · Speaker Notes chi tiết',
    buildPayload: () =>
      buildPptDeck('midnight', [
        {
          id: 'ip1',
          title: 'Trang bìa Pitch Deck',
          layout: 'title',
          speakerNotes: 'Mở đầu ấn tượng trong 30 giây về sứ mệnh sản phẩm và đà tăng trưởng hiện tại.',
          elements: [
            { id: 'ip1_h', type: 'heading', x: 7, y: 24, w: 86, h: 24, content: 'HỒ SƠ GỌI VỐN TĂNG TRƯỞNG SERIES A', fontSize: 36, bold: true, align: 'left' },
            { id: 'ip1_s', type: 'text', x: 7, y: 52, w: 68, h: 20, content: 'Xây dựng hạ tầng vận hành văn phòng số thông minh cho 800.000+ doanh nghiệp Việt Nam và khu vực Đông Nam Á.', fontSize: 18, align: 'left' },
          ],
        },
        {
          id: 'ip2',
          title: 'Vấn đề & Khoảng trống Thị trường',
          layout: 'bullets',
          speakerNotes: 'Làm rõ 3 nỗi đau tốn kém nhất của SME khi dùng các bộ công cụ rời rạc.',
          elements: [
            { id: 'ip2_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: '01 · Bài toán Thị trường Đang Bỏ Ngỏ', fontSize: 28, bold: true, align: 'left' },
            { id: 'ip2_b', type: 'bullets', x: 6, y: 26, w: 88, h: 58, content: 'Chi phí bản quyền phân mảnh 5–7 công cụ rời rạc tiêu tốn 35–60 triệu/năm/doanh nghiệp.\nThiếu chuẩn bản địa: Thể thức Nghị định 30, đọc số tiền Việt, thuế TNCN & hóa đơn VietQR.\nQuy trình ký duyệt, đóng dấu giáp lai và bảo mật PDF rời rạc gây chậm trễ 3–5 ngày/hồ sơ.', fontSize: 18, align: 'left' },
          ],
        },
        {
          id: 'ip3',
          title: 'Dung lượng Thị trường (TAM / SAM / SOM)',
          layout: 'kpi',
          speakerNotes: 'Thuyết phục nhà đầu tư về quy mô thị trường đủ lớn và phân khúc mục tiêu rõ ràng.',
          elements: [
            { id: 'ip3_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: '02 · Dung lượng Thị trường Mục tiêu', fontSize: 28, bold: true, align: 'left' },
            { id: 'ip3_k1', type: 'kpi', x: 6, y: 30, w: 27, h: 46, content: '$2.4B', subContent: 'TAM · Phần mềm năng suất SME Đông Nam Á', bg: '#1e1b4b', color: '#ffffff', borderRadius: 12 },
            { id: 'ip3_k2', type: 'kpi', x: 36.5, y: 30, w: 27, h: 46, content: '$380M', subContent: 'SAM · Doanh nghiệp vừa & nhỏ tại Việt Nam', bg: '#3730a3', color: '#ffffff', borderRadius: 12 },
            { id: 'ip3_k3', type: 'kpi', x: 67, y: 30, w: 27, h: 46, content: '$28M', subContent: 'SOM · Mục tiêu thị phần 36 tháng tới', bg: '#047857', color: '#ffffff', borderRadius: 12 },
          ],
        },
        {
          id: 'ip4',
          title: 'Tăng trưởng Thực tế (Traction)',
          layout: 'kpi',
          speakerNotes: 'Nhấn mạnh tỷ lệ giữ chân doanh thu ròng NRR và tốc độ tăng trưởng ARR.',
          elements: [
            { id: 'ip4_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: '03 · Đà Tăng trưởng & Chỉ số Vận hành', fontSize: 28, bold: true, align: 'left' },
            { id: 'ip4_k1', type: 'kpi', x: 6, y: 30, w: 27, h: 46, content: '3.8x YoY', subContent: 'Tăng trưởng doanh thu định kỳ hàng năm (ARR)', bg: '#1d4ed8', color: '#ffffff', borderRadius: 12 },
            { id: 'ip4_k2', type: 'kpi', x: 36.5, y: 30, w: 27, h: 46, content: '124% NRR', subContent: 'Tỷ lệ duy trì và mở rộng doanh thu trên mỗi DN', bg: '#059669', color: '#ffffff', borderRadius: 12 },
            { id: 'ip4_k3', type: 'kpi', x: 67, y: 30, w: 27, h: 46, content: '4.2 Tháng', subContent: 'Thời gian hoàn vốn chi phí thu hút khách hàng (CAC)', bg: '#7c3aed', color: '#ffffff', borderRadius: 12 },
          ],
        },
        {
          id: 'ip5',
          title: 'Mô hình Kinh doanh & Lợi thế Cạnh tranh',
          layout: 'bullets',
          speakerNotes: 'Trình bày biên lợi nhuận gộp SaaS 84% và rào cản chuyển đổi nhờ kho dữ liệu tập trung.',
          elements: [
            { id: 'ip5_h', type: 'heading', x: 6, y: 8, w: 88, h: 14, content: '04 · Mô hình Kinh doanh & Lợi thế Bền vững', fontSize: 28, bold: true, align: 'left' },
            { id: 'ip5_b', type: 'bullets', x: 6, y: 26, w: 88, h: 58, content: '4 phân hệ hợp nhất (VinaDoc · VinaSheet · VinaSlide · VinaPDF) trên một tài khoản duy nhất.\nMô hình SaaS linh hoạt theo nhân sự & gói Doanh nghiệp trọn gói xuất hóa đơn VAT.\nBiên lợi nhuận gộp 84% với tỷ lệ chuyển đổi từ dùng thử sang trả phí đạt 21,5%.', fontSize: 18, align: 'left' },
          ],
        },
        {
          id: 'ip6',
          title: 'Đề nghị Gọi vốn & Phân bổ Sử dụng',
          layout: 'title',
          speakerNotes: 'Chốt rõ quy mô vòng gọi vốn, 18 tháng runway và các mốc cột mốc đạt được trước Series B.',
          elements: [
            { id: 'ip6_h', type: 'heading', x: 8, y: 24, w: 84, h: 20, content: '05 · ĐỀ NGHỊ GỌI VỐN $2.5M (RUNWAY 18 THÁNG)', fontSize: 30, bold: true, align: 'center' },
            { id: 'ip6_s', type: 'text', x: 10, y: 50, w: 80, h: 26, content: '45% Mở rộng Kinh doanh B2B & Kênh Đại lý · 35% Nghiên cứu & Phát triển Sản phẩm · 20% Hạ tầng Bảo mật & CSKH.', fontSize: 18, align: 'center' },
          ],
        },
      ]),
  },
];
