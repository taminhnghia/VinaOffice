import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Check,
  CheckSquare,
  ChevronDown,
  Columns2,
  Command,
  Copy,
  FileDiff,
  FileSpreadsheet,
  FileStack,
  FileText,
  FolderArchive,
  Globe,
  GraduationCap,
  Headphones,
  IdCard,
  Languages,
  Layers,
  LayoutDashboard,
  Link2,
  Lock,
  Mail,
  Menu,
  Mic,
  Moon,
  Phone,
  Presentation,
  Receipt,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Stamp,
  Sun,
  X,
} from 'lucide-react';
import type { AppLanguage, CmsConfigData } from '../types';
import { BRAND_LOGO_URL } from '../constants/branding';
import { PWAInstallButton } from './PwaWidgets';
import salesHeroImg from '../assets/images/sales_hero_workspace_1796910594512.jpg';
import salesTeamImg from '../assets/images/sales_team_collab_1796910597246.jpg';
import salesMobileImg from '../assets/images/sales_mobile_office_1796910597641.jpg';
import tplExecImg from '../assets/images/tpl_executive_report_1796908543847.jpg';
import tplFinanceImg from '../assets/images/tpl_finance_analytics_1796908543231.jpg';
import tplStrategyImg from '../assets/images/tpl_strategy_meeting_1796908545732.jpg';
import tplRoadmapImg from '../assets/images/tpl_tech_roadmap_1796908540004.jpg';

interface SalesLandingPageProps {
  lang: AppLanguage;
  onChangeLang: (lang: AppLanguage) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  cmsConfig: CmsConfigData;
  initialTrialEmail?: string;
  isSignedIn?: boolean;
  onStartTrial: (email: string, templateId?: string) => void;
  onSubmitTicket: (
    subject: string,
    message: string,
    priority: 'normal' | 'high' | 'urgent'
  ) => Promise<void>;
}

type DemoTabId = 'doc' | 'sheet' | 'slide' | 'automation';
type RoleTabId = 'hr' | 'finance' | 'legal' | 'student';
type PlanCode = 'student_free' | 'basic' | 'pro' | 'enterprise';

