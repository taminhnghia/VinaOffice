import crypto from 'node:crypto';
import { getFirestoreAccessToken, hasFirestoreServerCredentials } from './firestoreAuthToken.ts';
import { resolveFirebaseProjectId, resolveFirestoreDatabaseId } from './auth.ts';

/**
 * VinaMail 360 Pro (V4.8.0) — Durable Mail Repository & Distributed Job Queue
 *
 * Replaces in-memory Map locking with transactional Firestore REST v1 persistence
 * (reusing api/_lib/firestoreAuthToken.ts RS256 OAuth2 token provider).
 *
 * Collections:
 * - mailOAuthStates (single-use, time-limited, user/org/provider/attempt-bound)
 * - mailProviderConfigs (encrypted server-only OAuth tokens & IMAP/SMTP secrets)
 * - mailAccounts (multi-account metadata, cursors, health, quotas)
 * - mailFolders (folder mappings, UIDVALIDITY, historyId, deltaLink)
 * - mailMessages (metadata + lazy body ref + retention expiry)
 * - mailSyncJobs (distributed lease, retry, backoff, dead-letter, idempotency)
 * - mailSendJobs (state machine DRAFT/QUEUED/SENDING/ACCEPTED/DELIVERY_UNKNOWN/FAILED/CANCELLED)
 * - mailAuditLogs (append-only security & operational events)
 *
 * MemoryMailRepository is strictly restricted to isolated tests & Demo mode.
 */

export const MAIL_COLLECTIONS = {
  oauthStates: 'mailOAuthStates',
  providerConfigs: 'mailProviderConfigs',
  accounts: 'mailAccounts',
  folders: 'mailFolders',
  messages: 'mailMessages',
  syncJobs: 'mailSyncJobs',
  sendJobs: 'mailSendJobs',
  auditLogs: 'mailAuditLogs',
} as const;

export type SyncJobState =
  | 'QUEUED'
  | 'RUNNING'
  | 'RETRY_WAIT'
  | 'COMPLETED'
  | 'FAILED'
  | 'DEAD_LETTER'
  | 'CANCELLED';

export type SendJobState =
  | 'DRAFT'
  | 'QUEUED'
  | 'SENDING'
  | 'ACCEPTED'
  | 'DELIVERY_UNKNOWN'
  | 'FAILED'
  | 'CANCELLED';

export interface StoredOAuthState {
  stateHash: string;
  ownerUid: string;
  orgId: string;
  provider: string;
  attemptId: string;
  codeVerifierCiphertext: string;
  redirectUri: string;
  includeCalendar: boolean;
  includeContacts: boolean;
  accountHintEmail?: string;
  consumed: boolean;
  createdAtMs: number;
  expiresAtMs: number;
  consumedAtMs?: number;
}

export interface StoredMailProviderConfig {
  accountId: string;
  ownerUid: string;
  orgId: string;
  provider: string;
  authMethod: 'oauth2_pkce' | 'imap_smtp_tls' | 'app_password';
  externalEmail: string;
  externalAccountId?: string;
  grantedScopes: string[];
  accessTokenCiphertext?: string;
  refreshTokenCiphertext?: string;
  passwordCiphertext?: string;
  tokenExpiresAtMs?: number;
  keyVersion: string;
  imapHost?: string;
  imapPort?: number;
  smtpHost?: string;
  smtpPort?: number;
  zohoRegion?: string;
  microsoftTenantId?: string;
  sharedMailboxEmail?: string;
  webhookSubscriptionId?: string;
  webhookExpiresAtMs?: number;
  revokedAtMs?: number;
  updatedAtMs: number;
}

export interface StoredMailAccount {
  id: string;
  ownerUid: string;
  orgId: string;
  groupId: string;
  displayName: string;
  email: string;
  provider: string;
  authMethod: string;
  color: string;
  order: number;
  status: 'connected' | 'syncing' | 'paused' | 'needs_reconnect' | 'error' | 'disconnected' | 'requires_config';
  syncCursor?: string;
  syncStrategy: 'gmail_history_id' | 'ms_graph_delta' | 'imap_uidvalidity' | 'zoho_cursor';
  retentionPolicy: 'metadata_only' | 'recent_30d' | 'recent_90d' | 'full_authorized';
  syncFolders: string[];
  lastSyncAtMs?: number;
  lastError?: string;
  errorCount: number;
  unreadCount: number;
  connectionTestStatus: 'NOT_TESTED' | 'PASSED' | 'FAILED' | 'PRODUCTION_VERIFIED';
  connectionTestAtMs?: number;
  storageUsedMb: number;
  storageLimitMb: number;
  updatedAtMs: number;
  createdAtMs: number;
}

export interface StoredMailFolder {
  id: string; // `${accountId}__${folderKey}`
  accountId: string;
  ownerUid: string;
  orgId: string;
  providerFolderId: string;
  name: string;
  role: 'inbox' | 'sent' | 'drafts' | 'archive' | 'spam' | 'trash' | 'custom';
  unreadCount: number;
  totalCount: number;
  uidValidity?: number;
  lastUid?: number;
  deltaLink?: string;
  historyId?: string;
  updatedAtMs: number;
}

