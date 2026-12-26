/**
 * VinaMail 360 — Core Domain Types (VO-UMP-MAIL-01)
 * Native VinaOffice 5.0 Unified Email & Communication Hub.
 */

export type MailLanguage = 'vi' | 'en';

export type MailEnvironmentMode = 'demo' | 'production';

export type MailProviderType =
  | 'gmail'
  | 'google_workspace'
  | 'outlook'
  | 'hotmail'
  | 'microsoft_365'
  | 'exchange_online'
  | 'yahoo'
  | 'zoho'
  | 'icloud'
  | 'custom_domain'
  | 'business_hosting'
  | 'imap_smtp'
  | 'demo';

export type MailAuthMethod = 'oauth2_pkce' | 'oauth2' | 'app_password' | 'imap_smtp_tls' | 'demo_simulated';

export type MailAccountStatus = 'connected' | 'syncing' | 'paused' | 'needs_reconnect' | 'error' | 'disconnected' | 'requires_config';

export type MailAccountGroupKind = 'personal' | 'business' | 'department' | 'brand' | 'project' | 'customer' | 'custom';

export type MailFolderId =
  | 'unified'
  | 'inbox'
  | 'unread'
  | 'starred'
  | 'important'
  | 'sent'
  | 'drafts'
  | 'scheduled'
  | 'snoozed'
  | 'archive'
  | 'spam'
  | 'trash'
  | 'attachments';

export type MailWorkspaceView =
  | 'mail'
  | 'accounts'
  | 'search'
  | 'shared'
  | 'rules'
  | 'templates'
  | 'signatures'
  | 'attachments'
  | 'calendar'
  | 'contacts'
  | 'tasks'
  | 'notifications'
  | 'analytics'
  | 'security'
  | 'admin'
  | 'integrations'
  | 'settings';

export type MailAdminRole =
  | 'platform_admin'
  | 'org_owner'
  | 'org_admin'
  | 'department_manager'
  | 'mailbox_admin'
  | 'team_member'
  | 'auditor'
  | 'personal_user';

export interface ProviderCapabilities {
  supportsOAuth: boolean;
  supportsPkce: boolean;
  supportsLabels: boolean;
  supportsFolders: boolean;
  supportsThreading: boolean;
  supportsDeltaSync: boolean;
  supportsWebhooks: boolean;
  supportsServerSearch: boolean;
  supportsSharedMailboxes: boolean;
  supportsAliases: boolean;
  supportsScheduleSend: boolean;
  supportsUndoSendDelay: boolean;
  supportsReadReceipts: boolean;
  syncMechanism: 'gmail_history_id' | 'ms_graph_delta' | 'imap_uidvalidity' | 'zoho_cursor' | 'demo_simulated';
  maxAttachmentMb: number;
  notesVi: string;
  notesEn: string;
}

export interface MailOrganization {
  id: string;
  name: string;
  slug: string;
  brandColor: string;
  logoText: string;
  domain: string;
  isDemo: boolean;
  aiEnabled: boolean;
  externalRecipientWarning: boolean;
  retentionDays: number;
  accountQuota: number;
}

export interface MailDepartment {
  id: string;
  orgId: string;
  name: string;
  code: string;
}

export interface MailUser {
  id: string;
  name: string;
  email: string;
  orgId: string;
  departmentId: string;
  role: MailAdminRole;
  avatarColor: string;
  title: string;
}

export interface MailAccountGroup {
  id: string;
  ownerUid: string;
  orgId?: string;
  name: string;
  kind: MailAccountGroupKind;
  color: string;
  order: number;
}

export interface MailSenderIdentity {
  id: string;
  accountId: string;
  displayName: string;
  email: string;
  replyTo?: string;
  isDefault: boolean;
  providerVerified: boolean;
}

export interface MailAccount {
  id: string;
  ownerUid: string;
  orgId: string;
  departmentId?: string;
  workspaceName: string;
  groupId: string;
  displayName: string;
  email: string;
  provider: MailProviderType;
  authMethod: MailAuthMethod;
  avatarText: string;
  color: string;
  order: number;
  isDefaultSender: boolean;
  signatureId?: string;
  replyTo?: string;
  status: MailAccountStatus;
  lastSyncAtMs?: number;
  syncIntervalMinutes: number;
  syncCursor?: string;
  syncPaused: boolean;
  notificationsEnabled: boolean;
  storageUsedMb?: number;
  storageLimitMb?: number;
  imapHost?: string;
  imapPort?: number;
  smtpHost?: string;
  smtpPort?: number;
  identities: MailSenderIdentity[];
  unreadCount: number;
  isDemo: boolean;
}

