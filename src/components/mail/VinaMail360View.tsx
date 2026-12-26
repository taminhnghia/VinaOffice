import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Archive,
  Bell,
  Calendar,
  CheckSquare,
  ChevronLeft,
  Clock,
  FileText,
  Folder,
  Inbox,
  Link2,
  Mail,
  Menu,
  MoreHorizontal,
  Paperclip,
  PenSquare,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { buildSearchSuggestions, filterMailMessages } from '../../mail/mailEngines';
import { getMailText } from '../../mail/mailI18n';
import { clearDemoOverlay, createInitialMailState, addInternalComment, sendComposedEmail, type VinaMailState } from '../../mail/mailStore';
import type {
  MailCalendarEvent,
  MailContact,
  MailDraft,
  MailFolderId,
  MailIntegrationItem,
  MailLanguage,
  MailMessage,
  MailTask,
  MailWorkspaceView,
} from '../../mail/types';
import { MailCentersPanel } from './MailCentersPanel';
import { MailComposerModal } from './MailComposerModal';
import { MailReadingPane } from './MailReadingPane';

interface VinaMail360ViewProps {
  lang: MailLanguage;
  onBackToOffice?: () => void;
  initialSubPath?: string;
}

const FOLDER_ICONS: Record<MailFolderId, React.ElementType> = {
  unified: Inbox,
  inbox: Mail,
  unread: Mail,
  starred: Star,
  important: Sparkles,
  sent: Send,
  drafts: FileText,
  scheduled: Clock,
  snoozed: Clock,
  archive: Archive,
  spam: Shield,
  trash: Trash2,
  attachments: Paperclip,
};

const PAGE_SIZE = 40;

