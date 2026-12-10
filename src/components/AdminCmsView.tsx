import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Crown,
  FileStack,
  Loader2,
  Megaphone,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  UserCheck,
  UserCog,
  Users,
  UserX,
} from 'lucide-react';
import type {
  AdminMemberRecord,
  AppLanguage,
  CmsConfigData,
  SubscriptionPlanId,
  SupportTicketItem,
  UserAccountProfile,
  UserRole,
} from '../types';
import {
  adminCountCloudDocuments,
  adminLoadAdminMembers,
  adminLoadAllTickets,
  adminLoadAllUsers,
  adminUpdateTicketStatus,
  adminUpdateUserAccount,
  getPlanDisplayLabel,
  normalizePlanId,
  saveCmsConfig,
  SUPER_ADMIN_EMAIL,
} from '../services/officeStore';

interface AdminCmsViewProps {
  user: User;
  lang: AppLanguage;
  cmsConfig: CmsConfigData;
  onCmsConfigSaved: (next: CmsConfigData) => void;
}

type AdminTab = 'overview' | 'users' | 'pricing_cms' | 'tickets';

const PLAN_OPTIONS: { id: 'student_free' | 'basic' | 'pro' | 'enterprise'; vi: string; en: string }[] = [
  { id: 'student_free', vi: 'Miễn phí Sinh viên (0đ)', en: 'Student Free (0đ)' },
  { id: 'basic', vi: 'Cơ bản (19k/tháng)', en: 'Basic (19k/mo)' },
  { id: 'pro', vi: 'Chuyên nghiệp Pro (49k)', en: 'Pro (49k/mo)' },
  { id: 'enterprise', vi: 'Doanh nghiệp (129k)', en: 'Enterprise (129k/mo)' },
];

