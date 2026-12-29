import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Copy,
  KeyRound,
  Link2,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import {
  fetchConnectAudit,
  fetchConnectRegistry,
  issueConnectCredential,
  revokeConnectCredential,
  runConnectAutomationDryRun,
  testConnectEntry,
  type ConnectAppDefinition,
  type ConnectAuditEntry,
  type ConnectCredentialSummary,
  type ConnectHealthStatus,
  type ConnectRegistryEntry,
} from '../services/connectClient';

interface AdminConnectCenterTabProps {
  lang: AppLanguage;
  showToast: (msg: string, tone?: 'ok' | 'err') => void;
}

const STATUS_BADGE: Record<ConnectHealthStatus, { cls: string; vi: string; en: string }> = {
  CONNECTED: {
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    vi: 'Đã kết nối',
    en: 'Connected',
  },
  CONTRACT_VERIFIED: {
    cls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
    vi: 'Đã xác minh hợp đồng',
    en: 'Contract Verified',
  },
  UNVERIFIED: {
    cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    vi: 'Chưa xác minh live',
    en: 'Unverified',
  },
  DEGRADED: {
    cls: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
    vi: 'Suy giảm / Thiếu biến',
    en: 'Degraded',
  },
  MISSING: {
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    vi: 'Thiếu cấu hình',
    en: 'Missing',
  },
  NOT_CONNECTED: {
    cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    vi: 'Chưa kết nối',
    en: 'Not Connected',
  },
};

