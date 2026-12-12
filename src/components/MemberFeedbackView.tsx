import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Bell,
  BellOff,
  Bug,
  CheckCircle2,
  Lightbulb,
  Loader2,
  LogIn,
  MessageSquarePlus,
  RefreshCw,
  Rocket,
  Search,
  Send,
  Sparkles,
  ThumbsUp,
  TrendingUp,
} from 'lucide-react';
import type {
  AppLanguage,
  FeedbackCategory,
  FeedbackModuleArea,
  FeedbackPriority,
  FeedbackStatus,
  MemberFeedbackItem,
} from '../types';
import {
  loadMyFeedback,
  loadPublicFeedbackBoard,
  submitMemberFeedback,
  toggleFeedbackSubscribeUpdates,
  toggleFeedbackUpvote,
} from '../services/officeStore';

interface MemberFeedbackViewProps {
  user: User | null;
  lang: AppLanguage;
  onSignIn: () => void;
}

export const FEEDBACK_CATEGORIES: {
  id: FeedbackCategory;
  vi: string;
  en: string;
  descVi: string;
  descEn: string;
  icon: typeof Lightbulb;
  colorCls: string;
  defaultPublic: boolean;
}[] = [
  {
    id: 'feature_request',
    vi: 'Yêu cầu tính năng mới',
    en: 'Feature Request',
    descVi: 'Đề xuất công cụ, mẫu biểu hoặc tiện ích văn phòng mới',
    descEn: 'Propose new tools, templates, or workflow features',
    icon: Sparkles,
    colorCls: 'text-blue-600 dark:text-blue-400',
    defaultPublic: true,
  },
  {
    id: 'bug_report',
    vi: 'Báo cáo sự cố / Lỗi',
    en: 'Report Issue / Bug',
    descVi: 'Lỗi hiển thị, xuất tệp, công thức hoặc đồng bộ Cloud',
    descEn: 'UI glitches, export errors, formulas, or sync issues',
    icon: Bug,
    colorCls: 'text-red-600 dark:text-red-400',
    defaultPublic: false,
  },
  {
    id: 'upgrade_request',
    vi: 'Cần nâng cấp gói / Tài nguyên',
    en: 'Upgrade Request',
    descVi: 'Nâng cấp gói Pro, Doanh nghiệp, dung lượng hoặc hóa đơn VAT',
    descEn: 'Plan upgrade, extra seats, storage, or VAT invoice',
    icon: TrendingUp,
    colorCls: 'text-emerald-600 dark:text-emerald-400',
    defaultPublic: false,
  },
  {
    id: 'suggestion',
    vi: 'Ý kiến đóng góp cải thiện',
    en: 'Improvement Idea',
    descVi: 'Góp ý tối ưu tốc độ, giao diện và trải nghiệm soạn thảo',
    descEn: 'Suggestions to refine speed, layout, and usability',
    icon: Lightbulb,
    colorCls: 'text-amber-600 dark:text-amber-400',
    defaultPublic: true,
  },
  {
    id: 'other',
    vi: 'Nhận xét & Đề xuất khác',
    en: 'General & Other',
    descVi: 'Chia sẻ cảm nhận, hợp tác đối tác hoặc yêu cầu riêng',
    descEn: 'Experience feedback, partnerships, or other inquiries',
    icon: MessageSquarePlus,
    colorCls: 'text-slate-600 dark:text-slate-400',
    defaultPublic: false,
  },
];

export const FEEDBACK_MODULES: { id: FeedbackModuleArea; vi: string; en: string }[] = [
  { id: 'vinadoc', vi: 'VinaDoc (Soạn thảo Word NĐ 30)', en: 'VinaDoc (Word)' },
  { id: 'vinasheet', vi: 'VinaSheet (Bảng tính Excel Pro)', en: 'VinaSheet (Excel)' },
  { id: 'vinaslide', vi: 'VinaSlide (Thuyết trình 16:9)', en: 'VinaSlide (Slides)' },
  { id: 'utilities', vi: 'Kho Tiện ích Văn phòng & 0đ', en: 'Office Utilities Suite' },
  { id: 'account_billing', vi: 'Tài khoản, Gói cước & Voucher', en: 'Account, Billing & Vouchers' },
  { id: 'system', vi: 'Tổng thể hệ thống & Hiệu năng', en: 'Overall System & Speed' },
];

