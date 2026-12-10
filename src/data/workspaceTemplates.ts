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
            { id: 'p2_r', type: 'bullets', x: 52, y: 26, w: 42, h: 60, content: 'Hợp nhất Word · Excel Pro · PowerPoint trên Web.\nKho 80+ mẫu chuẩn Việt Nam điền tự động.\nTrợ lý AI bóc băng họp, OCR hóa đơn & Đọc to 3x.', fontSize: 16, align: 'left' },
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
];
