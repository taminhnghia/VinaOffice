import type {
  ExcelCalculationStatus,
  ExcelCellMeta,
  ExcelFidelityWarning,
  ExcelPayload,
  ExcelSheet,
} from '../types';
import {
  evaluateCell,
  extractFormulaReferences,
  type EvalValue,
} from './formulaEngine';
import { inferCsvCellMeta } from './safeXlsxAdapter';

export const VINASHEET_SCHEMA_VERSION = 2 as const;

/** Exact set of functions implemented by src/utils/formulaEngine.ts (zero eval). */
export const SUPPORTED_FORMULA_FUNCTIONS = new Set<string>([
  'ABS', 'AND', 'ARRAYFORMULA', 'AVERAGE', 'AVERAGEIF', 'AVERAGEIFS', 'AVG',
  'BODAU', 'CEILING', 'CHAR', 'CHOOSE', 'CHUANSDT', 'CLEAN', 'CODE', 'COLUMN',
  'COLUMNS', 'CONCAT', 'CONCATENATE', 'CONVERT', 'CORREL', 'COS', 'COUNT',
  'COUNTA', 'COUNTBLANK', 'COUNTIF', 'COUNTIFS', 'DATE', 'DATEDIF', 'DAY',
  'DAYS', 'DEGREES', 'DOCNGAY', 'DOCSO', 'DOCTIEN', 'EDATE', 'EFFECT',
  'EOMONTH', 'EXACT', 'EXP', 'FACT', 'FILTER', 'FIND', 'FLOOR', 'FORECAST',
  'FV', 'GCD', 'GEOMEAN', 'HLOOKUP', 'HYPERLINK', 'IF', 'IFERROR', 'IFNA',
  'IFS', 'INDEX', 'INDIRECT', 'INT', 'INTERCEPT', 'IRR', 'ISBLANK', 'ISERR',
  'ISERROR', 'ISLOGICAL', 'ISNA', 'ISNUMBER', 'ISTEXT', 'LARGE', 'LCM', 'LEFT',
  'LEN', 'LN', 'LOG', 'LOG10', 'LOWER', 'MATCH', 'MAX', 'MAXIFS', 'MEDIAN',
  'MID', 'MIN', 'MINIFS', 'MOD', 'MODE', 'MODE.SNGL', 'MONTH', 'MROUND',
  'NETWORKDAYS', 'NOMINAL', 'NOT', 'NOW', 'NPER', 'NPV', 'NUMBERVALUE', 'OR',
  'PERCENTILE', 'PI', 'PMT', 'POWER', 'PRODUCT', 'PROPER', 'PV', 'QUARTILE',
  'QUERY', 'QUOTIENT', 'RADIANS', 'RAND', 'RANDBETWEEN', 'RANK', 'RANK.EQ',
  'REGEXEXTRACT', 'REGEXMATCH', 'REGEXREPLACE', 'REPLACE', 'REPT', 'RIGHT',
  'ROUND', 'ROUNDDOWN', 'ROUNDUP', 'ROW', 'ROWS', 'SEARCH', 'SIGN', 'SIN',
  'SLN', 'SLOPE', 'SMALL', 'SORT', 'SPARKLINE', 'SPLIT', 'SQRT', 'STDEV',
  'STDEV.P', 'STDEV.S', 'STDEVP', 'SUBSTITUTE', 'SUBTOTAL', 'SUM', 'SUMIF',
  'SUMIFS', 'SUMPRODUCT', 'SWITCH', 'TACHHO', 'TACHTEN', 'TAN', 'TEXT',
  'TEXTAFTER', 'TEXTBEFORE', 'TEXTJOIN', 'TEXTSPLIT', 'THUETNCN', 'TODAY',
  'TRIM', 'TRUNC', 'UNIQUE', 'UPPER', 'USD2VND', 'VALUE', 'VAR', 'VAR.P',
  'VAR.S', 'VARP', 'VLOOKUP', 'VND2USD', 'VNDTEXT', 'VNPIT', 'WEEKDAY',
  'WEEKNUM', 'WORKDAY', 'XLOOKUP', 'XMATCH', 'XOR', 'YEAR',
]);

