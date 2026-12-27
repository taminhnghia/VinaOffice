import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type { ExcelPayload, ExcelSheet, ExcelSyncState } from '../types';
import { migrateExcelPayloadToV2, VINASHEET_SCHEMA_VERSION } from '../utils/vinasheetSchema';

/** Target row block per Firestore chunk doc (5,000 rows => ~50 chunks instead of 250,000 docs). */
export const DEFAULT_CHUNK_ROWS = 100;
/** Target serialized JSON size per chunk (< 400 KB leaves generous headroom below 1 MB Firestore limit). */
export const TARGET_CHUNK_BYTES = 380_000;
/** Hard safety ceiling enforced by both client & firestore.rules (`dataJson.size() <= 850000`). */
export const HARD_MAX_CHUNK_BYTES = 850_000;
/** Inline single-document threshold; above this we automatically use chunked subcollection storage. */
export const INLINE_SINGLE_DOC_MAX_BYTES = 700_000;
/** Retry backoff bounds for transient cloud failures. */
export const MIN_BACKOFF_MS = 1_500;
export const MAX_BACKOFF_MS = 60_000;
export const MAX_QUEUE_RETRIES = 6;

const QUEUE_STORAGE_KEY = 'vinasheet_offline_queue_v1';

export const SYNC_STATE_LABEL_VI: Record<ExcelSyncState, string> = {
  LOCAL_ONLY: 'Chỉ lưu trên máy (chưa đăng nhập)',
  OFFLINE: 'Ngoại tuyến — đang chờ mạng',
  PENDING: 'Có thay đổi chưa lưu',
  SAVING: 'Đang lưu lên đám mây...',
  SAVED: 'Đã lưu lên đám mây',
  FAILED: 'Lưu thất bại — bấm Thử lại',
  CONFLICT: 'Xung đột phiên bản — cần xem lại',
};

export interface SheetChunkRecord {
  chunkId: string;
  docId: string;
  sheetId: string;
  revision: number;
  chunkIndex: number;
  startRow: number;
  endRow: number;
  dataJson: string;
  byteSize: number;
  authorId: string;
  contentHash: string;
}

export interface SpreadsheetRevisionManifest {
  revId: string;
  docId: string;
  revision: number;
  parentRevision: number;
  schemaVersion: 2;
  dateSystem: '1900' | '1904';
  activeSheetId: string;
  chunkIds: string[];
  sheetSummaries: Array<{
    id: string;
    name: string;
    rowCount: number;
    colCount: number;
    cellCount: number;
  }>;
  metaJson: string;
  contentHash: string;
  totalBytes: number;
  authorId: string;
  authorName: string;
  idempotencyKey: string;
  committedAtMs: number;
}

export interface SyncStatusSnapshot {
  state: ExcelSyncState;
  docId: string;
  revision: number;
  lastSavedAtMs?: number;
  lastSavedRevision?: number;
  pendingCount: number;
  errorMessage?: string;
  conflictRemoteRevision?: number;
}

export interface OfflineMutationEntry {
  idempotencyKey: string;
  docId: string;
  baseRevision: number;
  targetRevision: number;
  contentHash: string;
  payload: ExcelPayload;
  authorId: string;
  authorName: string;
  createdAtMs: number;
  attempts: number;
  nextRetryAtMs: number;
  lastError?: string;
}

