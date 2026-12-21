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
      schema: 'vinaoffice.local_drive_backup.v2',
      exportedAt: new Date().toISOString(),
      ownerUid: caller,
      fileCount: exported.length,
      files: exported,
    },
    null,
    2
  );
}