export const AdminCmsView: React.FC<AdminCmsViewProps> = ({
  user,
  lang,
  cmsConfig,
  onCmsConfigSaved,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserAccountProfile[]>([]);
  const [admins, setAdmins] = useState<AdminMemberRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [cloudDocsCount, setCloudDocsCount] = useState(0);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'member'>('all');
  const [planFilter, setPlanFilter] = useState<'all' | 'student_free' | 'basic' | 'pro' | 'enterprise'>('all');
  const [ticketFilter, setTicketFilter] = useState<'all' | 'open' | 'resolved'>('all');

  // CMS Config Draft
  const [draftConfig, setDraftConfig] = useState<CmsConfigData>(cmsConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  useEffect(() => {
    setDraftConfig(cmsConfig);
  }, [cmsConfig]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 3200);
  };

  const refreshAll = async () => {
    setLoading(true);
    try {
      const [uList, aList, tList, docCount] = await Promise.all([
        adminLoadAllUsers(),
        adminLoadAdminMembers(),
        adminLoadAllTickets(),
        adminCountCloudDocuments(),
      ]);
      const adminUidSet = new Set(aList.map((a) => a.uid));
      const mergedUsers = uList.map((u) => ({
        ...u,
        role: (u.email.toLowerCase() === SUPER_ADMIN_EMAIL || adminUidSet.has(u.uid) || u.role === 'admin'
          ? 'admin'
          : 'member') as UserRole,
      }));
      setUsers(mergedUsers);
      setAdmins(aList);
      setTickets(tList);
      setCloudDocsCount(docCount);
    } catch (err) {
      console.error(err);
      showToast(lang === 'vi' ? 'Không thể tải dữ liệu quản trị từ Firestore.' : 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, [user.uid]);

  const metrics = useMemo(() => {
    const planCounts = { student_free: 0, basic: 0, pro: 0, enterprise: 0 };
    let adminCount = 0;
    let suspendedCount = 0;
    users.forEach((u) => {
      const p = normalizePlanId(u.plan);
      planCounts[p] += 1;
      if (u.role === 'admin') adminCount += 1;
      if (u.accountStatus === 'suspended') suspendedCount += 1;
    });
    const mrr =
      planCounts.basic * cmsConfig.basicPriceMonthly +
      planCounts.pro * cmsConfig.proPriceMonthly +
      planCounts.enterprise * cmsConfig.enterprisePriceMonthly;
    const paidUsers = planCounts.basic + planCounts.pro + planCounts.enterprise;
    const openTickets = tickets.filter((t) => t.status === 'open').length;
    return { planCounts, adminCount, suspendedCount, mrr, paidUsers, openTickets };
  }, [users, tickets, cmsConfig]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (planFilter !== 'all' && normalizePlanId(u.plan) !== planFilter) return false;
      if (userSearch.trim()) {
        const q = userSearch.toLowerCase();
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.orgName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, roleFilter, planFilter, userSearch]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((tk) => (ticketFilter === 'all' ? true : tk.status === ticketFilter));
  }, [tickets, ticketFilter]);

  const handleUpdateUser = async (
    target: UserAccountProfile,
    patch: { plan?: SubscriptionPlanId; role?: UserRole; accountStatus?: 'active' | 'suspended' }
  ) => {
    if (patch.role === 'member' && target.email.toLowerCase() === SUPER_ADMIN_EMAIL) {
      showToast(lang === 'vi' ? 'Không thể hạ quyền Super Admin hệ thống.' : 'Cannot demote system Super Admin.');
      return;
    }
    setBusyUid(target.uid);
    try {
      await adminUpdateUserAccount(user, target, patch);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid
            ? {
                ...u,
                ...(patch.plan !== undefined ? { plan: patch.plan } : {}),
                ...(patch.role !== undefined ? { role: patch.role } : {}),
                ...(patch.accountStatus !== undefined ? { accountStatus: patch.accountStatus } : {}),
                updatedAt: Date.now(),
              }
            : u
        )
      );
      showToast(
        lang === 'vi'
          ? `Đã cập nhật tài khoản ${target.displayName}`
          : `Updated account ${target.displayName}`
      );
    } catch (err) {
      console.error(err);
      showToast(lang === 'vi' ? 'Lỗi phân quyền khi lưu thay đổi.' : 'Permission error updating user.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await saveCmsConfig(user, draftConfig);
      const saved: CmsConfigData = {
        ...draftConfig,
        updatedBy: user.displayName || user.email || 'Admin',
        updatedAt: Date.now(),
      };
      onCmsConfigSaved(saved);
      showToast(
        lang === 'vi'
          ? 'Đã xuất bản cấu hình bảng giá & thông báo CMS lên toàn hệ thống!'
          : 'Published CMS pricing & announcement live!'
      );
    } catch (err) {
      console.error(err);
      showToast(lang === 'vi' ? 'Không thể lưu cấu hình CMS.' : 'Failed to save CMS config.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleTicket = async (tk: SupportTicketItem) => {
    const nextStatus = tk.status === 'open' ? 'resolved' : 'open';
    setBusyTicketId(tk.id);
    try {
      await adminUpdateTicketStatus(tk.id, nextStatus);
      setTickets((prev) => prev.map((item) => (item.id === tk.id ? { ...item, status: nextStatus } : item)));
      showToast(
        nextStatus === 'resolved'
          ? lang === 'vi'
            ? 'Đã đánh dấu phiếu hỗ trợ hoàn tất.'
            : 'Marked ticket resolved.'
          : lang === 'vi'
          ? 'Đã mở lại phiếu hỗ trợ.'
          : 'Reopened support ticket.'
      );
    } catch (err) {
      console.error(err);
      showToast(lang === 'vi' ? 'Không thể cập nhật phiếu hỗ trợ.' : 'Failed to update ticket.');
    } finally {
      setBusyTicketId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
            <Crown className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'QUẢN TRỊ HỆ THỐNG · ADMIN CMS' : 'SYSTEM GOVERNANCE · ADMIN CMS'}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'vi' ? 'Trung tâm Quản trị & Phân quyền Thành viên' : 'Admin CMS & Member RBAC Console'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {lang === 'vi'
              ? 'Quản lý tài khoản thành viên, phân quyền Admin CMS, cấu hình gói cước (Sinh viên 0đ · Cơ bản 19k · Pro · Enterprise) và phiếu hỗ trợ.'
              : 'Manage member roles, subscription tiers, live pricing/announcement CMS, and support tickets.'}
          </p>
        </div>

        <button
          type="button"
          onClick={refreshAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{lang === 'vi' ? 'Làm mới dữ liệu' : 'Refresh Data'}</span>
        </button>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Admin CMS Tab Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
        {(
          [
            { id: 'overview', icon: ShieldCheck, label: lang === 'vi' ? 'Tổng quan' : 'Overview' },
            {
              id: 'users',
              icon: Users,
              label: `${lang === 'vi' ? 'Thành viên & Phân quyền' : 'Members & RBAC'} (${users.length})`,
            },
            { id: 'pricing_cms', icon: Settings2, label: lang === 'vi' ? 'Cấu hình Gói & Banner CMS' : 'Pricing & CMS' },
            {
              id: 'tickets',
              icon: Ticket,
              label: `${lang === 'vi' ? 'Phiếu hỗ trợ' : 'Tickets'} (${metrics.openTickets})`,
            },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                active
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{lang === 'vi' ? 'Đang đồng bộ dữ liệu Firestore CMS...' : 'Loading Firestore CMS data...'}</span>
        </div>
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{lang === 'vi' ? 'Tổng thành viên' : 'Total Members'}</span>
                    <Users className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
                    {users.length}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {metrics.adminCount} Admin CMS · {users.length - metrics.adminCount}{' '}
                    {lang === 'vi' ? 'Thành viên' : 'Members'}
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{lang === 'vi' ? 'Doanh thu ước tính / tháng' : 'Est. Monthly MRR'}</span>
                    <BadgeCheck className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-2 tabular-nums">
                    {metrics.mrr.toLocaleString('vi-VN')} ₫
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {metrics.paidUsers} {lang === 'vi' ? 'tài khoản gói trả phí' : 'paid accounts'}
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{lang === 'vi' ? 'Tài liệu Cloud' : 'Cloud Documents'}</span>
                    <FileStack className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
                    {cloudDocsCount}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {lang === 'vi' ? 'Word · Excel · PowerPoint' : 'Word · Excel · Slides'}
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{lang === 'vi' ? 'Phiếu hỗ trợ đang mở' : 'Open Support Tickets'}</span>
                    <Ticket className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
                    {metrics.openTickets}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {tickets.length} {lang === 'vi' ? 'tổng phiếu trong hệ thống' : 'total tickets'}
                  </div>
                </div>
              </div>

              {/* Subscription Distribution + RBAC Matrix */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lang === 'vi' ? 'Phân bổ thành viên theo 4 gói cước' : 'Member Distribution by Plan'}
                  </h2>
                  <div className="space-y-3 text-xs">
                    {[
                      {
                        label: lang === 'vi' ? 'Miễn phí Sinh viên (0đ)' : 'Student Free',
                        count: metrics.planCounts.student_free,
                        bar: 'bg-slate-500',
                      },
                      {
                        label: lang === 'vi' ? `Gói Cơ bản (${cmsConfig.basicPriceMonthly.toLocaleString('vi-VN')}đ)` : 'Basic',
                        count: metrics.planCounts.basic,
                        bar: 'bg-blue-600',
                      },
                      {
                        label: lang === 'vi' ? `Gói Pro (${cmsConfig.proPriceMonthly.toLocaleString('vi-VN')}đ)` : 'Pro',
                        count: metrics.planCounts.pro,
                        bar: 'bg-emerald-600',
                      },
                      {
                        label:
                          lang === 'vi'
                            ? `Gói Doanh nghiệp (${cmsConfig.enterprisePriceMonthly.toLocaleString('vi-VN')}đ)`
                            : 'Enterprise',
                        count: metrics.planCounts.enterprise,
                        bar: 'bg-amber-600',
                      },
                    ].map((row) => {
                      const pct = users.length > 0 ? Math.round((row.count / users.length) * 100) : 0;
                      return (
                        <div key={row.label} className="space-y-1">
                          <div className="flex justify-between font-medium text-slate-700 dark:text-slate-300">
                            <span>{row.label}</span>
                            <span className="tabular-nums">
                              {row.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <UserCog className="w-4 h-4 text-blue-600" />
                    <span>{lang === 'vi' ? 'Ma trận phân quyền RBAC (Firestore Enforced)' : 'RBAC Permission Matrix'}</span>
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2 pr-3 font-medium">{lang === 'vi' ? 'Quyền hạn' : 'Capability'}</th>
                          <th className="py-2 px-2 font-medium text-center">Admin CMS</th>
                          <th className="py-2 pl-2 font-medium text-center">{lang === 'vi' ? 'Thành viên' : 'Member'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                        {[
                          [lang === 'vi' ? 'Soạn Word / Excel Pro / Slides' : 'Word / Excel Pro / Slides', true, true],
                          [lang === 'vi' ? 'Chia sẻ & cộng tác tài liệu của mình' : 'Share own documents', true, true],
                          [lang === 'vi' ? 'Gửi & theo dõi phiếu hỗ trợ cá nhân' : 'Submit own support tickets', true, true],
                          [lang === 'vi' ? 'Xem danh sách & nâng gói thành viên' : 'Manage users & plans', true, false],
                          [lang === 'vi' ? 'Cấp / thu hồi quyền Admin CMS' : 'Grant / revoke Admin role', true, false],
                          [lang === 'vi' ? 'Chỉnh bảng giá & Banner thông báo CMS' : 'Edit CMS pricing & banner', true, false],
                          [lang === 'vi' ? 'Xử lý tất cả phiếu hỗ trợ khách hàng' : 'Resolve all tickets', true, false],
                        ].map(([cap, adm, mem]) => (
                          <tr key={String(cap)}>
                            <td className="py-2 pr-3">{cap}</td>
                            <td className="py-2 px-2 text-center font-semibold text-emerald-600">
                              {adm ? '✓' : '—'}
                            </td>
                            <td className="py-2 pl-2 text-center font-semibold text-slate-500">
                              {mem ? '✓' : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="text-[11px] text-slate-500 pt-1">
                    {lang === 'vi'
                      ? `Admin được xác thực trực tiếp qua Firestore Security Rules (${admins.length + 1} tài khoản có quyền).`
                      : `Roles are strictly enforced at the Firestore Security Rules layer.`}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USERS & RBAC */}
          {tab === 'users' && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder={lang === 'vi' ? 'Tìm tên hoặc email thành viên...' : 'Search name or email...'}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="all">{lang === 'vi' ? 'Tất cả vai trò' : 'All Roles'}</option>
                  <option value="admin">Admin CMS</option>
                  <option value="member">{lang === 'vi' ? 'Thành viên' : 'Member'}</option>
                </select>
                <select
                  value={planFilter}
                  onChange={(e) => setPlanFilter(e.target.value as typeof planFilter)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="all">{lang === 'vi' ? 'Tất cả gói' : 'All Plans'}</option>
                  {PLAN_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {lang === 'vi' ? p.vi : p.en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-left">
                    <tr>
                      <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Thành viên' : 'Member'}</th>
                      <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Vai trò RBAC' : 'RBAC Role'}</th>
                      <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Gói cước' : 'Subscription Plan'}</th>
                      <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Trạng thái' : 'Status'}</th>
                      <th className="px-4 py-3 font-medium text-right">{lang === 'vi' ? 'Thao tác' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredUsers.map((u) => {
                      const isSuper = u.email.toLowerCase() === SUPER_ADMIN_EMAIL;
                      const isBusy = busyUid === u.uid;
                      return (
                        <tr key={u.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              {u.photoURL ? (
                                <img
                                  src={u.photoURL}
                                  alt={u.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 rounded-full shrink-0"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                                  {u.displayName.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                  <span className="truncate">{u.displayName}</span>
                                  {isSuper && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                                      Super Admin
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={isBusy || isSuper}
                              value={u.role}
                              onChange={(e) => handleUpdateUser(u, { role: e.target.value as UserRole })}
                              className={`px-2 py-1 rounded border text-xs font-medium ${
                                u.role === 'admin'
                                  ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <option value="member">{lang === 'vi' ? 'Thành viên' : 'Member'}</option>
                              <option value="admin">Admin CMS</option>
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={isBusy}
                              value={normalizePlanId(u.plan)}
                              onChange={(e) =>
                                handleUpdateUser(u, { plan: e.target.value as SubscriptionPlanId })
                              }
                              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100"
                            >
                              {PLAN_OPTIONS.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {lang === 'vi' ? p.vi : p.en}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                                u.accountStatus === 'suspended'
                                  ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {u.accountStatus === 'suspended'
                                ? lang === 'vi'
                                  ? 'Tạm khóa'
                                  : 'Suspended'
                                : lang === 'vi'
                                ? 'Hoạt động'
                                : 'Active'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {!isSuper && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(u, {
                                    accountStatus: u.accountStatus === 'suspended' ? 'active' : 'suspended',
                                  })
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium ${
                                  u.accountStatus === 'suspended'
                                    ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                                    : 'border-red-200 text-red-600 hover:bg-red-50'
                                }`}
                              >
                                {u.accountStatus === 'suspended' ? (
                                  <>
                                    <UserCheck className="w-3 h-3" />
                                    <span>{lang === 'vi' ? 'Mở khóa' : 'Activate'}</span>
                                  </>
                                ) : (
                                  <>
                                    <UserX className="w-3 h-3" />
                                    <span>{lang === 'vi' ? 'Tạm khóa' : 'Suspend'}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                          {lang === 'vi' ? 'Không có thành viên phù hợp bộ lọc.' : 'No matching members.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: PRICING & CMS BANNER */}
          {tab === 'pricing_cms' && (
            <form onSubmit={handleSaveConfig} className="space-y-5">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-blue-600" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lang === 'vi' ? 'Thông báo toàn hệ thống (CMS Banner)' : 'Global Announcement Banner'}
                  </h2>
                </div>

                <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftConfig.announcementEnabled}
                    onChange={(e) =>
                      setDraftConfig((c) => ({ ...c, announcementEnabled: e.target.checked }))
                    }
                    className="rounded border-slate-300"
                  />
                  <span>
                    {lang === 'vi'
                      ? 'Hiển thị thanh thông báo CMS trên đầu không gian làm việc của mọi thành viên'
                      : 'Show announcement bar across all member workspaces'}
                  </span>
                </label>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Loại thông báo' : 'Banner Style'}
                    </label>
                    <select
                      value={draftConfig.announcementType}
                      onChange={(e) =>
                        setDraftConfig((c) => ({
                          ...c,
                          announcementType: e.target.value as CmsConfigData['announcementType'],
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="info">{lang === 'vi' ? 'Thông tin (Xanh dương)' : 'Info (Blue)'}</option>
                      <option value="promo">{lang === 'vi' ? 'Khuyến mãi (Xanh lá)' : 'Promo (Emerald)'}</option>
                      <option value="warning">{lang === 'vi' ? 'Bảo trì / Lưu ý (Vàng)' : 'Notice (Amber)'}</option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Nội dung thông báo' : 'Announcement Text'}
                    </label>
                    <input
                      maxLength={300}
                      value={draftConfig.announcementText}
                      onChange={(e) => setDraftConfig((c) => ({ ...c, announcementText: e.target.value }))}
                      placeholder={
                        lang === 'vi'
                          ? 'Vd: Khai mở Gói Cơ bản chỉ từ 19.000đ/tháng & Gói Sinh viên miễn phí trọn đời!'
                          : 'e.g. Basic Plan now starts at 19,000 VND/month!'
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {lang === 'vi' ? 'Cấu hình Bảng giá 4 Gói (VNĐ / tháng)' : '4-Tier Monthly Pricing Config (VND)'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Gói Miễn phí Sinh viên' : 'Student Free'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={draftConfig.studentPriceMonthly}
                      onChange={(e) =>
                        setDraftConfig((c) => ({ ...c, studentPriceMonthly: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Gói Cơ bản (Mặc định 19.000đ)' : 'Basic (Default 19k)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={draftConfig.basicPriceMonthly}
                      onChange={(e) =>
                        setDraftConfig((c) => ({ ...c, basicPriceMonthly: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Gói Chuyên nghiệp Pro' : 'Pro Plan'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={draftConfig.proPriceMonthly}
                      onChange={(e) =>
                        setDraftConfig((c) => ({ ...c, proPriceMonthly: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Gói Doanh nghiệp Enterprise' : 'Enterprise Plan'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={draftConfig.enterprisePriceMonthly}
                      onChange={(e) =>
                        setDraftConfig((c) => ({ ...c, enterprisePriceMonthly: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Ưu đãi thanh toán năm (%)' : 'Annual Discount (%)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={draftConfig.annualDiscountPct}
                      onChange={(e) =>
                        setDraftConfig((c) => ({ ...c, annualDiscountPct: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Hotline / Email chăm sóc khách hàng' : 'Support Hotline / Email'}
                    </label>
                    <input
                      maxLength={120}
                      value={draftConfig.supportHotline}
                      onChange={(e) => setDraftConfig((c) => ({ ...c, supportHotline: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-between border-t border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-500">
                    {lang === 'vi' ? 'Cập nhật gần nhất bởi:' : 'Last updated by:'}{' '}
                    <strong>{cmsConfig.updatedBy}</strong>
                  </span>
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {savingConfig
                        ? '...'
                        : lang === 'vi'
                        ? 'Lưu & Xuất bản lên CMS'
                        : 'Save & Publish CMS'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 4: SUPPORT TICKETS */}
          {tab === 'tickets' && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {lang === 'vi' ? 'Quản lý Phiếu Hỗ trợ Thành viên' : 'All Member Support Tickets'}
                </h2>
                <div className="flex items-center gap-1.5 text-xs">
                  {(['all', 'open', 'resolved'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setTicketFilter(f)}
                      className={`px-2.5 py-1 rounded-md font-medium ${
                        ticketFilter === f
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f === 'all'
                        ? lang === 'vi'
                          ? 'Tất cả'
                          : 'All'
                        : f === 'open'
                        ? lang === 'vi'
                          ? 'Đang mở'
                          : 'Open'
                        : lang === 'vi'
                        ? 'Đã xử lý'
                        : 'Resolved'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredTickets.map((tk) => (
                  <div key={tk.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {tk.subject}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                            tk.priority === 'urgent'
                              ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                              : tk.priority === 'high'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {tk.priority}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            tk.status === 'resolved'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}
                        >
                          {tk.status === 'resolved'
                            ? lang === 'vi'
                              ? 'Đã xử lý'
                              : 'Resolved'
                            : lang === 'vi'
                            ? 'Chờ xử lý'
                            : 'Open'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                        {tk.message}
                      </p>
                      <div className="text-[11px] text-slate-400">
                        {tk.userName || 'Thành viên'} ·{' '}
                        {new Date(tk.createdAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busyTicketId === tk.id}
                      onClick={() => handleToggleTicket(tk)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 border ${
                        tk.status === 'open'
                          ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {tk.status === 'open'
                        ? lang === 'vi'
                          ? 'Đánh dấu đã xử lý'
                          : 'Mark Resolved'
                        : lang === 'vi'
                        ? 'Mở lại phiếu'
                        : 'Reopen'}
                    </button>
                  </div>
                ))}
                {filteredTickets.length === 0 && (
                  <div className="p-8 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-slate-300" />
                    <span>{lang === 'vi' ? 'Chưa có phiếu hỗ trợ nào.' : 'No support tickets found.'}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Suspended Account Notice Helper for Admins */}
      {metrics.suspendedCount > 0 && (
        <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'vi'
              ? `Hiện có ${metrics.suspendedCount} tài khoản đang ở trạng thái tạm khóa.`
              : `There are currently ${metrics.suspendedCount} suspended member accounts.`}
          </span>
        </div>
      )}
    </div>
  );
};
