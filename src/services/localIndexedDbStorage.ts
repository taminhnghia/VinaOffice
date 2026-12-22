export type LocalSyncState =
  | 'local_only'
  | 'synced_cloud'
  | 'pending_sync'
  | 'memory_temp'
  | 'config_required'
  | 'upload_failed';

export interface LocalFileVersionMeta {
  version: number;
  sha256: string;
  sizeBytes: number;
  savedAt: number;
}

export interface LocalStoredFileEntry {
  id: string;
  ownerUid: string;
  name: string;
  folder: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  workspaceScope: 'personal' | 'company' | 'department' | 'project' | 'shared';
  version: number;
  versionHistory: LocalFileVersionMeta[];
  syncState: LocalSyncState;
  trashedAt?: number | null;
  createdAt: number;
  updatedAt: number;
  storageTier: 'indexeddb_local' | 'memory_fallback';
  /** V3 additive fields (optional so all V2 records stay 100% readable) */
  tags?: string[];
  favorite?: boolean;
  searchText?: string;
  schemaVersion?: 2 | 3;
}

interface StoredRecord extends LocalStoredFileEntry {
  bytes: Uint8Array;
}

const DB_NAME = 'vinaoffice_local_drive_v2';
const STORE_NAME = 'files';
const DB_VERSION = 1;

const memoryFallback = new Map<string, StoredRecord>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('ownerUid', 'ownerUid', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export async function computeBytesSha256Hex(bytes: Uint8Array): Promise<string> {
  const view = bytes.slice().buffer;
  const digest = await crypto.subtle.digest('SHA-256', view);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function normalizeOwnerUid(ownerUid?: string | null): string {
  const clean = String(ownerUid || '').trim();
  return clean || 'local_guest';
}

export function isIndexedDbAvailable(): boolean {
  return hasIndexedDb();
}

export function getSyncStateLabelVi(state: LocalSyncState): string {
  switch (state) {
    case 'local_only':
      return 'Lưu trên thiết bị này';
    case 'synced_cloud':
      return 'Đã đồng bộ Cloud';
    case 'pending_sync':
      return 'Chờ đồng bộ Cloud';
    case 'memory_temp':
      return 'Bộ nhớ tạm (sẽ mất khi tải lại)';
    case 'config_required':
      return 'Chưa cấu hình Cloud Storage';
    case 'upload_failed':
      return 'Tải lên thất bại';
  }
}

export async function estimateBrowserStorageQuota(): Promise<{
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
}> {
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const est = await navigator.storage.estimate();
      return {
        supported: true,
        usageBytes: Number(est.usage || 0),
        quotaBytes: Number(est.quota || 0),
      };
    } catch {
      // fall through
    }
  }
  return { supported: false, usageBytes: 0, quotaBytes: 0 };
}

async function putRecord(record: StoredRecord): Promise<'indexeddb_local' | 'memory_fallback'> {
  if (hasIndexedDb()) {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return 'indexeddb_local';
    } catch {
      // fall back to in-memory store (e.g., restricted iframe/private browsing/quota exceeded)
    }
  }
  record.storageTier = 'memory_fallback';
  record.syncState = 'memory_temp';
  memoryFallback.set(record.id, record);
  return 'memory_fallback';
}

async function readAllRawRecords(): Promise<StoredRecord[]> {
  if (hasIndexedDb()) {
    try {
      const db = await openDb();
      const rows = await new Promise<StoredRecord[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as StoredRecord[]) || []);
        req.onerror = () => reject(req.error);
      });
      db.close();
      return rows;
    } catch {
      // fall through to memory
    }
  }
  return Array.from(memoryFallback.values());
}

