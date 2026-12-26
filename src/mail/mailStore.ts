/**
 * VinaMail 360 — Interactive State Store (Isolated Demo Overlay + Safe Production Gate)
 *
 * Uses a compact localStorage delta overlay (`vinamail_demo_v1_overlay`) so the full
 * 2,000-message demo dataset stays blazingly fast without overflowing browser quota!
 */

import { buildVinaMailDemoDataset, type VinaMailDemoDataset } from './demoDataset.ts';
import { evaluateMailRule } from './mailEngines.ts';
import { isSafeMailServerHost, splitAndValidateRecipients } from './mailSecurity.ts';
import type {
  MailAccount,
  MailAccountGroup,
  MailAuditLog,
  MailCalendarEvent,
  MailContact,
  MailDraft,
  MailInternalComment,
  MailMessage,
  MailProviderType,
  MailRule,
  MailRuleExecutionLog,
  MailSavedSearch,
  MailSendJob,
  MailSignature,
  MailSyncJob,
  MailTask,
  MailTemplate,
  MailUserPreferences,
} from './types.ts';

const DEMO_OVERLAY_KEY = 'vinamail_demo_v1_overlay';

export interface VinaMailState {
  mode: 'demo' | 'production';
  dataset: VinaMailDemoDataset;
  drafts: MailDraft[];
  syncJobs: MailSyncJob[];
  sendJobs: MailSendJob[];
  ruleLogs: MailRuleExecutionLog[];
  auditLogs: MailAuditLog[];
  savedSearches: MailSavedSearch[];
  recentSearches: string[];
  preferences: MailUserPreferences;
  seenRuleKeys: string[];
}

export const DEFAULT_MAIL_PREFERENCES: MailUserPreferences = {
  density: 'compact',
  layout: 'three_pane',
  theme: 'system',
  undoSendDelaySec: 8,
  blockRemoteImages: true,
  warnExternalRecipients: true,
  aiAssistantEnabled: true,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  browserNotifications: false,
  digestFrequency: 'realtime',
  conversationView: true,
  showReadingPane: true,
  blockedSenders: [],
};

function makeEmptyProdDataset(): VinaMailDemoDataset {
  return {
    isDemoData: true, // flag ignored when mode === 'production'
    generatedAtMs: Date.now(),
    organizations: [],
    departments: [],
    users: [],
    groups: [],
    accounts: [],
    sharedInboxes: [],
    messages: [],
    comments: [],
    contacts: [],
    calendarEvents: [],
    tasks: [],
    attachments: [],
    rules: [],
    templates: [],
    signatures: [],
    notifications: [],
  };
}

export function createInitialMailState(mode: 'demo' | 'production'): VinaMailState {
  const dataset = mode === 'demo' ? buildVinaMailDemoDataset() : makeEmptyProdDataset();
  const state: VinaMailState = {
    mode,
    dataset,
    drafts: [],
    syncJobs: [],
    sendJobs: [],
    ruleLogs: [],
    auditLogs: [
      {
        id: `aud_init_${Date.now()}`,
        orgId: dataset.organizations[0]?.id || 'prod',
        actorUid: mode === 'demo' ? 'demo_user_owner' : 'system',
        action: mode === 'demo' ? 'DEMO_SANDBOX_READY' : 'PROD_EMPTY_READY',
        target: 'VinaMail 360',
        severity: 'info',
        detail: mode === 'demo' ? 'Isolated demo dataset loaded locally.' : 'No demo data seeded in production mode.',
        atMs: Date.now(),
      },
    ],
    savedSearches:
      mode === 'demo'
        ? [
            { id: 'ss_1', name: 'Thư chưa đọc có đính kèm', filter: { query: '', unreadOnly: true, hasAttachment: true } },
            { id: 'ss_2', name: 'Hóa đơn & Báo giá', filter: { query: 'báo giá' } },
          ]
        : [],
    recentSearches: [],
    preferences: { ...DEFAULT_MAIL_PREFERENCES },
    seenRuleKeys: [],
  };

  if (mode === 'demo' && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(DEMO_OVERLAY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<{
          drafts: MailDraft[];
          savedSearches: MailSavedSearch[];
          recentSearches: string[];
          preferences: Partial<MailUserPreferences>;
          addedAccounts: MailAccount[];
          sentMessages: MailMessage[];
          addedTasks: MailTask[];
          addedEvents: MailCalendarEvent[];
          addedContacts: MailContact[];
          addedRules: MailRule[];
          addedTemplates: MailTemplate[];
          addedSignatures: MailSignature[];
        }>;
        if (parsed.drafts) state.drafts = parsed.drafts;
        if (parsed.savedSearches) state.savedSearches = parsed.savedSearches;
        if (parsed.recentSearches) state.recentSearches = parsed.recentSearches;
        if (parsed.preferences) state.preferences = { ...state.preferences, ...parsed.preferences };
        if (parsed.addedAccounts?.length) state.dataset.accounts.push(...parsed.addedAccounts);
        if (parsed.sentMessages?.length) state.dataset.messages.unshift(...parsed.sentMessages);
        if (parsed.addedTasks?.length) state.dataset.tasks.unshift(...parsed.addedTasks);
        if (parsed.addedEvents?.length) state.dataset.calendarEvents.unshift(...parsed.addedEvents);
        if (parsed.addedContacts?.length) state.dataset.contacts.unshift(...parsed.addedContacts);
        if (parsed.addedRules?.length) state.dataset.rules.unshift(...parsed.addedRules);
        if (parsed.addedTemplates?.length) state.dataset.templates.unshift(...parsed.addedTemplates);
        if (parsed.addedSignatures?.length) state.dataset.signatures.unshift(...parsed.addedSignatures);
      }
    } catch {
      // Ignore corrupt overlay
    }
  }

  return state;
}

