import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  HardDrive,
  Lock,
  RefreshCw,
  Server,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import {
  OWNER_ACTIVATION_SERVICES,
  buildRuntimeCapabilities,
  getOperatingModeSummary,
  type CapabilityDescriptor,
  type RuntimeHealthSnapshot,
  type ServiceReadinessState,
} from '../config/runtimeCapabilities';
import {
  PAYMENT_PROVIDER_ADAPTERS,
  SERVER_AUTHORITATIVE_PLAN_PRICES,
} from '../services/paymentFoundationService';
import { getMonitoringConfigStatus, getRecentMonitorEvents } from '../utils/monitoringAdapter';
import { authFetch } from '../services/authApiClient';
import {
  formatStorageBytes,
  getStorageProviderLabelVi,
  probeStorageBackend,
  type ClientStorageProvider,
  type StorageProbeReport,
} from '../services/storageAdapter';
import { APP_VERSION } from '../version';

export interface ProductionActivationCenterModalProps {
  onClose: () => void;
  lang?: 'vi' | 'en';
}

type AdminCenterTab = 'infra' | 'users_orgs' | 'billing' | 'storage_ai' | 'audit';

const READINESS_STATE_STYLE: Record<ServiceReadinessState, string> = {
  NOT_CONFIGURED: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  CONFIGURED: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  CONNECTION_VERIFIED: 'bg-cyan-50 text-cyan-800 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800',
  INTEGRATION_VERIFIED: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  LIVE_LOCKED: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  LIVE_ENABLED: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-900/50 dark:text-emerald-200 dark:border-emerald-700',
  DEGRADED: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800',
  ERROR: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
};

function resolveServiceState(id: string, health: RuntimeHealthSnapshot | null, fallback: ServiceReadinessState): ServiceReadinessState {
  if (!health) return fallback;
  if (id === 'payos' && health.payment?.state) return health.payment.state as ServiceReadinessState;
  if (id === 'resend' && health.email?.state) return health.email.state as ServiceReadinessState;
  if (id === 'gemini') return health.ai?.configured ? 'CONFIGURED' : 'NOT_CONFIGURED';
  if (id === 'object_storage') return health.storage?.durable ? 'CONFIGURED' : health.storage?.configured ? 'DEGRADED' : 'NOT_CONFIGURED';
  if (id === 'upstash') return health.rateLimit?.configured ? 'CONFIGURED' : 'NOT_CONFIGURED';
  if (id === 'sentry') return health.sentry?.configured ? 'CONFIGURED' : 'NOT_CONFIGURED';
  if (id === 'turn_livekit') return health.turn?.configured ? 'CONFIGURED' : 'NOT_CONFIGURED';
  if (id === 'nexo_erp') return health.erp?.configured ? 'CONFIGURED' : 'NOT_CONFIGURED';
  return fallback;
}

const STATUS_STYLE: Record<CapabilityDescriptor['status'], string> = {
  VERIFIED_WORKING: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  IMPLEMENTED_NOT_TESTED: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  CONFIG_REQUIRED: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  PLANNED: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  BLOCKED: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
};

const TABS: Array<{ id: AdminCenterTab; labelVi: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'infra', labelVi: 'Kích hoạt 10 dịch vụ', labelEn: '10 Services', icon: Server },
  { id: 'users_orgs', labelVi: 'Người dùng & Tổ chức', labelEn: 'Users & Orgs', icon: Users },
  { id: 'billing', labelVi: 'Gói, Đơn hàng & Thanh toán', labelEn: 'Plans & Billing', icon: CreditCard },
  { id: 'storage_ai', labelVi: 'Lưu trữ, AI & Cờ tính năng', labelEn: 'Storage & AI', icon: HardDrive },
  { id: 'audit', labelVi: 'Hỗ trợ, Lỗi & Audit', labelEn: 'Support & Audit', icon: Activity },
];

