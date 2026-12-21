export interface LocalStoredFileEntry {
  id: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  workspaceScope: 'personal' | 'company' | 'department' | 'project' | 'shared';
  version: number;
  trashedAt?: number | null;
  createdAt: number;
  updatedAt: number;
  storageTier: 'indexeddb_local' | 'memory_fallback';
}

interface StoredRecord extends LocalStoredFileEntry {
  bytes: Uint8Array;
}

const DB_NAME = 'vinaoffice_local_drive_v1';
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
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

async function computeBytesSha256Hex(bytes: Uint8Array): Promise<string> {
  const view = bytes.slice().buffer;
  const digest = await crypto.subtle.digest('SHA-256', view);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function saveLocalDriveFile(params: {
  id: string;
  name: string;
  bytes: Uint8Array;
  contentType?: string;
  workspaceScope?: LocalStoredFileEntry['workspaceScope'];
}): Promise<LocalStoredFileEntry> {
  const now = Date.now();
  const sha256 = await computeBytesSha256Hex(params.bytes);
  const existing = await getLocalDriveFileMeta(params.id);
  const record: StoredRecord = {
    id: params.id,
    name: params.name,
    contentType: params.contentType || 'application/octet-stream',
    sizeBytes: params.bytes.byteLength,
    sha256,
    workspaceScope: params.workspaceScope || existing?.workspaceScope || 'personal',
    version: existing ? existing.version + 1 : 1,
    trashedAt: null,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
    storageTier: hasIndexedDb() ? 'indexeddb_local' : 'memory_fallback',
    bytes: params.bytes.slice(),
  };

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
      const { bytes: _omit, ...meta } = record;
      return meta;
    } catch {
      // fall back to in-memory store (e.g., restricted iframe/private browsing)
    }
  }

  record.storageTier = 'memory_fallback';
  memoryFallback.set(record.id, record);
  const { bytes: _omit, ...meta } = record;
  return meta;
}

export async function getLocalDriveFile(
  id: string
): Promise<{ meta: LocalStoredFileEntry; bytes: Uint8Array } | null> {
  if (hasIndexedDb()) {
    try {
      const db = await openDb();
      const rec = await new Promise<StoredRecord | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result as StoredRecord | undefined);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (rec) {
        const { bytes, ...meta } = rec;
        return { meta, bytes };
      }
    } catch {
      // fall through to memory fallback
    }
  }

  const mem = memoryFallback.get(id);
  if (!mem) return null;
  const { bytes, ...meta } = mem;
  return { meta, bytes: bytes.slice() };
}

export async function getLocalDriveFileMeta(id: string): Promise<LocalStoredFileEntry | null> {
  const found = await getLocalDriveFile(id);
  return found ? found.meta : null;
}

export async function listLocalDriveFiles(includeTrashed = false): Promise<LocalStoredFileEntry[]> {
  let items: StoredRecord[] = [];
  if (hasIndexedDb()) {
    try {
      const db = await openDb();
      items = await new Promise<StoredRecord[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as StoredRecord[]) || []);
        req.onerror = () => reject(req.error);
      });
      db.close();
    } catch {
      items = Array.from(memoryFallback.values());
    }
  } else {
    items = Array.from(memoryFallback.values());
  }

  return items
    .filter((rec) => includeTrashed || !rec.trashedAt)
    .map(({ bytes: _omit, ...meta }) => meta)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function trashLocalDriveFile(id: string, restore = false): Promise<boolean> {
  const found = await getLocalDriveFile(id);
  if (!found) return false;
  const updated: StoredRecord = {
    ...found.meta,
    trashedAt: restore ? null : Date.now(),
    updatedAt: Date.now(),
    bytes: found.bytes,
  };
  if (hasIndexedDb()) {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(updated);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return true;
    } catch {
      // fall through
    }
  }
  memoryFallback.set(id, updated);
  return true;
}

export async function deleteLocalDriveFile(id: string): Promise<boolean> {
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

export async function getLocalDriveUsageBytes(): Promise<{ totalBytes: number; fileCount: number; trashedCount: number }> {
  const all = await listLocalDriveFiles(true);
  return all.reduce(
    (acc, item) => ({
      totalBytes: acc.totalBytes + item.sizeBytes,
      fileCount: acc.fileCount + (item.trashedAt ? 0 : 1),
      trashedCount: acc.trashedCount + (item.trashedAt ? 1 : 0),
    }),
    { totalBytes: 0, fileCount: 0, trashedCount: 0 }
  );
}
