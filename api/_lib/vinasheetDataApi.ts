/**
 * VinaOffice AI V4.9.1 — VinaSheet Data API V1.0 (Core Engine)
 *
 * Pure Node 22/24 ESM compatible (no extra dependencies, no constructor param properties).
 * Capabilities:
 *  - Workbook & worksheet registry isolated by workspaceId.
 *  - Read, write, append rows, update range (A1 notation), and atomic batch operations.
 *  - Search & safe structured filtering (zero eval, zero dynamic RegExp).
 *  - RFC-4180 CSV import (with dry-run preview) & formula-injection-safe CSV export.
 *  - XLSX-compatible structured roundtrip contract (binary .xlsx rendering stays in safeXlsxAdapter.ts).
 *  - Controlled two-way sync planner with explicit conflict resolution (dry-run default).
 *  - Revision & change history + optimistic concurrency lock (409 REVISION_CONFLICT).
 *  - Idempotency key deduplication & honest persistence note (isolated in-memory store until
 *    owner approves Firestore server-side persistence cutover — never mutates existing user data).
 */

import crypto from 'node:crypto';

export type SheetCellValue = string | number | boolean | null;

export interface SheetWorksheetData {
  sheetId: string;
  sheetName: string;
  headers: string[];
  /** 2D rows excluding header row (row index 0 maps to spreadsheet row 2). */
  rows: SheetCellValue[][];
}

export interface SheetRevisionHistoryEntry {
  revision: number;
  parentRevision: number;
  operation: 'init' | 'write_range' | 'append_rows' | 'update_range' | 'batch' | 'csv_import';
  sheetName: string;
  changedCellsCount: number;
  actor: string;
  appId?: string;
  idempotencyKey: string;
  summary: string;
  timestampMs: number;
}

export interface SheetWorkbookRecord {
  workbookId: string;
  workspaceId: string;
  title: string;
  ownerUid: string;
  sourceSystem: 'vinasheet' | 'google_sheets_parallel';
  revision: number;
  updatedAtMs: number;
  sheets: SheetWorksheetData[];
  history: SheetRevisionHistoryEntry[];
}

export interface SheetFilterPredicate {
  column: string;
  operator: 'equals' | 'contains' | 'not_equals' | 'gt' | 'lt' | 'in';
  value: string | number | boolean | Array<string | number>;
}

export interface SheetBatchOperation {
  op: 'write_range' | 'append_rows' | 'update_range';
  sheetName: string;
  range?: string;
  values: SheetCellValue[][];
}

export interface SheetSyncConflictPolicy {
  mode: 'prefer_vinasheet' | 'prefer_source' | 'manual_review';
}

export interface SheetTwoWaySyncPlan {
  workbookId: string;
  sheetName: string;
  keyColumn: string;
  sourceSystem: 'google_sheets' | 'socivi' | 'external_api';
  dryRun: true;
  policy: SheetSyncConflictPolicy['mode'];
  added: Array<Record<string, SheetCellValue>>;
  updated: Array<{
    key: string;
    diffs: Array<{ column: string; vinasheetValue: SheetCellValue; sourceValue: SheetCellValue; resolution: string }>;
  }>;
  removedInSource: Array<{ key: string; record: Record<string, SheetCellValue> }>;
  unchangedCount: number;
  conflictCount: number;
}

export const MAX_ROWS_PER_MUTATION = 500;
export const MAX_CELLS_PER_MUTATION = 5000;

// ---- A1 Range Parser (e.g. A1:D10, B2, C3:C20) ----
export function colLettersToIndex(letters: string): number {
  let idx = 0;
  const up = letters.toUpperCase();
  for (let i = 0; i < up.length; i += 1) {
    const code = up.charCodeAt(i);
    if (code < 65 || code > 90) return -1;
    idx = idx * 26 + (code - 64);
  }
  return idx - 1;
}

export function indexToColLetters(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out || 'A';
}

export interface ParsedA1Range {
  startCol: number;
  startRow: number; // 1-indexed spreadsheet row (row 1 = headers)
  endCol: number;
  endRow: number;
}

