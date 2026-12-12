import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calculator,
  Check,
  ChevronDown,
  Copy,
  FileCheck2,
  FileSpreadsheet,
  FileStack,
  FileText,
  Globe,
  GraduationCap,
  Headphones,
  Layers,
  Lock,
  Mail,
  Menu,
  Moon,
  PenTool,
  Phone,
  Presentation,
  QrCode,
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
import heroBoardroomImg from '../assets/images/vina_sales_hero_1797106056996.jpg';
import tplProfileImg from '../assets/images/vina_template_profile_1797106058013.jpg';
import tplFinanceDeskImg from '../assets/images/vina_template_finance_1797106056958.jpg';
import salesTeamImg from '../assets/images/sales_team_collab_1796910597246.jpg';
import tplStrategyImg from '../assets/images/tpl_strategy_meeting_1796908545732.jpg';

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

type DemoTabId = 'doc' | 'sheet' | 'slide' | 'pdf';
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
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  // Interactive ROI Calculator State
  const [roiTeamSeats, setRoiTeamSeats] = useState<number>(40);

  // 1-Tap Email Trial State
  const [heroEmail, setHeroEmail] = useState(initialTrialEmail);
  const [heroEmailError, setHeroEmailError] = useState('');
  const [trialModalOpen, setTrialModalOpen] = useState(false);
  const [trialModalEmail, setTrialModalEmail] = useState(initialTrialEmail);
  const [trialModalError, setTrialModalError] = useState('');
  const [pendingTemplateId, setPendingTemplateId] = useState<string | undefined>(undefined);

  // Consultation Form State
  const [selectedPlan, setSelectedPlan] = useState<PlanCode>('pro');
  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [company, setCompany] = useState('');
  const [teamSize, setTeamSize] = useState('10 - 50');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = isEn
      ? 'VinaOffice AI — Modern Vietnamese Office Suite: VinaDoc, VinaSheet, VinaSlide & VinaPDF'
      : 'VinaOffice AI — Bộ Văn Phòng Toàn Diện: VinaDoc, VinaSheet, VinaSlide & VinaPDF';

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

  const roiMetrics = useMemo(() => {
    const internationalMonthlyPerSeat = 260000;
    const vinaProAnnualPerSeat = Math.round((cmsConfig.proPriceMonthly || 49000) * annualFactor);
    const annualLegacyCost = roiTeamSeats * internationalMonthlyPerSeat * 12;
    const annualVinaCost = roiTeamSeats * vinaProAnnualPerSeat * 12;
    const annualSavingsVnd = Math.max(0, annualLegacyCost - annualVinaCost);
    const hoursSavedPerMonth = Math.round(roiTeamSeats * 7.5);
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
          ? 'Please enter a valid email address (e.g. name@company.vn).'
          : 'Vui lòng nhập email hợp lệ (vd: ten@congty.vn hoặc sinhvien@edu.vn).'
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
        isEn ? 'Please enter a valid email address.' : 'Vui lòng nhập địa chỉ email hợp lệ.'
      );
      return;
    }
    setTrialModalError('');
    setHeroEmail(cleaned);
    setTrialModalOpen(false);
    onStartTrial(cleaned, pendingTemplateId);
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedShareLink(true);
      setTimeout(() => setCopiedShareLink(false), 2200);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleSelectPlan = (code: PlanCode) => {
    if (code === 'student_free') {
      requestOneTapTrial();
      return;
    }
    setSelectedPlan(code);
    const el = document.getElementById('consultation');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleConsultationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !contact.trim()) {
      setFormError(
        isEn
          ? 'Please provide your name and phone number or email.'
          : 'Vui lòng nhập họ tên và số điện thoại hoặc email liên hệ.'
      );
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      const planLabelMap: Record<PlanCode, string> = {
        student_free: 'Sinh viên & Cá nhân 0đ',
        basic: 'Gói Cơ bản',
        pro: 'Gói VinaOffice Pro',
        enterprise: 'Gói Doanh nghiệp',
      };
      const subject = `[Tư vấn Bán hàng] ${planLabelMap[selectedPlan]} — ${company.trim() || fullName.trim()}`;
      const message = [
        `Họ tên: ${fullName.trim()}`,
        `Liên hệ: ${contact.trim()}`,
        `Đơn vị / Công ty: ${company.trim() || 'Chưa cung cấp'}`,
        `Quy mô nhân sự: ${teamSize}`,
        `Gói quan tâm: ${planLabelMap[selectedPlan]} (${billingCycle === 'annual' ? 'Thanh toán năm' : 'Thanh toán tháng'})`,
        `Nhu cầu chi tiết: ${note.trim() || 'Tư vấn triển khai và báo giá VAT'}`,
      ].join('\n');

      await onSubmitTicket(subject, message, selectedPlan === 'enterprise' ? 'high' : 'normal');
      const refCode = `VO-${String(Date.now()).slice(-6)}`;
      setSubmittedRef(refCode);
      setFullName('');
      setContact('');
      setCompany('');
      setNote('');
    } catch {
      setFormError(
        isEn
          ? 'Could not send request right now. Please try again or call our hotline.'
          : 'Chưa gửi được yêu cầu lúc này. Vui lòng thử lại hoặc liên hệ trực tiếp qua Hotline.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const demoTabs = useMemo(
    () => [
      {
        id: 'doc' as const,
        icon: FileText,
        label: isEn ? 'VinaDoc · A4 & Decree 30' : 'VinaDoc · Chuẩn NĐ 30',
        headline: isEn
          ? 'Full-page A4 pagination, per-page headers & footers, Decree 30 Auto-Fix & Batch Mail Merge'
          : 'Phân trang A4 chuẩn từng tờ, Footer đầy đủ mỗi trang, Kiểm định NĐ 30 & Trộn thư Hàng loạt',
        description: isEn
          ? 'Fixed top & left rulers across every page, automatic per-page numbering, 1-click Decree 30/2020 compliance fix, contract pre-flight checks, live SSoT variables, and standalone Mini Wiki publishing.'
          : 'Thước ngang/dọc cố định xuyên trang, Header & Footer tự động trên từng trang A4 đầy đủ, kiểm định và tự chuẩn hóa Nghị định 30/2020 chỉ 1 chạm, rà soát lỗi hợp đồng trước ký và trộn thư hàng loạt từ VinaSheet.',
        bullets: isEn
          ? [
              'True full-page A4/A5/Letter sheets with crisp per-page footers & print parity',
              '1-click Decree 30/2020 Auto-Fix + Tax ID, CCCD & placeholder pre-flight check',
              'Batch Mail Merge Pro (VinaSheet → multi-page A4 PDF) + Save as Personal Template',
            ]
          : [
              'Mỗi trang A4/A5/Letter là một tờ đầy đủ chuẩn in kèm Footer đánh số 1/N trên từng trang',
              '1-chạm Tự động Chuẩn hóa Nghị định 30/2020 & soát chỗ trống, MST, tiền số/bằng chữ',
              'Trộn thư hàng loạt Pro từ VinaSheet sang PDF A4 + Lưu tài liệu làm Mẫu cá nhân',
            ],
        templateId: 'ws_word_decree30_dispatch',
        ctaLabel: isEn ? 'Open Decree 30 Template' : 'Mở thử Tờ trình Chuẩn NĐ 30',
        image: tplProfileImg,
        badge: isEn ? 'DOCX · FULL A4 PDF · MINI WIKI' : 'DOCX · IN A4 CHUẨN · MINI WIKI',
      },
      {
        id: 'sheet' as const,
        icon: FileSpreadsheet,
        label: isEn ? 'VinaSheet · Accounting & KPI' : 'VinaSheet · Kế toán & KPI',
        headline: isEn
          ? 'Full spreadsheet engine with Vietnamese tax formulas, Pivot tables & Executive KPI Dashboards'
          : 'Bảng tính tài chính chuyên sâu với hàm Thuế TNCN, Pivot & Executive KPI Dashboard 1-Chạm',
        description: isEn
          ? 'Built-in =THUETNCN(), =DOCSO(), =XLOOKUP(), formula auditing, multi-level sort, cell protection, and an instant Executive KPI Dashboard that exports straight into VinaSlide.'
          : 'Tích hợp đầy đủ hàm =THUETNCN(), =DOCSO(), =XLOOKUP(), kiểm toán công thức, sắp xếp đa cột, khóa vùng nhập liệu có mật khẩu và bộ tạo KPI Dashboard Điều hành xuất thẳng sang VinaSlide.',
        bullets: isEn
          ? [
              'Real-time payroll, OT attendance, VAT ledger & project ROI financial sheets',
              'Instant Executive KPI Dashboard with progress bars & Top-6 rankings',
              '100% compatible .XLSX / .CSV round-trip + VietQR Invoice ledger sync',
            ]
          : [
              'Mẫu Bảng lương, Chấm công OT, Sổ thuế VAT & Dòng tiền ROI chạy công thức sống',
              'Tạo Executive KPI Dashboard trực quan và đẩy thẳng thành Slide báo cáo chỉ 1 chạm',
              'Xuất nhập chuẩn .XLSX / .CSV không lỗi công thức + đồng bộ Hóa đơn VietQR',
            ],
        templateId: 'ws_excel_project_roi',
        ctaLabel: isEn ? 'Open Project ROI Sheet' : 'Mở thử Bảng tính ROI Dự án',
        image: tplFinanceDeskImg,
        badge: isEn ? 'XLSX · PIVOT · KPI DASHBOARD' : 'XLSX · PIVOT · KPI DASHBOARD',
      },
      {
        id: 'slide' as const,
        icon: Presentation,
        label: isEn ? 'VinaSlide · Pro Pitch Decks' : 'VinaSlide · Thuyết trình Pro',
        headline: isEn
          ? 'Executive 16:9 decks with Slide Master Brand Kit, Layer Panel, A4 Handout PDF & VinaDoc export'
          : 'Slide 16:9 đẳng cấp với Brand Kit đồng bộ, Quản lý Layer, Xuất Handout A4 & Chuyển VinaDoc',
        description: isEn
          ? 'Design investor pitch decks and board reviews with smart alignment guides, Z-order Layer inspector, live linked VinaSheet charts, A4 Handout PDF printing (2/4/6 slides per page), and native .PPTX export.'
          : 'Thiết kế Pitch Deck gọi vốn & báo cáo HĐQT mượt mà với lưới căn chỉnh thông minh, bảng quản lý Layer (Z-Order), biểu đồ liên kết từ VinaSheet, xuất Handout PDF (2/4/6 slide/trang A4) và xuất chuẩn .PPTX.',
        bullets: isEn
          ? [
              'Slide Master & Brand Kit: sync logo, colors, typography & footer across every slide',
              'Interactive Layer Panel (Z-Order) + Live Audience Q&A + Presenter Timer',
              '1-click A4 Handout PDF (2/4/6 per page) & 1-click convert entire deck to VinaDoc',
            ]
          : [
              'Slide Master & Brand Kit: đồng bộ Logo, màu thương hiệu & chân trang toàn bộ Slide',
              'Bảng Layer Z-Order + Hỏi đáp Q&A mã QR + Màn hình diễn giả kèm đồng hồ đếm giờ',
              'Xuất Handout PDF chuẩn A4 (2/4/6 slide/trang) & 1-chạm chuyển toàn bộ Slide sang VinaDoc',
            ],
        templateId: 'ws_ppt_investor_pitch_pro',
        ctaLabel: isEn ? 'Launch Series A Pitch Deck' : 'Mở thử Bộ Slide Gọi vốn 6 Trang',
        image: tplStrategyImg,
        badge: isEn ? 'PPTX · HANDOUT A4 · LAYER PANEL' : 'PPTX · HANDOUT A4 · LAYER PANEL',
      },
      {
        id: 'pdf' as const,
        icon: FileCheck2,
        label: isEn ? 'VinaPDF · Sign, Seal & Diff' : 'VinaPDF · Ký, Dấu đỏ & So sánh',
        headline: isEn
          ? 'Dedicated browser-local PDF subsystem: Handwritten Sign, Red Stamp, Redaction, Merge/Split & Visual Diff'
          : 'Phân hệ VinaPDF độc lập chạy 100% tại máy: Ký tay, Dấu đỏ, Che mật, Gộp/Tách & So sánh 2 bản PDF',
        description: isEn
          ? 'Stop paying for separate PDF subscriptions or uploading confidential contracts to unknown servers. Sign by hand, apply circular company stamps, blackout sensitive fields, organize pages, diff two PDF versions, and convert PDF back to editable VinaDoc.'
          : 'Thay thế hoàn toàn phần mềm PDF trả phí rời rạc mà không bao giờ tải tệp mật lên máy chủ ngoài. Ký tay điện tử, đóng mộc tròn đỏ, che thông tin mật (Redaction), gộp/tách/xoay trang, đối chiếu từng con số giữa 2 bản PDF và chuyển ngược sang VinaDoc.',
        bullets: isEn
          ? [
              'Interactive PDF Canvas: handwritten signature pad, circular red stamp & black redaction boxes',
              'Visual Multi-PDF Organizer: merge files, reorder, rotate 90°, split ranges & auto page numbering',
              'Visual PDF Diff (flags changed money/dates) + 1-click PDF → editable VinaDoc / PNG',
            ]
          : [
              'Biên tập PDF trực tiếp: Ký tay điện tử, đóng mộc đỏ công ty, che mật & Watermark bảo mật',
              'Quản lý Trang PDF: Gộp nhiều tệp, sắp xếp, xoay 90°, tách trang & tự đánh số Trang X / Y',
              'So sánh 2 bản PDF cảnh báo đổi số tiền/ngày tháng + 1-chạm chuyển PDF sang VinaDoc',
            ],
        templateId: 'ws_word_bilingual_commercial_contract',
        ctaLabel: isEn ? 'Try Bilingual Contract & VinaPDF' : 'Mở thử Hợp đồng Song ngữ & VinaPDF',
        image: salesTeamImg,
        badge: isEn ? 'VINAPDF STUDIO · 100% LOCAL PRIVACY' : 'PHÂN HỆ VINAPDF · 100% BẢO MẬT TẠI MÁY',
      },
    ],
    [isEn]
  );

  const activeDemo = demoTabs.find((t) => t.id === activeTab) || demoTabs[0];

  const featuredCapabilities = useMemo(
    () => [
      {
        span: 'lg:col-span-2',
        icon: QrCode,
        accent: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50',
        kicker: isEn ? 'FINANCE & BILLING · 0Đ ON-DEVICE' : 'TÀI CHÍNH & CHỐT ĐƠN · 0Đ TẠI MÁY',
        title: isEn
          ? 'VinaInvoice Studio — 1-Tap Quote & VietQR Invoice'
          : 'VinaInvoice Studio — Báo giá & Hóa đơn VietQR 1-Chạm',
        desc: isEn
          ? 'Enter line items, select 0/8/10% VAT, auto-convert totals into Vietnamese words, and embed a scannable VietQR payment code pre-filled with the exact amount and invoice reference.'
          : 'Nhập danh mục hàng hóa, chọn VAT 0/8/10%, tự động đọc tổng tiền bằng chữ tiếng Việt và gắn ngay mã VietQR điền sẵn số tiền, nội dung chuyển khoản — xuất thẳng ra VinaDoc hoặc VinaSheet.',
        meta: isEn ? 'Saves 20 min per invoice · Zero formatting errors' : 'Tiết kiệm 20 phút/hóa đơn · Không sai lệch tiền chữ',
      },
      {
        span: 'lg:col-span-1',
        icon: Stamp,
        accent: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50',
        kicker: isEn ? 'PDF AUTOMATION · 0Đ' : 'ĐÓNG DẤU PDF · 0Đ',
        title: isEn ? 'Batch Red Stamp & Cross-Page Seal' : 'Đóng dấu Mộc đỏ & Giáp lai Hàng loạt',
        desc: isEn
          ? 'Upload multi-page PDFs, engrave a 3.6cm circular company seal, sign by hand, and auto-slice the cross-page seal along the right margin of all pages.'
          : 'Tải lên PDF nhiều trang, khắc mộc tròn chuẩn 3.6cm, ký tay trực tiếp và tự động cắt lát đóng dấu giáp lai dọc mép phải xuyên suốt toàn bộ hồ sơ.',
        meta: isEn ? '100% browser-local PDF processing' : 'Xử lý PDF 100% cục bộ tại trình duyệt',
      },
      {
        span: 'lg:col-span-1',
        icon: PenTool,
        accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50',
        kicker: isEn ? 'SECURE SIGNING · SHA-256' : 'KÝ SỐ HỢP ĐỒNG · SHA-256',
        title: isEn ? 'PIN-Protected Client eSign Portal' : 'Cổng Ký Hợp đồng Bảo mật Mã PIN',
        desc: isEn
          ? 'Send a PIN-gated review link so clients verify identity, draw their handwritten signature, and attach an immutable SHA-256 timestamp certificate.'
          : 'Tạo đường dẫn kèm mã PIN gửi đối tác mở xem, ký tay trực tiếp trên điện thoại/máy tính và gắn chứng thư mã băm SHA-256 chống sửa đổi.',
        meta: isEn ? 'Instant legal audit trail' : 'Lưu dấu thời gian & biên bản xác thực',
      },
      {
        span: 'lg:col-span-1',
        icon: Scale,
        accent: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50',
        kicker: isEn ? 'LEGAL QUALITY CONTROL' : 'PHÁP CHẾ VIỆT NAM',
        title: isEn ? 'Vietnamese Contract Cross-Check' : 'Kiểm tra Chéo Hợp đồng Tự động',
        desc: isEn
          ? 'Cross-verify numeric vs written amounts, date chronology, 10/13-digit Tax IDs & 12-digit Citizen IDs, plus mandatory legal clauses before signing.'
          : 'Rà soát tức thì độ khớp giữa tiền số và tiền bằng chữ, trình tự ngày hiệu lực, độ dài MST/CCCD và kiểm đủ điều khoản phạt, bảo mật, tranh chấp.',
        meta: isEn ? 'Export formal inspection report' : 'Xuất Biên bản Rà soát Pháp lý 1-chạm',
      },
      {
        span: 'lg:col-span-1',
        icon: FileStack,
        accent: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50',
        kicker: isEn ? 'BATCH FILES & PUBLISHING' : 'XỬ LÝ TỆP & XUẤT BẢN',
        title: isEn ? 'Batch PDF Lab & Standalone Mini Wiki' : 'Xử lý Tệp Hàng loạt & Xuất bản Mini Wiki',
        desc: isEn
          ? 'Merge PDFs/images, split page ranges, apply security watermarks locally at 0đ — and publish multi-tab handbooks into searchable standalone HTML pages.'
          : 'Ghép nhiều PDF/ảnh, tách trang theo phạm vi, đóng Watermark bảo mật tại máy — đồng thời xuất bản VinaDoc đa Tab thành trang Web Mini Wiki độc lập.',
        meta: isEn ? 'No cloud upload needed for local files' : 'Không cần tải tệp mật lên máy chủ ngoài',
      },
    ],
    [isEn]
  );

  const rolePlaybooks: Record<
    RoleTabId,
    {
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      title: string;
      summary: string;
      outcomes: string[];
      templateId: string;
      templateLabel: string;
    }
  > = {
    hr: {
      label: isEn ? 'HR & Admin' : 'Hành chính & Nhân sự',
      icon: Building2,
      title: isEn
        ? 'Standardize official dispatches, SOP handbooks & payroll in minutes'
        : 'Chuẩn hóa công văn Nghị định 30, Sổ tay SOP & Bảng chấm công tăng ca',
      summary: isEn
        ? 'Eliminate manual spacing fixes on official decrees, merge batch labor contracts with live variables, and publish searchable internal SOP wikis.'
        : 'Chấm dứt cảnh căn chỉnh lề Quốc hiệu thủ công, trộn hàng loạt hợp đồng lao động bằng Biến sống SSoT và xuất bản Sổ tay quy trình nội bộ cho nhân sự mới.',
      outcomes: isEn
        ? [
            '1-click Decree 30/2020 official header, margins & signature blocks',
            'Automated attendance, OT calculation & PIT (=THUETNCN) payroll sheet',
            'Standalone Mini Wiki publishing for onboarding handbooks',
          ]
        : [
            'Tự động dàn Quốc hiệu, Tiêu ngữ, số ký hiệu và khối ký chuẩn Nghị định 30',
            'Bảng chấm công, tính tăng ca (OT) và thuế TNCN tự động 100% công thức sống',
            'Xuất bản Sổ tay SOP nhiều Tab thành trang Web nội bộ tra cứu tức thì',
          ],
      templateId: 'ws_word_sop_handbook',
      templateLabel: isEn ? 'Open SOP Handbook Template' : 'Mở mẫu Sổ tay Quy trình SOP',
    },
    finance: {
      label: isEn ? 'Finance & Sales' : 'Kế toán & Kinh doanh',
      icon: Calculator,
      title: isEn
        ? 'Close deals faster with VietQR quotes, VAT ledgers & live ROI sheets'
        : 'Chốt đơn nhanh hơn với Báo giá VietQR, Sổ VAT & Mô hình Dòng tiền ROI',
      summary: isEn
        ? 'Draft polished proposals, issue VietQR-ready invoices with Vietnamese amount-in-words, and track cashflow & break-even points in VinaSheet.'
        : 'Tạo đề xuất B2B thuyết phục, xuất hóa đơn/báo giá tích hợp mã VietQR chuẩn xác từng đồng và theo dõi điểm hòa vốn, dòng tiền dự án trực quan.',
      outcomes: isEn
        ? [
            'VinaInvoice Studio with VAT 0/8/10% and auto-filled VietQR codes',
            'Cashflow, Payback Period & Project ROI spreadsheet with live formulas',
            'Executive B2B Sales Proposal deck ready for client presentations',
          ]
        : [
            'VinaInvoice Studio tính VAT 0/8/10%, đọc tiền chữ và sinh mã VietQR 1-chạm',
            'Bảng tính Dòng tiền, Điểm hòa vốn & ROI dự án tự động cập nhật chỉ số',
            'Bộ Slide Chào thầu B2B chuyên nghiệp trình bày trực tiếp trước khách hàng',
          ],
      templateId: 'ws_excel_project_roi',
      templateLabel: isEn ? 'Open Project ROI Model' : 'Mở mẫu Dòng tiền & ROI',
    },
    legal: {
      label: isEn ? 'Legal & Contracts' : 'Pháp chế & Hợp đồng',
      icon: ShieldCheck,
      title: isEn
        ? 'Audit clauses, seal multi-page PDFs & collect PIN-verified signatures'
        : 'Rà soát rủi ro hợp đồng, Đóng dấu giáp lai PDF & Ký số bảo mật',
      summary: isEn
        ? 'Catch mismatched numeric vs written totals before printing, apply cross-page seals across 30-page PDFs in 3 seconds, and lock final approvals.'
        : 'Phát hiện sớm sai lệch số tiền giữa số và chữ, đóng mộc tròn & giáp lai hồ sơ PDF nhiều trang trong vài giây và gửi Cổng Ký xác thực mã PIN.',
      outcomes: isEn
        ? [
            'Automated Vietnamese Contract Cross-Check (Tax ID, Citizen ID, dates, amounts)',
            'Batch PDF Red Stamp & Cross-Page Seal processed 100% locally',
            'Bilingual Vietnamese–English SLA Service Contract template ready to customize',
          ]
        : [
            'Kiểm tra chéo tự động tiền số ↔ chữ, MST 10/13 số, CCCD 12 số và ngày hiệu lực',
            'Đóng dấu mộc đỏ & cắt giáp lai dọc mép phải PDF hoàn toàn tại máy',
            'Mẫu Hợp đồng Dịch vụ & Phụ lục SLA Song ngữ Việt–Anh chuẩn pháp lý',
          ],
      templateId: 'ws_word_sla_contract',
      templateLabel: isEn ? 'Open Bilingual SLA Contract' : 'Mở mẫu Hợp đồng SLA Song ngữ',
    },
    student: {
      label: isEn ? 'Students & Research' : 'Sinh viên & Học thuật',
      icon: GraduationCap,
      title: isEn
        ? 'Write theses, format citations & rehearse defense decks completely free'
        : 'Làm khóa luận, trích dẫn tài liệu & trình bày Slide bảo vệ miễn phí 0đ',
      summary: isEn
        ? 'Focus on research instead of layout glitches: automatic numbering, APA/IEEE bibliography, voice note capture, and crisp academic defense slides.'
        : 'Tập trung toàn bộ vào nội dung nghiên cứu: đánh số đề mục tự động, quản lý trích dẫn chuẩn, đọc giọng nói ghi chép bài giảng và bộ Slide bảo vệ ấn tượng.',
      outcomes: isEn
        ? [
            '100% Free forever plan for students & individual learners',
            'Academic thesis layouts with clean A4 pagination and bibliography manager',
            'Thesis defense slide templates with KPI highlights and presenter notes',
          ]
        : [
            'Gói Sinh viên & Cá nhân miễn phí 0đ trọn đời, không giới hạn tệp mở cục bộ',
            'Đánh số mục lục tự động, phân trang A4 chuẩn quy chế in ấn đại học',
            'Bộ Slide Bảo vệ Khóa luận có sẵn thẻ kết quả nghiên cứu & ghi chú thuyết trình',
          ],
      templateId: 'ws_ppt_thesis',
      templateLabel: isEn ? 'Open Thesis Defense Deck' : 'Mở mẫu Slide Bảo vệ Khóa luận',
    },
  };

  const pricingPlans = useMemo(() => {
    const basicMonthly = cmsConfig.basicPriceMonthly || 29000;
    const proMonthly = cmsConfig.proPriceMonthly || 49000;
    const entMonthly = cmsConfig.enterprisePriceMonthly || 119000;
    const isAnnual = billingCycle === 'annual';

    return [
      {
        code: 'student_free' as const,
        name: isEn ? 'Student & Personal' : 'Sinh viên & Cá nhân',
        tagline: isEn ? 'Essential office & 0đ local tools' : 'Trọn bộ văn phòng cơ bản & tiện ích 0đ',
        price: 0,
        unit: isEn ? '/ forever' : '/ trọn đời',
        highlight: false,
        cta: isEn ? 'Start Free Now' : 'Dùng miễn phí ngay',
        features: isEn
          ? [
              'Full VinaDoc, VinaSheet & VinaSlide editors',
              'Export .DOCX, .XLSX, .PPTX & Print A4 PDF',
              '55+ on-device 0đ office & PDF utilities',
              'Core Vietnamese templates & thesis layouts',
            ]
          : [
              'Đầy đủ trình soạn VinaDoc, VinaSheet, VinaSlide',
              'Xuất nhập chuẩn .DOCX, .XLSX, .PPTX & In PDF A4',
              '55+ tiện ích văn phòng & xử lý PDF 0đ tại máy',
              'Kho mẫu sinh viên, hành chính cơ bản & sao lưu cục bộ',
            ],
      },
      {
        code: 'basic' as const,
        name: isEn ? 'Standard' : 'Gói Cơ bản',
        tagline: isEn ? 'For freelancers & daily pros' : 'Cho chuyên viên & hộ kinh doanh',
        price: isAnnual ? Math.round(basicMonthly * annualFactor) : basicMonthly,
        unit: isEn ? '/ user / mo' : '/ người / tháng',
        highlight: false,
        cta: isEn ? 'Choose Standard' : 'Đăng ký Gói Cơ bản',
        features: isEn
          ? [
              'Everything in Free + Cloud Sync across devices',
              'VinaInvoice Studio with VietQR & VAT 0/8/10%',
              'Batch PDF Seal, Merge, Split & Watermark Lab',
              'Full Executive & Finance Template Library',
            ]
          : [
              'Mọi tính năng miễn phí + Đồng bộ Đám mây đa thiết bị',
              'VinaInvoice Studio tạo báo giá, hóa đơn kèm mã VietQR',
              'Đóng dấu Mộc đỏ, Giáp lai PDF & Xử lý tệp hàng loạt',
              'Mở khóa trọn bộ Kho mẫu Doanh nghiệp & Tài chính',
            ],
      },
      {
        code: 'pro' as const,
        name: isEn ? 'VinaOffice Pro' : 'VinaOffice Pro',
        tagline: isEn ? 'Most popular for SMEs & teams' : 'Phổ biến nhất cho Doanh nghiệp SME',
        price: isAnnual ? Math.round(proMonthly * annualFactor) : proMonthly,
        unit: isEn ? '/ user / mo' : '/ người / tháng',
        highlight: true,
        cta: isEn ? 'Start Pro Trial' : 'Chọn VinaOffice Pro',
        features: isEn
          ? [
              'Everything in Standard + AI Drafting & OCR',
              'PIN-Protected Client eSign Portal + SHA-256',
              'Contract Legal Cross-Check & Live SSoT Variables',
              'Mini Wiki HTML Publishing + Priority Support',
            ]
          : [
              'Mọi tính năng Cơ bản + Trợ lý soạn thảo & OCR thông minh',
              'Cổng Ký Hợp đồng Bảo mật Mã PIN & Chứng thư SHA-256',
              'Kiểm tra chéo Pháp lý Hợp đồng & Biến sống SSoT',
              'Xuất bản Mini Wiki độc lập + Hỗ trợ ưu tiên 1-1',
            ],
      },
      {
        code: 'enterprise' as const,
        name: isEn ? 'Enterprise' : 'Doanh nghiệp',
        tagline: isEn ? 'Custom deployment & VAT billing' : 'Triển khai riêng, phân quyền & hóa đơn VAT',
        price: isAnnual ? Math.round(entMonthly * annualFactor) : entMonthly,
        unit: isEn ? '/ user / mo' : '/ người / tháng',
        highlight: false,
        cta: isEn ? 'Request Enterprise Quote' : 'Nhận báo giá VAT',
        features: isEn
          ? [
              'Admin CMS Role Controls & Team Audit Logs',
              'Custom Branded Templates & Company Profiles',
              'Dedicated Onboarding & VAT Red Invoice',
              '99.9% SLA & Priority Engineering Channel',
            ]
          : [
              'Phân quyền Quản trị CMS chi tiết & Nhật ký kiểm toán',
              'Thiết kế riêng Kho mẫu thương hiệu & Hồ sơ doanh nghiệp',
              'Đào tạo triển khai trực tiếp & Xuất hóa đơn đỏ VAT',
              'Cam kết SLA 99,9% & Kênh kỹ thuật hỗ trợ riêng',
            ],
      },
    ];
  }, [cmsConfig, billingCycle, annualFactor, isEn]);

  const faqs = useMemo(
    () => [
      {
        q: isEn
          ? 'Are VinaOffice files compatible with .DOCX, .XLSX, .PPTX and PDF?'
          : 'Tệp tạo trên VinaOffice có mở và xuất chuẩn .DOCX, .XLSX, .PPTX và PDF không?',
        a: isEn
          ? 'Yes. You can import existing .DOCX, .XLSX, .PPTX, .CSV, and .PDF files directly from your computer and export clean standard office formats or print-ready A4 PDFs with zero font distortion.'
          : 'Hoàn toàn tương thích. Bạn có thể mở trực tiếp tệp .DOCX, .XLSX, .PPTX, .CSV, .PDF sẵn có từ máy tính và xuất ngược lại các định dạng văn phòng phổ thông hoặc PDF A4 chuẩn in không vỡ bố cục.',
      },
      {
        q: isEn
          ? 'Do the PDF sealing, merging and VietQR invoice tools upload my confidential files?'
          : 'Công cụ Đóng dấu Giáp lai PDF, Ghép tệp và Hóa đơn VietQR có tải tệp mật lên máy chủ không?',
        a: isEn
          ? 'No. All PDF stamping, cross-page sealing, merging, splitting, watermarking, contract cross-checking, and VietQR generation run 100% locally inside your browser at 0đ cost.'
          : 'Không. Toàn bộ tác vụ đóng mộc đỏ, cắt giáp lai PDF, ghép/tách tệp, đóng Watermark, kiểm tra chéo hợp đồng và tạo mã VietQR đều chạy 100% cục bộ trên trình duyệt máy bạn với chi phí 0đ.',
      },
      {
        q: isEn
          ? 'How fast can our company switch and get a VAT invoice?'
          : 'Doanh nghiệp triển khai cho 20–200 nhân sự mất bao lâu và có xuất hóa đơn VAT không?',
        a: isEn
          ? 'Teams start working in under 5 minutes straight from the browser—no installation needed. We issue full Vietnamese electronic VAT invoices and provide dedicated onboarding sessions.'
          : 'Nhân sự chỉ cần mở trình duyệt là làm việc được ngay trong 5 phút, không phải cài đặt phức tạp. VinaOffice cung cấp hợp đồng đầy đủ, xuất hóa đơn điện tử VAT chuẩn và hỗ trợ đào tạo theo phòng ban.',
      },
      {
        q: isEn
          ? 'Can we try VinaOffice without registering a credit card?'
          : 'Có thể dùng thử ngay mà không cần thẻ tín dụng hay cài đặt không?',
        a: isEn
          ? 'Yes. Enter your email at the top of the page to open the full workspace immediately. Students and individual users also have permanent access to the 0đ plan.'
          : 'Có. Chỉ cần nhập địa chỉ email ở đầu trang là bạn mở ngay không gian làm việc đầy đủ tính năng. Sinh viên và cá nhân còn được sử dụng gói miễn phí 0đ lâu dài.',
      },
      {
        q: isEn
          ? 'How does the PIN-protected Client eSign Portal work?'
          : 'Cổng Ký Hợp đồng Bảo mật Mã PIN hoạt động như thế nào?',
        a: isEn
          ? 'From the Utility Hub, load your contract text, generate a unique PIN + shareable review mode, let your partner verify the PIN and draw their signature, then download the signed document stamped with a SHA-256 integrity hash and timestamp.'
          : 'Bạn đưa nội dung hợp đồng vào Cổng Ký, hệ thống sinh mã PIN bảo mật. Đối tác nhập đúng mã PIN để rà soát điều khoản, ký tay trực tiếp và nhận bản hợp đồng hoàn chỉnh kèm dấu thời gian và mã băm SHA-256 xác thực toàn vẹn.',
      },
    ],
    [isEn]
  );

  const currentRole = rolePlaybooks[activeRole];

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased selection:bg-blue-600 selection:text-white">
      {/* Optional CMS Top Notice Strip */}
      {cmsConfig.announcementEnabled && cmsConfig.announcementText && (
        <div
          className={`px-4 py-2 text-center text-xs font-medium border-b ${
            cmsConfig.announcementType === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-900'
              : cmsConfig.announcementType === 'promo'
              ? 'bg-blue-600 text-white border-blue-700'
              : 'bg-slate-900 text-slate-100 border-slate-800'
          }`}
        >
          {cmsConfig.announcementText}
        </div>
      )}

      {/* Clean 3-Zone Header Navigation */}
      <header className="sticky top-0 z-40 h-16 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Brand Wordmark */}
          <a href="#top" className="flex items-center gap-2.5 shrink-0">
            <img
              src={BRAND_LOGO_URL}
              alt="VinaOffice AI"
              className="w-8 h-8 rounded-lg object-contain"
            />
            <div className="flex flex-col leading-none">
              <span className="text-[15px] font-extrabold tracking-tight text-slate-950 dark:text-white">
                VinaOffice<span className="text-blue-600 dark:text-blue-400"> AI</span>
              </span>
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                {isEn ? 'Vietnamese Office Suite' : 'Bộ Văn Phòng Doanh Nghiệp Việt'}
              </span>
            </div>
          </a>

          {/* Center: 4 Concise Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
            <a href="#showcase" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap">
              {isEn ? 'Product' : 'Sản phẩm'}
            </a>
            <a href="#features" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap">
              {isEn ? 'Capabilities' : 'Tính năng'}
            </a>
            <a href="#roi" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap">
              {isEn ? 'Savings' : 'Tiết kiệm'}
            </a>
            <a href="#pricing" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap">
              {isEn ? 'Pricing' : 'Bảng giá'}
            </a>
          </nav>

          {/* Right: Minimal Utility + 1 Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton lang={lang} />
            <button
              type="button"
              onClick={() => onChangeLang(isEn ? 'vi' : 'en')}
              className="hidden sm:inline-flex items-center justify-center px-2.5 h-9 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              title={isEn ? 'Chuyển sang Tiếng Việt' : 'Switch to English'}
            >
              {isEn ? 'VI' : 'EN'}
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => requestOneTapTrial()}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <span>{isSignedIn ? (isEn ? 'Open Workspace' : 'Vào Không gian') : isEn ? 'Try Free' : 'Dùng thử ngay'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 px-4 py-3 space-y-2">
            {[
              { href: '#showcase', label: isEn ? 'Product' : 'Sản phẩm' },
              { href: '#features', label: isEn ? 'Capabilities' : 'Tính năng nổi bật' },
              { href: '#roi', label: isEn ? 'Savings Calculator' : 'Tính mức tiết kiệm' },
              { href: '#pricing', label: isEn ? 'Pricing' : 'Bảng giá' },
              { href: '#consultation', label: isEn ? 'Contact Sales' : 'Nhận tư vấn' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="block py-2 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* HERO SECTION — Editorial Split with Immediate 1-Tap Trial & High-Craft Visual */}
      <section id="top" className="relative overflow-hidden border-b border-slate-200/70 dark:border-slate-800/80 bg-gradient-to-b from-slate-50/90 via-white to-white dark:from-slate-900/50 dark:via-slate-950 dark:to-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
                {isEn
                  ? 'VINADOC · VINASHEET · VINASLIDE · VINAPDF · 60+ ON-DEVICE TOOLS'
                  : 'VINADOC · VINASHEET · VINASLIDE · VINAPDF · 60+ TIỆN ÍCH 0Đ'}
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.08]">
                {isEn ? (
                  <>
                    4-in-1 Office Suite built for{' '}
                    <span className="text-blue-600 dark:text-blue-400">Vietnamese teams</span>.
                  </>
                ) : (
                  <>
                    Bộ Văn phòng 4-trong-1{' '}
                    <span className="text-blue-600 dark:text-blue-400">vượt trội cho doanh nghiệp Việt</span>.
                  </>
                )}
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {isEn
                  ? 'Replace 5 separate subscriptions with one blazing-fast browser suite: Decree 30 A4 documents, live tax & KPI spreadsheets, Pro pitch decks, and a dedicated local VinaPDF Studio for signing, red stamps, redaction & visual diff.'
                  : 'Thay thế 5 phần mềm rời rạc bằng 1 nền tảng duy nhất: Soạn thảo A4 chuẩn Nghị định 30, Bảng tính tài chính & KPI, Trình chiếu Pro và Phân hệ VinaPDF ký tay, đóng dấu đỏ, che mật, so sánh phiên bản 100% tại máy.'}
              </p>

              {/* 1-Tap Email Trial Bar */}
              <form onSubmit={handleHeroTrialSubmit} className="space-y-2 max-w-xl">
                <div className="flex flex-col sm:flex-row gap-2.5">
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
                          ? 'Enter work or student email...'
                          : 'Nhập email công việc hoặc sinh viên...'
                      }
                      className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-sm shadow-blue-600/20"
                  >
                    <span>{isEn ? 'Launch Free Workspace' : 'Mở Dùng thử 1-Chạm'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                {heroEmailError && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {heroEmailError}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    {isEn ? 'No credit card required' : 'Không cần thẻ tín dụng'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    {isEn ? 'Opens .DOCX, .XLSX, .PPTX & PDF' : 'Tương thích .DOCX, .XLSX, .PPTX, PDF'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    {isEn ? 'Runs right in your browser' : 'Mở ngay trên trình duyệt, không cần cài'}
                  </span>
                </div>
              </form>
            </div>

            {/* Right Visual Showcase Frame */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 shadow-2xl shadow-slate-900/10 dark:shadow-black/40">
                <EditorialImage
                  src={heroBoardroomImg}
                  alt={isEn ? 'Modern Vietnamese executive office workspace' : 'Không gian làm việc văn phòng hiện đại VinaOffice AI'}
                  className="w-full aspect-[16/10] object-cover"
                />
                {/* Crisp Bottom Caption Overlay */}
                <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-5 py-4 grid grid-cols-3 gap-4 divide-x divide-slate-200 dark:divide-slate-800">
                  <div>
                    <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-slate-950 dark:text-white">
                      55+
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      {isEn ? '0đ local office tools' : 'Tiện ích 0đ chạy tại máy'}
                    </div>
                  </div>
                  <div className="pl-4">
                    <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                      -81%
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      {isEn ? 'Annual license cost' : 'Chi phí bản quyền mỗi năm'}
                    </div>
                  </div>
                  <div className="pl-4">
                    <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      100%
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      {isEn ? 'Decree 30 & VietQR ready' : 'Chuẩn Nghị định 30 & VietQR'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Module Core Architecture Strip */}
          <div className="mt-10 pt-8 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                tab: 'doc' as const,
                icon: FileText,
                name: 'VinaDoc',
                color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-400',
                desc: isEn
                  ? 'Full A4 pages, per-page footers, Decree 30 Auto-Fix & Batch Mail Merge'
                  : 'Phân trang A4 chuẩn từng tờ, Footer mỗi trang, chuẩn hóa NĐ 30 & Trộn thư',
              },
              {
                tab: 'sheet' as const,
                icon: FileSpreadsheet,
                name: 'VinaSheet',
                color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400',
                desc: isEn
                  ? 'Live formulas =THUETNCN(), =DOCSO(), Pivot tables & Executive KPI Dashboard'
                  : 'Công thức sống =THUETNCN(), =DOCSO(), Pivot & KPI Dashboard điều hành',
              },
              {
                tab: 'slide' as const,
                icon: Presentation,
                name: 'VinaSlide',
                color: 'text-orange-600 bg-orange-50 dark:bg-orange-950/50 dark:text-orange-400',
                desc: isEn
                  ? 'Slide Master Brand Kit, Layer Panel, A4 Handout PDF & 1-click to VinaDoc'
                  : 'Slide Master Brand Kit, quản lý Layer, Handout PDF A4 & xuất VinaDoc',
              },
              {
                tab: 'pdf' as const,
                icon: FileCheck2,
                name: 'VinaPDF',
                color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50 dark:text-rose-400',
                desc: isEn
                  ? 'Handwritten sign, red stamp, redaction, merge/split & visual PDF diff locally'
                  : 'Ký tay, đóng dấu đỏ, che mật, gộp/tách/xoay & so sánh 2 bản PDF tại máy',
              },
            ].map((mod) => {
              const Icon = mod.icon;
              return (
                <a
                  key={mod.name}
                  href="#showcase"
                  onClick={() => setActiveTab(mod.tab)}
                  className="group p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-blue-500 transition-all flex items-start gap-3 shadow-2xs"
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${mod.color}`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-950 dark:text-white group-hover:text-blue-600 transition-colors">
                      {mod.name}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{mod.desc}</p>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* INTERACTIVE PRODUCT SHOWCASE — 4-Tab Suite Explorer */}
      <section id="showcase" className="py-16 lg:py-22 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
              {isEn ? 'UNIFIED WORKSPACE' : 'HỆ SINH THÁI ĐỒNG BỘ'}
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              {isEn
                ? 'Four specialized studios inside one tab.'
                : 'Bốn phân hệ chuyên sâu trong cùng một không gian.'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              {isEn
                ? 'Switch seamlessly between drafting official documents, running financial models, presenting slides, and closing signed contracts.'
                : 'Chuyển mượt giữa soạn thảo văn bản, phân tích tài chính, thiết kế Slide và ký số hợp đồng mà không cần rời trình duyệt.'}
            </p>
          </div>

          {/* Tab Switcher */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {demoTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2.5 px-4 py-3.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 border-slate-950 dark:border-white shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-blue-400 dark:text-blue-600' : 'text-blue-600 dark:text-blue-400'
                    }`}
                  />
                  <span className="text-xs sm:text-[13px] font-bold leading-snug">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Showcase Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-6 p-6 sm:p-9 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    {activeDemo.badge}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-snug">
                    {activeDemo.headline}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeDemo.description}
                  </p>
                  <ul className="space-y-2.5 pt-1">
                    {activeDemo.bullets.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                        <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => requestOneTapTrial(activeDemo.templateId)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
                  >
                    <span>{activeDemo.ctaLabel}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#pricing"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <span>{isEn ? 'Compare Plans' : 'Xem bảng giá'}</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[400px] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-slate-900">
                <EditorialImage
                  src={activeDemo.image}
                  alt={activeDemo.headline}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ASYMMETRIC BENTO GRID — Flagship & Newly Shipped Capabilities */}
      <section id="features" className="py-16 lg:py-22 bg-slate-50/80 dark:bg-slate-900/40 border-y border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
                {isEn ? 'BUILT FOR REAL OPERATIONS' : 'ĐỘT PHÁ NGHIỆP VỤ THỰC CHIẾN'}
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {isEn
                  ? 'Every tedious Vietnamese office task — automated in 1 click.'
                  : 'Mọi nghiệp vụ văn phòng tốn thời gian nhất — nay xử lý trong 1 chạm.'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => requestOneTapTrial()}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 dark:text-blue-400 hover:underline self-start md:self-auto whitespace-nowrap"
            >
              <span>{isEn ? 'Explore all 55+ utilities' : 'Trải nghiệm ngay 55+ tiện ích'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredCapabilities.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className={`${item.span} rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between space-y-5 hover:border-blue-500/60 transition-colors`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.accent}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {item.kicker}
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold tracking-tight text-slate-950 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>{item.meta}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ROLE-BASED PLAYBOOKS */}
      <section className="py-16 lg:py-22 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="max-w-xl space-y-2">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
                {isEn ? 'BY DEPARTMENT' : 'TỐI ƯU THEO PHÒNG BAN'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {isEn ? 'Ready-made workflows for every team.' : 'Quy trình sẵn sàng cho từng bộ phận.'}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {(Object.keys(rolePlaybooks) as RoleTabId[]).map((rk) => {
                const r = rolePlaybooks[rk];
                const RIcon = r.icon;
                const active = activeRole === rk;
                return (
                  <button
                    key={rk}
                    type="button"
                    onClick={() => setActiveRole(rk)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <RIcon className="w-3.5 h-3.5" />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white leading-snug">
                {currentRole.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {currentRole.summary}
              </p>
              <ul className="space-y-2.5 pt-1">
                {currentRole.outcomes.map((out, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                    <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{out}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {isEn ? 'INSTANT TEMPLATE START' : 'MỞ MẪU THỰC TẾ NGAY'}
              </div>
              <div className="text-base font-bold text-slate-950 dark:text-white">
                {currentRole.templateLabel}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {isEn
                  ? 'Pre-built layout with Vietnamese corporate standards, live formulas, and 1-click export to DOCX/XLSX/PPTX.'
                  : 'Bố cục đã tinh chỉnh sẵn chuẩn doanh nghiệp Việt, đầy đủ công thức sống và xuất ngay ra tệp văn phòng chuẩn.'}
              </p>
              <button
                type="button"
                onClick={() => requestOneTapTrial(currentRole.templateId)}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 hover:opacity-90 text-xs font-bold inline-flex items-center justify-center gap-2 transition-opacity"
              >
                <span>{currentRole.templateLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE ROI COST-SAVING CALCULATOR */}
      <section id="roi" className="py-16 lg:py-22 bg-slate-950 text-white border-y border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-400">
              {isEn ? 'COST EFFICIENCY CALCULATOR' : 'BÀI TOÁN TIẾT KIỆM CHI PHÍ'}
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {isEn
                ? 'Cut annual software spend by over 80% while gaining local automation.'
                : 'Giảm hơn 80% chi phí bản quyền mỗi năm, tăng thêm 55+ tiện ích tự động.'}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {isEn
                ? 'Drag the slider to match your team size and compare typical international office subscriptions (~260,000 VND/seat/month) against VinaOffice Pro.'
                : 'Kéo thanh chọn quy mô nhân sự để so sánh chi phí gói văn phòng quốc tế truyền thống (~260.000đ/người/tháng) với gói VinaOffice Pro thanh toán theo năm.'}
            </p>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-slate-900 border border-slate-800 p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="roi-seats-slider" className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {isEn ? 'Team Size (Seats)' : 'Quy mô nhân sự sử dụng'}
              </label>
              <span className="text-2xl font-extrabold font-mono tabular-nums text-white">
                {roiTeamSeats} {isEn ? 'seats' : 'nhân sự'}
              </span>
            </div>

            <input
              id="roi-seats-slider"
              type="range"
              min={5}
              max={500}
              step={5}
              value={roiTeamSeats}
              onChange={(e) => setRoiTeamSeats(Number(e.target.value))}
              className="w-full accent-blue-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-500">
              <span>5</span>
              <span>50</span>
              <span>150</span>
              <span>300</span>
              <span>500</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
              <div>
                <div className="text-xs text-slate-400">
                  {isEn ? 'Annual Savings' : 'Tiết kiệm mỗi năm'}
                </div>
                <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-emerald-400 mt-1">
                  {formatVnd(roiMetrics.annualSavingsVnd, isEn)}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isEn ? `Saves ${roiMetrics.savingsPct}% per year` : `Giảm ${roiMetrics.savingsPct}% ngân sách`}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">
                  {isEn ? 'VinaOffice Pro Total/Yr' : 'Chi phí VinaOffice/năm'}
                </div>
                <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-white mt-1">
                  {formatVnd(roiMetrics.annualVinaCost, isEn)}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {formatVnd(roiMetrics.vinaProAnnualPerSeat, isEn)}/{isEn ? 'seat/mo' : 'người/tháng'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">
                  {isEn ? 'Team Hours Reclaimed' : 'Giờ làm việc tiết kiệm'}
                </div>
                <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-blue-400 mt-1">
                  {roiMetrics.hoursSavedPerMonth.toLocaleString(isEn ? 'en-US' : 'vi-VN')}h
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isEn ? 'per month across team' : 'mỗi tháng cho cả đội ngũ'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TRANSPARENT PRICING MATRIX */}
      <section id="pricing" className="py-16 lg:py-22 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-xl space-y-2">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
                {isEn ? 'SIMPLE PRICING' : 'BẢNG GIÁ MINH BẠCH'}
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {isEn ? 'Start free. Scale when your team grows.' : 'Bắt đầu miễn phí 0đ. Mở rộng theo quy mô.'}
              </h2>
            </div>

            {/* Monthly / Annual Switch */}
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  billingCycle === 'monthly'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isEn ? 'Monthly' : 'Theo tháng'}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  billingCycle === 'annual'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isEn
                  ? `Annual (-${cmsConfig.annualDiscountPct || 20}%)`
                  : `Theo năm (-${cmsConfig.annualDiscountPct || 20}%)`}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {pricingPlans.map((plan) => (
              <div
                key={plan.code}
                className={`rounded-2xl p-6 flex flex-col justify-between border transition-colors ${
                  plan.highlight
                    ? 'bg-slate-950 dark:bg-slate-900 text-white border-blue-600 ring-1 ring-blue-600'
                    : 'bg-white dark:bg-slate-900/60 text-slate-900 dark:text-white border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-extrabold">{plan.name}</h3>
                      {plan.highlight && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400">
                          {isEn ? 'RECOMMENDED' : 'ĐỀ XUẤT'}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        plan.highlight ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {plan.tagline}
                    </p>
                  </div>

                  <div className="pb-4 border-b border-slate-200/20 dark:border-slate-800">
                    <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums">
                      {formatVnd(plan.price, isEn)}
                    </div>
                    <div
                      className={`text-xs mt-0.5 ${
                        plan.highlight ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {plan.unit}
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-xs">
                    {plan.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            plan.highlight ? 'text-blue-400' : 'text-blue-600 dark:text-blue-400'
                          }`}
                        />
                        <span className={plan.highlight ? 'text-slate-200' : 'text-slate-700 dark:text-slate-300'}>
                          {f}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectPlan(plan.code)}
                  className={`mt-6 w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-colors ${
                    plan.highlight
                      ? 'bg-blue-600 hover:bg-blue-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white'
                  }`}
                >
                  {plan.cta}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ + ENTERPRISE CONSULTATION FORM */}
      <section id="consultation" className="py-16 lg:py-22 bg-slate-50/80 dark:bg-slate-900/40 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left: Compact FAQ Accordion */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
                {isEn ? 'COMMON QUESTIONS' : 'CÂU HỎI THƯỜNG GẶP'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {isEn ? 'Everything you need before switching.' : 'Giải đáp nhanh trước khi triển khai.'}
              </h2>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5">
              {faqs.map((item, idx) => {
                const open = openFaqIndex === idx;
                return (
                  <div key={idx} className="py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(open ? -1 : idx)}
                      className="w-full flex items-center justify-between gap-3 text-left"
                    >
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {open && (
                      <p className="mt-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Direct Contact Strip */}
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <Phone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                {cmsConfig.supportHotline || '1900 8868 24'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Headphones className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                {isEn ? 'Mon–Sat · 08:00–18:00 (GMT+7)' : 'Tư vấn triển khai T2–T7 · 08:00–18:00'}
              </span>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>
                  {copiedShareLink
                    ? isEn
                      ? 'Link copied'
                      : 'Đã sao chép link'
                    : isEn
                    ? 'Share page'
                    : 'Chia sẻ trang này'}
                </span>
              </button>
            </div>
          </div>

          {/* Right: Validated Lead & VAT Quote Form */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
              <div className="space-y-1.5 mb-6">
                <h3 className="text-xl font-extrabold text-slate-950 dark:text-white">
                  {isEn ? 'Request Demo & Official VAT Quote' : 'Đăng ký Demo & Nhận Báo giá VAT'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'Our solution specialist will contact you within 2 business hours with tailored onboarding.'
                    : 'Chuyên viên VinaOffice sẽ liên hệ trong 2 giờ làm việc kèm lộ trình triển khai & ưu đãi theo quy mô.'}
                </p>
              </div>

              {submittedRef ? (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-5 space-y-3">
                  <div className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                    {isEn ? 'Request received successfully!' : 'Đã ghi nhận yêu cầu tư vấn thành công!'}
                  </div>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
                    {isEn
                      ? `Reference code ${submittedRef}. Our team will reach out shortly.`
                      : `Mã hồ sơ ${submittedRef}. Chuyên viên phụ trách sẽ liên hệ tới bạn trong thời gian sớm nhất.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedRef(null)}
                    className="text-xs font-bold text-emerald-800 dark:text-emerald-200 underline"
                  >
                    {isEn ? 'Send another request' : 'Gửi thêm yêu cầu khác'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleConsultationSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {isEn ? 'Full Name *' : 'Họ và tên *'}
                      </label>
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={isEn ? 'Nguyen Minh Tuan' : 'Nguyễn Minh Tuấn'}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {isEn ? 'Phone or Work Email *' : 'Số điện thoại hoặc Email *'}
                      </label>
                      <input
                        required
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        placeholder={isEn ? '090x xxx xxx / email' : '090x xxx xxx hoặc email'}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {isEn ? 'Company / Organization' : 'Đơn vị / Công ty'}
                      </label>
                      <input
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder={isEn ? 'ABC Corporation' : 'Công ty Cổ phần...'}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {isEn ? 'Plan & Team Size' : 'Gói quan tâm & Quy mô'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={selectedPlan}
                          onChange={(e) => setSelectedPlan(e.target.value as PlanCode)}
                          className="h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        >
                          <option value="basic">{isEn ? 'Standard' : 'Cơ bản'}</option>
                          <option value="pro">VinaOffice Pro</option>
                          <option value="enterprise">{isEn ? 'Enterprise' : 'Doanh nghiệp'}</option>
                        </select>
                        <select
                          value={teamSize}
                          onChange={(e) => setTeamSize(e.target.value)}
                          className="h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        >
                          <option value="1 - 10">1 - 10</option>
                          <option value="10 - 50">10 - 50</option>
                          <option value="50 - 200">50 - 200</option>
                          <option value="200+">200+</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {isEn ? 'Specific Requirements (Optional)' : 'Nhu cầu cụ thể (Không bắt buộc)'}
                    </label>
                    <textarea
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={
                        isEn
                          ? 'E.g., need custom invoice templates, multi-branch approval workflow, VAT billing...'
                          : 'Vd: Cần triển khai mẫu hợp đồng riêng, xuất hóa đơn đỏ VAT, đào tạo cho 30 nhân sự...'
                      }
                      className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  {formError && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {submitting
                        ? isEn
                          ? 'Sending...'
                          : 'Đang gửi yêu cầu...'
                        : isEn
                        ? 'Send Consultation Request'
                        : 'Gửi yêu cầu tư vấn & báo giá'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* QUIET FOOTER */}
      <footer className="bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <img src={BRAND_LOGO_URL} alt="VinaOffice AI" className="w-6 h-6 rounded object-contain" />
            <span className="font-bold text-slate-900 dark:text-white">VinaOffice AI</span>
            <span>·</span>
            <span>{isEn ? 'All-in-One Vietnamese Office Suite' : 'Bộ Văn Phòng Toàn Diện Cho Người Việt'}</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#showcase" className="hover:text-slate-900 dark:hover:text-white">
              {isEn ? 'Product' : 'Sản phẩm'}
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white">
              {isEn ? 'Features' : 'Tính năng'}
            </a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white">
              {isEn ? 'Pricing' : 'Bảng giá'}
            </a>
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3" />
              <span>{isEn ? 'Local-first privacy' : 'Bảo mật tại máy'}</span>
            </span>
          </div>
        </div>
      </footer>

      {/* 1-TAP TRIAL EMAIL MODAL */}
      {trialModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-950 dark:text-white">
                  {isEn ? 'Launch VinaOffice Workspace' : 'Mở ngay Không gian VinaOffice'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isEn
                    ? 'Enter your email to open the selected template and save your progress.'
                    : 'Nhập email để mở ngay tài liệu và lưu giữ tiến độ làm việc của bạn.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrialModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleModalTrialSubmit} className="space-y-3.5">
              <input
                type="email"
                autoFocus
                required
                value={trialModalEmail}
                onChange={(e) => {
                  setTrialModalEmail(e.target.value);
                  if (trialModalError) setTrialModalError('');
                }}
                placeholder={isEn ? 'name@company.vn' : 'ten@congty.vn hoặc sinhvien@edu.vn'}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              />
              {trialModalError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{trialModalError}</p>
              )}
              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{isEn ? 'Open Workspace Now' : 'Vào làm việc ngay'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