/** Functions that intentionally require external live services or dynamic Excel lambdas. */
export const PARTIAL_OR_UNSUPPORTED_NOTE: Record<string, string> = {
  QUERY: 'Hỗ trợ SELECT/WHERE/ORDER BY cơ bản (tương thích một phần Google Sheets QUERY).',
  ARRAYFORMULA: 'Hỗ trợ biến đổi mảng đơn giản; mảng động nhiều cột phức tạp cần kiểm tra lại.',
  IMPORTRANGE: 'Không tự động gọi bảng tính Google ngoài khi chưa kết nối OAuth.',
  GOOGLEFINANCE: 'Không hỗ trợ truy vấn dữ liệu thị trường trực tiếp.',
  IMAGE: 'Không tự động tải ảnh từ URL ngoài trong công thức.',
  WEBSERVICE: 'Bị vô hiệu hóa vì lý do bảo mật (không gọi URL ngoài từ công thức).',
  LAMBDA: 'Chưa hỗ trợ hàm động LAMBDA/LET/MAP/REDUCE của Excel 365.',
  LET: 'Chưa hỗ trợ hàm LET của Excel 365.',
  MAP: 'Chưa hỗ trợ hàm MAP của Excel 365.',
  REDUCE: 'Chưa hỗ trợ hàm REDUCE của Excel 365.',
  BYROW: 'Chưa hỗ trợ hàm BYROW của Excel 365.',
  BYCOL: 'Chưa hỗ trợ hàm BYCOL của Excel 365.',
  STOCKHISTORY: 'Không hỗ trợ dữ liệu chứng khoán trực tiếp.',
};

const EXCEL_ERR_SET = new Set([
  '#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#SPILL!', '#CALC!', '#ERROR!', '#CYCLE!',
]);

export interface FormulaClassification {
  formula: string;
  functionsUsed: string[];
  unsupportedFunctions: string[];
  partialFunctions: string[];
  hasCrossSheetRef: boolean;
  status: 'SUPPORTED' | 'PARTIAL' | 'UNSUPPORTED';
  warning?: string;
}

/**
 * Classifies a formula string into SUPPORTED / PARTIAL / UNSUPPORTED without executing eval.
 */
export function classifyFormulaSupport(formula: string): FormulaClassification {
  if (!formula || !formula.startsWith('=')) {
    return {
      formula,
      functionsUsed: [],
      unsupportedFunctions: [],
      partialFunctions: [],
      hasCrossSheetRef: false,
      status: 'SUPPORTED',
    };
  }
  // Strip quoted string literals before scanning function calls
  const stripped = formula.slice(1).replace(/"(?:""|[^"])*"/g, '""');
  const hasCrossSheetRef = /!/.test(stripped);
  const fnMatches = stripped.matchAll(/\b([A-Za-z_][A-Za-z0-9_.]*)\s*\(/g);
  const functionsUsed = Array.from(new Set(Array.from(fnMatches, (m) => m[1].toUpperCase())));

  const unsupportedFunctions: string[] = [];
  const partialFunctions: string[] = [];

  for (const fn of functionsUsed) {
    if (!SUPPORTED_FORMULA_FUNCTIONS.has(fn)) {
      unsupportedFunctions.push(fn);
    } else if (fn === 'QUERY' || fn === 'ARRAYFORMULA') {
      partialFunctions.push(fn);
    }
  }

  if (unsupportedFunctions.length > 0) {
    const notes = unsupportedFunctions
      .map((f) => PARTIAL_OR_UNSUPPORTED_NOTE[f] || `Hàm ${f} chưa được VinaSheet hỗ trợ.`)
      .join(' ');
    return {
      formula,
      functionsUsed,
      unsupportedFunctions,
      partialFunctions,
      hasCrossSheetRef,
      status: 'UNSUPPORTED',
      warning: notes,
    };
  }

  if (partialFunctions.length > 0) {
    const notes = partialFunctions
      .map((f) => PARTIAL_OR_UNSUPPORTED_NOTE[f] || `Hàm ${f} chỉ hỗ trợ một phần.`)
      .join(' ');
    return {
      formula,
      functionsUsed,
      unsupportedFunctions,
      partialFunctions,
      hasCrossSheetRef,
      status: 'PARTIAL',
      warning: notes,
    };
  }

  return {
    formula,
    functionsUsed,
    unsupportedFunctions,
    partialFunctions,
    hasCrossSheetRef,
    status: 'SUPPORTED',
  };
}

/**
 * Idempotent, non-destructive migration of a legacy v1 ExcelSheet to v2.
 * Infers sparse cellMeta for formulas, leading-zero IDs, dates, booleans, errors, and numbers.
 */