export const FEEDBACK_STATUS_META: Record<
  FeedbackStatus,
  { vi: string; en: string; textCls: string }
> = {
  new: { vi: 'Mới tiếp nhận', en: 'Received', textCls: 'text-blue-700 dark:text-blue-400' },
  reviewing: { vi: 'Đang xem xét', en: 'Under Review', textCls: 'text-amber-700 dark:text-amber-400' },
  planned: { vi: 'Đã đưa vào lộ trình', en: 'Planned', textCls: 'text-indigo-700 dark:text-indigo-400' },
  in_progress: { vi: 'Đang phát triển', en: 'In Progress', textCls: 'text-violet-700 dark:text-violet-400' },
  shipped: { vi: 'Đã cải thiện & ra mắt', en: 'Shipped', textCls: 'text-emerald-700 dark:text-emerald-400' },
  closed: { vi: 'Đã đóng', en: 'Closed', textCls: 'text-slate-500 dark:text-slate-400' },
};

export const FEEDBACK_PRIORITY_META: Record<
  FeedbackPriority,
  { vi: string; en: string; textCls: string }
> = {
  low: { vi: 'Thấp', en: 'Low', textCls: 'text-slate-500 dark:text-slate-400' },
  normal: { vi: 'Bình thường', en: 'Normal', textCls: 'text-slate-700 dark:text-slate-300' },
  high: { vi: 'Ưu tiên cao', en: 'High', textCls: 'text-amber-700 dark:text-amber-400' },
  critical: { vi: 'Khẩn cấp', en: 'Critical', textCls: 'text-red-600 dark:text-red-400' },
};