export function persistDemoOverlay(state: VinaMailState): void {
  if (state.mode !== 'demo' || typeof window === 'undefined') return;
  try {
    const overlay = {
      drafts: state.drafts.slice(0, 30),
      savedSearches: state.savedSearches.slice(0, 20),
      recentSearches: state.recentSearches.slice(0, 15),
      preferences: state.preferences,
      addedAccounts: state.dataset.accounts.filter((a) => a.id.startsWith('acc_user_')).slice(0, 50),
      sentMessages: state.dataset.messages.filter((m) => m.id.startsWith('msg_user_')).slice(0, 100),
      addedTasks: state.dataset.tasks.filter((t) => t.id.startsWith('tsk_user_')).slice(0, 50),
      addedEvents: state.dataset.calendarEvents.filter((e) => e.id.startsWith('ev_user_')).slice(0, 50),
      addedContacts: state.dataset.contacts.filter((c) => c.id.startsWith('cnt_user_')).slice(0, 50),
      addedRules: state.dataset.rules.filter((r) => r.id.startsWith('rule_user_')).slice(0, 50),
      addedTemplates: state.dataset.templates.filter((t) => t.id.startsWith('tpl_user_')).slice(0, 50),
      addedSignatures: state.dataset.signatures.filter((s) => s.id.startsWith('sig_user_')).slice(0, 30),
    };
    window.localStorage.setItem(DEMO_OVERLAY_KEY, JSON.stringify(overlay));
  } catch {
    // Non-fatal quota guard
  }
}

export function clearDemoOverlay(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DEMO_OVERLAY_KEY);
  } catch {
    // Ignore
  }
}