export function migrateExcelSheetToV2(sheet: ExcelSheet): ExcelSheet {
  if (sheet.schemaVersion === 2 && sheet.cellMeta) {
    return sheet;
  }

  const nextMeta: Record<string, ExcelCellMeta> = { ...(sheet.cellMeta || {}) };
  const sheetWarnings: ExcelFidelityWarning[] = [...(sheet.fidelityWarnings || [])];

  for (const [addr, rawVal] of Object.entries(sheet.cells || {})) {
    if (nextMeta[addr]) continue;
    const style = sheet.styles?.[addr];
    if (typeof rawVal === 'string' && rawVal.startsWith('=')) {
      const cls = classifyFormulaSupport(rawVal);
      nextMeta[addr] = {
        valueType: 'formula',
        formula: rawVal,
        calculationStatus: cls.status === 'UNSUPPORTED' ? 'UNSUPPORTED' : 'STALE',
      };
      if (cls.status === 'UNSUPPORTED' && cls.warning) {
        sheetWarnings.push({
          code: 'UNSUPPORTED_FORMULA',
          sheetName: sheet.name,
          cell: addr,
          message: cls.warning,
        });
      }
    } else if (style?.format === 'text') {
      nextMeta[addr] = {
        valueType: 'text',
        rawValue: rawVal,
        numberFormat: '@',
        isTextForced: true,
      };
    } else {
      nextMeta[addr] = inferCsvCellMeta(String(rawVal ?? ''));
    }
  }

  return {
    ...sheet,
    schemaVersion: VINASHEET_SCHEMA_VERSION,
    cellMeta: nextMeta,
    fidelityWarnings: sheetWarnings.length > 0 ? sheetWarnings : undefined,
  };
}

/**
 * Idempotent migration of an entire ExcelPayload from v1 (or unlabeled) to v2.
 * Preserves unknown fields and never destroys legacy data.
 */
export function migrateExcelPayloadToV2(payload: ExcelPayload): ExcelPayload {
  const sheets = (payload.sheets || []).map((s) => migrateExcelSheetToV2(s));
  return {
    ...payload,
    schemaVersion: VINASHEET_SCHEMA_VERSION,
    dateSystem: payload.dateSystem || '1900',
    revision: typeof payload.revision === 'number' && payload.revision >= 0 ? payload.revision : 1,
    sheets,
    activeSheetId: payload.activeSheetId || sheets[0]?.id || '',
  };
}

/**
 * Backward-compatible reader accepting v1 or v2 spreadsheet payloads from localStorage/Firestore.
 */
export function readExcelPayloadCompat(raw: unknown): ExcelPayload {
  if (!raw || typeof raw !== 'object') {
    return {
      schemaVersion: VINASHEET_SCHEMA_VERSION,
      dateSystem: '1900',
      revision: 1,
      sheets: [],
      activeSheetId: '',
    };
  }
  const obj = raw as ExcelPayload;
  if (!Array.isArray(obj.sheets)) {
    return {
      schemaVersion: VINASHEET_SCHEMA_VERSION,
      dateSystem: '1900',
      revision: 1,
      sheets: [],
      activeSheetId: '',
    };
  }
  return migrateExcelPayloadToV2(obj);
}

/**
 * Builds a directed dependency graph:
 * - `dependents`: cellKey -> list of formula cells that reference it
 * - `dependencies`: formulaCellKey -> list of cells it references
 */
export function buildDependencyGraph(cells: Record<string, string>): {
  dependencies: Map<string, string[]>;
  dependents: Map<string, string[]>;
} {
  const dependencies = new Map<string, string[]>();
  const dependents = new Map<string, string[]>();

  for (const [addr, raw] of Object.entries(cells)) {
    if (typeof raw !== 'string' || !raw.startsWith('=')) continue;
    const refs = extractFormulaReferences(raw);
    const upperAddr = addr.toUpperCase();
    dependencies.set(upperAddr, refs);
    for (const r of refs) {
      const cleanRef = r.includes('!') ? r.split('!').pop()!.toUpperCase() : r.toUpperCase();
      const list = dependents.get(cleanRef) || [];
      if (!list.includes(upperAddr)) {
        list.push(upperAddr);
        dependents.set(cleanRef, list);
      }
    }
  }

  return { dependencies, dependents };
}

