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
  FileText,
  FolderKanban,
  Gift,
  GraduationCap,
  Headphones,
  Home,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Menu,
  Moon,
  PenTool,
  Phone,
  Presentation,
  QrCode,
  Scale,
  ScanLine,
  Send,
  ShieldCheck,
  Stamp,
  Sun,
  User,
  Workflow,
  X,
} from 'lucide-react';
import type { AppLanguage, CmsConfigData } from '../types';
import { BRAND_LOGO_URL } from '../constants/branding';
import { PWAInstallButton } from './PwaWidgets';
import { VinaBottomNavBar } from './VinaBottomNavBar';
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
  userDisplayName?: string;
  userPhotoUrl?: string;
  onStartTrial: (email: string, templateId?: string) => void;
  onGoogleSignIn: () => Promise<{ ok: boolean; error?: string }>;
  onMemberEmailLogin: (email: string) => void;
  onEnterWorkspace: () => void;
  onSubmitTicket: (
    subject: string,
    message: string,
    priority: 'normal' | 'high' | 'urgent'
  ) => Promise<void>;
}

type DemoTabId = 'doc' | 'sheet' | 'slide' | 'pdf' | 'flow' | 'hub' | 'data';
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
        className={`flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-medium px-4 text-center ${className}`}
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
  userDisplayName = '',
  userPhotoUrl = '',
  onStartTrial,
  onGoogleSignIn,
  onMemberEmailLogin,
  onEnterWorkspace,
  onSubmitTicket,
}) => {
  const isEn = lang === 'en';
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeMobileTab, setActiveMobileTab] = useState<'home' | 'products' | 'pricing' | 'account'>('home');
  const [activeTab, setActiveTab] = useState<DemoTabId>('doc');
  const [activeRole, setActiveRole] = useState<RoleTabId>('hr');
  const [billingCycle, setBillingCycle] = useState<'monthly' | '3m' | '6m' | 'annual'>('annual');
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

  // Returning / Registered Member Sign-In Modal State
  const [memberLoginOpen, setMemberLoginOpen] = useState(false);
  const [memberEmail, setMemberEmail] = useState(initialTrialEmail);
  const [memberEmailError, setMemberEmailError] = useState('');
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const [googleSignInError, setGoogleSignInError] = useState('');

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
      ? 'VinaOffice AI – Cloud Office Suite & 65+ Free Tools'
      : 'VinaOffice AI – Văn Phòng Đám Mây & 65+ Tiện Ích 0đ';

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

  useEffect(() => {
    if (!memberLoginOpen && !trialModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMemberLoginOpen(false);
        setTrialModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [memberLoginOpen, trialModalOpen]);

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
    const hoursSavedPerMonth = Math.round(roiTeamSeats * 8.5);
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

  const openMemberLoginModal = () => {
    if (isSignedIn) {
      onEnterWorkspace();
      return;
    }
    setMemberEmail((prev) => prev || heroEmail || initialTrialEmail);
    setMemberEmailError('');
    setGoogleSignInError('');
    setTrialModalOpen(false);
    setMobileNavOpen(false);
    setMemberLoginOpen(true);
  };

  const handleGoogleSignInClick = async () => {
    setGoogleSignInError('');
    setGoogleSigningIn(true);
    try {
      const res = await onGoogleSignIn();
      if (res.ok) {
        setMemberLoginOpen(false);
      } else if (res.error) {
        setGoogleSignInError(res.error);
      }
    } finally {
      setGoogleSigningIn(false);
    }
  };

  const handleMemberEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = memberEmail.trim();
    if (!isValidEmail(cleaned)) {
      setMemberEmailError(
        isEn
          ? 'Please enter the email you registered with.'
          : 'Vui lòng nhập đúng email bạn đã đăng ký trước đó.'
      );
      return;
    }
    setMemberEmailError('');
    setHeroEmail(cleaned);
    setMemberLoginOpen(false);
    onMemberEmailLogin(cleaned);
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
      const planLabelMap: Record<PlanCode, string> = isEn
        ? {
            student_free: 'Students & Pupils (0đ)',
            basic: 'Individual & Freelancer (from 19k/mo)',
            pro: 'VinaOffice Pro',
            enterprise: 'Enterprise Plan',
          }
        : {
            student_free: 'Học sinh & Sinh viên (0đ)',
            basic: 'Cá nhân đi làm & Freelancer (từ 19k/tháng)',
            pro: 'Gói VinaOffice Pro',
            enterprise: 'Gói Doanh nghiệp',
          };
      const cycleLabel = isEn
        ? billingCycle === '3m'
          ? '3-Month Promo (-10%)'
          : billingCycle === '6m'
          ? '6-Month Promo (-18%)'
          : billingCycle === 'annual'
          ? '1-Year Promo (-28%)'
          : 'Monthly'
        : billingCycle === '3m'
        ? 'Khuyến mãi 3 tháng (-10%)'
        : billingCycle === '6m'
        ? 'Khuyến mãi 6 tháng (-18%)'
        : billingCycle === 'annual'
        ? 'Khuyến mãi 1 năm (-28%)'
        : 'Thanh toán 1 tháng';
      const subject = isEn
        ? `[Sales Inquiry] ${planLabelMap[selectedPlan]} — ${company.trim() || fullName.trim()}`
        : `[Tư vấn Bán hàng] ${planLabelMap[selectedPlan]} — ${company.trim() || fullName.trim()}`;
      const message = isEn
        ? [
            `Full Name: ${fullName.trim()}`,
            `Contact: ${contact.trim()}`,
            `Company: ${company.trim() || 'Not provided'}`,
            `Team Size: ${teamSize}`,
            `Selected Plan: ${planLabelMap[selectedPlan]} (${cycleLabel})`,
            `Notes: ${note.trim() || 'Deployment consultation & VAT invoice quote'}`,
          ].join('\n')
        : [
            `Họ tên: ${fullName.trim()}`,
            `Liên hệ: ${contact.trim()}`,
            `Đơn vị / Công ty: ${company.trim() || 'Chưa cung cấp'}`,
            `Quy mô nhân sự: ${teamSize}`,
            `Gói quan tâm: ${planLabelMap[selectedPlan]} (${cycleLabel})`,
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
        shortLabel: 'VinaDoc',
        label: isEn ? 'VinaDoc · Decree 30' : 'VinaDoc · NĐ 30',
        headline: isEn
          ? 'Full-page A4 editor with Legal Risk Radar, Smart Fields, Bilingual Redline & Studio Voice'
          : 'Soạn thảo A4 chuẩn Nghị định 30 tích hợp Radar Pháp lý, Trường thông minh & Giọng đọc Studio',
        description: isEn
          ? 'Every page prints exactly as designed with per-page footers, 1-click Decree 30 Auto-Fix, instant Vietnamese legal clause audit, auto bilingual amount-in-words, customizable Studio AI Read Aloud voices, and live Voice Dictation.'
          : 'Mỗi trang A4 hiển thị và in ra chuẩn từng milimet kèm Footer đánh số trang, tự chuẩn hóa Nghị định 30/2020 chỉ 1 chạm, quét rủi ro điều khoản hợp đồng, tự đọc tiền bằng chữ song ngữ Việt-Anh, Đọc to tùy biến giọng Studio và Nói viết chữ.',
        bullets: isEn
          ? [
              'Legal Risk Radar & Side-by-Side Redline Diff with 1-click clause merge',
              'Smart Fields auto-converting numeric totals into Vietnamese & English words',
              'Customizable Studio AI Read Aloud voices + live Voice-to-Text dictation',
            ]
          : [
              'Radar Rà soát Rủi ro Pháp lý, Kho Điều khoản chuẩn & So sánh Redline 2 cột',
              'Trường thông minh tự động đổi tiền số sang tiền bằng chữ song ngữ Việt – Anh',
              'Đọc to tùy biến giọng Nam/Nữ Studio AI, tải Audio & Nói viết chữ trực tiếp',
            ],
        templateId: 'ws_word_decree30_dispatch',
        ctaLabel: isEn ? 'Open Decree 30 Template' : 'Mở thử Tờ trình Chuẩn NĐ 30',
        image: tplProfileImg,
        meta: isEn ? 'DOCX · Full A4 PDF · Legal Radar · Studio Voice' : 'DOCX · Chuẩn A4 PDF · Radar Pháp lý · Giọng Studio',
      },
      {
        id: 'sheet' as const,
        icon: FileSpreadsheet,
        shortLabel: 'VinaSheet',
        label: isEn ? 'VinaSheet · Finance' : 'VinaSheet · Bảng tính',
        headline: isEn
          ? '3-Scenario Modeling, Goal Seek Solver, Formula Anomaly Audit & Vietnamese Data Cleaning'
          : 'Phân tích 3 Kịch bản, Goal Seek, Kiểm toán Lỗi công thức & Làm sạch Dữ liệu Việt Nam',
        description: isEn
          ? 'Built-in =THUETNCN(), =DOCSO(), =XLOOKUP(), 3-scenario financial comparison (-15% / Base / +20%), numerical Goal Seek solver, outlier & formula error audit with 1-click IFERROR wrap, and multi-sheet consolidation.'
          : 'Tích hợp sẵn hàm =THUETNCN(), =DOCSO(), =XLOOKUP(), mô phỏng 3 kịch bản tài chính, giải ngược mục tiêu Goal Seek, kiểm toán phát hiện lỗi #REF!/#DIV/0! và số ngoại lai, chuẩn hóa tên/SĐT/ngày Việt Nam cùng gộp đa Sheet 1 chạm.',
        bullets: isEn
          ? [
              '3-Scenario Manager & numerical Goal Seek solver for revenue/break-even targets',
              'Formula & Statistical Outlier Audit with 1-click IFERROR protection',
              'VN Data Cleaning Studio (Title Case, split names, phone & dd/mm/yyyy) + Multi-Sheet merge',
            ]
          : [
              'Quản lý 3 Kịch bản (-15% / Cơ sở / +20%) & giải ngược mục tiêu Goal Seek',
              'Kiểm toán công thức, phát hiện dữ liệu trùng/ngoại lai & bọc IFERROR 1 chạm',
              'Chuẩn hóa Họ tên, SĐT, ngày dd/mm/yyyy Việt Nam & Gộp dữ liệu đa Sheet',
            ],
        templateId: 'ws_excel_project_roi',
        ctaLabel: isEn ? 'Open Project ROI Sheet' : 'Mở thử Bảng tính ROI Dự án',
        image: tplFinanceDeskImg,
        meta: isEn ? 'XLSX · Goal Seek · Anomaly Audit · KPI Dashboard' : 'XLSX · Goal Seek · Kiểm toán lỗi · KPI Dashboard',
      },
      {
        id: 'slide' as const,
        icon: Presentation,
        shortLabel: 'VinaSlide',
        label: isEn ? 'VinaSlide · Studio' : 'VinaSlide · Trình chiếu',
        headline: isEn
          ? '1-Click Agency Auto-Layout Designer & Full-Screen Presenter Studio with Laser & Drawing Pen'
          : 'Tự dàn trang Slide chuẩn Agency 1-Chạm & Phòng Diễn giả kèm Tia Laser, Bút vẽ trực tiếp',
        description: isEn
          ? 'Transform plain notes or any VinaDoc straight into visual Timeline, SWOT, Funnel, 2-Column Compare, or 3-Card KPI slides. Present full-screen with a virtual laser pointer, live annotation pen, countdown timer, and auto-generated talking scripts.'
          : 'Biến ghi chú hoặc tệp VinaDoc thành bố cục Timeline, SWOT, Phễu bán hàng, So sánh 2 cột hay 3 thẻ KPI chỉ 1 chạm. Chế độ Diễn giả toàn màn hình tích hợp Tia Laser ảo, Bút vẽ ghi chú trực tiếp, đồng hồ đếm ngược và kịch bản lời thoại tự động.',
        bullets: isEn
          ? [
              'Agency Auto-Layout: Timeline, SWOT, Funnel, Compare & KPI cards in 1 click',
              'Presenter Studio: Virtual Laser Pointer, Live Drawing Pen & Countdown Timer',
              'Slide Master Brand Kit, A4 Handout PDF (2/4/6 per page) & native .PPTX export',
            ]
          : [
              'Tự dàn trang chuẩn Agency (Timeline, SWOT, Phễu, So sánh, KPI) từ nội dung thô',
              'Phòng Diễn giả Studio: Tia Laser đỏ, Bút vẽ lên slide, Đồng hồ & Kịch bản nói',
              'Slide Master đồng bộ thương hiệu, xuất Handout PDF A4 & tệp chuẩn .PPTX',
            ],
        templateId: 'ws_ppt_investor_pitch_pro',
        ctaLabel: isEn ? 'Launch Pitch Deck Studio' : 'Mở thử Bộ Slide Thuyết trình',
        image: tplStrategyImg,
        meta: isEn ? 'PPTX · Auto-Layout · Presenter Laser · Handout A4' : 'PPTX · Auto-Layout · Diễn giả Laser · Handout A4',
      },
      {
        id: 'pdf' as const,
        icon: FileCheck2,
        shortLabel: 'VinaPDF',
        label: isEn ? 'VinaPDF · Local Lab' : 'VinaPDF · Ký & Form',
        headline: isEn
          ? 'Interactive PDF Form Filler, Anti-Leak Watermarks, Red Stamps & Public Portal <2MB Optimizer'
          : 'Điền Form PDF trực tiếp, Đóng dấu Chống rò rỉ, Mộc đỏ & Nén chuẩn Cổng Dịch vụ công <2MB',
        description: isEn
          ? '100% browser-local PDF subsystem so confidential files never leave your machine. Drop Text/Checkbox/Date fields onto scanned PDFs with 1-click company auto-fill, stamp anti-leak recipient watermarks, sign by hand, diff 2 versions, and compress for Vietnamese e-Government portals.'
          : 'Phân hệ VinaPDF chạy 100% tại trình duyệt — tệp mật không bao giờ tải lên máy chủ ngoài. Click điền trực tiếp Text/Checkbox/Ngày lên biểu mẫu PDF từ hồ sơ công ty, đóng dấu chống rò rỉ theo tên người nhận, ký tay, mộc đỏ giáp lai và nén gọn <2MB nộp Cổng DVC.',
        bullets: isEn
          ? [
              'Interactive PDF Form Filler + 1-click Company Profile quick-fill baked into PDF',
              'Anti-Leak Recipient Watermark, Handwritten Sign, Circular Red Stamp & Redaction',
              'Public Portal Size Optimizer (<2MB / <5MB) + Visual PDF Diff & Merge/Split',
            ]
          : [
              'Điền biểu mẫu PDF trực tiếp (Text/Tick/Ngày) tự nạp từ Hồ sơ Công ty',
              'Watermark chống rò rỉ theo người nhận, Ký tay, Mộc đỏ 3.6cm & Che mật',
              'Tối ưu dung lượng <2MB / <5MB nộp Dịch vụ công + So sánh 2 bản PDF',
            ],
        templateId: 'ws_word_bilingual_commercial_contract',
        ctaLabel: isEn ? 'Open Contract & VinaPDF' : 'Mở thử Hợp đồng & VinaPDF',
        image: salesTeamImg,
        meta: isEn ? '100% Local Privacy · Form Filler · Portal <2MB' : '100% Bảo mật tại máy · Điền Form · Nén <2MB',
      },
      {
        id: 'flow' as const,
        icon: Workflow,
        shortLabel: 'VinaFlow',
        label: isEn ? 'VinaFlow · Approval' : 'VinaFlow · Trình ký',
        headline: isEn
          ? 'Multi-Level Approval Dossier Room with SHA-256 Tamper-Proof Digest & Printable QR Verification Seal'
          : 'Phòng Trình ký Đa cấp với Mã băm SHA-256 Chống sửa đổi & Tem QR Xác thực Hồ sơ',
        description: isEn
          ? 'Bundle VinaDoc, VinaSheet, and VinaSlide files into one approval dossier routed across Draft → Manager → Finance/Legal → Director. Compute a real cryptographic SHA-256 hash, detect any post-approval edits, print an A4 cover sheet, or stamp the QR seal right into your document.'
          : 'Gom trọn bộ Tờ trình, Bảng dự toán và Slide vào một hồ sơ trình ký 4 cấp (Soạn thảo → Trưởng phòng → Kế toán/Pháp chế → Giám đốc). Niêm phong toàn vẹn bằng mã băm SHA-256 thật, phát hiện ngay nếu nội dung bị chỉnh sửa và đóng tem QR trực tiếp lên văn bản.',
        bullets: isEn
          ? [
              '4-stage internal approval workflow with immutable audit trail & return notes',
              'Real browser SHA-256 integrity verification flagging any tampered content',
              'Auto-generated QR verification seal printable as A4 cover or stamped into VinaDoc',
            ]
          : [
              'Luồng duyệt 4 cấp rõ trách nhiệm kèm lịch sử kiểm toán không thể xóa sửa',
              'Kiểm tra toàn vẹn mã băm SHA-256 thật — cảnh báo tức thì nếu hồ sơ bị sửa đổi',
              'Sinh tem QR xác thực in Phiếu trình ký A4 hoặc đóng thẳng vào cuối VinaDoc',
            ],
        templateId: 'ws_word_decree30_dispatch',
        ctaLabel: isEn ? 'Try Approval Workflow' : 'Mở thử Phòng Trình ký VinaFlow',
        image: heroBoardroomImg,
        meta: isEn ? 'SHA-256 Integrity · QR Seal · Multi-Level Audit' : 'Toàn vẹn SHA-256 · Tem QR · Duyệt đa cấp',
      },
      {
        id: 'hub' as const,
        icon: FolderKanban,
        shortLabel: 'VinaHub',
        label: isEn ? 'VinaHub · Live Sync' : 'VinaHub · Sync sống',
        headline: isEn
          ? 'Project & Client Dossiers with 1-Click Cross-App Live Sync from VinaSheet to VinaDoc & VinaSlide'
          : 'Hồ sơ Dự án Tập trung & Đồng bộ Số liệu Sống từ VinaSheet sang VinaDoc và VinaSlide',
        description: isEn
          ? 'Never manually copy-paste numbers across reports and pitch decks again. Link any VinaSheet formula cell to your VinaDoc contract or VinaSlide KPI cards — whenever spreadsheet numbers update, click Sync once to refresh every linked document simultaneously.'
          : 'Chấm dứt cảnh sửa số ở bảng tính rồi quên sửa trong báo cáo và slide. Gắn liên kết sống từ bất kỳ ô công thức VinaSheet nào vào văn bản VinaDoc hoặc thẻ KPI trên VinaSlide — cập nhật 1 lần, đồng bộ toàn bộ hồ sơ dự án chỉ trong 1 giây.',
        bullets: isEn
          ? [
              'Live Cross-App Sync: VinaSheet formula cells update VinaDoc & VinaSlide in 1 click',
              'Unified Project & Client Dossier rooms grouping docs, sheets, decks & progress',
              'Zero copy-paste discrepancies across quarterly board reports and client quotes',
            ]
          : [
              'Sync sống liên phân hệ: 1 ô VinaSheet tự cập nhật sang VinaDoc & VinaSlide',
              'Gom toàn bộ tài liệu, bảng tính, slide theo từng Dự án / Khách hàng kèm tiến độ',
              'Loại bỏ 100% sai lệch số liệu giữa bảng tính tài chính và báo cáo trình Ban Giám đốc',
            ],
        templateId: 'ws_excel_project_roi',
        ctaLabel: isEn ? 'Explore Live Sync Workspace' : 'Trải nghiệm VinaHub Sync sống',
        image: tplFinanceDeskImg,
        meta: isEn ? 'Cross-App Sync · Project Dossiers · Zero Drift' : 'Sync sống liên ứng dụng · Hồ sơ Dự án',
      },
      {
        id: 'data' as const,
        icon: ScanLine,
        shortLabel: 'VinaData',
        label: isEn ? 'VinaData · OCR & Meet' : 'VinaData · Quét HĐ',
        headline: isEn
          ? 'Batch VAT Invoice OCR to VinaSheet Ledger & Smart Meeting Minutes with Auto Action-Item Extraction'
          : 'Quét OCR Hóa đơn VAT vào Bảng kê VinaSheet & Trợ lý Biên bản Họp tự tách Đầu việc',
        description: isEn
          ? 'Upload photos or PDFs of Vietnamese VAT invoices and receipts — VinaData extracts supplier, Tax ID, invoice number, VAT, and totals, flags duplicate invoices, and exports a live =SUM() ledger to VinaSheet. Plus turn meeting voice/notes into Decree 30 minutes and an action tracker.'
          : 'Tải lên ảnh chụp hoặc PDF hóa đơn VAT, biên lai chi phí — VinaData tự bóc tách NCC, MST, số hóa đơn, VAT, cảnh báo trùng hóa đơn và xuất bảng kê có sẵn hàm =SUM() sang VinaSheet. Chuyển ngay ghi âm/ghi chú họp thành Biên bản chuẩn NĐ 30 và bảng giao việc.',
        bullets: isEn
          ? [
              'Multi-file Image/PDF VAT Invoice OCR with duplicate invoice number detection',
              '1-click export to structured VinaSheet VAT ledger with live =ROUND & =SUM formulas',
              'Smart Meeting Minutes: voice/notes → Decree 30 VinaDoc + Action Items VinaSheet',
            ]
          : [
              'Quét OCR nhiều hóa đơn/biên lai (ảnh & PDF) tự phát hiện trùng số hóa đơn',
              '1 chạm xuất Bảng kê Thuế VAT sang VinaSheet đầy đủ công thức =ROUND / =SUM',
              'Trợ lý Biên bản Họp: giọng nói/ghi chú → Biên bản NĐ 30 + Bảng giao việc VinaSheet',
            ],
        templateId: 'ws_word_decree30_dispatch',
        ctaLabel: isEn ? 'Try Smart Intake & OCR' : 'Thử Quét Hóa đơn & Biên bản Họp',
        image: tplProfileImg,
        meta: isEn ? 'VAT Invoice OCR · Duplicate Alert · Meeting AI' : 'OCR Hóa đơn VAT · Chống trùng · Biên bản Họp',
      },
    ],
    [isEn]
  );

  const activeDemo = demoTabs.find((t) => t.id === activeTab) || demoTabs[0];

  const featuredCapabilities = useMemo(
    () => [
      {
        span: 'lg:col-span-2',
        icon: Workflow,
        accent: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50',
        kicker: isEn ? 'VINAFLOW · CRYPTOGRAPHIC APPROVAL' : 'VINAFLOW · TRÌNH KÝ & XÁC THỰC',
        title: isEn
          ? 'Multi-Level Approval Dossiers with Real SHA-256 & Printable QR Seal'
          : 'Trình ký Hồ sơ Đa cấp kèm Mã băm SHA-256 & Tem QR Chống giả mạo',
        desc: isEn
          ? 'Route proposals, budgets, and contracts across 4 approval stages, verify document integrity with real browser SHA-256 hashing, print A4 approval cover sheets, and stamp QR seals straight onto your VinaDoc.'
          : 'Trình duyệt trọn bộ Tờ trình, Bảng giá và Hợp đồng qua 4 cấp phê duyệt, kiểm tra toàn vẹn bằng SHA-256 thật chống sửa lén, in Phiếu trình ký A4 và đóng tem QR xác thực trực tiếp lên văn bản.',
        meta: isEn ? 'Zero tampered files · Full audit trail' : 'Phát hiện chỉnh sửa tức thì · Nhật ký duyệt minh bạch',
      },
      {
        span: 'lg:col-span-1',
        icon: FolderKanban,
        accent: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50',
        kicker: isEn ? 'VINAHUB · CROSS-APP SYNC' : 'VINAHUB · ĐỒNG BỘ SỐ LIỆU SỐNG',
        title: isEn ? 'Live Sync from VinaSheet to VinaDoc & VinaSlide' : 'Đồng bộ Sống VinaSheet → VinaDoc & VinaSlide',
        desc: isEn
          ? 'Bind spreadsheet formula cells directly to contract totals and slide KPI cards. Update once in VinaSheet and refresh every report in 1 click.'
          : 'Gắn ô công thức VinaSheet vào báo cáo VinaDoc và thẻ KPI trên VinaSlide. Sửa 1 lần ở bảng tính, toàn bộ tài liệu dự án tự cập nhật khớp tuyệt đối.',
        meta: isEn ? 'Eliminates manual copy-paste errors' : 'Xóa bỏ 100% lỗi lệch số liệu khi chốt báo cáo',
      },
      {
        span: 'lg:col-span-1',
        icon: ScanLine,
        accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50',
        kicker: isEn ? 'VINADATA · INVOICE OCR & MEETINGS' : 'VINADATA · QUÉT HÓA ĐƠN & HỌP',
        title: isEn ? 'VAT Invoice OCR & Smart Meeting Minutes' : 'Quét Hóa đơn VAT & Tách Giao việc Sau họp',
        desc: isEn
          ? 'Extract receipts/VAT invoices into a formula-ready VinaSheet with duplicate alerts, and turn meeting notes into Decree 30 minutes + an action tracker.'
          : 'Tự bóc tách ảnh/PDF hóa đơn VAT vào bảng kê có hàm =SUM() kèm cảnh báo trùng, đồng thời tạo Biên bản họp chuẩn NĐ 30 và bảng giao việc.',
        meta: isEn ? 'Cuts accounting & admin entry by 75%' : 'Giảm 75% thời gian nhập liệu chứng từ & biên bản',
      },
      {
        span: 'lg:col-span-1',
        icon: QrCode,
        accent: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50',
        kicker: isEn ? 'FINANCE & BILLING · 0Đ LOCAL' : 'TÀI CHÍNH & BÁO GIÁ · 0Đ TẠI MÁY',
        title: isEn ? 'VinaInvoice VietQR & Legal Risk Radar' : 'Hóa đơn VietQR 1-Chạm & Radar Pháp lý',
        desc: isEn
          ? 'Auto-convert totals into Vietnamese/English words with scannable VietQR payment codes, and audit Tax IDs, CCCDs, and contract risk clauses before signing.'
          : 'Tự đọc tiền bằng chữ song ngữ Việt-Anh, gắn mã VietQR điền sẵn số tiền và rà soát rủi ro pháp lý, MST, CCCD trước khi phát hành hợp đồng.',
        meta: isEn ? 'Ready for Vietnamese accounting standards' : 'Chuẩn mực kế toán & pháp chế doanh nghiệp Việt',
      },
      {
        span: 'lg:col-span-1',
        icon: Stamp,
        accent: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50',
        kicker: isEn ? 'VINAPDF PRO MAX · 100% LOCAL' : 'VINAPDF PRO MAX · 100% TẠI MÁY',
        title: isEn ? 'PDF Form Filler, Anti-Leak Seal & Portal <2MB' : 'Điền Form PDF, Dấu Chống rò rỉ & Nén <2MB',
        desc: isEn
          ? 'Fill PDF forms from your company profile, stamp circular 3.6cm seals & recipient anti-leak watermarks, and compress PDFs under 2MB for public portals.'
          : 'Điền trực tiếp biểu mẫu PDF từ hồ sơ công ty, đóng mộc tròn giáp lai, gắn Watermark tên người nhận và nén gọn dưới 2MB nộp Cổng Dịch vụ công.',
        meta: isEn ? 'Confidential files never leave your device' : 'Tệp mật không bao giờ tải lên máy chủ ngoài',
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
        ? 'Standardize Decree 30 dispatches, SOP handbooks & PIT payroll in minutes'
        : 'Chuẩn hóa công văn Nghị định 30, Sổ tay SOP & Bảng chấm công tăng ca',
      summary: isEn
        ? 'Eliminate manual margin fixes on official decrees, route internal approvals via VinaFlow with QR seals, merge batch labor contracts, and publish searchable internal SOP wikis.'
        : 'Chấm dứt cảnh căn chỉnh lề Quốc hiệu thủ công, trình ký nội bộ đa cấp qua VinaFlow có tem QR, trộn hàng loạt hợp đồng lao động và xuất bản Sổ tay quy trình nội bộ.',
      outcomes: isEn
        ? [
            '1-click Decree 30/2020 official header, margins & signature blocks',
            'Automated attendance, OT calculation & PIT (=THUETNCN) payroll sheet',
            '4-stage VinaFlow approval packets with SHA-256 verification',
          ]
        : [
            'Tự động dàn Quốc hiệu, Tiêu ngữ, số ký hiệu và khối ký chuẩn Nghị định 30',
            'Bảng chấm công, tính tăng ca (OT) và thuế TNCN tự động 100% công thức sống',
            'Trình ký điện tử nội bộ 4 cấp VinaFlow kèm kiểm định mã băm SHA-256',
          ],
      templateId: 'ws_word_sop_handbook',
      templateLabel: isEn ? 'Open SOP Handbook Template' : 'Mở mẫu Sổ tay Quy trình SOP',
    },
    finance: {
      label: isEn ? 'Finance & Sales' : 'Kế toán & Kinh doanh',
      icon: Calculator,
      title: isEn
        ? 'Scan VAT invoices, run 3-scenario ROI models & sync KPIs to slides'
        : 'Quét hóa đơn VAT, phân tích 3 kịch bản ROI & đồng bộ KPI sang Slide',
      summary: isEn
        ? 'Extract VAT receipts into VinaSheet with VinaData, model -15%/Base/+20% scenarios with Goal Seek, issue VietQR invoices, and live-sync KPIs straight into board decks.'
        : 'Quét OCR hóa đơn VAT vào sổ VinaSheet bằng VinaData, chạy 3 kịch bản và Goal Seek, phát hành báo giá VietQR và đồng bộ sống số liệu tài chính sang Slide họp ban giám đốc.',
      outcomes: isEn
        ? [
            'VinaData batch VAT invoice OCR with duplicate detection & =SUM() export',
            '3-Scenario Manager, Goal Seek & Formula Anomaly Audit in VinaSheet',
            'Live VinaHub sync from financial sheets directly into VinaSlide KPI cards',
          ]
        : [
            'Quét OCR hóa đơn VAT hàng loạt tự cảnh báo trùng & xuất sổ công thức sống',
            'Quản lý 3 Kịch bản, Goal Seek & Kiểm toán lỗi công thức trên VinaSheet',
            'Đồng bộ sống chỉ số từ VinaSheet vào báo cáo VinaDoc & VinaSlide 1 chạm',
          ],
      templateId: 'ws_excel_project_roi',
      templateLabel: isEn ? 'Open Project ROI Model' : 'Mở mẫu Dòng tiền & ROI',
    },
    legal: {
      label: isEn ? 'Legal & Contracts' : 'Pháp chế & Hợp đồng',
      icon: ShieldCheck,
      title: isEn
        ? 'Audit legal risk clauses, compare redlines & seal PDFs 100% locally'
        : 'Rà soát rủi ro pháp lý, So sánh Redline & Đóng dấu PDF 100% tại máy',
      summary: isEn
        ? 'Run Legal Risk Radar against Vietnamese Civil & Commercial law, merge redline edits side-by-side, fill & seal multi-page PDFs locally, and lock approvals with SHA-256 QR codes.'
        : 'Bật Radar Pháp lý kiểm tra điều khoản theo Bộ luật Dân sự & Luật Thương mại, so sánh Redline 2 cột, điền form & đóng dấu giáp lai PDF tại máy và niêm phong mã QR SHA-256.',
      outcomes: isEn
        ? [
            'Legal Risk Radar + Vietnamese Contract Cross-Check (Tax ID, CCCD, money-to-words)',
            'Side-by-Side Redline Diff, Clause Library & Anti-Leak Recipient Watermark',
            'PIN-Protected Client eSign Portal + Batch Circular Red Stamp & Cross-Page Seal',
          ]
        : [
            'Radar Rủi ro Pháp lý + Kiểm tra chéo tiền số ↔ chữ, MST 10/13 số & CCCD 12 số',
            'So sánh Redline 2 cột, Kho điều khoản chuẩn & Watermark chống rò rỉ',
            'Cổng Ký Hợp đồng mã PIN + Đóng mộc tròn 3.6cm & dấu giáp lai tại máy',
          ],
      templateId: 'ws_word_sla_contract',
      templateLabel: isEn ? 'Open Bilingual SLA Contract' : 'Mở mẫu Hợp đồng SLA Song ngữ',
    },
    student: {
      label: isEn ? 'Students & Research' : 'Sinh viên & Học thuật',
      icon: GraduationCap,
      title: isEn
        ? 'Write theses, dictate lectures, listen with Studio voices & present free'
        : 'Làm khóa luận, nói viết bài giảng, nghe đọc Studio & thuyết trình 0đ',
      summary: isEn
        ? 'Focus on research instead of layout glitches: automatic A4 pagination, APA/IEEE bibliography, voice dictation, customizable Read Aloud voices, and Agency Auto-Layout defense slides.'
        : 'Tập trung toàn bộ vào nội dung học thuật: phân trang A4 chuẩn quy chế, trích dẫn tài liệu, nói viết chữ ghi chép bài giảng, nghe đọc to tùy biến giọng và tự dàn trang Slide bảo vệ.',
      outcomes: isEn
        ? [
            '100% Free 0đ forever exclusively for pupils & university students',
            'Customizable Studio Read Aloud voices + Voice Dictation for fast notes',
            '1-click Auto-Layout & Presenter Laser Studio for thesis defenses',
          ]
        : [
            'Gói Học sinh & Sinh viên miễn phí 0đ trọn đời cho học tập & khóa luận',
            'Đọc to tùy biến nhiều giọng Nam/Nữ + Nói viết chữ ghi chép bài giảng nhanh',
            'Tự dàn trang Slide bảo vệ khóa luận 1 chạm kèm Tia Laser & kịch bản nói',
          ],
      templateId: 'ws_ppt_thesis',
      templateLabel: isEn ? 'Open Thesis Defense Deck' : 'Mở mẫu Slide Bảo vệ Khóa luận',
    },
  };

  const cycleDiscountPct =
    billingCycle === '3m' ? 10 : billingCycle === '6m' ? 18 : billingCycle === 'annual' ? 28 : 0;
  const cycleMonths =
    billingCycle === '3m' ? 3 : billingCycle === '6m' ? 6 : billingCycle === 'annual' ? 12 : 1;

  const pricingPlans = useMemo(() => {
    const basicMonthly = cmsConfig.basicPriceMonthly || 19000;
    const proMonthly = cmsConfig.proPriceMonthly || 49000;
    const entMonthly = cmsConfig.enterprisePriceMonthly || 119000;
    const factor = (100 - cycleDiscountPct) / 100;
    const calcEffMonthly = (base: number) => Math.round((base * factor) / 500) * 500;
    const calcTotal = (base: number) => Math.round((base * cycleMonths * factor) / 1000) * 1000;

    return [
      {
        code: 'student_free' as const,
        name: isEn ? 'Students & Pupils' : 'Học sinh & Sinh viên',
        tagline: isEn ? 'Exclusively 0đ for study & thesis' : 'Dành riêng học sinh, sinh viên — Miễn phí 0đ',
        price: 0,
        totalPrice: 0,
        unit: isEn ? '/ forever (Students only)' : '/ trọn đời (chỉ áp dụng HS - SV)',
        highlight: false,
        cta: isEn ? 'Start Student Free' : 'Đăng ký gói HS - SV 0đ',
        features: isEn
          ? [
              'Full VinaDoc, VinaSheet, VinaSlide & local VinaPDF',
              'Export .DOCX, .XLSX, .PPTX & Print A4 PDF',
              '60+ on-device 0đ study, PDF & calculator tools',
              'Voice dictation, Read Aloud & thesis templates',
            ]
          : [
              'Đầy đủ VinaDoc, VinaSheet, VinaSlide & VinaPDF học tập',
              'Xuất nhập chuẩn .DOCX, .XLSX, .PPTX & In PDF A4',
              '60+ tiện ích văn phòng & xử lý PDF 0đ tại máy',
              'Nói viết chữ, Đọc to tùy biến giọng & kho mẫu luận văn',
            ],
      },
      {
        code: 'basic' as const,
        name: isEn ? 'Individual & Freelancer' : 'Cá nhân & Freelancer',
        tagline: isEn
          ? 'Working pros & freelancers — from 19,000đ/mo'
          : 'Người đi làm, Freelancer — Bắt đầu từ 19k/tháng',
        price: calcEffMonthly(basicMonthly),
        totalPrice: calcTotal(basicMonthly),
        unit:
          cycleMonths > 1
            ? isEn
              ? `/ mo (Promo ${cycleMonths}m: ${formatVnd(calcTotal(basicMonthly), isEn)})`
              : `/ tháng (Trọn gói ${cycleMonths} tháng: ${formatVnd(calcTotal(basicMonthly), isEn)})`
            : isEn
            ? '/ user / mo'
            : '/ người / tháng',
        highlight: false,
        cta: isEn ? 'Claim Individual Promo' : 'Nhận ưu đãi Cá nhân',
        features: isEn
          ? [
              'Everything in Student + 100GB Cloud Sync across devices',
              'VinaInvoice Studio with VietQR & VAT 0/8/10%',
              'VinaPDF Form Filler, Red Stamp & Portal <2MB',
              'Promo bundles: 3m (-10%), 6m (-18%), 1yr (-28%)',
            ]
          : [
              'Toàn bộ bộ công cụ + Đồng bộ Đám mây 100GB đa thiết bị',
              'VinaInvoice Studio tạo báo giá, hợp đồng, hóa đơn VietQR',
              'VinaPDF Điền Form, Mộc đỏ giáp lai & Nén Cổng DVC <2MB',
              'Ưu đãi gói dài hạn: 3 tháng (-10%) · 6 tháng (-18%) · 1 năm (-28%)',
            ],
      },
      {
        code: 'pro' as const,
        name: isEn ? 'VinaOffice Pro' : 'VinaOffice Pro',
        tagline: isEn ? 'Most popular for SMEs & teams' : 'Phổ biến nhất cho Doanh nghiệp SME',
        price: calcEffMonthly(proMonthly),
        totalPrice: calcTotal(proMonthly),
        unit:
          cycleMonths > 1
            ? isEn
              ? `/ mo (Total ${cycleMonths}m: ${formatVnd(calcTotal(proMonthly), isEn)})`
              : `/ tháng (Trọn gói ${cycleMonths} tháng: ${formatVnd(calcTotal(proMonthly), isEn)})`
            : isEn
            ? '/ user / mo'
            : '/ người / tháng',
        highlight: true,
        cta: isEn ? 'Choose VinaOffice Pro' : 'Chọn VinaOffice Pro',
        features: isEn
          ? [
              'All 7 Subsystems: VinaFlow, VinaHub & VinaData',
              'VAT Invoice OCR, Meeting Minutes & Legal Risk Radar',
              '3-Scenario Goal Seek, Cross-App Live Sync & QR Seal',
              'Studio AI Read Aloud Voices + Priority 1-1 Support',
            ]
          : [
              'Trọn bộ 7 phân hệ: gồm VinaFlow, VinaHub & VinaData',
              'OCR Hóa đơn VAT, Biên bản Họp & Radar Rủi ro Pháp lý',
              '3 Kịch bản Goal Seek, Sync sống liên ứng dụng & Tem QR',
              'Giọng đọc Studio AI đa nhân vật + Hỗ trợ ưu tiên 1-1',
            ],
      },
      {
        code: 'enterprise' as const,
        name: isEn ? 'Enterprise' : 'Doanh nghiệp',
        tagline: isEn ? 'Custom deployment & VAT billing' : 'Triển khai riêng, phân quyền & hóa đơn VAT',
        price: calcEffMonthly(entMonthly),
        totalPrice: calcTotal(entMonthly),
        unit:
          cycleMonths > 1
            ? isEn
              ? `/ user / mo (${cycleMonths}m billing)`
              : `/ user / tháng (Thanh toán ${cycleMonths} tháng)`
            : isEn
            ? '/ user / mo'
            : '/ user / tháng',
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
  }, [cmsConfig, cycleDiscountPct, cycleMonths, isEn]);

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
          ? 'Do VinaPDF form filling, sealing, redaction and VietQR tools upload my confidential files?'
          : 'Các công cụ VinaPDF (điền Form, đóng dấu giáp lai, che mật, nén <2MB) có tải tệp mật lên máy chủ không?',
        a: isEn
          ? 'No. All VinaPDF form filling, red stamping, cross-page sealing, anti-leak watermarking, merging, splitting, and VietQR generation run 100% locally inside your browser at 0đ cost.'
          : 'Không. Toàn bộ tác vụ điền Form PDF, đóng mộc đỏ, cắt giáp lai, Watermark chống rò rỉ, nén file nộp Dịch vụ công, kiểm tra chéo hợp đồng và tạo mã VietQR đều chạy 100% cục bộ trên trình duyệt máy bạn.',
      },
      {
        q: isEn
          ? 'How does VinaHub Cross-App Live Sync work between VinaSheet, VinaDoc and VinaSlide?'
          : 'Tính năng Sync sống VinaHub giữa VinaSheet, VinaDoc và VinaSlide hoạt động ra sao?',
        a: isEn
          ? 'Select any calculated cell in VinaSheet and link it to a target placeholder in VinaDoc or KPI card in VinaSlide. Whenever financial numbers change, press Sync once to update every linked document simultaneously.'
          : 'Bạn chỉ cần chọn ô kết quả trên VinaSheet và gắn đích sang VinaDoc hoặc thẻ KPI trên VinaSlide. Mỗi khi số liệu bảng tính thay đổi, bấm Đồng bộ 1 lần là toàn bộ văn bản và slide liên quan tự cập nhật chuẩn xác.',
      },
      {
        q: isEn
          ? 'How fast can our company switch and get an electronic VAT invoice?'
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
          ? 'Yes. Enter your email at the top of the page to open the full 7-subsystem workspace immediately. Students and individual users also have permanent access to the 0đ plan.'
          : 'Có. Chỉ cần nhập địa chỉ email ở đầu trang là bạn mở ngay không gian làm việc đầy đủ 7 phân hệ. Sinh viên và cá nhân còn được sử dụng gói miễn phí 0đ lâu dài.',
      },
    ],
    [isEn]
  );

  const currentRole = rolePlaybooks[activeRole];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased selection:bg-blue-600 selection:text-white">
      {/* Optional CMS Top Notice Strip */}
      {cmsConfig.announcementEnabled && cmsConfig.announcementText && (
        <div
          className={`px-3 sm:px-4 py-2 text-center text-[11px] sm:text-xs font-medium border-b leading-snug ${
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

      {/* Clean 3-Zone Top Bar (Mobile Overflow-Proof with Always-Accessible VI/EN Switch) */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a href="#top" className="flex items-center gap-2 shrink-0 whitespace-nowrap">
            <img
              src={BRAND_LOGO_URL}
              alt="VinaOffice AI"
              className="w-7 h-7 sm:w-8 sm:h-8 min-w-7 min-h-7 sm:min-w-8 sm:min-h-8 aspect-square rounded-lg object-contain shrink-0 flex-none select-none"
            />
            <span className="text-[15px] sm:text-base font-extrabold tracking-tight text-slate-950 dark:text-white whitespace-nowrap">
              VinaOffice<span className="text-blue-600 dark:text-blue-400"> AI</span>
            </span>
          </a>

          {/* Zone 2: 4 Concise Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-7 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
            <a href="#showcase" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {isEn ? 'Suite' : 'Phân hệ'}
            </a>
            <a href="#features" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {isEn ? 'Capabilities' : 'Tính năng'}
            </a>
            <a href="#roi" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {isEn ? 'Savings' : 'Tiết kiệm'}
            </a>
            <a href="#pricing" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {isEn ? 'Pricing' : 'Bảng giá'}
            </a>
          </nav>

          {/* Zone 3: Compact VI/EN + Theme + 1 Primary CTA + Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden xl:block">
              <PWAInstallButton lang={lang} />
            </div>

            {/* Always-Visible VI / EN Language Switcher (Mobile + Desktop) */}
            <div
              role="group"
              aria-label={isEn ? 'Language switcher' : 'Chuyển đổi ngôn ngữ'}
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0"
            >
              <button
                type="button"
                onClick={() => onChangeLang('vi')}
                className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                  !isEn
                    ? 'bg-white dark:bg-slate-950 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                  isEn
                    ? 'bg-white dark:bg-slate-950 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="hidden sm:flex w-9 h-9 rounded-lg items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              aria-label={isEn ? 'Toggle theme' : 'Đổi giao diện sáng/tối'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isSignedIn ? (
              <button
                type="button"
                onClick={onEnterWorkspace}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {userPhotoUrl && (
                  <img
                    src={userPhotoUrl}
                    alt={userDisplayName || 'Member'}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover ring-1 ring-white/50 shrink-0"
                  />
                )}
                <span>{isEn ? 'Open App' : 'Vào phần mềm'}</span>
                <ArrowRight className="w-3.5 h-3.5 hidden sm:inline" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={openMemberLoginModal}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-600 hover:text-blue-600 dark:hover:border-blue-400 dark:hover:text-blue-400 text-slate-800 dark:text-slate-100 text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Sign In' : 'Đăng nhập'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => requestOneTapTrial()}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 sm:px-4 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{isEn ? 'Try Free' : 'Dùng thử'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              aria-label={isEn ? 'Toggle navigation menu' : 'Mở menu điều hướng'}
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 px-4 py-3.5 space-y-2.5 shadow-xl">
            {/* Quick Member Access Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onEnterWorkspace();
                  }}
                  className="w-full h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <span>{isEn ? 'Open VinaOffice Workspace' : 'Vào ngay phần mềm VinaOffice'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={openMemberLoginModal}
                    className="w-full h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                  >
                    <LogIn className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>{isEn ? 'Member Sign In' : 'Đăng nhập thành viên'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      requestOneTapTrial();
                    }}
                    className="w-full h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                  >
                    <span>{isEn ? 'Launch Free Trial' : 'Mở Dùng thử 1-Chạm'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
            <div className="space-y-1">
              {[
                { href: '#showcase', label: isEn ? '7-Subsystem Suite' : '7 Phân hệ VinaOffice' },
                { href: '#features', label: isEn ? 'Pro Max Capabilities' : 'Tính năng Pro Max' },
                { href: '#roi', label: isEn ? 'Cost Savings Calculator' : 'Tính mức tiết kiệm' },
                { href: '#pricing', label: isEn ? 'Pricing Plans' : 'Bảng giá minh bạch' },
                { href: '#consultation', label: isEn ? 'Request VAT Quote' : 'Nhận tư vấn & báo giá VAT' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className="block py-2.5 px-2 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="pt-2.5 mt-1 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>
                  {darkMode
                    ? isEn
                      ? 'Light Mode'
                      : 'Giao diện Sáng'
                    : isEn
                    ? 'Dark Mode'
                    : 'Giao diện Tối'}
                </span>
              </button>
              <PWAInstallButton lang={lang} />
            </div>
          </div>
        )}
      </header>

      {/* HERO SECTION — Editorial Split with Immediate 1-Tap Trial & High-Craft Visual */}
      <section
        id="top"
        className="relative overflow-hidden border-b border-slate-200/70 dark:border-slate-800/80 bg-gradient-to-b from-slate-50/90 via-white to-white dark:from-slate-900/50 dark:via-slate-950 dark:to-slate-950"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-12 sm:pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-5 sm:space-y-6">
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 leading-relaxed">
                {isEn
                  ? 'VinaDoc · VinaSheet · VinaSlide · VinaPDF · VinaFlow · VinaHub · VinaData'
                  : 'VinaDoc · VinaSheet · VinaSlide · VinaPDF · VinaFlow · VinaHub · VinaData'}
              </div>

              <h1 className="text-[30px] sm:text-5xl lg:text-[52px] font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.1] [text-wrap:balance]">
                {isEn ? (
                  <>
                    7-in-1 Office Suite built for{' '}
                    <span className="text-blue-600 dark:text-blue-400">Vietnamese teams</span>.
                  </>
                ) : (
                  <>
                    Bộ Văn phòng 7-trong-1{' '}
                    <span className="text-blue-600 dark:text-blue-400">vượt trội cho doanh nghiệp Việt</span>.
                  </>
                )}
              </h1>

              <p className="text-[15px] sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {isEn
                  ? 'Replace 6 separate tools in one browser workspace: Decree 30 A4 documents, 3-scenario financial sheets, Agency pitch decks, local VinaPDF form & seal lab, SHA-256 QR approvals, live cross-app sync, and VAT invoice OCR.'
                  : 'Thay thế 6 phần mềm rời rạc trong một nền tảng duy nhất: Soạn thảo A4 chuẩn Nghị định 30, Bảng tính 3 kịch bản & Goal Seek, Trình chiếu Auto-Layout, VinaPDF ký & điền Form tại máy, Trình ký QR SHA-256, Sync sống liên ứng dụng và Quét hóa đơn VAT.'}
              </p>

              {/* Signed-In Direct Entry OR 1-Tap Email Trial + Returning Member Login */}
              {isSignedIn ? (
                <div className="max-w-xl rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    {userPhotoUrl ? (
                      <img
                        src={userPhotoUrl}
                        alt={userDisplayName || 'Member'}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-500/40 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <User className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        {isEn ? 'Signed in to VinaOffice' : 'Đã đăng nhập tài khoản thành viên'}
                      </div>
                      <div className="text-sm font-bold text-slate-950 dark:text-white truncate">
                        {userDisplayName || initialTrialEmail}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onEnterWorkspace}
                    className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-sm shadow-blue-600/20"
                  >
                    <span>{isEn ? 'Open Workspace' : 'Vào phần mềm ngay'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-3 max-w-xl">
                  <form onSubmit={handleHeroTrialSubmit} className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1 min-w-0">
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
                        className="h-12 px-5 sm:px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-sm shadow-blue-600/20"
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
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        {isEn ? 'No credit card needed' : 'Không cần thẻ tín dụng'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        {isEn ? 'Opens .DOCX, .XLSX, .PPTX & PDF' : 'Mở chuẩn .DOCX, .XLSX, .PPTX, PDF'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        {isEn ? 'Instant browser launch' : 'Chạy ngay trên trình duyệt'}
                      </span>
                    </div>
                  </form>

                  {/* Returning & Registered Members Quick Sign-In Bar */}
                  <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      {isEn
                        ? 'Already have an account or registered?'
                        : 'Đã có tài khoản hoặc đã đăng ký?'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={googleSigningIn}
                        onClick={handleGoogleSignInClick}
                        className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-600 dark:hover:border-blue-400 text-xs font-bold text-slate-800 dark:text-slate-100 transition-colors disabled:opacity-60 whitespace-nowrap"
                      >
                        {googleSigningIn ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                        ) : (
                          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                            <path
                              fill="#4285F4"
                              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1Z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
                            />
                          </svg>
                        )}
                        <span>{isEn ? 'Sign in with Google' : 'Đăng nhập Google'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={openMemberLoginModal}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors whitespace-nowrap"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Registered Member Login' : 'Đăng nhập Thành viên'}</span>
                      </button>
                    </div>
                  </div>
                  {googleSignInError && !memberLoginOpen && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {googleSignInError}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Right Visual Showcase Frame */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 shadow-2xl shadow-slate-900/10 dark:shadow-black/40">
                <EditorialImage
                  src={heroBoardroomImg}
                  alt={
                    isEn
                      ? 'Modern Vietnamese executive office workspace'
                      : 'Không gian làm việc văn phòng hiện đại VinaOffice AI'
                  }
                  className="w-full aspect-[16/10] object-cover"
                />
                {/* Crisp Responsive Bottom Metrics Bar */}
                <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3 sm:px-5 py-3.5 sm:py-4 grid grid-cols-3 gap-2 sm:gap-4 divide-x divide-slate-200 dark:divide-slate-800">
                  <div className="min-w-0">
                    <div className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-slate-950 dark:text-white">
                      7-in-1
                    </div>
                    <div className="text-[10.5px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                      {isEn ? 'Integrated subsystems' : 'Phân hệ hợp nhất'}
                    </div>
                  </div>
                  <div className="pl-2.5 sm:pl-4 min-w-0">
                    <div className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                      -81%
                    </div>
                    <div className="text-[10.5px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                      {isEn ? 'Annual software cost' : 'Chi phí bản quyền/năm'}
                    </div>
                  </div>
                  <div className="pl-2.5 sm:pl-4 min-w-0">
                    <div className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      100%
                    </div>
                    <div className="text-[10.5px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                      {isEn ? 'Decree 30 & VietQR' : 'Chuẩn NĐ 30 & VietQR'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 7-Subsystem Core Strip (4 Studios + 3 Automation Engines) */}
          <div className="mt-8 sm:mt-10 pt-6 sm:pt-8 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                tab: 'doc' as const,
                icon: FileText,
                name: 'VinaDoc',
                color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-400',
                desc: isEn
                  ? 'Decree 30 A4, Legal Radar, Studio Read Aloud & Voice Dictation'
                  : 'Chuẩn A4 NĐ 30, Radar Pháp lý, Đọc to Studio & Nói viết chữ',
              },
              {
                tab: 'sheet' as const,
                icon: FileSpreadsheet,
                name: 'VinaSheet',
                color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400',
                desc: isEn
                  ? '=THUETNCN(), 3-Scenario Goal Seek, Formula Audit & Data Cleaning'
                  : '=THUETNCN(), 3 Kịch bản Goal Seek, Kiểm toán lỗi & Làm sạch DL',
              },
              {
                tab: 'slide' as const,
                icon: Presentation,
                name: 'VinaSlide',
                color: 'text-orange-600 bg-orange-50 dark:bg-orange-950/50 dark:text-orange-400',
                desc: isEn
                  ? '1-click Agency Auto-Layout, Presenter Laser Pen & A4 Handout'
                  : 'Tự dàn trang Agency 1 chạm, Phòng Diễn giả Laser & Handout A4',
              },
              {
                tab: 'pdf' as const,
                icon: FileCheck2,
                name: 'VinaPDF',
                color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50 dark:text-rose-400',
                desc: isEn
                  ? 'Local Form Filler, Anti-Leak Seal, Red Stamp & Portal <2MB'
                  : 'Điền Form PDF, Dấu chống rò rỉ, Mộc đỏ & Nén <2MB tại máy',
              },
            ].map((mod) => {
              const Icon = mod.icon;
              return (
                <a
                  key={mod.name}
                  href="#showcase"
                  onClick={() => setActiveTab(mod.tab)}
                  className="group p-3.5 sm:p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-blue-500 transition-colors flex items-start gap-3"
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${mod.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-950 dark:text-white group-hover:text-blue-600 transition-colors">
                      {mod.name}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {mod.desc}
                    </p>
                  </div>
                </a>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                tab: 'flow' as const,
                icon: Workflow,
                name: isEn ? 'VinaFlow · Approval & QR' : 'VinaFlow · Trình ký & QR',
                color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/50 dark:text-violet-400',
                desc: isEn
                  ? '4-stage approval packets, SHA-256 integrity hash & printable QR seal'
                  : 'Luồng trình ký 4 cấp, mã băm SHA-256 chống sửa đổi & tem QR xác thực',
              },
              {
                tab: 'hub' as const,
                icon: FolderKanban,
                name: isEn ? 'VinaHub · Projects & Live Sync' : 'VinaHub · Dự án & Sync sống',
                color: 'text-cyan-700 bg-cyan-50 dark:bg-cyan-950/50 dark:text-cyan-400',
                desc: isEn
                  ? 'Group project files & sync VinaSheet numbers live into VinaDoc/VinaSlide'
                  : 'Quản lý hồ sơ dự án & đồng bộ số liệu sống từ VinaSheet sang VinaDoc/Slide',
              },
              {
                tab: 'data' as const,
                icon: ScanLine,
                name: isEn ? 'VinaData · Invoice OCR & Meet' : 'VinaData · Quét HĐ & Biên bản',
                color: 'text-amber-700 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400',
                desc: isEn
                  ? 'Batch VAT invoice OCR to VinaSheet & smart meeting minutes to tasks'
                  : 'Quét hóa đơn VAT ra bảng kê =SUM() & tạo Biên bản họp kèm bảng giao việc',
              },
            ].map((mod) => {
              const Icon = mod.icon;
              return (
                <a
                  key={mod.tab}
                  href="#showcase"
                  onClick={() => setActiveTab(mod.tab)}
                  className="group p-3.5 sm:p-4 rounded-xl bg-slate-50/80 dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-800 hover:border-blue-500 transition-colors flex items-start gap-3"
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${mod.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-950 dark:text-white group-hover:text-blue-600 transition-colors">
                      {mod.name}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {mod.desc}
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* INTERACTIVE PRODUCT SHOWCASE — 7-Subsystem Explorer */}
      <section id="showcase" className="py-14 sm:py-16 lg:py-22 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7 sm:space-y-9">
          <div className="max-w-2xl space-y-2.5">
            <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {isEn ? 'Unified Architecture · 7 Subsystems' : 'Hệ sinh thái Hợp nhất · 7 Phân hệ'}
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
              {isEn
                ? 'Seven specialized studios inside one browser tab.'
                : 'Bảy phân hệ chuyên sâu trong cùng một không gian.'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              {isEn
                ? 'Draft Decree 30 documents, analyze financial scenarios, design decks, seal PDFs locally, route SHA-256 approvals, sync live KPIs, and scan VAT invoices without switching apps.'
                : 'Soạn công văn Nghị định 30, mô phỏng tài chính, trình chiếu, xử lý PDF tại máy, trình ký QR SHA-256, đồng bộ số liệu sống và quét hóa đơn VAT mà không cần đổi phần mềm.'}
            </p>
          </div>

          {/* Mobile-Friendly Scrollable Segmented Tab Bar */}
          <div className="flex overflow-x-auto pb-1.5 -mx-4 px-4 sm:mx-0 sm:px-0 gap-2 sm:flex-wrap">
            {demoTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[42px] ${
                    active
                      ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 border-slate-950 dark:border-white'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-blue-400 dark:text-blue-600' : 'text-blue-600 dark:text-blue-400'
                    }`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Showcase Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-6 p-5 sm:p-8 lg:p-9 flex flex-col justify-between space-y-6">
                <div className="space-y-3.5">
                  <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {activeDemo.meta}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-snug [text-wrap:balance]">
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

                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => requestOneTapTrial(activeDemo.templateId)}
                    className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap min-h-[42px]"
                  >
                    <span>{activeDemo.ctaLabel}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#pricing"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[42px]"
                  >
                    <span>{isEn ? 'Compare Plans' : 'Xem bảng giá'}</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6 relative min-h-[220px] sm:min-h-[300px] lg:min-h-[400px] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-slate-900">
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

      {/* ASYMMETRIC BENTO GRID — Pro Max Capabilities */}
      <section
        id="features"
        className="py-14 sm:py-16 lg:py-22 bg-slate-50/80 dark:bg-slate-900/40 border-y border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                {isEn ? 'Built for Real Operations' : 'Đột phá Nghiệp vụ Thực chiến'}
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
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
              <span>{isEn ? 'Explore all 60+ utilities' : 'Trải nghiệm ngay 60+ tiện ích'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {featuredCapabilities.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className={`${item.span} rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between space-y-4 hover:border-blue-500/60 transition-colors`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.accent}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 text-right">
                        {item.kicker}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-950 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {item.meta}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* NEWLY SHIPPED BREAKTHROUGHS — Always Updated Changelog Showcase */}
      <section className="py-14 sm:py-16 bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {isEn ? 'Latest Release · Newly Shipped' : 'Cập nhật Mới nhất · Vừa ra mắt'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                {isEn
                  ? '9 Breakthrough Upgrades — VinaSlide Pro Templates, VinaBook Rich Text & Privacy, Smart Ribbon.'
                  : '9 Đột phá Mới nhất — VinaSlide 8–9 Trang Hiệu ứng Mượt, VinaBook Đủ Kiểu Chữ & Riêng tư, Ribbon Gọn.'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {isEn
                  ? 'Continuously upgraded from real workflows: 7 flagship 8–9 slide animated VinaSlide decks with 8 silky transitions, VinaBook rich text + Emoji + Public/Friends/Private posts, unclipped collapsible Ribbon (Ctrl+F1) & Document Close, 1:1 WYSIWYG A4 print, and production-ready VCB FX & Weather.'
                  : 'Nâng cấp liên tục từ nhu cầu thực tế: 7 bộ mẫu VinaSlide 8–9 trang full hiệu ứng mượt 60fps, mạng xã hội VinaBook soạn thảo đa dạng kiểu chữ + Emoji + bài đăng Công khai/Bạn bè/Riêng tư, Ribbon không cắt nút có Ẩn/Hiện (Ctrl+F1), Đóng tài liệu gọn và tỷ giá VCB/Thời tiết chuẩn Production.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => requestOneTapTrial()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity self-start md:self-auto whitespace-nowrap"
            >
              <span>{isEn ? 'Try All New Capabilities Now' : 'Trải nghiệm ngay các Nâng cấp Mới'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                num: '01',
                title: isEn ? 'Live Multi-Cursor Collaboration' : 'Cộng tác Đa con trỏ & Lịch sử Phiên bản',
                desc: isEn
                  ? 'Real-time cursor presence, @mention comments, and 1-click version snapshots.'
                  : 'Sửa đồng thời nhiều phiên, bình luận gắn thẻ @tên và chụp/khôi phục lịch sử phiên bản 1 chạm.',
                meta: isEn ? 'Real-time Sync · @Mentions' : 'Đồng bộ trực tiếp · Khôi phục mốc lưu',
              },
              {
                num: '02',
                title: isEn ? 'Vietnam Legal e-Sign (SmartCA & USB)' : 'Ký số Pháp lý VN (SmartCA · MySign · USB Token)',
                desc: isEn
                  ? 'Real SHA-256 document hashing with VNPT SmartCA, Viettel MySign, FPT.eSign, MISA eSign & USB Token.'
                  : 'Tạo mã băm SHA-256 chuẩn, ký qua SmartCA/MySign/FPT.eSign/USB Token và xuất chứng thư xác thực.',
                meta: isEn ? 'SHA-256 Verified · Legal Stamp' : 'Chuẩn Luật GDĐT · Dấu chứng thư số',
              },
              {
                num: '03',
                title: isEn ? 'Speaker Diarization Meeting AI' : 'Bóc băng Họp Phân tách Người nói',
                desc: isEn
                  ? 'Record 16kHz WAV audio, separate speakers with speaking share %, extract decisions & action items.'
                  : 'Ghi âm WAV 16kHz rõ nét, tách từng người phát biểu kèm tỷ lệ %, chốt đầu việc và soạn Email 1 chạm.',
                meta: isEn ? 'Auto-Insert Voice · WAV 16kHz' : 'Biên bản NĐ 30 · Đổ bảng VinaSheet',
              },
              {
                num: '04',
                title: isEn ? 'Live Data Links (Sheet → Doc & Slide)' : 'Liên kết Dữ liệu Sống VinaSheet → Doc & Slide',
                desc: isEn
                  ? 'Bind live spreadsheet KPIs and tables into reports & decks; refresh all figures in one click.'
                  : 'Cập nhật số liệu trong VinaSheet là toàn bộ bảng và trang Slide KPI liên kết tự nhảy số tức thì.',
                meta: isEn ? '1-Click Cross-App Refresh' : 'Đồng bộ 1 chạm xuyên 3 phân hệ',
              },
              {
                num: '05',
                title: isEn ? 'Live Vietnam Tax ID, VCB FX & Weather' : 'Tra cứu MST · Đổi tiền VCB Realtime · Thời tiết',
                desc: isEn
                  ? 'Production-ready serverless APIs with instant fallback for Vietnam Business Tax ID, live Vietcombank FX rates, and global weather/clocks.'
                  : 'Hệ thống API Production ổn định kèm dự phòng tức thì: tra cứu MST tự điền hợp đồng, tỷ giá Vietcombank trực tiếp & giờ thế giới.',
                meta: isEn ? 'Zero-Error Production API · Auto-Fill' : 'Chuẩn Production · Sổ Đối tác tự lưu',
              },
              {
                num: '06',
                title: isEn ? 'Full Offline-First IndexedDB Vault' : 'Ngoại tuyến Toàn phần — Két IndexedDB',
                desc: isEn
                  ? 'Cache documents & heavy PDF/media files natively in browser IndexedDB for zero-internet work.'
                  : 'Đóng gói tài liệu & tệp PDF/ảnh dung lượng lớn xuống máy để làm việc không cần mạng, tự đồng bộ khi có Internet.',
                meta: isEn ? 'VinaDrive Cloud from 9k₫ / 50GB' : 'Kèm VinaDrive Cloud từ 9.000đ/50GB',
              },
              {
                num: '07',
                title: isEn ? 'VinaBook Rich Composer, Emoji & Privacy Controls' : 'VinaBook Soạn thảo Đa dạng · Emoji · Riêng tư / Bạn bè / Công khai',
                desc: isEn
                  ? 'Format posts with Bold/Italic/Highlight/Quotes/Fonts & 7 colored status cards, categorized Emoji picker in posts & VinaChat, and Public / Friends / Private audience controls.'
                  : 'Đăng bài đa dạng kiểu văn bản, 7 nền thẻ màu, bộ Emoji phân loại cho bài đăng/bình luận/VinaChat và chọn quyền Công khai, Bạn bè hoặc Chỉ mình tôi.',
                meta: isEn ? 'Rich Text · Emoji · Friends & Private Vault' : 'Đủ kiểu chữ · Kết bạn · Sao lưu Google riêng',
              },
              {
                num: '08',
                title: isEn ? 'VinaSlide Pro: 8–9 Slide Decks & 60fps Transitions' : 'VinaSlide Pro: 7 Bộ Mẫu 8–9 Trang · 8 Hiệu ứng Chuyển cảnh Mượt',
                desc: isEn
                  ? '7 flagship 8–9 slide templates with charts, tables & full animations, 8 GPU transitions (Morph, 3D Cube, Blur In), corner resize handles & 1-click Auto-Animate.'
                  : '7 bộ mẫu 8–9 slide trang trí đẹp có sẵn biểu đồ, bảng số liệu & hiệu ứng, 8 kiểu chuyển cảnh mượt (Morph, 3D Cube, Mờ nét), kéo giãn trực tiếp & Tự tạo hiệu ứng 1 chạm.',
                meta: isEn ? '8–9 Slides/Deck · Live Thumbnails · Auto-Animate' : 'Ảnh thu nhỏ sống · Thanh tác vụ nổi · 60fps',
              },
              {
                num: '09',
                title: isEn ? 'Unclipped Collapsible Ribbon, Close Doc & Verified VietQR' : 'Ribbon Đầy đủ + Ẩn/Hiện (Ctrl+F1) · Đóng Tài liệu · Duyệt QR Admin',
                desc: isEn
                  ? 'Unclipped Ribbon with 1-click Hide/Show (Ctrl+F1) & Auto-Hide while typing, dedicated Close Document button, 1:1 A4 print, shareable tool URLs & Admin-verified VietQR.'
                  : 'Ribbon hiển thị trọn vẹn không cắt nút, nút Ẩn/Hiện (Ctrl+F1) & Tự ẩn khi gõ giúp khung viết rộng tối đa, nút Đóng đúng tài liệu, in 1:1 và duyệt QR bảo mật.',
                meta: isEn ? 'Ctrl+F1 Toggle · Close Active Tab · 30-Day Trial' : 'Ghim ^ thu gọn · Đóng đúng Tab · Dùng thử 30 ngày',
              },
            ].map((feat) => (
              <div
                key={feat.num}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/70 p-5 flex flex-col justify-between gap-3 hover:border-blue-500/60 transition-colors"
              >
                <div className="space-y-2">
                  <div className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                    {feat.num}
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white leading-snug">
                    {feat.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
                <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {feat.meta}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ROLE-BASED PLAYBOOKS */}
      <section className="py-14 sm:py-16 lg:py-22 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7 sm:space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="max-w-xl space-y-2">
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                {isEn ? 'Department Playbooks' : 'Tối ưu theo Phòng ban'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                {isEn ? 'Ready-made workflows for every team.' : 'Quy trình sẵn sàng cho từng bộ phận.'}
              </h2>
            </div>

            <div className="flex overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 gap-2 sm:flex-wrap">
              {(Object.keys(rolePlaybooks) as RoleTabId[]).map((rk) => {
                const r = rolePlaybooks[rk];
                const RIcon = r.icon;
                const active = activeRole === rk;
                return (
                  <button
                    key={rk}
                    type="button"
                    onClick={() => setActiveRole(rk)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <RIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white leading-snug [text-wrap:balance]">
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
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {isEn ? 'Instant Template Start' : 'Mở mẫu thực tế ngay'}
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
                className="w-full py-2.5 px-4 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 hover:opacity-90 text-xs font-bold inline-flex items-center justify-center gap-2 transition-opacity min-h-[42px]"
              >
                <span>{currentRole.templateLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE ROI COST-SAVING CALCULATOR */}
      <section id="roi" className="py-14 sm:py-16 lg:py-22 bg-slate-950 text-white border-y border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <div className="text-xs font-semibold text-blue-400">
              {isEn ? 'Cost Efficiency Calculator' : 'Bài toán Tiết kiệm Chi phí'}
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight [text-wrap:balance]">
              {isEn
                ? 'Cut annual software spend by over 80% while gaining local automation.'
                : 'Giảm hơn 80% chi phí bản quyền mỗi năm, tặng kèm 60+ tiện ích tự động.'}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {isEn
                ? 'Drag the slider to match your team size and compare typical international office subscriptions (~260,000 VND/seat/month) against VinaOffice Pro.'
                : 'Kéo thanh chọn quy mô nhân sự để so sánh chi phí gói văn phòng quốc tế truyền thống (~260.000đ/người/tháng) với gói VinaOffice Pro thanh toán theo năm.'}
            </p>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="roi-seats-slider" className="text-xs font-semibold text-slate-300">
                {isEn ? 'Team Size (Seats)' : 'Quy mô nhân sự sử dụng'}
              </label>
              <span className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-white whitespace-nowrap">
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
            <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
              <span>5</span>
              <span>50</span>
              <span>150</span>
              <span>300</span>
              <span>500</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800">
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
      <section id="pricing" className="py-14 sm:py-16 lg:py-22 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="max-w-xl space-y-2">
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                {isEn ? 'Transparent Pricing' : 'Bảng giá Minh bạch'}
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                {isEn
                  ? '0đ for Students. From 19k/mo for Individuals & Freelancers.'
                  : 'Học sinh & Sinh viên 0đ · Cá nhân đi làm từ 19k/tháng.'}
              </h2>
            </div>

            {/* 4-Cycle Promo Switch: 1 tháng / 3 tháng / 6 tháng / 1 năm */}
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start md:self-auto">
              {(
                [
                  { id: 'monthly', vi: '1 tháng', en: '1 mo' },
                  { id: '3m', vi: '3 tháng (-10%)', en: '3 mo (-10%)' },
                  { id: '6m', vi: '6 tháng (-18%)', en: '6 mo (-18%)' },
                  { id: 'annual', vi: '1 năm (-28%)', en: '1 yr (-28%)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBillingCycle(opt.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    billingCycle === opt.id
                      ? opt.id === 'annual'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isEn ? opt.en : opt.vi}
                </button>
              ))}
            </div>
          </div>

          {/* Individual & Freelancer Promotional Bundle Strip (3m / 6m / 1yr) */}
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 sm:p-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {isEn
                    ? 'INDIVIDUAL & FREELANCER PROMO BUNDLES (FROM 19,000đ/MO)'
                    : 'CHƯƠNG TRÌNH KHUYẾN MÃI CÁ NHÂN ĐI LÀM & FREELANCER (GỐC 19.000đ/THÁNG)'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {isEn
                    ? 'Only verified Students & Pupils are 0đ. Working individuals & freelancers unlock full Cloud + VietQR + Pro tools with deep multi-month savings:'
                    : 'Chỉ Học sinh & Sinh viên mới miễn phí 0đ. Cá nhân đi làm & Freelancer nhận ngay ưu đãi giảm sâu khi đăng ký gói 3 tháng, 6 tháng hoặc 1 năm:'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
                {[
                  {
                    cycle: '3m' as const,
                    title: isEn ? '3 Months (-10%)' : 'Gói 3 tháng (-10%)',
                    total: '51.000đ',
                    sub: isEn ? '~17k/mo · Save 6k' : 'Chỉ 17.000đ/tháng · Tiết kiệm 6k',
                  },
                  {
                    cycle: '6m' as const,
                    title: isEn ? '6 Months (-18%)' : 'Gói 6 tháng (-18%)',
                    total: '93.000đ',
                    sub: isEn ? '~15.5k/mo · Save 21k' : 'Chỉ 15.500đ/tháng · Tiết kiệm 21k',
                  },
                  {
                    cycle: 'annual' as const,
                    title: isEn ? '1 Year (-28% · Best)' : 'Gói 1 năm (-28% · Hot)',
                    total: '164.000đ',
                    sub: isEn ? '~13.6k/mo · Save 64k' : 'Chỉ 13.600đ/tháng · Tiết kiệm 64k',
                  },
                ].map((promo) => (
                  <button
                    key={promo.cycle}
                    type="button"
                    onClick={() => {
                      setBillingCycle(promo.cycle);
                      handleSelectPlan('basic');
                    }}
                    className={`text-left px-3.5 py-2.5 rounded-xl border transition-all ${
                      billingCycle === promo.cycle
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-800 hover:border-emerald-400 text-slate-900 dark:text-white'
                    }`}
                  >
                    <div className={`text-[11px] font-bold ${billingCycle === promo.cycle ? 'text-emerald-100' : 'text-emerald-700 dark:text-emerald-400'}`}>
                      {promo.title}
                    </div>
                    <div className="text-base font-extrabold font-mono tabular-nums mt-0.5">{promo.total}</div>
                    <div className={`text-[10px] mt-0.5 ${billingCycle === promo.cycle ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'}`}>
                      {promo.sub}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {pricingPlans.map((plan) => (
              <div
                key={plan.code}
                className={`rounded-2xl p-5 sm:p-6 flex flex-col justify-between border transition-colors ${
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
                        <span className="text-[11px] font-bold text-blue-400">
                          {isEn ? 'Recommended' : 'Đề xuất'}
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
                  className={`mt-6 w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-colors min-h-[42px] ${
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
      <section
        id="consultation"
        className="py-14 sm:py-16 lg:py-22 bg-slate-50/80 dark:bg-slate-900/40 border-t border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10">
          {/* Left: Compact FAQ Accordion */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                {isEn ? 'Common Questions' : 'Câu hỏi Thường gặp'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                {isEn ? 'Everything you need before switching.' : 'Giải đáp nhanh trước khi triển khai.'}
              </h2>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 sm:px-5">
              {faqs.map((item, idx) => {
                const open = openFaqIndex === idx;
                return (
                  <div key={idx} className="py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(open ? -1 : idx)}
                      className="w-full flex items-center justify-between gap-3 text-left"
                    >
                      <span className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {item.q}
                      </span>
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
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400 pt-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <Phone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                {cmsConfig.supportHotline || '1900 8868 24'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Headphones className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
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
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm">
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
                        className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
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
                        className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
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
                        className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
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
                          className="h-11 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        >
                          <option value="basic">{isEn ? 'Standard' : 'Cơ bản'}</option>
                          <option value="pro">VinaOffice Pro</option>
                          <option value="enterprise">{isEn ? 'Enterprise' : 'Doanh nghiệp'}</option>
                        </select>
                        <select
                          value={teamSize}
                          onChange={(e) => setTeamSize(e.target.value)}
                          className="h-11 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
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

      {/* QUIET FOOTER — Mobile Flex-Wrap Safe & Bottom Nav Clearance */}
      <footer className="bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 pt-8 pb-24 lg:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-center sm:text-left">
            <img
              src={BRAND_LOGO_URL}
              alt="VinaOffice AI"
              className="w-6 h-6 min-w-6 min-h-6 aspect-square rounded-md object-contain shrink-0 flex-none select-none"
            />
            <span className="font-bold text-slate-900 dark:text-white">VinaOffice AI</span>
            <span aria-hidden="true">·</span>
            <span>{isEn ? '7-in-1 Vietnamese Office Suite' : 'Bộ Văn Phòng 7-Trong-1 Cho Người Việt'}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <a href="#showcase" className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
              {isEn ? 'Suite' : 'Phân hệ'}
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
              {isEn ? 'Capabilities' : 'Tính năng'}
            </a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
              {isEn ? 'Pricing' : 'Bảng giá'}
            </a>
            <button
              type="button"
              onClick={openMemberLoginModal}
              className="font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              {isSignedIn
                ? isEn
                  ? 'Open Workspace'
                  : 'Vào phần mềm'
                : isEn
                ? 'Member Sign In'
                : 'Đăng nhập thành viên'}
            </button>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Lock className="w-3 h-3" />
              <span>{isEn ? 'Local-first privacy' : 'Bảo mật tại máy'}</span>
            </span>
          </div>
        </div>
      </footer>

      {/* Signature 5-Tab Mobile Bottom Navigation Bar on Sales Landing Page */}
      <VinaBottomNavBar
        className="lg:hidden"
        ariaLabel={isEn ? 'VinaOffice Mobile Navigation' : 'Thanh điều hướng di động VinaOffice'}
        items={[
          {
            id: 'home',
            label: isEn ? 'Home' : 'Trang chủ',
            icon: Home,
            active: activeMobileTab === 'home' && !memberLoginOpen,
            onClick: () => {
              setActiveMobileTab('home');
              document.getElementById('top')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
          {
            id: 'products',
            label: isEn ? 'Suite' : 'Sản phẩm',
            icon: LayoutGrid,
            active: activeMobileTab === 'products' && !memberLoginOpen,
            onClick: () => {
              setActiveMobileTab('products');
              document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
          {
            id: 'promo',
            label: isEn ? 'Offers' : 'Ưu đãi',
            icon: Gift,
            isCenterHero: true,
            active: trialModalOpen,
            onClick: () => requestOneTapTrial(),
          },
          {
            id: 'pricing',
            label: isEn ? 'Plans' : 'Bảng giá',
            icon: Layers,
            badgeCount: 3,
            active: activeMobileTab === 'pricing' && !memberLoginOpen,
            onClick: () => {
              setActiveMobileTab('pricing');
              document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
          {
            id: 'account',
            label: isSignedIn
              ? isEn
                ? 'Open App'
                : 'Vào App'
              : isEn
              ? 'Sign In'
              : 'Đăng nhập',
            icon: isSignedIn ? User : LogIn,
            active: activeMobileTab === 'account' || memberLoginOpen,
            onClick: () => {
              setActiveMobileTab('account');
              openMemberLoginModal();
            },
          },
        ]}
      />

      {/* RETURNING & REGISTERED MEMBER SIGN-IN MODAL */}
      {memberLoginOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMemberLoginOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={BRAND_LOGO_URL}
                  alt="VinaOffice AI"
                  className="w-9 h-9 min-w-9 min-h-9 aspect-square rounded-xl object-contain shrink-0 flex-none select-none"
                />
                <div className="min-w-0">
                  <h3 className="text-lg font-extrabold text-slate-950 dark:text-white leading-tight">
                    {isEn ? 'Member Sign In' : 'Đăng nhập Thành viên'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isEn
                      ? 'For members with an existing account or registered email.'
                      : 'Dành cho thành viên đã có tài khoản hoặc đã đăng ký.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMemberLoginOpen(false)}
                aria-label={isEn ? 'Close sign-in dialog' : 'Đóng cửa sổ đăng nhập'}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Option 1: Google Cloud Account Sign-In */}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={googleSigningIn}
                onClick={handleGoogleSignInClick}
                className="w-full h-11 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 shadow-sm"
              >
                {googleSigningIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
                    />
                  </svg>
                )}
                <span>
                  {googleSigningIn
                    ? isEn
                      ? 'Signing in...'
                      : 'Đang đăng nhập...'
                    : isEn
                    ? 'Continue with Google Account'
                    : 'Đăng nhập bằng tài khoản Google'}
                </span>
              </button>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                {isEn
                  ? 'Syncs cloud documents, Pro subscription & approval history automatically.'
                  : 'Tự động đồng bộ tài liệu đám mây, gói Pro & lịch sử trình ký.'}
              </p>
              {googleSignInError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {googleSignInError}
                </div>
              )}
            </div>

            <div className="relative flex items-center py-0.5">
              <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
              <span className="px-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                {isEn ? 'Or registered email' : 'Hoặc email đã đăng ký'}
              </span>
              <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
            </div>

            {/* Option 2: Previously Registered Email Member Access */}
            <form onSubmit={handleMemberEmailSubmit} className="space-y-3">
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(e) => {
                    setMemberEmail(e.target.value);
                    if (memberEmailError) setMemberEmailError('');
                  }}
                  placeholder={
                    isEn ? 'Enter your registered email...' : 'Nhập email đã đăng ký (vd: ten@congty.vn)...'
                  }
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>
              {memberEmailError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{memberEmailError}</p>
              )}
              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{isEn ? 'Verify & Enter Workspace' : 'Xác nhận & Vào phần mềm'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
              {isEn ? 'New to VinaOffice?' : 'Chưa từng đăng ký VinaOffice?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setMemberLoginOpen(false);
                  setTrialModalOpen(true);
                }}
                className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
              >
                {isEn ? 'Start free trial' : 'Dùng thử miễn phí ngay'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1-TAP TRIAL EMAIL MODAL */}
      {trialModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTrialModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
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

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
              {isEn ? 'Already have an account?' : 'Đã có tài khoản thành viên?'}{' '}
              <button
                type="button"
                onClick={openMemberLoginModal}
                className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
              >
                {isEn ? 'Sign in here' : 'Đăng nhập tại đây'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