export function addSimulatedAccount(
  state: VinaMailState,
  input: {
    displayName: string;
    email: string;
    provider: MailProviderType;
    groupId: string;
    orgId: string;
    color: string;
    imapHost?: string;
    imapPort?: number;
    smtpHost?: string;
    smtpPort?: number;
  },
): { ok: true; state: VinaMailState; account: MailAccount } | { ok: false; error: string } {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'INVALID_EMAIL_ADDRESS' };
  }
  if (input.imapHost) {
    const check = isSafeMailServerHost(input.imapHost);
    if (!check.safe) return { ok: false, error: check.reason || 'UNSAFE_IMAP_HOST' };
  }
  if (input.smtpHost) {
    const check = isSafeMailServerHost(input.smtpHost);
    if (!check.safe) return { ok: false, error: check.reason || 'UNSAFE_SMTP_HOST' };
  }

  const org = state.dataset.organizations.find((o) => o.id === input.orgId);
  const acc: MailAccount = {
    id: `acc_user_${Date.now()}`,
    ownerUid: state.mode === 'demo' ? 'demo_user_owner' : 'current_user',
    orgId: input.orgId,
    workspaceName: org?.name || 'Workspace',
    groupId: input.groupId,
    displayName: input.displayName.trim() || email,
    email,
    provider: input.provider,
    authMethod: input.provider === 'imap_smtp' || input.provider === 'custom_domain' ? 'imap_smtp_tls' : 'oauth2_pkce',
    avatarText: (input.displayName || email).slice(0, 2).toUpperCase(),
    color: input.color || '#2563eb',
    order: state.dataset.accounts.length,
    isDefaultSender: false,
    status: state.mode === 'demo' ? 'connected' : 'requires_config',
    lastSyncAtMs: state.mode === 'demo' ? Date.now() : undefined,
    syncIntervalMinutes: 5,
    syncPaused: false,
    notificationsEnabled: true,
    storageUsedMb: 0,
    storageLimitMb: 15_360,
    imapHost: input.imapHost,
    imapPort: input.imapPort,
    smtpHost: input.smtpHost,
    smtpPort: input.smtpPort,
    identities: [{ id: `id_u_${Date.now()}`, accountId: '', displayName: input.displayName || email, email, isDefault: true, providerVerified: state.mode === 'demo' }],
    unreadCount: 0,
    isDemo: state.mode === 'demo',
  };
  acc.identities[0].accountId = acc.id;

  const next: VinaMailState = {
    ...state,
    dataset: { ...state.dataset, accounts: [...state.dataset.accounts, acc] },
    auditLogs: [
      { id: `aud_${Date.now()}`, orgId: acc.orgId, actorUid: acc.ownerUid, action: 'ACCOUNT_ADDED', target: acc.email, severity: 'info', detail: `Added ${acc.provider} account (${state.mode}).`, atMs: Date.now() },
      ...state.auditLogs,
    ],
  };
  persistDemoOverlay(next);
  return { ok: true, state: next, account: acc };
}

export function reorderAccounts(state: VinaMailState, fromId: string, toId: string): VinaMailState {
  const list = [...state.dataset.accounts].sort((a, b) => a.order - b.order);
  const fromIdx = list.findIndex((a) => a.id === fromId);
  const toIdx = list.findIndex((a) => a.id === toId);
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return state;
  const [moved] = list.splice(fromIdx, 1);
  list.splice(toIdx, 0, moved);
  const updated = list.map((a, idx) => ({ ...a, order: idx }));
  return { ...state, dataset: { ...state.dataset, accounts: updated } };
}