export interface StoredMailMessageMeta {
  id: string;
  providerMessageId: string;
  threadId: string;
  accountId: string;
  ownerUid: string;
  orgId: string;
  folder: string;
  labels: string[];
  fromEmail: string;
  fromName: string;
  toEmails: string[];
  subject: string;
  snippet: string;
  hasAttachments: boolean;
  read: boolean;
  starred: boolean;
  flagged: boolean;
  receivedAtMs: number;
  sentAtMs: number;
  sizeBytes: number;
  bodyStorageRef?: string;
  inlineBodyText?: string;
  retentionExpiresAtMs?: number;
  uid?: number;
  updatedAtMs: number;
}

export interface DurableSyncJob {
  jobId: string;
  accountId: string;
  ownerUid: string;
  orgId: string;
  provider: string;
  idempotencyKey: string;
  mode: 'initial' | 'incremental' | 'manual' | 'webhook' | 'cursor_recovery';
  status: SyncJobState;
  attempts: number;
  maxAttempts: number;
  nextRunAtMs: number;
  leaseOwner?: string;
  leaseExpiresAtMs?: number;
  fetchedCount: number;
  dedupedCount: number;
  cursorBefore?: string;
  cursorAfter?: string;
  lastError?: string;
  createdAtMs: number;
  updatedAtMs: number;
  finishedAtMs?: number;
}

export interface DurableSendJob {
  jobId: string;
  accountId: string;
  ownerUid: string;
  orgId: string;
  provider: string;
  idempotencyKey: string;
  clientMessageId: string;
  fromEmail: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  inReplyTo?: string;
  references?: string;
  attachmentRefs: Array<{ filename: string; mimeType: string; sizeBytes: number; storageKey?: string; base64Data?: string }>;
  status: SendJobState;
  attempts: number;
  maxAttempts: number;
  sendAtMs: number;
  providerMessageId?: string;
  acceptedAtMs?: number;
  ambiguousReason?: string;
  lastError?: string;
  reconciledSentFound?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DurableMailAuditLog {
  logId: string;
  ownerUid: string;
  orgId: string;
  accountId?: string;
  action: string;
  target: string;
  severity: 'info' | 'warning' | 'security';
  detail: string;
  atMs: number;
}

export interface MailRepository {
  readonly kind: 'memory_demo_only' | 'firestore_rest';
  readonly durable: boolean;
  // OAuth State (single-use)
  saveOAuthState(state: StoredOAuthState): Promise<void>;
  consumeOAuthStateAtomic(stateHash: string, nowMs?: number): Promise<StoredOAuthState | null>;
  // Encrypted provider credentials
  saveProviderConfig(cfg: StoredMailProviderConfig): Promise<void>;
  getProviderConfig(accountId: string): Promise<StoredMailProviderConfig | null>;
  deleteProviderConfig(accountId: string): Promise<void>;
  // Accounts
  saveAccount(account: StoredMailAccount): Promise<void>;
  getAccount(accountId: string): Promise<StoredMailAccount | null>;
  listAccountsForUser(ownerUid: string): Promise<StoredMailAccount[]>;
  deleteAccountRecord(accountId: string): Promise<void>;
  // Folders
  saveFolders(folders: StoredMailFolder[]): Promise<void>;
  listFoldersForAccount(accountId: string): Promise<StoredMailFolder[]>;
  deleteFoldersForAccount(accountId: string): Promise<number>;
  // Messages metadata
  upsertMessages(messages: StoredMailMessageMeta[]): Promise<{ inserted: number; deduped: number }>;
  listMessages(params: { ownerUid: string; accountId?: string; folder?: string; unreadOnly?: boolean; limit?: number; beforeMs?: number }): Promise<{ items: StoredMailMessageMeta[]; nextCursorMs?: number }>;
  deleteMessagesForAccount(accountId: string): Promise<number>;
  // Sync Jobs (distributed lease)
  enqueueSyncJobIdempotent(job: DurableSyncJob): Promise<{ job: DurableSyncJob; reused: boolean }>;
  claimNextSyncJobAtomic(workerId: string, nowMs?: number, leaseDurationMs?: number): Promise<DurableSyncJob | null>;
  renewSyncJobLease(jobId: string, workerId: string, leaseDurationMs?: number, nowMs?: number): Promise<boolean>;
  updateSyncJob(job: DurableSyncJob): Promise<void>;
  getSyncJob(jobId: string): Promise<DurableSyncJob | null>;
  listSyncJobsForAccount(accountId: string, limit?: number): Promise<DurableSyncJob[]>;
  // Send Jobs
  enqueueSendJobIdempotent(job: DurableSendJob): Promise<{ job: DurableSendJob; reused: boolean }>;
  getSendJob(jobId: string): Promise<DurableSendJob | null>;
  updateSendJob(job: DurableSendJob): Promise<void>;
  listDueSendJobs(nowMs?: number, limit?: number): Promise<DurableSendJob[]>;
  listSendJobsForUser(ownerUid: string, limit?: number): Promise<DurableSendJob[]>;
  // Audit logs
  appendAudit(entry: DurableMailAuditLog): Promise<void>;
  listAudits(ownerUid?: string, limit?: number): Promise<DurableMailAuditLog[]>;
  // Health probe
  ping(): Promise<{ ok: boolean; kind: string; latencyMs: number; error?: string }>;
}

export function hashOAuthState(rawState: string): string {
  return crypto.createHash('sha256').update(String(rawState || '')).digest('hex');
}

function safeDocId(raw: string): string {
  return String(raw || '')
    .replace(/[^a-zA-Z0-9_.-]/g, '_')
    .slice(0, 120);
}

/**
 * Isolated in-memory repository strictly for unit tests & Demo Sandbox.
 */
export class MemoryMailRepository implements MailRepository {
  readonly kind = 'memory_demo_only' as const;
  readonly durable = false;
  private oauthStates = new Map<string, StoredOAuthState>();
  private providerConfigs = new Map<string, StoredMailProviderConfig>();
  private accounts = new Map<string, StoredMailAccount>();
  private folders = new Map<string, StoredMailFolder>();
  private messages = new Map<string, StoredMailMessageMeta>();
  private syncJobs = new Map<string, DurableSyncJob>();
  private syncByIdem = new Map<string, string>();
  private sendJobs = new Map<string, DurableSendJob>();
  private sendByIdem = new Map<string, string>();
  private audits: DurableMailAuditLog[] = [];
  private tail: Promise<void> = Promise.resolve();