function formatVnd(amount: number, isEn: boolean): string {
  if (amount <= 0) return isEn ? '0 VND' : '0 đ';
  return isEn
    ? `${Math.round(amount).toLocaleString('en-US')} VND`
    : `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function EditorialImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-xs font-medium ${className}`}
      >
        <span>{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export const SalesLandingPage: React.FC<SalesLandingPageProps> = ({
  lang,
  onChangeLang,
  darkMode,
  onToggleDarkMode,
  cmsConfig,
  initialTrialEmail = '',
  isSignedIn = false,
  onStartTrial,
  onSubmitTicket,
}) => {
  const isEn = lang === 'en';
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DemoTabId>('doc');
  const [activeRole, setActiveRole] = useState<RoleTabId>('hr');
  const [featureFilter, setFeatureFilter] = useState<'all' | 'drafting' | 'enterprise' | 'local_free' | 'study_sec'>('all');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  // Interactive ROI Calculator State
  const [roiTeamSeats, setRoiTeamSeats] = useState<number>(35);

  // 1-Tap Email Trial State (Hero Inline Bar + Quick Modal)
  const [heroEmail, setHeroEmail] = useState(initialTrialEmail);
  const [heroEmailError, setHeroEmailError] = useState('');
  const [trialModalOpen, setTrialModalOpen] = useState(false);
  const [trialModalEmail, setTrialModalEmail] = useState(initialTrialEmail);
  const [trialModalError, setTrialModalError] = useState('');
  const [pendingTemplateId, setPendingTemplateId] = useState<string | undefined>(undefined);

  // Lead & Order Consultation Form State
  const [selectedPlan, setSelectedPlan] = useState<PlanCode>('pro');
  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [company, setCompany] = useState('');
  const [teamSize, setTeamSize] = useState('10 - 50');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  // Dynamic SEO head synchronization (canonical URL, og:url, document language & localized title)
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = isEn
      ? 'VinaOffice AI – VinaDoc, VinaSheet & VinaSlide Office Suite'
      : 'VinaOffice AI – Bộ Văn Phòng VinaDoc, VinaSheet, VinaSlide';

    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    let ogUrlMeta = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrlMeta) {
      ogUrlMeta = document.createElement('meta');
      ogUrlMeta.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrlMeta);
    }
    ogUrlMeta.setAttribute('content', canonicalUrl);
  }, [lang, isEn]);

  const annualFactor = useMemo(
    () => Math.max(0.5, 1 - (cmsConfig.annualDiscountPct || 20) / 100),
    [cmsConfig.annualDiscountPct]
  );

  // Live ROI calculations (comparing traditional international suite ~260,000 VND/seat/mo vs VinaOffice Pro Annual)
  const roiMetrics = useMemo(() => {
    const legacyMonthlyPerSeat = 260000;
    const vinaProAnnualPerSeat = Math.round((cmsConfig.proPriceMonthly || 49000) * annualFactor);
    const annualLegacyCost = roiTeamSeats * legacyMonthlyPerSeat * 12;
    const annualVinaCost = roiTeamSeats * vinaProAnnualPerSeat * 12;
    const annualSavingsVnd = Math.max(0, annualLegacyCost - annualVinaCost);
    const hoursSavedPerMonth = Math.round(roiTeamSeats * 6.5);
    const savingsPct = Math.round((annualSavingsVnd / Math.max(1, annualLegacyCost)) * 100);
    return {
      vinaProAnnualPerSeat,
      annualLegacyCost,
      annualVinaCost,
      annualSavingsVnd,
      hoursSavedPerMonth,
      savingsPct,
    };
  }, [roiTeamSeats, cmsConfig.proPriceMonthly, annualFactor]);

  // One-tap trigger: if email already provided or signed in -> open instantly; otherwise ask only for email
  const requestOneTapTrial = (templateId?: string) => {
    const readyEmail = heroEmail.trim() || initialTrialEmail.trim();
    if (isSignedIn || isValidEmail(readyEmail)) {
      onStartTrial(readyEmail, templateId);
      return;
    }
    setPendingTemplateId(templateId);
    setTrialModalEmail(readyEmail);
    setTrialModalError('');
    setTrialModalOpen(true);
  };

  const handleHeroTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = heroEmail.trim();
    if (!isValidEmail(cleaned)) {
      setHeroEmailError(
        isEn
          ? 'Please enter a valid email address (e.g. name@company.com or name@edu.vn).'
          : 'Vui lòng nhập địa chỉ email hợp lệ (vd: ten@congty.vn hoặc ten@edu.vn).'
      );
      return;
    }
    setHeroEmailError('');
    onStartTrial(cleaned);
  };

  const handleModalTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trialModalEmail.trim();
    if (!isValidEmail(cleaned)) {
      setTrialModalError(
        isEn
          ? 'Please enter a valid email address to launch your free trial.'
          : 'Vui lòng nhập địa chỉ email hợp lệ để bắt đầu dùng thử.'
      );
      return;
    }
    setTrialModalError('');
    setHeroEmail(cleaned);
    setTrialModalOpen(false);
    onStartTrial(cleaned, pendingTemplateId);
  };

  const demoTabs = useMemo(
    () =>
      isEn
        ? [
            {
              id: 'doc' as const,
              label: 'VinaDoc (Decree 30)',
              eyebrow: 'SMART A4 PAGINATION · SPLIT-SCREEN · VOICE-TO-FORM',
              title: 'Print-ready Decree 30 A4 pagination with Split-Screen, Pre-Flight & Review Checklist',
              description:
                'Draft official letters, bilingual 2-column contracts, or reports formatted to Vietnam Decree 30/2020. Smart auto-pagination keeps signatures, red seals, and QR blocks intact across pages—paired with Split-Screen reference view, Quick Review highlighting, and 0 VND Pre-Flight checks.',
              image: tplExecImg,
              imageAlt: 'VinaDoc executive report with inline charts',
              templateId: 'ws_word_exec_quarterly',
              templateLabel: 'Try Quarterly Report Template',
              points: [
                'Anti-split A4 pagination, Split-Screen Reference (VinaSheet/PDF side-by-side) & 0 VND Pre-Flight Check.',
                'Voice-to-Form (speak 1 sentence → Decree 30 form) & Bilingual 2-Column Contracts (VI ⇄ EN/JA/KO/ZH).',
                '80+ templates, Quick Review action checklist, .docx import/export & 1-click conversion to VinaSlide.',
              ],
            },
            {
              id: 'sheet' as const,
              label: 'VinaSheet & VAT XML/PDF',
              eyebrow: 'ACCOUNTING SPREADSHEETS · BATCH VAT LEDGER · HR CALCULATORS',
              title: 'Batch VAT XML/PDF extraction, 50+ VN formulas & Gross/Net/OT calculators',
              description:
                'Drop e-invoice XML/PDF files to auto-extract tax IDs, flag tax mismatches or duplicate invoice numbers, and export live VinaSheet ledgers. Built-in 0 VND Vietnam Gross ⇄ Net salary, Labor Code 2019 OT, late interest, and workday calculators.',
              image: tplFinanceImg,
              imageAlt: 'VinaSheet cash-flow analysis and spreadsheet',
              templateId: 'ws_excel_cashflow',
              templateLabel: 'Try Cash-Flow Sheet',
              points: [
                'Batch VAT XML/PDF ledger with duplicate detection, tax-rate verification & instant VinaSheet export.',
                '0 VND VN Calculators: Gross ⇄ Net, OT (150%/200%/300%), late-payment interest & holiday workdays.',
                '50+ Vietnamese finance formulas, VND-to-words, live charts & formula-preserving .xlsx export.',
              ],
            },
            {
              id: 'slide' as const,
              label: 'VinaSlide 16:9',
              eyebrow: '1-CLICK DOC/SHEET TO SLIDES & EXECUTIVE DECKS',
              title: 'Turn VinaDoc reports or VinaSheet data into 16:9 slide decks in one click',
              description:
                'Stop nudging text boxes by hand. Automatically transform quarterly reports or financial sheets into structured 16:9 presentations complete with KPI metric cards, speaker notes, and full-screen browser presentation mode.',
              image: tplStrategyImg,
              imageAlt: '16:9 strategy presentation in VinaSlide',
              templateId: 'ws_ppt_pitch',
              templateLabel: 'Try Pitch Deck Template',
              points: [
                '1-Click VinaDoc / VinaSheet → VinaSlide with executive KPI blocks & presenter notes.',
                '5 clean themes: Corporate Navy, Minimal, Emerald, Midnight, and Terracotta.',
                'Export widely compatible .pptx decks or crisp PDF handouts.',
              ],
            },
            {
              id: 'automation' as const,
              label: '20+ Pro & 0đ Tools',
              eyebrow: 'CTRL+K · 0 VND CCCD QR · PDF BINDER · LEGAL AUDIT · WATERMARK LINKS',
              title: 'Complete on-device 0 VND utilities & enterprise compliance in one workspace',
              description:
                'Press Ctrl+K anywhere to launch 20+ tools: 0 VND on-device CCCD chip QR & GPKD OCR, 0 VND PDF Dossier Binder with auto Cover TOC & page numbers, Vietnam Legal Contract Auditor, Smart Industry Bundles, and multi-level approvals with password/watermark share links.',
              image: tplRoadmapImg,
              imageAlt: 'Workflow automation suite in VinaOffice AI',
              templateId: 'ws_word_tech_proposal',
              templateLabel: 'Try Proposal & Roadmap',
              points: [
                '0 VND local execution: Ctrl+K, CCCD QR/OCR, PDF Binder, Pre-Flight Check, Split-Screen & VN Calculators.',
                'Vietnam Legal Contract Auditor, Redline Diff, Smart Industry Bundles (1 form → 4 linked docs) & Mail Merge.',
                'Multi-level approvals, password/expiry watermarked share links, AES-256 vault & Auto VI/EN 3.0x Voice.',
              ],
            },
          ]
        : [
            {
              id: 'doc' as const,
              label: 'VinaDoc chuẩn NĐ 30',
              eyebrow: 'PHÂN TRANG A4 CHỐNG CẮT · 2 MÀN HÌNH · GIỌNG NÓI NĐ 30',
              title: 'Phân trang A4 chuẩn in, chế độ 2 Màn hình đối chiếu & Kiểm tra In 0đ',
              description:
                'Soạn công văn, hợp đồng song ngữ 2 cột hay báo cáo chuẩn Nghị định 30/2020 trong vài phút. Bộ phân trang A4 tự động bảo vệ khối chữ ký, dấu đỏ và mã QR không bị cắt đôi—kết hợp 2 Màn hình song song, Đọc soát highlight và Kiểm tra lỗi trước khi in 0đ.',
              image: tplExecImg,
              imageAlt: 'Giao diện báo cáo quản trị VinaDoc kèm biểu đồ',
              templateId: 'ws_word_exec_quarterly',
              templateLabel: 'Mở thử mẫu Báo cáo Quý',
              points: [
                'Phân trang A4 chuẩn chống cắt chữ ký/dấu đỏ, chế độ 2 Màn hình (VinaSheet/PDF bên cạnh) & Kiểm tra In 0đ.',
                'Điền biểu mẫu bằng Giọng nói (nói 1 câu → ra mẫu NĐ 30) & Dịch Hợp đồng Song ngữ 2 cột (Việt ⇄ Anh/Nhật/Hàn/Trung).',
                '80+ mẫu cài sẵn, Đọc soát gắn thẻ hành động, mở/xuất .docx & chuyển sang VinaSlide trong 1 chạm.',
              ],
            },
            {
              id: 'sheet' as const,
              label: 'VinaSheet & VAT XML/PDF',
              eyebrow: 'BẢNG TÍNH KẾ TOÁN · BẢNG KÊ HÓA ĐƠN VAT · TÍNH GROSS/NET & OT',
              title: 'Quét Hóa đơn VAT XML/PDF, 50+ hàm Việt Nam & Bộ Tính Lương Gross/Net, OT',
              description:
                'Kéo thả hàng loạt hóa đơn điện tử XML/PDF để bóc tách MST, cảnh báo lệch thuế hoặc trùng số hóa đơn rồi xuất thẳng bảng kê VinaSheet. Tích hợp Bộ Tính nhanh 0đ: Lương Gross ⇄ Net, Tăng ca BLLĐ 2019, Lãi chậm trả & Ngày công chuẩn VN.',
              image: tplFinanceImg,
              imageAlt: 'Phân tích dòng tiền và bảng tính VinaSheet',
              templateId: 'ws_excel_cashflow',
              templateLabel: 'Mở thử Bảng Dòng tiền',
              points: [
                'Quét hàng loạt hóa đơn VAT XML/PDF, cảnh báo trùng số/lệch thuế GTGT & xuất bảng kê VinaSheet sống.',
                'Bộ Tính nhanh Văn phòng 0đ: Gross ⇄ Net, OT 150%/200%/300%, lãi phạt chậm trả & ngày công trừ lễ Tết.',
                '50+ hàm tài chính Việt Nam, đổi số ra chữ VNĐ, đồ thị động & xuất .xlsx giữ nguyên công thức.',
              ],
            },
            {
              id: 'slide' as const,
              label: 'VinaSlide 16:9',
              eyebrow: 'BIẾN VINADOC / VINASHEET THÀNH SLIDE 1 CHẠM',
              title: 'Chuyển báo cáo VinaDoc hoặc số liệu VinaSheet sang slide 16:9 đồng bộ',
              description:
                'Không cần căn chỉnh từng khung chữ rời rạc. Tự động biến báo cáo quý hoặc bảng số liệu thành bộ slide 16:9 có thẻ chỉ số KPI, ghi chú diễn giả và trình chiếu toàn màn hình mượt mà ngay trên trình duyệt.',
              image: tplStrategyImg,
              imageAlt: 'Bài thuyết trình chiến lược 16:9 trên VinaSlide',
              templateId: 'ws_ppt_pitch',
              templateLabel: 'Mở thử bộ Pitch Deck',
              points: [
                'Biến VinaDoc / VinaSheet → VinaSlide 1 chạm, tự sinh bố cục KPI & ghi chú thuyết trình.',
                '5 bộ chủ đề màu tinh gọn: Navy Doanh nghiệp, Tối giản, Ngọc lục bảo, Đêm và Đất nung.',
                'Xuất tệp .pptx tương thích rộng rãi hoặc bản trình chiếu PDF sắc nét.',
              ],
            },
            {
              id: 'automation' as const,
              label: '20+ Công cụ Pro & 0đ',
              eyebrow: 'CTRL+K · QUÉT CCCD QR 0Đ · PDF BINDER 0Đ · PHÁP LÝ HĐ · LINK MẬT',
              title: 'Trọn bộ 20+ tiện ích chạy 0đ tại máy & tự động hóa doanh nghiệp toàn diện',
              description:
                'Bấm Ctrl+K ở mọi nơi để gọi nhanh 20+ công cụ: Quét CCCD gắn chip QR & GPKD 0đ tại máy, Đóng gói Hồ sơ PDF Binder 0đ có trang bìa mục lục & đánh số trang liên tục, Trợ lý Pháp lý Hợp đồng VN, Kho mẫu Ngành nghề liên kết và Duyệt nhiều cấp kèm Link Mật Watermark.',
              image: tplRoadmapImg,
              imageAlt: 'Bộ 20+ tiện ích văn phòng tự động trên VinaOffice AI',
              templateId: 'ws_word_tech_proposal',
              templateLabel: 'Mở thử Đề xuất & Lộ trình',
              points: [
                'Chạy 0đ trực tiếp tại máy: Ctrl+K, Quét CCCD QR/OCR, PDF Binder, Kiểm tra In, 2 Màn hình & Tính Gross/OT.',
                'Pháp lý Hợp đồng VN, So sánh Redline, Kho mẫu Ngành nghề (1 form → 4 hồ sơ liên kết) & Trộn thư hàng loạt.',
                'Duyệt nhiều cấp, Link chia sẻ mật khẩu/watermark, két AES-256 & đọc soát Việt - Anh 3,0x.',
              ],
            },
          ],
    [isEn]
  );

  const currentDemo = demoTabs.find((item) => item.id === activeTab) || demoTabs[0];

  // Role-Based Practical Workflows
  const roleWorkflows = useMemo(
    () =>
      isEn
        ? [
            {
              id: 'hr' as RoleTabId,
              label: 'HR & Admin',
              headline: 'Onboard staff, compute Gross/Net/OT, merge 50 contracts & bundle PDFs in minutes.',
              metric: 'Save ~10 hours/week per HR specialist',
              steps: [
                'Scan candidate CCCD chip QR at 0 VND on-device and run Voice-to-Form for instant Decree 30 forms.',
                'Calculate Gross ⇄ Net payroll, Labor Code 2019 OT & workdays, then Smart Mail Merge 50 contracts/payslips.',
                'Attach multi-level digital approvals, red company seal, QR code & bind everything with 0 VND PDF Binder.',
              ],
            },
            {
              id: 'finance' as RoleTabId,
              label: 'Accounting & Finance',
              headline: 'Close VAT XML/PDF ledgers, pack payment dossiers & brief leadership in 1 click.',
              metric: '140+ XML/PDF invoices audited cleanly',
              steps: [
                'Batch-drop VAT XML/PDF invoices to auto-extract tax IDs, flag duplicates/tax errors & export to VinaSheet.',
                'Open VinaSheet side-by-side in Split-Screen while drafting financial reports & calculating late-payment interest.',
                'Bundle invoices + payment requests into 1 numbered PDF Binder (0 VND) and generate a 1-click board email or VinaSlide.',
              ],
            },
            {
              id: 'legal' as RoleTabId,
              label: 'Legal & B2B Sales',
              headline: 'Audit contract risks under Vietnam Law, translate 2-column bilingual & share securely.',
              metric: 'Zero missed clauses or risky terms',
              steps: [
                'Audit contracts with Vietnam Legal Auditor + word-by-word Redline Diff, then tag action items in Quick Review.',
                'Generate 2-column Bilingual Contracts (VI ⇄ EN/JA/KO/ZH) and 3–4 linked Smart Industry Bundle docs from 1 form.',
                'Run 0 VND Pre-Flight Check to scrub blanks/typos and send via Password + Expiry + Watermark Protected Links.',
              ],
            },
            {
              id: 'student' as RoleTabId,
              label: 'Students (0 VND)',
              headline: 'Format theses with APA/IEEE citations, summarize PDFs & study Flashcards free forever.',
              metric: '0 VND lifetime for high school & university students',
              steps: [
                'Format university theses to standard margins, auto-generate APA/IEEE bibliographies & pick from 80+ templates.',
                'Summarize long lecture PDFs, generate interactive study Flashcards & proofread aloud with Auto VI/EN 3.0x Voice.',
                'Merge assignments + cover TOC in 0 VND PDF Binder, work offline (PWA) & export crisp A4 PDF/.docx/.pptx.',
              ],
            },
          ]
        : [
            {
              id: 'hr' as RoleTabId,
              label: 'Hành chính & Nhân sự',
              headline: 'Quét CCCD QR 0đ, tính lương Gross/Net & OT, trộn 50 hợp đồng và đóng gói PDF trong vài phút.',
              metric: 'Tiết kiệm ~10 giờ/tuần cho mỗi chuyên viên HCNS',
              steps: [
                'Quét mã QR CCCD gắn chip 0đ ngay tại máy và nói 1 câu (Voice-to-Form) để ra đơn/giấy đề nghị chuẩn NĐ 30.',
                'Tính nhanh Lương Gross ⇄ Net, tăng ca BLLĐ 2019, ngày công rồi Trộn thư hàng loạt ra 50 Hợp đồng/Phiếu lương A4.',
                'Gắn duyệt nhiều cấp, con dấu tròn đỏ có mã QR xác thực và gộp trọn bộ hồ sơ bằng PDF Binder 0đ.',
              ],
            },
            {
              id: 'finance' as RoleTabId,
              label: 'Kế toán & Tài chính',
              headline: 'Lập bảng kê VAT XML/PDF, đóng gói bộ chứng từ thanh toán & báo cáo sếp trong 1 chạm.',
              metric: 'Kiểm soát 140+ hóa đơn XML/PDF không lệch thuế',
              steps: [
                'Kéo thả hàng loạt hóa đơn VAT XML/PDF để bóc tách MST, cảnh báo lệch thuế/trùng số & xuất thẳng VinaSheet.',
                'Bật chế độ 2 Màn hình mở VinaSheet ngay bên trái VinaDoc để vừa đối chiếu số liệu vừa tính lãi phạt chậm trả.',
                'Gộp Đề nghị thanh toán + Ảnh hóa đơn thành 1 tập PDF Binder có mục lục & đánh số trang, tạo Email/VinaSlide 1 chạm.',
              ],
            },
            {
              id: 'legal' as RoleTabId,
              label: 'Pháp chế & Kinh doanh',
              headline: 'Soi rủi ro hợp đồng theo Luật VN, dàn Song ngữ 2 cột và chia sẻ Link Mật chống lộ dữ liệu.',
              metric: 'Không bỏ sót rủi ro pháp lý & câu chữ sửa đổi',
              steps: [
                'Chạy Trợ lý Pháp lý Hợp đồng VN + So sánh Redline từng từ, gắn thẻ Đọc soát hành động theo từng đoạn bôi đen.',
                'Dịch & Dàn Hợp đồng Song ngữ 2 cột (Việt ⇄ Anh/Nhật/Hàn/Trung) hoặc nhập 1 form sinh trọn bộ 4 hồ sơ ngành nghề.',
                'Chạy Kiểm tra In 0đ (Pre-Flight) quét sạch chỗ trống [...] rồi gửi đối tác qua Link có mật khẩu, hết hạn & Watermark.',
              ],
            },
            {
              id: 'student' as RoleTabId,
              label: 'Học sinh & Sinh viên (0đ)',
              headline: 'Căn lề khóa luận chuẩn, trích dẫn APA/IEEE, tóm tắt PDF & ôn thi Flashcard miễn phí trọn đời.',
              metric: 'Miễn phí 0đ trọn đời cho học sinh & sinh viên',
              steps: [
                'Dùng gói Học tập 0đ căn lề khóa luận chuẩn, tạo danh mục tài liệu tham khảo APA/IEEE & 80+ mẫu tiểu luận/CV ATS.',
                'Tóm tắt bài giảng PDF dài, tạo bộ thẻ Flashcard ôn thi và nghe soát bài bằng giọng Việt - Anh tới 3,0x.',
                'Gộp bài nộp + bìa mục lục bằng PDF Binder 0đ, chạy Offline (PWA) và xuất mượt PDF A4, .docx, .pptx.',
              ],
            },
          ],
    [isEn]
  );

  const currentRole = roleWorkflows.find((r) => r.id === activeRole) || roleWorkflows[0];

  // Full 20+ Feature Directory (Bilingual VI / EN)
  const fullFeatureCatalog = useMemo(
    () =>
      isEn
        ? [
            {
              id: 'ctrl_k',
              category: 'local_free' as const,
              icon: Command,
              badge: '0 VND · On-Device',
              title: 'Global Ctrl + K Command Palette',
              desc: 'Press Ctrl+K anywhere to jump to documents, create files, or launch any of 20+ office utilities instantly.',
            },
            {
              id: 'split_screen',
              category: 'drafting' as const,
              icon: Columns2,
              badge: '0 VND · VinaDoc',
              title: 'Split-Screen Reference Pane',
              desc: 'View a VinaSheet table, another VinaDoc, or an uploaded PDF side-by-side on the left and insert data in 1 click.',
            },
            {
              id: 'voice_form',
              category: 'drafting' as const,
              icon: Mic,
              badge: '0 VND + AI',
              title: 'Voice-to-Form (Decree 30)',
              desc: 'Speak 1 sentence to auto-extract amounts, dates, and departments into formal advances, leave, or proposal forms.',
            },
            {
              id: 'preflight',
              category: 'local_free' as const,
              icon: ShieldCheck,
              badge: '0 VND · On-Device',
              title: 'Pre-Flight Print & Send Check',
              desc: 'Auto-scan unfilled placeholders [...], double spaces, broken fonts, and phone/tax ID formats before printing.',
            },
            {
              id: 'quick_review',
              category: 'drafting' as const,
              icon: CheckSquare,
              badge: '0 VND · VinaDoc',
              title: 'Quick Review Highlight Checklist',
              desc: 'Tag highlighted text (Verify Data, Needs Approval, Legal Check), jump straight to marks, and strip highlights in 1 click.',
            },
            {
              id: 'bilingual',
              category: 'drafting' as const,
              icon: Languages,
              badge: 'AI + 0 VND Split',
              title: 'Bilingual 2-Column Contract Studio',
              desc: 'Translate & align contracts clause-by-clause (VI ⇄ EN / JA / KO / ZH) into print-ready A4 2-column tables.',
            },
            {
              id: 'pdf_binder',
              category: 'local_free' as const,
              icon: FolderArchive,
              badge: '0 VND · Browser PDF',
              title: '0 VND PDF Dossier Binder',
              desc: 'Merge multiple PDFs, invoice images, and VinaDocs locally with an automatic Cover TOC and continuous page numbering.',
            },
            {
              id: 'vn_calc',
              category: 'local_free' as const,
              icon: Calculator,
              badge: '0 VND · Labor Law',
              title: 'VN Office & HR Calculators Hub',
              desc: 'Compute Gross ⇄ Net, PIT, social insurance, Labor Code 2019 OT, late interest & workdays—export to VinaDoc/VinaSheet.',
            },
            {
              id: 'cccd_qr',
              category: 'local_free' as const,
              icon: IdCard,
              badge: '0 VND · QR + OCR',
              title: '0 VND CCCD Chip QR & GPKD OCR',
              desc: 'Decode Vietnam chip ID QR codes and scan business licenses locally on-device with zero API cost.',
            },
            {
              id: 'vat_ledger',
              category: 'enterprise' as const,
              icon: Receipt,
              badge: 'Accounting · XML/PDF',
              title: 'Batch VAT Invoice XML/PDF → VinaSheet',
              desc: 'Parse e-invoice XML/PDF batches, flag duplicate invoice numbers or tax mismatches, and export formula-ready ledgers.',
            },
            {
              id: 'legal_audit',
              category: 'enterprise' as const,
              icon: Scale,
              badge: 'Vietnam Law AI',
              title: 'Vietnam Legal Contract Auditor',
              desc: 'Audit penalty caps, payment terms, and force majeure against Vietnam Civil/Commercial Law with safe rewrite clauses.',
            },
            {
              id: 'doc_to_slide',
              category: 'drafting' as const,
              icon: Presentation,
              badge: '1-Click VinaSlide',
              title: 'Convert VinaDoc / VinaSheet → VinaSlide',
              desc: 'Transform reports or financial tables into structured 16:9 presentation decks with KPI cards and speaker notes.',
            },
            {
              id: 'industry_bundles',
              category: 'enterprise' as const,
              icon: FileStack,
              badge: '6 Industries · NĐ 30',
              title: 'Smart Linked Industry Bundles',
              desc: 'Fill 1 form to generate 3–4 cross-referenced documents (Proposal, Decision, Contract, Acceptance) across 6 sectors.',
            },
            {
              id: 'approval_share',
              category: 'study_sec' as const,
              icon: Lock,
              badge: 'Security · Watermark',
              title: 'Multi-Level Approval & Protected Links',
              desc: 'Sequential sign-off workflows plus password-protected, expiring share links with anti-screenshot watermarks & view logs.',
            },
            {
              id: 'student_suite',
              category: 'study_sec' as const,
              icon: GraduationCap,
              badge: '0 VND · Lifetime',
              title: 'Student Thesis, APA/IEEE & Flashcards',
              desc: 'University thesis auto-formatter, APA/IEEE citation builder, lecture PDF summarizer, and interactive exam Flashcards.',
            },
            {
              id: 'mail_merge',
              category: 'enterprise' as const,
              icon: Layers,
              badge: 'Bulk A4 Output',
              title: 'Smart Mail Merge (VinaSheet → VinaDoc)',
              desc: 'Bulk-generate dozens of personalized contracts, offer letters, or payslips with clean A4 page breaks.',
            },
            {
              id: 'qr_sign',
              category: 'enterprise' as const,
              icon: Stamp,
              badge: 'Anti-Split A4 Block',
              title: 'QR Digital Approval & Red Company Seal',
              desc: 'Hand-drawn canvas signature, vector red company round seal, and deterministic QR verification protected from page splits.',
            },
            {
              id: 'redline_diff',
              category: 'enterprise' as const,
              icon: FileDiff,
              badge: '0 VND · Word Diff',
              title: 'Contract Redline Revision Compare',
              desc: 'Compare two contract versions side-by-side with word-level insertion/deletion highlights before signing.',
            },
            {
              id: 'email_ai',
              category: 'drafting' as const,
              icon: Mail,
              badge: '1-Click Executive',
              title: '1-Click Executive & Bilingual Email AI',
              desc: 'Turn any open VinaDoc report or VinaSheet table into a polished executive, partner, or VI/EN email.',
            },
            {
              id: 'kpi_voice',
              category: 'study_sec' as const,
              icon: Headphones,
              badge: '0.85x – 3.0x · AES-256',
              title: 'KPI Command Hub, 3.0x Voice & AES-256',
              desc: 'Track team KPIs & doc deadlines, proofread aloud with Auto VI/EN voices up to 3.0x (MP3), and lock files with AES-256.',
            },
          ]
        : [
            {
              id: 'ctrl_k',
              category: 'local_free' as const,
              icon: Command,
              badge: '0đ · Tại máy',
              title: 'Thanh lệnh nhanh Ctrl + K toàn hệ thống',
              desc: 'Bấm Ctrl+K ở mọi nơi để tìm tài liệu, tạo VinaDoc/VinaSheet/VinaSlide hoặc gọi ngay 20+ công cụ trong 1 giây.',
            },
            {
              id: 'split_screen',
              category: 'drafting' as const,
              icon: Columns2,
              badge: '0đ · VinaDoc',
              title: 'Chế độ 2 Màn hình Song song (Split-Screen)',
              desc: 'Mở bảng VinaSheet, tài liệu VinaDoc hoặc tệp PDF bên trái để vừa xem số liệu vừa soạn bên phải, chèn nhanh 1 chạm.',
            },
            {
              id: 'voice_form',
              category: 'drafting' as const,
              icon: Mic,
              badge: '0đ + Tùy chọn AI',
              title: 'Điền Biểu mẫu bằng Giọng nói (NĐ 30)',
              desc: 'Nói 1 câu → tự tách số tiền, ngày tháng, lý do, phòng ban ra Giấy tạm ứng, Đơn nghỉ phép hoặc Tờ trình chuẩn NĐ 30.',
            },
            {
              id: 'preflight',
              category: 'local_free' as const,
              icon: ShieldCheck,
              badge: '0đ · Tại máy',
              title: 'Kiểm tra lỗi trước khi Gửi/In (Pre-Flight)',
              desc: 'Tự quét chỗ trống chưa điền [...], khoảng trắng thừa, lệch font, sai định dạng SĐT/MST và tự làm sạch trong 1 chạm.',
            },
            {
              id: 'quick_review',
              category: 'drafting' as const,
              icon: CheckSquare,
              badge: '0đ · VinaDoc',
              title: 'Đọc soát & Ghi chú Hành động theo đoạn',
              desc: 'Bôi đen gắn thẻ (Cần xác nhận số liệu, Chờ sếp duyệt, Rà soát pháp lý), nhảy tới đoạn đánh dấu & gỡ sạch màu khi in.',
            },
            {
              id: 'bilingual',
              category: 'drafting' as const,
              icon: Languages,
              badge: 'AI + Tách 0đ',
              title: 'Dịch & Dàn Hợp đồng Song ngữ 2 cột',
              desc: 'Dịch & căn khớp từng điều khoản Việt ⇄ Anh / Nhật / Hàn / Trung vào bảng 2 cột A4 chuẩn in ấn thương mại.',
            },
            {
              id: 'pdf_binder',
              category: 'local_free' as const,
              icon: FolderArchive,
              badge: '0đ · PDF tại máy',
              title: 'Bộ Đóng gói Hồ sơ PDF — PDF Binder',
              desc: 'Gộp nhiều PDF + Ảnh hóa đơn JPG/PNG + VinaDoc ngay tại máy, tự tạo trang bìa Mục lục & đánh số trang liên tục.',
            },
            {
              id: 'vn_calc',
              category: 'local_free' as const,
              icon: Calculator,
              badge: '0đ · BLLĐ 2019',
              title: 'Bộ Tính nhanh Lương Gross/Net, OT & Ngày công',
              desc: 'Tính BHXH, thuế TNCN, tăng ca 150%/200%/300%, lãi chậm trả & ngày công trừ lễ Tết VN, xuất thẳng VinaDoc/VinaSheet.',
            },
            {
              id: 'cccd_qr',
              category: 'local_free' as const,
              icon: IdCard,
              badge: '0đ · QR + OCR',
              title: 'Quét CCCD gắn chip QR & GPKD 0đ tại máy',
              desc: 'Giải mã trực tiếp mã QR trên thẻ CCCD gắn chip & quét OCR tiếng Việt giấy phép ĐKDN ngay trên trình duyệt, không tốn phí.',
            },
            {
              id: 'vat_ledger',
              category: 'enterprise' as const,
              icon: Receipt,
              badge: 'Kế toán · XML/PDF',
              title: 'Quét Hóa đơn VAT XML/PDF → VinaSheet',
              desc: 'Kéo thả hóa đơn điện tử bóc tách MST, tiền hàng, thuế GTGT, cảnh báo trùng số/lệch thuế & xuất bảng kê VinaSheet.',
            },
            {
              id: 'legal_audit',
              category: 'enterprise' as const,
              icon: Scale,
              badge: 'Pháp chế VN',
              title: 'Trợ lý Pháp lý & Kiểm tra Hợp đồng VN',
              desc: 'Rà soát rủi ro mức phạt vi phạm, thanh toán, bất khả kháng theo Luật Thương mại/Dân sự VN & gợi ý điều khoản an toàn.',
            },
            {
              id: 'doc_to_slide',
              category: 'drafting' as const,
              icon: Presentation,
              badge: '1 chạm VinaSlide',
              title: 'Biến VinaDoc / VinaSheet → VinaSlide 16:9',
              desc: 'Chuyển báo cáo hoặc bảng số liệu thành bộ slide thuyết trình chuyên nghiệp kèm thẻ KPI & ghi chú diễn giả.',
            },
            {
              id: 'industry_bundles',
              category: 'enterprise' as const,
              icon: FileStack,
              badge: '6 Ngành · NĐ 30',
              title: 'Kho Mẫu Ngành nghề & NĐ 30 Liên kết',
              desc: 'Nhập 1 biểu mẫu sinh trọn bộ 3–4 hồ sơ đồng bộ (Tờ trình + Quyết định + Hợp đồng + Nghiệm thu) cho 6 ngành nghề.',
            },
            {
              id: 'approval_share',
              category: 'study_sec' as const,
              icon: Lock,
              badge: 'Bảo mật · Watermark',
              title: 'Duyệt Nhiều cấp & Link Mật Watermark',
              desc: 'Luồng ký duyệt tuần tự nhiều cấp, chia sẻ link đối tác có mật khẩu/hạn xem, watermark chéo & nhật ký truy cập.',
            },
            {
              id: 'student_suite',
              category: 'study_sec' as const,
              icon: GraduationCap,
              badge: '0đ · Trọn đời',
              title: 'Học tập, Khóa luận APA/IEEE & Flashcard',
              desc: 'Căn lề khóa luận chuẩn đại học, trích dẫn APA/IEEE, tóm tắt bài giảng PDF & tạo thẻ Flashcard ôn thi hoàn toàn miễn phí.',
            },
            {
              id: 'mail_merge',
              category: 'enterprise' as const,
              icon: Layers,
              badge: 'Xuất A4 hàng loạt',
              title: 'Trộn thư Hàng loạt (VinaSheet → VinaDoc)',
              desc: 'Xuất hàng chục Hợp đồng lao động, Thư mời nhận việc hoặc Phiếu lương từ danh sách VinaSheet phân trang chuẩn A4.',
            },
            {
              id: 'qr_sign',
              category: 'enterprise' as const,
              icon: Stamp,
              badge: 'A4 Chống cắt trang',
              title: 'Ký duyệt nội bộ, Dấu tròn đỏ & Mã QR',
              desc: 'Ký tay trên màn hình, đóng dấu tròn đỏ công ty dạng vector kèm mã QR xác thực — luôn giữ nguyên khối không bị cắt trang.',
            },
            {
              id: 'redline_diff',
              category: 'enterprise' as const,
              icon: FileDiff,
              badge: '0đ · So sánh từ',
              title: 'So sánh 2 phiên bản Hợp đồng (Redline)',
              desc: 'Đối chiếu bản gốc và bản đối tác chỉnh sửa, tô màu từng từ thêm/xóa rõ ràng trước khi trình ký.',
            },
            {
              id: 'email_ai',
              category: 'drafting' as const,
              icon: Mail,
              badge: 'Email 1 chạm',
              title: 'Trợ lý Email Công việc & Song ngữ 1 chạm',
              desc: 'Chuyển nhanh báo cáo VinaDoc hoặc bảng VinaSheet đang mở thành email gửi Ban Giám đốc, khách hàng hoặc song ngữ.',
            },
            {
              id: 'kpi_voice',
              category: 'study_sec' as const,
              icon: Headphones,
              badge: '0,85x – 3,0x · AES-256',
              title: 'Trung tâm KPI, Đọc 3,0x MP3 & Két AES-256',
              desc: 'Quản trị KPI phòng ban gắn Radar nhắc hạn, nghe soát giọng Việt - Anh tới 3,0x (tải MP3) & mã hóa văn bản mật AES-256.',
            },
          ],
    [isEn]
  );

  const visibleFeatures = useMemo(
    () =>
      featureFilter === 'all'
        ? fullFeatureCatalog
        : fullFeatureCatalog.filter((item) => item.category === featureFilter),
    [fullFeatureCatalog, featureFilter]
  );

  const pricingPlans = useMemo(() => {
    const calcPrice = (monthly: number) =>
      billingCycle === 'annual' ? Math.round(monthly * annualFactor) : monthly;

    if (isEn) {
      return [
        {
          id: 'student_free' as PlanCode,
          name: 'Students',
          subtitle: 'Free forever exclusively for high school and university students for coursework and theses.',
          monthlyBase: cmsConfig.studentPriceMonthly,
          price: calcPrice(cmsConfig.studentPriceMonthly),
          unit: '/ lifetime',
          featured: false,
          ctaLabel: 'Start Free (0 VND)',
          features: [
            'VinaDoc A4/A5, VinaSheet & VinaSlide 16:9 + Ctrl+K',
            'Thesis formatter, APA/IEEE citations, PDF summary & Flashcards',
            '0 VND PDF Binder, Pre-Flight Check, Split-Screen & CCCD QR',
            'Auto VI/EN Read Aloud up to 3.0x & Offline PWA',
          ],
        },
        {
          id: 'basic' as PlanCode,
          name: 'Basic',
          subtitle: 'Built for office staff, professionals, and independent consultants.',
          monthlyBase: cmsConfig.basicPriceMonthly,
          price: calcPrice(cmsConfig.basicPriceMonthly),
          unit: '/ user / month',
          featured: false,
          ctaLabel: 'Choose Basic',
          features: [
            'Everything in the Students plan + unlimited cloud sync',
            'VN Gross/Net, OT 2019, Late Interest & Workday Calculators',
            'Quick Review Checklist, Voice-to-Form & .docx/.xlsx/.pptx',
            '30-day version history & instant document restore',
          ],
        },
        {
          id: 'pro' as PlanCode,
          name: 'Pro',
          subtitle: 'All 20+ AI & Pro tools for team leads, HR, legal, and accounting.',
          monthlyBase: cmsConfig.proPriceMonthly,
          price: calcPrice(cmsConfig.proPriceMonthly),
          unit: '/ user / month',
          featured: true,
          ctaLabel: 'Get Pro Plan',
          features: [
            'Batch VAT XML/PDF → VinaSheet, Mail Merge & Redline Diff',
            'Vietnam Legal Contract Auditor & Bilingual 2-Column Contracts',
            '1-Click VinaDoc/VinaSheet → VinaSlide & Smart Industry Bundles',
            'Executive Email AI, QR Approval Seal & MP3 voice export',
          ],
        },
        {
          id: 'enterprise' as PlanCode,
          name: 'Enterprise',
          subtitle: 'Multi-level approvals, watermarked links, centralized admin & VAT invoicing.',
          monthlyBase: cmsConfig.enterprisePriceMonthly,
          price: calcPrice(cmsConfig.enterprisePriceMonthly),
          unit: '/ user / month',
          featured: false,
          ctaLabel: 'Request Enterprise Quote',
          features: [
            'Multi-level approvals, Password/Expiry Watermark Share Links',
            'AES-256 encrypted vault & full access/view audit logs',
            'Department RBAC, Office Command Hub & custom Admin CMS',
            'Official VAT invoicing & dedicated solution engineer',
          ],
        },
      ];
    }

    return [
      {
        id: 'student_free' as PlanCode,
        name: 'Học sinh & Sinh viên',
        subtitle: 'Miễn phí trọn đời dành riêng cho học sinh, sinh viên làm bài tập, đồ án và luận văn.',
        monthlyBase: cmsConfig.studentPriceMonthly,
        price: calcPrice(cmsConfig.studentPriceMonthly),
        unit: '/ trọn đời',
        featured: false,
        ctaLabel: 'Dùng miễn phí 0đ',
        features: [
          'VinaDoc A4/A5, VinaSheet & VinaSlide 16:9 + Lệnh nhanh Ctrl+K',
          'Căn lề Khóa luận chuẩn, trích dẫn APA/IEEE, tóm tắt PDF & Flashcard',
          'PDF Binder 0đ, Kiểm tra In, 2 Màn hình & Quét CCCD QR 0đ',
          'Đọc to tự nhận diện Việt/Anh tới 3,0x & chạy Offline PWA',
        ],
      },
      {
        id: 'basic' as PlanCode,
        name: 'Cơ bản',
        subtitle: 'Dành cho nhân viên văn phòng, cá nhân đi làm và người làm việc tự do.',
        monthlyBase: cmsConfig.basicPriceMonthly,
        price: calcPrice(cmsConfig.basicPriceMonthly),
        unit: '/ người / tháng',
        featured: false,
        ctaLabel: 'Chọn gói Cơ bản',
        features: [
          'Mọi tính năng gói HS-SV + đồng bộ đám mây đa thiết bị không giới hạn',
          'Bộ Tính Gross/Net, Tăng ca BLLĐ 2019, Lãi chậm trả & Ngày công',
          'Đọc soát highlight, Biểu mẫu Giọng nói NĐ 30 & xuất .docx/.xlsx/.pptx',
          'Lịch sử phiên bản & khôi phục văn bản 30 ngày',
        ],
      },
      {
        id: 'pro' as PlanCode,
        name: 'Chuyên nghiệp Pro',
        subtitle: 'Trọn bộ 20+ Công cụ Văn phòng & AI tự động cho trưởng nhóm, kế toán, pháp chế, HCNS.',
        monthlyBase: cmsConfig.proPriceMonthly,
        price: calcPrice(cmsConfig.proPriceMonthly),
        unit: '/ người / tháng',
        featured: true,
        ctaLabel: 'Đăng ký gói Pro',
        features: [
          'Quét Hóa đơn VAT XML/PDF → VinaSheet, Trộn thư & So sánh Redline',
          'Trợ lý Pháp lý Hợp đồng VN & Dịch Hợp đồng Song ngữ 2 cột',
          'Biến VinaDoc/VinaSheet → VinaSlide 1 chạm & Kho Mẫu Ngành nghề NĐ 30',
          'Email AI 1 chạm, Ký duyệt dấu đỏ QR & xuất giọng đọc MP3',
        ],
      },
      {
        id: 'enterprise' as PlanCode,
        name: 'Doanh nghiệp',
        subtitle: 'Duyệt nhiều cấp, Link Mật Watermark, quản trị tập trung và xuất hóa đơn VAT.',
        monthlyBase: cmsConfig.enterprisePriceMonthly,
        price: calcPrice(cmsConfig.enterprisePriceMonthly),
        unit: '/ người / tháng',
        featured: false,
        ctaLabel: 'Nhận báo giá doanh nghiệp',
        features: [
          'Duyệt tuần tự nhiều cấp & Link đối tác mật khẩu/hết hạn/Watermark',
          'Két bảo mật AES-256 & nhật ký kiểm toán truy cập/lượt xem',
          'Phân quyền phòng ban, Trung tâm KPI & Admin CMS riêng',
          'Xuất hóa đơn GTGT đầy đủ & kỹ sư hỗ trợ riêng',
        ],
      },
    ];
  }, [annualFactor, billingCycle, cmsConfig, isEn]);

  const comparisonRows = useMemo(
    () =>
      isEn
        ? [
            {
              criteria: 'Vietnam official Decree 30/2020 & Smart A4 pagination',
              vinaOffice: 'Built-in margins, 80+ templates, 6 Industry Bundles & anti-split signature/seal pagination',
              traditional: 'Manual margin setup, scattered templates & broken signature blocks across pages',
            },
            {
              criteria: '0 VND on-device CCCD chip QR, PDF Binder & Pre-Flight Check',
              vinaOffice: 'Runs 100% locally in browser at 0 VND: CCCD QR/OCR, PDF merge + Cover TOC & Pre-Flight scrub',
              traditional: 'Requires paid third-party PDF editors, OCR apps, and manual proofreading',
            },
            {
              criteria: 'Accounting VAT XML/PDF & VN HR Calculators (Gross/Net, OT)',
              vinaOffice: 'Batch XML/PDF VAT audit into VinaSheet + built-in Gross/Net, OT 2019 & workday calculators',
              traditional: 'Manual line-by-line entry and maintaining brittle external tax/salary spreadsheets',
            },
            {
              criteria: 'Vietnam Legal Audit, Bilingual 2-Col Contracts & Redline Diff',
              vinaOffice: 'AI Vietnam Law risk check, VI ⇄ EN/JA/KO/ZH 2-column tables & word-level Redline built in',
              traditional: 'Manual legal review and painful 2-column table alignment by hand',
            },
            {
              criteria: 'Fast drafting: Ctrl+K, Split-Screen, Voice-to-Form & Review List',
              vinaOffice: 'Press Ctrl+K anywhere, open VinaSheet/PDF side-by-side, speak 1 sentence → Decree 30 form',
              traditional: 'Alt-tabbing between windows with no built-in Vietnamese voice form drafting',
            },
            {
              criteria: 'Multi-level approvals, QR seals & Watermark Protected Links',
              vinaOffice: 'Sequential approvals, vector red seal + QR, password/expiry links with view audit logs',
              traditional: 'Expensive separate e-sign & VDR security subscriptions',
            },
            {
              criteria: 'Students: Thesis APA/IEEE, Flashcards & Auto VI/EN 3.0x Voice',
              vinaOffice: '0 VND lifetime plan with thesis margins, APA/IEEE citations, PDF summary & 3.0x audio',
              traditional: 'Paid student licenses without Vietnamese thesis or audio proofreading tools',
            },
            {
              criteria: 'Annual licensing cost for a 35-person team',
              vinaOffice: 'Save ~80% per year; runs instantly on browser & lightweight offline PWA',
              traditional: 'High USD-denominated subscriptions & multi-gigabyte desktop installers',
            },
          ]
        : [
            {
              criteria: 'Chuẩn Nghị định 30/2020 & Phân trang A4 chống cắt khối ký',
              vinaOffice: 'Cài sẵn 80+ mẫu, 6 Bộ Ngành nghề liên kết & tự bảo vệ chữ ký, dấu đỏ, QR không bị cắt trang',
              traditional: 'Tự căn lề thủ công, hay bị cắt đôi phần chữ ký/con dấu khi in ấn',
            },
            {
              criteria: 'Quét CCCD QR chip, Đóng gói PDF Binder & Kiểm tra In (0đ tại máy)',
              vinaOffice: 'Chạy 100% tại trình duyệt 0đ: đọc QR CCCD, gộp PDF có bìa Mục lục & quét lỗi chỗ trống',
              traditional: 'Phải mua thêm phần mềm ghép PDF, OCR rời hoặc kiểm tra thủ công từng trang',
            },
            {
              criteria: 'Hóa đơn VAT XML/PDF & Bộ Tính Lương Gross/Net, OT BLLĐ 2019',
              vinaOffice: 'Kéo thả VAT XML/PDF cảnh báo lệch/trùng vào VinaSheet + bộ tính Gross/Net, OT, ngày công 0đ',
              traditional: 'Nhập tay từng dòng hóa đơn và tự duy trì bảng tính thuế/lương dễ sai công thức',
            },
            {
              criteria: 'Pháp lý Hợp đồng VN, Song ngữ 2 cột & So sánh Redline',
              vinaOffice: 'Soi rủi ro theo Luật VN, dàn Song ngữ 2 cột (Anh/Nhật/Hàn/Trung) & Redline từng từ ngay trong app',
              traditional: 'Đọc soát thủ công và mất hàng giờ căn chỉnh bảng hợp đồng 2 cột',
            },
            {
              criteria: 'Soạn nhanh: Ctrl+K, 2 Màn hình, Giọng nói NĐ 30 & Đọc soát',
              vinaOffice: 'Bấm Ctrl+K gọi mọi lệnh, mở VinaSheet/PDF song song bên cạnh, nói 1 câu ra văn bản NĐ 30',
              traditional: 'Chuyển qua lại nhiều cửa sổ, không hỗ trợ nói câu tiếng Việt tự điền biểu mẫu',
            },
            {
              criteria: 'Duyệt nhiều cấp, Dấu tròn đỏ QR & Link Mật Watermark',
              vinaOffice: 'Luồng duyệt tuần tự, đóng dấu đỏ vector + QR, chia sẻ link mật khẩu/hết hạn kèm nhật ký xem',
              traditional: 'Tốn thêm chi phí mua rời phần mềm ký duyệt và giải pháp chống lộ tài liệu',
            },
            {
              criteria: 'Sinh viên: Khóa luận APA/IEEE, Flashcard & Đọc Việt - Anh 3,0x',
              vinaOffice: 'Miễn phí 0đ trọn đời gồm căn lề khóa luận, trích dẫn APA/IEEE, tóm tắt PDF & giọng đọc 3,0x',
              traditional: 'Thu phí bản quyền, thiếu công cụ trích dẫn/khóa luận và giọng đọc tiếng Việt tự nhiên',
            },
            {
              criteria: 'Chi phí bản quyền cho đội ngũ 35 nhân sự',
              vinaOffice: 'Tiết kiệm ~80%/năm; chạy ngay trên trình duyệt & cài đặt PWA ngoại tuyến nhẹ máy',
              traditional: 'Thuê bao ngoại tệ cao theo từng máy và bộ cài nặng nhiều GB',
            },
          ],
    [isEn]
  );

  const testimonials = useMemo(
    () =>
      isEn
        ? [
            {
              quote:
                'Our admin team used to spend nearly two hours checking Decree 30 margins and typing weekly meeting minutes. With VinaOffice AI, VinaDoc auto-fills our company details, merges onboarding contracts, and attaches QR approval seals in under 15 minutes.',
              author: 'Nguyen Thi Lan Phuong',
              role: 'Head of HR & Administration',
              org: 'Nam Viet Logistics JSC · Ho Chi Minh City',
              metric: '82% faster contracts, approvals & meeting minutes',
            },
            {
              quote:
                'Scanning incoming invoices straight into a formula-ready VinaSheet VAT ledger made quarter-end closing dramatically lighter. Even new hires produce compliant payroll sheets on day one.',
              author: 'Tran Hoang Quoc Bao',
              role: 'Chief Accountant',
              org: 'Minh Khang Construction Group · Hanoi',
              metric: '140+ invoices/month processed with zero entry errors',
            },
            {
              quote:
                'I used the 0 VND Students plan and 2.5x Cloud Read Aloud to proofread my 90-page bilingual Vietnamese-English thesis. It switched naturally between Vietnamese and English sentences and caught repetitive phrasing immediately.',
              author: 'Le Minh Khoi',
              role: 'Final-Year Finance Student',
              org: 'University of Economics Ho Chi Minh City',
              metric: '90-page bilingual thesis formatted to spec',
            },
          ]
        : [
            {
              quote:
                'Trước đây phòng hành chính mất gần 2 tiếng để rà soát thể thức công văn và soạn hợp đồng nhân sự mới. Từ khi chuyển sang VinaOffice AI, biểu mẫu VinaDoc tự điền sẵn thông tin công ty, trộn hợp đồng hàng loạt và gắn dấu QR duyệt nội bộ chỉ mất chưa đầy 15 phút.',
              author: 'Nguyễn Thị Lan Phương',
              role: 'Trưởng phòng Hành chính Nhân sự',
              org: 'Công ty Cổ phần Logistics Nam Việt · TP.HCM',
              metric: 'Giảm 82% thời gian lập hợp đồng, duyệt nội bộ & biên bản',
            },
            {
              quote:
                'Tính năng quét hóa đơn đầu vào ra thẳng bảng kê VinaSheet có công thức cộng VAT giúp kỳ quyết toán cuối quý nhẹ hẳn. Nhân viên mới vào cũng làm đúng chuẩn bảng lương ngay trong ngày đầu.',
              author: 'Trần Hoàng Quốc Bảo',
              role: 'Kế toán trưởng',
              org: 'Tập đoàn Xây dựng Minh Khang · Hà Nội',
              metric: 'Xử lý 140+ hóa đơn/tháng không sai lệch số liệu',
            },
            {
              quote:
                'Mình dùng gói Học sinh & Sinh viên 0đ cùng chế độ đọc to tốc độ 2,5x để soát lại 90 trang khóa luận song ngữ Việt - Anh trước khi nộp. Tự chuyển giọng tiếng Việt và tiếng Anh rất chuẩn, phát hiện ngay các lỗi lặp từ.',
              author: 'Lê Minh Khôi',
              role: 'Sinh viên năm cuối ngành Tài chính',
              org: 'Đại học Kinh tế TP. Hồ Chí Minh',
              metric: 'Hoàn thiện khóa luận 90 trang đúng chuẩn trình bày',
            },
          ],
    [isEn]
  );

  const faqs = useMemo(
    () =>
      isEn
        ? [
            {
              q: 'How fast can I try VinaOffice AI?',
              a: 'Just enter your email address and click "1-Tap Free Trial" at the top of the page to launch VinaDoc, VinaSheet, VinaSlide, and all 20+ office tools immediately—no credit card or installer required.',
            },
            {
              q: 'Which office tools run 100% on-device at 0 VND?',
              a: 'Ctrl+K Command Palette, Split-Screen Reference Pane, Quick Review Checklist, Pre-Flight Print Check, CCCD chip QR & local Vietnamese OCR, PDF Dossier Binder (merge + Cover TOC + page numbers), VN Gross/Net/OT/Workday Calculators, Contract Redline Diff, and Student Thesis/APA-IEEE/Flashcards all execute locally right in your browser at zero cost.',
            },
            {
              q: 'Are files compatible with other office suites?',
              a: 'Yes. You can import and export standard .docx, .xlsx, .pptx, and print-ready A4/A5 PDF files while preserving spreadsheet formulas, tables, and anti-split signature/seal page layouts.',
            },
            {
              q: 'Who qualifies for the 0 VND lifetime plan?',
              a: 'The 0 VND lifetime plan is exclusively reserved for Students (high school and university) for assignments, theses (APA/IEEE), and flashcards. Professionals and companies can start with Basic from 19,000 VND/month.',
            },
            {
              q: 'Do company plans include official Vietnam VAT invoices?',
              a: 'Yes. All annual Basic, Pro, and Enterprise subscriptions include e-contracts and full VAT invoices compliant with Vietnamese tax regulations.',
            },
            {
              q: 'Is our company data secure and available offline?',
              a: 'VinaOffice AI supports local storage, installable offline PWA mode, password/expiry watermarked share links, an AES-256 encrypted vault for confidential documents, and role-based permissions aligned with Decree 13/2023/ND-CP.',
            },
          ]
        : [
            {
              q: 'Tôi có thể dùng thử phần mềm nhanh như thế nào?',
              a: 'Chỉ cần nhập địa chỉ email của bạn và bấm "Dùng thử 1 chạm" ngay đầu trang để mở trọn bộ VinaDoc, VinaSheet, VinaSlide cùng 20+ tiện ích văn phòng mà không cần thẻ tín dụng hay cài đặt.',
            },
            {
              q: 'Những tiện ích nào chạy 0đ ngay tại máy mà không tốn phí AI?',
              a: 'Thanh lệnh nhanh Ctrl+K, 2 Màn hình đối chiếu, Đọc soát highlight, Kiểm tra lỗi trước khi in (Pre-Flight), Quét QR CCCD gắn chip & OCR nội bộ, Bộ Đóng gói Hồ sơ PDF Binder (gộp PDF + ảnh + bìa mục lục + đánh số trang), Bộ Tính Lương Gross/Net & OT BLLĐ 2019, So sánh Redline và Gói Khóa luận APA/IEEE/Flashcard đều chạy hoàn toàn tại trình duyệt với chi phí 0đ.',
            },
            {
              q: 'Tệp tạo trên VinaOffice AI có mở được bằng các bộ văn phòng khác không?',
              a: 'Hoàn toàn tương thích. Bạn có thể nhập và xuất trực tiếp các định dạng phổ biến .docx, .xlsx, .pptx và PDF chuẩn in ấn A4/A5 chống cắt đôi chữ ký/dấu đỏ, giữ nguyên công thức bảng tính và bố cục trang.',
            },
            {
              q: 'Gói 0đ áp dụng cho đối tượng nào?',
              a: 'Gói 0đ trọn đời được tài trợ riêng cho Học sinh và Sinh viên dùng phục vụ học tập, làm tiểu luận, đồ án, khóa luận chuẩn APA/IEEE và Flashcard. Nhân viên văn phòng và doanh nghiệp có thể chọn gói Cơ bản chỉ từ 19.000đ/tháng.',
            },
            {
              q: 'Công ty tôi mua gói Doanh nghiệp có được xuất hóa đơn VAT không?',
              a: 'Có. Mọi đơn hàng gói Cơ bản, Pro và Doanh nghiệp theo năm đều được cung cấp hợp đồng điện tử và hóa đơn giá trị gia tăng (VAT) đầy đủ theo quy định tại Việt Nam.',
            },
            {
              q: 'Dữ liệu tài liệu nội bộ của công ty có được bảo mật và chạy Offline không?',
              a: 'VinaOffice AI hỗ trợ lưu cục bộ, cài ứng dụng chạy Offline (PWA), chia sẻ Link Mật có mật khẩu/hết hạn/Watermark, két bảo mật mã hóa AES-256 cho văn bản mật và phân quyền theo tài khoản, tuân thủ Nghị định 13/2023/NĐ-CP.',
            },
          ],
    [isEn]
  );

  const handleSelectPlan = (planId: PlanCode) => {
    if (planId === 'student_free') {
      requestOneTapTrial();
      return;
    }
    setSelectedPlan(planId);
    setSubmittedRef(null);
    const el = document.getElementById('tu-van');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleApplyRoiToQuote = () => {
    setSelectedPlan(roiTeamSeats >= 100 ? 'enterprise' : 'pro');
    setTeamSize(roiTeamSeats <= 10 ? '2 - 10' : roiTeamSeats <= 50 ? '10 - 50' : roiTeamSeats <= 200 ? '50 - 200' : '200+');
    setNote(
      isEn
        ? `Requesting quote for ${roiTeamSeats} seats (estimated annual savings: ${formatVnd(roiMetrics.annualSavingsVnd, true)}).`
        : `Cần báo giá chi tiết cho ${roiTeamSeats} tài khoản (ước tính tiết kiệm ${formatVnd(roiMetrics.annualSavingsVnd, false)}/năm) kèm hóa đơn VAT.`
    );
    const el = document.getElementById('tu-van');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopySalesUrl = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'landing');
      await navigator.clipboard.writeText(url.toString());
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2600);
    } catch {
      setCopiedShareLink(false);
    }
  };

  const handleConsultationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!fullName.trim() || !contact.trim()) {
      setFormError(
        isEn
          ? 'Please enter your name and phone number or email so our team can reach out.'
          : 'Vui lòng nhập họ tên và số điện thoại hoặc email để đội ngũ liên hệ.'
      );
      return;
    }

    const planName = pricingPlans.find((p) => p.id === selectedPlan)?.name || selectedPlan;
    const cycleLabel =
      billingCycle === 'annual'
        ? isEn
          ? `Annual (-${cmsConfig.annualDiscountPct}%)`
          : `Thanh toán năm (-${cmsConfig.annualDiscountPct}%)`
        : isEn
        ? 'Monthly'
        : 'Thanh toán tháng';
    const refCode = `VO-${Date.now().toString().slice(-5)}`;

    setSubmitting(true);
    try {
      await onSubmitTicket(
        `[${isEn ? 'Sales Inquiry' : 'Tư vấn mua hàng'} · ${planName}] ${fullName.trim()}`,
        [
          `${isEn ? 'Ref' : 'Mã yêu cầu'}: ${refCode}`,
          `${isEn ? 'Customer' : 'Khách hàng'}: ${fullName.trim()}`,
          `${isEn ? 'Contact' : 'Liên hệ'}: ${contact.trim()}`,
          `${isEn ? 'Organization' : 'Đơn vị'}: ${company.trim() || (isEn ? 'Not specified' : 'Chưa khai báo')}`,
          `${isEn ? 'Team Size' : 'Quy mô'}: ${teamSize}`,
          `${isEn ? 'Plan' : 'Gói quan tâm'}: ${planName} (${cycleLabel})`,
          `${isEn ? 'Notes' : 'Ghi chú'}: ${note.trim() || (isEn ? 'Requesting quote & activation guidance.' : 'Cần tư vấn kích hoạt và báo giá chi tiết.')}`,
        ].join('\n'),
        selectedPlan === 'enterprise' ? 'urgent' : 'high'
      );
      setSubmittedRef(refCode);
      setFullName('');
      setContact('');
      setCompany('');
      setNote('');
    } catch {
      setFormError(
        isEn
          ? 'Unable to send request right now. Please try again or call our hotline directly.'
          : 'Không thể gửi yêu cầu lúc này. Vui lòng thử lại hoặc gọi trực tiếp hotline.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const navItems = isEn
    ? [
        { href: '#tinh-nang', label: 'Suite' },
        { href: '#tu-dong-hoa', label: 'Pro Tools' },
        { href: '#so-sanh', label: 'Compare' },
        { href: '#bang-gia', label: 'Pricing' },
        { href: '#tu-van', label: 'Contact' },
      ]
    : [
        { href: '#tinh-nang', label: 'Tính năng' },
        { href: '#tu-dong-hoa', label: 'Tiện ích Pro' },
        { href: '#so-sanh', label: 'So sánh' },
        { href: '#bang-gia', label: 'Bảng giá' },
        { href: '#tu-van', label: 'Tư vấn' },
      ];

  const proofStats = isEn
    ? [
        { value: '20+ Tools', label: 'Integrated AI & 0 VND on-device office utilities' },
        { value: '80+ Templates', label: 'Decree 30, 6 Industry Bundles & SVG chart layouts' },
        { value: '0.85x – 3.0x', label: 'Auto VI/EN Studio Voice & Voice-to-Form NĐ 30' },
        { value: '0 VND', label: 'Lifetime free for Students + local OCR, PDF & HR Calc' },
      ]
    : [
        { value: '20+ Công cụ', label: 'Tiện ích AI & công cụ văn phòng chạy 0đ tại máy' },
        { value: '80+ Biểu mẫu', label: 'Chuẩn NĐ 30, 6 Bộ Ngành nghề & biểu đồ SVG' },
        { value: '0,85x – 3,0x', label: 'Đọc giọng Việt - Anh tự động & Giọng nói NĐ 30' },
        { value: '0 đ', label: 'Miễn phí trọn đời cho HS-SV + OCR, PDF Binder & Tính lương' },
      ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased selection:bg-blue-600/15 selection:text-blue-900 dark:selection:text-blue-200">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-14 bg-[#FAF9F6]/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#dau-trang"
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap"
          >
            <img
              src={BRAND_LOGO_URL}
              alt="VinaOffice AI"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-cover ring-1 ring-slate-200/90 dark:ring-slate-700 shrink-0"
            />
            <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
              VinaOffice AI
            </span>
          </a>

          {/* Zone 2: Single-line Text Navigation Links */}
          <nav
            className="hidden md:flex items-center gap-7"
            aria-label={isEn ? 'Landing navigation' : 'Điều hướng trang giới thiệu'}
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline-offset-8 hover:underline decoration-blue-600/70 transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Language Switcher + Single Primary CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-[11px] font-semibold"
              role="group"
              aria-label={isEn ? 'Switch language' : 'Chuyển ngôn ngữ'}
            >
              <button
                type="button"
                onClick={() => onChangeLang('vi')}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
                  lang === 'vi'
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <div className="hidden sm:block">
              <PWAInstallButton lang={lang} variant="landing" />
            </div>

            <button
              type="button"
              onClick={() => requestOneTapTrial()}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
            >
              <span>{isEn ? 'Try Free' : 'Dùng thử ngay'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              aria-label={isEn ? 'Open menu' : 'Mở trình đơn'}
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Anchor Dropdown */}
        {mobileNavOpen && (
          <div className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-950 px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="block py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400"
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* Hero Section: Asymmetric Editorial Split + 1-Tap Email Trial Bar */}
      <section id="dau-trang" className="pt-10 sm:pt-14 pb-12 sm:pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-6 py-1">
              <div className="space-y-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">
                  {isEn
                    ? 'VinaDoc NĐ 30 · VinaSheet · VinaSlide 16:9 · 20+ Office & 0 VND Tools'
                    : 'VinaDoc NĐ 30 · VinaSheet · VinaSlide 16:9 · 20+ Tiện ích Văn phòng & 0đ'}
                </p>
                <h1 className="text-[clamp(2.15rem,4vw,3.5rem)] font-extrabold tracking-[-0.03em] leading-[1.08] text-slate-900 dark:text-white [text-wrap:balance]">
                  {isEn
                    ? 'The complete office suite engineered for modern Vietnamese teams.'
                    : 'Bộ phần mềm văn phòng toàn diện thiết kế riêng cho người Việt.'}
                </h1>
                <p className="text-base sm:text-[17px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                  {isEn
                    ? 'Draft anti-split A4 Decree 30 docs with Split-Screen & Voice-to-Form, audit contracts under Vietnam Law, build 2-column bilingual tables, scan CCCD QR & VAT XML/PDF, bundle PDFs, and calculate Gross/Net & OT at 0 VND — right in your browser.'
                    : 'Soạn VinaDoc A4 chuẩn Nghị định 30 chống cắt chữ ký, 2 Màn hình & Giọng nói NĐ 30, soi pháp lý & dàn Hợp đồng Song ngữ 2 cột, quét CCCD QR 0đ & hóa đơn VAT XML/PDF, đóng gói PDF Binder và tính Lương Gross/Net, OT — chạy mượt ngay trên trình duyệt.'}
                </p>
              </div>

              {/* 1-Tap Email Trial Form */}
              <div className="space-y-4">
                <form
                  onSubmit={handleHeroTrialSubmit}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 max-w-xl"
                >
                  <div className="relative flex-1">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={heroEmail}
                      onChange={(e) => {
                        setHeroEmail(e.target.value);
                        if (heroEmailError) setHeroEmailError('');
                      }}
                      placeholder={
                        isEn
                          ? 'Enter your email for a 1-tap free trial...'
                          : 'Nhập địa chỉ email để dùng thử 1 chạm...'
                      }
                      aria-label={isEn ? 'Trial email address' : 'Địa chỉ email dùng thử'}
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-2xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold shadow-sm whitespace-nowrap transition-colors"
                  >
                    <span>{isEn ? '1-Tap Free Trial' : 'Dùng thử 1 chạm'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                {heroEmailError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">{heroEmailError}</p>
                )}

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {isEn ? 'Email only · No credit card required' : 'Chỉ cần email · Không cần thẻ tín dụng'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <a
                    href="#bang-gia"
                    className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 underline underline-offset-4 decoration-slate-300 dark:decoration-slate-700 transition-colors"
                  >
                    <span>{isEn ? 'Calculate ROI & Pricing' : 'Tính tiết kiệm & Bảng giá'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={handleCopySalesUrl}
                    className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                  >
                    {copiedShareLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {isEn ? 'Link copied' : 'Đã sao chép link'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Share this page' : 'Chia sẻ trang này'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[260px] sm:min-h-[340px] rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 shadow-lg">
                <EditorialImage
                  src={salesHeroImg}
                  alt={
                    isEn
                      ? 'Executive workspace running VinaOffice AI'
                      : 'Không gian làm việc điều hành với phần mềm VinaOffice AI'
                  }
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-Width Concrete Proof Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200/90 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/90 dark:divide-slate-800">
            {proofStats.map((stat) => (
              <div key={stat.label} className="py-5 px-3 sm:px-5 first:pl-0 last:pr-0">
                <div className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {stat.value}
                </div>
                <p className="mt-1 text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-snug">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 01: Interactive Product Demo Showcase + Role-Based Workflow Switcher */}
      <section
        id="tinh-nang"
        className="py-16 sm:py-24 bg-white dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-16">
          {/* Interactive 4-Module Demo */}
          <div className="space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                {isEn ? 'Explore all four modules' : 'Trải nghiệm thực tế bốn phân hệ'}
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white [text-wrap:balance]">
                {isEn
                  ? 'One workspace for documents, financial sheets, decks, and AI automation.'
                  : 'Một không gian duy nhất cho văn bản, số liệu, bài thuyết trình và tự động hóa.'}
              </h2>
            </div>

            <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
              {demoTabs.map((tab) => {
                const isActive = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 sm:px-5 py-3 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px transition-colors ${
                      isActive
                        ? 'border-blue-700 dark:border-blue-400 text-slate-900 dark:text-white'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7">
                <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 shadow-md">
                  <EditorialImage
                    src={currentDemo.image}
                    alt={currentDemo.imageAlt}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 space-y-6">
                <div className="space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">
                    {currentDemo.eyebrow}
                  </p>
                  <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                    {currentDemo.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {currentDemo.description}
                  </p>
                </div>

                <ul className="space-y-3 pt-1">
                  {currentDemo.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                      <Check className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => requestOneTapTrial(currentDemo.templateId)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-sm font-semibold transition-colors"
                  >
                    <span>{currentDemo.templateLabel}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => requestOneTapTrial()}
                    className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    {isEn ? 'Open workspace' : 'Mở không gian làm việc'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Role-Based Practical Workflow Switcher */}
          <div className="pt-12 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                {isEn ? 'Tailored by department' : 'Thiết kế theo từng vị trí công việc'}
              </p>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                {isEn ? 'Practical workflows for every desk.' : 'Đúng quy trình thực chiến cho từng phòng ban.'}
              </h3>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {roleWorkflows.map((role) => {
                  const active = role.id === activeRole;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => setActiveRole(role.id)}
                      className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors ${
                        active
                          ? 'border-blue-700 dark:border-blue-400 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200'
                          : 'border-slate-200 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {role.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-950 p-6 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-blue-700 dark:text-blue-400">{currentRole.label}</span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">{currentRole.metric}</span>
              </div>
              <h4 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                {currentRole.headline}
              </h4>
              <ol className="space-y-3">
                {currentRole.steps.map((step, i) => (
                  <li key={step} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
                    <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400 mt-0.5 tabular-nums">
                      0{i + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Section 02: Asymmetric Bento Grid + Full 20-Tool Filterable Directory */}
      <section id="tu-dong-hoa" className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                {isEn ? '20+ Integrated Pro & 0 VND On-Device Tools' : 'Hệ sinh thái 20+ Công cụ Văn phòng & Tiện ích 0đ tại máy'}
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white [text-wrap:balance]">
                {isEn
                  ? 'Everything for fast drafting, legal checks, accounting, and PDF packaging.'
                  : 'Đủ mọi công cụ soạn thảo nhanh, pháp chế, kế toán và đóng gói hồ sơ PDF.'}
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm">
              {isEn
                ? 'Press Ctrl+K anywhere to launch every utility—with maximum 0 VND local execution right inside your browser.'
                : 'Bấm Ctrl+K ở bất kỳ đâu để gọi ngay mọi tiện ích—tối đa hóa các tác vụ chạy 0đ ngay tại máy tính người dùng.'}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 01 Wide Lead Card: Fast Drafting Studio */}
            <article className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">01.</span>
                  <span>{isEn ? 'Ctrl+K · Split-Screen · Voice-to-Form · Pre-Flight' : 'Ctrl+K · 2 Màn hình · Giọng nói NĐ 30 · Kiểm tra In 0đ'}</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {isEn
                    ? 'Draft 3x Faster with Split-Screen, Voice-to-Form & Pre-Flight Check'
                    : 'Soạn thảo nhanh gấp 3 lần với 2 Màn hình, Giọng nói NĐ 30 & Kiểm tra In 0đ'}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {isEn
                    ? 'Open VinaSheet or PDF right beside VinaDoc in Split-Screen, dictate 1 sentence to generate a Decree 30 form, tag action highlights in Quick Review, and run 0 VND Pre-Flight Check to scrub blanks and protect signatures from page splits.'
                    : 'Mở bảng VinaSheet hoặc tệp PDF ngay cạnh VinaDoc ở chế độ 2 Màn hình, nói 1 câu tự tách dữ liệu ra mẫu NĐ 30, gắn thẻ Đọc soát hành động theo đoạn và chạy Kiểm tra In 0đ quét sạch chỗ trống trước khi xuất A4 chống cắt chữ ký.'}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <Columns2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>{isEn ? 'Split-Screen 0đ' : '2 Màn hình 0đ'}</span>
                </div>
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <Mic className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>{isEn ? 'Voice NĐ 30' : 'Giọng nói NĐ 30'}</span>
                </div>
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{isEn ? 'Pre-Flight 0đ' : 'Kiểm tra In 0đ'}</span>
                </div>
              </div>
            </article>

            {/* 02 Dark Accent Card: 0 VND Local OCR + VAT XML/PDF + PDF Binder + VN Calc */}
            <article className="lg:col-span-5 rounded-2xl bg-slate-900 dark:bg-slate-900 text-white border border-slate-800 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono font-semibold text-blue-400 tabular-nums">02.</span>
                  <span>{isEn ? '0 VND CCCD QR · PDF Binder · VAT XML · HR Calc' : 'CCCD QR 0đ · PDF Binder · VAT XML · Gross/Net & OT'}</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
                  {isEn
                    ? '0 VND CCCD QR Scan, PDF Binder, VAT XML & VN Payroll/OT Calculators'
                    : 'Quét CCCD QR 0đ, Đóng gói PDF Binder, VAT XML & Tính Gross/Net, OT'}
                </h3>
                <p className="text-sm leading-relaxed text-slate-300">
                  {isEn
                    ? 'Decode chip ID QR codes at 0 VND, merge PDFs + receipts + VinaDocs with an automatic Cover TOC and page numbers, audit batch VAT XML/PDF invoices into VinaSheet, and calculate Gross ⇄ Net & Labor Code 2019 OT locally.'
                    : 'Đọc trực tiếp QR CCCD gắn chip 0đ tại máy, gộp PDF + ảnh hóa đơn + VinaDoc có bìa Mục lục & số trang liên tục, quét VAT XML/PDF cảnh báo lệch/trùng vào VinaSheet và tính Lương Gross/Net, tăng ca BLLĐ 2019 tức thì.'}
                </p>
              </div>
              <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-300">
                <span>{isEn ? 'Zero API fees for on-device engines' : 'Tối ưu xử lý 0đ ngay tại trình duyệt'}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <IdCard className="w-4 h-4 text-emerald-400" />
                  <FolderArchive className="w-4 h-4 text-blue-400" />
                  <Calculator className="w-4 h-4 text-amber-400" />
                </div>
              </div>
            </article>

            {/* 03 Side Card: Legal Auditor + Bilingual 2-Column Contracts + Industry Bundles */}
            <article className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">03.</span>
                  <span>{isEn ? 'Legal AI · Bilingual 2-Col · Industry Bundles' : 'Pháp lý HĐ · Song ngữ 2 cột · 6 Ngành NĐ 30'}</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {isEn
                    ? 'Vietnam Legal Auditor, Bilingual 2-Column Contracts & Linked Bundles'
                    : 'Soi Pháp lý Hợp đồng VN, Dàn Song ngữ 2 cột & Bộ Hồ sơ 6 Ngành'}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {isEn
                    ? 'Flag legal risks under Vietnam Law with safe rewrite clauses, translate contracts clause-by-clause into 2-column A4 tables (VI ⇄ EN/JA/KO/ZH), compare Redlines, or generate 4 linked documents from 1 form.'
                    : 'Rà soát rủi ro điều khoản phạt/thanh toán theo Luật VN kèm câu sửa an toàn, dịch & dàn Hợp đồng Song ngữ 2 cột (Anh/Nhật/Hàn/Trung), so sánh Redline hoặc nhập 1 form sinh trọn bộ 4 văn bản liên kết.'}
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>{isEn ? 'VI ⇄ EN / JA / KO / ZH · Vietnam Law ready' : 'Chuẩn Luật Thương mại/Dân sự VN & Song ngữ'}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <Scale className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <Languages className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                </div>
              </div>
            </article>

            {/* 04 Wide Card: Multi-Level Approval + Watermark Links + Student + Offline PWA */}
            <article className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              <div className="sm:col-span-7 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">04.</span>
                  <span>{isEn ? 'Approval · Watermark Links · Thesis 0đ · AES-256' : 'Duyệt nhiều cấp · Link Mật · Học tập 0đ · AES-256'}</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {isEn
                    ? 'Multi-Level Approvals, Watermark Share Links, Student Pack & 3.0x Audio'
                    : 'Duyệt Nhiều cấp, Link Mật Watermark, Gói Sinh viên 0đ & Đọc 3,0x'}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {isEn
                    ? 'Run sequential approvals with red seals & QR codes, share partner files via password/expiring watermarked links, lock files with AES-256, and give students free thesis APA/IEEE formatting, flashcards & 3.0x VI/EN audio.'
                    : 'Thiết lập luồng ký duyệt nhiều cấp kèm dấu đỏ QR, chia sẻ link có mật khẩu/hạn xem & Watermark chống chụp màn hình, két AES-256, cùng bộ Khóa luận APA/IEEE, Flashcard 0đ và đọc soát Việt - Anh 3,0x.'}
                </p>
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Watermark & NĐ 13/2023' : 'Link Mật & NĐ 13/2023'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400">
                    <GraduationCap className="w-4 h-4 shrink-0" />
                    <span>{isEn ? '0 VND Student Suite' : 'Gói Sinh viên 0đ'}</span>
                  </span>
                </div>
              </div>
              <div className="sm:col-span-5 aspect-[4/3] sm:aspect-square rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                <EditorialImage
                  src={salesMobileImg}
                  alt={
                    isEn
                      ? 'Flexible work on tablet and mobile with VinaOffice AI'
                      : 'Làm việc linh hoạt trên máy tính bảng và điện thoại với VinaOffice AI'
                  }
                  className="w-full h-full object-cover"
                />
              </div>
            </article>
          </div>

          {/* Complete Filterable 20-Feature Directory */}
          <div className="pt-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200/90 dark:border-slate-800 pb-4">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">
                  {isEn ? 'Complete Feature Directory' : 'Danh mục đầy đủ toàn bộ tính năng'}
                </p>
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {isEn
                    ? 'Explore all 20 built-in utilities across VinaOffice AI'
                    : 'Khám phá trọn bộ 20 tiện ích tích hợp sẵn trong VinaOffice AI'}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all' as const, label: isEn ? 'All (20)' : 'Tất cả (20)' },
                  { id: 'local_free' as const, label: isEn ? '0 VND On-Device' : 'Chạy 0đ tại máy' },
                  { id: 'drafting' as const, label: isEn ? 'Fast Drafting' : 'Soạn thảo nhanh' },
                  { id: 'enterprise' as const, label: isEn ? 'Accounting & Legal' : 'Kế toán & Pháp chế' },
                  { id: 'study_sec' as const, label: isEn ? 'Security & Study' : 'Bảo mật & Học tập' },
                ].map((tab) => {
                  const active = featureFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFeatureFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 dark:bg-blue-600 text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {visibleFeatures.map((feat) => {
                const IconComp = feat.icon;
                return (
                  <div
                    key={feat.id}
                    className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 hover:border-blue-500/70 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                          <IconComp className="w-4 h-4" />
                        </div>
                        <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                          {feat.badge}
                        </span>
                      </div>
                      <h4 className="text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
                        {feat.title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {feat.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 03: Comparison Table & Customer Proof */}
      <section
        id="so-sanh"
        className="py-16 sm:py-24 bg-white dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-16">
          <div className="space-y-8">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                {isEn ? 'Head-to-head comparison' : 'So sánh trực diện'}
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white [text-wrap:balance]">
                {isEn
                  ? 'Why Vietnamese teams switch to VinaOffice AI.'
                  : 'Vì sao doanh nghiệp Việt chuyển sang VinaOffice AI.'}
              </h2>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-950">
              <table className="w-full min-w-[680px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[34%]">
                      {isEn ? 'Practical Criteria' : 'Tiêu chí thực tế'}
                    </th>
                    <th className="py-4 px-5 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 bg-blue-50/60 dark:bg-blue-950/30 w-[33%]">
                      VinaOffice AI
                    </th>
                    <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[33%]">
                      {isEn ? 'Traditional Office Suites' : 'Bộ văn phòng truyền thống'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 text-sm">
                  {comparisonRows.map((row) => (
                    <tr key={row.criteria}>
                      <td className="py-4 px-5 font-semibold text-slate-900 dark:text-slate-100">
                        {row.criteria}
                      </td>
                      <td className="py-4 px-5 bg-blue-50/40 dark:bg-blue-950/20 text-slate-900 dark:text-white font-medium">
                        <div className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <span>{row.vinaOffice}</span>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-slate-500 dark:text-slate-400">
                        {row.traditional}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Customer Proof + Team Editorial Photo */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-5 space-y-5">
              <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                <EditorialImage
                  src={salesTeamImg}
                  alt={
                    isEn
                      ? 'Vietnamese team collaborating on VinaOffice AI'
                      : 'Đội ngũ doanh nghiệp Việt Nam cộng tác trên VinaOffice AI'
                  }
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Measured workplace impact' : 'Hiệu quả đo lường thực tế'}
                </p>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {isEn
                    ? 'Trusted from university campuses to finance and admin departments.'
                    : 'Được tin dùng từ học sinh, sinh viên đến phòng kế toán, hành chính.'}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? 'Built around everyday Vietnamese workflows: compliant formatting, accurate ledgers, and faster document review.'
                    : 'Tập trung vào các bài toán thật của người học và người đi làm Việt Nam: đúng thể thức, rõ số liệu và tiết kiệm thời gian rà soát.'}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-slate-200/90 dark:divide-slate-800 border-t border-b border-slate-200/90 dark:border-slate-800">
              {testimonials.map((item) => (
                <figure key={item.author} className="py-6 space-y-3">
                  <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {item.metric}
                  </div>
                  <blockquote className="text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 font-serif">
                    “{item.quote}”
                  </blockquote>
                  <figcaption className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-900 dark:text-white">{item.author}</span>
                    {' · '}
                    <span>{item.role}</span>
                    {' · '}
                    <span>{item.org}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 04: Interactive ROI Calculator + Live CMS-Synced Pricing */}
      <section id="bang-gia" className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
          {/* Interactive ROI & Cost-Savings Calculator */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">
                  <Calculator className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Interactive ROI Calculator' : 'Công cụ Tính Tiết kiệm Chi phí'}</span>
                </p>
                <h2 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                  {isEn
                    ? 'Estimate your annual software savings in seconds.'
                    : 'Ước tính ngay ngân sách bản quyền tiết kiệm mỗi năm.'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? 'Drag the team size slider to compare VinaOffice AI Pro (annual) against standard international office licenses (~260,000 VND/seat/month).'
                    : 'Kéo thanh quy mô nhân sự để so sánh gói VinaOffice AI Pro theo năm với chi phí bản quyền bộ văn phòng ngoại (~260.000 đ/người/tháng).'}
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {isEn ? 'Team Size' : 'Quy mô nhân sự doanh nghiệp'}
                  </span>
                  <span className="text-lg font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">
                    {roiTeamSeats} {isEn ? 'seats' : 'nhân sự'}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={500}
                  step={5}
                  value={roiTeamSeats}
                  onChange={(e) => setRoiTeamSeats(Number(e.target.value))}
                  aria-label={isEn ? 'Team size slider' : 'Thanh chọn số lượng nhân sự'}
                  className="w-full accent-blue-700 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                  <span>5</span>
                  <span>50</span>
                  <span>150</span>
                  <span>300</span>
                  <span>500</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-950 p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isEn ? 'Estimated Annual Savings' : 'Tiết kiệm bản quyền mỗi năm'}
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums tracking-tight">
                    {formatVnd(roiMetrics.annualSavingsVnd, isEn)}
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-700/80 dark:text-emerald-400/80 tabular-nums">
                    {isEn
                      ? `-${roiMetrics.savingsPct}% vs traditional suites`
                      : `Giảm ${roiMetrics.savingsPct}% so với bản quyền ngoại`}
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isEn ? 'Work Hours Saved / Month' : 'Giờ công tiết kiệm / tháng'}
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight">
                    {roiMetrics.hoursSavedPerMonth.toLocaleString(isEn ? 'en-US' : 'vi-VN')}{' '}
                    <span className="text-sm font-semibold text-slate-500">{isEn ? 'hrs' : 'giờ'}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn ? 'From OCR, Mail Merge & Redline' : 'Nhờ OCR, Trộn thư & Redline tự động'}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  {isEn ? 'VinaOffice Pro Annual:' : 'Chi phí VinaOffice Pro/năm:'}{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {formatVnd(roiMetrics.annualVinaCost, isEn)}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={handleApplyRoiToQuote}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
                >
                  <span>{isEn ? `Get Quote for ${roiTeamSeats} Seats` : `Nhận báo giá ${roiTeamSeats} tài khoản`}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Pricing Header & Billing Toggle */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                {isEn ? 'Transparent VND pricing' : 'Bảng giá minh bạch bằng VNĐ'}
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white [text-wrap:balance]">
                {isEn
                  ? 'Free for Students, cost-efficient for growing teams.'
                  : 'Miễn phí cho Học sinh & Sinh viên, tối ưu chi phí cho doanh nghiệp.'}
              </h2>
            </div>

            <div
              className="inline-flex items-center p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start md:self-auto"
              role="group"
              aria-label={isEn ? 'Billing cycle' : 'Chọn chu kỳ thanh toán'}
            >
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  billingCycle === 'monthly'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isEn ? 'Monthly' : 'Theo tháng'}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  billingCycle === 'annual'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isEn
                  ? `Annual · Save ${cmsConfig.annualDiscountPct}%`
                  : `Theo năm · Tiết kiệm ${cmsConfig.annualDiscountPct}%`}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {pricingPlans.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-2xl p-6 flex flex-col justify-between gap-6 border transition-colors ${
                  plan.featured
                    ? 'bg-slate-900 dark:bg-slate-900 text-white border-slate-900 dark:border-blue-500 shadow-lg'
                    : 'bg-white dark:bg-slate-900/80 text-slate-900 dark:text-slate-100 border-slate-200/90 dark:border-slate-800'
                }`}
              >
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold tracking-tight">{plan.name}</h3>
                      {plan.featured && (
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                          {isEn ? 'Popular' : 'Phổ biến'}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        plan.featured ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {plan.subtitle}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold tracking-tight tabular-nums">
                        {formatVnd(plan.price, isEn)}
                      </span>
                      <span
                        className={`text-xs ${
                          plan.featured ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {plan.unit}
                      </span>
                    </div>
                    {billingCycle === 'annual' && plan.monthlyBase > 0 && (
                      <div
                        className={`text-[11px] mt-1 tabular-nums ${
                          plan.featured ? 'text-emerald-300' : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {isEn
                          ? `Regular ${formatVnd(plan.monthlyBase, true)}/mo · VAT invoice included`
                          : `Giá gốc ${formatVnd(plan.monthlyBase, false)}/tháng · Xuất hóa đơn VAT`}
                      </div>
                    )}
                  </div>

                  <ul className="space-y-2.5 text-xs leading-relaxed">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check
                          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                            plan.featured
                              ? 'text-blue-400'
                              : 'text-blue-700 dark:text-blue-400'
                          }`}
                        />
                        <span className={plan.featured ? 'text-slate-200' : 'text-slate-700 dark:text-slate-300'}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors ${
                    plan.featured
                      ? 'bg-blue-600 hover:bg-blue-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white'
                  }`}
                >
                  {plan.ctaLabel}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 05: Consultation / Order Lead Form + FAQ Accordion */}
      <section
        id="tu-van"
        className="py-16 sm:py-24 bg-white dark:bg-slate-900/60 border-t border-slate-200/80 dark:border-slate-800"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Consultation & Quote Request Form */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">
                {isEn ? 'Licensing & team consultation' : 'Đăng ký tư vấn & kích hoạt bản quyền'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                {isEn
                  ? 'Request a custom quote and 15-minute live walkthrough for your team.'
                  : 'Nhận báo giá chi tiết và buổi demo 15 phút cho đội ngũ của bạn.'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {isEn
                  ? 'Our specialists respond within 2 business hours. Need immediate assistance? Call '
                  : 'Chuyên viên VinaOffice AI phản hồi trong vòng 2 giờ làm việc. Cần hỗ trợ ngay, gọi hotline '}
                <strong className="font-semibold text-slate-900 dark:text-white tabular-nums">
                  {cmsConfig.supportHotline}
                </strong>
                .
              </p>
            </div>

            {submittedRef ? (
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 p-6 space-y-3">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-base">
                  <Check className="w-5 h-5 shrink-0" />
                  <span>
                    {isEn
                      ? `Consultation request received (${submittedRef})`
                      : `Đã tiếp nhận yêu cầu tư vấn (${submittedRef})`}
                  </span>
                </div>
                <p className="text-sm text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed">
                  {isEn
                    ? 'Your inquiry has been logged in our support system. While you wait for our team, feel free to launch VinaOffice AI right away and explore all templates.'
                    : 'Thông tin của bạn đã được lưu vào hệ thống hỗ trợ VinaOffice AI. Trong lúc chờ đội ngũ liên hệ, bạn có thể mở trực tiếp phần mềm để trải nghiệm ngay toàn bộ biểu mẫu.'}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => requestOneTapTrial()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
                  >
                    <span>{isEn ? 'Launch VinaOffice AI now' : 'Vào dùng thử phần mềm ngay'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedRef(null)}
                    className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline"
                  >
                    {isEn ? 'Send another request' : 'Gửi thêm yêu cầu khác'}
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleConsultationSubmit}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-950 p-6 sm:p-7 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {isEn ? 'Full Name *' : 'Họ và tên *'}
                    </span>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={isEn ? 'Minh Nguyen' : 'Nguyễn Văn Minh'}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {isEn ? 'Phone or Email *' : 'Số điện thoại hoặc Email *'}
                    </span>
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder={isEn ? '+84 912 345 678 or name@company.com' : '0912 345 678 hoặc email@congty.vn'}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {isEn ? 'Company / School' : 'Tên công ty / Trường học'}
                    </span>
                    <input
                      type="text"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder={isEn ? 'Company Ltd. / University...' : 'Công ty TNHH / Trường Đại học...'}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {isEn ? 'Team Size' : 'Quy mô người dùng'}
                    </span>
                    <select
                      value={teamSize}
                      onChange={(e) => setTeamSize(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="student">{isEn ? 'Student (1 user)' : 'Học sinh / Sinh viên'}</option>
                      <option value="2 - 10">{isEn ? 'Small team (2 - 10 users)' : 'Nhóm nhỏ (2 - 10 người)'}</option>
                      <option value="10 - 50">{isEn ? 'SME (10 - 50 users)' : 'Doanh nghiệp SME (10 - 50 người)'}</option>
                      <option value="50 - 200">{isEn ? 'Mid-market (50 - 200 users)' : 'Doanh nghiệp vừa (50 - 200 người)'}</option>
                      <option value="200+">{isEn ? 'Enterprise (200+ users)' : 'Tập đoàn / Tổ chức (Trên 200 người)'}</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isEn ? 'Plan of Interest' : 'Gói phần mềm quan tâm'}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'student_free' as PlanCode, label: isEn ? 'Students 0 VND' : 'HS - SV 0đ' },
                      { id: 'basic' as PlanCode, label: isEn ? 'Basic' : 'Cơ bản' },
                      { id: 'pro' as PlanCode, label: isEn ? 'Pro' : 'Chuyên nghiệp Pro' },
                      { id: 'enterprise' as PlanCode, label: isEn ? 'Enterprise' : 'Doanh nghiệp' },
                    ].map((p) => {
                      const active = selectedPlan === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedPlan(p.id)}
                          className={`py-2 px-3 rounded-xl border text-xs font-semibold text-left transition-colors ${
                            active
                              ? 'border-blue-700 dark:border-blue-400 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isEn ? 'Specific Requirements (optional)' : 'Nhu cầu cụ thể (tùy chọn)'}
                  </span>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Example: VAT invoice for 25 seats, custom internal contract templates...'
                        : 'Ví dụ: Cần xuất hóa đơn VAT cho 25 tài khoản, tùy chỉnh bộ biểu mẫu hợp đồng nội bộ...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                  />
                </label>

                {formError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {submitting
                        ? isEn
                          ? 'Sending request...'
                          : 'Đang gửi yêu cầu...'
                        : isEn
                        ? 'Request Quote & Demo'
                        : 'Gửi yêu cầu báo giá & tư vấn'}
                    </span>
                  </button>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {isEn ? 'Your contact stays private · Zero spam' : 'Bảo mật thông tin liên hệ · Không gửi thư rác'}
                  </span>
                </div>
              </form>
            )}
          </div>

          {/* Interactive FAQ Accordion */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                {isEn ? 'Frequently asked questions' : 'Câu hỏi thường gặp'}
              </p>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {isEn ? 'Quick answers before rollout.' : 'Giải đáp nhanh trước khi triển khai.'}
              </h3>
            </div>

            <div className="divide-y divide-slate-200/90 dark:divide-slate-800 border-y border-slate-200/90 dark:border-slate-800">
              {faqs.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                      className="w-full py-4 flex items-center justify-between gap-4 text-left"
                      aria-expanded={isOpen}
                    >
                      <span className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-blue-700 dark:text-blue-400' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Direct Quick Launch Callout */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-950 p-5 space-y-3">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {isEn ? 'Want to test-drive the suite yourself right now?' : 'Muốn tự tay kiểm thử phần mềm ngay?'}
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {isEn
                  ? 'Just enter your email to open VinaDoc, VinaSheet, VinaSlide, and all 20+ Pro & 0 VND on-device tools.'
                  : 'Chỉ cần nhập email để mở ngay VinaDoc, VinaSheet, VinaSlide cùng trọn bộ 20+ công cụ văn phòng & tiện ích 0đ.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => requestOneTapTrial()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isEn ? '1-Tap Free Trial' : 'Dùng thử 1 chạm'}</span>
                </button>
                <a
                  href={`tel:${cmsConfig.supportHotline.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{cmsConfig.supportHotline}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="py-10 bg-[#FAF9F6] dark:bg-slate-950 border-t border-slate-200/80 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <img
                src={BRAND_LOGO_URL}
                alt="VinaOffice AI"
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-md object-cover ring-1 ring-slate-200 dark:ring-slate-700"
              />
              <span className="text-sm font-bold text-slate-900 dark:text-white">VinaOffice AI</span>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                ISO 27001 · {isEn ? 'Decree 13/2023 · Decree 30/2020' : 'NĐ 13/2023/NĐ-CP · NĐ 30/2020'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'VinaDoc, VinaSheet, VinaSlide, and AI automation built for Vietnam.'
                : 'Bộ công cụ văn phòng VinaDoc, VinaSheet, VinaSlide và tự động hóa dành cho người Việt.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <button
              type="button"
              onClick={() => onChangeLang(isEn ? 'vi' : 'en')}
              className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isEn ? 'Tiếng Việt (VI)' : 'English (EN)'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopySalesUrl}
              className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>
                {copiedShareLink
                  ? isEn
                    ? 'Link copied'
                    : 'Đã chép đường dẫn'
                  : isEn
                  ? 'Copy page link'
                  : 'Chép link bán hàng'}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>
                {darkMode
                  ? isEn
                    ? 'Light mode'
                    : 'Giao diện sáng'
                  : isEn
                  ? 'Dark mode'
                  : 'Giao diện tối'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => requestOneTapTrial()}
              className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isEn ? 'Open App' : 'Mở ứng dụng'}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* 1-Tap Email-Only Trial Modal */}
      {trialModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setTrialModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">
                  {isEn ? '1-Tap Trial · Free' : 'Dùng thử 1 chạm · Miễn phí'}
                </p>
                <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {isEn ? 'Enter your email to launch VinaOffice AI' : 'Nhập email để mở ngay VinaOffice AI'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? 'No password or credit card needed. VinaDoc, VinaSheet, and VinaSlide open immediately.'
                    : 'Không cần tạo mật khẩu hay thẻ tín dụng. Toàn bộ VinaDoc, VinaSheet và VinaSlide sẵn sàng tức thì.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrialModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label={isEn ? 'Close' : 'Đóng'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleModalTrialSubmit} className="space-y-3.5">
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  autoFocus
                  value={trialModalEmail}
                  onChange={(e) => {
                    setTrialModalEmail(e.target.value);
                    if (trialModalError) setTrialModalError('');
                  }}
                  placeholder={isEn ? 'name@company.com or student@edu.vn' : 'email@congty.vn hoặc sinhvien@edu.vn'}
                  className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {trialModalError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{trialModalError}</p>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
              >
                <span>{isEn ? 'Start Free Trial Now' : 'Bắt đầu dùng thử ngay'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Free 0 VND lifetime for Students · Protected under Decree 13/2023/ND-CP'
                  : 'Học sinh & Sinh viên dùng miễn phí 0đ trọn đời · Bảo mật theo NĐ 13/2023/NĐ-CP'}
              </p>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