export function sendComposedEmail(
  state: VinaMailState,
  input: {
    accountId: string;
    to: string;
    cc?: string;
    bcc?: string;
    subject: string;
    bodyText: string;
    bodyHtml?: string;
    threadId?: string;
    scheduledAtMs?: number;
    attachmentNames?: string[];
  },
): { ok: true; state: VinaMailState; message: MailMessage; sendJob: MailSendJob } | { ok: false; error: string } {
  const acc = state.dataset.accounts.find((a) => a.id === input.accountId);
  if (!acc) return { ok: false, error: 'ACCOUNT_NOT_FOUND' };
  const toParsed = splitAndValidateRecipients(input.to);
  if (toParsed.valid.length === 0 || toParsed.invalid.length > 0) {
    return { ok: false, error: 'INVALID_RECIPIENT_EMAIL' };
  }
  if (!input.subject.trim()) return { ok: false, error: 'SUBJECT_REQUIRED' };

  const now = Date.now();
  const isScheduled = Boolean(input.scheduledAtMs && input.scheduledAtMs > now);
  const msgId = `msg_user_${now}`;
  const message: MailMessage = {
    id: msgId,
    providerMessageId: `prov_local_${now}`,
    threadId: input.threadId || `thr_user_${now}`,
    accountId: acc.id,
    orgId: acc.orgId,
    ownerUid: acc.ownerUid,
    folder: isScheduled ? 'scheduled' : 'sent',
    labels: isScheduled ? ['Hẹn giờ'] : ['Đã gửi'],
    from: { name: acc.displayName, email: acc.email },
    to: toParsed.valid.map((e) => ({ name: e.split('@')[0], email: e })),
    cc: splitAndValidateRecipients(input.cc || '').valid.map((e) => ({ name: e.split('@')[0], email: e })),
    bcc: splitAndValidateRecipients(input.bcc || '').valid.map((e) => ({ name: e.split('@')[0], email: e })),
    subject: input.subject.trim(),
    snippet: input.bodyText.replace(/\s+/g, ' ').slice(0, 120),
    bodyText: input.bodyText,
    bodyHtml: input.bodyHtml || `<p>${input.bodyText.replace(/\n/g, '<br/>')}</p>`,
    hasRemoteImages: false,
    read: true,
    starred: false,
    flagged: false,
    important: false,
    sentAtMs: now,
    receivedAtMs: now,
    scheduledAtMs: isScheduled ? input.scheduledAtMs : undefined,
    phishingScore: 0,
    phishingReasons: [],
    attachments: (input.attachmentNames || []).map((name, idx) => ({
      id: `att_user_${now}_${idx}`,
      messageId: msgId,
      accountId: acc.id,
      orgId: acc.orgId,
      filename: name,
      mimeType: 'application/octet-stream',
      sizeBytes: 1024,
      safePreview: false,
      malwareStatus: 'clean_demo',
      createdAtMs: now,
      senderEmail: acc.email,
    })),
    isDemo: state.mode === 'demo',
    direction: 'outbound',
  };

  const sendJob: MailSendJob = {
    id: `send_${now}`,
    accountId: acc.id,
    idempotencyKey: `${acc.id}:${input.subject}:${now}`,
    to: toParsed.valid,
    subject: message.subject,
    status: isScheduled ? 'scheduled' : state.preferences.undoSendDelaySec > 0 ? 'delayed_undo' : 'sent',
    sendAtMs: isScheduled ? input.scheduledAtMs! : now + state.preferences.undoSendDelaySec * 1000,
    createdAtMs: now,
  };

  const next: VinaMailState = {
    ...state,
    dataset: { ...state.dataset, messages: [message, ...state.dataset.messages] },
    sendJobs: [sendJob, ...state.sendJobs],
    auditLogs: [
      { id: `aud_${now}`, orgId: acc.orgId, actorUid: acc.ownerUid, action: isScheduled ? 'EMAIL_SCHEDULED' : 'EMAIL_SIMULATED_SEND', target: toParsed.valid.join(', '), severity: 'info', detail: `[${state.mode}] ${message.subject}`, atMs: now },
      ...state.auditLogs,
    ],
  };
  persistDemoOverlay(next);
  return { ok: true, state: next, message, sendJob };
}

export function runRulesOnInbox(state: VinaMailState, simulate = false): VinaMailState {
  const seen = new Set(state.seenRuleKeys);
  const newLogs: MailRuleExecutionLog[] = [];
  const sample = state.dataset.messages.slice(0, 60);
  const activeRules = [...state.dataset.rules].sort((a, b) => a.priority - b.priority);

  for (const msg of sample) {
    for (const rule of activeRules) {
      const res = evaluateMailRule(rule, msg, seen, { simulate });
      if (res.log) newLogs.push(res.log);
    }
  }

  return {
    ...state,
    seenRuleKeys: simulate ? state.seenRuleKeys : Array.from(seen),
    ruleLogs: [...newLogs, ...state.ruleLogs].slice(0, 120),
  };
}

export function addAccountGroup(state: VinaMailState, name: string, kind: MailAccountGroup['kind'], color: string): VinaMailState {
  const grp: MailAccountGroup = {
    id: `grp_user_${Date.now()}`,
    ownerUid: state.mode === 'demo' ? 'demo_user_owner' : 'current_user',
    name: name.trim() || 'Nhóm mới',
    kind,
    color,
    order: state.dataset.groups.length,
  };
  return { ...state, dataset: { ...state.dataset, groups: [...state.dataset.groups, grp] } };
}

export function addInternalComment(state: VinaMailState, threadId: string, text: string, authorName: string): VinaMailState {
  const mentions = Array.from(text.matchAll(/@([a-zA-Z0-9_.-]+)/g)).map((m) => m[1]);
  const cmt: MailInternalComment = {
    id: `cmt_${Date.now()}`,
    threadId,
    authorUserId: 'demo_user_owner',
    authorName,
    text,
    mentions,
    createdAtMs: Date.now(),
  };
  return { ...state, dataset: { ...state.dataset, comments: [cmt, ...state.dataset.comments] } };
}
