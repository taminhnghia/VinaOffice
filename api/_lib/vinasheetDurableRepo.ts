/**
 * VinaOffice AI V4.9.2 — Durable Firestore Repository for VinaSheet Data API V1
 *
 * Reuses the CANONICAL Firestore database (`ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5`)
 * and canonical collection layout (`documents/{docId}` + `revisions` + `apiReceipts`):
 *  - ZERO second independent workbook database.
 *  - Reads & writes the SAME canonical `documents/{docId}` records used by the VinaSheet UI
 *    (supports both structured `dataApiSheets` and legacy inline `payload.sheets` JSON without
 *     destructive migration).
 *  - Atomic Firestore REST `:commit` with `currentDocument.updateTime` precondition prevents
 *    lost updates across concurrent serverless invocations.
 *  - Durable idempotency receipts (`documents/{docId}/apiReceipts/{hash}`) survive cold starts.
 *  - Fail-closed HTTP 503 in production when Firestore server credentials are unavailable.
 *  - In-memory repository is STRICTLY limited to isolated tests and explicit DEMO_MODE=true.
 */

import crypto from 'node:crypto';
import { resolveFirestoreDatabaseId } from './auth.ts';
import { getFirestoreAccessToken, parseServiceAccountFromEnv } from './firestoreAuthToken.ts';
import {
  DEFAULT_SOCIVI_CONTRACT_WORKBOOK,
  MAX_CELLS_PER_MUTATION,
  MAX_ROWS_PER_MUTATION,
  VinaSheetDataRepository,
  indexToColLetters,
  parseA1Range,
  type MutationFailure,
  type MutationReceipt,
  type SheetBatchOperation,
  type SheetCellValue,
  type SheetRevisionHistoryEntry,
  type SheetWorkbookRecord,
  type SheetWorksheetData,
} from './vinasheetDataApi.ts';

export type VinaSheetPersistenceMode =
  | 'firestore_durable'
  | 'demo_isolated_memory'
  | 'test_isolated_memory'
  | 'unavailable';

export interface AsyncVinaSheetRepository {
  readonly kind: 'firestore_rest' | 'memory_isolated';
  listWorkbooks(
    workspaceId: string,
    allowedWorkbookIds?: readonly string[]
  ): Promise<
    Array<{
      workbookId: string;
      workspaceId: string;
      title: string;
      revision: number;
      sourceSystem: SheetWorkbookRecord['sourceSystem'];
      updatedAtMs: number;
      worksheets: Array<{ sheetId: string; sheetName: string; headers: string[]; rowCount: number }>;
    }>
  >;
  getWorkbook(workspaceId: string, workbookId: string): Promise<SheetWorkbookRecord | null>;
  readRange(params: {
    workspaceId: string;
    workbookId: string;
    sheetName: string;
    range?: string;
  }): Promise<{ ok: true; revision: number; range: string; headers: string[]; values: SheetCellValue[][] } | MutationFailure>;
  executeBatch(params: {
    workspaceId: string;
    workbookId: string;
    expectedRevision: number;
    operations: SheetBatchOperation[];
    actor: string;
    appId?: string;
    idempotencyKey?: string;
    operationLabel?: SheetRevisionHistoryEntry['operation'];
    nowMs?: number;
  }): Promise<MutationReceipt | MutationFailure>;
}

// ---- Minimal Firestore REST v1 Value Encoder / Decoder (zero extra deps) ----
type FsValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { arrayValue: { values?: FsValue[] } }
  | { mapValue: { fields?: Record<string, FsValue> } };

function encodeFsValue(val: unknown): FsValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { stringValue: '' };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) return { arrayValue: { values: val.map((v) => encodeFsValue(v)) } };
  if (typeof val === 'object') {
    const fields: Record<string, FsValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v === undefined) continue;
      fields[k] = encodeFsValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function encodeFirestoreFields(obj: Record<string, unknown>): Record<string, FsValue> {
  const fields: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    fields[k] = encodeFsValue(v);
  }
  return fields;
}

function decodeFsValue(v: FsValue | undefined): unknown {
  if (!v) return undefined;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('stringValue' in v) return v.stringValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map((x) => decodeFsValue(x));
  if ('mapValue' in v) {
    const out: Record<string, unknown> = {};
    for (const [k, child] of Object.entries(v.mapValue.fields || {})) {
      out[k] = decodeFsValue(child);
    }
    return out;
  }
  return undefined;
}

