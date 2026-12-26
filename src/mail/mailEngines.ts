/**
 * VinaMail 360 — Smart Search, Automation Rule Engine, AI Assistant,
 * Analytics, ICS Calendar & CSV/vCard Engines.
 */

import { assessPhishingIndicators, wrapUntrustedEmailForAi } from './mailSecurity.ts';
import type {
  MailAccount,
  MailAiResult,
  MailAiTone,
  MailCalendarEvent,
  MailContact,
  MailMessage,
  MailRule,
  MailRuleExecutionLog,
  MailSearchFilter,
  MailTask,
} from './types.ts';

export function filterMailMessages(
  messages: MailMessage[],
  filter: MailSearchFilter,
  accountsById?: Map<string, MailAccount>,
): MailMessage[] {
  const q = (filter.query || '').trim().toLowerCase();
  const fromQ = (filter.from || '').trim().toLowerCase();
  const toQ = (filter.to || '').trim().toLowerCase();
  const subjQ = (filter.subject || '').trim().toLowerCase();
  const labelQ = (filter.label || '').trim().toLowerCase();
  const attachType = (filter.attachmentType || '').trim().toLowerCase();

  return messages.filter((m) => {
    if (filter.folder && filter.folder !== 'unified') {
      if (filter.folder === 'unread') {
        if (m.read || m.folder === 'trash' || m.folder === 'spam') return false;
      } else if (filter.folder === 'starred') {
        if (!m.starred || m.folder === 'trash') return false;
      } else if (filter.folder === 'important') {
        if (!m.important || m.folder === 'trash') return false;
      } else if (filter.folder === 'attachments') {
        if (m.attachments.length === 0 || m.folder === 'trash') return false;
      } else if (m.folder !== filter.folder) {
        return false;
      }
    } else if (!filter.folder || filter.folder === 'unified') {
      if (m.folder === 'trash' || m.folder === 'spam' || m.folder === 'drafts' || m.folder === 'scheduled') {
        if (!q) return false;
      }
    }

    if (filter.orgId && m.orgId !== filter.orgId) return false;
    if (filter.accountId && m.accountId !== filter.accountId) return false;
    if (filter.groupId && accountsById) {
      const acc = accountsById.get(m.accountId);
      if (!acc || acc.groupId !== filter.groupId) return false;
    }
    if (filter.unreadOnly && m.read) return false;
    if (filter.starredOnly && !m.starred) return false;
    if (filter.importantOnly && !m.important) return false;
    if (filter.hasAttachment && m.attachments.length === 0) return false;
    if (attachType && !m.attachments.some((a) => a.filename.toLowerCase().endsWith(attachType) || a.mimeType.toLowerCase().includes(attachType))) {
      return false;
    }
    if (labelQ && !m.labels.some((l) => l.toLowerCase() === labelQ)) return false;
    if (filter.dateFromMs && m.receivedAtMs < filter.dateFromMs) return false;
    if (filter.dateToMs && m.receivedAtMs > filter.dateToMs) return false;
    if (fromQ && !`${m.from.name} ${m.from.email}`.toLowerCase().includes(fromQ)) return false;
    if (toQ && !m.to.some((t) => `${t.name} ${t.email}`.toLowerCase().includes(toQ))) return false;
    if (subjQ && !m.subject.toLowerCase().includes(subjQ)) return false;

    if (q) {
      const hay = `${m.subject} ${m.snippet} ${m.from.name} ${m.from.email} ${m.to.map((t) => t.email).join(' ')} ${m.labels.join(' ')} ${m.attachments.map((a) => a.filename).join(' ')}`.toLowerCase();
      if (!hay.includes(q) && !m.bodyText.toLowerCase().includes(q)) return false;
    }

    return true;
  });
}

export function buildSearchSuggestions(messages: MailMessage[], query: string): string[] {
  const q = query.trim().toLowerCase();
  const suggestions = new Set<string>();
  for (let i = 0; i < Math.min(messages.length, 300); i += 1) {
    const m = messages[i];
    if (!q || m.from.email.toLowerCase().includes(q)) suggestions.add(`from:${m.from.email}`);
    for (const lbl of m.labels) {
      if (!q || lbl.toLowerCase().includes(q)) suggestions.add(`label:${lbl}`);
    }
    if (suggestions.size >= 8) break;
  }
  return Array.from(suggestions);
}