export const AdminConnectCenterTab: React.FC<AdminConnectCenterTabProps> = ({ lang, showToast }) => {
  const isVi = lang === 'vi';
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [apps, setApps] = useState<ConnectAppDefinition[]>([]);
  const [connections, setConnections] = useState<ConnectRegistryEntry[]>([]);
  const [credentials, setCredentials] = useState<ConnectCredentialSummary[]>([]);
  const [audits, setAudits] = useState<ConnectAuditEntry[]>([]);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [lastTestNote, setLastTestNote] = useState<Record<string, { latencyMs: number; note: string }>>({});

  // Credential issuer state
  const [credLabel, setCredLabel] = useState('');
  const [credAppId, setCredAppId] = useState('tim_tech_hub');
  const [credWorkspaceId, setCredWorkspaceId] = useState('');
  const [credOrgId, setCredOrgId] = useState('');
  const [credScopes, setCredScopes] = useState<string[]>(['projects:read']);
  const [issuing, setIssuing] = useState(false);
  const [rawTokenOnce, setRawTokenOnce] = useState<string | null>(null);

  // Automation dry-run state
  const [autoAction, setAutoAction] = useState<'internal_notification' | 'sheet_append_contract' | 'external_webhook'>('internal_notification');
  const [autoApprovalGate, setAutoApprovalGate] = useState(true);
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoResult, setAutoResult] = useState<{ status: string; mode: string; summaryVi: string; executionId: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [regRes, auditRes] = await Promise.all([fetchConnectRegistry(), fetchConnectAudit(25)]);
    if (!regRes.ok) {
      setErrorMsg(regRes.error.message);
      setLoading(false);
      return;
    }
    setApps(regRes.data.apps);
    setConnections(regRes.data.connections);
    setCredentials(regRes.data.credentials);
    if (auditRes.ok) setAudits(auditRes.data.audits);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedApp = apps.find((a) => a.id === credAppId) || apps[0];

  const handleTest = async (id: string) => {
    setTestingId(id);
    const res = await testConnectEntry(id);
    setTestingId(null);
    if (!res.ok) {
      showToast(res.error.message, 'err');
      return;
    }
    setLastTestNote((prev) => ({
      ...prev,
      [id]: {
        latencyMs: res.data.latencyMs,
        note: isVi ? res.data.noteVi : res.data.noteEn,
      },
    }));
    const auditRes = await fetchConnectAudit(25);
    if (auditRes.ok) setAudits(auditRes.data.audits);
    showToast(
      isVi
        ? `Kiểm tra ${id}: ${STATUS_BADGE[res.data.status].vi} (${res.data.latencyMs}ms)`
        : `Checked ${id}: ${STATUS_BADGE[res.data.status].en} (${res.data.latencyMs}ms)`,
      'ok'
    );
  };

  const toggleScope = (scope: string) => {
    setCredScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));
  };

  const handleIssueCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credWorkspaceId.trim() || !credOrgId.trim() || credScopes.length === 0) {
      showToast(
        isVi
          ? 'Vui lòng nhập workspaceId, orgId và chọn ít nhất 1 quyền.'
          : 'Please enter workspaceId, orgId, and select at least 1 scope.',
        'err'
      );
      return;
    }
    setIssuing(true);
    const res = await issueConnectCredential({
      label: credLabel.trim() || `${credAppId}-key`,
      appId: credAppId,
      workspaceId: credWorkspaceId.trim(),
      orgId: credOrgId.trim(),
      scopes: credScopes,
    });
    setIssuing(false);
    if (!res.ok) {
      showToast(res.error.message, 'err');
      return;
    }
    setRawTokenOnce(res.data.rawTokenOnce);
    setCredLabel('');
    await loadAll();
    showToast(isVi ? 'Đã tạo khóa API có phạm vi. Sao chép ngay!' : 'Scoped API key issued. Copy it now!', 'ok');
  };

  const handleRevoke = async (credentialId: string) => {
    const res = await revokeConnectCredential(credentialId);
    if (!res.ok) {
      showToast(res.error.message, 'err');
      return;
    }
    await loadAll();
    showToast(isVi ? 'Đã thu hồi khóa API.' : 'API credential revoked.', 'ok');
  };

  const handleRunDryRun = async () => {
    setAutoRunning(true);
    const res = await runConnectAutomationDryRun({
      workflowId: 'wf_admin_dryrun',
      name: isVi ? 'Kiểm tra luồng tự động hóa' : 'Automation dry-run check',
      workspaceId: credWorkspaceId.trim() || 'workspace_check',
      trigger: 'manual',
      actionKind: autoAction,
      requiresApprovalGate: autoApprovalGate,
      payload: { source: 'connect_center' },
      dryRun: true,
    });
    setAutoRunning(false);
    if (!res.ok) {
      showToast(res.error.message, 'err');
      return;
    }
    setAutoResult(res.data.result);
    const auditRes = await fetchConnectAudit(25);
    if (auditRes.ok) setAudits(auditRes.data.audits);
  };

  if (loading) {
    return (
      <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>{isVi ? 'Đang tải TIM Connect Center...' : 'Loading TIM Connect Center...'}</span>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 font-semibold"
        >
          {isVi ? 'Thử lại' : 'Retry'}
        </button>
      </div>
    );
  }

  const missingSummary = connections.filter((c) => c.missingEnvKeys.length > 0);

  return (
    <div className="space-y-4">
      {/* Header & Honest Guardrail Banner */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-slate-700 dark:text-slate-200" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? 'Trung tâm Kết nối Hệ sinh thái TIM (API v1)' : 'TIM Ecosystem Connect Center (API v1)'}
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isVi
              ? 'Thiết lập một lần, giữ nguyên Firebase / Firestore / Supabase hiện tại. Các đối tác chưa có ping thực tế luôn hiển thị trung thực là Đã xác minh hợp đồng hoặc Chưa kết nối.'
              : 'One-time setup reusing existing Firebase / Firestore / Supabase. Unprobed partners honestly report Contract Verified or Not Connected.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{isVi ? 'Làm mới' : 'Refresh'}</span>
        </button>
      </div>

      {/* Connection Health Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {connections.map((conn) => {
          const badge = STATUS_BADGE[conn.status];
          const tested = lastTestNote[conn.id];
          return (
            <div
              key={conn.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {isVi ? conn.labelVi : conn.labelEn}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {conn.reusedExisting
                        ? isVi
                          ? 'Tái sử dụng hạ tầng hiện hữu'
                          : 'Reuses existing infra'
                        : `API ${conn.apiVersion}`}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${badge.cls}`}>
                    {isVi ? badge.vi : badge.en}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {tested ? tested.note : isVi ? conn.detailVi : conn.detailEn}
                </p>
                {conn.missingEnvKeys.length > 0 && (
                  <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900 rounded-md px-2 py-1 font-mono break-all">
                    {isVi ? 'Thiếu biến: ' : 'Missing env: '}
                    {conn.missingEnvKeys.join(', ')}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400">
                  {tested ? `${tested.latencyMs}ms` : conn.category}
                </span>
                <button
                  type="button"
                  disabled={testingId === conn.id}
                  onClick={() => void handleTest(conn.id)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                >
                  {testingId === conn.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
                  <span>{isVi ? 'Kiểm tra kết nối' : 'Test Connection'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Application Registry Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
            {isVi ? `Danh mục Ứng dụng Hệ sinh thái (${apps.length})` : `Ecosystem Application Registry (${apps.length})`}
          </h4>
          <span className="text-[11px] text-slate-500">
            {missingSummary.length > 0
              ? isVi
                ? `${missingSummary.length} mục còn thiếu biến môi trường`
                : `${missingSummary.length} entries missing env vars`
              : isVi
                ? 'Đủ biến môi trường'
                : 'All env keys present'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-[11px] text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-2 font-semibold">{isVi ? 'Ứng dụng' : 'App'}</th>
                <th className="px-4 py-2 font-semibold">{isVi ? 'Phiên bản' : 'Version'}</th>
                <th className="px-4 py-2 font-semibold">{isVi ? 'Quyền hỗ trợ' : 'Scopes'}</th>
                <th className="px-4 py-2 font-semibold">{isVi ? 'Sự kiện' : 'Events'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {apps.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-slate-900 dark:text-white">{app.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs">{isVi ? app.purposeVi : app.purposeEn}</div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">{app.apiVersion}</td>
                  <td className="px-4 py-2.5 text-[11px] text-slate-600 dark:text-slate-300">{app.supportedScopes.join(', ')}</td>
                  <td className="px-4 py-2.5 text-[11px] text-slate-500 dark:text-slate-400">{app.supportedEvents.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scoped API Credentials & Automation Dry-Run */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Scoped API Key Issuer */}
        <form
          onSubmit={handleIssueCredential}
          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-slate-700 dark:text-slate-200" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              {isVi ? 'Khóa API có phạm vi (băm SHA-256)' : 'Scoped API Credentials (SHA-256 hashed)'}
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={credAppId}
              onChange={(e) => {
                const nextId = e.target.value;
                setCredAppId(nextId);
                const nextApp = apps.find((a) => a.id === nextId);
                setCredScopes(nextApp?.supportedScopes.slice(0, 1) || []);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={credLabel}
              onChange={(e) => setCredLabel(e.target.value)}
              placeholder={isVi ? 'Nhãn khóa (VD: NEXO sync)' : 'Key label (e.g. NEXO sync)'}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <input
              type="text"
              required
              value={credWorkspaceId}
              onChange={(e) => setCredWorkspaceId(e.target.value)}
              placeholder="workspaceId"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
            />
            <input
              type="text"
              required
              value={credOrgId}
              onChange={(e) => setCredOrgId(e.target.value)}
              placeholder="orgId"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
            />
          </div>

          {selectedApp && (
            <div className="flex flex-wrap gap-1.5">
              {selectedApp.supportedScopes.map((scope) => {
                const active = credScopes.includes(scope);
                return (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => toggleScope(scope)}
                    className={`px-2 py-1 rounded-md border text-[10px] font-mono transition-colors ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                        : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {scope}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="submit"
            disabled={issuing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold disabled:opacity-60"
          >
            {issuing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            <span>{isVi ? 'Cấp khóa có phạm vi' : 'Issue Scoped Key'}</span>
          </button>

          {rawTokenOnce && (
            <div className="p-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 space-y-1.5">
              <div className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                {isVi
                  ? 'Khóa chỉ hiển thị MỘT LẦN. Hãy lưu ở nơi an toàn ngay bây giờ:'
                  : 'Shown ONCE only. Store securely now:'}
              </div>
              <div className="flex items-center gap-2">
                <code className="text-[11px] font-mono break-all flex-1 text-slate-900 dark:text-white">{rawTokenOnce}</code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(rawTokenOnce);
                    showToast(isVi ? 'Đã sao chép khóa API.' : 'Copied API token.', 'ok');
                  }}
                  className="p-1.5 rounded-md border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/40"
                  aria-label="Copy token"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {credentials.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              {credentials.map((c) => (
                <div
                  key={c.credentialId}
                  className="flex items-center justify-between gap-2 text-[11px] py-1.5 px-2 rounded-lg bg-slate-50 dark:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {c.label} · <span className="font-mono text-[10px]">{c.tokenPrefix}…</span>
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {c.appId} / {c.workspaceId} · {c.scopes.join(', ')}
                    </div>
                  </div>
                  {c.revokedAtMs ? (
                    <span className="text-[10px] text-rose-600 font-semibold shrink-0">{isVi ? 'Đã thu hồi' : 'Revoked'}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRevoke(c.credentialId)}
                      className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                      title={isVi ? 'Thu hồi khóa' : 'Revoke key'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </form>

        {/* Safe Automation Dry-Run Tester */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center gap-2">
            <Play className="w-4 h-4 text-slate-700 dark:text-slate-200" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              {isVi ? 'Mô phỏng Tự động hóa (Chạy thử an toàn)' : 'Automation Dry-Run Tester'}
            </h4>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isVi
              ? 'Mặc định luôn chạy Dry Run. Hành động gửi ra ngoài bị khóa cho tới khi owner duyệt.'
              : 'Always defaults to Dry Run. External dispatches stay blocked until owner approval.'}
          </p>
          <div className="space-y-2">
            <select
              value={autoAction}
              onChange={(e) =>
                setAutoAction(e.target.value as 'internal_notification' | 'sheet_append_contract' | 'external_webhook')
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="internal_notification">
                {isVi ? 'Thông báo nội bộ (chống trùng lặp)' : 'Internal notification (deduplicated)'}
              </option>
              <option value="sheet_append_contract">
                {isVi ? 'Kiểm tra hợp đồng ghi VinaSheet' : 'VinaSheet append contract check'}
              </option>
              <option value="external_webhook">
                {isVi ? 'Webhook ra ngoài (bị khóa mặc định)' : 'External webhook (locked by default)'}
              </option>
            </select>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={autoApprovalGate}
                onChange={(e) => setAutoApprovalGate(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>{isVi ? 'Bật cổng phê duyệt (Approval Gate)' : 'Require Approval Gate'}</span>
            </label>
          </div>
          <button
            type="button"
            disabled={autoRunning}
            onClick={() => void handleRunDryRun()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            {autoRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isVi ? 'Chạy thử Dry Run' : 'Run Dry Run'}</span>
          </button>
          {autoResult && (
            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-[11px] space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                {autoResult.status === 'completed' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-amber-600" />
                )}
                <span>
                  {autoResult.status} ({autoResult.mode})
                </span>
              </div>
              <div className="text-slate-600 dark:text-slate-300">{autoResult.summaryVi}</div>
            </div>
          )}
        </div>
      </div>

      {/* Live Ecosystem Audit Trail */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
            {isVi ? `Nhật ký Kiểm toán Kết nối (${audits.length})` : `Connect Audit Log (${audits.length})`}
          </h4>
        </div>
        {audits.length === 0 ? (
          <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
            {isVi ? 'Chưa có sự kiện nào trong phiên máy chủ hiện tại.' : 'No events recorded in the current server session yet.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
            {audits.map((a) => (
              <div key={a.auditId} className="px-4 py-2 flex items-center justify-between gap-2 text-[11px]">
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">{a.action}</span>
                  <span className="text-slate-500 dark:text-slate-400"> · {a.actor} · {a.reason}</span>
                </div>
                <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                  {a.outcome} · {new Date(a.timestampMs).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
