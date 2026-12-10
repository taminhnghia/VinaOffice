import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  FileSpreadsheet,
  FileText,
  Headphones,
  Link2,
  Menu,
  Moon,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { AppLanguage, CmsConfigData } from '../types';
import { BRAND_LOGO_URL } from '../constants/branding';
import salesHeroImg from '../assets/images/sales_hero_workspace_1796910594512.jpg';
import salesTeamImg from '../assets/images/sales_team_collab_1796910597246.jpg';
import salesMobileImg from '../assets/images/sales_mobile_office_1796910597641.jpg';
import tplExecImg from '../assets/images/tpl_executive_report_1796908543847.jpg';
import tplFinanceImg from '../assets/images/tpl_finance_analytics_1796908543231.jpg';
import tplStrategyImg from '../assets/images/tpl_strategy_meeting_1796908545732.jpg';
import tplRoadmapImg from '../assets/images/tpl_tech_roadmap_1796908540004.jpg';

interface SalesLandingPageProps {
  lang: AppLanguage;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  cmsConfig: CmsConfigData;
  onEnterWorkspace: () => void;
  onTryTemplate: (templateId: string) => void;
  onSubmitTicket: (
    subject: string,
    message: string,
    priority: 'normal' | 'high' | 'urgent'
  ) => Promise<void>;
}

type DemoTabId = 'word' | 'excel' | 'ppt' | 'automation';
type PlanCode = 'student_free' | 'basic' | 'pro' | 'enterprise';