export async function saveLocalDriveFile(params: {
  id: string;
  name: string;
  bytes: Uint8Array;
  ownerUid?: string | null;
  folder?: string;
  contentType?: string;
  workspaceScope?: LocalStoredFileEntry['workspaceScope'];
  syncState?: LocalSyncState;
}): Promise<LocalStoredFileEntry> {
  const now = Date.now();
  const ownerUid = normalizeOwnerUid(params.ownerUid);
  const sha256 = await computeBytesSha256Hex(params.bytes);
  const existing = await getLocalDriveFile(params.id, ownerUid);
  const nextVersion = existing ? existing.meta.version + 1 : 1;
  const prevHistory = existing?.meta.versionHistory || [];
  const tierDefault: 'indexeddb_local' | 'memory_fallback' = hasIndexedDb()
    ? 'indexeddb_local'
    : 'memory_fallback';

  const record: StoredRecord = {
    id: params.id,
    ownerUid,
    name: params.name,
    folder: params.folder || existing?.meta.folder || 'Tài liệu chung',
    contentType: params.contentType || 'application/octet-stream',
    sizeBytes: params.bytes.byteLength,
    sha256,
    workspaceScope: params.workspaceScope || existing?.meta.workspaceScope || 'personal',
    version: nextVersion,
    versionHistory: [...prevHistory, { version: nextVersion, sha256, sizeBytes: params.bytes.byteLength, savedAt: now }].slice(-10),
    syncState: tierDefault === 'memory_fallback' ? 'memory_temp' : params.syncState || 'local_only',
    trashedAt: null,
    createdAt: existing ? existing.meta.createdAt : now,
    updatedAt: now,
    storageTier: tierDefault,
    tags: existing?.meta.tags || [],
    favorite: existing?.meta.favorite || false,
    searchText: normalizeLocalSearchText(`${params.name} ${params.folder || existing?.meta.folder || 'Tài liệu chung'} ${(existing?.meta.tags || []).join(' ')}`),
    schemaVersion: 3,
    bytes: params.bytes.slice(),
  };

  const actualTier = await putRecord(record);
  record.storageTier = actualTier;
  if (actualTier === 'memory_fallback') record.syncState = 'memory_temp';
  const { bytes: _omit, ...meta } = record;
  return meta;
}

/**
 * Strictly enforces ownerUid isolation so one signed-in account cannot read another account's local private bytes.
 */
export async function getLocalDriveFile(
  id: string,
  ownerUid?: string | null
): Promise<{ meta: LocalStoredFileEntry; bytes: Uint8Array } | null> {
  const caller = normalizeOwnerUid(ownerUid);
  let rec: StoredRecord | undefined;

  if (hasIndexedDb()) {
    try {
      const db = await openDb();
      rec = await new Promise<StoredRecord | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result as StoredRecord | undefined);
        req.onerror = () => reject(req.error);
      });
      db.close();
    } catch {
      // fall through
    }
  }
  if (!rec) {
    rec = memoryFallback.get(id);
  }
  if (!rec) return null;
  if (rec.ownerUid !== caller) return null;
  const { bytes, ...meta } = rec;
  return { meta, bytes: bytes.slice() };
}

export async function verifyLocalDriveFileIntegrity(
  id: string,
  ownerUid?: string | null
): Promise<{ ok: boolean; expectedSha256?: string; actualSha256?: string }> {
  const found = await getLocalDriveFile(id, ownerUid);
  if (!found) return { ok: false };
  const actualSha256 = await computeBytesSha256Hex(found.bytes);
  return {
    ok: actualSha256 === found.meta.sha256,
    expectedSha256: found.meta.sha256,
    actualSha256,
  };
}

export async function getLocalDriveFileMeta(
  id: string,
  ownerUid?: string | null
): Promise<LocalStoredFileEntry | null> {
  const found = await getLocalDriveFile(id, ownerUid);
  return found ? found.meta : null;
}

