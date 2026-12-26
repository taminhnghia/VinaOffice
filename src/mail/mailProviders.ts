/**
 * VinaMail 360 — Capability-Based Email Provider Abstraction
 *
 * Keeps Gmail labels, Microsoft Graph delta folders, IMAP UIDVALIDITY, Zoho Mail,
 * and Demo simulated adapters strictly isolated without forcing identical behavior.
 */

import type {
  MailAccount,
  MailMessage,
  MailProviderType,
  ProviderCapabilities,
} from './types.ts';

export interface ProviderSyncResult {
  ok: boolean;
  cursor?: string;
  fetchedCount: number;
  dedupedCount: number;
  error?: string;
}

export interface ProviderOperationResult<T = unknown> {
  ok: boolean;
  data?: T;
  errorCode?:
    | 'PROVIDER_NOT_CONFIGURED'
    | 'CAPABILITY_UNSUPPORTED'
    | 'AUTH_REQUIRED'
    | 'RATE_LIMITED'
    | 'TIMEOUT'
    | 'NETWORK_ERROR'
    | 'DEMO_SIMULATED_ONLY';
  messageVi: string;
  messageEn: string;
}

export interface MailProviderAdapter {
  readonly id: 'gmail' | 'microsoft_graph' | 'imap_smtp' | 'zoho' | 'demo';
  getCapabilities(): ProviderCapabilities;
  authenticate(account: MailAccount): Promise<ProviderOperationResult<{ authUrl?: string }>>;
  refreshToken(account: MailAccount): Promise<ProviderOperationResult>;
  disconnect(account: MailAccount): Promise<ProviderOperationResult>;
  getAccountProfile(account: MailAccount): Promise<ProviderOperationResult<{ email: string; displayName: string }>>;
  listFolders(account: MailAccount): Promise<ProviderOperationResult<string[]>>;
  listMessages(account: MailAccount, folder: string, cursor?: string): Promise<ProviderOperationResult<MailMessage[]>>;
  getMessage(account: MailAccount, providerMessageId: string): Promise<ProviderOperationResult<MailMessage>>;
  getThread(account: MailAccount, threadId: string): Promise<ProviderOperationResult<MailMessage[]>>;
  searchMessages(account: MailAccount, query: string): Promise<ProviderOperationResult<MailMessage[]>>;
  createDraft(account: MailAccount, payload: { to: string[]; subject: string; bodyText: string }): Promise<ProviderOperationResult<{ draftId: string }>>;
  updateDraft(account: MailAccount, draftId: string, payload: { to: string[]; subject: string; bodyText: string }): Promise<ProviderOperationResult>;
  sendMessage(account: MailAccount, payload: { to: string[]; subject: string; bodyText: string; idempotencyKey: string }): Promise<ProviderOperationResult<{ messageId: string }>>;
  moveMessage(account: MailAccount, providerMessageId: string, targetFolder: string): Promise<ProviderOperationResult>;
  updateMessageFlags(account: MailAccount, providerMessageId: string, flags: { read?: boolean; starred?: boolean; flagged?: boolean }): Promise<ProviderOperationResult>;
  deleteMessage(account: MailAccount, providerMessageId: string): Promise<ProviderOperationResult>;
  downloadAttachment(account: MailAccount, attachmentId: string): Promise<ProviderOperationResult<{ url: string; expiresAtMs: number }>>;
  synchronize(account: MailAccount, cursor?: string): Promise<ProviderSyncResult>;
  getSyncStatus(account: MailAccount): { status: string; lastSyncAtMs?: number; cursor?: string };
}