function formatVnd(amount: number): string {
  if (amount <= 0) return '0 đ';
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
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
  darkMode,
  onToggleDarkMode,
  cmsConfig,
  onEnterWorkspace,
  onTryTemplate,
  onSubmitTicket,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DemoTabId>('word');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  // Lead & Order Consultation Form State
  const [selectedPlan, setSelectedPlan] = useState<PlanCode>('pro');
  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [company, setCompany] = useState('');
  const [teamSize, setTeamSize] = useState('10 - 50 người');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const annualFactor = useMemo(
    () => Math.max(0.5, 1 - (cmsConfig.annualDiscountPct || 20) / 100),
    [cmsConfig.annualDiscountPct]
  );

  const demoTabs = useMemo(
    () => [
      {
        id: 'word' as const,
        label: 'Word chuẩn NĐ 30',
        eyebrow: 'SOẠN THẢO HÀNH CHÍNH & BÁO CÁO QUẢN TRỊ',
        title: 'Khổ A4/A5 chuẩn in ấn, phân trang sạch và chèn biểu đồ SVG tức thì',
        description:
          'Soạn công văn, hợp đồng, báo cáo quý hay luận văn chuẩn Nghị định 30/2020 chỉ trong vài phút. Gõ dấu / để chèn nhanh bảng KPI, sơ đồ quy trình, biểu đồ cột và khối chữ ký công ty không vỡ trang khi xuất PDF.',
        image: tplExecImg,
        imageAlt: 'Giao diện báo cáo quản trị VinaOffice Word kèm biểu đồ',
        templateId: 'ws_word_exec_quarterly',
        templateLabel: 'Mở thử mẫu Báo cáo Quý',
        points: [
          'Hơn 80 mẫu hành chính, pháp lý, kinh doanh và học thuật Việt Nam cài sẵn.',
          'Phân trang thực tế chuẩn A4/A5/Letter, đánh số trang và lề chuẩn NĐ 30.',
          'Nhập/xuất mượt tệp .docx, PDF in ấn sắc nét, chuyển sang Slide trong 1 chạm.',
        ],
      },
      {
        id: 'excel' as const,
        label: 'Excel Pro & OCR',
        eyebrow: 'BẢNG TÍNH KẾ TOÁN & QUÉT HÓA ĐƠN HÀNG LOẠT',
        title: 'Hơn 50 hàm tài chính Việt Nam và tự động bóc tách hóa đơn VAT',
        description:
          'Từ bảng lương thuế TNCN, BHXH đến báo cáo dòng tiền doanh nghiệp. Tải ảnh hóa đơn hoặc chứng từ để AI tự nhận diện mã số thuế, tiền hàng, VAT và đổ thẳng thành bảng Excel có sẵn công thức tổng hợp.',
        image: tplFinanceImg,
        imageAlt: 'Phân tích dòng tiền và bảng tính VinaOffice Excel Pro',
        templateId: 'ws_excel_cashflow',
        templateLabel: 'Mở thử Bảng Dòng tiền',
        points: [
          'Tự động quy đổi số tiền sang chữ tiếng Việt, tính thuế TNCN bậc lũy tiến.',
          'Quét cùng lúc nhiều ảnh hóa đơn giấy/điện tử ra bảng kê kế toán chuẩn.',
          'Đồ thị động trực quan, lọc cột, cố định tiêu đề và xuất .xlsx nguyên công thức.',
        ],
      },
      {
        id: 'ppt' as const,
        label: 'Slides 16:9',
        eyebrow: 'TRÌNH CHIẾU KINH DOANH & GỌI VỐN',
        title: 'Biến tài liệu Word thành bài thuyết trình 16:9 đồng bộ nhận diện',
        description:
          'Không cần căn chỉnh từng khung chữ rời rạc. Chọn bố cục sẵn cho Pitch Deck, tổng kết quý hoặc bảo vệ đồ án, chỉnh ghi chú diễn giả và trình chiếu toàn màn hình mượt mà ngay trên trình duyệt.',
        image: tplStrategyImg,
        imageAlt: 'Bài thuyết trình chiến lược 16:9 trên VinaOffice Slides',
        templateId: 'ws_ppt_pitch',
        templateLabel: 'Mở thử bộ Pitch Deck',
        points: [
          '5 bộ chủ đề màu tinh gọn: Navy Doanh nghiệp, Tối giản, Ngọc lục bảo, Đêm và Đất nung.',
          'Hỗ trợ chuyển đổi trực tiếp nội dung từ văn bản Word sang các trang Slide.',
          'Xuất tệp .pptx chuẩn Microsoft PowerPoint hoặc bản trình chiếu PDF.',
        ],
      },
      {
        id: 'automation' as const,
        label: 'Tự động hóa AI',
        eyebrow: 'CHÉP LỜI CUỘC HỌP & ĐỌC GIỌNG VIỆT TỐC ĐỘ 3X',
        title: 'Ghi âm ra biên bản cuộc họp và nghe soát văn bản tới 3,0x',
        description:
          'Tự động ghi âm hoặc tải tệp âm thanh để tách biên bản họp kèm bảng phân công đầu việc và hạn chót. Chế độ đọc to nhận diện chính xác tiếng Việt và tiếng Anh với dải tốc độ 0,85x đến 3,0x, hỗ trợ tải về MP3.',
        image: tplRoadmapImg,
        imageAlt: 'Lộ trình triển khai và tự động hóa tài liệu trên VinaOffice AI',
        templateId: 'ws_word_tech_proposal',
        templateLabel: 'Mở thử Đề xuất & Lộ trình',
        points: [
          'Tự động điền thông tin công ty, người đại diện và mã số thuế vào mọi biểu mẫu.',
          'Nhắc hạn hợp đồng, báo cáo định kỳ ngay tại màn hình chính.',
          'Két bảo mật AES-256 cho văn bản mật và hoạt động ổn định cả khi mất mạng.',
        ],
      },
    ],
    []
  );

  const currentDemo = demoTabs.find((item) => item.id === activeTab) || demoTabs[0];

  const pricingPlans = useMemo(() => {
    const calcPrice = (monthly: number) =>
      billingCycle === 'annual' ? Math.round(monthly * annualFactor) : monthly;

    return [
      {
        id: 'student_free' as PlanCode,
        name: 'Sinh viên & Cá nhân',
        subtitle: 'Đầy đủ công cụ soạn thảo, luận văn và bảng tính cơ bản.',
        monthlyBase: cmsConfig.studentPriceMonthly,
        price: calcPrice(cmsConfig.studentPriceMonthly),
        unit: '/ trọn đời',
        featured: false,
        ctaLabel: 'Mở dùng miễn phí',
        features: [
          'Word chuẩn A4/A5, Excel Pro & Slides 16:9',
          '80+ mẫu báo cáo, luận văn & CV chuẩn ATS',
          'Đọc to tiếng Việt tới 3,0x & làm việc Offline',
          'Lưu cục bộ không giới hạn + đồng bộ Google',
        ],
      },
      {
        id: 'basic' as PlanCode,
        name: 'Cơ bản',
        subtitle: 'Dành cho nhân viên văn phòng, freelancer cần năng suất cao.',
        monthlyBase: cmsConfig.basicPriceMonthly,
        price: calcPrice(cmsConfig.basicPriceMonthly),
        unit: '/ người / tháng',
        featured: false,
        ctaLabel: 'Chọn gói Cơ bản',
        features: [
          'Mọi tính năng của gói Miễn phí',
          'Lưu trữ đám mây đồng bộ đa thiết bị',
          'Xuất tệp Word, Excel, PowerPoint không giới hạn',
          'Lịch sử phiên bản & khôi phục văn bản 30 ngày',
        ],
      },
      {
        id: 'pro' as PlanCode,
        name: 'Chuyên nghiệp Pro',
        subtitle: 'Tự động hóa toàn diện cho trưởng nhóm, kế toán và quản lý.',
        monthlyBase: cmsConfig.proPriceMonthly,
        price: calcPrice(cmsConfig.proPriceMonthly),
        unit: '/ người / tháng',
        featured: true,
        ctaLabel: 'Đăng ký gói Pro',
        features: [
          'Quét hàng loạt hóa đơn VAT sang bảng Excel',
          'Chép lời cuộc họp AI ra biên bản & đầu việc',
          'Tự động điền hồ sơ công ty & chèn biểu đồ SVG',
          'Xuất âm thanh MP3 giọng đọc & hỗ trợ ưu tiên',
        ],
      },
      {
        id: 'enterprise' as PlanCode,
        name: 'Doanh nghiệp',
        subtitle: 'Quản trị tập trung, bảo mật chuẩn tổ chức và xuất hóa đơn VAT.',
        monthlyBase: cmsConfig.enterprisePriceMonthly,
        price: calcPrice(cmsConfig.enterprisePriceMonthly),
        unit: '/ người / tháng',
        featured: false,
        ctaLabel: 'Nhận báo giá doanh nghiệp',
        features: [
          'Két bảo mật AES-256 & nhật ký kiểm toán truy cập',
          'Phân quyền phòng ban & quản trị Admin CMS riêng',
          'Tùy biến bộ biểu mẫu nhận diện thương hiệu nội bộ',
          'Xuất hóa đơn GTGT đầy đủ & kỹ sư hỗ trợ riêng',
        ],
      },
    ];
  }, [annualFactor, billingCycle, cmsConfig]);

  const comparisonRows = [
    {
      criteria: 'Chuẩn thể thức văn bản hành chính Việt Nam (NĐ 30/2020)',
      vinaOffice: 'Cài sẵn lề, quốc hiệu, phông chữ & 80+ mẫu chuẩn',
      traditional: 'Phải tự căn lề và tìm tải mẫu rời rạc bên ngoài',
    },
    {
      criteria: 'Bóc tách hàng loạt hóa đơn VAT vào Excel',
      vinaOffice: 'Tích hợp sẵn OCR hóa đơn, tự tính VAT & tổng hợp',
      traditional: 'Nhập tay từng dòng hoặc mua thêm phần mềm thứ ba',
    },
    {
      criteria: 'Đọc soát văn bản tiếng Việt & xuất âm thanh MP3',
      vinaOffice: 'Tự nhận diện Việt/Anh, tốc độ 0,85x – 3,0x, tải MP3',
      traditional: 'Giọng đọc tiếng Việt hạn chế, không hỗ trợ 3x/MP3',
    },
    {
      criteria: 'Biểu đồ, sơ đồ quy trình, Gantt trong văn bản',
      vinaOffice: 'Gõ / chèn ngay biểu đồ SVG sắc nét, không vỡ trang',
      traditional: 'Vẽ thủ công từng khối hình, dễ lệch khi đổi máy in',
    },
    {
      criteria: 'Làm việc trên điện thoại & khi mất kết nối mạng',
      vinaOffice: 'Chạy mượt ngay trên trình duyệt, cài PWA Offline',
      traditional: 'Bộ cài nặng nhiều GB, kén cấu hình máy văn phòng',
    },
    {
      criteria: 'Chi phí bản quyền cho đội ngũ 20 nhân sự',
      vinaOffice: 'Tiết kiệm tới 75%, miễn phí trọn đời cho sinh viên',
      traditional: 'Chi phí thuê bao ngoại tệ cao theo từng máy tính',
    },
  ];

  const testimonials = [
    {
      quote:
        'Trước đây phòng hành chính mất gần 2 tiếng để rà soát thể thức công văn và gõ lại biên bản họp tuần. Từ khi chuyển sang VinaOffice AI, biểu mẫu tự điền sẵn thông tin công ty và chép lời họp chỉ mất chưa đầy 15 phút.',
      author: 'Nguyễn Thị Lan Phương',
      role: 'Trưởng phòng Hành chính Nhân sự',
      org: 'Công ty Cổ phần Logistics Nam Việt · TP.HCM',
      metric: 'Giảm 82% thời gian lập biên bản & công văn',
    },
    {
      quote:
        'Tính năng quét hóa đơn đầu vào ra thẳng bảng kê Excel có công thức cộng VAT giúp kỳ quyết toán cuối quý nhẹ hẳn. Nhân viên mới vào cũng làm đúng chuẩn bảng lương ngay trong ngày đầu.',
      author: 'Trần Hoàng Quốc Bảo',
      role: 'Kế toán trưởng',
      org: 'Tập đoàn Xây dựng Minh Khang · Hà Nội',
      metric: 'Xử lý 140+ hóa đơn/tháng không sai lệch số liệu',
    },
    {
      quote:
        'Mình dùng chế độ đọc to tiếng Việt tốc độ 2,5x để soát lại 90 trang khóa luận tốt nghiệp trước khi nộp. Phát hiện ngay các câu lặp từ và lỗi chính tả mà đọc bằng mắt thường hay bỏ sót.',
      author: 'Lê Minh Khôi',
      role: 'Sinh viên năm cuối ngành Tài chính',
      org: 'Đại học Kinh tế TP. Hồ Chí Minh',
      metric: 'Hoàn thiện khóa luận 90 trang đúng chuẩn trình bày',
    },
  ];

  const faqs = [
    {
      q: 'Tôi có thể dùng thử phần mềm trước khi mua gói trả phí không?',
      a: 'Có. Bạn có thể bấm "Dùng miễn phí ngay" để mở toàn bộ trình soạn thảo Word, Excel Pro, Slides 16:9 và kho 80+ mẫu ngay trên trình duyệt mà không cần thẻ tín dụng hay cài đặt phức tạp.',
    },
    {
      q: 'Tệp tạo trên VinaOffice AI có mở được bằng Microsoft Office không?',
      a: 'Hoàn toàn tương thích. Bạn có thể nhập và xuất trực tiếp định dạng .docx, .xlsx, .pptx và PDF chuẩn in ấn A4/A5, giữ nguyên công thức bảng tính, bảng biểu và bố cục trang.',
    },
    {
      q: 'Công ty tôi mua gói Doanh nghiệp có được xuất hóa đơn VAT không?',
      a: 'Có. Mọi đơn hàng gói Cơ bản, Pro và Doanh nghiệp theo năm đều được cung cấp hợp đồng điện tử và hóa đơn giá trị gia tăng (VAT) đầy đủ theo quy định tại Việt Nam.',
    },
    {
      q: 'Dữ liệu tài liệu nội bộ của công ty có được bảo mật không?',
      a: 'VinaOffice AI hỗ trợ chế độ lưu cục bộ trên máy, két bảo mật mã hóa AES-256 cho văn bản mật và đồng bộ đám mây phân quyền theo từng tài khoản, đáp ứng yêu cầu bảo vệ dữ liệu theo Nghị định 13/2023/NĐ-CP.',
    },
    {
      q: 'Khi mất kết nối Internet tôi vẫn soạn thảo và xem tài liệu được chứ?',
      a: 'Được. Bạn có thể cài đặt VinaOffice AI như một ứng dụng độc lập (PWA) trên máy tính hoặc điện thoại để làm việc liên tục khi ngoại tuyến; dữ liệu sẽ tự đồng bộ khi có mạng trở lại.',
    },
  ];

  const handleSelectPlan = (planId: PlanCode) => {
    if (planId === 'student_free') {
      onEnterWorkspace();
      return;
    }
    setSelectedPlan(planId);
    setSubmittedRef(null);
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
      setFormError('Vui lòng nhập họ tên và số điện thoại hoặc email để đội ngũ liên hệ.');
      return;
    }

    const planName = pricingPlans.find((p) => p.id === selectedPlan)?.name || selectedPlan;
    const cycleLabel = billingCycle === 'annual' ? 'Thanh toán năm (-20%)' : 'Thanh toán tháng';
    const refCode = `VO-${Date.now().toString().slice(-5)}`;

    setSubmitting(true);
    try {
      await onSubmitTicket(
        `[Tư vấn mua hàng · ${planName}] ${fullName.trim()}`,
        [
          `Mã yêu cầu: ${refCode}`,
          `Khách hàng: ${fullName.trim()}`,
          `Liên hệ: ${contact.trim()}`,
          `Đơn vị: ${company.trim() || 'Cá nhân'}`,
          `Quy mô: ${teamSize}`,
          `Gói quan tâm: ${planName} (${cycleLabel})`,
          `Ghi chú: ${note.trim() || 'Cần tư vấn kích hoạt và báo giá chi tiết.'}`,
        ].join('\n'),
        selectedPlan === 'enterprise' ? 'urgent' : 'high'
      );
      setSubmittedRef(refCode);
      setFullName('');
      setContact('');
      setCompany('');
      setNote('');
    } catch {
      setFormError('Không thể gửi yêu cầu lúc này. Vui lòng thử lại hoặc gọi trực tiếp hotline.');
    } finally {
      setSubmitting(false);
    }
  };

  const navItems = [
    { href: '#tinh-nang', label: 'Tính năng' },
    { href: '#tu-dong-hoa', label: 'Tự động hóa' },
    { href: '#so-sanh', label: 'So sánh' },
    { href: '#bang-gia', label: 'Bảng giá' },
    { href: '#tu-van', label: 'Tư vấn' },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased selection:bg-blue-600/15 selection:text-blue-900 dark:selection:text-blue-200">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-14 bg-[#FAF9F6]/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#dau-trang"
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap group"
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
          <nav className="hidden md:flex items-center gap-7" aria-label="Điều hướng trang giới thiệu">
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

          {/* Zone 3: Single Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onEnterWorkspace}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
            >
              <span>Mở phần mềm</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              aria-label="Mở trình đơn"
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

      {/* Hero Section: Asymmetric Editorial Split */}
      <section id="dau-trang" className="pt-10 sm:pt-14 pb-12 sm:pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-6 py-1">
              <div className="space-y-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">
                  Word NĐ 30 · Excel Pro · Slides 16:9 · Trợ lý AI tiếng Việt
                </p>
                <h1 className="text-[clamp(2.15rem,4vw,3.5rem)] font-extrabold tracking-[-0.03em] leading-[1.08] text-slate-900 dark:text-white [text-wrap:balance]">
                  Bộ phần mềm văn phòng được thiết kế riêng cho công việc tại Việt Nam.
                </h1>
                <p className="text-base sm:text-[17px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                  Soạn thảo chuẩn Nghị định 30/2020, quét hóa đơn VAT thẳng vào bảng tính Excel,
                  chép lời cuộc họp ra biên bản và đọc soát văn bản giọng Việt tốc độ tới 3,0x —
                  chạy mượt ngay trên trình duyệt, không cần cài đặt nặng máy.
                </p>
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onEnterWorkspace}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold shadow-sm transition-colors"
                  >
                    <span>Dùng miễn phí ngay</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#bang-gia"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 underline underline-offset-4 decoration-slate-300 dark:decoration-slate-700 hover:decoration-blue-600 transition-colors"
                  >
                    <span>Xem bảng giá & gói doanh nghiệp</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                  <span>Không cần thẻ tín dụng</span>
                  <span aria-hidden="true">·</span>
                  <span>Tương thích .docx, .xlsx, .pptx</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={handleCopySalesUrl}
                    className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                  >
                    {copiedShareLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700 dark:text-emerald-400">Đã sao chép link trang bán hàng</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Sao chép link chia sẻ trang này</span>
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
                  alt="Không gian làm việc điều hành với phần mềm VinaOffice AI"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-Width Concrete Proof Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200/90 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/90 dark:divide-slate-800">
            {[
              { value: '80+', label: 'Biểu mẫu NĐ 30 & báo cáo kèm biểu đồ SVG' },
              { value: '50+', label: 'Hàm Excel, thuế TNCN & đổi số ra chữ Việt' },
              { value: '0,85x – 3,0x', label: 'Đọc to giọng Việt tự nhiên & tải tệp MP3' },
              { value: '0 đ', label: 'Gói Sinh viên & Cá nhân dùng trọn đời' },
            ].map((stat) => (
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

      {/* Section 01: Interactive Product Demo Showcase */}
      <section
        id="tinh-nang"
        className="py-16 sm:py-24 bg-white dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              Trải nghiệm thực tế bốn phân hệ
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white [text-wrap:balance]">
              Một không gian duy nhất cho văn bản, số liệu, bài thuyết trình và tự động hóa.
            </h2>
          </div>

          {/* Interactive Tab Switcher */}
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

          {/* Active Tab Editorial Split */}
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
                  onClick={() => onTryTemplate(currentDemo.templateId)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-sm font-semibold transition-colors"
                >
                  <span>{currentDemo.templateLabel}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onEnterWorkspace}
                  className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Tạo tệp trắng
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 02: Asymmetric Bento Capabilities Grid */}
      <section id="tu-dong-hoa" className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                Tự động hóa tác vụ lặp lại
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white [text-wrap:balance]">
                Cắt giảm hàng giờ thao tác thủ công mỗi tuần cho cả nhóm.
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm">
              Mọi tiện ích tự động đều gắn liền vào trình soạn thảo, không phải sao chép qua lại giữa nhiều công cụ rời rạc.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 01 Wide Lead Card */}
            <article className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">01.</span>
                  <span>Word · Báo cáo & Hợp đồng</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Hồ sơ công ty tự động điền & lệnh gõ / chèn biểu đồ SVG
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Khai báo tên doanh nghiệp, mã số thuế, địa chỉ và người đại diện đúng một lần duy nhất.
                  Mọi hợp đồng, báo giá, công văn khởi tạo sau đó đều tự điền đủ thông tin pháp lý,
                  kèm bảng KPI, biểu đồ cột, biểu đồ tròn và lộ trình Gantt chuẩn khổ giấy A4.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">Lệnh / nhanh</div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">Chèn 8 loại khối đồ họa</div>
                </div>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">Phân trang sạch</div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">Không cắt ngang biểu đồ</div>
                </div>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">Word sang Slide</div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">Xuất deck 16:9 tức thì</div>
                </div>
              </div>
            </article>

            {/* 02 Tall Side Card */}
            <article className="lg:col-span-5 rounded-2xl bg-slate-900 dark:bg-slate-900 text-white border border-slate-800 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono font-semibold text-blue-400 tabular-nums">02.</span>
                  <span>Kế toán · Hóa đơn VAT</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
                  Quét hàng loạt hóa đơn giấy & điện tử sang Excel
                </h3>
                <p className="text-sm leading-relaxed text-slate-300">
                  Kéo thả nhiều ảnh chụp hóa đơn cùng lúc. Hệ thống đọc ngày lập, số hóa đơn, tên nhà cung cấp,
                  mã số thuế, tiền hàng và VAT rồi xuất ngay bảng kê Excel có sẵn công thức SUM và định dạng VNĐ.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-300">
                <span>Giảm sai sót nhập liệu kế toán</span>
                <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>
            </article>

            {/* 03 Side Card */}
            <article className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">03.</span>
                  <span>Âm thanh · Đọc soát 3,0x</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Chép lời họp AI & đọc giọng Việt tự nhiên tới 3,0x
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Ghi âm cuộc họp trực tiếp để tạo biên bản kèm bảng phân công việc và hạn chót.
                  Nghe lại tài liệu dài ở tốc độ 1,5x · 2,0x · 2,5x · 3,0x hoặc xuất MP3 nghe khi di chuyển.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>Tự động phát hiện ngôn ngữ Việt & Anh</span>
                <Headphones className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              </div>
            </article>

            {/* 04 Wide Card with Security & Offline */}
            <article className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              <div className="sm:col-span-7 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">04.</span>
                  <span>Bảo mật · PWA Ngoại tuyến</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Két mã hóa AES-256 & hoạt động ổn định cả khi mất mạng
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Gắn dấu mật cho hợp đồng quan trọng, theo dõi nhật ký thao tác và làm việc liên tục
                  trên laptop, máy tính bảng hay điện thoại ngay cả trên chuyến bay hoặc khu vực sóng yếu.
                </p>
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu</span>
                </div>
              </div>
              <div className="sm:col-span-5 aspect-[4/3] sm:aspect-square rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                <EditorialImage
                  src={salesMobileImg}
                  alt="Làm việc linh hoạt trên máy tính bảng và điện thoại với VinaOffice AI"
                  className="w-full h-full object-cover"
                />
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Section 03: Comparison Table & Customer Proof */}
      <section
        id="so-sanh"
        className="py-16 sm:py-24 bg-white dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-16">
          {/* Comparison Table */}
          <div className="space-y-8">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                So sánh trực diện
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white [text-wrap:balance]">
                Vì sao doanh nghiệp Việt chuyển sang VinaOffice AI.
              </h2>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-950">
              <table className="w-full min-w-[680px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[34%]">
                      Tiêu chí thực tế
                    </th>
                    <th className="py-4 px-5 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 bg-blue-50/60 dark:bg-blue-950/30 w-[33%]">
                      VinaOffice AI
                    </th>
                    <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[33%]">
                      Bộ văn phòng truyền thống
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
                  alt="Đội ngũ doanh nghiệp Việt Nam cộng tác trên VinaOffice AI"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                  Hiệu quả đo lường thực tế
                </p>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Được tin dùng từ sinh viên làm luận văn đến phòng kế toán, hành chính.
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Tập trung vào các bài toán thật của người đi làm Việt Nam: đúng thể thức, rõ số liệu và tiết kiệm thời gian rà soát.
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

      {/* Section 04: Live CMS-Synced Pricing */}
      <section id="bang-gia" className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                Bảng giá minh bạch bằng VNĐ
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white [text-wrap:balance]">
                Bắt đầu miễn phí, nâng cấp khi đội ngũ mở rộng.
              </h2>
            </div>

            {/* Monthly / Annual Billing Toggle */}
            <div
              className="inline-flex items-center p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start md:self-auto"
              role="group"
              aria-label="Chọn chu kỳ thanh toán"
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
                Theo tháng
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
                Theo năm · Tiết kiệm {cmsConfig.annualDiscountPct}%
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
                          Phổ biến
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
                        {formatVnd(plan.price)}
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
                        Giá gốc {formatVnd(plan.monthlyBase)}/tháng · Xuất hóa đơn VAT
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
                Đăng ký tư vấn & kích hoạt bản quyền
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Nhận báo giá chi tiết và buổi demo 15 phút cho đội ngũ của bạn.
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Chuyên viên VinaOffice AI phản hồi trong vòng 2 giờ làm việc. Cần hỗ trợ ngay, gọi hotline{' '}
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
                  <span>Đã tiếp nhận yêu cầu tư vấn ({submittedRef})</span>
                </div>
                <p className="text-sm text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed">
                  Thông tin của bạn đã được lưu vào hệ thống hỗ trợ VinaOffice AI. Trong lúc chờ đội ngũ liên hệ,
                  bạn có thể mở trực tiếp phần mềm để trải nghiệm ngay toàn bộ biểu mẫu.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onEnterWorkspace}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
                  >
                    <span>Vào dùng thử phần mềm ngay</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedRef(null)}
                    className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline"
                  >
                    Gửi thêm yêu cầu khác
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
                      Họ và tên *
                    </span>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nguyễn Văn Minh"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Số điện thoại hoặc Email *
                    </span>
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="0912 345 678 hoặc email@congty.vn"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Tên công ty / Đơn vị
                    </span>
                    <input
                      type="text"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Công ty TNHH / Trường Đại học..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Quy mô người dùng
                    </span>
                    <select
                      value={teamSize}
                      onChange={(e) => setTeamSize(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="Cá nhân (1 người)">Cá nhân (1 người)</option>
                      <option value="2 - 10 người">Nhóm nhỏ (2 - 10 người)</option>
                      <option value="10 - 50 người">Doanh nghiệp SME (10 - 50 người)</option>
                      <option value="50 - 200 người">Doanh nghiệp vừa (50 - 200 người)</option>
                      <option value="Trên 200 người">Tập đoàn / Tổ chức (Trên 200 người)</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Gói phần mềm quan tâm
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {pricingPlans.map((p) => {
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
                          {p.name.split(' ')[0]} {p.id === 'pro' ? 'Pro' : p.id === 'student_free' ? '0đ' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nhu cầu cụ thể (tùy chọn)
                  </span>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ví dụ: Cần xuất hóa đơn VAT cho 25 tài khoản, tùy chỉnh bộ biểu mẫu hợp đồng nội bộ..."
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
                    <span>{submitting ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu báo giá & tư vấn'}</span>
                  </button>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Bảo mật thông tin liên hệ · Không gửi thư rác
                  </span>
                </div>
              </form>
            )}
          </div>

          {/* Interactive FAQ Accordion */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                Câu hỏi thường gặp
              </p>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Giải đáp nhanh trước khi triển khai.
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
                Muốn tự tay kiểm thử phần mềm ngay?
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Mở ngay trình soạn thảo Word, Excel Pro và PowerPoint cùng 80+ biểu mẫu có sẵn biểu đồ SVG.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onEnterWorkspace}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Vào không gian làm việc</span>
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
                ISO 27001 · NĐ 13/2023/NĐ-CP · NĐ 30/2020
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bộ công cụ văn phòng Word, Excel Pro, PowerPoint và tự động hóa dành cho người Việt.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <button
              type="button"
              onClick={handleCopySalesUrl}
              className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedShareLink ? 'Đã chép đường dẫn' : 'Chép link bán hàng'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Giao diện sáng' : 'Giao diện tối'}</span>
            </button>
            <button
              type="button"
              onClick={onEnterWorkspace}
              className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Mở ứng dụng</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