export interface IncrementalRecalcResult {
  recalculatedCells: string[];
  values: Record<string, EvalValue>;
  statuses: Record<string, ExcelCalculationStatus>;
  unsupportedWarnings: ExcelFidelityWarning[];
  durationMs: number;
}

/**
 * Incrementally recalculates only formula cells transitively affected by `changedCellKeys`.
 * Uses BFS propagation + safe cycle detection via evaluateCell.
 */
export function recalculateAffectedCells(
  changedCellKeys: string[],
  sheet: ExcelSheet,
  allSheets?: Record<string, Record<string, string>>
): IncrementalRecalcResult {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { dependents } = buildDependencyGraph(sheet.cells);

  const visited = new Set<string>();
  const queue: string[] = [];

  for (const key of changedCellKeys) {
    const upper = key.replace(/\$/g, '').toUpperCase();
    if (sheet.cells[upper]?.startsWith('=') && !visited.has(upper)) {
      visited.add(upper);
      queue.push(upper);
    }
    for (const dep of dependents.get(upper) || []) {
      if (!visited.has(dep)) {
        visited.add(dep);
        queue.push(dep);
      }
    }
  }

  const orderedToEval: string[] = [];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    orderedToEval.push(cur);
    for (const next of dependents.get(cur) || []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  const values: Record<string, EvalValue> = {};
  const statuses: Record<string, ExcelCalculationStatus> = {};
  const unsupportedWarnings: ExcelFidelityWarning[] = [];

  for (const addr of orderedToEval) {
    const raw = sheet.cells[addr];
    if (!raw || !raw.startsWith('=')) continue;
    const cls = classifyFormulaSupport(raw);
    if (cls.status === 'UNSUPPORTED') {
      statuses[addr] = 'UNSUPPORTED';
      values[addr] = '#NAME?';
      if (cls.warning) {
        unsupportedWarnings.push({
          code: 'UNSUPPORTED_FORMULA',
          sheetName: sheet.name,
          cell: addr,
          message: cls.warning,
        });
      }
      continue;
    }

    const res = evaluateCell(
      addr,
      sheet.cells,
      new Set<string>(),
      sheet.namedRanges,
      allSheets,
      sheet.name,
      sheet.cellMeta
    );
    values[addr] = res;
    if (typeof res === 'string' && EXCEL_ERR_SET.has(res.toUpperCase())) {
      statuses[addr] = 'ERROR';
    } else {
      statuses[addr] = 'VALID';
    }
  }

  return {
    recalculatedCells: orderedToEval,
    values,
    statuses,
    unsupportedWarnings,
    durationMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - start),
  };
}

/**
 * Audits every formula on a sheet, returning classified support and calculated status summary.
 */
export function auditSheetFormulas(
  sheet: ExcelSheet,
  allSheets?: Record<string, Record<string, string>>
): {
  totalFormulas: number;
  validCount: number;
  errorCount: number;
  unsupportedCount: number;
  partialCount: number;
  warnings: ExcelFidelityWarning[];
} {
  const formulaKeys = Object.entries(sheet.cells)
    .filter(([, v]) => typeof v === 'string' && v.startsWith('='))
    .map(([k]) => k);

  let validCount = 0;
  let errorCount = 0;
  let unsupportedCount = 0;
  let partialCount = 0;
  const warnings: ExcelFidelityWarning[] = [];

  for (const addr of formulaKeys) {
    const raw = sheet.cells[addr];
    const cls = classifyFormulaSupport(raw);
    if (cls.status === 'UNSUPPORTED') {
      unsupportedCount += 1;
      warnings.push({
        code: 'UNSUPPORTED_FORMULA',
        sheetName: sheet.name,
        cell: addr,
        message: cls.warning || `Công thức không được hỗ trợ tại ${addr}`,
      });
      continue;
    }
    if (cls.status === 'PARTIAL') {
      partialCount += 1;
    }
    const res = evaluateCell(
      addr,
      sheet.cells,
      new Set<string>(),
      sheet.namedRanges,
      allSheets,
      sheet.name,
      sheet.cellMeta
    );
    if (typeof res === 'string' && EXCEL_ERR_SET.has(res.toUpperCase())) {
      errorCount += 1;
    } else {
      validCount += 1;
    }
  }

  return {
    totalFormulas: formulaKeys.length,
    validCount,
    errorCount,
    unsupportedCount,
    partialCount,
    warnings,
  };
}