export function decodeFirestoreDoc<T>(doc: { name?: string; fields?: Record<string, FsValue>; updateTime?: string }): {
  data: T;
  updateTime?: string;
  docId: string;
} {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    out[k] = decodeFsValue(v);
  }
  const parts = String(doc.name || '').split('/');
  const docId = parts[parts.length - 1] || '';
  return { data: out as T, updateTime: doc.updateTime, docId };
}

function hashReceiptId(workspaceId: string, workbookId: string, idempotencyKey: string): string {
  return `rcp_${crypto.createHash('sha256').update(`${workspaceId}:${workbookId}:${idempotencyKey}`, 'utf8').digest('hex').slice(0, 32)}`;
}

function normalizeCellValue(val: unknown): SheetCellValue {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? val : '';
  if (typeof val === 'boolean') return val;
  return String(val).slice(0, 4000);
}

// ---- Canonical UI <-> API Workbook Adapter (Backward-Compatible, Zero Destructive Migration) ----
interface CanonicalFirestoreDocument {
  id?: string;
  type?: string;
  title?: string;
  ownerId?: string;
  ownerUid?: string;
  workspaceId?: string;
  orgId?: string;
  sourceSystem?: SheetWorkbookRecord['sourceSystem'];
  revision?: number;
  updatedAtMs?: number;
  /** Canonical UI inline ExcelPayload stringified or nested object (preserved intact). */
  content?: string;
  payloadJson?: string;
  /** Canonical compact structured sheets mirror for Data API queries. */
  sheetsJson?: string;
}

function parseColRow(addr: string): { col: number; row: number } | null {
  const m = String(addr || '').match(/^([A-Z]+)(\d+)$/i);
  if (!m) return null;
  let col = 0;
  for (let i = 0; i < m[1].length; i += 1) {
    col = col * 26 + (m[1].toUpperCase().charCodeAt(i) - 64);
  }
  return { col: col - 1, row: Number(m[2]) };
}

/** Converts legacy UI ExcelPayload (`{ sheets: [{ id, name, cells: { A1: '...' } }] }`) to SheetWorksheetData[]. */
export function extractWorksheetsFromCanonicalDoc(doc: CanonicalFirestoreDocument): SheetWorksheetData[] {
  if (typeof doc.sheetsJson === 'string' && doc.sheetsJson.trim()) {
    try {
      const parsed = JSON.parse(doc.sheetsJson) as SheetWorksheetData[];
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Fall through to legacy payload parsing
    }
  }
  const rawPayload = doc.payloadJson || doc.content;
  if (typeof rawPayload === 'string' && rawPayload.trim()) {
    try {
      const payload = JSON.parse(rawPayload) as {
        sheets?: Array<{ id?: string; name?: string; cells?: Record<string, unknown> }>;
      };
      if (Array.isArray(payload.sheets)) {
        return payload.sheets.map((s, sIdx) => {
          const cells = s.cells || {};
          let maxRow = 1;
          let maxCol = 0;
          const entries: Array<{ col: number; row: number; val: SheetCellValue }> = [];
          for (const [addr, val] of Object.entries(cells)) {
            const cr = parseColRow(addr);
            if (!cr) continue;
            if (cr.row > maxRow) maxRow = cr.row;
            if (cr.col > maxCol) maxCol = cr.col;
            entries.push({ col: cr.col, row: cr.row, val: normalizeCellValue(val) });
          }
          const colCount = Math.min(200, maxCol + 1);
          const headers: string[] = Array.from({ length: colCount }, (_, i) => `Col_${indexToColLetters(i)}`);
          const rowMap = new Map<number, SheetCellValue[]>();
          for (const e of entries) {
            if (e.col >= colCount) continue;
            if (e.row === 1) {
              headers[e.col] = String(e.val || headers[e.col]);
            } else {
              const arr = rowMap.get(e.row) || Array.from({ length: colCount }, () => '' as SheetCellValue);
              arr[e.col] = e.val;
              rowMap.set(e.row, arr);
            }
          }
          const rows: SheetCellValue[][] = [];
          for (let r = 2; r <= Math.min(maxRow, 5000); r += 1) {
            rows.push(rowMap.get(r) || Array.from({ length: colCount }, () => '' as SheetCellValue));
          }
          return {
            sheetId: s.id || `sh_${sIdx}`,
            sheetName: s.name || `Sheet${sIdx + 1}`,
            headers,
            rows,
          };
        });
      }
    } catch {
      // Ignore malformed legacy payload; return empty array safely
    }
  }
  return [];
}