const CLIENT_FALLBACK_INTEGRATIONS: MailIntegrationItem[] = [
  { id: 'google_oauth', category: 'google_oauth', name: 'Google OAuth 2.0', status: 'DEMO_SIMULATED', requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'], setupSummaryVi: 'Cấu hình OAuth Web Client trên Google Cloud Console.', setupSummaryEn: 'Configure Google Cloud OAuth Web Client.', enabled: false, freeTierNoteVi: 'Cần xác minh ứng dụng khi mở rộng phạm vi nhạy cảm.', freeTierNoteEn: 'Requires OAuth verification for sensitive scopes.' },
  { id: 'gmail_api', category: 'gmail_api', name: 'Gmail API', status: 'DEMO_SIMULATED', requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], setupSummaryVi: 'Sử dụng History ID incremental sync.', setupSummaryEn: 'Uses History ID incremental sync.', enabled: false, freeTierNoteVi: 'Theo quota Google Cloud.', freeTierNoteEn: 'Subject to Google Cloud quota.' },
  { id: 'google_calendar', category: 'google_calendar', name: 'Google Calendar', status: 'NOT_CONFIGURED', requiredEnvVars: ['GOOGLE_CLIENT_ID'], setupSummaryVi: 'Đồng bộ lịch 2 chiều tùy chọn.', setupSummaryEn: 'Optional two-way calendar sync.', enabled: false, freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
  { id: 'google_contacts', category: 'google_contacts', name: 'Google Contacts', status: 'NOT_CONFIGURED', requiredEnvVars: ['GOOGLE_CLIENT_ID'], setupSummaryVi: 'Bật People API khi cần.', setupSummaryEn: 'Enable People API when needed.', enabled: false, freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
  { id: 'microsoft_entra', category: 'microsoft_entra', name: 'Microsoft Entra ID', status: 'DEMO_SIMULATED', requiredEnvVars: ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET', 'MICROSOFT_TENANT_ID'], setupSummaryVi: 'App Registration với PKCE.', setupSummaryEn: 'App Registration with PKCE.', enabled: false, freeTierNoteVi: 'Tùy gói Microsoft.', freeTierNoteEn: 'Depends on Microsoft tier.' },
  { id: 'microsoft_graph', category: 'microsoft_graph', name: 'Microsoft Graph Mail', status: 'DEMO_SIMULATED', requiredEnvVars: ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET'], setupSummaryVi: 'Delta Query & Shared Mailboxes.', setupSummaryEn: 'Delta Query & Shared Mailboxes.', enabled: false, freeTierNoteVi: 'Tùy gói Microsoft 365.', freeTierNoteEn: 'Depends on Microsoft 365 plan.' },
  { id: 'generic_imap', category: 'generic_imap', name: 'Generic IMAP (TLS)', status: 'DEMO_SIMULATED', requiredEnvVars: ['MAIL_TOKEN_ENCRYPTION_KEY'], setupSummaryVi: 'Chặn SSRF nội bộ; không giữ IDLE trên serverless.', setupSummaryEn: 'SSRF blocked; no IDLE in serverless.', enabled: false, freeTierNoteVi: 'Cần worker nền riêng trên production.', freeTierNoteEn: 'Needs external worker in production.' },
  { id: 'generic_smtp', category: 'generic_smtp', name: 'Generic SMTP (TLS)', status: 'DEMO_SIMULATED', requiredEnvVars: ['MAIL_TOKEN_ENCRYPTION_KEY'], setupSummaryVi: 'TLS 465/587, mã hóa AES-256-GCM.', setupSummaryEn: 'TLS 465/587, AES-256-GCM encrypted.', enabled: false, freeTierNoteVi: 'Tùy mail host.', freeTierNoteEn: 'Depends on mail host.' },
  { id: 'zoho_mail', category: 'zoho_mail', name: 'Zoho Mail API', status: 'DEMO_SIMULATED', requiredEnvVars: ['ZOHO_CLIENT_ID', 'ZOHO_CLIENT_SECRET'], setupSummaryVi: 'OAuth2 theo vùng dữ liệu Zoho.', setupSummaryEn: 'Regional Zoho OAuth2.', enabled: false, freeTierNoteVi: 'Tùy gói Zoho.', freeTierNoteEn: 'Depends on Zoho plan.' },
  { id: 'object_storage', category: 'object_storage', name: 'Object Storage', status: 'NOT_CONFIGURED', requiredEnvVars: ['FIREBASE_STORAGE_BUCKET', 'R2_BUCKET_NAME'], setupSummaryVi: 'Lưu tệp đính kèm lớn ngoài Firestore.', setupSummaryEn: 'Store large attachments outside Firestore.', enabled: false, freeTierNoteVi: 'Có free tier giới hạn.', freeTierNoteEn: 'Limited free tier.' },
  { id: 'background_worker', category: 'background_worker', name: 'Background Worker', status: 'NOT_CONFIGURED', requiredEnvVars: ['MAIL_WORKER_SECRET'], setupSummaryVi: 'Worker đồng bộ rời cho production.', setupSummaryEn: 'External sync worker for production.', enabled: false, freeTierNoteVi: 'Ngoài giới hạn Vercel serverless.', freeTierNoteEn: 'External to Vercel serverless.' },
  { id: 'scheduler', category: 'scheduler', name: 'Sync Scheduler', status: 'NOT_CONFIGURED', requiredEnvVars: ['CRON_SECRET'], setupSummaryVi: 'Kích hoạt sync theo lịch giới hạn.', setupSummaryEn: 'Triggers bounded scheduled sync.', enabled: false, freeTierNoteVi: 'Tùy gói hosting.', freeTierNoteEn: 'Depends on host.' },
  { id: 'webhooks', category: 'webhooks', name: 'Push Webhooks', status: 'NOT_CONFIGURED', requiredEnvVars: ['MAIL_WEBHOOK_SECRET'], setupSummaryVi: 'Nhận thông báo đẩy từ provider.', setupSummaryEn: 'Receives provider push notifications.', enabled: false, freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
  { id: 'ai_provider', category: 'ai_provider', name: 'AI Mail Assistant', status: 'DEMO_SIMULATED', requiredEnvVars: ['GEMINI_API_KEY'], setupSummaryVi: 'Dùng chung GEMINI_API_KEY server-side.', setupSummaryEn: 'Reuses server-side GEMINI_API_KEY.', enabled: false, freeTierNoteVi: 'Kiểm soát chi phí bởi chủ sở hữu.', freeTierNoteEn: 'Owner-controlled usage & cost.' },
  { id: 'monitoring', category: 'monitoring', name: 'Monitoring', status: 'NOT_CONFIGURED', requiredEnvVars: ['SENTRY_DSN'], setupSummaryVi: 'Theo dõi độ trễ & lỗi sync.', setupSummaryEn: 'Monitors sync latency & errors.', enabled: false, freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
  { id: 'error_tracking', category: 'error_tracking', name: 'Error Tracking', status: 'NOT_CONFIGURED', requiredEnvVars: ['SENTRY_DSN'], setupSummaryVi: 'Cảnh báo lỗi token hết hạn.', setupSummaryEn: 'Alerts on expired token errors.', enabled: false, freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
];

// Server integration status is loaded dynamically via GET /api/mail/integrations

export const VinaMail360View: React.FC<VinaMail360ViewProps> = ({ lang, onBackToOffice, initialSubPath }) => {
  const txt = getMailText(lang);
  const envMode: 'demo' | 'production' =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_MAIL_MODE === 'production' ? 'production' : 'demo';

  const [state, setState] = useState<VinaMailState>(() => createInitialMailState(envMode));
  const [view, setView] = useState<MailWorkspaceView>(() => {
    const clean = (initialSubPath || '').toLowerCase();
    if (clean.includes('accounts')) return 'accounts';
    if (clean.includes('shared')) return 'shared';
    if (clean.includes('rules')) return 'rules';
    if (clean.includes('templates')) return 'templates';
    if (clean.includes('signatures')) return 'signatures';
    if (clean.includes('attachments')) return 'attachments';
    if (clean.includes('calendar')) return 'calendar';
    if (clean.includes('contacts')) return 'contacts';
    if (clean.includes('tasks')) return 'tasks';
    if (clean.includes('analytics')) return 'analytics';
    if (clean.includes('admin')) return 'admin';
    if (clean.includes('integrations')) return 'integrations';
    if (clean.includes('settings')) return 'settings';
    return 'mail';
  });
  const [folder, setFolder] = useState<MailFolderId>('unified');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [orgFilterId, setOrgFilterId] = useState<string>('');
  const [query, setQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [hasAttachmentOnly, setHasAttachmentOnly] = useState(false);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [selectedBulkIds, setSelectedBulkIds] = useState<Set<string>>(new Set());
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerDraft, setComposerDraft] = useState<MailDraft | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [integrations, setIntegrations] = useState<MailIntegrationItem[]>(CLIENT_FALLBACK_INTEGRATIONS);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  // Try fetching server-reported integration statuses (never crashes if offline/demo)
  useEffect(() => {
    let active = true;
    fetch('/api/mail/integrations')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { integrations?: MailIntegrationItem[] } | null) => {
        if (active && json?.integrations?.length) setIntegrations(json.integrations);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const accountsById = useMemo(() => new Map(state.dataset.accounts.map((a) => [a.id, a])), [state.dataset.accounts]);

  const filteredMessages = useMemo(
    () =>
      filterMailMessages(
        state.dataset.messages,
        {
          query,
          folder,
          accountId: selectedAccountId || undefined,
          groupId: selectedGroupId || undefined,
          orgId: orgFilterId || undefined,
          unreadOnly: unreadOnly || undefined,
          hasAttachment: hasAttachmentOnly || undefined,
        },
        accountsById,
      ),
    [accountsById, folder, hasAttachmentOnly, orgFilterId, query, selectedAccountId, selectedGroupId, state.dataset.messages, unreadOnly],
  );

  const selectedMessage = useMemo(
    () => state.dataset.messages.find((m) => m.id === selectedMessageId) || null,
    [selectedMessageId, state.dataset.messages],
  );

  const threadMessages = useMemo(
    () => (selectedMessage ? state.dataset.messages.filter((m) => m.threadId === selectedMessage.threadId) : []),
    [selectedMessage, state.dataset.messages],
  );

  const suggestions = useMemo(() => (query.length >= 2 ? buildSearchSuggestions(state.dataset.messages, query) : []), [query, state.dataset.messages]);

  const unreadNotifications = state.dataset.notifications.filter((n) => !n.read).length;

  const openNewComposer = (mode: MailDraft['mode'] = 'new', sourceMsg?: MailMessage) => {
    const defaultAccId = sourceMsg?.accountId || selectedAccountId || state.dataset.accounts[0]?.id || '';
    const defaultOrgId = accountsById.get(defaultAccId)?.orgId || state.dataset.organizations[0]?.id || 'prod';
    setComposerDraft({
      id: `draft_${Date.now()}`,
      accountId: defaultAccId,
      orgId: defaultOrgId,
      ownerUid: state.mode === 'demo' ? 'demo_user_owner' : 'current_user',
      replyToMessageId: sourceMsg?.id,
      threadId: mode === 'new' ? undefined : sourceMsg?.threadId,
      mode,
      to: mode === 'reply' || mode === 'reply_all' ? sourceMsg?.from.email || '' : '',
      cc: mode === 'reply_all' ? sourceMsg?.cc.map((c) => c.email).join(', ') || '' : '',
      bcc: '',
      subject:
        mode === 'new'
          ? ''
          : mode === 'forward'
          ? `Fwd: ${sourceMsg?.subject || ''}`
          : `Re: ${(sourceMsg?.subject || '').replace(/^Re:\s*/i, '')}`,
      bodyHtml: '',
      bodyText:
        mode === 'forward' && sourceMsg
          ? `\n\n--- Forwarded message ---\nFrom: ${sourceMsg.from.email}\n${sourceMsg.bodyText}`
          : '',
      isPlainText: true,
      attachmentNames: [],
      updatedAtMs: Date.now(),
    });
    setComposerOpen(true);
  };

  // Keyboard shortcuts (j/k/c/r)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (e.key === 'c') {
        e.preventDefault();
        openNewComposer('new');
      } else if (e.key === 'j' && view === 'mail' && filteredMessages.length) {
        const idx = filteredMessages.findIndex((m) => m.id === selectedMessageId);
        const next = filteredMessages[Math.min(idx + 1, filteredMessages.length - 1)];
        if (next) setSelectedMessageId(next.id);
      } else if (e.key === 'k' && view === 'mail' && filteredMessages.length) {
        const idx = filteredMessages.findIndex((m) => m.id === selectedMessageId);
        const prev = filteredMessages[Math.max(idx - 1, 0)];
        if (prev) setSelectedMessageId(prev.id);
      } else if (e.key === 'r' && selectedMessage) {
        e.preventDefault();
        openNewComposer('reply', selectedMessage);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const mutateMessage = (id: string, patch: Partial<MailMessage>) => {
    setState((prev) => ({
      ...prev,
      dataset: {
        ...prev.dataset,
        messages: prev.dataset.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      },
    }));
  };

  const applyBulkAction = (patch: Partial<MailMessage>, label: string) => {
    if (selectedBulkIds.size === 0) return;
    setState((prev) => ({
      ...prev,
      dataset: {
        ...prev.dataset,
        messages: prev.dataset.messages.map((m) => (selectedBulkIds.has(m.id) ? { ...m, ...patch } : m)),
      },
    }));
    notify(`${label} (${selectedBulkIds.size})`);
    setSelectedBulkIds(new Set());
  };

  const handleSyncAll = () => {
    setState((prev) => ({
      ...prev,
      dataset: {
        ...prev.dataset,
        accounts: prev.dataset.accounts.map((a) => (a.syncPaused ? a : { ...a, lastSyncAtMs: Date.now() })),
      },
    }));
    notify(
      state.mode === 'demo'
        ? lang === 'en'
          ? '[DEMO] Bounded sync completed across active accounts.'
          : '[DEMO] Đã đồng bộ mô phỏng toàn bộ tài khoản đang bật.'
        : lang === 'en'
        ? 'Production sync requires OAuth/IMAP configuration.'
        : 'Đồng bộ production cần cấu hình OAuth/IMAP.',
    );
  };

  const handleResetDemo = () => {
    clearDemoOverlay();
    setState(createInitialMailState('demo'));
    setSelectedMessageId(null);
    notify(lang === 'en' ? 'Demo sandbox reset cleanly.' : 'Đã đặt lại dữ liệu Demo an toàn.');
  };

  const createTaskFromMail = (msg: MailMessage) => {
    const task: MailTask = {
      id: `tsk_user_${Date.now()}`,
      orgId: msg.orgId,
      ownerUid: msg.ownerUid,
      accountId: msg.accountId,
      sourceMessageId: msg.id,
      title: `[Email] ${msg.subject}`,
      description: msg.snippet,
      assigneeUserId: state.dataset.users[0]?.id || '',
      priority: msg.important ? 'high' : 'medium',
      status: 'todo',
      dueAtMs: Date.now() + 2 * 86_400_000,
      attachmentsCount: msg.attachments.length,
      comments: [],
    };
    setState((prev) => ({ ...prev, dataset: { ...prev.dataset, tasks: [task, ...prev.dataset.tasks] } }));
    notify(lang === 'en' ? 'Task created from email.' : 'Đã tạo công việc từ email.');
  };

  const createEventFromMail = (msg: MailMessage) => {
    const exists = state.dataset.calendarEvents.some((e) => e.sourceMessageId === msg.id);
    if (exists) {
      notify(lang === 'en' ? 'Event already exists for this email.' : 'Email này đã được tạo lịch hẹn trước đó.');
      return;
    }
    const ev: MailCalendarEvent = {
      id: `ev_user_${Date.now()}`,
      orgId: msg.orgId,
      ownerUid: msg.ownerUid,
      calendarName: 'VinaMail',
      kind: 'business',
      title: msg.subject,
      description: msg.snippet,
      location: 'VinaMeet',
      startAtMs: Date.now() + 86_400_000,
      endAtMs: Date.now() + 90_000_000,
      timezone: 'Asia/Ho_Chi_Minh',
      recurrence: 'none',
      attendees: [msg.from.email],
      myResponse: 'accepted',
      reminderMinutes: 15,
      sourceMessageId: msg.id,
    };
    setState((prev) => ({ ...prev, dataset: { ...prev.dataset, calendarEvents: [ev, ...prev.dataset.calendarEvents] } }));
    notify(lang === 'en' ? 'Calendar event created from email.' : 'Đã tạo sự kiện lịch từ email.');
  };

  const addContactFromMail = (msg: MailMessage) => {
    const exists = state.dataset.contacts.some((c) => c.emails.includes(msg.from.email));
    if (exists) {
      notify(lang === 'en' ? 'Contact already saved.' : 'Liên hệ này đã tồn tại trong danh bạ.');
      return;
    }
    const cnt: MailContact = {
      id: `cnt_user_${Date.now()}`,
      orgId: msg.orgId,
      ownerUid: msg.ownerUid,
      scope: 'business',
      name: msg.from.name,
      emails: [msg.from.email],
      phones: [],
      company: msg.from.email.split('@')[1] || '',
      jobTitle: '',
      group: 'Từ Email',
      tags: ['Email'],
      favorite: false,
      notes: `Added from: ${msg.subject}`,
    };
    setState((prev) => ({ ...prev, dataset: { ...prev.dataset, contacts: [cnt, ...prev.dataset.contacts] } }));
    notify(lang === 'en' ? 'Contact saved.' : 'Đã thêm vào danh bạ.');
  };

  const navItems: Array<{ id: MailWorkspaceView; icon: React.ElementType; label: string; badge?: number }> = [
    { id: 'mail', icon: Inbox, label: txt.nav.mail },
    { id: 'accounts', icon: Mail, label: txt.nav.accounts, badge: state.dataset.accounts.length },
    { id: 'shared', icon: Users, label: txt.nav.shared },
    { id: 'calendar', icon: Calendar, label: txt.nav.calendar },
    { id: 'contacts', icon: Users, label: txt.nav.contacts },
    { id: 'tasks', icon: CheckSquare, label: txt.nav.tasks },
    { id: 'rules', icon: Zap, label: txt.nav.rules },
    { id: 'templates', icon: FileText, label: txt.nav.templates },
    { id: 'signatures', icon: PenSquare, label: txt.nav.signatures },
    { id: 'attachments', icon: Paperclip, label: txt.nav.attachments },
    { id: 'notifications', icon: Bell, label: txt.nav.notifications, badge: unreadNotifications || undefined },
    { id: 'analytics', icon: Activity, label: txt.nav.analytics },
    { id: 'integrations', icon: Link2, label: txt.nav.integrations },
    { id: 'security', icon: Shield, label: txt.nav.security },
    { id: 'admin', icon: Shield, label: txt.nav.admin },
    { id: 'settings', icon: Settings, label: txt.nav.settings },
  ];

  const folderOrder: MailFolderId[] = ['unified', 'inbox', 'unread', 'starred', 'important', 'sent', 'drafts', 'scheduled', 'snoozed', 'archive', 'spam', 'trash', 'attachments'];

  return (
    <div className="flex flex-col h-[100dvh] w-full bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Compact Top Bar */}
      <header className="h-12 px-2.5 sm:px-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0">
        <button type="button" onClick={() => setSidebarOpen((v) => !v)} className="lg:hidden p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Toggle sidebar">
          <Menu className="w-4 h-4" />
        </button>
        {onBackToOffice && (
          <button type="button" onClick={onBackToOffice} className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold shrink-0">
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">VinaOffice</span>
          </button>
        )}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs">M</span>
          <div className="hidden sm:block leading-tight">
            <div className="text-xs font-bold">{txt.brandTitle}</div>
            <div className="text-[10px] text-slate-500">{state.mode === 'demo' ? 'DEMO' : 'PROD'}</div>
          </div>
        </div>

        {/* Org Switcher */}
        <select
          value={orgFilterId}
          onChange={(e) => setOrgFilterId(e.target.value)}
          className="hidden md:block text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 max-w-[140px]"
        >
          <option value="">{txt.allOrgs} ({state.dataset.organizations.length})</option>
          {state.dataset.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>

        {/* Global Search */}
        <div className="relative flex-1 min-w-0 max-w-xl">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setVisibleCount(PAGE_SIZE); }}
            placeholder={txt.searchPlaceholder}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          {suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-30 p-1 flex flex-wrap gap-1">
              {suggestions.map((sug) => (
                <button key={sug} type="button" onClick={() => setQuery(sug.replace(/^(from|label):/, ''))} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] hover:bg-blue-50">
                  {sug}
                </button>
              ))}
            </div>
          )}
        </div>

        <button type="button" onClick={handleSyncAll} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0" title={txt.actions.syncNow}>
          <RefreshCw className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => setView('notifications')} className="relative p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0" title={txt.nav.notifications}>
          <Bell className="w-4 h-4" />
          {unreadNotifications > 0 && <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-rose-500" />}
        </button>
      </header>

      {/* Honest Demo / Production Banner */}
      <div className={`px-3 py-1 text-[10px] font-bold flex items-center justify-between gap-2 shrink-0 ${state.mode === 'demo' ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-b border-amber-200 dark:border-amber-900' : 'bg-slate-800 text-slate-200'}`}>
        <span className="truncate">{state.mode === 'demo' ? txt.demoBadge : txt.prodUnconfiguredBadge}</span>
        <span className="shrink-0 hidden sm:inline">
          {state.dataset.accounts.length} {lang === 'en' ? 'accts' : 'tài khoản'} • {state.dataset.messages.length.toLocaleString()} {lang === 'en' ? 'msgs' : 'thư'}
        </span>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* LEFT RAIL */}
        <aside className={`${sidebarOpen ? 'flex absolute inset-y-0 left-0 z-40 shadow-2xl' : 'hidden'} lg:flex lg:static w-60 shrink-0 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 overflow-hidden`}>
          <div className="p-2.5 flex gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openNewComposer('new')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
            >
              <PenSquare className="w-3.5 h-3.5" /> {txt.compose}
            </button>
            {sidebarOpen && (
              <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-2 rounded border border-slate-200 dark:border-slate-700">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-4 space-y-3 text-xs">
            {/* Mail Folders */}
            <div className="space-y-0.5">
              {folderOrder.map((fid) => {
                const Icon = FOLDER_ICONS[fid];
                const active = view === 'mail' && folder === fid && !selectedAccountId && !selectedGroupId;
                return (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => { setView('mail'); setFolder(fid); setSelectedAccountId(''); setSelectedGroupId(''); setSidebarOpen(false); setVisibleCount(PAGE_SIZE); }}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left ${active ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate flex-1">{txt.folders[fid]}</span>
                  </button>
                );
              })}
            </div>

            {/* Account Groups */}
            <div className="space-y-0.5">
              <div className="px-2 text-[10px] font-bold uppercase text-slate-400">{lang === 'en' ? 'Groups' : 'Nhóm tài khoản'}</div>
              {state.dataset.groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => { setView('mail'); setSelectedGroupId(g.id); setSelectedAccountId(''); setSidebarOpen(false); }}
                  className={`w-full flex items-center gap-2 px-2 py-1 rounded-lg text-left text-[11px] ${selectedGroupId === g.id ? 'bg-slate-100 dark:bg-slate-800 font-bold' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}
                >
                  <Folder className="w-3 h-3 shrink-0" style={{ color: g.color }} />
                  <span className="truncate">{g.name}</span>
                </button>
              ))}
            </div>

            {/* Connected Accounts */}
            <div className="space-y-0.5">
              <div className="px-2 text-[10px] font-bold uppercase text-slate-400">{txt.nav.accounts} ({state.dataset.accounts.length})</div>
              {[...state.dataset.accounts].sort((a, b) => a.order - b.order).map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => { setView('mail'); setSelectedAccountId(acc.id); setSelectedGroupId(''); setFolder('unified'); setSidebarOpen(false); }}
                  className={`w-full flex items-center gap-2 px-2 py-1 rounded-lg text-left text-[11px] ${selectedAccountId === acc.id ? 'bg-slate-100 dark:bg-slate-800 font-bold' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: acc.color }} />
                  <span className="truncate flex-1">{acc.displayName}</span>
                  {acc.unreadCount > 0 && <span className="text-[10px] font-bold text-blue-600">{acc.unreadCount}</span>}
                </button>
              ))}
            </div>

            {/* Module Navigation */}
            <div className="space-y-0.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="px-2 text-[10px] font-bold uppercase text-slate-400">VinaMail 360</div>
              {navItems.slice(1).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => { setView(item.id); setSidebarOpen(false); }}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-[11px] ${view === item.id ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate flex-1">{item.label}</span>
                    {item.badge !== undefined && <span className="text-[10px] px-1 rounded bg-slate-200 dark:bg-slate-700">{item.badge}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* CENTER + RIGHT */}
        {view !== 'mail' && view !== 'search' ? (
          <MailCentersPanel
            view={view}
            state={state}
            lang={lang}
            integrations={integrations}
            orgFilterId={orgFilterId}
            onUpdateState={setState}
            onOpenAccountInbox={(accId) => { setSelectedAccountId(accId); setView('mail'); setFolder('unified'); }}
            onResetDemo={handleResetDemo}
            onNotify={notify}
          />
        ) : (
          <div className="flex-1 min-w-0 min-h-0 flex overflow-hidden">
            {/* Message List */}
            <div className={`${selectedMessage ? 'hidden lg:flex' : 'flex'} w-full lg:w-[390px] xl:w-[430px] shrink-0 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 overflow-hidden`}>
              {/* Filter Bar */}
              <div className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5 text-[11px] shrink-0">
                <button type="button" onClick={() => setUnreadOnly((v) => !v)} className={`px-2 py-0.5 rounded border ${unreadOnly ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-200 dark:border-slate-700'}`}>
                  {txt.folders.unread}
                </button>
                <button type="button" onClick={() => setHasAttachmentOnly((v) => !v)} className={`px-2 py-0.5 rounded border inline-flex items-center gap-1 ${hasAttachmentOnly ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-200 dark:border-slate-700'}`}>
                  <Paperclip className="w-3 h-3" /> File
                </button>
                <span className="ml-auto text-[10px] text-slate-500">{filteredMessages.length.toLocaleString()} {lang === 'en' ? 'msgs' : 'thư'}</span>
              </div>

              {/* Bulk Actions Bar */}
              {selectedBulkIds.size > 0 && (
                <div className="px-2.5 py-1.5 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900 flex items-center gap-1.5 text-[11px] shrink-0">
                  <span className="font-bold">{selectedBulkIds.size} selected</span>
                  <button type="button" onClick={() => applyBulkAction({ read: true }, 'Marked read')} className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border">Read</button>
                  <button type="button" onClick={() => applyBulkAction({ folder: 'archive' }, 'Archived')} className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border">Archive</button>
                  <button type="button" onClick={() => applyBulkAction({ folder: 'trash' }, 'Deleted')} className="px-1.5 py-0.5 rounded bg-rose-600 text-white">Delete</button>
                  <button type="button" onClick={() => setSelectedBulkIds(new Set())} className="ml-auto text-slate-500">✕</button>
                </div>
              )}

              {/* Virtualized / Paginated Rows */}
              <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMessages.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">{txt.empty.noMessages}</div>
                ) : (
                  <>
                    {filteredMessages.slice(0, visibleCount).map((m) => {
                      const acc = accountsById.get(m.accountId);
                      const isSel = m.id === selectedMessageId;
                      return (
                        <div
                          key={m.id}
                          onClick={() => { setSelectedMessageId(m.id); if (!m.read) mutateMessage(m.id, { read: true }); }}
                          className={`px-2.5 ${state.preferences.density === 'compact' ? 'py-2' : 'py-3'} flex gap-2 cursor-pointer transition-colors ${isSel ? 'bg-blue-50/90 dark:bg-blue-950/40' : m.read ? 'hover:bg-slate-50 dark:hover:bg-slate-800/50' : 'bg-blue-50/30 dark:bg-slate-800/30 hover:bg-blue-50/60'}`}
                        >
                          <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={selectedBulkIds.has(m.id)}
                              onChange={() => setSelectedBulkIds((prev) => {
                                const n = new Set(prev);
                                if (n.has(m.id)) n.delete(m.id); else n.add(m.id);
                                return n;
                              })}
                            />
                            <button type="button" onClick={() => mutateMessage(m.id, { starred: !m.starred })} className={m.starred ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'}>
                              <Star className="w-3.5 h-3.5" fill={m.starred ? 'currentColor' : 'none'} />
                            </button>
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className={`truncate ${m.read ? 'text-slate-700 dark:text-slate-300' : 'font-bold text-slate-900 dark:text-white'}`}>{m.from.name}</span>
                              <span className="text-[10px] text-slate-400 shrink-0">{new Date(m.receivedAtMs).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}</span>
                            </div>
                            <div className={`text-xs truncate ${m.read ? 'font-normal text-slate-700 dark:text-slate-300' : 'font-bold text-slate-900 dark:text-white'}`}>{m.subject}</div>
                            <div className="text-[11px] text-slate-500 truncate">{m.snippet}</div>
                            <div className="flex items-center gap-1.5 pt-0.5">
                              {acc && (
                                <span className="inline-flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.5 rounded text-white" style={{ backgroundColor: acc.color }}>
                                  {acc.avatarText}
                                </span>
                              )}
                              {m.attachments.length > 0 && <Paperclip className="w-3 h-3 text-slate-400" />}
                              {m.phishingScore >= 40 && <Shield className="w-3 h-3 text-rose-500" />}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {visibleCount < filteredMessages.length && (
                      <button
                        type="button"
                        onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                        className="w-full py-2.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                      >
                        {lang === 'en' ? `Load more (${filteredMessages.length - visibleCount} remaining)` : `Xem thêm (${filteredMessages.length - visibleCount} thư)`}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Reading Pane */}
            <div className={`${selectedMessage ? 'flex' : 'hidden lg:flex'} flex-1 min-w-0 min-h-0`}>
              <MailReadingPane
                message={selectedMessage}
                threadMessages={threadMessages}
                account={selectedMessage ? accountsById.get(selectedMessage.accountId) : undefined}
                users={state.dataset.users}
                comments={state.dataset.comments}
                lang={lang}
                blockRemoteImagesDefault={state.preferences.blockRemoteImages}
                aiEnabled={state.preferences.aiAssistantEnabled}
                onCloseMobile={() => setSelectedMessageId(null)}
                onReply={(mode, msg) => openNewComposer(mode, msg)}
                onMutateMessage={mutateMessage}
                onCreateTaskFromMail={createTaskFromMail}
                onCreateEventFromMail={createEventFromMail}
                onAddContactFromMail={addContactFromMail}
                onAddComment={(threadId, text) => setState((s) => addInternalComment(s, threadId, text, 'Tạ Minh Nghĩa'))}
                onNotify={notify}
              />
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Navigation (Inbox, Search, Compose, Calendar, More) */}
      <nav className="lg:hidden h-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center text-[10px] font-semibold shrink-0">
        <button type="button" onClick={() => { setView('mail'); setSelectedMessageId(null); }} className={`flex flex-col items-center gap-0.5 ${view === 'mail' ? 'text-blue-600' : 'text-slate-500'}`}>
          <Inbox className="w-4 h-4" /> Inbox
        </button>
        <button type="button" onClick={() => { setView('mail'); setSelectedMessageId(null); }} className="flex flex-col items-center gap-0.5 text-slate-500">
          <Search className="w-4 h-4" /> {lang === 'en' ? 'Search' : 'Tìm'}
        </button>
        <button type="button" onClick={() => openNewComposer('new')} className="flex flex-col items-center gap-0.5 text-blue-600">
          <PenSquare className="w-5 h-5" /> {txt.compose}
        </button>
        <button type="button" onClick={() => setView('calendar')} className={`flex flex-col items-center gap-0.5 ${view === 'calendar' ? 'text-blue-600' : 'text-slate-500'}`}>
          <Calendar className="w-4 h-4" /> {txt.nav.calendar}
        </button>
        <button type="button" onClick={() => setMoreDrawerOpen((v) => !v)} className="flex flex-col items-center gap-0.5 text-slate-500">
          <MoreHorizontal className="w-4 h-4" /> {lang === 'en' ? 'More' : 'Thêm'}
        </button>
      </nav>

      {/* Mobile More Bottom Sheet */}
      {moreDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-950/50 flex items-end" onClick={() => setMoreDrawerOpen(false)}>
          <div className="w-full bg-white dark:bg-slate-900 rounded-t-2xl p-4 grid grid-cols-3 gap-2 max-h-[60vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { setView(item.id); setMoreDrawerOpen(false); }}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] font-semibold"
                >
                  <Icon className="w-4 h-4 text-blue-600" />
                  <span className="truncate max-w-full">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Composer Modal */}
      {composerDraft && (
        <MailComposerModal
          open={composerOpen}
          mode={state.mode}
          lang={lang}
          accounts={state.dataset.accounts}
          contacts={state.dataset.contacts}
          signatures={state.dataset.signatures}
          templates={state.dataset.templates}
          initialDraft={composerDraft}
          undoDelaySec={state.preferences.undoSendDelaySec}
          warnExternal={state.preferences.warnExternalRecipients}
          onClose={() => setComposerOpen(false)}
          onSaveDraft={(d) => {
            setState((prev) => ({ ...prev, drafts: [d, ...prev.drafts.filter((x) => x.id !== d.id)] }));
            notify(lang === 'en' ? 'Draft saved.' : 'Đã lưu bản nháp.');
          }}
          onSend={(payload) => {
            const res = sendComposedEmail(state, payload);
            if (!res.ok) return { ok: false, error: res.error };
            setState(res.state);
            notify(
              state.mode === 'demo'
                ? lang === 'en'
                  ? '[DEMO] Simulated send saved (no external delivery).'
                  : '[DEMO] Đã mô phỏng gửi (không phát ra ngoài).'
                : lang === 'en'
                ? 'Queued for delivery.'
                : 'Đã xếp hàng gửi.',
            );
            return { ok: true };
          }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-16 lg:bottom-4 left-1/2 -translate-x-1/2 z-[130] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
