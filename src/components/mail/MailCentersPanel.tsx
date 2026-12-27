import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  GripVertical,
  Link2,
  Paperclip,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import { MailConnectionWizard } from './MailConnectionWizard';
import { buildVinaMailStressDataset } from '../../mail/stressDataset';
import {
  computeMailAnalytics,
  countTasksByStatus,
  detectDuplicateContacts,
  exportContactsToCsv,
  exportContactsToVCard,
  exportEventsToIcs,
} from '../../mail/mailEngines';
import { getMailText } from '../../mail/mailI18n';
import { PROVIDER_CAPABILITY_MATRIX, PROVIDER_DISPLAY_NAMES } from '../../mail/mailProviders';
import { addAccountGroup, addSimulatedAccount, reorderAccounts, runRulesOnInbox, type VinaMailState } from '../../mail/mailStore';
import type {
  MailCalendarEvent,
  MailContact,
  MailIntegrationItem,
  MailLanguage,
  MailProviderType,
  MailRule,
  MailTask,
  MailWorkspaceView,
} from '../../mail/types';

interface MailCentersPanelProps {
  view: Exclude<MailWorkspaceView, 'mail' | 'search'>;
  state: VinaMailState;
  lang: MailLanguage;
  integrations: MailIntegrationItem[];
  orgFilterId: string;
  onUpdateState: (updater: (prev: VinaMailState) => VinaMailState) => void;
  onOpenAccountInbox: (accountId: string) => void;
  onResetDemo: () => void;
  onNotify: (msg: string) => void;
}

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const MailCentersPanel: React.FC<MailCentersPanelProps> = ({
  view,
  state,
  lang,
  integrations,
  orgFilterId,
  onUpdateState,
  onOpenAccountInbox,
  onResetDemo,
  onNotify,
}) => {
  const txt = getMailText(lang);
  const [dragAccId, setDragAccId] = useState<string | null>(null);
  const [newAcc, setNewAcc] = useState({ displayName: '', email: '', provider: 'gmail' as MailProviderType, groupId: state.dataset.groups[0]?.id || '', orgId: state.dataset.organizations[0]?.id || '', imapHost: '' });
  const [newGroupName, setNewGroupName] = useState('');
  const [analyticsRange, setAnalyticsRange] = useState(7);
  const [taskLayout, setTaskLayout] = useState<'list' | 'kanban'>('list');
  const [contactSearch, setContactSearch] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newRule, setNewRule] = useState({ name: '', trigger: 'subject_match' as MailRule['trigger'], conditionValue: '', action: 'apply_label' as MailRule['action'], actionValue: 'Ưu tiên' });
  const [wizardOpen, setWizardOpen] = useState(false);
  const [setupItems, setSetupItems] = useState<Array<{
    id: string;
    label: string;
    status: string;
    requiredEnvVars: string[];
    callbackUrl?: string;
    noteVi: string;
    noteEn: string;
  }>>([]);
  const [setupLoaded, setSetupLoaded] = useState(false);
  const [retentionPolicy, setRetentionPolicy] = useState<'metadata_only' | 'recent_30d' | 'recent_90d' | 'full_authorized'>('recent_90d');
  const [stressResult, setStressResult] = useState<{ orgs: number; accounts: number; messages: number; unread: number; ms: number } | null>(null);
  const [disconnectTargetId, setDisconnectTargetId] = useState<string | null>(null);

  useEffect(() => {
    if (view !== 'integrations') return;
    let active = true;
    fetch('/api/mail/setup-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { services?: typeof setupItems } | null) => {
        if (!active || !data?.services) return;
        setSetupItems(data.services);
      })
      .catch(() => {
        // Leave fallback message when API unreachable
      })
      .finally(() => {
        if (active) setSetupLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [view]);

  const sortedAccounts = useMemo(() => [...state.dataset.accounts].sort((a, b) => a.order - b.order), [state.dataset.accounts]);
  const accountHealth = useMemo(() => {
    let connected = 0;
    let needsReconnect = 0;
    let error = 0;
    let paused = 0;
    for (const acc of state.dataset.accounts) {
      if (acc.status === 'connected') connected += 1;
      else if (acc.status === 'needs_reconnect') needsReconnect += 1;
      else if (acc.status === 'error') error += 1;
      else if (acc.status === 'paused') paused += 1;
    }
    return { connected, needsReconnect, error, paused };
  }, [state.dataset.accounts]);
  const analytics = useMemo(
    () => computeMailAnalytics({ accounts: state.dataset.accounts, messages: state.dataset.messages, rangeDays: analyticsRange, orgFilterId: orgFilterId || undefined }),
    [analyticsRange, orgFilterId, state.dataset.accounts, state.dataset.messages],
  );
  const dupContacts = useMemo(() => detectDuplicateContacts(state.dataset.contacts), [state.dataset.contacts]);
  const taskStats = useMemo(() => countTasksByStatus(state.dataset.tasks), [state.dataset.tasks]);

  const cardClass = 'rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3';

  if (view === 'accounts') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">{txt.nav.accounts} ({sortedAccounts.length})</h2>
            <p className="text-[11px] text-slate-500">
              {lang === 'en' ? 'Drag and drop accounts to reorder. No arbitrary account limit.' : 'Kéo thả để sắp xếp thứ tự tài khoản. Không giới hạn cứng số tài khoản.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              <Sparkles className="w-3.5 h-3.5" /> {txt.pro.openWizard}
            </button>
            <input
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder={lang === 'en' ? 'New group...' : 'Tên nhóm mới...'}
              className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => {
                if (!newGroupName.trim()) return;
                onUpdateState((s) => addAccountGroup(s, newGroupName, 'custom', '#6366f1'));
                setNewGroupName('');
                onNotify(lang === 'en' ? 'Account group added.' : 'Đã thêm nhóm tài khoản.');
              }}
              className="px-2.5 py-1 rounded bg-slate-800 text-white text-xs font-semibold"
            >
              + {lang === 'en' ? 'Group' : 'Nhóm'}
            </button>
          </div>
        </div>

        {/* Account Health Overview */}
        <div className={`${cardClass} space-y-2`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold">{txt.pro.accountHealthTitle}</span>
            <span className="text-[11px] text-slate-500">{txt.warnings.disconnectSafetyNote}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="rounded border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 px-2.5 py-1.5">
              <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold">{lang === 'en' ? 'Connected' : 'Đang kết nối'}</div>
              <div className="text-base font-bold">{accountHealth.connected}</div>
            </div>
            <div className="rounded border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/30 px-2.5 py-1.5">
              <div className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold">{lang === 'en' ? 'Needs Reconnect' : 'Cần kết nối lại'}</div>
              <div className="text-base font-bold">{accountHealth.needsReconnect}</div>
            </div>
            <div className="rounded border border-rose-200 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/30 px-2.5 py-1.5">
              <div className="text-[10px] text-rose-700 dark:text-rose-300 font-semibold">{lang === 'en' ? 'Error' : 'Lỗi'}</div>
              <div className="text-base font-bold">{accountHealth.error}</div>
            </div>
            <div className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-600 dark:text-slate-300 font-semibold">{lang === 'en' ? 'Paused' : 'Tạm dừng'}</div>
              <div className="text-base font-bold">{accountHealth.paused}</div>
            </div>
          </div>
        </div>

        {wizardOpen && (
          <MailConnectionWizard
            lang={lang}
            mode={state.mode}
            orgId={orgFilterId || state.dataset.organizations[0]?.id || 'prod'}
            groupId={state.dataset.groups[0]?.id || 'grp_default'}
            onClose={() => setWizardOpen(false)}
            onConnected={(account) => {
              const res = addSimulatedAccount(state, {
                displayName: account.displayName,
                email: account.email,
                provider: account.provider,
                groupId: account.groupId,
                orgId: account.orgId,
                color: account.color,
                imapHost: account.imapHost,
              });
              if (!res.ok) {
                onNotify(`${lang === 'en' ? 'Blocked' : 'Bị chặn'}: ${res.error}`);
                return;
              }
              onUpdateState(() => res.state);
              onNotify(lang === 'en' ? 'Account setup finished.' : 'Đã hoàn tất thiết lập tài khoản.');
            }}
          />
        )}

        {/* Add Account Form */}
        <div className={`${cardClass} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-end`}>
          <input value={newAcc.displayName} onChange={(e) => setNewAcc({ ...newAcc, displayName: e.target.value })} placeholder={lang === 'en' ? 'Display name' : 'Tên hiển thị'} className="text-xs px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent" />
          <input value={newAcc.email} onChange={(e) => setNewAcc({ ...newAcc, email: e.target.value })} placeholder="email@domain.example" className="text-xs px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent" />
          <select value={newAcc.provider} onChange={(e) => setNewAcc({ ...newAcc, provider: e.target.value as MailProviderType })} className="text-xs px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            {Object.entries(PROVIDER_DISPLAY_NAMES).filter(([k]) => k !== 'demo').map(([k, lbl]) => (
              <option key={k} value={k}>{lbl}</option>
            ))}
          </select>
          <select value={newAcc.groupId} onChange={(e) => setNewAcc({ ...newAcc, groupId: e.target.value })} className="text-xs px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            {state.dataset.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <input value={newAcc.imapHost} onChange={(e) => setNewAcc({ ...newAcc, imapHost: e.target.value })} placeholder={lang === 'en' ? 'IMAP host (optional)' : 'IMAP host (tùy chọn)'} className="text-xs px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent" />
          <button
            type="button"
            onClick={() => {
              const res = addSimulatedAccount(state, { ...newAcc, color: '#2563eb' });
              if (!res.ok) return onNotify(`${lang === 'en' ? 'Blocked' : 'Bị chặn'}: ${res.error}`);
              onUpdateState(() => res.state);
              setNewAcc({ ...newAcc, displayName: '', email: '', imapHost: '' });
              onNotify(lang === 'en' ? 'Account connected.' : 'Đã thêm tài khoản.');
            }}
            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> {txt.actions.addAccount}
          </button>
        </div>

        {/* Account Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {sortedAccounts.map((acc) => {
            const cap = PROVIDER_CAPABILITY_MATRIX[acc.provider];
            return (
              <div
                key={acc.id}
                draggable
                onDragStart={() => setDragAccId(acc.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragAccId && dragAccId !== acc.id) {
                    onUpdateState((s) => reorderAccounts(s, dragAccId, acc.id));
                  }
                  setDragAccId(null);
                }}
                className={`${cardClass} space-y-2 cursor-move`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="w-7 h-7 rounded-lg text-[10px] font-bold text-white flex items-center justify-center shrink-0" style={{ backgroundColor: acc.color }}>
                      {acc.avatarText}
                    </span>
                    <div className="min-w-0">
                      <button type="button" onClick={() => onOpenAccountInbox(acc.id)} className="text-xs font-bold truncate hover:underline block text-left">
                        {acc.displayName}
                      </button>
                      <div className="text-[11px] text-slate-500 truncate">{acc.email}</div>
                    </div>
                  </div>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${acc.status === 'connected' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'}`}>
                    {acc.status}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 flex flex-wrap gap-x-2 gap-y-0.5">
                  <span>{PROVIDER_DISPLAY_NAMES[acc.provider]}</span>
                  <span>• {acc.unreadCount} unread</span>
                  <span>• {acc.storageUsedMb || 0} MB</span>
                  <span>• {cap.syncMechanism}</span>
                </div>
                <div className="text-[10px] text-slate-400">{lang === 'en' ? cap.notesEn : cap.notesVi}</div>
                <div className="flex items-center gap-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, accounts: s.dataset.accounts.map((a) => a.id === acc.id ? { ...a, syncPaused: !a.syncPaused, status: !a.syncPaused ? 'paused' : 'connected' } : a) } }))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px]"
                  >
                    {acc.syncPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                    {acc.syncPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, accounts: s.dataset.accounts.map((a) => a.id === acc.id ? { ...a, status: state.mode === 'demo' ? 'connected' : 'requires_config', lastSyncAtMs: Date.now() } : a) } }))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px]"
                  >
                    <RefreshCw className="w-3 h-3" /> Reconnect
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisconnectTargetId((prev) => (prev === acc.id ? null : acc.id))}
                    className="ml-auto p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    title={lang === 'en' ? 'Disconnect options' : 'Tùy chọn ngắt kết nối'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {disconnectTargetId === acc.id && (
                  <div className="mt-1.5 p-2 rounded border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 space-y-1.5 text-[10px]">
                    <div className="text-rose-700 dark:text-rose-300">{txt.warnings.disconnectSafetyNote}</div>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, accounts: s.dataset.accounts.map((a) => (a.id === acc.id ? { ...a, status: 'disconnected', syncPaused: true } : a)) } }));
                          setDisconnectTargetId(null);
                          onNotify(txt.pro.disconnectOnly);
                        }}
                        className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-semibold"
                      >
                        {txt.pro.disconnectOnly}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateState((s) => ({
                            ...s,
                            dataset: {
                              ...s.dataset,
                              accounts: s.dataset.accounts.filter((a) => a.id !== acc.id),
                              messages: s.dataset.messages.filter((m) => m.accountId !== acc.id),
                            },
                          }));
                          setDisconnectTargetId(null);
                          onNotify(txt.pro.clearCache);
                        }}
                        className="px-2 py-0.5 rounded bg-amber-600 text-white font-semibold"
                      >
                        {txt.pro.clearCache}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateState((s) => ({
                            ...s,
                            dataset: {
                              ...s.dataset,
                              accounts: s.dataset.accounts.filter((a) => a.id !== acc.id),
                              messages: s.dataset.messages.filter((m) => m.accountId !== acc.id),
                            },
                          }));
                          setDisconnectTargetId(null);
                          onNotify(state.mode === 'demo' ? `[DEMO] ${txt.pro.revokeOAuth}` : txt.pro.revokeOAuth);
                        }}
                        className="px-2 py-0.5 rounded bg-rose-600 text-white font-semibold"
                      >
                        {txt.pro.revokeOAuth}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (view === 'shared') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        <h2 className="text-sm font-bold flex items-center gap-1.5"><Users className="w-4 h-4 text-teal-600" /> {txt.nav.shared} ({state.dataset.sharedInboxes.length})</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {state.dataset.sharedInboxes.map((si) => (
            <div key={si.id} className={`${cardClass} space-y-1.5`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">{si.name}</span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">SLA {si.slaResponseMinutes}m</span>
              </div>
              <div className="text-[11px] text-slate-500">{si.email}</div>
              <div className="flex gap-3 text-[11px] pt-1">
                <span className="text-blue-600 font-semibold">Open: {si.openCount}</span>
                <span className="text-amber-600 font-semibold">Pending: {si.pendingCount}</span>
                <span className="text-emerald-600 font-semibold">Resolved: {si.resolvedCount}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'rules') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold flex items-center gap-1.5"><Zap className="w-4 h-4 text-amber-500" /> {txt.nav.rules} ({state.dataset.rules.length})</h2>
          <div className="flex gap-2">
            <button type="button" onClick={() => { onUpdateState((s) => runRulesOnInbox(s, true)); onNotify(lang === 'en' ? 'Rule simulation completed.' : 'Đã chạy mô phỏng quy tắc.'); }} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-semibold">
              {lang === 'en' ? 'Simulate' : 'Mô phỏng'}
            </button>
            <button type="button" onClick={() => { onUpdateState((s) => runRulesOnInbox(s, false)); onNotify(lang === 'en' ? 'Rules executed with duplicate guard.' : 'Đã thực thi quy tắc (chống lặp).'); }} className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-semibold">
              {lang === 'en' ? 'Run Now' : 'Chạy ngay'}
            </button>
          </div>
        </div>

        <div className={`${cardClass} grid grid-cols-1 sm:grid-cols-6 gap-2`}>
          <input value={newRule.name} onChange={(e) => setNewRule({ ...newRule, name: e.target.value })} placeholder={lang === 'en' ? 'Rule name' : 'Tên quy tắc'} className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent sm:col-span-2" />
          <select value={newRule.trigger} onChange={(e) => setNewRule({ ...newRule, trigger: e.target.value as MailRule['trigger'] })} className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            <option value="subject_match">Subject match</option>
            <option value="sender_match">Sender match</option>
            <option value="keyword_match">Keyword match</option>
            <option value="has_attachment">Has attachment</option>
            <option value="domain_match">Domain match</option>
          </select>
          <input value={newRule.conditionValue} onChange={(e) => setNewRule({ ...newRule, conditionValue: e.target.value })} placeholder={lang === 'en' ? 'Keyword...' : 'Từ khóa...'} className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent" />
          <select value={newRule.action} onChange={(e) => setNewRule({ ...newRule, action: e.target.value as MailRule['action'] })} className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            <option value="apply_label">Apply label</option>
            <option value="mark_important">Mark important</option>
            <option value="create_task">Create task</option>
            <option value="archive">Archive</option>
            <option value="notify_user">Notify</option>
          </select>
          <button
            type="button"
            onClick={() => {
              if (!newRule.name.trim()) return;
              const rule: MailRule = { id: `rule_user_${Date.now()}`, ownerUid: 'demo_user_owner', orgId: state.dataset.organizations[0]?.id || 'prod', name: newRule.name, enabled: true, priority: 1, trigger: newRule.trigger, conditionValue: newRule.conditionValue, action: newRule.action, actionValue: newRule.actionValue, autoReplyAuthorized: false, runCount: 0 };
              onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, rules: [rule, ...s.dataset.rules] } }));
              setNewRule({ ...newRule, name: '', conditionValue: '' });
            }}
            className="px-3 py-1 rounded bg-slate-900 text-white text-xs font-bold"
          >
            + {lang === 'en' ? 'Add Rule' : 'Thêm'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {state.dataset.rules.map((r) => (
            <div key={r.id} className={`${cardClass} flex items-center justify-between gap-2 text-xs`}>
              <div className="min-w-0">
                <div className="font-semibold truncate">{r.name}</div>
                <div className="text-[11px] text-slate-500">{r.trigger}: "{r.conditionValue}" → {r.action} ({r.runCount} runs)</div>
              </div>
              <input type="checkbox" checked={r.enabled} onChange={() => onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, rules: s.dataset.rules.map((x) => x.id === r.id ? { ...x, enabled: !x.enabled } : x) } }))} />
            </div>
          ))}
        </div>

        {state.ruleLogs.length > 0 && (
          <div className={cardClass}>
            <div className="text-xs font-bold mb-2">{lang === 'en' ? 'Execution Log' : 'Nhật ký thực thi'} ({state.ruleLogs.length})</div>
            <div className="max-h-48 overflow-y-auto space-y-1 text-[11px]">
              {state.ruleLogs.slice(0, 20).map((log) => (
                <div key={log.id} className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-1">
                  <span className="truncate font-medium">{log.ruleName} — {log.subject}</span>
                  <span className="text-slate-500 shrink-0">{log.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (view === 'calendar') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold flex items-center gap-1.5"><Calendar className="w-4 h-4 text-blue-600" /> {txt.nav.calendar} ({state.dataset.calendarEvents.length})</h2>
          <button type="button" onClick={() => downloadTextFile('vinamail-events.ics', exportEventsToIcs(state.dataset.calendarEvents), 'text/calendar')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            <Download className="w-3.5 h-3.5" /> Export .ics
          </button>
        </div>
        <div className="flex gap-2">
          <input value={newEventTitle} onChange={(e) => setNewEventTitle(e.target.value)} placeholder={lang === 'en' ? 'New meeting title...' : 'Tiêu đề cuộc họp mới...'} className="flex-1 text-xs px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <button
            type="button"
            onClick={() => {
              if (!newEventTitle.trim()) return;
              const ev: MailCalendarEvent = { id: `ev_user_${Date.now()}`, orgId: state.dataset.organizations[0]?.id || 'prod', ownerUid: 'demo_user_owner', calendarName: 'VinaMail', kind: 'business', title: newEventTitle.trim(), description: '', location: 'VinaMeet', startAtMs: Date.now() + 86_400_000, endAtMs: Date.now() + 90_000_000, timezone: 'Asia/Ho_Chi_Minh', recurrence: 'none', attendees: [], myResponse: 'accepted', reminderMinutes: 15 };
              onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, calendarEvents: [ev, ...s.dataset.calendarEvents] } }));
              setNewEventTitle('');
            }}
            className="px-3 py-1.5 rounded bg-blue-600 text-white text-xs font-bold"
          >
            + {lang === 'en' ? 'Event' : 'Thêm'}
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {state.dataset.calendarEvents.slice(0, 36).map((ev) => (
            <div key={ev.id} className={`${cardClass} text-xs space-y-1`}>
              <div className="font-bold truncate">{ev.title}</div>
              <div className="text-[11px] text-slate-500">{new Date(ev.startAtMs).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} • {ev.location}</div>
              <div className="flex gap-1 pt-1">
                {(['accepted', 'tentative', 'declined'] as const).map((resp) => (
                  <button
                    key={resp}
                    type="button"
                    onClick={() => onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, calendarEvents: s.dataset.calendarEvents.map((x) => x.id === ev.id ? { ...x, myResponse: resp } : x) } }))}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${ev.myResponse === resp ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
                  >
                    {resp}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'contacts') {
    const filteredContacts = state.dataset.contacts.filter((c) => !contactSearch.trim() || `${c.name} ${c.emails.join(' ')} ${c.company}`.toLowerCase().includes(contactSearch.toLowerCase()));
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">{txt.nav.contacts} ({state.dataset.contacts.length})</h2>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => downloadTextFile('vinamail-contacts.csv', exportContactsToCsv(state.dataset.contacts), 'text/csv')} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">CSV</button>
            <button type="button" onClick={() => downloadTextFile('vinamail-contacts.vcf', exportContactsToVCard(state.dataset.contacts), 'text/vcard')} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">vCard</button>
          </div>
        </div>
        {dupContacts.length > 0 && (
          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs flex justify-between items-center">
            <span>{lang === 'en' ? `Detected ${dupContacts.length} potential duplicate email(s).` : `Phát hiện ${dupContacts.length} liên hệ có khả năng trùng email.`}</span>
            <button
              type="button"
              onClick={() => {
                const dupIds = new Set(dupContacts.map(([, b]) => b.id));
                onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, contacts: s.dataset.contacts.filter((c) => !dupIds.has(c.id)) } }));
                onNotify(lang === 'en' ? 'Duplicates merged safely.' : 'Đã gộp các liên hệ trùng.');
              }}
              className="px-2 py-0.5 rounded bg-amber-600 text-white text-[11px] font-semibold"
            >
              {lang === 'en' ? 'Merge Confirmed' : 'Xác nhận gộp'}
            </button>
          </div>
        )}
        <input value={contactSearch} onChange={(e) => setContactSearch(e.target.value)} placeholder={lang === 'en' ? 'Filter contacts...' : 'Tìm kiếm danh bạ...'} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {filteredContacts.slice(0, 48).map((c: MailContact) => (
            <div key={c.id} className={`${cardClass} text-xs space-y-0.5`}>
              <div className="font-bold">{c.name}</div>
              <div className="text-[11px] text-blue-600 truncate">{c.emails[0]}</div>
              <div className="text-[11px] text-slate-500">{c.jobTitle} • {c.company}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'tasks') {
    const cols: Array<MailTask['status']> = ['todo', 'in_progress', 'done'];
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">{txt.nav.tasks} ({state.dataset.tasks.length} • {taskStats.overdue} overdue)</h2>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setTaskLayout('list')} className={`px-2 py-1 rounded text-[11px] font-semibold ${taskLayout === 'list' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>List</button>
            <button type="button" onClick={() => setTaskLayout('kanban')} className={`px-2 py-1 rounded text-[11px] font-semibold ${taskLayout === 'kanban' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>Kanban</button>
          </div>
        </div>
        <div className="flex gap-2">
          <input value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder={lang === 'en' ? 'New task title...' : 'Tên công việc mới...'} className="flex-1 text-xs px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <button
            type="button"
            onClick={() => {
              if (!newTaskTitle.trim()) return;
              const t: MailTask = { id: `tsk_user_${Date.now()}`, orgId: state.dataset.organizations[0]?.id || 'prod', ownerUid: 'demo_user_owner', title: newTaskTitle.trim(), description: '', assigneeUserId: state.dataset.users[0]?.id || '', priority: 'medium', status: 'todo', dueAtMs: Date.now() + 86_400_000, attachmentsCount: 0, comments: [] };
              onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, tasks: [t, ...s.dataset.tasks] } }));
              setNewTaskTitle('');
            }}
            className="px-3 py-1.5 rounded bg-blue-600 text-white text-xs font-bold"
          >
            + Task
          </button>
        </div>
        {taskLayout === 'kanban' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {cols.map((col) => (
              <div key={col} className={`${cardClass} space-y-2`}>
                <div className="text-xs font-bold uppercase">{col.replace('_', ' ')} ({state.dataset.tasks.filter((t) => t.status === col).length})</div>
                <div className="space-y-1.5 max-h-[55vh] overflow-y-auto">
                  {state.dataset.tasks.filter((t) => t.status === col).slice(0, 20).map((t) => (
                    <div key={t.id} className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-[11px] space-y-1">
                      <div className="font-semibold">{t.title}</div>
                      <select
                        value={t.status}
                        onChange={(e) => onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, tasks: s.dataset.tasks.map((x) => x.id === t.id ? { ...x, status: e.target.value as MailTask['status'] } : x) } }))}
                        className="text-[10px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1 py-0.5"
                      >
                        {cols.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1.5">
            {state.dataset.tasks.slice(0, 40).map((t) => (
              <div key={t.id} className={`${cardClass} flex items-center justify-between gap-2 text-xs`}>
                <div className="truncate font-medium">{t.title}</div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 shrink-0">{t.priority} • {t.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (view === 'attachments') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        <h2 className="text-sm font-bold flex items-center gap-1.5"><Paperclip className="w-4 h-4" /> {txt.nav.attachments} ({state.dataset.attachments.length})</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {state.dataset.attachments.slice(0, 45).map((att) => (
            <div key={att.id} className={`${cardClass} flex items-center justify-between gap-2 text-xs`}>
              <div className="min-w-0">
                <div className="font-semibold truncate">{att.filename}</div>
                <div className="text-[10px] text-slate-500">{(att.sizeBytes / 1024).toFixed(0)} KB • {att.malwareStatus}</div>
              </div>
              <button type="button" onClick={() => onNotify(`Saved ${att.filename} to VinaDrive (Demo ref)`)} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px] shrink-0">
                VinaDrive
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'templates') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        <h2 className="text-sm font-bold">{txt.nav.templates} ({state.dataset.templates.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {state.dataset.templates.map((tpl) => (
            <div key={tpl.id} className={`${cardClass} text-xs space-y-1`}>
              <div className="font-bold">{tpl.name}</div>
              <div className="text-[10px] uppercase text-blue-600">{tpl.category}</div>
              <div className="text-[11px] text-slate-500 whitespace-pre-wrap">{tpl.bodyText}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'signatures') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        <h2 className="text-sm font-bold">{txt.nav.signatures} ({state.dataset.signatures.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {state.dataset.signatures.map((sig) => (
            <div key={sig.id} className={`${cardClass} text-xs space-y-1`}>
              <div className="font-bold">{sig.name}</div>
              <div>{sig.fullName} — {sig.position}</div>
              <div className="text-slate-500">{sig.company} • {sig.phone} • {sig.website}</div>
              <div className="text-[10px] text-slate-400 italic">{sig.disclaimer}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'notifications') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-1.5"><Bell className="w-4 h-4" /> {txt.nav.notifications}</h2>
          <button type="button" onClick={() => onUpdateState((s) => ({ ...s, dataset: { ...s.dataset, notifications: s.dataset.notifications.map((n) => ({ ...n, read: true })) } }))} className="text-xs font-semibold text-blue-600 hover:underline">
            {lang === 'en' ? 'Mark all read' : 'Đọc tất cả'}
          </button>
        </div>
        <div className="space-y-2">
          {state.dataset.notifications.map((n) => (
            <div key={n.id} className={`${cardClass} text-xs ${n.read ? 'opacity-65' : 'border-l-4 border-l-blue-600'}`}>
              <div className="font-bold">{n.title}</div>
              <div className="text-[11px] text-slate-500">{n.preview}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'analytics') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-blue-600" /> {txt.nav.analytics}
            {analytics.isDemoData && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-bold">DEMO</span>}
          </h2>
          <div className="flex gap-1">
            {[1, 7, 30].map((d) => (
              <button key={d} type="button" onClick={() => setAnalyticsRange(d)} className={`px-2 py-0.5 rounded text-[11px] font-semibold ${analyticsRange === d ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                {d === 1 ? 'Today' : `${d}d`}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          {[
            ['Connected Accounts', analytics.totalAccounts],
            ['Unread Messages', analytics.unreadCount],
            ['Inbound / Outbound', `${analytics.inboundVolume} / ${analytics.outboundVolume}`],
            ['SLA Compliance', `${analytics.slaCompliancePercent}%`],
          ].map(([k, v]) => (
            <div key={String(k)} className={cardClass}>
              <div className="text-[11px] text-slate-500">{k}</div>
              <div className="text-lg font-bold mt-0.5">{v}</div>
            </div>
          ))}
        </div>
        <div className={cardClass}>
          <div className="text-xs font-bold mb-2">{lang === 'en' ? 'Volume by Account' : 'Lưu lượng theo tài khoản'}</div>
          <div className="space-y-1.5">
            {analytics.volumeByAccount.slice(0, 10).map((row) => (
              <div key={row.accountId} className="flex items-center gap-2 text-[11px]">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: row.color }} />
                <span className="truncate flex-1">{row.email}</span>
                <span className="font-bold">{row.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (view === 'integrations') {
    const setupBadgeClass = (st: string) => {
      if (st === 'PRODUCTION VERIFIED' || st === 'CONNECTION TEST PASSED') return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300';
      if (st === 'CONFIGURED') return 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300';
      if (st === 'CONNECTION TEST FAILED') return 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300';
      return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
    };

    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-600" /> {txt.pro.setupCenterTitle} ({setupItems.length || 13})
            </h2>
            <span className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">{txt.pro.envNotVerifiedNote}</span>
          </div>
          {setupItems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {setupItems.map((svc) => (
                <div key={svc.id} className={`${cardClass} text-xs space-y-1.5`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{svc.label}</span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${setupBadgeClass(svc.status)}`}>
                      {svc.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">{lang === 'en' ? svc.noteEn : svc.noteVi}</div>
                  {svc.callbackUrl && (
                    <div className="flex items-center gap-1.5 text-[10px] font-mono bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded">
                      <span className="truncate flex-1" title={svc.callbackUrl}>{txt.pro.callbackUrlLabel}: {svc.callbackUrl}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(svc.callbackUrl || '').catch(() => {});
                          onNotify(lang === 'en' ? 'Callback URL copied.' : 'Đã sao chép Callback URL.');
                        }}
                        className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0"
                        title="Copy"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <div className="text-[10px] font-mono text-slate-400">Env: {svc.requiredEnvVars.join(', ')}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className={`${cardClass} text-[11px] text-slate-500`}>
              {setupLoaded
                ? (lang === 'en' ? 'Setup status endpoint unavailable in this offline preview.' : 'Không thể truy vấn trạng thái thiết lập từ máy chủ trong phiên xem trước này.')
                : (lang === 'en' ? 'Loading live setup readiness...' : 'Đang tải trạng thái thiết lập...')}
            </div>
          )}
        </div>

        <h2 className="text-sm font-bold flex items-center gap-1.5"><Link2 className="w-4 h-4 text-blue-600" /> {txt.nav.integrations} ({integrations.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {integrations.map((item) => (
            <div key={item.id} className={`${cardClass} text-xs space-y-1`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{item.name}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${item.status === 'VERIFIED' || item.status === 'CONFIGURED' ? 'bg-emerald-100 text-emerald-700' : item.status === 'DEMO_SIMULATED' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                  {item.status}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">{lang === 'en' ? item.setupSummaryEn : item.setupSummaryVi}</div>
              <div className="text-[10px] font-mono text-slate-400">Env: {item.requiredEnvVars.join(', ')}</div>
              <div className="text-[10px] text-amber-600 dark:text-amber-400">{lang === 'en' ? item.freeTierNoteEn : item.freeTierNoteVi}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'security' || view === 'admin') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        <h2 className="text-sm font-bold flex items-center gap-1.5"><Shield className="w-4 h-4 text-emerald-600" /> {view === 'security' ? txt.nav.security : txt.nav.admin}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          <div className={cardClass}><div className="font-bold">Organizations</div><div className="text-lg font-bold">{state.dataset.organizations.length}</div></div>
          <div className={cardClass}><div className="font-bold">Departments / Users</div><div className="text-lg font-bold">{state.dataset.departments.length} / {state.dataset.users.length}</div></div>
          <div className={cardClass}><div className="font-bold">Audit Events</div><div className="text-lg font-bold">{state.auditLogs.length}</div></div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-bold mb-1.5 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {lang === 'en' ? 'Active Security Guards' : 'Cơ chế bảo mật đang bật'}</div>
          <ul className="text-[11px] space-y-1 list-disc pl-4 text-slate-600 dark:text-slate-300">
            <li>HTML Email Sanitizer (strips scripts, iframes, event handlers, unsafe URIs)</li>
            <li>Remote image & tracking-pixel blocking enabled by default</li>
            <li>Generic IMAP/SMTP SSRF private IP / localhost / metadata host blocker</li>
            <li>Server-side AES-256-GCM token encryption key boundary (`MAIL_TOKEN_ENCRYPTION_KEY`)</li>
            <li>Admins do not automatically gain access to private mailbox contents</li>
          </ul>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-bold mb-2">{lang === 'en' ? 'Audit Log' : 'Nhật ký bảo mật & thao tác'}</div>
          <div className="max-h-56 overflow-y-auto space-y-1 text-[11px]">
            {state.auditLogs.slice(0, 25).map((log) => (
              <div key={log.id} className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-1">
                <span><strong>{log.action}</strong> — {log.target}</span>
                <span className="text-slate-400 shrink-0">{new Date(log.atMs).toLocaleTimeString(lang === 'en' ? 'en-US' : 'vi-VN')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // settings
  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
      <h2 className="text-sm font-bold">{txt.nav.settings}</h2>
      <div className={`${cardClass} space-y-3 text-xs max-w-2xl`}>
        <label className="flex items-center justify-between gap-2">
          <span>{lang === 'en' ? 'List Density' : 'Mật độ hiển thị'}</span>
          <select value={state.preferences.density} onChange={(e) => onUpdateState((s) => ({ ...s, preferences: { ...s.preferences, density: e.target.value as 'compact' | 'comfortable' } }))} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            <option value="compact">Compact</option>
            <option value="comfortable">Comfortable</option>
          </select>
        </label>
        <label className="flex items-center justify-between gap-2">
          <span>{lang === 'en' ? 'Block remote images by default' : 'Chặn ảnh từ xa mặc định'}</span>
          <input type="checkbox" checked={state.preferences.blockRemoteImages} onChange={(e) => onUpdateState((s) => ({ ...s, preferences: { ...s.preferences, blockRemoteImages: e.target.checked } }))} />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span>{lang === 'en' ? 'Warn on external recipients' : 'Cảnh báo người nhận ngoài tổ chức'}</span>
          <input type="checkbox" checked={state.preferences.warnExternalRecipients} onChange={(e) => onUpdateState((s) => ({ ...s, preferences: { ...s.preferences, warnExternalRecipients: e.target.checked } }))} />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span>{lang === 'en' ? 'AI Mail Assistant enabled' : 'Bật Trợ lý AI email'}</span>
          <input type="checkbox" checked={state.preferences.aiAssistantEnabled} onChange={(e) => onUpdateState((s) => ({ ...s, preferences: { ...s.preferences, aiAssistantEnabled: e.target.checked } }))} />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span>{lang === 'en' ? 'Undo-send delay window (sec)' : 'Trì hoãn hoàn tác gửi (giây)'}</span>
          <input type="number" min={0} max={30} value={state.preferences.undoSendDelaySec} onChange={(e) => onUpdateState((s) => ({ ...s, preferences: { ...s.preferences, undoSendDelaySec: Number(e.target.value) || 0 } }))} className="w-20 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-right" />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span>{txt.pro.retentionLabel}</span>
          <select value={retentionPolicy} onChange={(e) => setRetentionPolicy(e.target.value as typeof retentionPolicy)} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            <option value="metadata_only">{lang === 'en' ? 'Metadata only' : 'Chỉ siêu dữ liệu'}</option>
            <option value="recent_30d">{lang === 'en' ? 'Last 30 days' : '30 ngày gần nhất'}</option>
            <option value="recent_90d">{lang === 'en' ? 'Last 90 days' : '90 ngày gần nhất'}</option>
            <option value="full_authorized">{lang === 'en' ? 'Full authorized mailbox' : 'Toàn bộ khi được cấp phép'}</option>
          </select>
        </label>
        <div className="text-[11px] text-slate-500">{txt.warnings.undoWindowNote}</div>
        {state.mode === 'demo' && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onResetDemo} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold">
                <RotateCcw className="w-3.5 h-3.5" /> {txt.actions.resetDemo}
              </button>
              <button
                type="button"
                onClick={() => {
                  const ds = buildVinaMailStressDataset();
                  const unread = ds.accounts.reduce((sum, a) => sum + a.unreadCount, 0);
                  setStressResult({
                    orgs: ds.organizations.length,
                    accounts: ds.accounts.length,
                    messages: ds.messageMetadata.length,
                    unread,
                    ms: ds.generatedInMs,
                  });
                  onNotify(lang === 'en' ? `Stress benchmark completed in ${ds.generatedInMs} ms.` : `Hoàn tất benchmark trong ${ds.generatedInMs} ms.`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
              >
                <Activity className="w-3.5 h-3.5" /> {txt.pro.stressTestBtn}
              </button>
            </div>
            {stressResult && (
              <div className="p-2.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-[11px] space-y-0.5">
                <div className="font-bold">{lang === 'en' ? 'Opt-In Stress Benchmark Result (Normal inbox untouched)' : 'Kết quả Benchmark Stress-Test (Không ghi đè hộp thư demo thường)'}</div>
                <div>{stressResult.orgs} orgs • {stressResult.accounts} accounts • {stressResult.messages.toLocaleString()} metadata records • {stressResult.unread.toLocaleString()} unread</div>
                <div>{lang === 'en' ? 'Generation time' : 'Thời gian sinh dữ liệu'}: <strong>{stressResult.ms} ms</strong></div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