export interface MailAttachment {
  id: string;
  messageId: string;
  accountId: string;
  orgId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  safePreview: boolean;
  blockedReason?: string;
  malwareStatus: 'clean_demo' | 'unscanned' | 'blocked';
  downloadUrl?: string;
  savedToDrive?: boolean;
  projectTag?: string;
  createdAtMs: number;
  senderEmail: string;
}

export interface MailParticipant {
  name: string;
  email: string;
}

export interface MailMessage {
  id: string;
  providerMessageId: string;
  threadId: string;
  accountId: string;
  orgId: string;
  ownerUid: string;
  folder: Exclude<MailFolderId, 'unified' | 'unread' | 'starred' | 'important' | 'attachments'>;
  labels: string[];
  from: MailParticipant;
  to: MailParticipant[];
  cc: MailParticipant[];
  bcc: MailParticipant[];
  replyTo?: string;
  subject: string;
  snippet: string;
  bodyHtml: string;
  bodyText: string;
  hasRemoteImages: boolean;
  read: boolean;
  starred: boolean;
  flagged: boolean;
  important: boolean;
  sentAtMs: number;
  receivedAtMs: number;
  scheduledAtMs?: number;
  snoozedUntilMs?: number;
  projectTag?: string;
  sharedInboxId?: string;
  assignedToUserId?: string;
  assignedDeptId?: string;
  sharedStatus?: 'open' | 'pending' | 'in_progress' | 'resolved';
  slaDueAtMs?: number;
  phishingScore: number; // 0-100 heuristic indicator only
  phishingReasons: string[];
  attachments: MailAttachment[];
  isDemo: boolean;
  direction: 'inbound' | 'outbound';
}

export interface MailInternalComment {
  id: string;
  threadId: string;
  authorUserId: string;
  authorName: string;
  text: string;
  mentions: string[];
  createdAtMs: number;
}

export interface MailSharedInbox {
  id: string;
  orgId: string;
  name: string;
  email: string;
  departmentId: string;
  memberUserIds: string[];
  slaResponseMinutes: number;
  color: string;
  openCount: number;
  pendingCount: number;
  resolvedCount: number;
}

export interface MailDraft {
  id: string;
  accountId: string;
  orgId: string;
  ownerUid: string;
  replyToMessageId?: string;
  threadId?: string;
  mode: 'new' | 'reply' | 'reply_all' | 'forward';
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  bodyHtml: string;
  bodyText: string;
  isPlainText: boolean;
  signatureId?: string;
  scheduledAtMs?: number;
  attachmentNames: string[];
  updatedAtMs: number;
}

export interface MailSignature {
  id: string;
  ownerUid: string;
  orgId: string;
  accountId?: string;
  name: string;
  type: 'personal' | 'business' | 'department' | 'campaign' | 'reply' | 'forward';
  fullName: string;
  position: string;
  company: string;
  phone: string;
  website: string;
  logoText?: string;
  socialLinks?: string;
  disclaimer: string;
  isDefault: boolean;
}

export interface MailTemplate {
  id: string;
  ownerUid: string;
  orgId: string;
  name: string;
  category:
    | 'sales'
    | 'customer_service'
    | 'order_confirmation'
    | 'meeting_invitation'
    | 'quotation'
    | 'follow_up'
    | 'recruitment'
    | 'internal'
    | 'custom';
  subject: string;
  bodyText: string;
  variables: string[];
}

export type MailRuleTrigger =
  | 'incoming'
  | 'sender_match'
  | 'recipient_match'
  | 'subject_match'
  | 'keyword_match'
  | 'has_attachment'
  | 'account_match'
  | 'domain_match'
  | 'time_condition'
  | 'manual';

export type MailRuleAction =
  | 'apply_label'
  | 'move_folder'
  | 'mark_read'
  | 'mark_important'
  | 'assign_member'
  | 'create_task'
  | 'notify_user'
  | 'archive'
  | 'snooze'
  | 'suggest_reply'
  | 'ai_summary';

export interface MailRule {
  id: string;
  ownerUid: string;
  orgId: string;
  name: string;
  enabled: boolean;
  priority: number;
  trigger: MailRuleTrigger;
  conditionValue: string;
  action: MailRuleAction;
  actionValue: string;
  autoReplyAuthorized: boolean;
  lastRunAtMs?: number;
  runCount: number;
}

export interface MailRuleExecutionLog {
  id: string;
  ruleId: string;
  ruleName: string;
  messageId: string;
  subject: string;
  actionApplied: string;
  status: 'applied' | 'simulated' | 'skipped_duplicate' | 'skipped_loop_guard' | 'failed';
  detail: string;
  atMs: number;
}

export interface MailCalendarEvent {
  id: string;
  orgId: string;
  ownerUid: string;
  calendarName: string;
  kind: 'personal' | 'business' | 'team';
  title: string;
  description: string;
  location: string;
  startAtMs: number;
  endAtMs: number;
  timezone: string;
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
  attendees: string[];
  myResponse: 'accepted' | 'tentative' | 'declined' | 'pending';
  reminderMinutes: number;
  sourceMessageId?: string;
}