  private async lock<T>(fn: () => T | Promise<T>): Promise<T> {
    const prev = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((r) => { release = r; });
    await prev;
    try { return await fn(); } finally { release(); }
  }

  async saveOAuthState(state: StoredOAuthState): Promise<void> {
    this.oauthStates.set(state.stateHash, { ...state });
  }

  async consumeOAuthStateAtomic(stateHash: string, nowMs = Date.now()): Promise<StoredOAuthState | null> {
    return this.lock(() => {
      const existing = this.oauthStates.get(stateHash);
      if (!existing || existing.consumed || nowMs > existing.expiresAtMs) return null;
      const updated: StoredOAuthState = { ...existing, consumed: true, consumedAtMs: nowMs };
      this.oauthStates.set(stateHash, updated);
      return updated;
    });
  }

  async saveProviderConfig(cfg: StoredMailProviderConfig): Promise<void> {
    this.providerConfigs.set(cfg.accountId, { ...cfg });
  }

  async getProviderConfig(accountId: string): Promise<StoredMailProviderConfig | null> {
    const found = this.providerConfigs.get(accountId);
    return found ? { ...found } : null;
  }

  async deleteProviderConfig(accountId: string): Promise<void> {
    this.providerConfigs.delete(accountId);
  }

  async saveAccount(account: StoredMailAccount): Promise<void> {
    this.accounts.set(account.id, { ...account });
  }

  async getAccount(accountId: string): Promise<StoredMailAccount | null> {
    const found = this.accounts.get(accountId);
    return found ? { ...found } : null;
  }

  async listAccountsForUser(ownerUid: string): Promise<StoredMailAccount[]> {
    return Array.from(this.accounts.values())
      .filter((a) => a.ownerUid === ownerUid)
      .sort((a, b) => a.order - b.order);
  }

  async deleteAccountRecord(accountId: string): Promise<void> {
    this.accounts.delete(accountId);
  }

  async saveFolders(folders: StoredMailFolder[]): Promise<void> {
    for (const f of folders) this.folders.set(f.id, { ...f });
  }

  async listFoldersForAccount(accountId: string): Promise<StoredMailFolder[]> {
    return Array.from(this.folders.values()).filter((f) => f.accountId === accountId);
  }

  async deleteFoldersForAccount(accountId: string): Promise<number> {
    let count = 0;
    for (const [k, v] of this.folders) {
      if (v.accountId === accountId) { this.folders.delete(k); count += 1; }
    }
    return count;
  }

  async upsertMessages(messages: StoredMailMessageMeta[]): Promise<{ inserted: number; deduped: number }> {
    let inserted = 0;
    let deduped = 0;
    for (const m of messages) {
      if (this.messages.has(m.id)) {
        deduped += 1;
      } else {
        inserted += 1;
      }
      this.messages.set(m.id, { ...m });
    }
    return { inserted, deduped };
  }

  async listMessages(params: { ownerUid: string; accountId?: string; folder?: string; unreadOnly?: boolean; limit?: number; beforeMs?: number }) {
    const lim = Math.max(1, Math.min(200, params.limit ?? 50));
    const filtered = Array.from(this.messages.values())
      .filter((m) => m.ownerUid === params.ownerUid)
      .filter((m) => !params.accountId || m.accountId === params.accountId)
      .filter((m) => !params.folder || params.folder === 'unified' || m.folder === params.folder)
      .filter((m) => !params.unreadOnly || !m.read)
      .filter((m) => !params.beforeMs || m.receivedAtMs < params.beforeMs)
      .sort((a, b) => b.receivedAtMs - a.receivedAtMs);
    const items = filtered.slice(0, lim);
    const nextCursorMs = filtered.length > lim ? items[items.length - 1]?.receivedAtMs : undefined;
    return { items, nextCursorMs };
  }

  async deleteMessagesForAccount(accountId: string): Promise<number> {
    let count = 0;
    for (const [k, v] of this.messages) {
      if (v.accountId === accountId) { this.messages.delete(k); count += 1; }
    }
    return count;
  }