export const PROVIDER_CAPABILITY_MATRIX: Record<MailProviderType, ProviderCapabilities> = {
  gmail: {
    supportsOAuth: true, supportsPkce: true, supportsLabels: true, supportsFolders: false,
    supportsThreading: true, supportsDeltaSync: true, supportsWebhooks: true, supportsServerSearch: true,
    supportsSharedMailboxes: false, supportsAliases: true, supportsScheduleSend: true, supportsUndoSendDelay: true,
    supportsReadReceipts: false, syncMechanism: 'gmail_history_id', maxAttachmentMb: 25,
    notesVi: 'Dùng nhãn Gmail (Labels) & History ID; không ép giống thư mục IMAP.',
    notesEn: 'Uses Gmail labels & History ID; preserves label semantics distinct from IMAP folders.',
  },
  google_workspace: {
    supportsOAuth: true, supportsPkce: true, supportsLabels: true, supportsFolders: false,
    supportsThreading: true, supportsDeltaSync: true, supportsWebhooks: true, supportsServerSearch: true,
    supportsSharedMailboxes: true, supportsAliases: true, supportsScheduleSend: true, supportsUndoSendDelay: true,
    supportsReadReceipts: true, syncMechanism: 'gmail_history_id', maxAttachmentMb: 25,
    notesVi: 'Hỗ trợ hộp thư ủy quyền Workspace, bí danh đã xác minh & Push Webhook.',
    notesEn: 'Supports Workspace delegated mailboxes, verified aliases & Push Webhooks.',
  },
  outlook: {
    supportsOAuth: true, supportsPkce: true, supportsLabels: false, supportsFolders: true,
    supportsThreading: true, supportsDeltaSync: true, supportsWebhooks: true, supportsServerSearch: true,
    supportsSharedMailboxes: false, supportsAliases: true, supportsScheduleSend: true, supportsUndoSendDelay: true,
    supportsReadReceipts: true, syncMechanism: 'ms_graph_delta', maxAttachmentMb: 25,
    notesVi: 'Sử dụng Microsoft Graph Delta Queries theo thư mục chuẩn.',
    notesEn: 'Uses Microsoft Graph Delta Queries over standard mail folders.',
  },
  hotmail: {
    supportsOAuth: true, supportsPkce: true, supportsLabels: false, supportsFolders: true,
    supportsThreading: true, supportsDeltaSync: true, supportsWebhooks: true, supportsServerSearch: true,
    supportsSharedMailboxes: false, supportsAliases: false, supportsScheduleSend: true, supportsUndoSendDelay: true,
    supportsReadReceipts: false, syncMechanism: 'ms_graph_delta', maxAttachmentMb: 25,
    notesVi: 'Kết nối qua Microsoft Entra ID OAuth2.',
    notesEn: 'Connects via Microsoft Entra ID OAuth2.',
  },
  microsoft_365: {
    supportsOAuth: true, supportsPkce: true, supportsLabels: false, supportsFolders: true,
    supportsThreading: true, supportsDeltaSync: true, supportsWebhooks: true, supportsServerSearch: true,
    supportsSharedMailboxes: true, supportsAliases: true, supportsScheduleSend: true, supportsUndoSendDelay: true,
    supportsReadReceipts: true, syncMechanism: 'ms_graph_delta', maxAttachmentMb: 35,
    notesVi: 'Hỗ trợ Shared Mailbox ủy quyền & Delta Graph cho doanh nghiệp.',
    notesEn: 'Supports delegated Shared Mailboxes & Graph Delta sync for enterprises.',
  },
  exchange_online: {
    supportsOAuth: true, supportsPkce: true, supportsLabels: false, supportsFolders: true,
    supportsThreading: true, supportsDeltaSync: true, supportsWebhooks: true, supportsServerSearch: true,
    supportsSharedMailboxes: true, supportsAliases: true, supportsScheduleSend: true, supportsUndoSendDelay: true,
    supportsReadReceipts: true, syncMechanism: 'ms_graph_delta', maxAttachmentMb: 35,
    notesVi: 'Hỗ trợ Exchange Online qua Microsoft Graph & OAuth2 doanh nghiệp.',
    notesEn: 'Supports Exchange Online via Microsoft Graph & enterprise OAuth2.',
  },
  yahoo: {
    supportsOAuth: false, supportsPkce: false, supportsLabels: false, supportsFolders: true,
    supportsThreading: false, supportsDeltaSync: false, supportsWebhooks: false, supportsServerSearch: true,
    supportsSharedMailboxes: false, supportsAliases: false, supportsScheduleSend: false, supportsUndoSendDelay: true,
    supportsReadReceipts: false, syncMechanism: 'imap_uidvalidity', maxAttachmentMb: 25,
    notesVi: 'Cần mật khẩu ứng dụng (App Password) & IMAP/SMTP TLS; không hỗ trợ webhook đẩy.',
    notesEn: 'Requires App Password & IMAP/SMTP TLS; no push webhooks.',
  },
  zoho: {
    supportsOAuth: true, supportsPkce: true, supportsLabels: true, supportsFolders: true,
    supportsThreading: true, supportsDeltaSync: true, supportsWebhooks: true, supportsServerSearch: true,
    supportsSharedMailboxes: true, supportsAliases: true, supportsScheduleSend: true, supportsUndoSendDelay: true,
    supportsReadReceipts: true, syncMechanism: 'zoho_cursor', maxAttachmentMb: 25,
    notesVi: 'Hỗ trợ Zoho Mail API OAuth2, nhãn & thư mục riêng biệt.',
    notesEn: 'Supports Zoho Mail API OAuth2 with labels & folders.',
  },
  icloud: {
    supportsOAuth: false, supportsPkce: false, supportsLabels: false, supportsFolders: true,
    supportsThreading: false, supportsDeltaSync: false, supportsWebhooks: false, supportsServerSearch: true,
    supportsSharedMailboxes: false, supportsAliases: true, supportsScheduleSend: false, supportsUndoSendDelay: true,
    supportsReadReceipts: false, syncMechanism: 'imap_uidvalidity', maxAttachmentMb: 20,
    notesVi: 'Yêu cầu Apple App-Specific Password và IMAP/SMTP bảo mật TLS.',
    notesEn: 'Requires Apple App-Specific Password and TLS IMAP/SMTP.',
  },
  custom_domain: {
    supportsOAuth: false, supportsPkce: false, supportsLabels: false, supportsFolders: true,
    supportsThreading: false, supportsDeltaSync: false, supportsWebhooks: false, supportsServerSearch: true,
    supportsSharedMailboxes: false, supportsAliases: true, supportsScheduleSend: false, supportsUndoSendDelay: true,
    supportsReadReceipts: false, syncMechanism: 'imap_uidvalidity', maxAttachmentMb: 20,
    notesVi: 'Email tên miền riêng qua IMAP/SMTP TLS (kiểm tra chặn SSRF nội bộ).',
    notesEn: 'Custom domain email via TLS IMAP/SMTP (SSRF private host blocking enabled).',
  },
  business_hosting: {
    supportsOAuth: false, supportsPkce: false, supportsLabels: false, supportsFolders: true,
    supportsThreading: false, supportsDeltaSync: false, supportsWebhooks: false, supportsServerSearch: true,
    supportsSharedMailboxes: false, supportsAliases: true, supportsScheduleSend: false, supportsUndoSendDelay: true,
    supportsReadReceipts: false, syncMechanism: 'imap_uidvalidity', maxAttachmentMb: 20,
    notesVi: 'Hosting doanh nghiệp chuẩn IMAP UID/UIDVALIDITY — không giữ IDLE trong serverless.',
    notesEn: 'Business hosting via IMAP UID/UIDVALIDITY — no persistent IDLE inside serverless.',
  },
  imap_smtp: {
    supportsOAuth: false, supportsPkce: false, supportsLabels: false, supportsFolders: true,
    supportsThreading: false, supportsDeltaSync: false, supportsWebhooks: false, supportsServerSearch: true,
    supportsSharedMailboxes: false, supportsAliases: false, supportsScheduleSend: false, supportsUndoSendDelay: true,
    supportsReadReceipts: false, syncMechanism: 'imap_uidvalidity', maxAttachmentMb: 20,
    notesVi: 'Tài khoản IMAP/SMTP chuẩn, cần cấu hình worker đồng bộ rời trên production.',
    notesEn: 'Generic IMAP/SMTP account; requires external sync worker in production.',
  },
  demo: {
    supportsOAuth: true, supportsPkce: true, supportsLabels: true, supportsFolders: true,
    supportsThreading: true, supportsDeltaSync: true, supportsWebhooks: true, supportsServerSearch: true,
    supportsSharedMailboxes: true, supportsAliases: true, supportsScheduleSend: true, supportsUndoSendDelay: true,
    supportsReadReceipts: true, syncMechanism: 'demo_simulated', maxAttachmentMb: 25,
    notesVi: 'Chế độ mô phỏng Demo cô lập — tuyệt đối không gửi email ra ngoài internet.',
    notesEn: 'Isolated Demo simulation — never delivers email to external recipients.',
  },
};