export async function listLocalDriveFiles(
  options: boolean | { ownerUid?: string | null; workspaceScope?: LocalStoredFileEntry['workspaceScope'] | 'all'; includeTrashed?: boolean } = false
): Promise<LocalStoredFileEntry[]> {
  const opts = typeof options === 'boolean' ? { includeTrashed: options } : options;
  const caller = normalizeOwnerUid(opts.ownerUid);
  const items = await readAllRawRecords();

  return items
    .filter((rec) => rec.ownerUid === caller)
    .filter((rec) => !opts.workspaceScope || opts.workspaceScope === 'all' || rec.workspaceScope === opts.workspaceScope)
    .filter((rec) => opts.includeTrashed || !rec.trashedAt)
    .map(({ bytes: _omit, ...meta }) => meta)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function renameLocalDriveFile(
  id: string,
  newName: string,
  ownerUid?: string | null
): Promise<boolean> {
  const cleanName = newName.trim();
  if (!cleanName) return false;
  const found = await getLocalDriveFile(id, ownerUid);
  if (!found) return false;
  const updated: StoredRecord = {
    ...found.meta,
    name: cleanName,
    updatedAt: Date.now(),
    bytes: found.bytes,
  };
  await putRecord(updated);
  return true;
}

export async function moveLocalDriveFile(
  id: string,
  newFolder: string,
  ownerUid?: string | null
): Promise<boolean> {
  const cleanFolder = newFolder.trim() || 'Tài liệu chung';
  const found = await getLocalDriveFile(id, ownerUid);
  if (!found) return false;
  const updated: StoredRecord = {
    ...found.meta,
    folder: cleanFolder,
    updatedAt: Date.now(),
    bytes: found.bytes,
  };
  await putRecord(updated);
  return true;
}

export async function trashLocalDriveFile(
  id: string,
  restore = false,
  ownerUid?: string | null
): Promise<boolean> {
  const found = await getLocalDriveFile(id, ownerUid);
  if (!found) return false;
  const updated: StoredRecord = {
    ...found.meta,
    trashedAt: restore ? null : Date.now(),
    updatedAt: Date.now(),
    bytes: found.bytes,
  };
  await putRecord(updated);
  return true;
}

export async function deleteLocalDriveFile(id: string, ownerUid?: string | null): Promise<boolean> {
  const found = await getLocalDriveFile(id, ownerUid);
  if (!found) return false;
  memoryFallback.delete(id);
  if (hasIndexedDb()) {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return true;
    } catch {
      return false;
    }
  }
  return true;
}

export async function getLocalDriveUsageBytes(
  ownerUid?: string | null
): Promise<{ totalBytes: number; fileCount: number; trashedCount: number }> {
  const all = await listLocalDriveFiles({ ownerUid, includeTrashed: true });
  return all.reduce(
    (acc, item) => ({
      totalBytes: acc.totalBytes + item.sizeBytes,
      fileCount: acc.fileCount + (item.trashedAt ? 0 : 1),
      trashedCount: acc.trashedCount + (item.trashedAt ? 1 : 0),
    }),
    { totalBytes: 0, fileCount: 0, trashedCount: 0 }
  );
}

export async function exportLocalDriveBackupJson(ownerUid?: string | null): Promise<string> {
  const caller = normalizeOwnerUid(ownerUid);
  const entries = await listLocalDriveFiles({ ownerUid: caller, includeTrashed: true });
  const exported: Array<LocalStoredFileEntry & { base64: string }> = [];

  for (const meta of entries) {
    const found = await getLocalDriveFile(meta.id, caller);
    if (!found) continue;
    let binary = '';
    const bytes = found.bytes;
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    exported.push({ ...meta, base64: btoa(binary) });
  }

  return JSON.stringify(
    {
      schema: 'vinaoffice.local_drive_backup.v3',
      exportedAt: new Date().toISOString(),
      ownerUid: caller,
      fileCount: exported.length,
      files: exported,
    },
    null,
    2
  );
}

// ============================================================
// V4.2 Vault V3 Additive Helpers (100% V2-Compatible)
// ============================================================

export type BackupConflictStrategy = 'skip' | 'overwrite' | 'keep_both';

export interface DuplicateFileGroup {
  sha256: string;
  sizeBytes: number;
  reclaimableBytes: number;
  files: LocalStoredFileEntry[];
}

export interface RestoreBackupResult {
  ok: boolean;
  schemaDetected: string;
  restoredCount: number;
  skippedCount: number;
  renamedCount: number;
  failedChecksumCount: number;
  errors: string[];
}

const BACKUP_META_KEY_PREFIX = 'vinaoffice_vault_last_backup_';