  async enqueueSyncJobIdempotent(job: DurableSyncJob): Promise<{ job: DurableSyncJob; reused: boolean }> {
    return this.lock(() => {
      const existingId = this.syncByIdem.get(job.idempotencyKey);
      if (existingId) {
        const existing = this.syncJobs.get(existingId);
        if (existing) return { job: { ...existing }, reused: true };
      }
      this.syncJobs.set(job.jobId, { ...job });
      this.syncByIdem.set(job.idempotencyKey, job.jobId);
      return { job: { ...job }, reused: false };
    });
  }

  async claimNextSyncJobAtomic(workerId: string, nowMs = Date.now(), leaseDurationMs = 60_000): Promise<DurableSyncJob | null> {
    return this.lock(() => {
      const busyAccounts = new Set<string>();
      for (const j of this.syncJobs.values()) {
        if (j.status === 'RUNNING' && (j.leaseExpiresAtMs ?? 0) > nowMs) {
          busyAccounts.add(j.accountId);
        }
      }
      const candidates = Array.from(this.syncJobs.values())
        .filter((j) => {
          if (busyAccounts.has(j.accountId)) return false;
          if ((j.status === 'QUEUED' || j.status === 'RETRY_WAIT') && j.nextRunAtMs <= nowMs) return true;
          // Recover expired lease from crashed worker
          if (j.status === 'RUNNING' && (j.leaseExpiresAtMs ?? 0) <= nowMs) return true;
          return false;
        })
        .sort((a, b) => a.nextRunAtMs - b.nextRunAtMs);

      const picked = candidates[0];
      if (!picked) return null;
      const claimed: DurableSyncJob = {
        ...picked,
        status: 'RUNNING',
        attempts: picked.attempts + 1,
        leaseOwner: workerId,
        leaseExpiresAtMs: nowMs + leaseDurationMs,
        updatedAtMs: nowMs,
      };
      this.syncJobs.set(claimed.jobId, claimed);
      return { ...claimed };
    });
  }

  async renewSyncJobLease(jobId: string, workerId: string, leaseDurationMs = 60_000, nowMs = Date.now()): Promise<boolean> {
    return this.lock(() => {
      const cur = this.syncJobs.get(jobId);
      if (!cur || cur.status !== 'RUNNING' || cur.leaseOwner !== workerId) return false;
      this.syncJobs.set(jobId, { ...cur, leaseExpiresAtMs: nowMs + leaseDurationMs, updatedAtMs: nowMs });
      return true;
    });
  }

  async updateSyncJob(job: DurableSyncJob): Promise<void> {
    this.syncJobs.set(job.jobId, { ...job });
  }

  async getSyncJob(jobId: string): Promise<DurableSyncJob | null> {
    const j = this.syncJobs.get(jobId);
    return j ? { ...j } : null;
  }

  async listSyncJobsForAccount(accountId: string, limit = 30): Promise<DurableSyncJob[]> {
    return Array.from(this.syncJobs.values())
      .filter((j) => j.accountId === accountId)
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(0, limit);
  }

  async enqueueSendJobIdempotent(job: DurableSendJob): Promise<{ job: DurableSendJob; reused: boolean }> {
    return this.lock(() => {
      const existingId = this.sendByIdem.get(job.idempotencyKey);
      if (existingId) {
        const existing = this.sendJobs.get(existingId);
        if (existing) return { job: { ...existing }, reused: true };
      }
      this.sendJobs.set(job.jobId, { ...job });
      this.sendByIdem.set(job.idempotencyKey, job.jobId);
      return { job: { ...job }, reused: false };
    });
  }

  async getSendJob(jobId: string): Promise<DurableSendJob | null> {
    const j = this.sendJobs.get(jobId);
    return j ? { ...j } : null;
  }

  async updateSendJob(job: DurableSendJob): Promise<void> {
    this.sendJobs.set(job.jobId, { ...job });
  }

  async listDueSendJobs(nowMs = Date.now(), limit = 20): Promise<DurableSendJob[]> {
    return Array.from(this.sendJobs.values())
      .filter((j) => j.status === 'QUEUED' && j.sendAtMs <= nowMs)
      .sort((a, b) => a.sendAtMs - b.sendAtMs)
      .slice(0, limit);
  }

  async listSendJobsForUser(ownerUid: string, limit = 50): Promise<DurableSendJob[]> {
    return Array.from(this.sendJobs.values())
      .filter((j) => j.ownerUid === ownerUid)
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(0, limit);
  }

  async appendAudit(entry: DurableMailAuditLog): Promise<void> {
    this.audits.unshift({ ...entry });
    if (this.audits.length > 500) this.audits.length = 500;
  }

  async listAudits(ownerUid?: string, limit = 50): Promise<DurableMailAuditLog[]> {
    return this.audits
      .filter((a) => !ownerUid || a.ownerUid === ownerUid)
      .slice(0, limit);
  }

