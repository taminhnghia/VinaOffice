import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Lock, RefreshCw, Server, ShieldAlert, X } from 'lucide-react';
import {
  buildRuntimeCapabilities,
  getOperatingModeSummary,
  type CapabilityDescriptor,
  type RuntimeHealthSnapshot,
} from '../config/runtimeCapabilities';
import { authFetch } from '../services/authApiClient';
import { APP_VERSION } from '../version';

export interface ProductionActivationCenterModalProps {
  onClose: () => void;
  lang?: 'vi' | 'en';
}

const STATUS_STYLE: Record<CapabilityDescriptor['status'], string> = {
  VERIFIED_WORKING: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  IMPLEMENTED_NOT_TESTED: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  CONFIG_REQUIRED: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  PLANNED: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  BLOCKED: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
};

/**
 * Read-only Administrative Production Activation Center.
 * Never displays secret values and never allows fake activation of unconfigured paid providers.
 */
export const ProductionActivationCenterModal: React.FC<ProductionActivationCenterModalProps> = ({
  onClose,
  lang = 'vi',
}) => {
  const isVi = lang === 'vi';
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
                {isVi ? 'Trung tâm Kích hoạt Sản xuất (Commercial Lock)' : 'Production Activation Center'}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                v{health?.version || APP_VERSION} · SHA: {health?.commitSha || 'unknown'} ·{' '}
                {checkedAt ? `${isVi ? 'Kiểm tra lúc' : 'Checked'} ${checkedAt}` : isVi ? 'Đang kiểm tra...' : 'Checking...'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadHealth()}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isVi ? 'Làm mới' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Operating Mode Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">LOCAL MODE</div>
              <div className="text-lg font-bold text-emerald-900 dark:text-emerald-100 mt-0.5">
                {summary.localReady}/{capabilities.filter((c) => c.mode === 'local').length} Ready
              </div>
              <div className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">Doc, Sheet, Slide, PDF, Vault V3</div>
            </div>
            <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 p-3">
              <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">CONNECTED MODE</div>
              <div className="text-lg font-bold text-blue-900 dark:text-blue-100 mt-0.5">
                {summary.connectedReady}/{capabilities.filter((c) => c.mode === 'connected').length} Active
              </div>
              <div className="text-[11px] text-blue-800/80 dark:text-blue-300/80">Auth, Firestore, VinaMeet STUN, AI</div>
            </div>
            <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3">
              <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                <Lock className="w-3 h-3" /> COMMERCIAL LOCK
              </div>
              <div className="text-lg font-bold text-amber-900 dark:text-amber-100 mt-0.5">
                {summary.commercialReady}/{summary.commercialTotal} Enabled
              </div>
              <div className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                {isVi ? 'Không tự kích hoạt dịch vụ trả phí' : 'Paid services remain locked'}
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Capability Cards */}
          <div className="space-y-2">
            {capabilities.map((cap) => (
              <div
                key={cap.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {isVi ? cap.labelVi : cap.labelEn}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {cap.mode}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">{cap.noteVi}</p>
                  {cap.missingEnvVars.length > 0 && (
                    <div className="text-[10px] font-mono text-amber-800 dark:text-amber-300">
                      {isVi ? 'Cần biến môi trường:' : 'Required env:'} {cap.missingEnvVars.join(', ')}
                    </div>
                  )}
                  {cap.activationChecklistVi && cap.activationChecklistVi.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-[10px] text-slate-500 dark:text-slate-400 list-disc list-inside">
                      {cap.activationChecklistVi.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold shrink-0 ${STATUS_STYLE[cap.status]}`}>
                  {cap.status === 'VERIFIED_WORKING' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : cap.mode === 'commercial' ? (
                    <Lock className="w-3 h-3" />
                  ) : null}
                  {cap.status}
                </span>
              </div>
            ))}
          </div>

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