function normalizeLocalSearchText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function toggleLocalDriveFavorite(
  id: string,
  ownerUid?: string | null
): Promise<boolean> {
  const found = await getLocalDriveFile(id, ownerUid);
  if (!found) return false;
  const nextFav = !Boolean(found.meta.favorite);
  await putRecord({
    ...found.meta,
    favorite: nextFav,
    schemaVersion: 3,
    updatedAt: Date.now(),
    bytes: found.bytes,
  });
  return nextFav;
}

export async function updateLocalDriveTags(
  id: string,
  tags: string[],
  ownerUid?: string | null
): Promise<boolean> {
  const found = await getLocalDriveFile(id, ownerUid);
  if (!found) return false;
  const cleaned = Array.from(
    new Set(
      tags
        .map((t) => String(t || '').trim().slice(0, 32))
        .filter(Boolean)
    )
  ).slice(0, 12);
  await putRecord({
    ...found.meta,
    tags: cleaned,
    searchText: normalizeLocalSearchText(`${found.meta.name} ${found.meta.folder} ${cleaned.join(' ')}`),
    schemaVersion: 3,
    updatedAt: Date.now(),
    bytes: found.bytes,
  });
  return true;
}

export async function searchLocalDriveFiles(
  query: string,
  options: {
    ownerUid?: string | null;
    workspaceScope?: LocalStoredFileEntry['workspaceScope'] | 'all';
    includeTrashed?: boolean;
    favoritesOnly?: boolean;
    tag?: string;
  } = {}
): Promise<LocalStoredFileEntry[]> {
  const list = await listLocalDriveFiles({
    ownerUid: options.ownerUid,
    workspaceScope: options.workspaceScope,
    includeTrashed: options.includeTrashed,
  });
  const tokens = normalizeLocalSearchText(query).split(' ').filter(Boolean);
  const tagFilter = options.tag ? options.tag.trim().toLowerCase() : '';

  return list.filter((entry) => {
    if (options.favoritesOnly && !entry.favorite) return false;
    if (tagFilter && !(entry.tags || []).some((t) => t.toLowerCase() === tagFilter)) return false;
    if (tokens.length === 0) return true;
    const haystack = entry.searchText || normalizeLocalSearchText(`${entry.name} ${entry.folder} ${(entry.tags || []).join(' ')}`);
    return tokens.every((tok) => haystack.includes(tok));
  });
}

export async function findDuplicateLocalFiles(
  ownerUid?: string | null
): Promise<DuplicateFileGroup[]> {
  const list = await listLocalDriveFiles({ ownerUid, includeTrashed: false });
  const byHash = new Map<string, LocalStoredFileEntry[]>();
  for (const item of list) {
    if (!item.sha256) continue;
    const group = byHash.get(item.sha256) || [];
    group.push(item);
    byHash.set(item.sha256, group);
  }
  const duplicates: DuplicateFileGroup[] = [];
  for (const [sha256, files] of byHash.entries()) {
    if (files.length < 2) continue;
    const sizeBytes = files[0].sizeBytes;
    duplicates.push({
      sha256,
      sizeBytes,
      reclaimableBytes: sizeBytes * (files.length - 1),
      files: files.sort((a, b) => a.createdAt - b.createdAt),
    });
  }
  return duplicates.sort((a, b) => b.reclaimableBytes - a.reclaimableBytes);
}

export async function requestPersistentStorage(): Promise<{
  supported: boolean;
  persisted: boolean;
}> {
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
    try {
      const persisted = await navigator.storage.persist();
      return { supported: true, persisted: Boolean(persisted) };
    } catch {
      return { supported: true, persisted: false };
    }
  }
  return { supported: false, persisted: false };
}