export const PROVIDER_DISPLAY_NAMES: Record<MailProviderType, string> = {
  gmail: 'Gmail',
  google_workspace: 'Google Workspace',
  outlook: 'Outlook',
  hotmail: 'Hotmail',
  microsoft_365: 'Microsoft 365',
  exchange_online: 'Exchange Online',
  yahoo: 'Yahoo Mail',
  zoho: 'Zoho Mail',
  icloud: 'iCloud Mail',
  custom_domain: 'Custom Domain',
  business_hosting: 'Business Hosting',
  imap_smtp: 'IMAP / SMTP',
  demo: 'Demo Mail',
};

function makeUnconfiguredAdapter(
  id: 'gmail' | 'microsoft_graph' | 'imap_smtp' | 'zoho',
  sampleType: MailProviderType,
  requiredEnv: string,
): MailProviderAdapter {
  const unconfigured = (): Promise<ProviderOperationResult<never>> =>
    Promise.resolve({
      ok: false,
      errorCode: 'PROVIDER_NOT_CONFIGURED',
      messageVi: `Chưa cấu hình ${requiredEnv} ở phía server. Không thể giả lập thành công trên môi trường thật.`,
      messageEn: `${requiredEnv} is not configured on the server. Refusing to fabricate success in production.`,
    });

  return {
    id,
    getCapabilities: () => PROVIDER_CAPABILITY_MATRIX[sampleType],
    authenticate: unconfigured,
    refreshToken: unconfigured,
    disconnect: unconfigured,
    getAccountProfile: unconfigured,
    listFolders: unconfigured,
    listMessages: unconfigured,
    getMessage: unconfigured,
    getThread: unconfigured,
    searchMessages: unconfigured,
    createDraft: unconfigured,
    updateDraft: unconfigured,
    sendMessage: unconfigured,
    moveMessage: unconfigured,
    updateMessageFlags: unconfigured,
    deleteMessage: unconfigured,
    downloadAttachment: unconfigured,
    synchronize: async () => ({
      ok: false,
      fetchedCount: 0,
      dedupedCount: 0,
      error: `PROVIDER_NOT_CONFIGURED:${id}`,
    }),
    getSyncStatus: (account) => ({
      status: account.status,
      lastSyncAtMs: account.lastSyncAtMs,
      cursor: account.syncCursor,
    }),
  };
}