export interface MailContact {
  id: string;
  orgId: string;
  ownerUid: string;
  scope: 'personal' | 'business' | 'organization' | 'shared';
  name: string;
  emails: string[];
  phones: string[];
  company: string;
  jobTitle: string;
  group: string;
  tags: string[];
  favorite: boolean;
  notes: string;
}

export interface MailTask {
  id: string;
  orgId: string;
  ownerUid: string;
  accountId?: string;
  sourceMessageId?: string;
  title: string;
  description: string;
  assigneeUserId: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'todo' | 'in_progress' | 'done';
  dueAtMs: number;
  reminderAtMs?: number;
  attachmentsCount: number;
  comments: string[];
}

export interface MailNotification {
  id: string;
  orgId: string;
  accountId?: string;
  kind:
    | 'new_email'
    | 'important'
    | 'vip_sender'
    | 'connection_failure'
    | 'sync_failure'
    | 'assigned'
    | 'mention'
    | 'meeting'
    | 'task_deadline'
    | 'follow_up'
    | 'scheduled_sent';
  title: string;
  preview: string;
  read: boolean;
  createdAtMs: number;
  messageId?: string;
}

export interface MailAuditLog {
  id: string;
  orgId: string;
  actorUid: string;
  action: string;
  target: string;
  severity: 'info' | 'warning' | 'security';
  detail: string;
  atMs: number;
}

export interface MailSearchFilter {
  query: string;
  from?: string;
  to?: string;
  subject?: string;
  accountId?: string;
  groupId?: string;
  orgId?: string;
  folder?: MailFolderId;
  label?: string;
  hasAttachment?: boolean;
  attachmentType?: string;
  unreadOnly?: boolean;
  starredOnly?: boolean;
  importantOnly?: boolean;
  dateFromMs?: number;
  dateToMs?: number;
}

export interface MailSavedSearch {
  id: string;
  name: string;
  filter: MailSearchFilter;
}

export interface MailIntegrationItem {
  id: string;
  category:
    | 'google_oauth'
    | 'gmail_api'
    | 'google_calendar'
    | 'google_contacts'
    | 'microsoft_entra'
    | 'microsoft_graph'
    | 'generic_imap'
    | 'generic_smtp'
    | 'zoho_mail'
    | 'object_storage'
    | 'background_worker'
    | 'scheduler'
    | 'webhooks'
    | 'ai_provider'
    | 'monitoring'
    | 'error_tracking';
  name: string;
  status: 'NOT_CONFIGURED' | 'CONFIGURED' | 'VERIFIED' | 'UNAVAILABLE' | 'DISABLED' | 'DEMO_SIMULATED';
  requiredEnvVars: string[];
  setupSummaryVi: string;
  setupSummaryEn: string;
  lastCheckedAtMs?: number;
  lastError?: string;
  enabled: boolean;
  freeTierNoteVi: string;
  freeTierNoteEn: string;
}

export interface MailUserPreferences {
  density: 'compact' | 'comfortable';
  layout: 'three_pane' | 'two_pane' | 'fullscreen';
  theme: 'system' | 'light' | 'dark';
  undoSendDelaySec: number;
  blockRemoteImages: boolean;
  warnExternalRecipients: boolean;
  aiAssistantEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  browserNotifications: boolean;
  digestFrequency: 'realtime' | 'hourly' | 'daily';
  conversationView: boolean;
  showReadingPane: boolean;
  blockedSenders: string[];
}

export interface MailSyncJob {
  id: string;
  accountId: string;
  idempotencyKey: string;
  mode: 'initial' | 'incremental' | 'manual' | 'webhook';
  status: 'queued' | 'running' | 'completed' | 'failed';
  fetchedCount: number;
  dedupedCount: number;
  cursorAfter?: string;
  error?: string;
  startedAtMs: number;
  finishedAtMs?: number;
}

export interface MailSendJob {
  id: string;
  accountId: string;
  idempotencyKey: string;
  to: string[];
  subject: string;
  status: 'delayed_undo' | 'scheduled' | 'queued' | 'sent' | 'canceled' | 'failed';
  sendAtMs: number;
  createdAtMs: number;
  error?: string;
}

export type MailAiTone = 'professional' | 'friendly' | 'formal' | 'concise' | 'sales' | 'support' | 'executive';

export interface MailAiResult {
  action: string;
  isDemoSample: boolean;
  processedByAi: boolean;
  text: string;
  actionItems?: string[];
  suggestedPriority?: 'low' | 'medium' | 'high' | 'urgent';
  suggestedLabels?: string[];
  extractedDeadline?: string;
  meetingHint?: string;
  phishingDisclaimer: string;
}
