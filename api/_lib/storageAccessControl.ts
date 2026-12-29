import crypto from 'node:crypto';
import { resolveFirestoreDatabaseId } from './auth.ts';
import { getFirestoreAccessToken, parseServiceAccountFromEnv } from './firestoreAuthToken.ts';
import { SAFE_STORAGE_MIME_TO_EXT } from './supabaseStorageProvider.ts';

/**
 * VinaOffice AI V4.8.2 — Server-Authoritative Storage ACL, Durable Upload Intents & Anti-Replay
 *
 * Security invariants:
 * - Workspace membership NEVER grants blanket read, overwrite, delete, or upload-complete
 *   access to every file in a workspace.
 * - Authorization checks the live Firestore file record (`storageObjects`), ownerUid,
 *   per-file ACL grants (with immediate revocation), explicit visibility policy, and live
 *   Firestore workspace membership (`/workspaces/{wsId}/members/{uid}`).
 * - Production NEVER falls back to in-memory storage metadata or demo directories.
 * - Upload completion requires a valid, unexpired, single-use `storageUploadIntents` record
 *   bound to the uploader (`actorUid`), objectKey, declared MIME, and max byte cap.
 * - Zero extra npm dependencies; native Node 22/24 ESM strip-only compatible.
 */

export const STORAGE_ACL_COLLECTIONS = {
  uploadIntents: 'storageUploadIntents',
  objects: 'storageObjects',
  audits: 'storageAclAudits',
  workspaces: 'workspaces',
} as const;

export const UPLOAD_INTENT_TTL_MS = 15 * 60_000; // 15 minutes
export const MAX_ACL_GRANTS_PER_FILE = 50;

export type FileVisibility = 'private' | 'workspace_role' | 'shared_acl';
export type FileAclRole = 'viewer' | 'editor' | 'manager';
export type WorkspaceMemberRole =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'editor'
  | 'commenter'
  | 'viewer'
  | 'member';

export type StorageFileAction =
  | 'read'
  | 'download'
  | 'overwrite'
  | 'delete'
  | 'manage_acl'
  | 'complete_upload';

export interface StorageAclGrant {
  uid: string;
  role: FileAclRole;
  grantedBy: string;
  grantedAtMs: number;
  revokedAtMs?: number | null;
}

export type UploadIntentStatus =
  | 'pending'
  | 'completed'
  | 'rejected'
  | 'expired'
  | 'orphaned_cleaned';

export interface StorageUploadIntent {
  intentId: string;
  objectKey: string;
  bucket: string;
  actorUid: string;
  workspaceId?: string;
  orgId?: string;
  module: string;
  safeFileName: string;
  declaredContentType: string;
  declaredSizeBytes: number;
  maxAllowedBytes: number;
  visibility: FileVisibility;
  minWorkspaceRole?: WorkspaceMemberRole;
  status: UploadIntentStatus;
  createdAtMs: number;
  expiresAtMs: number;
  completedAtMs?: number;
  actualSizeBytes?: number;
  actualContentType?: string;
  etag?: string;
  sha256?: string;
  fileId?: string;
  rejectReason?: string;
  _updateTime?: string;
}

export interface StorageObjectAclRecord {
  fileId: string;
  objectKey: string;
  bucket: string;
  provider: 'supabase' | 'r2_s3' | 'firebase_storage';
  ownerUid: string;
  workspaceId?: string;
  orgId?: string;
  module: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  etag?: string;
  sha256?: string;
  visibility: FileVisibility;
  minWorkspaceRole?: WorkspaceMemberRole;
  acl: StorageAclGrant[];
  status: 'active' | 'trashed' | 'deleted';
  version: number;
  createdAtMs: number;
  updatedAtMs: number;
  deletedAtMs?: number;
}

export interface WorkspaceMemberSnapshot {
  workspaceId: string;
  uid: string;
  orgId?: string;
  role: WorkspaceMemberRole;
  status: 'active' | 'invited' | 'suspended';
  isWorkspaceOwner: boolean;
}

export interface StorageAclAuditRecord {
  auditId: string;
  action:
    | 'upload_intent_created'
    | 'upload_completed'
    | 'upload_rejected'
    | 'upload_replay_blocked'
    | 'orphan_cleaned'
    | 'download_allowed'
    | 'download_denied'
    | 'delete_allowed'
    | 'delete_denied'
    | 'acl_updated'
    | 'acl_denied';
  actorUid: string;
  objectKey?: string;
  fileId?: string;
  intentId?: string;
  workspaceId?: string;
  outcome: 'allow' | 'deny' | 'error';
  reason: string;
  createdAtMs: number;
}

