import JSZip from 'jszip';
import type { CellStyle, ExcelPayload, ExcelSheet } from '../types';
import {
  MAX_SPREADSHEET_FILE_BYTES,
  validateZipArchiveSafety,
} from './fileHelpers';

export interface ParsedWorkbookSheetMatrix {
  name: string;
  matrix: unknown[][];
  rowsAsObjects: Record<string, unknown>[];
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
}

type ExcelJsModule = typeof import('exceljs');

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
  if (buffer.byteLength > MAX_SPREADSHEET_FILE_BYTES) {
    throw new Error(
      `Tệp bảng tính vượt quá giới hạn an toàn ${Math.round(MAX_SPREADSHEET_FILE_BYTES / (1024 * 1024))} MB.`
    );
  }
  if (isLegacyBinaryXls(fileName, buffer)) {
    throw new Error(
      'Định dạng nhị phân cũ .xls (BIFF8) không còn được hỗ trợ vì lý do bảo mật. Vui lòng lưu lại dưới dạng .xlsx hoặc .csv rồi nhập lại.'
    );
  }
}

/**
 * Pure RFC-4180 CSV/TSV parser preserving Vietnamese UTF-8 characters and stripping UTF-8 BOM.
 */
export function parseCsvOrTsvToMatrix(text: string, delimiter: ',' | '\t' | ';' = ','): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell !== ''));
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

function colIndexToLetter(colIdx: number): string {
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

/**
 * Parses an .xlsx, .csv, or .tsv ArrayBuffer into VinaOffice ExcelSheet[] and raw matrices.
 * Pre-validates ZIP archive structure (entry count, uncompressed size, traversal) before ExcelJS load.
 */
export async function parseSpreadsheetBufferSafe(
  fileName: string,
  buffer: ArrayBuffer,
  options: { maxRows?: number; maxCols?: number } = {}
): Promise<ParsedSpreadsheetWorkbook> {
  assertSafeSpreadsheetBuffer(fileName, buffer);
  const ext = fileName.toLowerCase().split('.').pop() || '';
  const maxRows = options.maxRows ?? 250;
  const maxCols = options.maxCols ?? 40;

  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    const text = new TextDecoder('utf-8').decode(buffer);
    const delimiter: ',' | '\t' | ';' = ext === 'tsv' ? '\t' : text.includes('\t') && !text.includes(',') ? '\t' : ',';
    const matrix = parseCsvOrTsvToMatrix(text, delimiter);
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};
    matrix.slice(0, maxRows).forEach((row, rIdx) => {
      row.slice(0, maxCols).forEach((val, cIdx) => {
        const addr = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
        cells[addr] = val;
        if (rIdx === 0) styles[addr] = { bold: true, bg: '#f1f5f9' };
      });
    });
    const sheetName = sanitizeSheetName(fileName.replace(/\.[^.]+$/, '') || 'CSV');
    return {
      sheets: [
        {
          id: `sheet_csv_${Date.now()}`,
          name: sheetName,
          cells,
          styles,
          freezeRow1: true,
        },
      ],
      rawSheets: [{ name: sheetName, matrix, rowsAsObjects: matrixToObjects(matrix) }],
    };
  }

  // Pre-validate ZIP bomb & path traversal via JSZip before passing buffer to ExcelJS
  const zip = await JSZip.loadAsync(buffer);
  const safety = validateZipArchiveSafety(
    Object.values(zip.files).map((f) => ({
      name: f.name,
      dir: f.dir,
      _data: (f as unknown as { _data?: { uncompressedSize?: number } })._data,
    }))
  );
  if (!safety.ok) {
    throw new Error(safety.reason || 'Tệp XLSX không vượt qua kiểm tra an toàn ZIP.');
  }

  const ExcelJS = await loadExcelJsModule();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);

  const sheets: ExcelSheet[] = [];
  const rawSheets: ParsedWorkbookSheetMatrix[] = [];

  wb.worksheets.forEach((ws, idx) => {
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};
    const notes: Record<string, string> = {};
    const colWidths: Record<string, number> = {};
    const rowHeights: Record<number, number> = {};
    const matrix: unknown[][] = [];

    ws.columns?.forEach((col, cIdx) => {
      if (col && typeof col.width === 'number' && col.width > 0) {
        colWidths[colIndexToLetter(cIdx)] = Math.round(col.width * 7);
      }
    });

    const rowLimit = Math.min(ws.rowCount || 0, maxRows);
    const colLimit = Math.min(Math.max(ws.columnCount || 0, 1), maxCols);

    for (let r = 1; r <= rowLimit; r += 1) {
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

        let displayVal: unknown = '';
        if (rawVal && typeof rawVal === 'object' && 'formula' in rawVal) {
          const fObj = rawVal as { formula: string; result?: unknown };
          cells[addr] = `=${fObj.formula}`;
          displayVal =
            fObj.result instanceof Date
              ? formatDateIso(fObj.result)
              : fObj.result !== undefined && fObj.result !== null
                ? fObj.result
                : `=${fObj.formula}`;
          rowHasContent = true;
        } else if (rawVal instanceof Date) {
          const iso = formatDateIso(rawVal);
          cells[addr] = iso;
          displayVal = iso;
          rowHasContent = true;
        } else if (rawVal && typeof rawVal === 'object' && 'richText' in rawVal) {
          const joined = ((rawVal as { richText?: Array<{ text?: string }> }).richText || [])
            .map((part) => part.text || '')
            .join('');
          cells[addr] = joined;
          displayVal = joined;
          if (joined) rowHasContent = true;
        } else if (rawVal && typeof rawVal === 'object' && 'text' in rawVal) {
          const txt = String((rawVal as { text?: unknown }).text ?? '');
          cells[addr] = txt;
          displayVal = txt;
          if (txt) rowHasContent = true;
        } else if (rawVal !== undefined && rawVal !== null && rawVal !== '') {
          cells[addr] = String(rawVal);
          displayVal = rawVal;
          rowHasContent = true;
        }

        rowArr.push(displayVal);

        const noteTxt = extractNoteText(cell.note);
        if (noteTxt) notes[addr] = noteTxt;

        const style: CellStyle = {};
        if (cell.font?.bold) style.bold = true;
        if (cell.font?.italic) style.italic = true;
        const fgHex = argbToHex(cell.font?.color?.argb);
        if (fgHex && fgHex !== '#000000') style.color = fgHex;
        const fill = cell.fill as { type?: string; fgColor?: { argb?: string } } | undefined;
        if (fill?.type === 'pattern') {
          const bgHex = argbToHex(fill.fgColor?.argb);
          if (bgHex) style.bg = bgHex;
        }
        if (cell.alignment?.horizontal === 'left' || cell.alignment?.horizontal === 'center' || cell.alignment?.horizontal === 'right') {
          style.align = cell.alignment.horizontal;
        }
        if (cell.numFmt) {
          if (cell.numFmt.includes('₫') || cell.numFmt.includes('VND')) style.format = 'vnd';
          else if (cell.numFmt.includes('%')) style.format = 'percent';
          else if (cell.numFmt.includes('#,##0')) style.format = 'number';
        }
        if (Object.keys(style).length > 0) styles[addr] = style;
      }

      if (rowHasContent) matrix.push(rowArr);
    }

    const mergesRaw = (ws.model as { merges?: string[] }).merges || [];
    const merges = mergesRaw
      .map((m) => {
        const [start, end] = m.split(':');
        return start && end ? { start, end } : null;
      })
      .filter((x): x is { start: string; end: string } => Boolean(x));

    const safeName = sanitizeSheetName(ws.name || `Sheet${idx + 1}`);
    sheets.push({
      id: `sheet_imp_${Date.now()}_${idx}`,
      name: safeName.slice(0, 28),
      cells,
      styles,
      notes: Object.keys(notes).length ? notes : undefined,
      colWidths: Object.keys(colWidths).length ? colWidths : undefined,
      rowHeights: Object.keys(rowHeights).length ? rowHeights : undefined,
      merges: merges.length ? merges : undefined,
      freezeRow1: true,
    });
    rawSheets.push({ name: safeName, matrix, rowsAsObjects: matrixToObjects(matrix) });
  });

  return { sheets, rawSheets };
}