export function parseA1Range(rangeStr: string): { ok: true; range: ParsedA1Range } | { ok: false; reason: string } {
  const cleaned = String(rangeStr || '').trim().replace(/\$/g, '');
  const m = cleaned.match(/^([A-Za-z]+)(\d+)(?::([A-Za-z]+)(\d+))?$/);
  if (!m) return { ok: false, reason: 'INVALID_A1_RANGE' };
  const c1 = colLettersToIndex(m[1]);
  const r1 = Number(m[2]);
  const c2 = m[3] ? colLettersToIndex(m[3]) : c1;
  const r2 = m[4] ? Number(m[4]) : r1;
  if (c1 < 0 || c2 < 0 || r1 < 1 || r2 < 1 || c2 < c1 || r2 < r1) {
    return { ok: false, reason: 'INVALID_RANGE_BOUNDS' };
  }
  if (c2 > 200 || r2 > 100_000) {
    return { ok: false, reason: 'RANGE_OUT_OF_BOUNDS' };
  }
  return { ok: true, range: { startCol: c1, startRow: r1, endCol: c2, endRow: r2 } };
}

function normalizeCellValue(val: unknown): SheetCellValue {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? val : '';
  if (typeof val === 'boolean') return val;
  return String(val).slice(0, 4000);
}