export function storageObjectDocId(objectKey: string): string {
  const hash = crypto.createHash('sha256').update(String(objectKey || ''), 'utf8').digest('hex').slice(0, 32);
  return `so_${hash}`;
}

export function generateUploadIntentId(): string {
  return `ui_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
}

const WORKSPACE_ROLE_RANK: Record<WorkspaceMemberRole, number> = {
  viewer: 1,
  member: 1,
  commenter: 2,
  editor: 3,
  manager: 4,
  admin: 5,
  owner: 6,
};

const FILE_ACL_ALLOWS: Record<FileAclRole, Set<StorageFileAction>> = {
  viewer: new Set<StorageFileAction>(['read', 'download']),
  editor: new Set<StorageFileAction>(['read', 'download', 'overwrite']),
  manager: new Set<StorageFileAction>(['read', 'download', 'overwrite', 'delete', 'manage_acl']),
};

export function normalizeVisibility(raw: unknown): FileVisibility {
  if (raw === 'workspace_role' || raw === 'shared_acl') return raw;
  return 'private';
}

export function normalizeMinWorkspaceRole(raw: unknown): WorkspaceMemberRole {
  const s = String(raw || '').toLowerCase();
  if (s === 'owner' || s === 'admin' || s === 'manager' || s === 'editor' || s === 'commenter' || s === 'viewer' || s === 'member') {
    return s;
  }
  return 'viewer';
}

export interface FileAccessDecision {
  allowed: boolean;
  reason:
    | 'OWNER'
    | 'ACL_GRANT'
    | 'WORKSPACE_ROLE_POLICY'
    | 'FILE_DELETED'
    | 'FILE_RECORD_REQUIRED'
    | 'WORKSPACE_MEMBERSHIP_REQUIRED'
    | 'WORKSPACE_MEMBERSHIP_INACTIVE'
    | 'CROSS_TENANT_DENIED'
    | 'PRIVATE_WORKSPACE_FILE'
    | 'INSUFFICIENT_ACL_ROLE'
    | 'INSUFFICIENT_WORKSPACE_ROLE'
    | 'ACL_REVOKED'
    | 'UPLOAD_ACTOR_MISMATCH'
    | 'DENIED';
  effectiveRole?: 'owner' | FileAclRole | WorkspaceMemberRole;
}

/**
 * Pure, fail-closed per-file authorization evaluator.
 *
 * Rules:
 * - Workspace membership NEVER grants blanket read/overwrite/delete/complete access.
 * - Private files inside a workspace are hidden from other workspace members unless
 *   explicitly granted in per-file `acl`.
 * - Revoked ACL grants (`revokedAtMs`) or inactive/missing workspace memberships deny immediately.
 * - Org/tenant mismatch denies immediately.
 */
export function evaluateStorageFileAccess(params: {
  actorUid: string;
  action: StorageFileAction;
  record: StorageObjectAclRecord | null;
  membership?: WorkspaceMemberSnapshot | null;
  objectKey?: string;
}): FileAccessDecision {
  const actorUid = String(params.actorUid || '').trim();
  if (!actorUid || actorUid.includes('/') || actorUid.includes('..')) {
    return { allowed: false, reason: 'DENIED' };
  }

  const { record, action, membership } = params;
  if (!record) {
    return { allowed: false, reason: 'FILE_RECORD_REQUIRED' };
  }

  if (record.status === 'deleted') {
    return { allowed: false, reason: 'FILE_DELETED' };
  }

  // `complete_upload` is strictly bound to the original uploader (intent verification happens first)
  if (action === 'complete_upload') {
    return record.ownerUid === actorUid
      ? { allowed: true, reason: 'OWNER', effectiveRole: 'owner' }
      : { allowed: false, reason: 'UPLOAD_ACTOR_MISMATCH' };
  }

  // Personal file owner always controls their own non-deleted file
  if (record.ownerUid === actorUid) {
    return { allowed: true, reason: 'OWNER', effectiveRole: 'owner' };
  }

  // Cross-tenant check for workspace-scoped files
  if (record.workspaceId) {
    if (!membership || membership.workspaceId !== record.workspaceId || membership.uid !== actorUid) {
      return { allowed: false, reason: 'WORKSPACE_MEMBERSHIP_REQUIRED' };
    }
    if (membership.status !== 'active') {
      return { allowed: false, reason: 'WORKSPACE_MEMBERSHIP_INACTIVE' };
    }
    if (record.orgId && membership.orgId && record.orgId !== membership.orgId) {
      return { allowed: false, reason: 'CROSS_TENANT_DENIED' };
    }
  }

  // Trashed files are only accessible to their owner (checked above)
  if (record.status === 'trashed') {
    return { allowed: false, reason: 'DENIED' };
  }

  // Check explicit per-file ACL grant first
  const matchingGrant = (record.acl || []).find((g) => g.uid === actorUid);
  if (matchingGrant) {
    if (matchingGrant.revokedAtMs) {
      return { allowed: false, reason: 'ACL_REVOKED' };
    }
    if (FILE_ACL_ALLOWS[matchingGrant.role]?.has(action)) {
      return { allowed: true, reason: 'ACL_GRANT', effectiveRole: matchingGrant.role };
    }
    return { allowed: false, reason: 'INSUFFICIENT_ACL_ROLE', effectiveRole: matchingGrant.role };
  }

  // No explicit ACL grant: enforce visibility policy strictly
  if (!record.workspaceId || record.visibility === 'private') {
    return {
      allowed: false,
      reason: record.workspaceId ? 'PRIVATE_WORKSPACE_FILE' : 'DENIED',
    };
  }

  if (record.visibility === 'shared_acl') {
    return { allowed: false, reason: 'INSUFFICIENT_ACL_ROLE' };
  }

  // visibility === 'workspace_role': requires active membership meeting role requirement for THIS action
  if (!membership || membership.status !== 'active') {
    return { allowed: false, reason: 'WORKSPACE_MEMBERSHIP_REQUIRED' };
  }

  const memberRank = membership.isWorkspaceOwner
    ? WORKSPACE_ROLE_RANK.owner
    : WORKSPACE_ROLE_RANK[membership.role] ?? 0;
  const minReadRank = WORKSPACE_ROLE_RANK[record.minWorkspaceRole || 'viewer'] ?? 1;

  if (action === 'read' || action === 'download') {
    if (memberRank >= minReadRank) {
      return { allowed: true, reason: 'WORKSPACE_ROLE_POLICY', effectiveRole: membership.role };
    }
    return { allowed: false, reason: 'INSUFFICIENT_WORKSPACE_ROLE', effectiveRole: membership.role };
  }

  if (action === 'overwrite') {
    const minEditRank = Math.max(minReadRank, WORKSPACE_ROLE_RANK.editor);
    if (memberRank >= minEditRank) {
      return { allowed: true, reason: 'WORKSPACE_ROLE_POLICY', effectiveRole: membership.role };
    }
    return { allowed: false, reason: 'INSUFFICIENT_WORKSPACE_ROLE', effectiveRole: membership.role };
  }

  // delete & manage_acl on workspace_role files require explicit workspace owner/admin role
  if (action === 'delete' || action === 'manage_acl') {
    if (memberRank >= WORKSPACE_ROLE_RANK.admin) {
      return { allowed: true, reason: 'WORKSPACE_ROLE_POLICY', effectiveRole: membership.role };
    }
    return { allowed: false, reason: 'INSUFFICIENT_WORKSPACE_ROLE', effectiveRole: membership.role };
  }

  return { allowed: false, reason: 'DENIED' };
}

/**
 * Verifies uploaded object MIME compatibility with declared intent MIME and rejects blocked types.
 */
export function verifyUploadedMimeCompatibility(params: {
  declaredContentType: string;
  actualContentType: string;
  safeFileName: string;
}): { ok: true; resolvedContentType: string } | { ok: false; reason: string } {
  const declared = String(params.declaredContentType || '').split(';')[0].trim().toLowerCase();
  const actual = String(params.actualContentType || '').split(';')[0].trim().toLowerCase();

  if (!declared || !SAFE_STORAGE_MIME_TO_EXT[declared]) {
    return { ok: false, reason: 'DECLARED_MIME_NOT_ALLOWED' };
  }

  // Always block active web/executable MIME types regardless of what was declared
  const dangerousActual = new Set([
    'text/html',
    'application/xhtml+xml',
    'image/svg+xml',
    'application/javascript',
    'text/javascript',
    'application/x-msdownload',
    'application/x-sh',
    'application/x-executable',
  ]);
  if (actual && dangerousActual.has(actual)) {
    return { ok: false, reason: 'ACTUAL_MIME_BLOCKED' };
  }

  if (!actual || actual === 'application/octet-stream') {
    // Some object stores return application/octet-stream when browser omits PUT Content-Type header;
    // accept only when the declared MIME itself is on the strict safe allowlist.
    return { ok: true, resolvedContentType: declared };
  }

  if (actual === declared) {
    return { ok: true, resolvedContentType: actual };
  }

  // Tolerate well-known CSV/plain-text alias pairs
  const compatiblePairs = new Set([
    'text/csv|text/plain',
    'text/plain|text/csv',
    'text/csv|application/vnd.ms-excel',
    'application/vnd.ms-excel|text/csv',
    'audio/webm|video/webm',
    'video/webm|audio/webm',
    'audio/mp4|video/mp4',
  ]);
  if (compatiblePairs.has(`${declared}|${actual}`)) {
    return { ok: true, resolvedContentType: declared };
  }

  return { ok: false, reason: `MIME_MISMATCH:${declared}!=${actual}` };
}

/**
 * Basic magic-byte sniff guard for optional first-chunk validation.
 */
export function detectDangerousMagicBytes(head: Uint8Array): boolean {
  if (!head || head.length < 2) return false;
  // Windows PE executable ("MZ")
  if (head[0] === 0x4d && head[1] === 0x5a) return true;
  // ELF binary (\x7fELF)
  if (head.length >= 4 && head[0] === 0x7f && head[1] === 0x45 && head[2] === 0x4c && head[3] === 0x46) return true;
  // Shebang script (#!)
  if (head[0] === 0x23 && head[1] === 0x21) return true;
  const ascii = Buffer.from(head.subarray(0, Math.min(128, head.length))).toString('utf8').trimStart().toLowerCase();
  if (ascii.startsWith('<script') || ascii.startsWith('<!doctype html') || ascii.startsWith('<html') || ascii.startsWith('<svg')) {
    return true;
  }
  return false;
}

export interface StorageMetadataRepository {
  readonly kind: 'firestore_rest' | 'memory_isolated';
  createUploadIntent(intent: StorageUploadIntent): Promise<void>;
  getUploadIntent(intentId: string): Promise<StorageUploadIntent | null>;
  consumeUploadIntentAndCreateObject(params: {
    intent: StorageUploadIntent;
    objectRecord: StorageObjectAclRecord;
  }): Promise<{ ok: true } | { ok: false; code: 'INTENT_ALREADY_CONSUMED' | 'INTENT_NOT_FOUND' | 'CONFLICT' }>;
  updateUploadIntentStatus(
    intentId: string,
    status: UploadIntentStatus,
    extra?: { rejectReason?: string; completedAtMs?: number }
  ): Promise<void>;
  listExpiredPendingIntents(nowMs: number, limit?: number): Promise<StorageUploadIntent[]>;
  getObjectByKey(objectKey: string): Promise<StorageObjectAclRecord | null>;
  getObjectById(fileId: string): Promise<StorageObjectAclRecord | null>;
  upsertObject(record: StorageObjectAclRecord): Promise<void>;
  listObjectsForOwner(ownerUid: string, limit?: number): Promise<StorageObjectAclRecord[]>;
  listObjectsForWorkspace(workspaceId: string, limit?: number): Promise<StorageObjectAclRecord[]>;
  getWorkspaceMembership(workspaceId: string, uid: string): Promise<WorkspaceMemberSnapshot | null>;
  appendAclAudit(audit: StorageAclAuditRecord): Promise<void>;
}

/**
 * Isolated in-memory repository strictly for unit tests & DEMO_MODE=true.
 */
export class InMemoryStorageMetadataRepository implements StorageMetadataRepository {
  readonly kind = 'memory_isolated' as const;
  private intents = new Map<string, StorageUploadIntent>();
  private objectsById = new Map<string, StorageObjectAclRecord>();
  private objectIdByKey = new Map<string, string>();
  private memberships = new Map<string, WorkspaceMemberSnapshot>();
  private audits: StorageAclAuditRecord[] = [];

  seedWorkspaceMembership(member: WorkspaceMemberSnapshot): void {
    this.memberships.set(`${member.workspaceId}:${member.uid}`, { ...member });
  }

  revokeWorkspaceMembership(workspaceId: string, uid: string): void {
    const key = `${workspaceId}:${uid}`;
    const existing = this.memberships.get(key);
    if (existing) {
      this.memberships.set(key, { ...existing, status: 'suspended' });
    }
  }

  removeWorkspaceMembership(workspaceId: string, uid: string): void {
    this.memberships.delete(`${workspaceId}:${uid}`);
  }

  getAudits(): StorageAclAuditRecord[] {
    return [...this.audits];
  }

  async createUploadIntent(intent: StorageUploadIntent): Promise<void> {
    this.intents.set(intent.intentId, { ...intent });
  }

  async getUploadIntent(intentId: string): Promise<StorageUploadIntent | null> {
    const found = this.intents.get(intentId);
    return found ? { ...found } : null;
  }

  async consumeUploadIntentAndCreateObject(params: {
    intent: StorageUploadIntent;
    objectRecord: StorageObjectAclRecord;
  }): Promise<{ ok: true } | { ok: false; code: 'INTENT_ALREADY_CONSUMED' | 'INTENT_NOT_FOUND' | 'CONFLICT' }> {
    const current = this.intents.get(params.intent.intentId);
    if (!current) return { ok: false, code: 'INTENT_NOT_FOUND' };
    if (current.status !== 'pending') return { ok: false, code: 'INTENT_ALREADY_CONSUMED' };
    this.intents.set(params.intent.intentId, {
      ...params.intent,
      status: 'completed',
      completedAtMs: params.intent.completedAtMs || Date.now(),
      fileId: params.objectRecord.fileId,
    });
    this.objectsById.set(params.objectRecord.fileId, {
      ...params.objectRecord,
      acl: (params.objectRecord.acl || []).map((g) => ({ ...g })),
    });
    this.objectIdByKey.set(params.objectRecord.objectKey, params.objectRecord.fileId);
    return { ok: true };
  }

  async updateUploadIntentStatus(
    intentId: string,
    status: UploadIntentStatus,
    extra?: { rejectReason?: string; completedAtMs?: number }
  ): Promise<void> {
    const current = this.intents.get(intentId);
    if (!current) return;
    this.intents.set(intentId, {
      ...current,
      status,
      ...(extra?.rejectReason ? { rejectReason: extra.rejectReason } : {}),
      ...(extra?.completedAtMs ? { completedAtMs: extra.completedAtMs } : {}),
    });
  }

  async listExpiredPendingIntents(nowMs: number, limit = 50): Promise<StorageUploadIntent[]> {
    return Array.from(this.intents.values())
      .filter((i) => i.status === 'pending' && i.expiresAtMs <= nowMs)
      .slice(0, limit)
      .map((i) => ({ ...i }));
  }

  async getObjectByKey(objectKey: string): Promise<StorageObjectAclRecord | null> {
    const directId = this.objectIdByKey.get(objectKey) || storageObjectDocId(objectKey);
    const found = this.objectsById.get(directId);
    return found ? { ...found, acl: (found.acl || []).map((g) => ({ ...g })) } : null;
  }

  async getObjectById(fileId: string): Promise<StorageObjectAclRecord | null> {
    const found = this.objectsById.get(fileId);
    return found ? { ...found, acl: (found.acl || []).map((g) => ({ ...g })) } : null;
  }

  async upsertObject(record: StorageObjectAclRecord): Promise<void> {
    this.objectsById.set(record.fileId, {
      ...record,
      acl: (record.acl || []).map((g) => ({ ...g })),
    });
    this.objectIdByKey.set(record.objectKey, record.fileId);
  }

  async listObjectsForOwner(ownerUid: string, limit = 100): Promise<StorageObjectAclRecord[]> {
    return Array.from(this.objectsById.values())
      .filter((o) => o.ownerUid === ownerUid && o.status === 'active')
      .slice(0, limit)
      .map((o) => ({ ...o, acl: (o.acl || []).map((g) => ({ ...g })) }));
  }

  async listObjectsForWorkspace(workspaceId: string, limit = 100): Promise<StorageObjectAclRecord[]> {
    return Array.from(this.objectsById.values())
      .filter((o) => o.workspaceId === workspaceId && o.status === 'active')
      .slice(0, limit)
      .map((o) => ({ ...o, acl: (o.acl || []).map((g) => ({ ...g })) }));
  }

  async getWorkspaceMembership(workspaceId: string, uid: string): Promise<WorkspaceMemberSnapshot | null> {
    const found = this.memberships.get(`${workspaceId}:${uid}`);
    return found ? { ...found } : null;
  }

  async appendAclAudit(audit: StorageAclAuditRecord): Promise<void> {
    this.audits.push({ ...audit });
    if (this.audits.length > 500) this.audits.shift();
  }
}

// ---- Firestore REST v1 Encoding Helpers ----
type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { mapValue: { fields: Record<string, FirestoreValue> } }
  | { arrayValue: { values: FirestoreValue[] } };

function encodeFsValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) return { arrayValue: { values: val.map(encodeFsValue) } };
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = encodeFsValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function decodeFsValue(fv: FirestoreValue): unknown {
  if ('nullValue' in fv) return null;
  if ('booleanValue' in fv) return fv.booleanValue;
  if ('integerValue' in fv) return Number(fv.integerValue);
  if ('doubleValue' in fv) return fv.doubleValue;
  if ('stringValue' in fv) return fv.stringValue;
  if ('arrayValue' in fv) return (fv.arrayValue.values || []).map(decodeFsValue);
  if ('mapValue' in fv) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fv.mapValue.fields || {})) {
      out[k] = decodeFsValue(v);
    }
    return out;
  }
  return null;
}

function encodeFsFields(obj: Record<string, unknown>): Record<string, FirestoreValue> {
  const out: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && k !== '_updateTime') out[k] = encodeFsValue(v);
  }
  return out;
}

function decodeFsDoc<T>(doc: { fields?: Record<string, FirestoreValue>; updateTime?: string }): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    out[k] = decodeFsValue(v);
  }
  if (doc.updateTime) {
    out._updateTime = doc.updateTime;
  }
  return out as T;
}

/**
 * Durable production Storage ACL & Upload Intent repository backed by Firestore REST v1.
 * Respects Named Database ID (`ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5`).
 */
export class FirestoreStorageMetadataRepository implements StorageMetadataRepository {
  readonly kind = 'firestore_rest' as const;
  private readonly projectId: string;
  private readonly databaseId: string;
  private readonly getAccessToken: () => Promise<string>;
  private readonly fetchImpl: typeof fetch;

  constructor(options: {
    projectId: string;
    databaseId: string;
    getAccessToken: () => Promise<string>;
    fetchImpl?: typeof fetch;
  }) {
    this.projectId = options.projectId;
    this.databaseId = options.databaseId || '(default)';
    this.getAccessToken = options.getAccessToken;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
  }

  private get docRootPath(): string {
    return `projects/${this.projectId}/databases/${this.databaseId}/documents`;
  }

  private get restBase(): string {
    return `https://firestore.googleapis.com/v1/${this.docRootPath}`;
  }

  private async authHeaders(): Promise<Record<string, string>> {
    const token = await this.getAccessToken();
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  private async getDoc<T>(docPath: string): Promise<T | null> {
    const res = await this.fetchImpl(`${this.restBase}/${docPath}`, {
      method: 'GET',
      headers: await this.authHeaders(),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`FIRESTORE_READ_HTTP_${res.status}`);
    const json = (await res.json()) as { fields?: Record<string, FirestoreValue>; updateTime?: string };
    return decodeFsDoc<T>(json);
  }

  private async putDoc(docPath: string, data: Record<string, unknown>, existsPrecondition?: boolean): Promise<void> {
    const qs = existsPrecondition !== undefined ? `?currentDocument.exists=${existsPrecondition}` : '';
    const res = await this.fetchImpl(`${this.restBase}/${docPath}${qs}`, {
      method: 'PATCH',
      headers: await this.authHeaders(),
      body: JSON.stringify({ fields: encodeFsFields(data) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`FIRESTORE_WRITE_HTTP_${res.status}`);
  }

  private async runStructuredQuery<T>(structuredQuery: Record<string, unknown>): Promise<T[]> {
    const res = await this.fetchImpl(`${this.restBase}:runQuery`, {
      method: 'POST',
      headers: await this.authHeaders(),
      body: JSON.stringify({ structuredQuery }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`FIRESTORE_QUERY_HTTP_${res.status}`);
    const rows = (await res.json()) as Array<{ document?: { fields?: Record<string, FirestoreValue>; updateTime?: string } }>;
    return rows.filter((r) => Boolean(r.document)).map((r) => decodeFsDoc<T>(r.document!));
  }

  async createUploadIntent(intent: StorageUploadIntent): Promise<void> {
    await this.putDoc(
      `${STORAGE_ACL_COLLECTIONS.uploadIntents}/${encodeURIComponent(intent.intentId)}`,
      intent as unknown as Record<string, unknown>,
      false
    );
  }

  async getUploadIntent(intentId: string): Promise<StorageUploadIntent | null> {
    if (!/^[a-zA-Z0-9_-]{4,128}$/.test(intentId)) return null;
    return this.getDoc<StorageUploadIntent>(`${STORAGE_ACL_COLLECTIONS.uploadIntents}/${encodeURIComponent(intentId)}`);
  }

  async consumeUploadIntentAndCreateObject(params: {
    intent: StorageUploadIntent;
    objectRecord: StorageObjectAclRecord;
  }): Promise<{ ok: true } | { ok: false; code: 'INTENT_ALREADY_CONSUMED' | 'INTENT_NOT_FOUND' | 'CONFLICT' }> {
    const current = await this.getUploadIntent(params.intent.intentId);
    if (!current) return { ok: false, code: 'INTENT_NOT_FOUND' };
    if (current.status !== 'pending') return { ok: false, code: 'INTENT_ALREADY_CONSUMED' };

    const completedIntent: Record<string, unknown> = {
      ...params.intent,
      status: 'completed',
      completedAtMs: params.intent.completedAtMs || Date.now(),
      fileId: params.objectRecord.fileId,
    };
    delete completedIntent._updateTime;

    const intentDocName = `${this.docRootPath}/${STORAGE_ACL_COLLECTIONS.uploadIntents}/${params.intent.intentId}`;
    const objectDocName = `${this.docRootPath}/${STORAGE_ACL_COLLECTIONS.objects}/${params.objectRecord.fileId}`;

    const commitRes = await this.fetchImpl(`${this.restBase}:commit`, {
      method: 'POST',
      headers: await this.authHeaders(),
      body: JSON.stringify({
        writes: [
          {
            update: { name: intentDocName, fields: encodeFsFields(completedIntent) },
            ...(current._updateTime ? { currentDocument: { updateTime: current._updateTime } } : { currentDocument: { exists: true } }),
          },
          {
            update: {
              name: objectDocName,
              fields: encodeFsFields(params.objectRecord as unknown as Record<string, unknown>),
            },
            currentDocument: { exists: false },
          },
        ],
      }),
      signal: AbortSignal.timeout(12_000),
    });

    if (commitRes.status === 409 || commitRes.status === 412) {
      return { ok: false, code: 'CONFLICT' };
    }
    if (!commitRes.ok) {
      // Failed precondition inside Firestore commit often returns 400 with FAILED_PRECONDITION
      const errText = await commitRes.text().catch(() => '');
      if (errText.includes('FAILED_PRECONDITION') || errText.includes('ALREADY_EXISTS')) {
        return { ok: false, code: 'INTENT_ALREADY_CONSUMED' };
      }
      throw new Error(`FIRESTORE_COMMIT_HTTP_${commitRes.status}`);
    }
    return { ok: true };
  }

  async updateUploadIntentStatus(
    intentId: string,
    status: UploadIntentStatus,
    extra?: { rejectReason?: string; completedAtMs?: number }
  ): Promise<void> {
    const current = await this.getUploadIntent(intentId);
    if (!current) return;
    const next: Record<string, unknown> = {
      ...current,
      status,
      ...(extra?.rejectReason ? { rejectReason: extra.rejectReason } : {}),
      ...(extra?.completedAtMs ? { completedAtMs: extra.completedAtMs } : {}),
    };
    delete next._updateTime;
    await this.putDoc(`${STORAGE_ACL_COLLECTIONS.uploadIntents}/${encodeURIComponent(intentId)}`, next);
  }

  async listExpiredPendingIntents(nowMs: number, limit = 50): Promise<StorageUploadIntent[]> {
    return this.runStructuredQuery<StorageUploadIntent>({
      from: [{ collectionId: STORAGE_ACL_COLLECTIONS.uploadIntents }],
      where: {
        compositeFilter: {
          op: 'AND',
          filters: [
            { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'pending' } } },
            { fieldFilter: { field: { fieldPath: 'expiresAtMs' }, op: 'LESS_THAN_OR_EQUAL', value: { integerValue: String(Math.floor(nowMs)) } } },
          ],
        },
      },
      limit: Math.max(1, Math.min(100, limit)),
    });
  }

  async getObjectByKey(objectKey: string): Promise<StorageObjectAclRecord | null> {
    const docId = storageObjectDocId(objectKey);
    return this.getDoc<StorageObjectAclRecord>(`${STORAGE_ACL_COLLECTIONS.objects}/${docId}`);
  }

  async getObjectById(fileId: string): Promise<StorageObjectAclRecord | null> {
    if (!/^[a-zA-Z0-9_-]{4,128}$/.test(fileId)) return null;
    return this.getDoc<StorageObjectAclRecord>(`${STORAGE_ACL_COLLECTIONS.objects}/${encodeURIComponent(fileId)}`);
  }

  async upsertObject(record: StorageObjectAclRecord): Promise<void> {
    await this.putDoc(
      `${STORAGE_ACL_COLLECTIONS.objects}/${encodeURIComponent(record.fileId)}`,
      record as unknown as Record<string, unknown>
    );
  }

  async listObjectsForOwner(ownerUid: string, limit = 100): Promise<StorageObjectAclRecord[]> {
    return this.runStructuredQuery<StorageObjectAclRecord>({
      from: [{ collectionId: STORAGE_ACL_COLLECTIONS.objects }],
      where: {
        compositeFilter: {
          op: 'AND',
          filters: [
            { fieldFilter: { field: { fieldPath: 'ownerUid' }, op: 'EQUAL', value: { stringValue: ownerUid } } },
            { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'active' } } },
          ],
        },
      },
      limit: Math.max(1, Math.min(200, limit)),
    });
  }

  async listObjectsForWorkspace(workspaceId: string, limit = 100): Promise<StorageObjectAclRecord[]> {
    return this.runStructuredQuery<StorageObjectAclRecord>({
      from: [{ collectionId: STORAGE_ACL_COLLECTIONS.objects }],
      where: {
        compositeFilter: {
          op: 'AND',
          filters: [
            { fieldFilter: { field: { fieldPath: 'workspaceId' }, op: 'EQUAL', value: { stringValue: workspaceId } } },
            { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'active' } } },
          ],
        },
      },
      limit: Math.max(1, Math.min(200, limit)),
    });
  }

  async getWorkspaceMembership(workspaceId: string, uid: string): Promise<WorkspaceMemberSnapshot | null> {
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(workspaceId) || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
      return null;
    }
    const ws = await this.getDoc<{ ownerUid?: string; orgId?: string }>(
      `${STORAGE_ACL_COLLECTIONS.workspaces}/${encodeURIComponent(workspaceId)}`
    );
    if (!ws) return null;

    if (ws.ownerUid === uid) {
      return {
        workspaceId,
        uid,
        orgId: ws.orgId,
        role: 'owner',
        status: 'active',
        isWorkspaceOwner: true,
      };
    }

    const member = await this.getDoc<{ role?: string; status?: string; uid?: string }>(
      `${STORAGE_ACL_COLLECTIONS.workspaces}/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(uid)}`
    );
    if (!member) return null;

    const rawStatus = String(member.status || 'active').toLowerCase();
    const status: WorkspaceMemberSnapshot['status'] =
      rawStatus === 'suspended' ? 'suspended' : rawStatus === 'invited' ? 'invited' : 'active';
    const rawRole = String(member.role || 'viewer').toLowerCase();
    const role: WorkspaceMemberRole = normalizeMinWorkspaceRole(rawRole);

    return {
      workspaceId,
      uid,
      orgId: ws.orgId,
      role,
      status,
      isWorkspaceOwner: false,
    };
  }

  async appendAclAudit(audit: StorageAclAuditRecord): Promise<void> {
    await this.putDoc(
      `${STORAGE_ACL_COLLECTIONS.audits}/${encodeURIComponent(audit.auditId)}`,
      audit as unknown as Record<string, unknown>,
      false
    ).catch(() => {
      // Audit sink write errors should not break denied responses
    });
  }
}