/** Deterministic fast content hash (64-bit FNV-1a hex) usable in browser & Node. */
export function computeContentHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const a = (h1 >>> 0).toString(16).padStart(8, '0');
  const b = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${a}${b}_${input.length.toString(16)}`;
}

function byteLengthUtf8(str: string): number {
  return new TextEncoder().encode(str).length;
}

function parseCellRow(addr: string): number {
  const m = addr.match(/^[A-Z]+(\d+)$/i);
  return m ? Number(m[1]) : 1;
}

function sanitizeKeyPart(raw: string): string {
  return (raw || 'x').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'x';
}

export function estimatePayloadBytes(payload: ExcelPayload): number {
  return byteLengthUtf8(JSON.stringify(payload));
}

export interface ChunkedWriteBundle {
  manifest: SpreadsheetRevisionManifest;
  chunks: SheetChunkRecord[];
  /** Lightweight sheet shells (metadata/layout without massive cells/styles/cellMeta maps). */
  sheetShells: Array<Omit<ExcelSheet, 'cells' | 'cellMeta' | 'styles' | 'notes'>>;
}

/**
 * Splits a workbook (e.g., 5,000 × 50) into bounded row-block chunk records (< 400KB target)
 * plus a single atomic revision manifest. Never creates 1 doc per cell and never drops rows.
 */
export function buildChunkedWorkbookBundle(params: {
  docId: string;
  payload: ExcelPayload;
  revision: number;
  parentRevision: number;
  authorId: string;
  authorName: string;
  idempotencyKey?: string;
  chunkRows?: number;
  targetChunkBytes?: number;
}): ChunkedWriteBundle {
  const safeDocId = sanitizeKeyPart(params.docId);
  const v2 = migrateExcelPayloadToV2(params.payload);
  const chunkRows = Math.max(10, Math.min(500, params.chunkRows ?? DEFAULT_CHUNK_ROWS));
  const targetBytes = Math.min(HARD_MAX_CHUNK_BYTES, params.targetChunkBytes ?? TARGET_CHUNK_BYTES);
  const committedAtMs = Date.now();
  const chunks: SheetChunkRecord[] = [];
  const sheetShells: Array<Omit<ExcelSheet, 'cells' | 'cellMeta' | 'styles' | 'notes'>> = [];
  const sheetSummaries: SpreadsheetRevisionManifest['sheetSummaries'] = [];

  for (let sIdx = 0; sIdx < v2.sheets.length; sIdx += 1) {
    const sheet = v2.sheets[sIdx];
    const { cells, cellMeta, styles, notes, ...shell } = sheet;
    sheetShells.push(shell);

    const allKeys = new Set<string>([
      ...Object.keys(cells || {}),
      ...Object.keys(cellMeta || {}),
      ...Object.keys(styles || {}),
      ...Object.keys(notes || {}),
    ]);

    let maxRow = 1;
    let maxCol = sheet.colCount || 1;
    const rowsByBucket = new Map<number, string[]>();

    for (const addr of allKeys) {
      const r = parseCellRow(addr);
      if (r > maxRow) maxRow = r;
      const bucketIdx = Math.floor((r - 1) / chunkRows);
      const list = rowsByBucket.get(bucketIdx) || [];
      list.push(addr);
      rowsByBucket.set(bucketIdx, list);
    }

    sheetSummaries.push({
      id: sheet.id,
      name: sheet.name,
      rowCount: Math.max(sheet.rowCountHint || 0, maxRow),
      colCount: maxCol,
      cellCount: Object.keys(cells || {}).length,
    });

    const sortedBuckets = Array.from(rowsByBucket.keys()).sort((a, b) => a - b);
    let chunkSeq = 0;

    for (const bucketIdx of sortedBuckets) {
      const addrs = rowsByBucket.get(bucketIdx) || [];
      const bucketStart = bucketIdx * chunkRows + 1;
      const bucketEnd = (bucketIdx + 1) * chunkRows;

      // Sub-split if a single row block happens to exceed targetBytes (e.g., long Vietnamese captions)
      const subChunks: string[][] = [[]];
      let currentApprox = 64;

      for (const addr of addrs) {
        const pieceObj = {
          v: cells?.[addr],
          m: cellMeta?.[addr],
          s: styles?.[addr],
          n: notes?.[addr],
        };
        const pieceLen = byteLengthUtf8(JSON.stringify(pieceObj)) + addr.length + 8;
        if (subChunks[subChunks.length - 1].length > 0 && currentApprox + pieceLen > targetBytes) {
          subChunks.push([]);
          currentApprox = 64;
        }
        subChunks[subChunks.length - 1].push(addr);
        currentApprox += pieceLen;
      }

      for (const group of subChunks) {
        const cCells: Record<string, string> = {};
        const cMeta: Record<string, unknown> = {};
        const cStyles: Record<string, unknown> = {};
        const cNotes: Record<string, string> = {};

        for (const addr of group) {
          if (cells && cells[addr] !== undefined) cCells[addr] = cells[addr];
          if (cellMeta && cellMeta[addr] !== undefined) cMeta[addr] = cellMeta[addr];
          if (styles && styles[addr] !== undefined) cStyles[addr] = styles[addr];
          if (notes && notes[addr] !== undefined) cNotes[addr] = notes[addr];
        }

        const dataJson = JSON.stringify({
          sheetId: sheet.id,
          cells: cCells,
          cellMeta: Object.keys(cMeta).length ? cMeta : undefined,
          styles: Object.keys(cStyles).length ? cStyles : undefined,
          notes: Object.keys(cNotes).length ? cNotes : undefined,
        });
        const byteSize = byteLengthUtf8(dataJson);
        if (byteSize > HARD_MAX_CHUNK_BYTES) {
          throw new Error(
            `CHUNK_TOO_LARGE: Khối dữ liệu sheet "${sheet.name}" (dòng ${bucketStart}-${bucketEnd}) vượt ngưỡng ${Math.round(HARD_MAX_CHUNK_BYTES / 1024)}KB.`
          );
        }

        const chunkId = `r${params.revision}_s${sIdx}_c${chunkSeq}`;
        chunks.push({
          chunkId,
          docId: safeDocId,
          sheetId: sheet.id,
          revision: params.revision,
          chunkIndex: chunks.length,
          startRow: bucketStart,
          endRow: bucketEnd,
          dataJson,
          byteSize,
          authorId: params.authorId,
          contentHash: computeContentHash(dataJson),
        });
        chunkSeq += 1;
      }
    }
  }

  const metaJson = JSON.stringify({
    sheetShells,
    chartConfig: v2.chartConfig,
    dashboardWidgets: v2.dashboardWidgets,
    automationRules: v2.automationRules,
    ganttConfig: v2.ganttConfig,
    fidelityWarnings: v2.fidelityWarnings,
  });

  const combinedHashInput = `${metaJson}|${chunks.map((c) => c.contentHash).join(',')}`;
  const contentHash = computeContentHash(combinedHashInput);
  const totalBytes = byteLengthUtf8(metaJson) + chunks.reduce((acc, c) => acc + c.byteSize, 0);
  const idempotencyKey =
    params.idempotencyKey || `${safeDocId}_r${params.revision}_${contentHash.slice(0, 10)}`;

  const manifest: SpreadsheetRevisionManifest = {
    revId: `rev_${params.revision}`,
    docId: safeDocId,
    revision: params.revision,
    parentRevision: params.parentRevision,
    schemaVersion: VINASHEET_SCHEMA_VERSION,
    dateSystem: v2.dateSystem || '1900',
    activeSheetId: v2.activeSheetId,
    chunkIds: chunks.map((c) => c.chunkId),
    sheetSummaries,
    metaJson,
    contentHash,
    totalBytes,
    authorId: params.authorId,
    authorName: params.authorName.slice(0, 100),
    idempotencyKey,
    committedAtMs,
  };

  return { manifest, chunks, sheetShells };
}

/**
 * Reassembles a complete ExcelPayload from a committed revision manifest + its exact chunk set.
 * Fails loudly if ANY chunk referenced by the manifest is missing or corrupted (no half-old/half-new reads!).
 */
export function reassembleChunkedWorkbook(
  manifest: SpreadsheetRevisionManifest,
  chunks: SheetChunkRecord[]
): ExcelPayload {
  const byId = new Map<string, SheetChunkRecord>();
  for (const ch of chunks) {
    byId.set(ch.chunkId, ch);
  }

  const meta = JSON.parse(manifest.metaJson) as {
    sheetShells: Array<Omit<ExcelSheet, 'cells' | 'cellMeta' | 'styles' | 'notes'>>;
    chartConfig?: ExcelPayload['chartConfig'];
    dashboardWidgets?: ExcelPayload['dashboardWidgets'];
    automationRules?: ExcelPayload['automationRules'];
    ganttConfig?: ExcelPayload['ganttConfig'];
    fidelityWarnings?: ExcelPayload['fidelityWarnings'];
  };

  const sheetMap = new Map<string, ExcelSheet>();
  for (const shell of meta.sheetShells) {
    sheetMap.set(shell.id, {
      ...shell,
      schemaVersion: VINASHEET_SCHEMA_VERSION,
      cells: {},
      cellMeta: {},
      styles: {},
    });
  }

  for (const expectedId of manifest.chunkIds) {
    const ch = byId.get(expectedId);
    if (!ch) {
      throw new Error(
        `MISSING_CHUNK: Thiếu khối dữ liệu "${expectedId}" của phiên bản r${manifest.revision}. Đã từ chối mở dữ liệu dở dang.`
      );
    }
    const actualHash = computeContentHash(ch.dataJson);
    if (ch.contentHash && actualHash !== ch.contentHash) {
      throw new Error(
        `CHUNK_HASH_MISMATCH: Khối dữ liệu "${expectedId}" bị sai lệch checksum.`
      );
    }
    const parsed = JSON.parse(ch.dataJson) as {
      sheetId: string;
      cells?: Record<string, string>;
      cellMeta?: ExcelSheet['cellMeta'];
      styles?: ExcelSheet['styles'];
      notes?: Record<string, string>;
    };
    const target = sheetMap.get(parsed.sheetId);
    if (!target) continue;
    if (parsed.cells) Object.assign(target.cells, parsed.cells);
    if (parsed.cellMeta) target.cellMeta = { ...(target.cellMeta || {}), ...parsed.cellMeta };
    if (parsed.styles) Object.assign(target.styles, parsed.styles);
    if (parsed.notes) target.notes = { ...(target.notes || {}), ...parsed.notes };
  }

  const sheets = Array.from(sheetMap.values());
  return {
    schemaVersion: VINASHEET_SCHEMA_VERSION,
    dateSystem: manifest.dateSystem,
    revision: manifest.revision,
    chunked: true,
    activeSheetId: manifest.activeSheetId || sheets[0]?.id || '',
    sheets,
    chartConfig: meta.chartConfig,
    dashboardWidgets: meta.dashboardWidgets,
    automationRules: meta.automationRules,
    ganttConfig: meta.ganttConfig,
    fidelityWarnings: meta.fidelityWarnings,
  };
}

/**
 * Bounded exponential backoff with jitter capped at MAX_BACKOFF_MS.
 */
export function computeRetryBackoffMs(attempts: number): number {
  const safeAttempts = Math.max(0, Math.min(10, attempts));
  const raw = MIN_BACKOFF_MS * Math.pow(2, safeAttempts);
  return Math.min(MAX_BACKOFF_MS, Math.round(raw));
}

/**
 * Strict state-machine transition helper guaranteeing `SAVED` is ONLY set after real cloud ack.
 */
export function nextSyncState(
  current: SyncStatusSnapshot,
  event:
    | { type: 'LOCAL_EDIT'; isAuthenticated: boolean; isOnline: boolean }
    | { type: 'GO_OFFLINE' }
    | { type: 'GO_ONLINE'; hasPending: boolean }
    | { type: 'SAVE_START' }
    | { type: 'SAVE_ACK'; docId: string; revision: number; ackedAtMs: number }
    | { type: 'SAVE_FAIL'; message: string }
    | { type: 'SAVE_CONFLICT'; remoteRevision: number; message?: string }
): SyncStatusSnapshot {
  switch (event.type) {
    case 'LOCAL_EDIT':
      if (!event.isAuthenticated) {
        return { ...current, state: 'LOCAL_ONLY', pendingCount: current.pendingCount + 1, errorMessage: undefined };
      }
      if (!event.isOnline) {
        return { ...current, state: 'OFFLINE', pendingCount: current.pendingCount + 1, errorMessage: undefined };
      }
      return { ...current, state: 'PENDING', pendingCount: current.pendingCount + 1, errorMessage: undefined };
    case 'GO_OFFLINE':
      return { ...current, state: current.pendingCount > 0 ? 'OFFLINE' : current.state === 'LOCAL_ONLY' ? 'LOCAL_ONLY' : 'OFFLINE' };
    case 'GO_ONLINE':
      return {
        ...current,
        state: event.hasPending ? 'PENDING' : current.lastSavedRevision ? 'SAVED' : 'LOCAL_ONLY',
      };
    case 'SAVE_START':
      return { ...current, state: 'SAVING', errorMessage: undefined };
    case 'SAVE_ACK':
      // Only mark SAVED if ack matches the active docId!
      if (event.docId !== current.docId) return current;
      return {
        ...current,
        state: 'SAVED',
        revision: event.revision,
        lastSavedRevision: event.revision,
        lastSavedAtMs: event.ackedAtMs,
        pendingCount: 0,
        errorMessage: undefined,
        conflictRemoteRevision: undefined,
      };
    case 'SAVE_FAIL':
      return { ...current, state: 'FAILED', errorMessage: event.message };
    case 'SAVE_CONFLICT':
      return {
        ...current,
        state: 'CONFLICT',
        conflictRemoteRevision: event.remoteRevision,
        errorMessage:
          event.message ||
          `Phiên bản trên đám mây (r${event.remoteRevision}) mới hơn bản local (r${current.revision}).`,
      };
    default:
      return current;
  }
}

export interface SpreadsheetCloudTransport {
  getLatestRevision(docId: string): Promise<SpreadsheetRevisionManifest | null>;
  getRevision(docId: string, revision: number): Promise<SpreadsheetRevisionManifest | null>;
  commitBundle(bundle: ChunkedWriteBundle, expectedBaseRevision: number): Promise<{ revision: number; committedAtMs: number }>;
  fetchChunksForRevision(docId: string, revision: number): Promise<SheetChunkRecord[]>;
}

/**
 * Durable offline mutation queue with idempotency keys, duplicate suppression, and reload persistence.
 */
export class SheetMutationQueue {
  private entries: OfflineMutationEntry[] = [];
  private readonly storageKey: string;
  private readonly useLocalStorage: boolean;

  constructor(storageKey = QUEUE_STORAGE_KEY) {
    this.storageKey = storageKey;
    this.useLocalStorage = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
    this.load();
  }

  private load(): void {
    if (!this.useLocalStorage) return;
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) this.entries = parsed;
    } catch {
      this.entries = [];
    }
  }

  private persist(): void {
    if (!this.useLocalStorage) return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(this.entries));
    } catch {
      // Storage quota full — keep in memory so active session stays coherent.
    }
  }

  enqueue(entry: Omit<OfflineMutationEntry, 'attempts' | 'nextRetryAtMs' | 'createdAtMs'>): {
    queued: boolean;
    duplicate: boolean;
    entry: OfflineMutationEntry;
  } {
    // Suppress duplicate idempotency key or identical content hash already queued for the same doc
    const existing = this.entries.find(
      (e) =>
        e.idempotencyKey === entry.idempotencyKey ||
        (e.docId === entry.docId && e.contentHash === entry.contentHash)
    );
    if (existing) {
      return { queued: false, duplicate: true, entry: existing };
    }

    const full: OfflineMutationEntry = {
      ...entry,
      createdAtMs: Date.now(),
      attempts: 0,
      nextRetryAtMs: Date.now(),
    };
    this.entries.push(full);
    this.persist();
    return { queued: true, duplicate: false, entry: full };
  }

  listPending(docId?: string): OfflineMutationEntry[] {
    return docId ? this.entries.filter((e) => e.docId === docId) : [...this.entries];
  }

  remove(idempotencyKey: string): void {
    this.entries = this.entries.filter((e) => e.idempotencyKey !== idempotencyKey);
    this.persist();
  }

  async flush(
    transport: SpreadsheetCloudTransport,
    nowMs = Date.now()
  ): Promise<{
    committed: Array<{ docId: string; revision: number; idempotencyKey: string }>;
    conflicts: Array<{ docId: string; remoteRevision: number; idempotencyKey: string }>;
    failed: Array<{ docId: string; error: string; idempotencyKey: string }>;
  }> {
    const committed: Array<{ docId: string; revision: number; idempotencyKey: string }> = [];
    const conflicts: Array<{ docId: string; remoteRevision: number; idempotencyKey: string }> = [];
    const failed: Array<{ docId: string; error: string; idempotencyKey: string }> = [];

    for (const item of [...this.entries]) {
      if (item.nextRetryAtMs > nowMs) continue;
      if (item.attempts >= MAX_QUEUE_RETRIES) {
        failed.push({
          docId: item.docId,
          error: item.lastError || 'Đã vượt số lần thử lại tối đa.',
          idempotencyKey: item.idempotencyKey,
        });
        continue;
      }

      try {
        const latest = await transport.getLatestRevision(item.docId);
        const remoteRev = latest?.revision ?? 0;

        // Idempotent replay: same key already committed on server
        if (latest && latest.idempotencyKey === item.idempotencyKey) {
          this.remove(item.idempotencyKey);
          committed.push({ docId: item.docId, revision: latest.revision, idempotencyKey: item.idempotencyKey });
          continue;
        }

        // Optimistic locking conflict check
        if (remoteRev > item.baseRevision) {
          conflicts.push({
            docId: item.docId,
            remoteRevision: remoteRev,
            idempotencyKey: item.idempotencyKey,
          });
          continue;
        }

        const bundle = buildChunkedWorkbookBundle({
          docId: item.docId,
          payload: item.payload,
          revision: Math.max(item.targetRevision, remoteRev + 1),
          parentRevision: remoteRev,
          authorId: item.authorId,
          authorName: item.authorName,
          idempotencyKey: item.idempotencyKey,
        });
        const ack = await transport.commitBundle(bundle, remoteRev);
        this.remove(item.idempotencyKey);
        committed.push({
          docId: item.docId,
          revision: ack.revision,
          idempotencyKey: item.idempotencyKey,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi đồng bộ không xác định';
        item.attempts += 1;
        item.lastError = msg;
        item.nextRetryAtMs = nowMs + computeRetryBackoffMs(item.attempts);
        this.persist();
        failed.push({ docId: item.docId, error: msg, idempotencyKey: item.idempotencyKey });
      }
    }

    return { committed, conflicts, failed };
  }
}

/** Real Firestore transport using atomic batched writes (chunks first, manifest commit last). */
export function createFirestoreSpreadsheetTransport(): SpreadsheetCloudTransport {
  return {
    async getLatestRevision(docId: string): Promise<SpreadsheetRevisionManifest | null> {
      const safeId = sanitizeKeyPart(docId);
      const snap = await getDocs(collection(db, 'documents', safeId, 'revisions'));
      let latest: SpreadsheetRevisionManifest | null = null;
      snap.forEach((d) => {
        const data = d.data() as SpreadsheetRevisionManifest;
        if (!latest || (data.revision || 0) > (latest.revision || 0)) {
          latest = data;
        }
      });
      return latest;
    },

    async getRevision(docId: string, revision: number): Promise<SpreadsheetRevisionManifest | null> {
      const safeId = sanitizeKeyPart(docId);
      const snap = await getDoc(doc(db, 'documents', safeId, 'revisions', `rev_${revision}`));
      if (!snap.exists()) return null;
      return snap.data() as SpreadsheetRevisionManifest;
    },

    async commitBundle(
      bundle: ChunkedWriteBundle,
      expectedBaseRevision: number
    ): Promise<{ revision: number; committedAtMs: number }> {
      const safeId = sanitizeKeyPart(bundle.manifest.docId);
      // Verify optimistic lock right before writing
      const currentLatest = await this.getLatestRevision(safeId);
      const remoteRev = currentLatest?.revision ?? 0;
      if (remoteRev > expectedBaseRevision) {
        throw new Error(`CONFLICT: remoteRevision=${remoteRev} > baseRevision=${expectedBaseRevision}`);
      }

      // Stage chunks in batches of 400 (Firestore batch limit is 500 ops).
      // Readers only switch to this revision once the revision manifest doc is written last.
      const BATCH_LIMIT = 400;
      for (let i = 0; i < bundle.chunks.length; i += BATCH_LIMIT) {
        const slice = bundle.chunks.slice(i, i + BATCH_LIMIT);
        const batch = writeBatch(db);
        for (const ch of slice) {
          batch.set(doc(db, 'documents', safeId, 'sheetChunks', ch.chunkId), {
            chunkId: ch.chunkId,
            docId: safeId,
            sheetId: ch.sheetId,
            revision: ch.revision,
            chunkIndex: ch.chunkIndex,
            startRow: ch.startRow,
            endRow: ch.endRow,
            dataJson: ch.dataJson,
            byteSize: ch.byteSize,
            authorId: ch.authorId,
            contentHash: ch.contentHash,
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }

      // Logical commit: write revision manifest document AFTER all chunks succeeded
      const manifestBatch = writeBatch(db);
      manifestBatch.set(doc(db, 'documents', safeId, 'revisions', bundle.manifest.revId), {
        revId: bundle.manifest.revId,
        docId: safeId,
        revision: bundle.manifest.revision,
        parentRevision: bundle.manifest.parentRevision,
        schemaVersion: bundle.manifest.schemaVersion,
        dateSystem: bundle.manifest.dateSystem,
        activeSheetId: bundle.manifest.activeSheetId,
        chunkIds: bundle.manifest.chunkIds,
        sheetSummaries: bundle.manifest.sheetSummaries,
        metaJson: bundle.manifest.metaJson,
        contentHash: bundle.manifest.contentHash,
        totalBytes: bundle.manifest.totalBytes,
        authorId: bundle.manifest.authorId,
        authorName: bundle.manifest.authorName,
        idempotencyKey: bundle.manifest.idempotencyKey,
        committedAtMs: bundle.manifest.committedAtMs,
        createdAt: serverTimestamp(),
      });
      await manifestBatch.commit();

      return { revision: bundle.manifest.revision, committedAtMs: bundle.manifest.committedAtMs };
    },

    async fetchChunksForRevision(docId: string, revision: number): Promise<SheetChunkRecord[]> {
      const safeId = sanitizeKeyPart(docId);
      const q = query(
        collection(db, 'documents', safeId, 'sheetChunks'),
        where('revision', '==', revision)
      );
      const snap = await getDocs(q);
      const out: SheetChunkRecord[] = [];
      snap.forEach((d) => out.push(d.data() as SheetChunkRecord));
      out.sort((a, b) => a.chunkIndex - b.chunkIndex);
      return out;
    },
  };
}

/**
 * Convenience wrapper for saving a large VinaSheet workbook to Firestore chunked subcollections.
 */
export async function saveChunkedSpreadsheetToCloud(params: {
  docId: string;
  payload: ExcelPayload;
  user: User;
  baseRevision: number;
  idempotencyKey?: string;
}): Promise<{ revision: number; chunkCount: number; totalBytes: number; committedAtMs: number }> {
  const transport = createFirestoreSpreadsheetTransport();
  const bundle = buildChunkedWorkbookBundle({
    docId: params.docId,
    payload: params.payload,
    revision: params.baseRevision + 1,
    parentRevision: params.baseRevision,
    authorId: params.user.uid,
    authorName: params.user.displayName || params.user.email || 'Người dùng',
    idempotencyKey: params.idempotencyKey,
  });
  const ack = await transport.commitBundle(bundle, params.baseRevision);
  return {
    revision: ack.revision,
    chunkCount: bundle.chunks.length,
    totalBytes: bundle.manifest.totalBytes,
    committedAtMs: ack.committedAtMs,
  };
}

/**
 * Loads the latest (or specified) committed revision from Firestore and reassembles cleanly.
 */
export async function loadChunkedSpreadsheetFromCloud(
  docId: string,
  revision?: number
): Promise<{ payload: ExcelPayload; manifest: SpreadsheetRevisionManifest } | null> {
  const transport = createFirestoreSpreadsheetTransport();
  const manifest =
    revision !== undefined
      ? await transport.getRevision(docId, revision)
      : await transport.getLatestRevision(docId);
  if (!manifest) return null;
  const chunks = await transport.fetchChunksForRevision(docId, manifest.revision);
  const payload = reassembleChunkedWorkbook(manifest, chunks);
  return { payload, manifest };
}

/**
 * Non-destructive dry-run planner for migrating legacy inline single-doc workbooks to chunked v2 storage.
 */
export function migrateLegacySpreadsheetDocDryRun(params: {
  docId: string;
  legacyPayload: ExcelPayload;
  authorId: string;
  authorName: string;
}): {
  legacyBytes: number;
  exceedsInlineLimit: boolean;
  targetRevision: number;
  chunkCount: number;
  totalChunkBytes: number;
  maxSingleChunkBytes: number;
  rollbackPlanVi: string;
  bundle: ChunkedWriteBundle;
} {
  const legacyBytes = estimatePayloadBytes(params.legacyPayload);
  const bundle = buildChunkedWorkbookBundle({
    docId: params.docId,
    payload: params.legacyPayload,
    revision: (params.legacyPayload.revision || 0) + 1,
    parentRevision: params.legacyPayload.revision || 0,
    authorId: params.authorId,
    authorName: params.authorName,
  });
  const maxSingleChunkBytes = bundle.chunks.reduce((m, c) => Math.max(m, c.byteSize), 0);
  return {
    legacyBytes,
    exceedsInlineLimit: legacyBytes > INLINE_SINGLE_DOC_MAX_BYTES,
    targetRevision: bundle.manifest.revision,
    chunkCount: bundle.chunks.length,
    totalChunkBytes: bundle.manifest.totalBytes,
    maxSingleChunkBytes,
    rollbackPlanVi:
      'Giữ nguyên trường payload gốc trên documents/{docId} cho tới khi xác nhận reopen revision mới thành công; rollback chỉ cần trỏ lại parentRevision hoặc xóa manifest mới.',
    bundle,
  };
}