/**
 * Exports VinaOffice ExcelPayload to a real .xlsx ArrayBuffer using ExcelJS.
 * Preserves formulas + cached results, VND/percent/number formats, styles, notes, widths, heights & merges.
 */
export async function buildXlsxBufferFromPayload(
  payload: ExcelPayload,
  evaluateCellFn?: (addr: string, cells: Record<string, string>) => string | number | boolean
): Promise<ArrayBuffer> {
  const ExcelJS = await loadExcelJsModule();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'VinaOffice AI';
  wb.created = new Date();

  for (const sheet of payload.sheets) {
    const safeName = sanitizeSheetName(sheet.name);
    const ws = wb.addWorksheet(safeName);

    for (const [key, rawVal] of Object.entries(sheet.cells)) {
      const m = key.match(/^([A-Z]+)(\d+)$/);
      if (!m) continue;
      const cell = ws.getCell(key);
      const evaluated = evaluateCellFn ? evaluateCellFn(key, sheet.cells) : rawVal;

      if (rawVal.startsWith('=')) {
        cell.value = {
          formula: rawVal.slice(1),
          result: evaluated,
        };
      } else if (rawVal !== '' && !Number.isNaN(Number(rawVal)) && /^-?\d+(\.\d+)?$/.test(rawVal.trim())) {
        cell.value = Number(rawVal);
      } else {
        cell.value = rawVal;
      }

      const style = sheet.styles?.[key];
      if (style) {
        if (style.format === 'vnd') cell.numFmt = '#,##0 "₫"';
        else if (style.format === 'percent') cell.numFmt = '0.0%';
        else if (style.format === 'number') cell.numFmt = '#,##0.##';

        const font: Partial<{ bold: boolean; italic: boolean; color: { argb: string } }> = {};
        if (style.bold) font.bold = true;
        if (style.italic) font.italic = true;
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
        if (style.align) {
          cell.alignment = { horizontal: style.align };
        }
      }

      const noteText = sheet.notes?.[key];
      if (noteText) cell.note = noteText;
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