export const ProductionActivationCenterModal: React.FC<ProductionActivationCenterModalProps> = ({
  onClose,
  lang = 'vi',
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<AdminCenterTab>('infra');
  const [emailTestState, setEmailTestState] = useState<{ busy: boolean; msg: string | null; ok?: boolean }>({ busy: false, msg: null });
  const [probeState, setProbeState] = useState<{ busy: boolean; status?: string; msg?: string }>({ busy: false });
  const [storageProbe, setStorageProbe] = useState<{ busy: boolean; report?: StorageProbeReport }>({ busy: false });
  const runStorageProbe = useCallback(async () => {
    setStorageProbe({ busy: true });
    const report = await probeStorageBackend();
    setStorageProbe({ busy: false, report });
  }, []);
  const runRepoProbe = useCallback(async () => {
    setProbeState({ busy: true });
    try {
      const res = await authFetch('/api/admin/health-probe', { method: 'GET' });
      const json = (await res.json().catch(() => ({}))) as { repositoryProbe?: { status?: string; detailVi?: string }; error?: string };
      setProbeState({
        busy: false,
        status: json.repositoryProbe?.status || (res.ok ? 'VERIFIED' : 'UNAVAILABLE'),
        msg: json.repositoryProbe?.detailVi || json.error || `HTTP ${res.status}`,
      });
    } catch {
      setProbeState({ busy: false, status: 'UNAVAILABLE', msg: 'Không kết nối được /api/admin/health-probe.' });
    }
  }, []);
  const runOwnerEmailTest = useCallback(async () => {
    setEmailTestState({ busy: true, msg: null });
    try {
      const res = await authFetch('/api/email/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; code?: string; noteVi?: string; error?: string };
      if (res.ok && json.ok) {
        setEmailTestState({ busy: false, ok: true, msg: json.noteVi || 'Đã gửi email kiểm tra thành công.' });
      } else {
        setEmailTestState({
          busy: false,
          ok: false,
          msg: json.noteVi || json.error || json.code || `HTTP ${res.status} — cần đăng nhập tài khoản Chủ sở hữu và cấu hình Resend.`,
        });
      }
    } catch {
      setEmailTestState({ busy: false, ok: false, msg: 'Không thể kết nối /api/email/test.' });
    }
  }, []);
  const [health, setHealth] = useState<RuntimeHealthSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [checkedAt, setCheckedAt] = useState('');

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const resp = await authFetch('/api/health', { timeoutMs: 8_000 });
      if (!resp.ok) {
        setError(isVi ? `Không đọc được /api/health (HTTP ${resp.status})` : `Health check failed (${resp.status})`);
        setHealth(null);
      } else {
        const data = (await resp.json()) as RuntimeHealthSnapshot;
        setHealth(data);
        setCheckedAt(new Date().toLocaleString(isVi ? 'vi-VN' : 'en-US'));
      }
    } catch {
      setError(isVi ? 'Không thể kết nối endpoint trạng thái máy chủ.' : 'Unable to reach server health endpoint.');
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, [isVi]);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const capabilities = buildRuntimeCapabilities(health, true);
  const summary = getOperatingModeSummary(capabilities);

  return (
    <div className="fixed inset-0 z-[110] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Server className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Trung tâm Kích hoạt Sản xuất & Vận hành (Read-Only)' : 'Production Activation & Operations Center'}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                v{health?.version || APP_VERSION} · SHA: {health?.commitSha || 'unknown'} ·{' '}
                {checkedAt ? `${isVi ? 'Kiểm tra lúc' : 'Checked'} ${checkedAt}` : isVi ? 'Đang kiểm tra...' : 'Checking...'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => void loadHealth()} disabled={loading} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isVi ? 'Làm mới' : 'Refresh'}</span>
            </button>
            <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-slate-50/70 dark:bg-slate-900/80">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${active ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'}`}>
                <Icon className="w-3.5 h-3.5" />
                <span>{isVi ? tab.labelVi : tab.labelEn}</span>
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {activeTab === 'infra' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3">
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">LOCAL MODE</div>
                  <div className="text-lg font-bold text-emerald-900 dark:text-emerald-100 mt-0.5">{summary.localReady}/{capabilities.filter((c) => c.mode === 'local').length} Ready</div>
                  <div className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">Doc, Sheet, Slide, PDF, Vault V3</div>
                </div>
                <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 p-3">
                  <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">CONNECTED MODE</div>
                  <div className="text-lg font-bold text-blue-900 dark:text-blue-100 mt-0.5">{summary.connectedReady}/{capabilities.filter((c) => c.mode === 'connected').length} Active</div>
                  <div className="text-[11px] text-blue-800/80 dark:text-blue-300/80">Auth, Firestore, VinaMeet STUN, AI</div>
                </div>
                <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3">
                  <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1"><Lock className="w-3 h-3" /> COMMERCIAL LOCK</div>
                  <div className="text-lg font-bold text-amber-900 dark:text-amber-100 mt-0.5">{summary.commercialReady}/{summary.commercialTotal} Enabled</div>
                  <div className="text-[11px] text-amber-800/80 dark:text-amber-300/80">{isVi ? 'Không tự kích hoạt dịch vụ trả phí' : 'Paid services remain locked'}</div>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  {isVi ? '10 Dịch vụ Chủ sở hữu kiểm soát (Chưa tự kích hoạt trả phí)' : '10 Owner-Controlled Services'}
                </h3>
                {OWNER_ACTIVATION_SERVICES.map((svc) => {
                  const liveState = resolveServiceState(svc.id, health, svc.defaultState);
                  return (
                    <div key={svc.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">{svc.name}</span>
                          {!svc.requiredForOfficeCommercial && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {isVi ? 'Tùy chọn' : 'Optional'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">{svc.purposeVi}</p>
                        <div className="text-[10px] font-mono text-amber-800 dark:text-amber-300">
                          Env: {svc.envVars.join(', ')}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          <strong>Sandbox:</strong> {svc.sandboxNoteVi} · <strong>Chi phí:</strong> {svc.costEstimateVi} · <strong>Rollback:</strong> {svc.rollbackNoteVi}
                        </div>
                        {svc.id === 'firebase' && (
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={probeState.busy}
                              onClick={runRepoProbe}
                              className="px-2.5 py-1 rounded-lg border border-cyan-300 dark:border-cyan-700 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-200 text-[11px] font-semibold hover:bg-cyan-100 disabled:opacity-50"
                            >
                              {probeState.busy ? (isVi ? 'Đang kiểm tra DB...' : 'Probing DB...') : (isVi ? 'Kiểm tra kết nối DB thực tế' : 'Run Real DB Probe')}
                            </button>
                            {probeState.msg && (
                              <span className="text-[11px] text-slate-700 dark:text-slate-300">
                                <strong>{probeState.status}:</strong> {probeState.msg}
                              </span>
                            )}
                          </div>
                        )}
                        {svc.id === 'resend' && (
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={emailTestState.busy}
                              onClick={runOwnerEmailTest}
                              className="px-2.5 py-1 rounded-lg border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 text-[11px] font-semibold hover:bg-blue-100 disabled:opacity-50"
                            >
                              {emailTestState.busy ? (isVi ? 'Đang gửi thử...' : 'Sending...') : (isVi ? 'Gửi email thử (Chủ sở hữu)' : 'Owner Test Email')}
                            </button>
                            {emailTestState.msg && (
                              <span className={`text-[11px] ${emailTestState.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>
                                {emailTestState.msg}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold shrink-0 ${READINESS_STATE_STYLE[liveState]}`}>
                        {liveState === 'LIVE_ENABLED' || liveState === 'INTEGRATION_VERIFIED' ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        {liveState}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Kiểm tra trạng thái runtime chi tiết (/api/health)' : 'Detailed Runtime Capabilities'}
                </h3>
                {capabilities.map((cap) => (
                  <div key={cap.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">{isVi ? cap.labelVi : cap.labelEn}</span>
                        <span className="text-[10px] uppercase tracking-wider font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{cap.mode}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">{cap.noteVi}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold shrink-0 ${STATUS_STYLE[cap.status]}`}>
                      {cap.status}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {activeTab === 'users_orgs' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">{isVi ? 'Quản trị Người dùng, Tổ chức & Ghế (Seat Management)' : 'Users, Organizations & Seats'}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">{isVi ? 'Chưa kết nối kho khách hàng/đơn hàng thực từ backend quản trị. Các chỉ số chưa kết nối hiển thị là "Chưa khả dụng" (không ghi giả bằng số 0 hay doanh thu giả).' : 'Live customer/order repository is not connected yet. Unavailable metrics are distinct from zero; zero fabricated revenue is displayed.'}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {[
                  { label: isVi ? 'Tài khoản đăng ký' : 'Registered Users', val: isVi ? 'Quản lý qua Admin CMS / Firebase Auth' : 'Managed via Admin CMS / Firebase Auth' },
                  { label: isVi ? 'Tổ chức & Phòng ban' : 'Organizations', val: isVi ? 'Cô lập theo ownerUid' : 'Isolated by ownerUid' },
                  { label: isVi ? 'Hạn mức ghế (Seats)' : 'Seat Caps', val: isVi ? 'Free 1 · Basic 3 · Pro 10 · Biz 50' : 'Free 1 · Basic 3 · Pro 10 · Biz 50' },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3">
                    <div className="text-[11px] font-semibold text-slate-500">{item.label}</div>
                    <div className="text-xs font-medium text-slate-800 dark:text-slate-200 mt-1">{item.val}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{isVi ? 'Cổng thanh toán đang khóa 8 điều kiện (cần kho Firestore bền vững đã xác minh, tích hợp đã test, phê duyệt chủ sở hữu và PAYMENT_LIVE_ENABLED=true). Doanh thu thực: Chưa khả dụng (không phải 0đ giả lập).' : 'Checkout requires all 8 activation gates (verified durable Firestore repository, verified integration, owner approval, PAYMENT_LIVE_ENABLED=true). Live revenue: Unavailable.'}</span>
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white mb-2">{isVi ? 'Bảng giá chuẩn máy chủ (Server-Authoritative Pricing — chỉ đọc)' : 'Server-Authoritative Plan Pricing (Read-Only)'}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  {Object.values(SERVER_AUTHORITATIVE_PLAN_PRICES).map((plan) => (
                    <div key={plan.planId} className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-[11px] space-y-1">
                      <div className="font-bold uppercase text-slate-900 dark:text-white">{plan.planId}</div>
                      <div className="text-slate-700 dark:text-slate-200">{plan.monthlyVnd.toLocaleString('vi-VN')} đ/tháng</div>
                      <div className="text-slate-500">{plan.annualVnd.toLocaleString('vi-VN')} đ/năm</div>
                      <div className="text-[10px] text-slate-500">{plan.maxSeats} ghế · {plan.storageQuotaGb} GB · {plan.monthlyAiCredits} AI</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">{isVi ? 'Adapter nhà cung cấp thanh toán' : 'Payment Provider Adapters'}</h3>
                {PAYMENT_PROVIDER_ADAPTERS.map((p) => (
                  <div key={p.provider} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{p.labelVi}</div>
                      <div className="text-[10px] font-mono text-amber-800 dark:text-amber-300">Env: {p.requiredEnvVars.join(', ')}</div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 px-2 py-1 text-[10px] font-bold text-amber-800 dark:text-amber-300 shrink-0"><Lock className="w-3 h-3" /> CONFIG_REQUIRED</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'storage_ai' && (() => {
            const report = storageProbe.report;
            const activeProvider = (report?.provider || health?.storage?.provider || 'unconfigured') as ClientStorageProvider;
            const measured = report?.usage?.measured;
            const alertLevel = report?.quotaAlert?.level || 'ok';
            const alertTone =
              alertLevel === 'critical_95'
                ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                : alertLevel === 'warn_85'
                  ? 'border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200'
                  : alertLevel === 'warn_70'
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200';
            return (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white text-sm">
                        {isVi ? 'Trung tâm Quản trị Lưu trữ Hybrid (V4.8.1)' : 'Hybrid Storage Management Center'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isVi
                          ? 'Firebase Auth/Firestore kết hợp Supabase Storage private bucket (không yêu cầu gói Blaze).'
                          : 'Firebase Auth/Firestore paired with Supabase private bucket (no Blaze upgrade required).'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={storageProbe.busy}
                      onClick={runStorageProbe}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 text-xs font-semibold hover:bg-blue-100 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${storageProbe.busy ? 'animate-spin' : ''}`} />
                      {storageProbe.busy ? (isVi ? 'Đang kiểm tra...' : 'Probing...') : (isVi ? 'Kiểm tra kết nối Storage' : 'Probe Storage')}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">{isVi ? 'Provider hoạt động' : 'Active Provider'}</div>
                      <div className="font-bold text-slate-900 dark:text-white mt-0.5">{getStorageProviderLabelVi(activeProvider)}</div>
                      {report?.bucket && <div className="text-[10px] font-mono text-slate-500 mt-0.5">Bucket: {report.bucket}</div>}
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">{isVi ? 'Trạng thái kết nối' : 'Connection'}</div>
                      <div className="font-bold mt-0.5">
                        {report
                          ? report.ok
                            ? <span className="text-emerald-700 dark:text-emerald-300">{isVi ? `Đã xác minh (${report.probe?.latencyMs ?? 0}ms)` : `Verified (${report.probe?.latencyMs ?? 0}ms)`}</span>
                            : <span className="text-rose-700 dark:text-rose-300">{isVi ? 'Chưa sẵn sàng / Lỗi' : 'Unavailable / Error'}</span>
                          : <span className="text-slate-600 dark:text-slate-300">{health?.storage?.durable ? (isVi ? 'Đã cấu hình (chưa probe)' : 'Configured (unprobed)') : (isVi ? 'Chưa cấu hình' : 'Not configured')}</span>}
                      </div>
                      {report?.probe?.isPrivate !== undefined && report?.probe?.isPrivate !== null && (
                        <div className="text-[10px] mt-0.5">
                          {report.probe.isPrivate ? (isVi ? 'Bucket: Private (An toàn)' : 'Bucket: Private') : (isVi ? 'Cảnh báo: Bucket Public!' : 'Warning: Public bucket!')}
                        </div>
                      )}
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">{isVi ? 'Dung lượng & Số tệp' : 'Usage & Files'}</div>
                      <div className="font-bold text-slate-900 dark:text-white mt-0.5 font-mono">
                        {measured ? `${formatStorageBytes(report!.usage!.totalBytes)}` : (isVi ? 'Chưa đo được' : 'Unavailable')}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {measured
                          ? `${report!.usage!.fileCount} ${isVi ? 'tệp' : 'files'}${report!.usage!.truncated ? ' (giới hạn quét)' : ''}`
                          : (isVi ? 'Bấm "Kiểm tra kết nối Storage"' : 'Click Probe Storage')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">{isVi ? 'Giới hạn Upload' : 'Upload Limit'}</div>
                      <div className="font-bold text-slate-900 dark:text-white mt-0.5 font-mono">
                        {Math.round((report?.maxUploadBytes || 10 * 1024 * 1024) / (1024 * 1024))} MB / {isVi ? 'tệp' : 'file'}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {isVi ? 'Cảnh báo: 70% · 85% · 95%' : 'Alerts: 70% · 85% · 95%'}
                      </div>
                    </div>
                  </div>

                  {report?.error && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200">
                      {report.error}
                    </div>
                  )}

                  {report?.quotaAlert && (
                    <div className={`rounded-lg border px-3 py-2 text-[11px] flex items-center justify-between gap-2 ${alertTone}`}>
                      <span>{isVi ? `Mức sử dụng hạn mức: ${report.quotaAlert.labelVi}` : `Quota status: ${report.quotaAlert.level}`}</span>
                      <strong className="font-mono">{report.quotaAlert.pct}%</strong>
                    </div>
                  )}

                  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-2.5 text-[11px] text-slate-600 dark:text-slate-300">
                    <strong>{isVi ? 'Biến môi trường server-only (chỉ tên, không hiển thị giá trị):' : 'Server-only env vars (names only):'}</strong>{' '}
                    <span className="font-mono">SUPABASE_URL, SUPABASE_STORAGE_BUCKET, SUPABASE_SECRET_KEY</span>
                    <div className="mt-1 opacity-80">
                      {isVi
                        ? 'Dự phòng: Firebase Storage (chỉ kích hoạt khi đặt STORAGE_PROVIDER=firebase_storage). Không tự động nâng cấp gói trả phí.'
                        : 'Standby: Firebase Storage (inactive unless STORAGE_PROVIDER=firebase_storage). No automatic paid upgrades.'}
                    </div>
                  </div>

                  {report?.recentAudits && report.recentAudits.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                        {isVi ? 'Nhật ký thao tác Storage gần đây (đã ẩn bí mật)' : 'Recent Storage Audit Log'}
                      </div>
                      <div className="max-h-32 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[10px]">
                        {report.recentAudits.slice(0, 10).map((a) => (
                          <div key={a.id} className="px-2.5 py-1 flex items-center justify-between gap-2">
                            <span className="truncate">[{a.outcome.toUpperCase()}] {a.action} · {a.module || a.key || '-'}</span>
                            <span className="text-slate-500 shrink-0">{new Date(a.timestamp).toLocaleTimeString('vi-VN')}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                    <div className="font-bold text-slate-900 dark:text-white">{isVi ? 'Lưu lượng AI (AI Usage)' : 'AI Usage'}</div>
                    <div className="text-slate-600 dark:text-slate-300">{isVi ? 'Trạng thái:' : 'Status:'} <strong>{health?.ai?.configured ? 'CONFIGURED' : 'CONFIG_REQUIRED'}</strong></div>
                    <div className="text-slate-600 dark:text-slate-300">{isVi ? 'Chế độ:' : 'Mode:'} <span className="font-mono">{health?.ai?.mode || 'fallback_or_503'}</span></div>
                    <p className="text-[11px] text-slate-500">{isVi ? 'Số lượt gọi AI toàn hệ thống: Không khả dụng khi chưa kết nối kho giám sát.' : 'Aggregate AI usage: Unavailable.'}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                    <div className="font-bold text-slate-900 dark:text-white">{isVi ? 'Cờ tính năng (Feature Flags)' : 'Feature Flags'}</div>
                    <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300 space-y-0.5">
                      <div>LOCAL_OFFICE: ON</div>
                      <div>STORAGE_PROVIDER: {activeProvider}</div>
                      <div>PAYMENT_LIVE: {health?.payment?.liveEnabled ? 'ON' : 'LOCKED'}</div>
                      <div>EMAIL_LIVE: {health?.email?.mode === 'live_enabled' ? 'ON' : 'LOCKED'}</div>
                      <div>COMMERCIAL_READY: {health?.operatingModes?.commercialReady ? 'YES' : 'NO'}</div>
                    </div>
                    <p className="text-[10px] text-slate-500">{isVi ? 'Chỉ đọc — mọi cờ thương mại đều yêu cầu cấu hình server.' : 'Read-only server-gated flags.'}</p>
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTab === 'audit' && (() => {
            const monStatus = getMonitoringConfigStatus(Boolean(health?.sentry?.configured));
            const recentEvents = getRecentMonitorEvents(5);
            return (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                    <div className="font-bold text-slate-900 dark:text-white">{isVi ? '9. Phiếu hỗ trợ (Support Tickets)' : 'Support Tickets'}</div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      {isVi ? 'Trạng thái: Chưa kết nối dữ liệu thực trên bảng tóm tắt này (xem mục Hỗ trợ trong Admin CMS có phân quyền).' : 'Summary feed not connected here; use RBAC-gated Admin CMS.'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                    <div className="font-bold text-slate-900 dark:text-white">{isVi ? '10 & 11. Báo lỗi & Audit Logs' : 'Errors & Audit Logs'}</div>
                    <div className="text-slate-600 dark:text-slate-300">Sentry DSN: <strong>{monStatus.sentryDsnConfigured ? 'CONFIGURED' : 'CONFIG_REQUIRED'}</strong></div>
                    <div className="text-slate-600 dark:text-slate-300">Redis Rate Limit: <strong>{health?.rateLimit?.configured ? 'CONFIGURED' : 'IN_MEMORY_INSTANCE_ONLY'}</strong></div>
                    <div className="text-[11px] text-slate-500">{monStatus.noteVi}</div>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                  <div className="font-bold text-slate-900 dark:text-white">
                    {isVi ? `Vòng đệm sự kiện lỗi cục bộ đã ẩn bí mật (${monStatus.bufferedCount})` : `Local Redacted Error Buffer (${monStatus.bufferedCount})`}
                  </div>
                  {recentEvents.length === 0 ? (
                    <p className="text-[11px] text-slate-500">{isVi ? 'Chưa có sự kiện nào trong phiên trình duyệt này.' : 'No buffered events in this session.'}</p>
                  ) : (
                    <ul className="space-y-1 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                      {recentEvents.map((ev) => (
                        <li key={ev.id}>[{ev.severity.toUpperCase()}] {ev.category}: {ev.message}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3 text-[11px] text-slate-600 dark:text-slate-300">
                  <strong>{isVi ? 'Phân quyền & Audit:' : 'RBAC & Audit:'}</strong>{' '}
                  {isVi
                    ? 'Tất cả thao tác duyệt đơn hàng, chỉnh giá, quản lý người dùng và xem phiếu hỗ trợ đều bị khóa bởi Firestore Rules (isAdmin / hasAdminPerm) và xác thực token máy chủ.'
                    : 'All privileged operations are gated by Firestore Rules and server-side token verification.'}
                </div>
              </div>
            );
          })()}

          <p className="text-[11px] text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-3">
            {isVi
              ? 'Màn hình này tuyệt đối không hiển thị giá trị secret, không tạo giao dịch giả và không tự bật nhà cung cấp trả phí.'
              : 'This panel never exposes secret values, never simulates transactions, and never auto-activates paid providers.'}
          </p>
        </div>
      </div>
    </div>
  );
};