/** Syncs SheetWorksheetData[] back into legacy UI `payload.sheets[].cells` map so UI and API read identical values. */
export function buildCanonicalCellsPayloadJson(
  existingRaw: string | undefined,
  sheets: SheetWorksheetData[],
  revision: number
): string {
  let base: Record<string, unknown> = { schemaVersion: 2, activeSheetId: sheets[0]?.sheetId || '' };
  if (typeof existingRaw === 'string' && existingRaw.trim()) {
    try {
      const parsed = JSON.parse(existingRaw) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') base = { ...parsed };
    } catch {
      // Keep clean v2 wrapper
    }
  }
  const uiSheets = sheets.map((s) => {
    const cells: Record<string, string> = {};
    s.headers.forEach((h, c) => {
      if (h !== '') cells[`${indexToColLetters(c)}1`] = String(h);
    });
    s.rows.forEach((row, rIdx) => {
      row.forEach((val, c) => {
        if (val !== '' && val !== null && val !== undefined) {
          cells[`${indexToColLetters(c)}${rIdx + 2}`] = String(val);
        }
      });
    });
    return {
      id: s.sheetId,
      name: s.sheetName,
      colCount: Math.max(1, s.headers.length),
      rowCountHint: Math.max(1, s.rows.length + 1),
      cells,
      styles: {},
    };
  });
  return JSON.stringify({ ...base, revision, sheets: uiSheets });
}

function applySingleBatchOp(
  sheets: SheetWorksheetData[],
  op: SheetBatchOperation
): { ok: true; changedCells: number } | MutationFailure {
  const sheet = sheets.find((s) => s.sheetName === op.sheetName);
  if (!sheet) return { ok: false, status: 404, code: 'WORKSHEET_NOT_FOUND', error: `Worksheet '${op.sheetName}' not found.` };
  if (!Array.isArray(op.values) || op.values.length > MAX_ROWS_PER_MUTATION) {
    return { ok: false, status: 400, code: 'BATCH_TOO_LARGE', error: `Max ${MAX_ROWS_PER_MUTATION} rows per operation.` };
  }
  let cellCount = 0;
  for (const r of op.values) {
    if (!Array.isArray(r)) return { ok: false, status: 400, code: 'INVALID_VALUES', error: 'Each row must be an array.' };
    cellCount += r.length;
  }
  if (cellCount > MAX_CELLS_PER_MUTATION) {
    return { ok: false, status: 400, code: 'CELL_LIMIT_EXCEEDED', error: `Max ${MAX_CELLS_PER_MUTATION} cells per operation.` };
  }
  if (op.op === 'append_rows') {
    for (const r of op.values) {
      sheet.rows.push(sheet.headers.map((_, idx) => normalizeCellValue(r[idx] ?? '')));
    }
    return { ok: true, changedCells: cellCount };
  }
  if (!op.range) return { ok: false, status: 400, code: 'RANGE_REQUIRED', error: `Operation '${op.op}' requires A1 range.` };
  const parsed = parseA1Range(op.range);
  if (!parsed.ok) return { ok: false, status: 400, code: parsed.reason, error: `Invalid A1 range: ${op.range}` };
  let changed = 0;
  for (let rOff = 0; rOff < op.values.length; rOff += 1) {
    const targetRow = parsed.range.startRow + rOff;
    const incoming = op.values[rOff];
    if (targetRow === 1) {
      for (let cOff = 0; cOff < incoming.length; cOff += 1) {
        sheet.headers[parsed.range.startCol + cOff] = String(normalizeCellValue(incoming[cOff]));
        changed += 1;
      }
      continue;
    }
    const idx = targetRow - 2;
    while (sheet.rows.length <= idx) sheet.rows.push(sheet.headers.map(() => ''));
    for (let cOff = 0; cOff < incoming.length; cOff += 1) {
      const col = parsed.range.startCol + cOff;
      if (col >= sheet.headers.length) continue;
      sheet.rows[idx][col] = normalizeCellValue(incoming[cOff]);
      changed += 1;
    }
  }
  return { ok: true, changedCells: changed };
}