export interface StorageMetadataRepoResolution {
  ok: boolean;
  repo: StorageMetadataRepository | null;
  mode: 'firestore_durable' | 'demo_isolated_memory' | 'test_isolated_memory' | 'unavailable';
  errorCode?: 'MISSING_PROJECT_ID' | 'MISSING_SERVER_CREDENTIALS';
  noteVi: string;
}

const demoMemoryStorageRepo = new InMemoryStorageMetadataRepository();

export function resolveRuntimeStorageMetadataRepository(options: {
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  overrideRepo?: StorageMetadataRepository;
} = {}): StorageMetadataRepoResolution {
  if (options.overrideRepo) {
    return {
      ok: true,
      repo: options.overrideRepo,
      mode: options.overrideRepo.kind === 'firestore_rest' ? 'firestore_durable' : 'test_isolated_memory',
      noteVi: 'Dùng StorageMetadataRepository được tiêm cho kiểm thử.',
    };
  }

  const env = options.env ?? process.env;
  const demoMode = env.DEMO_MODE === 'true' || env.VITE_DEMO_MODE === 'true';
  const isProd = !demoMode && (env.NODE_ENV === 'production' || Boolean(env.VERCEL));

  if (demoMode) {
    return {
      ok: true,
      repo: demoMemoryStorageRepo,
      mode: 'demo_isolated_memory',
      noteVi: 'Chế độ Demo cô lập dùng InMemoryStorageMetadataRepository (không chạm Firestore production).',
    };
  }

  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  const databaseId = resolveFirestoreDatabaseId(env);
  const creds = parseServiceAccountFromEnv(env);
  const staticToken = String(env.FIRESTORE_REST_ACCESS_TOKEN || '').trim();

  if (projectId && (creds || staticToken)) {
    const repo = new FirestoreStorageMetadataRepository({
      projectId,
      databaseId,
      getAccessToken: async () => {
        const res = await getFirestoreAccessToken({ env, fetchImpl: options.fetchImpl });
        if (!res.ok) throw new Error(res.error);
        return res.accessToken;
      },
      fetchImpl: options.fetchImpl,
    });
    return {
      ok: true,
      repo,
      mode: 'firestore_durable',
      noteVi: 'Đã kết nối FirestoreStorageMetadataRepository (Named DB server-only).',
    };
  }

  if (!isProd && env.NODE_ENV === 'test') {
    return {
      ok: true,
      repo: demoMemoryStorageRepo,
      mode: 'test_isolated_memory',
      noteVi: 'Môi trường unit test cô lập dùng InMemoryStorageMetadataRepository.',
    };
  }

  return {
    ok: false,
    repo: null,
    mode: 'unavailable',
    errorCode: !projectId ? 'MISSING_PROJECT_ID' : 'MISSING_SERVER_CREDENTIALS',
    noteVi:
      'Production KHÔNG cho phép dùng ACL/upload-intent trong bộ nhớ tạm. Thiếu FIREBASE_PROJECT_ID hoặc thông tin xác thực Firestore server-only.',
  };
}