/**
 * Evaluates a single rule against a message with duplicate & loop protection.
 */
export function evaluateMailRule(
  rule: MailRule,
  message: MailMessage,
  seenExecutions: Set<string>,
  opts: { simulate?: boolean } = {},
): { matched: boolean; log?: MailRuleExecutionLog } {
  if (!rule.enabled && !opts.simulate) return { matched: false };

  const dedupeKey = `${rule.id}:${message.id}`;
  if (!opts.simulate && seenExecutions.has(dedupeKey)) {
    return {
      matched: false,
      log: {
        id: `rlog_dup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ruleId: rule.id,
        ruleName: rule.name,
        messageId: message.id,
        subject: message.subject,
        actionApplied: rule.action,
        status: 'skipped_duplicate',
        detail: 'Duplicate execution prevented by idempotency key.',
        atMs: Date.now(),
      },
    };
  }

  // Loop guard: never re-run automated rules on outbound system-generated loops
  if (message.direction === 'outbound' && rule.trigger === 'incoming') {
    return { matched: false };
  }

  const cond = (rule.conditionValue || '').trim().toLowerCase();
  let matched = false;
  switch (rule.trigger) {
    case 'incoming':
      matched = message.direction === 'inbound';
      break;
    case 'sender_match':
      matched = Boolean(cond) && `${message.from.name} ${message.from.email}`.toLowerCase().includes(cond);
      break;
    case 'recipient_match':
      matched = Boolean(cond) && message.to.some((t) => t.email.toLowerCase().includes(cond));
      break;
    case 'subject_match':
      matched = Boolean(cond) && message.subject.toLowerCase().includes(cond);
      break;
    case 'keyword_match':
      matched = Boolean(cond) && `${message.subject} ${message.bodyText}`.toLowerCase().includes(cond);
      break;
    case 'has_attachment':
      matched = message.attachments.length > 0;
      break;
    case 'account_match':
      matched = Boolean(cond) && message.accountId.toLowerCase() === cond;
      break;
    case 'domain_match':
      matched = Boolean(cond) && message.from.email.toLowerCase().endsWith(cond);
      break;
    case 'time_condition':
      matched = true;
      break;
    case 'manual':
      matched = Boolean(opts.simulate);
      break;
  }

  if (!matched) return { matched: false };
  if (!opts.simulate) seenExecutions.add(dedupeKey);

  return {
    matched: true,
    log: {
      id: `rlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ruleId: rule.id,
      ruleName: rule.name,
      messageId: message.id,
      subject: message.subject,
      actionApplied: `${rule.action}${rule.actionValue ? ` (${rule.actionValue})` : ''}`,
      status: opts.simulate ? 'simulated' : 'applied',
      detail: opts.simulate ? 'Simulation preview only — no message modified.' : 'Rule action applied safely.',
      atMs: Date.now(),
    },
  };
}

export function runDemoMailAiAssist(params: {
  action:
    | 'summarize'
    | 'draft_reply'
    | 'rewrite'
    | 'translate_en'
    | 'translate_vi'
    | 'extract_actions'
    | 'extract_meeting'
    | 'phishing_check';
  message: Pick<MailMessage, 'subject' | 'bodyText' | 'from' | 'replyTo' | 'attachments'>;
  tone?: MailAiTone;
  lang: 'vi' | 'en';
}): MailAiResult {
  const { action, message, tone = 'professional', lang } = params;
  // Always fence untrusted content before any processing
  void wrapUntrustedEmailForAi(message.subject, message.bodyText);
  const phishing = assessPhishingIndicators({
    fromEmail: message.from.email,
    replyTo: message.replyTo,
    subject: message.subject,
    bodyText: message.bodyText,
    hasExecutableAttachment: message.attachments.some((a) => a.malwareStatus === 'blocked'),
  });

  const disclaimer =
    lang === 'en'
      ? 'Informational AI/heuristic preview only — does not guarantee safety or replace human verification.'
      : 'Gợi ý mô phỏng/AI chỉ mang tính tham khảo — không thay thế kiểm chứng của con người hoặc đảm bảo an toàn tuyệt đối.';

  const label = lang === 'en' ? '[DEMO AI SAMPLE] ' : '[MẪU AI DEMO] ';

  switch (action) {
    case 'summarize':
      return {
        action,
        isDemoSample: true,
        processedByAi: false,
        text:
          lang === 'en'
            ? `${label}Summary of "${message.subject}" from ${message.from.name}: ${message.bodyText.slice(0, 180)}...`
            : `${label}Tóm tắt "${message.subject}" từ ${message.from.name}: ${message.bodyText.slice(0, 180)}...`,
        suggestedPriority: phishing.score >= 50 ? 'high' : message.attachments.length > 0 ? 'high' : 'medium',
        suggestedLabels: message.attachments.length > 0 ? ['Tài liệu', 'Cần phản hồi'] : ['Trao đổi'],
        phishingDisclaimer: disclaimer,
      };
    case 'draft_reply': {
      const toneGreeting =
        tone === 'formal'
          ? 'Kính gửi anh/chị'
          : tone === 'friendly'
          ? 'Chào bạn'
          : tone === 'sales'
          ? 'Xin chào quý khách'
          : 'Kính chào';
      return {
        action,
        isDemoSample: true,
        processedByAi: false,
        text:
          lang === 'en'
            ? `${label}(${tone}) Hi ${message.from.name},\n\nThank you for your email regarding "${message.subject}". We have received your message and will follow up shortly.\n\nBest regards,`
            : `${label}(${tone}) ${toneGreeting} ${message.from.name},\n\nCảm ơn anh/chị đã gửi thư về "${message.subject}". Chúng tôi đã tiếp nhận thông tin và sẽ phản hồi chi tiết trong thời gian sớm nhất.\n\nTrân trọng,`,
        phishingDisclaimer: disclaimer,
      };
    }
    case 'rewrite':
      return {
        action,
        isDemoSample: true,
        processedByAi: false,
        text: `${label}(${tone}) ${message.bodyText.slice(0, 320).trim()}`,
        phishingDisclaimer: disclaimer,
      };
    case 'translate_en':
      return {
        action,
        isDemoSample: true,
        processedByAi: false,
        text: `${label}[EN translation preview — connect GEMINI_API_KEY on server for live translation]\nSubject: ${message.subject}`,
        phishingDisclaimer: disclaimer,
      };
    case 'translate_vi':
      return {
        action,
        isDemoSample: true,
        processedByAi: false,
        text: `${label}[Bản dịch VI mẫu — kết nối GEMINI_API_KEY ở server để dịch thực]\nTiêu đề: ${message.subject}`,
        phishingDisclaimer: disclaimer,
      };
    case 'extract_actions':
      return {
        action,
        isDemoSample: true,
        processedByAi: false,
        text: `${label}${lang === 'en' ? 'Suggested action items extracted locally:' : 'Đầu việc gợi ý:'}`,
        actionItems: [
          lang === 'en' ? `Review "${message.subject}"` : `Rà soát nội dung "${message.subject}"`,
          lang === 'en' ? `Reply to ${message.from.email}` : `Phản hồi cho ${message.from.email}`,
          ...(message.attachments.length > 0
            ? [lang === 'en' ? 'Verify attached files before sharing' : 'Kiểm tra tệp đính kèm trước khi xử lý']
            : []),
        ],
        extractedDeadline: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
        phishingDisclaimer: disclaimer,
      };
    case 'extract_meeting':
      return {
        action,
        isDemoSample: true,
        processedByAi: false,
        text: `${label}${lang === 'en' ? 'Suggested meeting slot extracted.' : 'Đề xuất lịch họp dựa trên nội dung thư.'}`,
        meetingHint: `Trao đổi: ${message.subject} (09:30 ngày mai, Asia/Ho_Chi_Minh)`,
        phishingDisclaimer: disclaimer,
      };
    case 'phishing_check':
      return {
        action,
        isDemoSample: true,
        processedByAi: false,
        text:
          phishing.score > 0
            ? `${label}Risk score ${phishing.score}/100 — Signals: ${phishing.reasons.join(', ')}`
            : `${label}Risk score 0/100 — No obvious heuristic flags found.`,
        suggestedPriority: phishing.score >= 50 ? 'urgent' : 'low',
        phishingDisclaimer: disclaimer,
      };
  }
}

export interface MailAnalyticsSnapshot {
  isDemoData: boolean;
  rangeDays: number;
  totalAccounts: number;
  unreadCount: number;
  inboundVolume: number;
  outboundVolume: number;
  pendingShared: number;
  resolvedShared: number;
  slaCompliancePercent: number;
  storageUsedMb: number;
  volumeByAccount: Array<{ accountId: string; email: string; count: number; color: string }>;
  volumeByOrg: Array<{ orgId: string; count: number }>;
  syncFailures: number;
}

export function computeMailAnalytics(params: {
  accounts: MailAccount[];
  messages: MailMessage[];
  rangeDays: number;
  orgFilterId?: string;
}): MailAnalyticsSnapshot {
  const cutoffMs = Date.now() - params.rangeDays * 86_400_000;
  const scopedAccounts = params.orgFilterId
    ? params.accounts.filter((a) => a.orgId === params.orgFilterId)
    : params.accounts;
  const scopedMessages = params.messages.filter(
    (m) => (!params.orgFilterId || m.orgId === params.orgFilterId) && m.receivedAtMs >= cutoffMs,
  );

  let inbound = 0;
  let outbound = 0;
  let unread = 0;
  let pendingShared = 0;
  let resolvedShared = 0;
  let slaOk = 0;
  let slaTotal = 0;
  const byAcc = new Map<string, number>();
  const byOrg = new Map<string, number>();

  for (const m of scopedMessages) {
    if (m.direction === 'inbound') inbound += 1;
    else outbound += 1;
    if (!m.read && m.folder !== 'trash') unread += 1;
    if (m.sharedInboxId) {
      if (m.sharedStatus === 'resolved') resolvedShared += 1;
      else pendingShared += 1;
      if (m.slaDueAtMs) {
        slaTotal += 1;
        if (m.sharedStatus === 'resolved' || m.slaDueAtMs >= Date.now()) slaOk += 1;
      }
    }
    byAcc.set(m.accountId, (byAcc.get(m.accountId) || 0) + 1);
    byOrg.set(m.orgId, (byOrg.get(m.orgId) || 0) + 1);
  }

  return {
    isDemoData: scopedAccounts.some((a) => a.isDemo),
    rangeDays: params.rangeDays,
    totalAccounts: scopedAccounts.length,
    unreadCount: unread,
    inboundVolume: inbound,
    outboundVolume: outbound,
    pendingShared,
    resolvedShared,
    slaCompliancePercent: slaTotal > 0 ? Math.round((slaOk / slaTotal) * 100) : 100,
    storageUsedMb: scopedAccounts.reduce((s, a) => s + (a.storageUsedMb || 0), 0),
    volumeByAccount: scopedAccounts
      .map((a) => ({ accountId: a.id, email: a.email, count: byAcc.get(a.id) || 0, color: a.color }))
      .sort((a, b) => b.count - a.count),
    volumeByOrg: Array.from(byOrg.entries()).map(([orgId, count]) => ({ orgId, count })).sort((a, b) => b.count - a.count),
    syncFailures: scopedAccounts.filter((a) => a.status === 'error' || a.status === 'needs_reconnect').length,
  };
}

export function exportEventsToIcs(events: MailCalendarEvent[]): string {
  const fmt = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VinaOffice//VinaMail 360//VI'];
  for (const ev of events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@vinaoffice.example`);
    lines.push(`DTSTART:${fmt(ev.startAtMs)}`);
    lines.push(`DTEND:${fmt(ev.endAtMs)}`);
    lines.push(`SUMMARY:${ev.title.replace(/[\r\n]/g, ' ')}`);
    if (ev.location) lines.push(`LOCATION:${ev.location.replace(/[\r\n]/g, ' ')}`);
    lines.push(`DESCRIPTION:${ev.description.replace(/[\r\n]/g, '\\n')}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function parseIcsSummaryEvents(icsText: string, orgId: string, ownerUid: string): MailCalendarEvent[] {
  const blocks = icsText.split('BEGIN:VEVENT').slice(1);
  const out: MailCalendarEvent[] = [];
  for (const blk of blocks) {
    const summary = blk.match(/SUMMARY:(.+)/)?.[1]?.trim();
    if (!summary) continue;
    const loc = blk.match(/LOCATION:(.+)/)?.[1]?.trim() || '';
    const startRaw = blk.match(/DTSTART[^:]*:(\d{8}T\d{6}Z?)/)?.[1];
    const startMs = startRaw
      ? Date.parse(`${startRaw.slice(0, 4)}-${startRaw.slice(4, 6)}-${startRaw.slice(6, 8)}T${startRaw.slice(9, 11)}:${startRaw.slice(11, 13)}:${startRaw.slice(13, 15)}Z`)
      : Date.now() + 86_400_000;
    out.push({
      id: `ev_ics_${Date.now()}_${out.length}`,
      orgId,
      ownerUid,
      calendarName: 'ICS Import',
      kind: 'business',
      title: summary,
      description: 'Imported from .ics file',
      location: loc,
      startAtMs: Number.isNaN(startMs) ? Date.now() + 86_400_000 : startMs,
      endAtMs: (Number.isNaN(startMs) ? Date.now() + 86_400_000 : startMs) + 3_600_000,
      timezone: 'Asia/Ho_Chi_Minh',
      recurrence: 'none',
      attendees: [],
      myResponse: 'pending',
      reminderMinutes: 15,
    });
  }
  return out;
}

export function detectDuplicateContacts(contacts: MailContact[]): Array<[MailContact, MailContact]> {
  const seen = new Map<string, MailContact>();
  const dupes: Array<[MailContact, MailContact]> = [];
  for (const c of contacts) {
    const primary = (c.emails[0] || '').trim().toLowerCase();
    if (!primary) continue;
    const prev = seen.get(primary);
    if (prev) dupes.push([prev, c]);
    else seen.set(primary, c);
  }
  return dupes;
}

export function exportContactsToCsv(contacts: MailContact[]): string {
  const esc = (v: string) => `"${String(v || '').replace(/"/g, '""')}"`;
  const header = ['Name', 'Emails', 'Phones', 'Company', 'Title', 'Group', 'Scope'].join(',');
  const rows = contacts.map((c) =>
    [esc(c.name), esc(c.emails.join('; ')), esc(c.phones.join('; ')), esc(c.company), esc(c.jobTitle), esc(c.group), esc(c.scope)].join(','),
  );
  return [header, ...rows].join('\n');
}

export function exportContactsToVCard(contacts: MailContact[]): string {
  return contacts
    .map((c) =>
      [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${c.name}`,
        `ORG:${c.company}`,
        `TITLE:${c.jobTitle}`,
        ...c.emails.map((e) => `EMAIL:${e}`),
        ...c.phones.map((p) => `TEL:${p}`),
        'END:VCARD',
      ].join('\r\n'),
    )
    .join('\r\n');
}

export function buildEmlExport(message: MailMessage): string {
  return [
    `From: ${message.from.name} <${message.from.email}>`,
    `To: ${message.to.map((t) => `${t.name} <${t.email}>`).join(', ')}`,
    ...(message.cc.length ? [`Cc: ${message.cc.map((t) => `${t.name} <${t.email}>`).join(', ')}`] : []),
    `Subject: ${message.subject}`,
    `Date: ${new Date(message.sentAtMs).toUTCString()}`,
    `Message-ID: <${message.providerMessageId}@vinaoffice.example>`,
    'Content-Type: text/plain; charset=UTF-8',
    '',
    message.bodyText,
  ].join('\r\n');
}

export function countTasksByStatus(tasks: MailTask[]) {
  const now = Date.now();
  return {
    todo: tasks.filter((t) => t.status === 'todo').length,
    inProgress: tasks.filter((t) => t.status === 'in_progress').length,
    done: tasks.filter((t) => t.status === 'done').length,
    overdue: tasks.filter((t) => t.status !== 'done' && t.dueAtMs < now).length,
  };
}
