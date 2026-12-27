import JSZip from 'jszip';
import type {
  CellStyle,
  ExcelCellMeta,
  ExcelFidelityWarning,
  ExcelPayload,
  ExcelRichTextRun,
  ExcelSheet,
} from '../types';
import {
  MAX_SPREADSHEET_FILE_BYTES,
  validateZipArchiveSafety,
} from './fileHelpers';

/** Production workbook guardrails: up to 5,000 rows × 50 columns (250,000 cells) without silent truncation. */
export const DEFAULT_MAX_SPREADSHEET_ROWS = 5_000;
export const DEFAULT_MAX_SPREADSHEET_COLS = 50;
export const DEFAULT_MAX_SPREADSHEET_CELLS = 250_000;

export type SpreadsheetErrorCode =
  | 'UNSUPPORTED_FILE'
  | 'FILE_TOO_LARGE'
  | 'MEMORY_LIMIT'
  | 'MALFORMED_WORKBOOK'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'UNSUPPORTED_FEATURE';

export class SpreadsheetImportError extends Error {
  readonly code: SpreadsheetErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: SpreadsheetErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'SpreadsheetImportError';
    this.code = code;
    this.details = details;
  }
}

export interface SpreadsheetProgressEvent {
  phase: 'validating' | 'reading_archive' | 'parsing_sheet' | 'finalizing';
  percent: number;
  sheetName?: string;
  processedRows?: number;
  totalRows?: number;
  messageVi: string;
}

export interface ParsedWorkbookSheetMatrix {
  name: string;
  matrix: unknown[][];
  rowsAsObjects: Record<string, unknown>[];
  rowCount: number;
  colCount: number;
}

export interface ParsedSpreadsheetCell {
  addr: string;
  value: string;
  formula?: string;
  numFmt?: string;
  note?: string;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  bg?: string;
  align?: 'left' | 'center' | 'right';
}

export interface ParsedSpreadsheetWorkbook {
  sheets: ExcelSheet[];
  rawSheets: ParsedWorkbookSheetMatrix[];
  fidelityWarnings: ExcelFidelityWarning[];
  dateSystem: '1900' | '1904';
  metrics: {
    sheetCount: number;
    totalRows: number;
    maxCols: number;
    nonEmptyCells: number;
    formulaCells: number;
    durationMs: number;
  };
}

export interface CsvParseOptions {
  delimiter?: ',' | '\t' | ';' | 'auto';
  preserveEmptyRows?: boolean;
  /** Neutralize spreadsheet formula triggers (=, +, -, @, \t, \r) by marking them as safe forced text. */
  escapeFormulaInjection?: boolean;
  maxRows?: number;
  maxCols?: number;
}

export interface CsvDiagnostic {
  code:
    | 'MALFORMED_CSV_QUOTE'
    | 'INCONSISTENT_COLUMN_COUNT'
    | 'FORMULA_INJECTION_ESCAPED';
  row: number;
  col?: number;
  message: string;
}

export interface CsvDetailedParseResult {
  delimiter: ',' | '\t' | ';';
  hasBom: boolean;
  rows: string[][];
  expectedColumnCount: number;
  diagnostics: CsvDiagnostic[];
  /** Cell keys (0-indexed `r:c`) that were neutralized against formula injection. */
  escapedFormulaCells: Set<string>;
}

export interface ParseSpreadsheetOptions {
  maxRows?: number;
  maxCols?: number;
  maxCells?: number;
  delimiter?: ',' | '\t' | ';' | 'auto';
  preserveEmptyRows?: boolean;
  escapeFormulaInjection?: boolean;
  /** Explicit opt-in only for preview mode; otherwise exceeding limits throws MEMORY_LIMIT. */
  allowTruncateForPreview?: boolean;
  onProgress?: (event: SpreadsheetProgressEvent) => void;
}

type ExcelJsModule = typeof import('exceljs');

const EXCEL_ERROR_TOKENS = new Set([
  '#NULL!',
  '#DIV/0!',
  '#VALUE!',
  '#REF!',
  '#NAME?',
  '#NUM!',
  '#N/A',
  '#SPILL!',
  '#CALC!',
  '#ERROR!',
  '#CYCLE!',
]);

const FORMULA_INJECTION_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Loads ExcelJS dynamically with ESM/CJS default interop so it works cleanly in
 * both Vite browser chunks and Node `tsx --test`.
 */
export async function loadExcelJsModule(): Promise<ExcelJsModule> {
  const mod = (await import('exceljs')) as unknown as ExcelJsModule & { default?: ExcelJsModule };
  if (mod.default && typeof (mod.default as unknown as { Workbook?: unknown }).Workbook === 'function') {
    return mod.default;
  }
  return mod;
}

export function isLegacyBinaryXls(fileName: string, buffer: ArrayBuffer): boolean {
  const ext = fileName.toLowerCase().split('.').pop() || '';
  const bytes = new Uint8Array(buffer.slice(0, 8));
  const isOle2 =
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0;
  return ext === 'xls' || isOle2;
}

export function assertSafeSpreadsheetBuffer(fileName: string, buffer: ArrayBuffer): void {
  const ext = fileName.toLowerCase().split('.').pop() || '';
  if (!buffer || buffer.byteLength === 0) {
    throw new SpreadsheetImportError(
      'MALFORMED_WORKBOOK',
      `Tệp "${fileName}" rỗng hoặc không đọc được dữ liệu.`
    );
  }
  if (buffer.byteLength > MAX_SPREADSHEET_FILE_BYTES) {
    throw new SpreadsheetImportError(
      'FILE_TOO_LARGE',
      `Tệp bảng tính vượt quá giới hạn an toàn ${Math.round(MAX_SPREADSHEET_FILE_BYTES / (1024 * 1024))} MB.`,
      { byteLength: buffer.byteLength, maxBytes: MAX_SPREADSHEET_FILE_BYTES }
    );
  }
  if (isLegacyBinaryXls(fileName, buffer)) {
    throw new SpreadsheetImportError(
      'UNSUPPORTED_FILE',
      'Định dạng nhị phân cũ .xls (BIFF8) không còn được hỗ trợ vì lý do bảo mật. Vui lòng lưu lại dưới dạng .xlsx hoặc .csv rồi nhập lại.'
    );
  }
  if (ext && !['xlsx', 'xlsm', 'csv', 'tsv', 'txt'].includes(ext)) {
    throw new SpreadsheetImportError(
      'UNSUPPORTED_FILE',
      `Định dạng ".${ext}" chưa được hỗ trợ. Vui lòng chọn tệp .xlsx, .csv hoặc .tsv.`
    );
  }
  if (ext === 'xlsm') {
    // Allow reading XML sheets only with explicit macro-dropped warning handled later.
  }
}