  async ping() {
    return { ok: true, kind: this.kind, latencyMs: 0 };
  }
}

// ---- Firestore REST v1 Value Codec ----

type FsValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { arrayValue: { values?: FsValue[] } }
  | { mapValue: { fields?: Record<string, FsValue> } };

function encodeFs(val: unknown): FsValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) return { arrayValue: { values: val.map((v) => encodeFs(v)) } };
  if (typeof val === 'object') {
    const fields: Record<string, FsValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = encodeFs(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function decodeFs(v: FsValue | undefined): unknown {
  if (!v) return undefined;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('stringValue' in v) return v.stringValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map((x) => decodeFs(x));
  if ('mapValue' in v) {
    const out: Record<string, unknown> = {};
    for (const [k, fv] of Object.entries(v.mapValue.fields || {})) out[k] = decodeFs(fv);
    return out;
  }
  return undefined;
}

function encodeFields(obj: object): Record<string, FsValue> {
  const fields: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v !== undefined) fields[k] = encodeFs(v);
  }
  return fields;
}

function decodeDoc<T>(doc: { fields?: Record<string, FsValue> }): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) out[k] = decodeFs(v);
  return out as T;
}

export interface FirestoreMailRepoOptions {
  projectId: string;
  databaseId?: string;
  fetchImpl?: typeof fetch;
  getAccessToken?: () => Promise<string>;
}

/**
 * Durable Firestore REST v1 Mail Repository (serverless-safe, zero firebase-admin IAM dependency).
 */
export class FirestoreMailRepository implements MailRepository {
  readonly kind = 'firestore_rest' as const;
  readonly durable = true;
  private readonly projectId: string;
  private readonly databaseId: string;
  private readonly fetchFn: typeof fetch;
  private readonly tokenFn: () => Promise<string>;

  constructor(opts: FirestoreMailRepoOptions) {
    this.projectId = opts.projectId.trim();
    this.databaseId = (opts.databaseId || '(default)').trim() || '(default)';
    this.fetchFn = opts.fetchImpl ?? globalThis.fetch;
    this.tokenFn = opts.getAccessToken ?? (async () => {
      const res = await getFirestoreAccessToken();
      if (!res.ok) throw new Error(res.error);
      return res.accessToken;
    });
  }

  private get docBasePath(): string {
    return `projects/${this.projectId}/databases/${this.databaseId}/documents`;
  }

  private get apiBase(): string {
    return `https://firestore.googleapis.com/v1/${this.docBasePath}`;
  }

  private async headers(): Promise<Record<string, string>> {
    return {
      Authorization: `Bearer ${await this.tokenFn()}`,
      'Content-Type': 'application/json',
    };
  }