export const MemberFeedbackView: React.FC<MemberFeedbackViewProps> = ({
  user,
  lang,
  onSignIn,
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<'submit' | 'mine' | 'roadmap'>('submit');
  const [loading, setLoading] = useState(true);
  const [myItems, setMyItems] = useState<MemberFeedbackItem[]>([]);
  const [publicItems, setPublicItems] = useState<MemberFeedbackItem[]>([]);
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Form state
  const [category, setCategory] = useState<FeedbackCategory>('feature_request');
  const [moduleArea, setModuleArea] = useState<FeedbackModuleArea>('vinadoc');
  const [priority, setPriority] = useState<FeedbackPriority>('normal');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [envNote, setEnvNote] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [subscribeUpdates, setSubscribeUpdates] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters for Roadmap
  const [roadmapSearch, setRoadmapSearch] = useState('');
  const [roadmapCategory, setRoadmapCategory] = useState<'all' | FeedbackCategory>('all');
  const [roadmapStatus, setRoadmapStatus] = useState<'all' | FeedbackStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3800);
  };

  const refreshData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [pubList, mineList] = await Promise.all([
        loadPublicFeedbackBoard().catch(() => [] as MemberFeedbackItem[]),
        user ? loadMyFeedback(user).catch(() => [] as MemberFeedbackItem[]) : Promise.resolve([]),
      ]);
      setPublicItems(pubList);
      setMyItems(mineList);
    } catch {
      setErrorMsg(
        isVi
          ? 'Không thể tải danh sách góp ý. Vui lòng thử làm mới.'
          : 'Unable to load feedback items.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshData();
  }, [user?.uid]);

  const handleSelectCategory = (catId: FeedbackCategory) => {
    setCategory(catId);
    const meta = FEEDBACK_CATEGORIES.find((c) => c.id === catId);
    if (meta) setIsPublic(meta.defaultPublic);
    if (catId === 'bug_report') setPriority('high');
    else if (catId === 'upgrade_request') setModuleArea('account_billing');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (title.trim().length < 3 || description.trim().length < 5) {
      setErrorMsg(
        isVi
          ? 'Vui lòng nhập tiêu đề tối thiểu 3 ký tự và mô tả chi tiết tối thiểu 5 ký tự.'
          : 'Please enter a title (min 3 chars) and detailed description (min 5 chars).'
      );
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const created = await submitMemberFeedback(user, {
        category,
        moduleArea,
        priority,
        title: title.trim(),
        description: description.trim(),
        envNote: envNote.trim(),
        isPublic,
        subscribeUpdates,
      });
      setMyItems((prev) => [created, ...prev]);
      if (created.isPublic) {
        setPublicItems((prev) => [created, ...prev]);
      }
      setTitle('');
      setDescription('');
      setEnvNote('');
      showToast(
        isVi
          ? subscribeUpdates
            ? 'Đã gửi góp ý thành công! Bạn sẽ nhận được phản hồi và thông tin cải thiện phần mềm tại mục "Góp ý của tôi".'
            : 'Đã gửi góp ý thành công tới đội ngũ phát triển VinaOffice AI!'
          : 'Feedback submitted! Track replies and release updates in My Submissions.'
      );
      setActiveTab('mine');
    } catch {
      setErrorMsg(
        isVi
          ? 'Gửi góp ý chưa thành công. Vui lòng kiểm tra kết nối mạng hoặc đăng nhập lại.'
          : 'Failed to submit feedback. Please check connection or sign in again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvote = async (item: MemberFeedbackItem) => {
    if (!user) {
      onSignIn();
      return;
    }
    if (item.status === 'closed') return;
    setBusyId(item.id);
    try {
      const res = await toggleFeedbackUpvote(user, item);
      setPublicItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, upvotes: res.upvotes, upvoterUids: res.upvoterUids } : x))
      );
      setMyItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, upvotes: res.upvotes, upvoterUids: res.upvoterUids } : x))
      );
    } catch {
      showToast(isVi ? 'Không thể cập nhật bình chọn lúc này.' : 'Could not update vote.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleNotify = async (item: MemberFeedbackItem) => {
    if (!user || item.status === 'closed') return;
    const nextVal = !item.subscribeUpdates;
    setBusyId(item.id);
    try {
      await toggleFeedbackSubscribeUpdates(item.id, nextVal);
      setMyItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, subscribeUpdates: nextVal } : x))
      );
      showToast(
        nextVal
          ? isVi
            ? 'Đã bật nhận thông tin cải thiện phần mềm cho đề xuất này.'
            : 'Improvement notifications enabled.'
          : isVi
          ? 'Đã tắt nhận thông báo cập nhật cho đề xuất này.'
          : 'Notifications paused.'
      );
    } catch {
      showToast(isVi ? 'Không thể cập nhật tùy chọn thông báo.' : 'Failed to update preference.');
    } finally {
      setBusyId(null);
    }
  };

  const stats = useMemo(() => {
    const repliedCount = myItems.filter((i) => i.adminReply.trim().length > 0).length;
    const inRoadmapCount = publicItems.filter(
      (i) => i.status === 'planned' || i.status === 'in_progress'
    ).length;
    const shippedCount = publicItems.filter((i) => i.status === 'shipped').length;
    return {
      mineTotal: myItems.length,
      repliedCount,
      inRoadmapCount,
      shippedCount,
    };
  }, [myItems, publicItems]);

  const filteredRoadmap = useMemo(() => {
    return publicItems.filter((item) => {
      if (roadmapCategory !== 'all' && item.category !== roadmapCategory) return false;
      if (roadmapStatus !== 'all' && item.status !== roadmapStatus) return false;
      if (roadmapSearch.trim()) {
        const q = roadmapSearch.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [publicItems, roadmapCategory, roadmapStatus, roadmapSearch]);

  const getCategoryLabel = (cat: FeedbackCategory) => {
    const found = FEEDBACK_CATEGORIES.find((c) => c.id === cat);
    return found ? (isVi ? found.vi : found.en) : cat;
  };

  const getModuleLabel = (mod: FeedbackModuleArea) => {
    const found = FEEDBACK_MODULES.find((m) => m.id === mod);
    return found ? (isVi ? found.vi : found.en) : mod;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            {isVi ? 'Cổng Góp ý & Cải thiện Phần mềm' : 'Member Feedback & Product Roadmap'}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
            {isVi ? 'Góp ý, Báo sự cố, Yêu cầu Nâng cấp & Lộ trình' : 'Feedback, Issues, Upgrades & Updates'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            {isVi
              ? 'Gửi yêu cầu tính năng, báo cáo lỗi, đề xuất nâng cấp gói hoặc đóng góp cải thiện. Bật theo dõi để nhận phản hồi trực tiếp từ Admin và thông tin bản cập nhật mới.'
              : 'Submit feature ideas, issue reports, upgrade requests, and opt in to follow official product improvement updates.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isVi ? 'Làm mới' : 'Refresh'}</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isVi ? 'Góp ý đã gửi của bạn' : 'Your Submissions'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {stats.mineTotal}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isVi ? 'Đã có phản hồi Admin' : 'Admin Replied'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-1">
            {stats.repliedCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isVi ? 'Đang lên lộ trình / Làm' : 'Planned / In Progress'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
            {stats.inRoadmapCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isVi ? 'Cải thiện đã ra mắt' : 'Improvements Shipped'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.shippedCount}
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {toast && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          {
            id: 'submit' as const,
            icon: Send,
            label: isVi ? 'Gửi góp ý / Yêu cầu mới' : 'Submit Feedback',
          },
          {
            id: 'mine' as const,
            icon: Bell,
            label: `${isVi ? 'Góp ý của tôi & Phản hồi' : 'My Feedback & Replies'} (${myItems.length})`,
          },
          {
            id: 'roadmap' as const,
            icon: Rocket,
            label: `${isVi ? 'Bảng Đề xuất & Lộ trình Cải thiện' : 'Public Improvement Board'} (${publicItems.length})`,
          },
        ].map((tItem) => {
          const active = activeTab === tItem.id;
          return (
            <button
              key={tItem.id}
              type="button"
              onClick={() => setActiveTab(tItem.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <tItem.icon className="w-3.5 h-3.5" />
              <span>{tItem.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SUBMIT FEEDBACK FORM */}
      {activeTab === 'submit' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            {!user ? (
              <div className="py-10 text-center space-y-4">
                <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                  <MessageSquarePlus className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {isVi
                      ? 'Đăng nhập thành viên để gửi góp ý & nhận phản hồi cải thiện'
                      : 'Sign in to submit feedback and track replies'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    {isVi
                      ? 'Đăng nhập bằng Google giúp Admin CMS ghi nhận đúng tài khoản của bạn, phản hồi tiến độ xử lý sự cố và gửi thông báo khi tính năng bạn yêu cầu ra mắt.'
                      : 'Sign in with Google so our team can respond to your requests and notify you when improvements ship.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{isVi ? 'Đăng nhập Google ngay' : 'Sign in with Google'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('roadmap')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Xem Lộ trình Cải thiện' : 'View Public Roadmap'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Step 1: Category Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isVi ? '1. Chọn loại góp ý / yêu cầu' : '1. Feedback Category'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {FEEDBACK_CATEGORIES.map((cat) => {
                      const active = category === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleSelectCategory(cat.id)}
                          className={`p-3 rounded-xl border text-left transition-colors ${
                            active
                              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <cat.icon className={`w-4 h-4 shrink-0 ${cat.colorCls}`} />
                            <span className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                              {isVi ? cat.vi : cat.en}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                            {isVi ? cat.descVi : cat.descEn}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Module & Urgency */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {isVi ? '2. Phân hệ / Tiện ích liên quan' : '2. Related Module'}
                    </label>
                    <select
                      value={moduleArea}
                      onChange={(e) => setModuleArea(e.target.value as FeedbackModuleArea)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      {FEEDBACK_MODULES.map((m) => (
                        <option key={m.id} value={m.id}>
                          {isVi ? m.vi : m.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {isVi ? '3. Mức độ ưu tiên / ảnh hưởng' : '3. Priority / Impact'}
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as FeedbackPriority)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="low">{isVi ? 'Thấp — Cải thiện thêm khi thuận tiện' : 'Low'}</option>
                      <option value="normal">{isVi ? 'Bình thường — Mong muốn sớm cập nhật' : 'Normal'}</option>
                      <option value="high">{isVi ? 'Ưu tiên cao — Ảnh hưởng trực tiếp công việc' : 'High'}</option>
                      <option value="critical">{isVi ? 'Khẩn cấp — Sự cố nghiêm trọng / Cần nâng cấp ngay' : 'Critical'}</option>
                    </select>
                  </div>
                </div>

                {/* Step 3: Title & Details */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {isVi ? '4. Tiêu đề ngắn gọn' : '4. Summary Title'} *
                  </label>
                  <input
                    required
                    minLength={3}
                    maxLength={180}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      category === 'bug_report'
                        ? isVi
                          ? 'Vd: Khi xuất PDF bảng tính nhiều cột bị tràn trang...'
                          : 'e.g., PDF export clips wide spreadsheet columns...'
                        : category === 'upgrade_request'
                        ? isVi
                          ? 'Vd: Cần nâng cấp 20 tài khoản Gói Doanh nghiệp xuất hóa đơn VAT...'
                          : 'e.g., Need 20 Enterprise seats with VAT invoice...'
                        : isVi
                        ? 'Vd: Thêm mẫu biên bản nghiệm thu công trình xây dựng chuẩn mới...'
                        : 'e.g., Add keyboard shortcut for quick table styling...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {isVi ? '5. Mô tả chi tiết yêu cầu / sự cố / ý kiến đóng góp' : '5. Detailed Description'} *
                  </label>
                  <textarea
                    required
                    minLength={5}
                    maxLength={4000}
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      isVi
                        ? 'Mô tả rõ bối cảnh sử dụng, các bước gặp lỗi (nếu là sự cố) hoặc lợi ích mong muốn sau khi phần mềm cải thiện...'
                        : 'Describe your workflow, steps to reproduce (if a bug), or expected improvement...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {isVi ? 'Ghi chú thiết bị / Link ảnh minh họa (Không bắt buộc)' : 'Device / Screenshot Link (Optional)'}
                  </label>
                  <input
                    maxLength={200}
                    value={envNote}
                    onChange={(e) => setEnvNote(e.target.value)}
                    placeholder={isVi ? 'Vd: Chrome trên Windows 11, hoặc link ảnh chụp màn hình...' : 'e.g., Chrome on macOS, or screenshot URL...'}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                {/* Opt-in Checkboxes */}
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={subscribeUpdates}
                      onChange={(e) => setSubscribeUpdates(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-slate-700 dark:text-slate-300">
                      <strong className="font-semibold text-slate-900 dark:text-white">
                        {isVi
                          ? 'Nhận thông tin cải thiện & cập nhật phần mềm'
                          : 'Receive product improvement & release updates'}
                      </strong>{' '}
                      —{' '}
                      {isVi
                        ? 'Thông báo tiến độ xử lý, phản hồi chính thức từ Admin và tin ra mắt tính năng mới.'
                        : 'Get notified when Admin replies or ships this improvement.'}
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-slate-700 dark:text-slate-300">
                      <strong className="font-semibold text-slate-900 dark:text-white">
                        {isVi
                          ? 'Hiển thị trên Bảng Đề xuất Cải thiện chung'
                          : 'Show on Public Improvement Board'}
                      </strong>{' '}
                      —{' '}
                      {isVi
                        ? 'Chỉ hiện tên hiển thị (ẩn hoàn toàn email) để cộng đồng thành viên bình chọn +1 ưu tiên phát triển.'
                        : 'Email stays private; lets other members upvote your idea.'}
                    </span>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 transition-colors"
                  >
                    {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>{isVi ? 'Gửi góp ý tới đội ngũ VinaOffice' : 'Submit Feedback'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Right Column: Commitment & Recent Shipped Updates */}
          <div className="space-y-4">
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Quy trình tiếp nhận & cải thiện' : 'How We Process Feedback'}
              </h2>
              <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0">01</span>
                  <span>
                    <strong className="text-slate-900 dark:text-white">
                      {isVi ? 'Tiếp nhận tức thì:' : 'Instant Triage:'}
                    </strong>{' '}
                    {isVi
                      ? 'Mọi góp ý và báo lỗi đồng bộ trực tiếp về bảng quản trị Admin CMS.'
                      : 'Every submission syncs directly to the Admin CMS triage queue.'}
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400 shrink-0">02</span>
                  <span>
                    <strong className="text-slate-900 dark:text-white">
                      {isVi ? 'Ưu tiên theo cộng đồng:' : 'Community Priority:'}
                    </strong>{' '}
                    {isVi
                      ? 'Các đề xuất nhiều lượt bình chọn (+1) được đưa thẳng vào đợt cập nhật gần nhất.'
                      : 'Top-upvoted ideas are prioritized in our next release sprint.'}
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">03</span>
                  <span>
                    <strong className="text-slate-900 dark:text-white">
                      {isVi ? 'Phản hồi minh bạch:' : 'Transparent Updates:'}
                    </strong>{' '}
                    {isVi
                      ? 'Admin trả lời trực tiếp trên từng phiếu và cập nhật trạng thái tới khi hoàn thành.'
                      : 'Receive direct official replies and release notices on every item.'}
                  </span>
                </li>
              </ol>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Cải thiện nổi bật gần đây' : 'Recent Product Updates'}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('roadmap')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {isVi ? 'Xem tất cả' : 'View all'}
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {publicItems.filter((i) => i.status === 'shipped').slice(0, 3).length > 0 ? (
                  publicItems
                    .filter((i) => i.status === 'shipped')
                    .slice(0, 3)
                    .map((shipped) => (
                      <div key={shipped.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                          {shipped.title}
                        </div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                          {isVi ? 'Đã phát hành' : 'Shipped'} · {getModuleLabel(shipped.moduleArea)}
                        </div>
                      </div>
                    ))
                ) : (
                  <div className="space-y-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <div>· {isVi ? 'Nâng cấp VinaOffice Pro (VinaDoc, VinaSheet, VinaSlide) & 5 tiện ích 0đ mới' : 'VinaOffice Pro upgrades & 5 new 0đ utilities'}</div>
                    <div>· {isVi ? 'Cổng Quản trị Tài khoản, Hoa hồng Giới thiệu & Đổi Voucher đối tác' : 'Member Account, Affiliate & Partner Vouchers'}</div>
                    <div>· {isVi ? 'Phân quyền Admin CMS chi tiết & bật/tắt tính năng trực tiếp' : 'Granular Admin CMS RBAC & Feature Switchboard'}</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MY SUBMISSIONS & ADMIN REPLIES */}
      {activeTab === 'mine' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {!user ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Đăng nhập bằng Google để xem lịch sử góp ý và phản hồi chính thức từ Admin.'
                  : 'Sign in to view your submitted feedback and Admin replies.'}
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isVi ? 'Đăng nhập Google' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : loading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{isVi ? 'Đang tải danh sách góp ý của bạn...' : 'Loading your feedback...'}</span>
            </div>
          ) : myItems.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Bạn chưa gửi góp ý hoặc yêu cầu cải thiện nào.'
                  : 'You have not submitted any feedback yet.'}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('submit')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isVi ? 'Gửi góp ý đầu tiên' : 'Submit First Feedback'}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {myItems.map((item) => {
                const stMeta = FEEDBACK_STATUS_META[item.status];
                const prMeta = FEEDBACK_PRIORITY_META[item.priority];
                return (
                  <div key={item.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          <span className={`font-semibold ${stMeta.textCls}`}>
                            {isVi ? stMeta.vi : stMeta.en}
                          </span>
                          <span>·</span>
                          <span>{getCategoryLabel(item.category)}</span>
                          <span>·</span>
                          <span>{getModuleLabel(item.moduleArea)}</span>
                          <span>·</span>
                          <span className={prMeta.textCls}>{isVi ? prMeta.vi : prMeta.en}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            {new Date(item.createdAt).toLocaleString(isVi ? 'vi-VN' : 'en-US')}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                          {item.description}
                        </p>
                        {item.envNote && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {isVi ? 'Ghi chú thiết bị / Tham chiếu:' : 'Reference:'} {item.envNote}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.status !== 'closed' && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleToggleNotify(item)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              item.subscribeUpdates
                                ? 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {item.subscribeUpdates ? (
                              <Bell className="w-3.5 h-3.5" />
                            ) : (
                              <BellOff className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {item.subscribeUpdates
                                ? isVi
                                  ? 'Đang nhận tin cải thiện'
                                  : 'Subscribed'
                                : isVi
                                ? 'Bật nhận tin'
                                : 'Notify me'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Official Admin Reply Box */}
                    {item.adminReply.trim() ? (
                      <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-blue-700 dark:text-blue-400">
                            {isVi ? 'Phản hồi chính thức từ Ban Quản trị VinaOffice AI' : 'Official Admin Response'}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            {item.adminRepliedBy}
                            {item.adminRepliedAt > 0
                              ? ` · ${new Date(item.adminRepliedAt).toLocaleString(isVi ? 'vi-VN' : 'en-US')}`
                              : ''}
                          </span>
                        </div>
                        <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                          {item.adminReply}
                        </p>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">
                        {isVi
                          ? 'Đang chờ đội ngũ sản phẩm phản hồi. Trạng thái và thông tin cải thiện sẽ hiển thị ngay tại đây.'
                          : 'Awaiting product team reply. Status and updates will appear here.'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PUBLIC IMPROVEMENT BOARD & ROADMAP */}
      {activeTab === 'roadmap' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={roadmapSearch}
                onChange={(e) => setRoadmapSearch(e.target.value)}
                placeholder={isVi ? 'Tìm đề xuất tính năng hoặc bản cải thiện...' : 'Search improvement ideas...'}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <select
              value={roadmapCategory}
              onChange={(e) => setRoadmapCategory(e.target.value as 'all' | FeedbackCategory)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="all">{isVi ? 'Tất cả phân loại' : 'All Categories'}</option>
              {FEEDBACK_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {isVi ? c.vi : c.en}
                </option>
              ))}
            </select>
            <select
              value={roadmapStatus}
              onChange={(e) => setRoadmapStatus(e.target.value as 'all' | FeedbackStatus)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="all">{isVi ? 'Tất cả trạng thái' : 'All Statuses'}</option>
              {(Object.keys(FEEDBACK_STATUS_META) as FeedbackStatus[]).map((st) => (
                <option key={st} value={st}>
                  {isVi ? FEEDBACK_STATUS_META[st].vi : FEEDBACK_STATUS_META[st].en}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{isVi ? 'Đang tải Bảng Đề xuất Cộng đồng...' : 'Loading public board...'}</span>
            </div>
          ) : filteredRoadmap.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Chưa có đề xuất công khai nào khớp bộ lọc. Hãy là người đầu tiên đề xuất cải thiện cho VinaOffice AI!'
                  : 'No public improvement proposals match this filter yet.'}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('submit')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isVi ? 'Gửi đề xuất mới' : 'Propose an Idea'}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredRoadmap.map((item) => {
                const stMeta = FEEDBACK_STATUS_META[item.status];
                const voted = Boolean(user && item.upvoterUids.includes(user.uid));
                return (
                  <div key={item.id} className="p-4 sm:p-5 flex items-start gap-4">
                    <button
                      type="button"
                      disabled={busyId === item.id || item.status === 'closed'}
                      onClick={() => void handleUpvote(item)}
                      className={`w-14 shrink-0 py-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                        voted
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:border-blue-400'
                      } disabled:opacity-50`}
                      title={isVi ? 'Bình chọn ưu tiên phát triển (+1)' : 'Upvote this idea'}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span className="text-xs font-bold font-mono tabular-nums">{item.upvotes}</span>
                    </button>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className={`font-semibold ${stMeta.textCls}`}>
                          {isVi ? stMeta.vi : stMeta.en}
                        </span>
                        <span>·</span>
                        <span>{getCategoryLabel(item.category)}</span>
                        <span>·</span>
                        <span>{getModuleLabel(item.moduleArea)}</span>
                        <span>·</span>
                        <span>{item.authorName}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                        {item.description}
                      </p>
                      {item.adminReply.trim() && (
                        <div className="mt-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                          <span className="font-semibold text-blue-700 dark:text-blue-400">
                            {isVi ? 'Phản hồi đội ngũ phát triển: ' : 'Team Update: '}
                          </span>
                          <span className="text-slate-700 dark:text-slate-200">{item.adminReply}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