// ---- RFC-4180 CSV Import & Formula-Safe CSV Export ----
export function neutralizeCsvFormula(raw: SheetCellValue): string {
  const s = raw === null || raw === undefined ? '' : String(raw);
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

export function exportSheetToSafeCsv(sheet: SheetWorksheetData, includeBom = true): string {
  const escape = (val: string) =>
    /[",\r\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
  const lines: string[] = [sheet.headers.map((h) => escape(neutralizeCsvFormula(h))).join(',')];
  for (const row of sheet.rows) {
    const cells: string[] = [];
    for (let c = 0; c < sheet.headers.length; c += 1) {
      cells.push(escape(neutralizeCsvFormula(row[c] ?? '')));
    }
    lines.push(cells.join(','));
  }
  return (includeBom ? '\uFEFF' : '') + lines.join('\r\n');
}

export function parseRfc4180Csv(input: string): { ok: true; headers: string[]; rows: SheetCellValue[][] } | { ok: false; error: string } {
  const text = String(input || '').replace(/^\uFEFF/, '');
  if (!text.trim()) return { ok: false, error: 'EMPTY_CSV' };
  if (text.length > 4_000_000) return { ok: false, error: 'CSV_TOO_LARGE' };

  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      if (cell.length > 0) return { ok: false, error: 'MALFORMED_CSV_QUOTE' };
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(cell);
      matrix.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (inQuotes) return { ok: false, error: 'UNCLOSED_CSV_QUOTE' };
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    matrix.push(row);
  }
  const nonEmpty = matrix.filter((r) => r.some((v) => v !== ''));
  if (nonEmpty.length === 0) return { ok: false, error: 'EMPTY_CSV' };
  const headers = nonEmpty[0].map((h, idx) => h.trim() || `Col_${indexToColLetters(idx)}`);
  const rows = nonEmpty.slice(1).map((r) => headers.map((_, idx) => normalizeCellValue(r[idx] ?? '')));
  if (rows.length > MAX_ROWS_PER_MUTATION) {
    return { ok: false, error: `CSV_ROW_LIMIT_EXCEEDED:${MAX_ROWS_PER_MUTATION}` };
  }
  return { ok: true, headers, rows };
}

// ---- Structured XLSX-Compatible Roundtrip Contract ----
export interface XlsxRoundtripContract {
  apiVersion: 'v1';
  format: 'vinasheet_xlsx_json_v1';
  workbookId: string;
  title: string;
  revision: number;
  sheets: Array<{
    sheetName: string;
    headers: string[];
    rowCount: number;
    rows: SheetCellValue[][];
  }>;
  clientBinaryAdapter: 'src/utils/safeXlsxAdapter.ts';
}

export function buildXlsxRoundtripContract(wb: SheetWorkbookRecord): XlsxRoundtripContract {
  return {
    apiVersion: 'v1',
    format: 'vinasheet_xlsx_json_v1',
    workbookId: wb.workbookId,
    title: wb.title,
    revision: wb.revision,
    sheets: wb.sheets.map((s) => ({
      sheetName: s.sheetName,
      headers: [...s.headers],
      rowCount: s.rows.length,
      rows: s.rows.map((r) => [...r]),
    })),
    clientBinaryAdapter: 'src/utils/safeXlsxAdapter.ts',
  };
}

// ---- Helper: Convert rows <-> keyed objects ----
export function sheetRowsToObjects(sheet: SheetWorksheetData): Array<Record<string, SheetCellValue>> {
  return sheet.rows.map((r) => {
    const obj: Record<string, SheetCellValue> = {};
    sheet.headers.forEach((h, i) => {
      obj[h] = r[i] ?? '';
    });
    return obj;
  });
}

// ---- Search & Safe Filter ----
export function searchAndFilterSheet(params: {
  sheet: SheetWorksheetData;
  search?: string;
  filters?: SheetFilterPredicate[];
  limit?: number;
  offset?: number;
}): {
  headers: string[];
  totalMatched: number;
  returnedCount: number;
  rows: Array<{ rowNumber: number; values: Record<string, SheetCellValue> }>;
} {
  const needle = String(params.search || '').trim().toLowerCase();
  const filters = Array.isArray(params.filters) ? params.filters.slice(0, 12) : [];
  const limit = Math.min(200, Math.max(1, Math.floor(params.limit ?? 50)));
  const offset = Math.max(0, Math.floor(params.offset ?? 0));

  const matched: Array<{ rowNumber: number; values: Record<string, SheetCellValue> }> = [];
  for (let i = 0; i < params.sheet.rows.length; i += 1) {
    const rawRow = params.sheet.rows[i];
    const values: Record<string, SheetCellValue> = {};
    params.sheet.headers.forEach((h, c) => {
      values[h] = rawRow[c] ?? '';
    });

    if (needle) {
      const hit = Object.values(values).some((v) => String(v ?? '').toLowerCase().includes(needle));
      if (!hit) continue;
    }

    let passesAll = true;
    for (const f of filters) {
      const actual = values[f.column];
      const actualStr = String(actual ?? '').toLowerCase();
      if (f.operator === 'equals') {
        if (actualStr !== String(f.value ?? '').toLowerCase()) {
          passesAll = false;
          break;
        }
      } else if (f.operator === 'not_equals') {
        if (actualStr === String(f.value ?? '').toLowerCase()) {
          passesAll = false;
          break;
        }
      } else if (f.operator === 'contains') {
        if (!actualStr.includes(String(f.value ?? '').toLowerCase())) {
          passesAll = false;
          break;
        }
      } else if (f.operator === 'in') {
        const list = Array.isArray(f.value) ? f.value.map((x) => String(x).toLowerCase()) : [];
        if (!list.includes(actualStr)) {
          passesAll = false;
          break;
        }
      } else if (f.operator === 'gt' || f.operator === 'lt') {
        const aNum = Number(actual);
        const bNum = Number(f.value);
        if (!Number.isFinite(aNum) || !Number.isFinite(bNum)) {
          passesAll = false;
          break;
        }
        if (f.operator === 'gt' ? !(aNum > bNum) : !(aNum < bNum)) {
          passesAll = false;
          break;
        }
      }
    }

    if (passesAll) {
      matched.push({ rowNumber: i + 2, values });
    }
  }

  const sliced = matched.slice(offset, offset + limit);
  return {
    headers: [...params.sheet.headers],
    totalMatched: matched.length,
    returnedCount: sliced.length,
    rows: sliced,
  };
}

// ---- Controlled Two-Way Sync Planner (Dry-Run Preview Default) ----
export function planControlledTwoWaySync(params: {
  workbookId: string;
  sheet: SheetWorksheetData;
  keyColumn: string;
  sourceSystem: 'google_sheets' | 'socivi' | 'external_api';
  incomingRows: Array<Record<string, unknown>>;
  policy?: SheetSyncConflictPolicy['mode'];
}): { ok: true; plan: SheetTwoWaySyncPlan } | { ok: false; error: string } {
  if (!params.sheet.headers.includes(params.keyColumn)) {
    return { ok: false, error: `UNKNOWN_KEY_COLUMN:${params.keyColumn}` };
  }
  const policy: SheetSyncConflictPolicy['mode'] = params.policy ?? 'manual_review';
  const currentObjs = sheetRowsToObjects(params.sheet);
  const currentByKey = new Map<string, Record<string, SheetCellValue>>();
  for (const row of currentObjs) {
    const key = String(row[params.keyColumn] ?? '').trim();
    if (key) currentByKey.set(key, row);
  }

  const seenSourceKeys = new Set<string>();
  const added: Array<Record<string, SheetCellValue>> = [];
  const updated: SheetTwoWaySyncPlan['updated'] = [];
  let unchangedCount = 0;
  let conflictCount = 0;

  for (const raw of params.incomingRows.slice(0, MAX_ROWS_PER_MUTATION)) {
    const key = String(raw[params.keyColumn] ?? '').trim();
    if (!key) continue;
    seenSourceKeys.add(key);

    const normalizedIncoming: Record<string, SheetCellValue> = {};
    for (const h of params.sheet.headers) {
      normalizedIncoming[h] = h in raw ? normalizeCellValue(raw[h]) : '';
    }

    const existing = currentByKey.get(key);
    if (!existing) {
      added.push(normalizedIncoming);
      continue;
    }
    const diffs: SheetTwoWaySyncPlan['updated'][number]['diffs'] = [];
    for (const h of params.sheet.headers) {
      if (h === params.keyColumn || !(h in raw)) continue;
      const before = existing[h] ?? '';
      const after = normalizedIncoming[h] ?? '';
      if (String(before) !== String(after)) {
        const resolution =
          policy === 'prefer_source'
            ? 'use_source'
            : policy === 'prefer_vinasheet'
              ? 'keep_vinasheet'
              : 'manual_review_required';
        if (resolution === 'manual_review_required') conflictCount += 1;
        diffs.push({ column: h, vinasheetValue: before, sourceValue: after, resolution });
      }
    }
    if (diffs.length > 0) updated.push({ key, diffs });
    else unchangedCount += 1;
  }

  const removedInSource: SheetTwoWaySyncPlan['removedInSource'] = [];
  for (const [key, record] of currentByKey.entries()) {
    if (!seenSourceKeys.has(key)) {
      removedInSource.push({ key, record });
    }
  }

  return {
    ok: true,
    plan: {
      workbookId: params.workbookId,
      sheetName: params.sheet.sheetName,
      keyColumn: params.keyColumn,
      sourceSystem: params.sourceSystem,
      dryRun: true,
      policy,
      added,
      updated,
      removedInSource,
      unchangedCount,
      conflictCount,
    },
  };
}

// ---- Range Read & Atomic Mutation Engine (In-Memory Isolated Store) ----
export interface MutationReceipt {
  ok: true;
  workbookId: string;
  revision: number;
  parentRevision: number;
  changedCellsCount: number;
  idempotencyKey: string;
  idempotentReplay: boolean;
  committedAtMs: number;
}

export type MutationFailure = {
  ok: false;
  status: number;
  code: string;
  error: string;
  currentRevision?: number;
};

export class VinaSheetDataRepository {
  private readonly workbooks = new Map<string, SheetWorkbookRecord>();
  private readonly receiptsByKey = new Map<string, MutationReceipt>();

  constructor(seedWorkbooks?: SheetWorkbookRecord[]) {
    if (seedWorkbooks) {
      for (const wb of seedWorkbooks) this.workbooks.set(wb.workbookId, structuredClone(wb));
    }
  }

  upsertWorkbook(wb: SheetWorkbookRecord): void {
    this.workbooks.set(wb.workbookId, structuredClone(wb));
  }

  listWorkbooks(workspaceId: string, allowedWorkbookIds?: readonly string[]): Array<{
    workbookId: string;
    workspaceId: string;
    title: string;
    revision: number;
    sourceSystem: SheetWorkbookRecord['sourceSystem'];
    updatedAtMs: number;
    worksheets: Array<{ sheetId: string; sheetName: string; headers: string[]; rowCount: number }>;
  }> {
    const out: Array<{
      workbookId: string;
      workspaceId: string;
      title: string;
      revision: number;
      sourceSystem: SheetWorkbookRecord['sourceSystem'];
      updatedAtMs: number;
      worksheets: Array<{ sheetId: string; sheetName: string; headers: string[]; rowCount: number }>;
    }> = [];
    for (const wb of this.workbooks.values()) {
      if (wb.workspaceId !== workspaceId) continue;
      if (allowedWorkbookIds && allowedWorkbookIds.length > 0 && !allowedWorkbookIds.includes(wb.workbookId)) {
        continue;
      }
      out.push({
        workbookId: wb.workbookId,
        workspaceId: wb.workspaceId,
        title: wb.title,
        revision: wb.revision,
        sourceSystem: wb.sourceSystem,
        updatedAtMs: wb.updatedAtMs,
        worksheets: wb.sheets.map((s) => ({
          sheetId: s.sheetId,
          sheetName: s.sheetName,
          headers: [...s.headers],
          rowCount: s.rows.length,
        })),
      });
    }
    return out;
  }

  getWorkbook(workspaceId: string, workbookId: string): SheetWorkbookRecord | null {
    const wb = this.workbooks.get(workbookId);
    if (!wb || wb.workspaceId !== workspaceId) return null;
    return wb;
  }

  readRange(params: {
    workspaceId: string;
    workbookId: string;
    sheetName: string;
    range?: string;
  }): { ok: true; revision: number; range: string; headers: string[]; values: SheetCellValue[][] } | MutationFailure {
    const wb = this.getWorkbook(params.workspaceId, params.workbookId);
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
    const { startCol, startRow, endCol, endRow } = parsed.range;
    const matrix: SheetCellValue[][] = [sheet.headers.slice(), ...sheet.rows];
    const out: SheetCellValue[][] = [];
    for (let r = startRow - 1; r <= endRow - 1; r += 1) {
      const srcRow = matrix[r] || [];
      const rowSlice: SheetCellValue[] = [];
      for (let c = startCol; c <= endCol; c += 1) {
        rowSlice.push(srcRow[c] ?? '');
      }
      out.push(rowSlice);
    }
    return { ok: true, revision: wb.revision, range: params.range, headers: [...sheet.headers], values: out };
  }

  private applySingleOp(
    wb: SheetWorkbookRecord,
    op: SheetBatchOperation
  ): { ok: true; changedCells: number } | MutationFailure {
    const sheet = wb.sheets.find((s) => s.sheetName === op.sheetName);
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
        const padded = sheet.headers.map((_, idx) => normalizeCellValue(r[idx] ?? ''));
        sheet.rows.push(padded);
      }
      return { ok: true, changedCells: cellCount };
    }

    if (!op.range) {
      return { ok: false, status: 400, code: 'RANGE_REQUIRED', error: `Operation '${op.op}' requires A1 range.` };
    }
    const parsed = parseA1Range(op.range);
    if (!parsed.ok) return { ok: false, status: 400, code: parsed.reason, error: `Invalid A1 range: ${op.range}` };
    const { startCol, startRow } = parsed.range;
    let changed = 0;

    for (let rOff = 0; rOff < op.values.length; rOff += 1) {
      const targetSheetRow = startRow + rOff; // 1-indexed (1=header, 2+=data row 0)
      const incomingRow = op.values[rOff];
      if (targetSheetRow === 1) {
        for (let cOff = 0; cOff < incomingRow.length; cOff += 1) {
          sheet.headers[startCol + cOff] = String(normalizeCellValue(incomingRow[cOff]));
          changed += 1;
        }
        continue;
      }
      const dataIdx = targetSheetRow - 2;
      while (sheet.rows.length <= dataIdx) {
        sheet.rows.push(sheet.headers.map(() => ''));
      }
      for (let cOff = 0; cOff < incomingRow.length; cOff += 1) {
        const colIdx = startCol + cOff;
        if (colIdx >= sheet.headers.length) continue;
        sheet.rows[dataIdx][colIdx] = normalizeCellValue(incomingRow[cOff]);
        changed += 1;
      }
    }
    return { ok: true, changedCells: changed };
  }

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
  }): MutationReceipt | MutationFailure {
    const idemKey = String(params.idempotencyKey || `auto_${crypto.randomBytes(8).toString('hex')}`).trim();
    const scopedIdem = `${params.workspaceId}:${params.workbookId}:${idemKey}`;
    const existingReceipt = this.receiptsByKey.get(scopedIdem);
    if (existingReceipt) {
      return { ...existingReceipt, idempotentReplay: true };
    }

    const wb = this.getWorkbook(params.workspaceId, params.workbookId);
    if (!wb) return { ok: false, status: 404, code: 'WORKBOOK_NOT_FOUND', error: 'Workbook not found in workspace.' };

    if (params.expectedRevision !== wb.revision) {
      return {
        ok: false,
        status: 409,
        code: 'REVISION_CONFLICT',
        error: `Expected revision ${params.expectedRevision}, actual revision is ${wb.revision}. Reload before retrying.`,
        currentRevision: wb.revision,
      };
    }

    if (!Array.isArray(params.operations) || params.operations.length === 0 || params.operations.length > 50) {
      return { ok: false, status: 400, code: 'INVALID_BATCH', error: 'Provide between 1 and 50 operations.' };
    }

    // Atomic stage on clone before committing
    const staged = structuredClone(wb);
    let totalChanged = 0;
    for (const op of params.operations) {
      const res = this.applySingleOp(staged, op);
      if (!res.ok) return res;
      totalChanged += res.changedCells;
    }

    const nowMs = params.nowMs ?? Date.now();
    const parentRevision = staged.revision;
    staged.revision = parentRevision + 1;
    staged.updatedAtMs = nowMs;
    staged.history.unshift({
      revision: staged.revision,
      parentRevision,
      operation: params.operationLabel ?? (params.operations.length > 1 ? 'batch' : params.operations[0].op),
      sheetName: params.operations[0].sheetName,
      changedCellsCount: totalChanged,
      actor: params.actor,
      appId: params.appId,
      idempotencyKey: idemKey,
      summary: `${params.operations.length} op(s), ${totalChanged} cell(s)`,
      timestampMs: nowMs,
    });
    if (staged.history.length > 100) staged.history.length = 100;

    this.workbooks.set(wb.workbookId, staged);
    const receipt: MutationReceipt = {
      ok: true,
      workbookId: wb.workbookId,
      revision: staged.revision,
      parentRevision,
      changedCellsCount: totalChanged,
      idempotencyKey: idemKey,
      idempotentReplay: false,
      committedAtMs: nowMs,
    };
    this.receiptsByKey.set(scopedIdem, receipt);
    return receipt;
  }
}