export const GmailAdapter = makeUnconfiguredAdapter('gmail', 'gmail', 'GOOGLE_CLIENT_ID/SECRET');
export const MicrosoftGraphAdapter = makeUnconfiguredAdapter('microsoft_graph', 'microsoft_365', 'MICROSOFT_CLIENT_ID/SECRET');
export const ImapSmtpAdapter = makeUnconfiguredAdapter('imap_smtp', 'imap_smtp', 'MAIL_TOKEN_ENCRYPTION_KEY & per-account IMAP/SMTP TLS');
export const ZohoAdapter = makeUnconfiguredAdapter('zoho', 'zoho', 'ZOHO_CLIENT_ID/SECRET');

export function resolveProviderAdapter(provider: MailProviderType, isDemo: boolean): MailProviderAdapter {
  if (isDemo || provider === 'demo') return DemoMailAdapter;
  if (provider === 'gmail' || provider === 'google_workspace') return GmailAdapter;
  if (provider === 'outlook' || provider === 'hotmail' || provider === 'microsoft_365' || provider === 'exchange_online') {
    return MicrosoftGraphAdapter;
  }
  if (provider === 'zoho') return ZohoAdapter;
  return ImapSmtpAdapter;
}

export const DemoMailAdapter: MailProviderAdapter = {
  id: 'demo',
  getCapabilities: () => PROVIDER_CAPABILITY_MATRIX.demo,
  authenticate: async () => ({
    ok: true,
    data: { authUrl: undefined },
    messageVi: '[DEMO] Kết nối mô phỏng cục bộ (không cần OAuth thực).',
    messageEn: '[DEMO] Simulated local connection (no real OAuth required).',
  }),
  refreshToken: async () => ({
    ok: true,
    messageVi: '[DEMO] Làm mới phiên mô phỏng.',
    messageEn: '[DEMO] Simulated token refresh.',
  }),
  disconnect: async () => ({
    ok: true,
    messageVi: '[DEMO] Đã ngắt kết nối mô phỏng.',
    messageEn: '[DEMO] Simulated account disconnect.',
  }),
  getAccountProfile: async (account) => ({
    ok: true,
    data: { email: account.email, displayName: account.displayName },
    messageVi: '[DEMO] Hồ sơ tài khoản mô phỏng.',
    messageEn: '[DEMO] Simulated account profile.',
  }),
  listFolders: async () => ({
    ok: true,
    data: ['inbox', 'sent', 'drafts', 'scheduled', 'snoozed', 'archive', 'spam', 'trash'],
    messageVi: '[DEMO] Danh sách thư mục mô phỏng.',
    messageEn: '[DEMO] Simulated folder list.',
  }),
  listMessages: async () => ({
    ok: true,
    data: [],
    messageVi: '[DEMO] Đọc từ VinaMailStore cục bộ.',
    messageEn: '[DEMO] Read from local VinaMailStore.',
  }),
  getMessage: async () => ({
    ok: false,
    errorCode: 'DEMO_SIMULATED_ONLY',
    messageVi: '[DEMO] Đọc trực tiếp từ VinaMailStore.',
    messageEn: '[DEMO] Use local VinaMailStore.',
  }),
  getThread: async () => ({
    ok: true,
    data: [],
    messageVi: '[DEMO] Chuỗi hội thoại mô phỏng.',
    messageEn: '[DEMO] Simulated thread.',
  }),
  searchMessages: async () => ({
    ok: true,
    data: [],
    messageVi: '[DEMO] Tìm kiếm qua Smart Search cục bộ.',
    messageEn: '[DEMO] Search via local Smart Search.',
  }),
  createDraft: async () => ({
    ok: true,
    data: { draftId: `demo_draft_${Date.now()}` },
    messageVi: '[DEMO] Đã lưu bản nháp mô phỏng.',
    messageEn: '[DEMO] Saved simulated draft.',
  }),
  updateDraft: async () => ({
    ok: true,
    messageVi: '[DEMO] Đã cập nhật bản nháp mô phỏng.',
    messageEn: '[DEMO] Updated simulated draft.',
  }),
  sendMessage: async () => ({
    ok: true,
    data: { messageId: `demo_msg_${Date.now()}` },
    messageVi: '[DEMO] Đã mô phỏng gửi (KHÔNG gửi tới người nhận thật).',
    messageEn: '[DEMO] Simulated send (NOT delivered to real recipients).',
  }),
  moveMessage: async () => ({
    ok: true,
    messageVi: '[DEMO] Đã chuyển thư mục mô phỏng.',
    messageEn: '[DEMO] Moved message in demo store.',
  }),
  updateMessageFlags: async () => ({
    ok: true,
    messageVi: '[DEMO] Đã cập nhật trạng thái mô phỏng.',
    messageEn: '[DEMO] Updated flags in demo store.',
  }),
  deleteMessage: async () => ({
    ok: true,
    messageVi: '[DEMO] Đã xóa mô phỏng.',
    messageEn: '[DEMO] Deleted message in demo store.',
  }),
  downloadAttachment: async () => ({
    ok: true,
    data: { url: '#demo-safe-attachment', expiresAtMs: Date.now() + 300_000 },
    messageVi: '[DEMO] Tệp đính kèm mẫu an toàn.',
    messageEn: '[DEMO] Safe sample attachment reference.',
  }),
  synchronize: async (account, cursor) => ({
    ok: true,
    cursor: `demo_cursor_${account.id}_${Date.now()}`,
    fetchedCount: 0,
    dedupedCount: cursor ? 1 : 0,
  }),
  getSyncStatus: (account) => ({
    status: account.syncPaused ? 'paused' : 'connected',
    lastSyncAtMs: account.lastSyncAtMs,
    cursor: account.syncCursor,
  }),
};