export function recordBackupCompletedAt(ownerUid?: string | null, timestampMs = Date.now()): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${BACKUP_META_KEY_PREFIX}${normalizeOwnerUid(ownerUid)}`, String(timestampMs));
  } catch {
    // ignore quota error
  }
}

export function getBackupReminderStatus(
  ownerUid?: string | null,
  thresholdDays = 7,
  nowMs = Date.now()
): { lastBackupAt: number | null; daysSinceBackup: number | null; needsBackupReminder: boolean } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { lastBackupAt: null, daysSinceBackup: null, needsBackupReminder: true };
  }
  try {
    const raw = window.localStorage.getItem(`${BACKUP_META_KEY_PREFIX}${normalizeOwnerUid(ownerUid)}`);
    const ts = raw ? Number(raw) : NaN;
    if (!Number.isFinite(ts) || ts <= 0) {
      return { lastBackupAt: null, daysSinceBackup: null, needsBackupReminder: true };
    }
    const days = Math.max(0, Math.floor((nowMs - ts) / 86_400_000));
    return {
      lastBackupAt: ts,
      daysSinceBackup: days,
      needsBackupReminder: days >= thresholdDays,
    };
  } catch {
    return { lastBackupAt: null, daysSinceBackup: null, needsBackupReminder: true };
  }
}

export async function restoreLocalDriveBackupJson(
  rawJson: string,
  options: {
    ownerUid?: string | null;
    conflictStrategy?: BackupConflictStrategy;
  } = {}
): Promise<RestoreBackupResult> {
  const caller = normalizeOwnerUid(options.ownerUid);
  const strategy: BackupConflictStrategy = options.conflictStrategy || 'skip';
  const result: RestoreBackupResult = {
    ok: false,
    schemaDetected: 'unknown',
    restoredCount: 0,
    skippedCount: 0,
    renamedCount: 0,
    failedChecksumCount: 0,
    errors: [],
  };

  let parsed: { schema?: string; files?: Array<Partial<LocalStoredFileEntry> & { base64?: string }> };
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    result.errors.push('INVALID_JSON');
    return result;
  }

  const schema = String(parsed?.schema || '');
  if (schema !== 'vinaoffice.local_drive_backup.v2' && schema !== 'vinaoffice.local_drive_backup.v3') {
    result.errors.push(`UNSUPPORTED_SCHEMA:${schema || 'empty'}`);
    return result;
  }
  result.schemaDetected = schema;

  const files = Array.isArray(parsed.files) ? parsed.files : [];
  for (const item of files) {
    if (!item || !item.id || !item.name || typeof item.base64 !== 'string') {
      result.errors.push(`INVALID_ENTRY:${item?.id || 'unknown'}`);
      continue;
    }

    let bytes: Uint8Array;
    try {
      bytes = base64ToBytes(item.base64);
    } catch {
      result.errors.push(`INVALID_BASE64:${item.id}`);
      continue;
    }

    const actualSha = await computeBytesSha256Hex(bytes);
    if (item.sha256 && actualSha !== item.sha256) {
      result.failedChecksumCount += 1;
      result.errors.push(`CHECKSUM_MISMATCH:${item.id}`);
      continue;
    }

    const existing = await getLocalDriveFile(item.id, caller);
    let targetId = item.id;
    let targetName = item.name;

    if (existing) {
      if (strategy === 'skip') {
        result.skippedCount += 1;
        continue;
      }
      if (strategy === 'keep_both') {
        targetId = `${item.id}_restored_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
        targetName = `${item.name} (khôi phục)`;
        result.renamedCount += 1;
      }
    }

    await saveLocalDriveFile({
      id: targetId,
      name: targetName,
      bytes,
      ownerUid: caller,
      folder: item.folder || 'Tài liệu chung',
      contentType: item.contentType || 'application/octet-stream',
      workspaceScope: item.workspaceScope || 'personal',
      syncState: 'local_only',
    });

    if (Array.isArray(item.tags) && item.tags.length > 0) {
      await updateLocalDriveTags(targetId, item.tags, caller);
    }
    if (item.favorite) {
      const current = await getLocalDriveFile(targetId, caller);
      if (current && !current.meta.favorite) {
        await toggleLocalDriveFavorite(targetId, caller);
      }
    }
    result.restoredCount += 1;
  }

  result.ok = result.failedChecksumCount === 0 && result.errors.length === 0;
  return result;
}