// ---- Wrapper for In-Memory Test/Demo Repository ----
export class MemoryAsyncVinaSheetRepository implements AsyncVinaSheetRepository {
  readonly kind = 'memory_isolated' as const;
  private readonly inner: VinaSheetDataRepository;

  constructor(inner: VinaSheetDataRepository) {
    this.inner = inner;
  }

  async listWorkbooks(workspaceId: string, allowedWorkbookIds?: readonly string[]) {
    return this.inner.listWorkbooks(workspaceId, allowedWorkbookIds);
  }

  async getWorkbook(workspaceId: string, workbookId: string) {
    return this.inner.getWorkbook(workspaceId, workbookId);
  }

  async readRange(params: { workspaceId: string; workbookId: string; sheetName: string; range?: string }) {
    return this.inner.readRange(params);
  }

  async executeBatch(params: Parameters<AsyncVinaSheetRepository['executeBatch']>[0]) {
    return this.inner.executeBatch(params);
  }
}

// ---- Durable Firestore REST Repository (Canonical `documents` Collection on Named DB) ----
export class FirestoreVinaSheetDataRepository implements AsyncVinaSheetRepository {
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

  private async headers(): Promise<Record<string, string>> {
    const token = await this.getAccessToken();
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  private async getRawDoc(docPath: string): Promise<{ data: Record<string, unknown>; updateTime?: string; docId: string } | null> {
    const res = await this.fetchImpl(`${this.restBase}/${docPath}`, {
      method: 'GET',
      headers: await this.headers(),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`FIRESTORE_READ_HTTP_${res.status}`);
    const json = (await res.json()) as { name?: string; fields?: Record<string, FsValue>; updateTime?: string };
    return decodeFirestoreDoc<Record<string, unknown>>(json);
  }

  private toWorkbookRecord(
    docId: string,
    raw: CanonicalFirestoreDocument,
    history: SheetRevisionHistoryEntry[]
  ): SheetWorkbookRecord {
    return {
      workbookId: docId,
      workspaceId: String(raw.workspaceId || ''),
      title: String(raw.title || docId),
      ownerUid: String(raw.ownerId || raw.ownerUid || ''),
      sourceSystem: raw.sourceSystem === 'google_sheets_parallel' ? 'google_sheets_parallel' : 'vinasheet',
      revision: Number(raw.revision ?? 1),
      updatedAtMs: Number(raw.updatedAtMs ?? 0),
      sheets: extractWorksheetsFromCanonicalDoc(raw),
      history,
    };
  }

  async listWorkbooks(workspaceId: string, allowedWorkbookIds?: readonly string[]) {
    const res = await this.fetchImpl(`${this.restBase}:runQuery`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'documents' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                { fieldFilter: { field: { fieldPath: 'type' }, op: 'EQUAL', value: { stringValue: 'excel' } } },
                { fieldFilter: { field: { fieldPath: 'workspaceId' }, op: 'EQUAL', value: { stringValue: workspaceId } } },
              ],
            },
          },
          limit: 100,
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`FIRESTORE_QUERY_HTTP_${res.status}`);
    const rows = (await res.json()) as Array<{ document?: { name?: string; fields?: Record<string, FsValue>; updateTime?: string } }>;
    const allowSet =
      allowedWorkbookIds && allowedWorkbookIds.length > 0 ? new Set(allowedWorkbookIds) : null;
    const out = [];
    for (const r of rows) {
      if (!r.document) continue;
      const decoded = decodeFirestoreDoc<CanonicalFirestoreDocument>(r.document);
      if (allowSet && !allowSet.has(decoded.docId)) continue;
      const sheets = extractWorksheetsFromCanonicalDoc(decoded.data);
      out.push({
        workbookId: decoded.docId,
        workspaceId: String(decoded.data.workspaceId || workspaceId),
        title: String(decoded.data.title || decoded.docId),
        revision: Number(decoded.data.revision ?? 1),
        sourceSystem: (decoded.data.sourceSystem === 'google_sheets_parallel'
          ? 'google_sheets_parallel'
          : 'vinasheet') as SheetWorkbookRecord['sourceSystem'],
        updatedAtMs: Number(decoded.data.updatedAtMs ?? 0),
        worksheets: sheets.map((s) => ({
          sheetId: s.sheetId,
          sheetName: s.sheetName,
          headers: [...s.headers],
          rowCount: s.rows.length,
        })),
      });
    }
    return out;
  }

  private async fetchHistory(workbookId: string): Promise<SheetRevisionHistoryEntry[]> {
    const res = await this.fetchImpl(`${this.restBase}/documents/${encodeURIComponent(workbookId)}/revisions`, {
      method: 'GET',
      headers: await this.headers(),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404 || !res.ok) return [];
    const json = (await res.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, FsValue>; updateTime?: string }>;
    };
    const entries = (json.documents || []).map((d) => decodeFirestoreDoc<SheetRevisionHistoryEntry>(d).data);
    entries.sort((a, b) => Number(b.revision || 0) - Number(a.revision || 0));
    return entries.slice(0, 100);
  }

  async getWorkbook(workspaceId: string, workbookId: string): Promise<SheetWorkbookRecord | null> {
    if (!/^[a-zA-Z0-9_-]{1,120}$/.test(workbookId)) return null;
    const raw = await this.getRawDoc(`documents/${encodeURIComponent(workbookId)}`);
    if (!raw) return null;
    const doc = raw.data as CanonicalFirestoreDocument;
    if (String(doc.workspaceId || '') !== workspaceId) return null;
    const history = await this.fetchHistory(workbookId);
    return this.toWorkbookRecord(workbookId, doc, history);
  }

  async readRange(params: {
    workspaceId: string;
    workbookId: string;
    sheetName: string;
    range?: string;
  }): Promise<{ ok: true; revision: number; range: string; headers: string[]; values: SheetCellValue[][] } | MutationFailure> {
    const wb = await this.getWorkbook(params.workspaceId, params.workbookId);
    if (!wb) return { ok: false, status: 404, code: 'WORKBOOK_NOT_FOUND', error: 'Workbook not found in workspace.' };
    const sheet = wb.sheets.find((s) => s.sheetName === params.sheetName);
    if (!sheet) return { ok: false, status: 404, code: 'WORKSHEET_NOT_FOUND', error: `Worksheet '${params.sheetName}' not found.` };
    if (!params.range) {
      return {
        ok: true,
        revision: wb.revision,
        range: `A1:${indexToColLetters(Math.max(0, sheet.headers.length - 1))}${sheet.rows.length + 1}`,
        headers: [...sheet.headers],
        values: [sheet.headers.slice(), ...sheet.rows.map((r) => r.slice())],
      };
    }
    const parsed = parseA1Range(params.range);
    if (!parsed.ok) return { ok: false, status: 400, code: parsed.reason, error: `Invalid A1 range: ${params.range}` };
    const matrix: SheetCellValue[][] = [sheet.headers.slice(), ...sheet.rows];
    const out: SheetCellValue[][] = [];
    for (let r = parsed.range.startRow - 1; r <= parsed.range.endRow - 1; r += 1) {
      const srcRow = matrix[r] || [];
      const rowSlice: SheetCellValue[] = [];
      for (let c = parsed.range.startCol; c <= parsed.range.endCol; c += 1) {
        rowSlice.push(srcRow[c] ?? '');
      }
      out.push(rowSlice);
    }
    return { ok: true, revision: wb.revision, range: params.range, headers: [...sheet.headers], values: out };
  }

  async executeBatch(params: {
    workspaceId: string;
    workbookId: string;
    expectedRevision: number;
    operations: SheetBatchOperation[];
    actor: string;
    appId?: string;
    idempotencyKey?: string;
    operationLabel?: SheetRevisionHistoryEntry['operation'];
    nowMs?: number;
  }): Promise<MutationReceipt | MutationFailure> {
    if (!/^[a-zA-Z0-9_-]{1,120}$/.test(params.workbookId)) {
      return { ok: false, status: 400, code: 'INVALID_WORKBOOK_ID', error: 'Invalid workbookId format.' };
    }
    const idemKey = String(params.idempotencyKey || `auto_${crypto.randomBytes(8).toString('hex')}`).trim();
    const receiptId = hashReceiptId(params.workspaceId, params.workbookId, idemKey);

    // 1. Check durable idempotency receipt in Firestore (survives serverless cold starts!)
    const existingReceiptDoc = await this.getRawDoc(
      `documents/${encodeURIComponent(params.workbookId)}/apiReceipts/${receiptId}`
    );
    if (existingReceiptDoc) {
      return { ...(existingReceiptDoc.data as unknown as MutationReceipt), idempotentReplay: true };
    }

    // 2. Load canonical workbook doc + updateTime precondition token
    const rawDoc = await this.getRawDoc(`documents/${encodeURIComponent(params.workbookId)}`);
    if (!rawDoc) return { ok: false, status: 404, code: 'WORKBOOK_NOT_FOUND', error: 'Workbook not found in workspace.' };
    const canonical = rawDoc.data as CanonicalFirestoreDocument;
    if (String(canonical.workspaceId || '') !== params.workspaceId) {
      return { ok: false, status: 404, code: 'WORKBOOK_NOT_FOUND', error: 'Workbook not found in workspace.' };
    }
    const currentRevision = Number(canonical.revision ?? 1);
    if (params.expectedRevision !== currentRevision) {
      return {
        ok: false,
        status: 409,
        code: 'REVISION_CONFLICT',
        error: `Expected revision ${params.expectedRevision}, actual revision is ${currentRevision}. Reload before retrying.`,
        currentRevision,
      };
    }
    if (!Array.isArray(params.operations) || params.operations.length === 0 || params.operations.length > 50) {
      return { ok: false, status: 400, code: 'INVALID_BATCH', error: 'Provide between 1 and 50 operations.' };
    }

    const sheets = structuredClone(extractWorksheetsFromCanonicalDoc(canonical));
    let totalChanged = 0;
    for (const op of params.operations) {
      const applied = applySingleBatchOp(sheets, op);
      if (!applied.ok) return applied;
      totalChanged += applied.changedCells;
    }

    const nowMs = params.nowMs ?? Date.now();
    const nextRevision = currentRevision + 1;
    const nextSheetsJson = JSON.stringify(sheets);
    const nextContentJson = buildCanonicalCellsPayloadJson(
      canonical.payloadJson || canonical.content,
      sheets,
      nextRevision
    );

    const historyEntry: SheetRevisionHistoryEntry = {
      revision: nextRevision,
      parentRevision: currentRevision,
      operation: params.operationLabel ?? (params.operations.length > 1 ? 'batch' : params.operations[0].op),
      sheetName: params.operations[0].sheetName,
      changedCellsCount: totalChanged,
      actor: params.actor,
      ...(params.appId ? { appId: params.appId } : {}),
      idempotencyKey: idemKey,
      summary: `${params.operations.length} op(s), ${totalChanged} cell(s)`,
      timestampMs: nowMs,
    };

    const receipt: MutationReceipt = {
      ok: true,
      workbookId: params.workbookId,
      revision: nextRevision,
      parentRevision: currentRevision,
      changedCellsCount: totalChanged,
      idempotencyKey: idemKey,
      idempotentReplay: false,
      committedAtMs: nowMs,
    };

    const updatedCanonicalDoc: Record<string, unknown> = {
      ...canonical,
      type: canonical.type || 'excel',
      revision: nextRevision,
      updatedAtMs: nowMs,
      sheetsJson: nextSheetsJson,
      payloadJson: nextContentJson,
      content: nextContentJson,
    };

    const wbDocName = `${this.docRootPath}/documents/${params.workbookId}`;
    const revDocName = `${wbDocName}/revisions/rev_${nextRevision}`;
    const receiptDocName = `${wbDocName}/apiReceipts/${receiptId}`;

    // 3. Atomic Firestore `:commit` with `currentDocument.updateTime` precondition
    const commitRes = await this.fetchImpl(`${this.restBase}:commit`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify({
        writes: [
          {
            update: { name: wbDocName, fields: encodeFirestoreFields(updatedCanonicalDoc) },
            ...(rawDoc.updateTime ? { currentDocument: { updateTime: rawDoc.updateTime } } : {}),
          },
          {
            update: { name: revDocName, fields: encodeFirestoreFields(historyEntry as unknown as Record<string, unknown>) },
          },
          {
            update: { name: receiptDocName, fields: encodeFirestoreFields(receipt as unknown as Record<string, unknown>) },
            currentDocument: { exists: false },
          },
        ],
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (commitRes.status === 409 || commitRes.status === 412 || commitRes.status === 400) {
      // Check if lost race was actually our own idempotent replay
      const retryReceipt = await this.getRawDoc(
        `documents/${encodeURIComponent(params.workbookId)}/apiReceipts/${receiptId}`
      );
      if (retryReceipt) {
        return { ...(retryReceipt.data as unknown as MutationReceipt), idempotentReplay: true };
      }
      const latest = await this.getRawDoc(`documents/${encodeURIComponent(params.workbookId)}`);
      const latestRev = Number((latest?.data as CanonicalFirestoreDocument | undefined)?.revision ?? currentRevision);
      return {
        ok: false,
        status: 409,
        code: 'REVISION_CONFLICT',
        error: `Concurrent modification detected. Latest revision is ${latestRev}. Reload before retrying.`,
        currentRevision: latestRev,
      };
    }
    if (!commitRes.ok) {
      throw new Error(`FIRESTORE_COMMIT_HTTP_${commitRes.status}`);
    }
    return receipt;
  }
}

// ---- Strictly Fail-Closed Runtime Repository Resolver ----
const demoOnlyMemoryRepo = new MemoryAsyncVinaSheetRepository(
  new VinaSheetDataRepository([DEFAULT_SOCIVI_CONTRACT_WORKBOOK])
);

export interface VinaSheetRepoResolution {
  ok: boolean;
  repo: AsyncVinaSheetRepository | null;
  mode: VinaSheetPersistenceMode;
  errorCode?: 'MISSING_PROJECT_ID' | 'MISSING_SERVER_CREDENTIALS';
  noteVi: string;
  noteEn: string;
}

export function resolveRuntimeVinaSheetRepository(options: {
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  overrideRepo?: AsyncVinaSheetRepository;
} = {}): VinaSheetRepoResolution {
  if (options.overrideRepo) {
    return {
      ok: true,
      repo: options.overrideRepo,
      mode: options.overrideRepo.kind === 'firestore_rest' ? 'firestore_durable' : 'test_isolated_memory',
      noteVi: 'Sử dụng repository được tiêm trực tiếp cho kiểm thử.',
      noteEn: 'Using explicitly injected test repository.',
    };
  }

  const env = options.env ?? process.env;
  const demoMode = env.DEMO_MODE === 'true' || env.VITE_DEMO_MODE === 'true';
  const isProd = !demoMode && (env.NODE_ENV === 'production' || Boolean(env.VERCEL));

  if (demoMode) {
    return {
      ok: true,
      repo: demoOnlyMemoryRepo,
      mode: 'demo_isolated_memory',
      noteVi: 'Chế độ Demo cô lập dùng dữ liệu mẫu trong bộ nhớ (không chạm Firestore production).',
      noteEn: 'Isolated DEMO_MODE uses in-memory template workbook (never touches production Firestore).',
    };
  }

  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  const databaseId = resolveFirestoreDatabaseId(env);
  const creds = parseServiceAccountFromEnv(env);
  const staticToken = String(env.FIRESTORE_REST_ACCESS_TOKEN || '').trim();

  if (projectId && (creds || staticToken)) {
    const repo = new FirestoreVinaSheetDataRepository({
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
      noteVi: `Đã kết nối Firestore Named DB (${databaseId}) bền vững.`,
      noteEn: `Connected to durable Firestore Named DB (${databaseId}).`,
    };
  }

  if (!isProd && env.NODE_ENV === 'test') {
    return {
      ok: true,
      repo: demoOnlyMemoryRepo,
      mode: 'test_isolated_memory',
      noteVi: 'Môi trường unit test cô lập dùng bộ nhớ tạm.',
      noteEn: 'Isolated unit test environment uses memory store.',
    };
  }

  // Strictly FAIL CLOSED in production — NEVER fall back silently to memory or DEFAULT_SOCIVI_CONTRACT_WORKBOOK!
  const errorCode = !projectId ? 'MISSING_PROJECT_ID' : 'MISSING_SERVER_CREDENTIALS';
  return {
    ok: false,
    repo: null,
    mode: 'unavailable',
    errorCode,
    noteVi:
      'Production KHÔNG cho phép lưu trữ VinaSheet Data API trong bộ nhớ tạm. Thiếu FIREBASE_PROJECT_ID hoặc thông tin xác thực Firestore server-only.',
    noteEn:
      'Production forbids in-memory VinaSheet Data API fallback. Missing FIREBASE_PROJECT_ID or server-only Firestore credentials.',
  };
}