  private async getDoc<T>(collection: string, id: string, tx?: string): Promise<T | null> {
    const qs = tx ? `?transaction=${encodeURIComponent(tx)}` : '';
    const res = await this.fetchFn(`${this.apiBase}/${collection}/${encodeURIComponent(safeDocId(id))}${qs}`, {
      method: 'GET',
      headers: await this.headers(),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`MAIL_FS_GET_${collection}_${res.status}`);
    const body = (await res.json()) as { fields?: Record<string, FsValue> };
    return decodeDoc<T>(body);
  }

  private async putDoc(collection: string, id: string, data: object): Promise<void> {
    const res = await this.fetchFn(`${this.apiBase}/${collection}/${encodeURIComponent(safeDocId(id))}`, {
      method: 'PATCH',
      headers: await this.headers(),
      body: JSON.stringify({ fields: encodeFields(data) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`MAIL_FS_PUT_${collection}_${res.status}`);
  }

  private async deleteDoc(collection: string, id: string): Promise<void> {
    const res = await this.fetchFn(`${this.apiBase}/${collection}/${encodeURIComponent(safeDocId(id))}`, {
      method: 'DELETE',
      headers: await this.headers(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok && res.status !== 404) throw new Error(`MAIL_FS_DELETE_${collection}_${res.status}`);
  }

  private async queryEq<T>(collection: string, fieldPath: string, value: string | number, limit = 100): Promise<T[]> {
    const res = await this.fetchFn(`${this.apiBase}:runQuery`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collection }],
          where: { fieldFilter: { field: { fieldPath }, op: 'EQUAL', value: encodeFs(value) } },
          limit,
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`MAIL_FS_QUERY_${collection}_${res.status}`);
    const rows = (await res.json()) as Array<{ document?: { fields?: Record<string, FsValue> } }>;
    return rows.filter((r) => r.document).map((r) => decodeDoc<T>(r.document!));
  }

  private async beginTx(): Promise<string> {
    const res = await this.fetchFn(`${this.apiBase}:beginTransaction`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify({ options: { readWrite: {} } }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`MAIL_FS_BEGIN_TX_${res.status}`);
    const json = (await res.json()) as { transaction?: string };
    if (!json.transaction) throw new Error('MAIL_FS_MISSING_TX');
    return json.transaction;
  }

  private async rollbackTx(transaction: string): Promise<void> {
    try {
      await this.fetchFn(`${this.apiBase}:rollback`, {
        method: 'POST',
        headers: await this.headers(),
        body: JSON.stringify({ transaction }),
        signal: AbortSignal.timeout(8_000),
      });
    } catch { /* best-effort */ }
  }

  private async commitTx(
    writes: Array<{ update: { name: string; fields: Record<string, FsValue> }; currentDocument?: { exists?: boolean } }>,
    transaction?: string,
  ): Promise<void> {
    const payload: Record<string, unknown> = { writes };
    if (transaction) payload.transaction = transaction;
    const res = await this.fetchFn(`${this.apiBase}:commit`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) throw new Error(`MAIL_FS_COMMIT_${res.status}`);
  }

  async saveOAuthState(state: StoredOAuthState): Promise<void> {
    await this.putDoc(MAIL_COLLECTIONS.oauthStates, state.stateHash, state);
  }

  async consumeOAuthStateAtomic(stateHash: string, nowMs = Date.now()): Promise<StoredOAuthState | null> {
    const tx = await this.beginTx();
    try {
      const existing = await this.getDoc<StoredOAuthState>(MAIL_COLLECTIONS.oauthStates, stateHash, tx);
      if (!existing || existing.consumed || nowMs > existing.expiresAtMs) {
        await this.rollbackTx(tx);
        return null;
      }
      const updated: StoredOAuthState = { ...existing, consumed: true, consumedAtMs: nowMs };
      await this.commitTx(
        [{ update: { name: `${this.docBasePath}/${MAIL_COLLECTIONS.oauthStates}/${safeDocId(stateHash)}`, fields: encodeFields(updated) } }],
        tx,
      );
      return updated;
    } catch {
      await this.rollbackTx(tx);
      return null;
    }
  }

  async saveProviderConfig(cfg: StoredMailProviderConfig): Promise<void> {
    await this.putDoc(MAIL_COLLECTIONS.providerConfigs, cfg.accountId, cfg);
  }

  async getProviderConfig(accountId: string): Promise<StoredMailProviderConfig | null> {
    return this.getDoc<StoredMailProviderConfig>(MAIL_COLLECTIONS.providerConfigs, accountId);
  }

  async deleteProviderConfig(accountId: string): Promise<void> {
    await this.deleteDoc(MAIL_COLLECTIONS.providerConfigs, accountId);
  }

  async saveAccount(account: StoredMailAccount): Promise<void> {
    await this.putDoc(MAIL_COLLECTIONS.accounts, account.id, account);
  }

  async getAccount(accountId: string): Promise<StoredMailAccount | null> {
    return this.getDoc<StoredMailAccount>(MAIL_COLLECTIONS.accounts, accountId);
  }

  async listAccountsForUser(ownerUid: string): Promise<StoredMailAccount[]> {
    const rows = await this.queryEq<StoredMailAccount>(MAIL_COLLECTIONS.accounts, 'ownerUid', ownerUid, 100);
    return rows.sort((a, b) => a.order - b.order);
  }

  async deleteAccountRecord(accountId: string): Promise<void> {
    await this.deleteDoc(MAIL_COLLECTIONS.accounts, accountId);
  }

  async saveFolders(folders: StoredMailFolder[]): Promise<void> {
    if (!folders.length) return;
    await this.commitTx(
      folders.slice(0, 400).map((f) => ({
        update: { name: `${this.docBasePath}/${MAIL_COLLECTIONS.folders}/${safeDocId(f.id)}`, fields: encodeFields(f) },
      })),
    );
  }

  async listFoldersForAccount(accountId: string): Promise<StoredMailFolder[]> {
    return this.queryEq<StoredMailFolder>(MAIL_COLLECTIONS.folders, 'accountId', accountId, 100);
  }

  async deleteFoldersForAccount(accountId: string): Promise<number> {
    const rows = await this.listFoldersForAccount(accountId);
    for (const r of rows) await this.deleteDoc(MAIL_COLLECTIONS.folders, r.id);
    return rows.length;
  }

  async upsertMessages(messages: StoredMailMessageMeta[]): Promise<{ inserted: number; deduped: number }> {
    if (!messages.length) return { inserted: 0, deduped: 0 };
    const chunks: StoredMailMessageMeta[][] = [];
    for (let i = 0; i < messages.length; i += 200) chunks.push(messages.slice(i, i + 200));
    for (const chunk of chunks) {
      await this.commitTx(
        chunk.map((m) => ({
          update: { name: `${this.docBasePath}/${MAIL_COLLECTIONS.messages}/${safeDocId(m.id)}`, fields: encodeFields(m) },
        })),
      );
    }
    return { inserted: messages.length, deduped: 0 };
  }

  async listMessages(params: { ownerUid: string; accountId?: string; folder?: string; unreadOnly?: boolean; limit?: number; beforeMs?: number }) {
    const lim = Math.max(1, Math.min(200, params.limit ?? 50));
    const rows = params.accountId
      ? await this.queryEq<StoredMailMessageMeta>(MAIL_COLLECTIONS.messages, 'accountId', params.accountId, 200)
      : await this.queryEq<StoredMailMessageMeta>(MAIL_COLLECTIONS.messages, 'ownerUid', params.ownerUid, 200);
    const filtered = rows
      .filter((m) => m.ownerUid === params.ownerUid)
      .filter((m) => !params.folder || params.folder === 'unified' || m.folder === params.folder)
      .filter((m) => !params.unreadOnly || !m.read)
      .filter((m) => !params.beforeMs || m.receivedAtMs < params.beforeMs)
      .sort((a, b) => b.receivedAtMs - a.receivedAtMs);
    const items = filtered.slice(0, lim);
    const nextCursorMs = filtered.length > lim ? items[items.length - 1]?.receivedAtMs : undefined;
    return { items, nextCursorMs };
  }

  async deleteMessagesForAccount(accountId: string): Promise<number> {
    const rows = await this.queryEq<StoredMailMessageMeta>(MAIL_COLLECTIONS.messages, 'accountId', accountId, 200);
    for (const r of rows) await this.deleteDoc(MAIL_COLLECTIONS.messages, r.id);
    return rows.length;
  }

  async enqueueSyncJobIdempotent(job: DurableSyncJob): Promise<{ job: DurableSyncJob; reused: boolean }> {
    const docId = safeDocId(`sync_${hashOAuthState(job.idempotencyKey).slice(0, 32)}`);
    const tx = await this.beginTx();
    try {
      const existing = await this.getDoc<DurableSyncJob>(MAIL_COLLECTIONS.syncJobs, docId, tx);
      if (existing) {
        await this.rollbackTx(tx);
        return { job: existing, reused: true };
      }
      const saved: DurableSyncJob = { ...job, jobId: docId };
      await this.commitTx(
        [{ update: { name: `${this.docBasePath}/${MAIL_COLLECTIONS.syncJobs}/${docId}`, fields: encodeFields(saved) }, currentDocument: { exists: false } }],
        tx,
      );
      return { job: saved, reused: false };
    } catch {
      await this.rollbackTx(tx);
      const fallback = await this.getDoc<DurableSyncJob>(MAIL_COLLECTIONS.syncJobs, docId);
      if (fallback) return { job: fallback, reused: true };
      throw new Error('MAIL_FS_ENQUEUE_SYNC_FAILED');
    }
  }

  async claimNextSyncJobAtomic(workerId: string, nowMs = Date.now(), leaseDurationMs = 60_000): Promise<DurableSyncJob | null> {
    const queued = await this.queryEq<DurableSyncJob>(MAIL_COLLECTIONS.syncJobs, 'status', 'QUEUED', 15);
    const retrying = await this.queryEq<DurableSyncJob>(MAIL_COLLECTIONS.syncJobs, 'status', 'RETRY_WAIT', 15);
    const running = await this.queryEq<DurableSyncJob>(MAIL_COLLECTIONS.syncJobs, 'status', 'RUNNING', 20);
    const busyAccounts = new Set(
      running.filter((j) => (j.leaseExpiresAtMs ?? 0) > nowMs).map((j) => j.accountId),
    );
    const expiredRunning = running.filter((j) => (j.leaseExpiresAtMs ?? 0) <= nowMs);
    const candidates = [...queued, ...retrying, ...expiredRunning]
      .filter((j) => j.nextRunAtMs <= nowMs && !busyAccounts.has(j.accountId))
      .sort((a, b) => a.nextRunAtMs - b.nextRunAtMs);

    for (const candidate of candidates) {
      const tx = await this.beginTx();
      try {
        const fresh = await this.getDoc<DurableSyncJob>(MAIL_COLLECTIONS.syncJobs, candidate.jobId, tx);
        if (!fresh) { await this.rollbackTx(tx); continue; }
        const canTake =
          ((fresh.status === 'QUEUED' || fresh.status === 'RETRY_WAIT') && fresh.nextRunAtMs <= nowMs) ||
          (fresh.status === 'RUNNING' && (fresh.leaseExpiresAtMs ?? 0) <= nowMs);
        if (!canTake) { await this.rollbackTx(tx); continue; }
        const claimed: DurableSyncJob = {
          ...fresh,
          status: 'RUNNING',
          attempts: fresh.attempts + 1,
          leaseOwner: workerId,
          leaseExpiresAtMs: nowMs + leaseDurationMs,
          updatedAtMs: nowMs,
        };
        await this.commitTx(
          [{ update: { name: `${this.docBasePath}/${MAIL_COLLECTIONS.syncJobs}/${safeDocId(fresh.jobId)}`, fields: encodeFields(claimed) } }],
          tx,
        );
        return claimed;
      } catch {
        await this.rollbackTx(tx);
      }
    }
    return null;
  }

  async renewSyncJobLease(jobId: string, workerId: string, leaseDurationMs = 60_000, nowMs = Date.now()): Promise<boolean> {
    const tx = await this.beginTx();
    try {
      const cur = await this.getDoc<DurableSyncJob>(MAIL_COLLECTIONS.syncJobs, jobId, tx);
      if (!cur || cur.status !== 'RUNNING' || cur.leaseOwner !== workerId) {
        await this.rollbackTx(tx);
        return false;
      }
      await this.commitTx(
        [{ update: { name: `${this.docBasePath}/${MAIL_COLLECTIONS.syncJobs}/${safeDocId(jobId)}`, fields: encodeFields({ ...cur, leaseExpiresAtMs: nowMs + leaseDurationMs, updatedAtMs: nowMs }) } }],
        tx,
      );
      return true;
    } catch {
      await this.rollbackTx(tx);
      return false;
    }
  }

  async updateSyncJob(job: DurableSyncJob): Promise<void> {
    await this.putDoc(MAIL_COLLECTIONS.syncJobs, job.jobId, job);
  }

  async getSyncJob(jobId: string): Promise<DurableSyncJob | null> {
    return this.getDoc<DurableSyncJob>(MAIL_COLLECTIONS.syncJobs, jobId);
  }

  async listSyncJobsForAccount(accountId: string, limit = 30): Promise<DurableSyncJob[]> {
    const rows = await this.queryEq<DurableSyncJob>(MAIL_COLLECTIONS.syncJobs, 'accountId', accountId, limit);
    return rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  async enqueueSendJobIdempotent(job: DurableSendJob): Promise<{ job: DurableSendJob; reused: boolean }> {
    const docId = safeDocId(`send_${hashOAuthState(job.idempotencyKey).slice(0, 32)}`);
    const tx = await this.beginTx();
    try {
      const existing = await this.getDoc<DurableSendJob>(MAIL_COLLECTIONS.sendJobs, docId, tx);
      if (existing) {
        await this.rollbackTx(tx);
        return { job: existing, reused: true };
      }
      const saved: DurableSendJob = { ...job, jobId: docId };
      await this.commitTx(
        [{ update: { name: `${this.docBasePath}/${MAIL_COLLECTIONS.sendJobs}/${docId}`, fields: encodeFields(saved) }, currentDocument: { exists: false } }],
        tx,
      );
      return { job: saved, reused: false };
    } catch {
      await this.rollbackTx(tx);
      const fallback = await this.getDoc<DurableSendJob>(MAIL_COLLECTIONS.sendJobs, docId);
      if (fallback) return { job: fallback, reused: true };
      throw new Error('MAIL_FS_ENQUEUE_SEND_FAILED');
    }
  }

  async getSendJob(jobId: string): Promise<DurableSendJob | null> {
    return this.getDoc<DurableSendJob>(MAIL_COLLECTIONS.sendJobs, jobId);
  }

  async updateSendJob(job: DurableSendJob): Promise<void> {
    await this.putDoc(MAIL_COLLECTIONS.sendJobs, job.jobId, job);
  }

  async listDueSendJobs(nowMs = Date.now(), limit = 20): Promise<DurableSendJob[]> {
    const rows = await this.queryEq<DurableSendJob>(MAIL_COLLECTIONS.sendJobs, 'status', 'QUEUED', 50);
    return rows.filter((j) => j.sendAtMs <= nowMs).sort((a, b) => a.sendAtMs - b.sendAtMs).slice(0, limit);
  }

  async listSendJobsForUser(ownerUid: string, limit = 50): Promise<DurableSendJob[]> {
    const rows = await this.queryEq<DurableSendJob>(MAIL_COLLECTIONS.sendJobs, 'ownerUid', ownerUid, limit);
    return rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  async appendAudit(entry: DurableMailAuditLog): Promise<void> {
    await this.putDoc(MAIL_COLLECTIONS.auditLogs, entry.logId, entry);
  }

  async listAudits(ownerUid?: string, limit = 50): Promise<DurableMailAuditLog[]> {
    if (ownerUid) {
      const rows = await this.queryEq<DurableMailAuditLog>(MAIL_COLLECTIONS.auditLogs, 'ownerUid', ownerUid, limit);
      return rows.sort((a, b) => b.atMs - a.atMs);
    }
    return [];
  }

  async ping() {
    const started = Date.now();
    try {
      await this.getDoc(MAIL_COLLECTIONS.auditLogs, '__health_probe_nonexistent__');
      return { ok: true, kind: this.kind, latencyMs: Date.now() - started };
    } catch (err) {
      return { ok: false, kind: this.kind, latencyMs: Date.now() - started, error: err instanceof Error ? err.message : 'PING_FAILED' };
    }
  }
}

let cachedTestRepo: MemoryMailRepository | null = null;
let cachedProdRepo: FirestoreMailRepository | null = null;

export function resetMailRepoForTesting(): void {
  cachedTestRepo = null;
  cachedProdRepo = null;
}

/**
 * Runtime repository factory:
 * - Production NEVER silently falls back to in-memory storage!
 * - Demo/test explicitly receives isolated MemoryMailRepository.
 */
export function resolveMailRepository(
  env: NodeJS.ProcessEnv = process.env,
  opts: { allowMemoryInTest?: boolean } = {},
): { ok: true; repo: MailRepository } | { ok: false; error: string } {
  const isDemo = env.DEMO_MODE === 'true' || env.MAIL_DEMO_ENABLED === 'true';
  if (isDemo || opts.allowMemoryInTest) {
    if (!cachedTestRepo) cachedTestRepo = new MemoryMailRepository();
    return { ok: true, repo: cachedTestRepo };
  }
  if (!hasFirestoreServerCredentials(env)) {
    return { ok: false, error: 'MAIL_DURABLE_DB_NOT_CONFIGURED' };
  }
  if (!cachedProdRepo) {
    cachedProdRepo = new FirestoreMailRepository({
      projectId: String(env.FIREBASE_PROJECT_ID || resolveFirebaseProjectId(env)).trim(),
      databaseId: resolveFirestoreDatabaseId(env),
    });
  }
  return { ok: true, repo: cachedProdRepo };
}