// ---- Isolated Runtime Seed (SOCIVI Coexistence Contract Sample — Explicitly Labeled Non-Production) ----
export const DEFAULT_SOCIVI_CONTRACT_WORKBOOK: SheetWorkbookRecord = {
  workbookId: 'wb_socivi_master_v1',
  workspaceId: 'ws_socivi',
  title: 'SOCIVI Social Master Data (Contract Template v1)',
  ownerUid: 'system_contract_template',
  sourceSystem: 'google_sheets_parallel',
  revision: 1,
  updatedAtMs: 1_735_689_600_000,
  sheets: [
    {
      sheetId: 'sh_master',
      sheetName: 'Content_Master',
      headers: [
        'postId',
        'fanpageId',
        'campaignId',
        'title',
        'captionVi',
        'mediaUrl1',
        'scheduledDate',
        'scheduledTime',
        'timezone',
        'status',
        'approval',
        'lastError',
      ],
      rows: [
        [
          'SC-DEMO-001',
          'fp_vinaoffice_vn',
          'CMP_Q1',
          'Ra mắt VinaSheet Data API (Mẫu hợp đồng)',
          'Đồng bộ bảng tính hai chiều có kiểm soát với Google Sheets song song.',
          'https://example.org/assets/demo-card-4x5.png',
          '2027-01-10',
          '09:00',
          'Asia/Ho_Chi_Minh',
          'DRAFT',
          'PENDING',
          '',
        ],
      ],
    },
    {
      sheetId: 'sh_fanpages',
      sheetName: 'Fanpages',
      headers: ['fanpageId', 'pageName', 'platform', 'handle', 'timezone', 'status', 'autoPublishAllowed'],
      rows: [
        ['fp_vinaoffice_vn', 'VinaOffice Official (Contract)', 'facebook', '@vinaoffice.asia', 'Asia/Ho_Chi_Minh', 'CONTRACT_ONLY', false],
      ],
    },
    {
      sheetId: 'sh_history',
      sheetName: 'Publish_History',
      headers: ['attemptId', 'postId', 'fanpageId', 'attemptedAt', 'result', 'errorCode', 'errorDetail', 'sourceSystem'],
      rows: [],
    },
  ],
  history: [
    {
      revision: 1,
      parentRevision: 0,
      operation: 'init',
      sheetName: 'Content_Master',
      changedCellsCount: 0,
      actor: 'system_contract_template',
      idempotencyKey: 'init_wb_socivi_master_v1',
      summary: 'Initialized SOCIVI contract template workbook (no live customer data).',
      timestampMs: 1_735_689_600_000,
    },
  ],
};

export const runtimeVinaSheetDataRepo = new VinaSheetDataRepository([DEFAULT_SOCIVI_CONTRACT_WORKBOOK]);