export function detectCsvDelimiter(text: string): ',' | '\t' | ';' {
  const clean = text.replace(/^\uFEFF/, '');
  const sampleLines = clean.split(/\r?\n/).slice(0, 12).filter((l) => l.trim().length > 0);
  if (sampleLines.length === 0) return ',';

  const candidates: Array<',' | '\t' | ';'> = [',', ';', '\t'];
  let best: ',' | '\t' | ';' = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    let counts: number[] = [];
    for (const line of sampleLines) {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') i += 1;
          else inQuotes = !inQuotes;
        } else if (!inQuotes && ch === delim) {
          count += 1;
        }
      }
      counts.push(count);
    }
    const nonZero = counts.filter((c) => c > 0);
    if (nonZero.length === 0) continue;
    const avg = nonZero.reduce((a, b) => a + b, 0) / nonZero.length;
    const first = counts[0];
    const consistency = counts.filter((c) => c === first).length / counts.length;
    const score = avg * (0.5 + consistency);
    if (score > bestScore) {
      bestScore = score;
      best = delim;
    }
  }
  return best;
}

/**
 * Checks whether a raw cell text is a potentially dangerous spreadsheet formula trigger
 * for CSV formula injection (DDE / Excel formula execution when opened in external tools).
 */
export function isFormulaInjectionRisk(value: string): boolean {
  if (!value) return false;
  // Allow plain negative numbers like "-123.45" or "+84901234567" only?
  // Wait: treat "=...", "@...", "\t...", "\r..." as always dangerous; "+..." and "-..." if not strictly numeric.
  const first = value[0];
  if (first === '=' || first === '@' || first === '\t' || first === '\r') return true;
  if (first === '+' || first === '-') {
    return !/^[+-]?\d+(\.\d+)?$/.test(value.trim());
  }
  return false;
}

/**
 * Neutralizes a cell value for safe CSV export. Prefixes a leading single quote (`'`)
 * when the text begins with a spreadsheet formula trigger so Excel/Sheets opens it as text.
 */
export function sanitizeCsvCellForExport(value: unknown, escapeFormulas = true): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (escapeFormulas && isFormulaInjectionRisk(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Serializes a 2D matrix into RFC-4180 CSV with UTF-8 BOM and formula-injection protection.
 */
export function serializeSafeCsv(
  rows: unknown[][],
  options: { delimiter?: ',' | '\t' | ';'; includeBom?: boolean; escapeFormulaInjection?: boolean } = {}
): string {
  const delimiter = options.delimiter ?? ',';
  const includeBom = options.includeBom ?? true;
  const escapeFormulaInjection = options.escapeFormulaInjection ?? true;

  const lines = rows.map((row) =>
    row
      .map((raw) => {
        const safe = sanitizeCsvCellForExport(raw, escapeFormulaInjection);
        if (
          safe.includes(delimiter) ||
          safe.includes('"') ||
          safe.includes('\n') ||
          safe.includes('\r')
        ) {
          return `"${safe.replace(/"/g, '""')}"`;
        }
        return safe;
      })
      .join(delimiter)
  );
  return `${includeBom ? '\uFEFF' : ''}${lines.join('\r\n')}`;
}

/**
 * Detailed RFC-4180 CSV/TSV parser preserving Vietnamese UTF-8 characters, multiline fields,
 * escaped quotes (""), leading zeros, blank row option, diagnostics, and formula-injection metadata.
 */
export function parseCsvDetailed(text: string, options: CsvParseOptions = {}): CsvDetailedParseResult {
  const hasBom = text.charCodeAt(0) === 0xfeff;
  const clean = hasBom ? text.slice(1) : text;
  const delimiter: ',' | '\t' | ';' =
    !options.delimiter || options.delimiter === 'auto'
      ? detectCsvDelimiter(clean)
      : options.delimiter;

  const rows: string[][] = [];
  const diagnostics: CsvDiagnostic[] = [];
  const escapedFormulaCells = new Set<string>();

  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldStartedQuoted = false;
  let rowNumber = 1;
  let fieldStartRow = 1;

  const pushField = () => {
    let finalVal = field;
    if (options.escapeFormulaInjection && isFormulaInjectionRisk(finalVal)) {
      const rIdx = rows.length;
      const cIdx = row.length;
      escapedFormulaCells.add(`${rIdx}:${cIdx}`);
      diagnostics.push({
        code: 'FORMULA_INJECTION_ESCAPED',
        row: rIdx + 1,
        col: cIdx + 1,
        message: `Ô (${rIdx + 1}, ${cIdx + 1}) bắt đầu bằng ký tự công thức đã được khóa về dạng văn bản an toàn.`,
      });
      // Prefix with apostrophe only if caller doesn't already track cellMeta; keep raw readable
      // Wait: keep display string readable and mark formulaEscaped in cellMeta (CSV export escapes with `'`).
    }
    row.push(finalVal);
    field = '';
    fieldStartedQuoted = false;
  };

  const pushRow = () => {
    if (options.preserveEmptyRows || row.some((c) => c !== '')) {
      rows.push(row);
    }
    row = [];
  };

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
          // Stray characters immediately after closing quote (other than delimiter / newline / EOF)
          const next = clean[i + 1];
          if (next !== undefined && next !== delimiter && next !== '\r' && next !== '\n') {
            diagnostics.push({
              code: 'MALFORMED_CSV_QUOTE',
              row: fieldStartRow,
              col: row.length + 1,
              message: `Phát hiện ký tự bất thường sau dấu ngoặc kép đóng ở dòng ${fieldStartRow}, cột ${row.length + 1}.`,
            });
          }
        }
      } else {
        if (ch === '\n') rowNumber += 1;
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (field.length === 0 && !fieldStartedQuoted) {
        inQuotes = true;
        fieldStartedQuoted = true;
        fieldStartRow = rowNumber;
      } else {
        diagnostics.push({
          code: 'MALFORMED_CSV_QUOTE',
          row: rowNumber,
          col: row.length + 1,
          message: `Dấu ngoặc kép chưa thoát đúng chuẩn RFC-4180 ở dòng ${rowNumber}, cột ${row.length + 1}.`,
        });
        field += ch;
      }
    } else if (ch === delimiter) {
      pushField();
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      pushField();
      pushRow();
      rowNumber += 1;
    } else if (ch === '\n') {
      pushField();
      pushRow();
      rowNumber += 1;
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    diagnostics.push({
      code: 'MALFORMED_CSV_QUOTE',
      row: fieldStartRow,
      col: row.length + 1,
      message: `Dấu ngoặc kép mở ở dòng ${fieldStartRow} chưa được đóng trước khi kết thúc tệp.`,
    });
  }

  if (field.length > 0 || row.length > 0) {
    pushField();
    pushRow();
  }

  // Detect inconsistent column counts against header row
  const expectedColumnCount = rows.length > 0 ? rows[0].length : 0;
  if (expectedColumnCount > 0) {
    for (let r = 1; r < rows.length; r += 1) {
      if (rows[r].length !== expectedColumnCount && rows[r].some((v) => v !== '')) {
        diagnostics.push({
          code: 'INCONSISTENT_COLUMN_COUNT',
          row: r + 1,
          message: `Dòng ${r + 1} có ${rows[r].length} cột (khác với dòng tiêu đề ${expectedColumnCount} cột).`,
        });
      }
    }
  }

  return {
    delimiter,
    hasBom,
    rows,
    expectedColumnCount,
    diagnostics,
    escapedFormulaCells,
  };
}

/**
 * Backward-compatible pure RFC-4180 CSV/TSV parser returning string[][].
 */
export function parseCsvOrTsvToMatrix(
  text: string,
  delimiter: ',' | '\t' | ';' = ','
): string[][] {
  return parseCsvDetailed(text, {
    delimiter,
    preserveEmptyRows: false,
    escapeFormulaInjection: false,
  }).rows;
}

function matrixToObjects(matrix: unknown[][]): Record<string, unknown>[] {
  if (matrix.length === 0) return [];
  const headers = (matrix[0] || []).map((h, idx) => {
    const label = String(h ?? '').trim();
    return label || `Cột ${idx + 1}`;
  });
  return matrix.slice(1).map((r) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });
}

export function colIndexToLetter(colIdx: number): string {
  let n = colIdx + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function argbToHex(argb?: string): string | undefined {
  if (!argb) return undefined;
  const clean = argb.replace(/^#/, '');
  if (clean.length === 8) return `#${clean.slice(2).toLowerCase()}`;
  if (clean.length === 6) return `#${clean.toLowerCase()}`;
  return undefined;
}

function hexToArgb(hex?: string): string | undefined {
  if (!hex) return undefined;
  const clean = hex.replace(/^#/, '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `FF${clean.toUpperCase()}`;
  if (/^[0-9a-fA-F]{8}$/.test(clean)) return clean.toUpperCase();
  return undefined;
}

function formatDateIso(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hasTimeComponent(date: Date): boolean {
  return date.getUTCHours() !== 0 || date.getUTCMinutes() !== 0 || date.getUTCSeconds() !== 0;
}

function formatDateTimeIso(date: Date): string {
  const datePart = formatDateIso(date);
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return ss === '00' ? `${datePart} ${hh}:${mm}` : `${datePart} ${hh}:${mm}:${ss}`;
}

function extractNoteText(note: unknown): string | undefined {
  if (!note) return undefined;
  if (typeof note === 'string') return note;
  if (typeof note === 'object' && note !== null && 'texts' in note) {
    const texts = (note as { texts?: Array<{ text?: string }> }).texts;
    if (Array.isArray(texts)) {
      return texts.map((t) => t.text || '').join('');
    }
  }
  return undefined;
}

function sanitizeSheetName(name: string): string {
  return (name || 'Sheet').replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet';
}

function hasLeadingZeroTextPattern(str: string): boolean {
  return /^0\d+$/.test(str.trim());
}

/**
 * Infers whether a cell value from a CSV string should be marked explicitly as text
 * (e.g. leading zero codes like "000123", phone numbers, or formula-injection guarded strings).
 */
export function inferCsvCellMeta(value: string, formulaEscaped = false): ExcelCellMeta {
  if (value === '') return { valueType: 'blank' };
  if (formulaEscaped) {
    return {
      valueType: 'text',
      rawValue: value,
      isTextForced: true,
      formulaEscaped: true,
    };
  }
  if (hasLeadingZeroTextPattern(value)) {
    return {
      valueType: 'text',
      rawValue: value,
      numberFormat: '@',
      isTextForced: true,
    };
  }
  const upper = value.trim().toUpperCase();
  if (upper === 'TRUE' || upper === 'FALSE') {
    return {
      valueType: 'boolean',
      rawValue: upper === 'TRUE',
    };
  }
  if (EXCEL_ERROR_TOKENS.has(upper)) {
    return {
      valueType: 'error',
      rawValue: upper,
      calculationStatus: 'ERROR',
    };
  }
  if (/^-?\d+(\.\d+)?$/.test(value.trim())) {
    const n = Number(value.trim());
    if (Number.isFinite(n)) {
      return { valueType: 'number', rawValue: n };
    }
  }
  if (/^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2})?)?/.test(value.trim())) {
    return { valueType: 'date', rawValue: value.trim() };
  }
  return { valueType: 'text', rawValue: value };
}

function extractFormulaListValidation(formulae?: unknown[]): string[] | undefined {
  if (!Array.isArray(formulae) || formulae.length === 0) return undefined;
  const first = String(formulae[0] ?? '').trim();
  if (!first) return undefined;
  // Quoted inline list: "DRAFT,HOLD,READY,PUBLISHED"
  if (first.startsWith('"') && first.endsWith('"')) {
    return first
      .slice(1, -1)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return undefined;
}

/**
 * Parses an .xlsx, .csv, or .tsv ArrayBuffer into VinaOffice ExcelSheet[] (schema v2) and raw matrices.
 * - Pre-validates ZIP archive structure (entry count, uncompressed size, traversal) before ExcelJS load.
 * - Enforces explicit resource limits (throws MEMORY_LIMIT instead of silently truncating rows/columns).
 * - Preserves text IDs with leading zeros, hyperlinks, richText, formulas, booleans, dates, errors, merges,
 *   freeze panes, filters, widths/heights, borders, fills, alignments, notes, and data validations.
 */
export async function parseSpreadsheetBufferSafe(
  fileName: string,
  buffer: ArrayBuffer,
  options: ParseSpreadsheetOptions = {}
): Promise<ParsedSpreadsheetWorkbook> {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const emitProgress = options.onProgress;

  emitProgress?.({
    phase: 'validating',
    percent: 5,
    messageVi: `Đang kiểm tra tệp "${fileName}"...`,
  });

  assertSafeSpreadsheetBuffer(fileName, buffer);

  const ext = fileName.toLowerCase().split('.').pop() || '';
  const maxRows = options.maxRows ?? DEFAULT_MAX_SPREADSHEET_ROWS;
  const maxCols = options.maxCols ?? DEFAULT_MAX_SPREADSHEET_COLS;
  const maxCells = options.maxCells ?? DEFAULT_MAX_SPREADSHEET_CELLS;
  const allowTruncate = Boolean(options.allowTruncateForPreview);

  const fidelityWarnings: ExcelFidelityWarning[] = [];

  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    const rawText = new TextDecoder('utf-8').decode(buffer);
    const chosenDelim =
      options.delimiter && options.delimiter !== 'auto'
        ? options.delimiter
        : ext === 'tsv'
          ? '\t'
          : 'auto';

    emitProgress?.({
      phase: 'parsing_sheet',
      percent: 30,
      messageVi: 'Đang phân tích dữ liệu CSV/TSV chuẩn RFC-4180...',
    });

    const parsedCsv = parseCsvDetailed(rawText, {
      delimiter: chosenDelim,
      preserveEmptyRows: options.preserveEmptyRows ?? false,
      escapeFormulaInjection: options.escapeFormulaInjection ?? true,
    });

    const actualRows = parsedCsv.rows.length;
    const actualCols = parsedCsv.rows.reduce((max, r) => Math.max(max, r.length), 0);
    const totalCellEst = actualRows * actualCols;

    if (!allowTruncate && (actualRows > maxRows || actualCols > maxCols || totalCellEst > maxCells)) {
      throw new SpreadsheetImportError(
        'MEMORY_LIMIT',
        `Tệp "${fileName}" có ${actualRows.toLocaleString('vi-VN')} dòng × ${actualCols} cột (${totalCellEst.toLocaleString('vi-VN')} ô), vượt giới hạn xử lý trực tiếp ${maxRows.toLocaleString('vi-VN')} dòng × ${maxCols} cột (${maxCells.toLocaleString('vi-VN')} ô). Hệ thống từ chối cắt ngầm dữ liệu.`,
        { actualRows, actualCols, maxRows, maxCols, maxCells }
      );
    }

    const sheetName = sanitizeSheetName(fileName.replace(/\.[^.]+$/, '') || 'CSV');
    const rowSlice = allowTruncate ? parsedCsv.rows.slice(0, maxRows) : parsedCsv.rows;
    if (allowTruncate && (actualRows > maxRows || actualCols > maxCols)) {
      fidelityWarnings.push({
        code: 'TRUNCATED_PREVIEW',
        sheetName,
        message: `Chế độ xem trước chỉ hiển thị ${Math.min(actualRows, maxRows)}/${actualRows} dòng và ${Math.min(actualCols, maxCols)}/${actualCols} cột.`,
      });
    }

    parsedCsv.diagnostics.forEach((d) => {
      fidelityWarnings.push({
        code: d.code,
        sheetName,
        row: d.row,
        cell: d.col ? `${colIndexToLetter(d.col - 1)}${d.row}` : undefined,
        message: d.message,
      });
    });

    const cells: Record<string, string> = {};
    const cellMeta: Record<string, ExcelCellMeta> = {};
    const styles: Record<string, CellStyle> = {};
    let nonEmptyCells = 0;

    rowSlice.forEach((row, rIdx) => {
      const colSlice = allowTruncate ? row.slice(0, maxCols) : row;
      colSlice.forEach((val, cIdx) => {
        if (val === '') return;
        const addr = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
        const escaped = parsedCsv.escapedFormulaCells.has(`${rIdx}:${cIdx}`);
        cells[addr] = val;
        const meta = inferCsvCellMeta(val, escaped);
        cellMeta[addr] = meta;
        nonEmptyCells += 1;

        if (rIdx === 0) {
          styles[addr] = { bold: true, bg: '#f1f5f9' };
        } else if (meta.isTextForced) {
          styles[addr] = { format: 'text' };
        }
      });
    });

    const durationMs = Math.round(
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime
    );

    emitProgress?.({
      phase: 'finalizing',
      percent: 100,
      sheetName,
      processedRows: rowSlice.length,
      totalRows: actualRows,
      messageVi: `Hoàn tất đọc ${rowSlice.length.toLocaleString('vi-VN')} dòng.`,
    });

    return {
      sheets: [
        {
          id: `sheet_csv_${Date.now()}`,
          name: sheetName,
          schemaVersion: 2,
          cells,
          cellMeta,
          styles,
          colCount: Math.max(actualCols, 1),
          rowCountHint: rowSlice.length,
          freezeRow1: true,
          fidelityWarnings: fidelityWarnings.length ? fidelityWarnings : undefined,
        },
      ],
      rawSheets: [
        {
          name: sheetName,
          matrix: rowSlice,
          rowsAsObjects: matrixToObjects(rowSlice),
          rowCount: rowSlice.length,
          colCount: actualCols,
        },
      ],
      fidelityWarnings,
      dateSystem: '1900',
      metrics: {
        sheetCount: 1,
        totalRows: rowSlice.length,
        maxCols: actualCols,
        nonEmptyCells,
        formulaCells: 0,
        durationMs,
      },
    };
  }

  // Pre-validate ZIP bomb, path traversal & detect unsupported OOXML features before ExcelJS load
  emitProgress?.({
    phase: 'reading_archive',
    percent: 15,
    messageVi: 'Đang kiểm tra cấu trúc nén XLSX an toàn...',
  });

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch (err) {
    throw new SpreadsheetImportError(
      'MALFORMED_WORKBOOK',
      `Tệp XLSX bị lỗi cấu trúc ZIP hoặc không đúng định dạng OpenXML: ${err instanceof Error ? err.message : 'invalid archive'}`
    );
  }

  const zipFiles = Object.values(zip.files);
  const safety = validateZipArchiveSafety(
    zipFiles.map((f) => ({
      name: f.name,
      dir: f.dir,
      _data: (f as unknown as { _data?: { uncompressedSize?: number } })._data,
    }))
  );
  if (!safety.ok) {
    throw new SpreadsheetImportError(
      'MALFORMED_WORKBOOK',
      safety.reason || 'Tệp XLSX không vượt qua kiểm tra an toàn ZIP.'
    );
  }

  // Flag unsupported embedded OOXML parts honestly (never silently drop!)
  const zipNames = Object.keys(zip.files);
  if (zipNames.some((n) => /vbaProject\.bin$/i.test(n))) {
    fidelityWarnings.push({
      code: 'UNSUPPORTED_FEATURE',
      sheetName: '*',
      message: 'Tệp chứa Macro VBA (vbaProject.bin) — VinaSheet không thực thi macro để đảm bảo an toàn.',
    });
  }
  if (zipNames.some((n) => /^xl\/pivotTables\//i.test(n))) {
    fidelityWarnings.push({
      code: 'UNSUPPORTED_FEATURE',
      sheetName: '*',
      message: 'Tệp chứa PivotTable — giá trị kết quả hiển thị được giữ lại, cấu hình Pivot tương tác cần tái tạo.',
    });
  }
  if (zipNames.some((n) => /^xl\/charts\//i.test(n))) {
    fidelityWarnings.push({
      code: 'UNSUPPORTED_FEATURE',
      sheetName: '*',
      message: 'Tệp chứa biểu đồ nhúng Excel — dữ liệu nguồn được bảo toàn, biểu đồ nhúng chưa tự động chuyển đổi.',
    });
  }
  if (zipNames.some((n) => /^xl\/media\//i.test(n))) {
    fidelityWarnings.push({
      code: 'UNSUPPORTED_FEATURE',
      sheetName: '*',
      message: 'Tệp chứa hình ảnh nhúng trong trang tính — hình ảnh không được tự động nhập vào lưới ô.',
    });
  }

  let wb: InstanceType<ExcelJsModule['Workbook']>;
  try {
    const ExcelJS = await loadExcelJsModule();
    wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
  } catch (err) {
    throw new SpreadsheetImportError(
      'MALFORMED_WORKBOOK',
      `Không thể đọc nội dung bảng tính XLSX: ${err instanceof Error ? err.message : 'parse error'}`
    );
  }

  const dateSystem: '1900' | '1904' = wb.properties?.date1904 ? '1904' : '1900';
  if (dateSystem === '1904') {
    fidelityWarnings.push({
      code: 'DATE_SYSTEM_1904',
      sheetName: '*',
      message: 'Workbook sử dụng hệ ngày 1904 (Mac Excel cũ) — đã ghi nhận dateSystem="1904".',
    });
  }

  // Pre-flight dimension check across all sheets BEFORE populating cells (prevents silent truncation!)
  for (const ws of wb.worksheets) {
    const actualRows = ws.rowCount || 0;
    const actualCols = ws.columnCount || 0;
    const estCells = actualRows * Math.max(actualCols, 1);
    if (!allowTruncate && (actualRows > maxRows || actualCols > maxCols || estCells > maxCells)) {
      throw new SpreadsheetImportError(
        'MEMORY_LIMIT',
        `Sheet "${ws.name}" có ${actualRows.toLocaleString('vi-VN')} dòng × ${actualCols} cột (${estCells.toLocaleString('vi-VN')} ô), vượt giới hạn ${maxRows.toLocaleString('vi-VN')} dòng × ${maxCols} cột (${maxCells.toLocaleString('vi-VN')} ô). Hệ thống từ chối cắt ngầm dữ liệu.`,
        { sheetName: ws.name, actualRows, actualCols, maxRows, maxCols, maxCells }
      );
    }
  }

  const sheets: ExcelSheet[] = [];
  const rawSheets: ParsedWorkbookSheetMatrix[] = [];
  let totalRowsAll = 0;
  let maxColsAll = 0;
  let nonEmptyCellsAll = 0;
  let formulaCellsAll = 0;

  const totalWs = Math.max(wb.worksheets.length, 1);

  wb.worksheets.forEach((ws, idx) => {
    const safeName = sanitizeSheetName(ws.name || `Sheet${idx + 1}`);
    const sheetWarnings: ExcelFidelityWarning[] = [];
    const cells: Record<string, string> = {};
    const cellMeta: Record<string, ExcelCellMeta> = {};
    const styles: Record<string, CellStyle> = {};
    const notes: Record<string, string> = {};
    const colWidths: Record<string, number> = {};
    const rowHeights: Record<number, number> = {};
    const validations: Record<string, string[]> = {};
    const matrix: unknown[][] = [];

    ws.columns?.forEach((col, cIdx) => {
      if (col && typeof col.width === 'number' && col.width > 0) {
        colWidths[colIndexToLetter(cIdx)] = Math.round(col.width * 7);
      }
    });

    const actualRows = ws.rowCount || 0;
    const actualCols = Math.max(ws.columnCount || 0, 1);
    const rowLimit = allowTruncate ? Math.min(actualRows, maxRows) : actualRows;
    const colLimit = allowTruncate ? Math.min(actualCols, maxCols) : actualCols;

    if (allowTruncate && (actualRows > maxRows || actualCols > maxCols)) {
      const warn: ExcelFidelityWarning = {
        code: 'TRUNCATED_PREVIEW',
        sheetName: safeName,
        message: `Chế độ xem trước chỉ hiển thị ${rowLimit}/${actualRows} dòng và ${colLimit}/${actualCols} cột.`,
      };
      sheetWarnings.push(warn);
      fidelityWarnings.push(warn);
    }

    const basePct = 25 + Math.round((idx / totalWs) * 65);
    emitProgress?.({
      phase: 'parsing_sheet',
      percent: basePct,
      sheetName: safeName,
      processedRows: 0,
      totalRows: rowLimit,
      messageVi: `Đang đọc sheet "${safeName}" (${rowLimit.toLocaleString('vi-VN')} dòng)...`,
    });

    const progressStep = Math.max(250, Math.floor(rowLimit / 4));

    for (let r = 1; r <= rowLimit; r += 1) {
      if (r > 1 && r % progressStep === 0) {
        emitProgress?.({
          phase: 'parsing_sheet',
          percent: Math.min(92, basePct + Math.round(((r / Math.max(rowLimit, 1)) * 60) / totalWs)),
          sheetName: safeName,
          processedRows: r,
          totalRows: rowLimit,
          messageVi: `Đang đọc "${safeName}": ${r.toLocaleString('vi-VN')}/${rowLimit.toLocaleString('vi-VN')} dòng`,
        });
      }

      const row = ws.getRow(r);
      if (typeof row.height === 'number' && row.height > 0) {
        rowHeights[r] = Math.round(row.height * 1.33);
      }
      const rowArr: unknown[] = [];
      let rowHasContent = false;

      for (let c = 1; c <= colLimit; c += 1) {
        const cell = row.getCell(c);
        const addr = cell.address || `${colIndexToLetter(c - 1)}${r}`;
        const rawVal = cell.value;
        const numFmt = typeof cell.numFmt === 'string' && cell.numFmt !== '' ? cell.numFmt : undefined;

        let displayVal: unknown = '';
        let meta: ExcelCellMeta | undefined;
        let inferredHyperlink: string | undefined;

        if (rawVal && typeof rawVal === 'object' && 'formula' in rawVal) {
          const fObj = rawVal as { formula: string; result?: unknown; sharedFormula?: string };
          const formulaStr = fObj.formula ? `=${fObj.formula}` : '';
          cells[addr] = formulaStr;
          formulaCellsAll += 1;
          nonEmptyCellsAll += 1;
          rowHasContent = true;

          let calcVal: string | number | boolean | null = null;
          if (fObj.result instanceof Date) {
            calcVal = hasTimeComponent(fObj.result) ? formatDateTimeIso(fObj.result) : formatDateIso(fObj.result);
          } else if (
            fObj.result &&
            typeof fObj.result === 'object' &&
            'error' in (fObj.result as Record<string, unknown>)
          ) {
            calcVal = String((fObj.result as { error: unknown }).error);
          } else if (
            typeof fObj.result === 'string' ||
            typeof fObj.result === 'number' ||
            typeof fObj.result === 'boolean'
          ) {
            calcVal = fObj.result;
          }
          displayVal = calcVal !== null ? calcVal : formulaStr;
          meta = {
            valueType: 'formula',
            formula: formulaStr,
            calculatedValue: calcVal,
            calculationStatus:
              typeof calcVal === 'string' && EXCEL_ERROR_TOKENS.has(calcVal.toUpperCase())
                ? 'ERROR'
                : calcVal !== null
                  ? 'VALID'
                  : 'STALE',
            numberFormat: numFmt,
          };
          if (formulaStr.includes('!')) {
            const w: ExcelFidelityWarning = {
              code: 'CROSS_SHEET_REF',
              sheetName: safeName,
              cell: addr,
              message: `Công thức liên sheet tại ${addr}: ${formulaStr}`,
            };
            sheetWarnings.push(w);
          }
        } else if (rawVal && typeof rawVal === 'object' && 'error' in rawVal) {
          const errStr = String((rawVal as { error?: unknown }).error || '#ERROR!');
          cells[addr] = errStr;
          displayVal = errStr;
          nonEmptyCellsAll += 1;
          rowHasContent = true;
          meta = {
            valueType: 'error',
            rawValue: errStr,
            calculationStatus: 'ERROR',
            numberFormat: numFmt,
          };
        } else if (rawVal instanceof Date) {
          const iso = hasTimeComponent(rawVal) ? formatDateTimeIso(rawVal) : formatDateIso(rawVal);
          cells[addr] = iso;
          displayVal = iso;
          nonEmptyCellsAll += 1;
          rowHasContent = true;
          meta = {
            valueType: 'date',
            rawValue: iso,
            numberFormat: numFmt || (hasTimeComponent(rawVal) ? 'yyyy-mm-dd hh:mm' : 'yyyy-mm-dd'),
          };
        } else if (typeof rawVal === 'boolean') {
          cells[addr] = rawVal ? 'TRUE' : 'FALSE';
          displayVal = rawVal;
          nonEmptyCellsAll += 1;
          rowHasContent = true;
          meta = {
            valueType: 'boolean',
            rawValue: rawVal,
            numberFormat: numFmt,
          };
        } else if (typeof rawVal === 'number') {
          cells[addr] = String(rawVal);
          displayVal = rawVal;
          nonEmptyCellsAll += 1;
          rowHasContent = true;
          meta = {
            valueType: 'number',
            rawValue: rawVal,
            numberFormat: numFmt,
          };
        } else if (rawVal && typeof rawVal === 'object' && 'richText' in rawVal) {
          const parts = ((rawVal as { richText?: Array<{ text?: string; font?: { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; size?: number; color?: { argb?: string } } }> }).richText || []);
          const runs: ExcelRichTextRun[] = parts.map((p) => ({
            text: p.text || '',
            bold: p.font?.bold || undefined,
            italic: p.font?.italic || undefined,
            underline: Boolean(p.font?.underline) || undefined,
            strike: p.font?.strike || undefined,
            fontSize: p.font?.size || undefined,
            color: argbToHex(p.font?.color?.argb),
          }));
          const joined = runs.map((p) => p.text).join('');
          cells[addr] = joined;
          displayVal = joined;
          if (joined) {
            nonEmptyCellsAll += 1;
            rowHasContent = true;
          }
          meta = {
            valueType: 'text',
            rawValue: joined,
            richText: runs,
            numberFormat: numFmt,
            isTextForced: numFmt === '@' || hasLeadingZeroTextPattern(joined),
          };
        } else if (rawVal && typeof rawVal === 'object' && 'hyperlink' in rawVal) {
          const hlObj = rawVal as { text?: string; hyperlink?: string };
          const txt = String(hlObj.text ?? hlObj.hyperlink ?? '');
          const href = String(hlObj.hyperlink ?? '');
          inferredHyperlink = href || undefined;
          cells[addr] = txt;
          displayVal = txt;
          if (txt) {
            nonEmptyCellsAll += 1;
            rowHasContent = true;
          }
          meta = {
            valueType: 'text',
            rawValue: txt,
            hyperlink: inferredHyperlink,
            numberFormat: numFmt,
            isTextForced: true,
          };
        } else if (rawVal && typeof rawVal === 'object' && 'text' in rawVal) {
          const txt = String((rawVal as { text?: unknown }).text ?? '');
          cells[addr] = txt;
          displayVal = txt;
          if (txt) {
            nonEmptyCellsAll += 1;
            rowHasContent = true;
          }
          meta = {
            valueType: 'text',
            rawValue: txt,
            numberFormat: numFmt,
            isTextForced: numFmt === '@' || hasLeadingZeroTextPattern(txt),
          };
        } else if (typeof rawVal === 'string' && rawVal !== '') {
          cells[addr] = rawVal;
          displayVal = rawVal;
          nonEmptyCellsAll += 1;
          rowHasContent = true;
          meta = {
            valueType: 'text',
            rawValue: rawVal,
            numberFormat: numFmt,
            isTextForced: true,
          };
        }

        rowArr.push(displayVal);

        const noteTxt = extractNoteText(cell.note);
        if (noteTxt) {
          notes[addr] = noteTxt;
          if (meta) meta.note = noteTxt;
        }

        // Preserve Excel data validation inline list if present
        const dv = (cell as unknown as { dataValidation?: { type?: string; formulae?: unknown[] } }).dataValidation;
        if (dv?.type === 'list') {
          const listVals = extractFormulaListValidation(dv.formulae);
          if (listVals && listVals.length > 0) {
            validations[addr] = listVals;
            if (meta) meta.validation = `list:${listVals.join(',')}`;
          }
        }

        if (meta) {
          cellMeta[addr] = meta;
        }

        const style: CellStyle = {};
        if (cell.font?.bold) style.bold = true;
        if (cell.font?.italic) style.italic = true;
        if (cell.font?.underline) style.underline = true;
        if (cell.font?.strike) style.strike = true;
        if (cell.font?.name) style.fontFamily = cell.font.name;
        if (typeof cell.font?.size === 'number' && cell.font.size > 0) style.fontSize = cell.font.size;
        const fgHex = argbToHex(cell.font?.color?.argb);
        if (fgHex && fgHex !== '#000000') style.color = fgHex;
        const fill = cell.fill as { type?: string; fgColor?: { argb?: string } } | undefined;
        if (fill?.type === 'pattern') {
          const bgHex = argbToHex(fill.fgColor?.argb);
          if (bgHex) style.bg = bgHex;
        }
        if (
          cell.alignment?.horizontal === 'left' ||
          cell.alignment?.horizontal === 'center' ||
          cell.alignment?.horizontal === 'right'
        ) {
          style.align = cell.alignment.horizontal;
        }
        if (
          cell.alignment?.vertical === 'top' ||
          cell.alignment?.vertical === 'middle' ||
          cell.alignment?.vertical === 'bottom'
        ) {
          style.vAlign = cell.alignment.vertical;
        }
        if (cell.alignment?.wrapText) style.wrap = true;
        if (inferredHyperlink) style.hyperlink = inferredHyperlink;

        if (cell.border) {
          const hasAll =
            Boolean(cell.border.top?.style) &&
            Boolean(cell.border.bottom?.style) &&
            Boolean(cell.border.left?.style) &&
            Boolean(cell.border.right?.style);
          const hasBottom = Boolean(cell.border.bottom?.style);
          if (hasAll && cell.border.bottom?.style === 'medium') style.border = 'thick';
          else if (hasAll) style.border = 'all';
          else if (hasBottom) style.border = 'bottom';
        }

        if (numFmt) {
          if (numFmt === '@') style.format = 'text';
          else if (numFmt.includes('₫') || numFmt.includes('VND')) style.format = 'vnd';
          else if (numFmt.includes('$') || numFmt.includes('USD')) style.format = 'usd';
          else if (numFmt.includes('%')) style.format = 'percent';
          else if (/yyyy|dd|mm/i.test(numFmt)) {
            style.format = /hh|mm:ss/i.test(numFmt) ? 'datetime' : 'date';
          } else if (numFmt.includes('#,##0')) style.format = 'number';
        } else if (meta?.isTextForced && hasLeadingZeroTextPattern(cells[addr] || '')) {
          style.format = 'text';
        }

        if (Object.keys(style).length > 0) styles[addr] = style;
      }

      if (options.preserveEmptyRows || rowHasContent) matrix.push(rowArr);
    }

    const mergesRaw = (ws.model as { merges?: string[] }).merges || [];
    const merges = mergesRaw
      .map((m) => {
        const [start, end] = m.split(':');
        return start && end ? { start, end } : null;
      })
      .filter((x): x is { start: string; end: string } => Boolean(x));

    // Preserve freeze panes from worksheet views
    const view0 = Array.isArray(ws.views) ? ws.views[0] : undefined;
    const freezeRows =
      view0 && view0.state === 'frozen' && typeof view0.ySplit === 'number' && view0.ySplit > 0
        ? Math.floor(view0.ySplit)
        : undefined;
    const freezeCols =
      view0 && view0.state === 'frozen' && typeof view0.xSplit === 'number' && view0.xSplit > 0
        ? Math.floor(view0.xSplit)
        : undefined;

    // Preserve autoFilter range
    const rawAutoFilter = ws.autoFilter;
    let autoFilterRange: string | undefined;
    if (typeof rawAutoFilter === 'string') {
      autoFilterRange = rawAutoFilter;
    } else if (rawAutoFilter && typeof rawAutoFilter === 'object' && 'from' in rawAutoFilter && 'to' in rawAutoFilter) {
      const f = rawAutoFilter.from as { row?: number; column?: number } | string;
      const t = rawAutoFilter.to as { row?: number; column?: number } | string;
      if (typeof f === 'string' && typeof t === 'string') autoFilterRange = `${f}:${t}`;
      else if (typeof f === 'object' && typeof t === 'object' && f.column && f.row && t.column && t.row) {
        autoFilterRange = `${colIndexToLetter(f.column - 1)}${f.row}:${colIndexToLetter(t.column - 1)}${t.row}`;
      }
    }

    // Warn if sheet contains conditional formatting we don't map 1:1
    const condFmts = (ws.model as { conditionalFormattings?: unknown[] }).conditionalFormattings;
    if (Array.isArray(condFmts) && condFmts.length > 0) {
      const warn: ExcelFidelityWarning = {
        code: 'UNSUPPORTED_FEATURE',
        sheetName: safeName,
        message: `Sheet "${safeName}" có ${condFmts.length} quy tắc định dạng có điều kiện Excel gốc — quy tắc tùy chỉnh phức tạp có thể cần cấu hình lại.`,
      };
      sheetWarnings.push(warn);
      fidelityWarnings.push(warn);
    }

    totalRowsAll += rowLimit;
    maxColsAll = Math.max(maxColsAll, colLimit);

    sheets.push({
      id: `sheet_imp_${Date.now()}_${idx}`,
      name: safeName.slice(0, 28),
      schemaVersion: 2,
      cells,
      cellMeta: Object.keys(cellMeta).length ? cellMeta : undefined,
      styles,
      notes: Object.keys(notes).length ? notes : undefined,
      validations: Object.keys(validations).length ? validations : undefined,
      colWidths: Object.keys(colWidths).length ? colWidths : undefined,
      rowHeights: Object.keys(rowHeights).length ? rowHeights : undefined,
      merges: merges.length ? merges : undefined,
      colCount: colLimit,
      rowCountHint: rowLimit,
      autoFilterRange,
      freezeRows,
      freezeCols,
      freezeRow1: freezeRows !== undefined ? freezeRows >= 1 : true,
      freezeColA: freezeCols !== undefined ? freezeCols >= 1 : false,
      fidelityWarnings: sheetWarnings.length ? sheetWarnings : undefined,
    });
    rawSheets.push({
      name: safeName,
      matrix,
      rowsAsObjects: matrixToObjects(matrix),
      rowCount: rowLimit,
      colCount: colLimit,
    });
  });

  const durationMs = Math.round(
    (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime
  );

  emitProgress?.({
    phase: 'finalizing',
    percent: 100,
    processedRows: totalRowsAll,
    totalRows: totalRowsAll,
    messageVi: `Hoàn tất nhập ${sheets.length} sheet (${totalRowsAll.toLocaleString('vi-VN')} dòng).`,
  });

  return {
    sheets,
    rawSheets,
    fidelityWarnings,
    dateSystem,
    metrics: {
      sheetCount: sheets.length,
      totalRows: totalRowsAll,
      maxCols: maxColsAll,
      nonEmptyCells: nonEmptyCellsAll,
      formulaCells: formulaCellsAll,
      durationMs,
    },
  };
}

/**
 * Exports VinaOffice ExcelPayload to a real .xlsx ArrayBuffer using ExcelJS.
 * - Preserves text IDs with leading zeros (e.g. '000123') using cellMeta / style.format === 'text' / leading-zero check.
 * - Preserves formulas + cached results (with optional cross-sheet evaluator), booleans, numbers, dates,
 *   hyperlinks, richText, notes, borders, fills, fonts, alignment, wrapText, merges, freeze panes,
 *   autoFilter, data validations, column widths, and row heights.
 */
export async function buildXlsxBufferFromPayload(
  payload: ExcelPayload,
  evaluateCellFn?: (
    addr: string,
    cells: Record<string, string>,
    visited?: Set<string>,
    namedRanges?: Record<string, string>,
    allSheets?: Record<string, Record<string, string>>,
    currentSheetKey?: string
  ) => string | number | boolean
): Promise<ArrayBuffer> {
  const ExcelJS = await loadExcelJsModule();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'VinaOffice AI';
  wb.created = new Date();
  if (payload.dateSystem === '1904') {
    wb.properties.date1904 = true;
  }

  const allSheetsMap: Record<string, Record<string, string>> = {};
  for (const s of payload.sheets) {
    allSheetsMap[s.name] = s.cells;
    allSheetsMap[sanitizeSheetName(s.name)] = s.cells;
  }

  for (const sheet of payload.sheets) {
    const safeName = sanitizeSheetName(sheet.name);
    const freezeRows = sheet.freezeRows ?? (sheet.freezeRow1 ? 1 : 0);
    const freezeCols = sheet.freezeCols ?? (sheet.freezeColA ? 1 : 0);

    const ws = wb.addWorksheet(safeName, {
      views:
        freezeRows > 0 || freezeCols > 0
          ? [{ state: 'frozen', xSplit: freezeCols, ySplit: freezeRows }]
          : undefined,
    });

    if (sheet.autoFilterRange) {
      ws.autoFilter = sheet.autoFilterRange;
    }

    for (const [key, rawVal] of Object.entries(sheet.cells)) {
      const m = key.match(/^([A-Z]+)(\d+)$/);
      if (!m) continue;
      const cell = ws.getCell(key);
      const style = sheet.styles?.[key];
      const meta = sheet.cellMeta?.[key];

      const forceText =
        meta?.isTextForced ||
        meta?.valueType === 'text' ||
        style?.format === 'text' ||
        hasLeadingZeroTextPattern(rawVal);

      if (rawVal.startsWith('=') && !meta?.formulaEscaped) {
        const evaluated = evaluateCellFn
          ? evaluateCellFn(key, sheet.cells, new Set<string>(), sheet.namedRanges, allSheetsMap, safeName)
          : (meta?.calculatedValue ?? undefined);
        cell.value = {
          formula: rawVal.slice(1),
          result: evaluated !== null ? evaluated : undefined,
        };
      } else if (meta?.hyperlink || style?.hyperlink) {
        cell.value = {
          text: rawVal,
          hyperlink: meta?.hyperlink || style?.hyperlink || rawVal,
        };
      } else if (meta?.richText && meta.richText.length > 0) {
        cell.value = {
          richText: meta.richText.map((run) => ({
            text: run.text,
            font: {
              bold: run.bold || undefined,
              italic: run.italic || undefined,
              underline: run.underline || undefined,
              strike: run.strike || undefined,
              size: run.fontSize || undefined,
              color: run.color ? { argb: hexToArgb(run.color) } : undefined,
            },
          })),
        };
      } else if (meta?.valueType === 'boolean' || (!forceText && (rawVal === 'TRUE' || rawVal === 'FALSE'))) {
        cell.value = meta?.valueType === 'boolean' ? Boolean(meta.rawValue) : rawVal === 'TRUE';
      } else if (meta?.valueType === 'error' || EXCEL_ERROR_TOKENS.has(rawVal.toUpperCase())) {
        cell.value = { error: rawVal as '#N/A' };
      } else if (meta?.valueType === 'date' && typeof rawVal === 'string') {
        const parsedDate = new Date(rawVal.includes('T') ? rawVal : rawVal.replace(' ', 'T') + (rawVal.includes(':') ? 'Z' : 'T00:00:00Z'));
        if (!Number.isNaN(parsedDate.getTime())) {
          cell.value = parsedDate;
          if (!meta.numberFormat) cell.numFmt = rawVal.includes(':') ? 'yyyy-mm-dd hh:mm' : 'yyyy-mm-dd';
        } else {
          cell.value = rawVal;
        }
      } else if (forceText) {
        cell.value = String(rawVal);
        cell.numFmt = '@';
      } else if (rawVal !== '' && !Number.isNaN(Number(rawVal)) && /^-?\d+(\.\d+)?$/.test(rawVal.trim())) {
        cell.value = Number(rawVal);
      } else {
        cell.value = rawVal;
      }

      if (meta?.numberFormat && !cell.numFmt) {
        cell.numFmt = meta.numberFormat;
      }

      if (style) {
        if (style.format === 'text') cell.numFmt = '@';
        else if (style.format === 'vnd') cell.numFmt = '#,##0 "₫"';
        else if (style.format === 'usd') cell.numFmt = '$#,##0.00';
        else if (style.format === 'percent') cell.numFmt = '0.0%';
        else if (style.format === 'number') cell.numFmt = '#,##0.##';
        else if (style.format === 'date' && !cell.numFmt) cell.numFmt = 'yyyy-mm-dd';
        else if (style.format === 'datetime' && !cell.numFmt) cell.numFmt = 'yyyy-mm-dd hh:mm';

        const font: Partial<{
          name: string;
          size: number;
          bold: boolean;
          italic: boolean;
          underline: boolean;
          strike: boolean;
          color: { argb: string };
        }> = {};
        if (style.fontFamily) font.name = style.fontFamily;
        if (style.fontSize) font.size = style.fontSize;
        if (style.bold) font.bold = true;
        if (style.italic) font.italic = true;
        if (style.underline) font.underline = true;
        if (style.strike) font.strike = true;
        const fgArgb = hexToArgb(style.color);
        if (fgArgb) font.color = { argb: fgArgb };
        if (Object.keys(font).length > 0) cell.font = font;

        const bgArgb = hexToArgb(style.bg);
        if (bgArgb) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: bgArgb },
          };
        }
        if (style.align || style.vAlign || style.wrap) {
          cell.alignment = {
            horizontal: style.align,
            vertical: style.vAlign,
            wrapText: style.wrap || undefined,
          };
        }
        if (style.border && style.border !== 'none') {
          if (style.border === 'bottom') {
            cell.border = { bottom: { style: 'thin', color: { argb: 'FF94A3B8' } } };
          } else if (style.border === 'thick') {
            cell.border = {
              top: { style: 'medium', color: { argb: 'FF475569' } },
              bottom: { style: 'medium', color: { argb: 'FF475569' } },
              left: { style: 'medium', color: { argb: 'FF475569' } },
              right: { style: 'medium', color: { argb: 'FF475569' } },
            };
          } else {
            cell.border = {
              top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
              bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
              left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
              right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            };
          }
        }
      }

      const noteText = sheet.notes?.[key] || meta?.note;
      if (noteText) cell.note = noteText;

      const listValidation = sheet.validations?.[key];
      if (Array.isArray(listValidation) && listValidation.length > 0) {
        (cell as unknown as { dataValidation: unknown }).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: [`"${listValidation.join(',')}"`],
        };
      }
    }

    if (sheet.colWidths) {
      for (const [letter, px] of Object.entries(sheet.colWidths)) {
        const col = ws.getColumn(letter);
        col.width = Math.max(8, Math.round(px / 7));
      }
    }

    if (sheet.rowHeights) {
      for (const [rowNumStr, px] of Object.entries(sheet.rowHeights)) {
        const rowNum = Number(rowNumStr);
        if (Number.isFinite(rowNum) && rowNum >= 1) {
          ws.getRow(rowNum).height = Math.max(14, Math.round(px / 1.33));
        }
      }
    }

    if (sheet.merges && sheet.merges.length > 0) {
      for (const mg of sheet.merges) {
        try {
          ws.mergeCells(`${mg.start}:${mg.end}`);
        } catch {
          // ignore duplicate/overlapping merge declarations
        }
      }
    }
  }

  const out = await wb.xlsx.writeBuffer();
  return out instanceof ArrayBuffer ? out : new Uint8Array(out as ArrayBufferLike).slice().buffer;
}

/**
 * Exports one or more sheet row arrays (AOA) into a real .xlsx ArrayBuffer using ExcelJS.
 */
export async function buildXlsxBufferFromAoaSheets(
  sheets: Array<{ name: string; rows: unknown[][] }>
): Promise<ArrayBuffer> {
  const ExcelJS = await loadExcelJsModule();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'VinaOffice AI';

  for (const s of sheets) {
    const ws = wb.addWorksheet(sanitizeSheetName(s.name));
    s.rows.forEach((r) => ws.addRow(r));
  }

  const out = await wb.xlsx.writeBuffer();
  return out instanceof ArrayBuffer ? out : new Uint8Array(out as ArrayBufferLike).slice().buffer;
}

/**
 * Exports one or more object arrays (JSON rows) into a real .xlsx ArrayBuffer using ExcelJS.
 */
export async function buildXlsxBufferFromObjectSheets(
  sheets: Array<{ name: string; rows: Record<string, unknown>[] }>
): Promise<ArrayBuffer> {
  const aoaSheets = sheets.map((s) => {
    if (s.rows.length === 0) return { name: s.name, rows: [] };
    const headers = Array.from(new Set(s.rows.flatMap((r) => Object.keys(r))));
    const body = s.rows.map((r) => headers.map((h) => r[h] ?? ''));
    return { name: s.name, rows: [headers, ...body] };
  });
  return buildXlsxBufferFromAoaSheets(aoaSheets);
}
