import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import type { CellStyle, ExcelCellMeta, ExcelSheet } from '../../types';
import {
  colIndexToLetter,
  detectCsvDelimiter,
  inferCsvCellMeta,
  parseCsvDetailed,
} from '../../utils/safeXlsxAdapter';

export type CsvColumnDataType = 'auto' | 'text' | 'number' | 'date' | 'boolean';

export interface CsvImportWizardModalProps {
  open: boolean;
  initialFile?: { name: string; text: string } | null;
  existingSheetNames: string[];
  onClose: () => void;
  onConfirmImport: (newSheet: ExcelSheet, targetMode: 'new_sheet') => void;
}

const STEPS = [
  'Chọn tệp',
  'Cấu trúc',
  'Xem trước',
  'Tiêu đề',
  'Ánh xạ cột',
  'Kiểu dữ liệu',
  'Kiểm tra lỗi',
  'Xác nhận',
];

export const CsvImportWizardModal: React.FC<CsvImportWizardModalProps> = ({
  open,
  initialFile,
  existingSheetNames,
  onClose,
  onConfirmImport,
}) => {
  const [step, setStep] = useState<number>(initialFile ? 1 : 0);
  const [fileName, setFileName] = useState<string>(initialFile?.name || '');
  const [rawText, setRawText] = useState<string>(initialFile?.text || '');
  const [delimiter, setDelimiter] = useState<',' | ';' | '\t' | 'auto'>('auto');
  const [preserveEmptyRows, setPreserveEmptyRows] = useState(false);
  const [escapeFormulaInjection, setEscapeFormulaInjection] = useState(true);
  const [headerRowIndex, setHeaderRowIndex] = useState(0); // 0-indexed inside parsed rows
  const [colLabels, setColLabels] = useState<Record<number, string>>({});
  const [colIncluded, setColIncluded] = useState<Record<number, boolean>>({});
  const [colTypes, setColTypes] = useState<Record<number, CsvColumnDataType>>({});
  const [idColumnIndex, setIdColumnIndex] = useState<number>(-1);
  const [sheetName, setSheetName] = useState<string>(() => {
    const base = (initialFile?.name || 'CSV_Import').replace(/\.[^.]+$/, '').slice(0, 24);
    return existingSheetNames.includes(base) ? `${base}_mới`.slice(0, 28) : base;
  });

  // Sync when caller passes a new file
  React.useEffect(() => {
    if (open && initialFile) {
      setFileName(initialFile.name);
      setRawText(initialFile.text);
      const base = initialFile.name.replace(/\.[^.]+$/, '').slice(0, 24);
      setSheetName(existingSheetNames.includes(base) ? `${base}_mới`.slice(0, 28) : base);
      setDelimiter('auto');
      setHeaderRowIndex(0);
      setColLabels({});
      setColIncluded({});
      setColTypes({});
      setIdColumnIndex(-1);
      setStep(1);
    } else if (open && !initialFile) {
      setStep(0);
    }
  }, [open, initialFile, existingSheetNames]);

  const parsed = useMemo(() => {
    if (!rawText) return null;
    const chosen = delimiter === 'auto' ? detectCsvDelimiter(rawText) : delimiter;
    return parseCsvDetailed(rawText, {
      delimiter: chosen,
      preserveEmptyRows,
      escapeFormulaInjection,
    });
  }, [rawText, delimiter, preserveEmptyRows, escapeFormulaInjection]);

  const headerRow = useMemo(() => {
    if (!parsed || parsed.rows.length === 0) return [];
    const safeIdx = Math.max(0, Math.min(headerRowIndex, parsed.rows.length - 1));
    return parsed.rows[safeIdx] || [];
  }, [parsed, headerRowIndex]);

  const maxCols = useMemo(() => {
    if (!parsed) return 0;
    return parsed.rows.reduce((m, r) => Math.max(m, r.length), 0);
  }, [parsed]);

  const dataRows = useMemo(() => {
    if (!parsed) return [];
    return parsed.rows.slice(headerRowIndex + 1);
  }, [parsed, headerRowIndex]);

  const duplicateIds = useMemo(() => {
    if (idColumnIndex < 0) return [];
    const counts = new Map<string, number>();
    for (const r of dataRows) {
      const val = String(r[idColumnIndex] ?? '').trim();
      if (!val) continue;
      counts.set(val, (counts.get(val) || 0) + 1);
    }
    return Array.from(counts.entries())
      .filter(([, cnt]) => cnt > 1)
      .map(([id]) => id);
  }, [dataRows, idColumnIndex]);

  if (!open) return null;

  const handleFilePick = async (file: File) => {
    const text = await file.text();
    setFileName(file.name);
    setRawText(text);
    const base = file.name.replace(/\.[^.]+$/, '').slice(0, 24);
    setSheetName(existingSheetNames.includes(base) ? `${base}_mới`.slice(0, 28) : base);
    setHeaderRowIndex(0);
    setColLabels({});
    setColIncluded({});
    setColTypes({});
    setIdColumnIndex(-1);
    setStep(1);
  };

  const handleConfirm = () => {
    if (!parsed) return;
    const includedCols: number[] = [];
    for (let c = 0; c < maxCols; c += 1) {
      if (colIncluded[c] !== false) includedCols.push(c);
    }
    const cells: Record<string, string> = {};
    const cellMeta: Record<string, ExcelCellMeta> = {};
    const styles: Record<string, CellStyle> = {};

    // Header row -> Row 1
    includedCols.forEach((srcCol, outIdx) => {
      const addr = `${colIndexToLetter(outIdx)}1`;
      const label = (colLabels[srcCol] ?? headerRow[srcCol] ?? `Cột ${srcCol + 1}`).trim();
      cells[addr] = label;
      cellMeta[addr] = { valueType: 'text', rawValue: label, isTextForced: true };
      styles[addr] = { bold: true, bg: '#f1f5f9', border: 'bottom' };
    });

    // Data rows -> Row 2..N
    dataRows.forEach((row, rOffset) => {
      const targetRow = rOffset + 2;
      includedCols.forEach((srcCol, outIdx) => {
        const val = row[srcCol] ?? '';
        if (val === '') return;
        const addr = `${colIndexToLetter(outIdx)}${targetRow}`;
        const forcedType = colTypes[srcCol] || 'auto';
        const isEscaped = parsed.escapedFormulaCells.has(`${headerRowIndex + 1 + rOffset}:${srcCol}`);

        cells[addr] = val;
        if (forcedType === 'text' || isEscaped || /^0\d+$/.test(val.trim())) {
          cellMeta[addr] = {
            valueType: 'text',
            rawValue: val,
            numberFormat: '@',
            isTextForced: true,
            formulaEscaped: isEscaped || undefined,
          };
          styles[addr] = { format: 'text' };
        } else if (forcedType === 'number') {
          const n = Number(val.replace(/,/g, ''));
          cellMeta[addr] = Number.isFinite(n)
            ? { valueType: 'number', rawValue: n }
            : { valueType: 'text', rawValue: val };
          if (Number.isFinite(n)) styles[addr] = { align: 'right', format: 'number' };
        } else if (forcedType === 'date') {
          cellMeta[addr] = { valueType: 'date', rawValue: val };
          styles[addr] = { format: 'date' };
        } else if (forcedType === 'boolean') {
          const upper = val.trim().toUpperCase();
          cellMeta[addr] = { valueType: 'boolean', rawValue: upper === 'TRUE' || val === '1' };
        } else {
          cellMeta[addr] = inferCsvCellMeta(val, isEscaped);
          if (cellMeta[addr].isTextForced) styles[addr] = { format: 'text' };
        }
      });
    });

    const newSheet: ExcelSheet = {
      id: `sheet_csv_${Date.now()}`,
      name: (sheetName.trim() || 'CSV_Import').replace(/[\\/?*[\]:]/g, '').slice(0, 28),
      schemaVersion: 2,
      cells,
      cellMeta,
      styles,
      colCount: Math.max(includedCols.length, 1),
      rowCountHint: dataRows.length + 1,
      freezeRow1: true,
      fidelityWarnings: parsed.diagnostics.map((d) => ({
        code: d.code,
        sheetName: sheetName || 'CSV_Import',
        row: d.row,
        cell: d.col ? `${colIndexToLetter(d.col - 1)}${d.row}` : undefined,
        message: d.message,
      })),
    };

    onConfirmImport(newSheet, 'new_sheet');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Trình hướng dẫn nhập CSV"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <FileSpreadsheet className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold">Trình hướng dẫn nhập CSV</h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Bước {step + 1} / {STEPS.length} · {STEPS[step]}
                {fileName ? ` · ${fileName}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              disabled={!parsed && idx > 0}
              onClick={() => setStep(idx)}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                step === idx
                  ? 'bg-emerald-600 text-white'
                  : idx < step
                    ? 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40'
                    : 'text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {idx + 1}. {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {step === 0 && (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center transition-colors hover:border-emerald-500 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800/40">
              <Upload className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              <div className="text-sm font-medium">Chọn tệp CSV, TSV hoặc TXT (UTF-8)</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Hỗ trợ chuẩn RFC-4180, xuống dòng trong ô, tiếng Việt có dấu, bảo toàn số 0 đầu
              </div>
              <input
                type="file"
                accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFilePick(f);
                  e.target.value = '';
                }}
              />
            </label>
          )}

          {step === 1 && parsed && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Tổng dòng phát hiện</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">
                    {parsed.rows.length.toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Số cột tối đa</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">{maxCols}</div>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Mã hóa & dấu phân cách</div>
                  <div className="mt-1 text-sm font-semibold">
                    UTF-8{parsed.hasBom ? ' (BOM)' : ''} ·{' '}
                    {parsed.delimiter === '\t' ? 'Tab' : parsed.delimiter === ';' ? 'Chấm phẩy (;)' : 'Dấu phẩy (,)'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium">Dấu phân cách cột</span>
                  <select
                    value={delimiter}
                    onChange={(e) => setDelimiter(e.target.value as ',' | ';' | '\t' | 'auto')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="auto">Tự động nhận diện</option>
                    <option value=",">Dấu phẩy (,)</option>
                    <option value=";">Dấu chấm phẩy (;)</option>
                    <option value="\t">Tab (\t)</option>
                  </select>
                </label>

                <div className="space-y-2 pt-1 text-sm">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preserveEmptyRows}
                      onChange={(e) => setPreserveEmptyRows(e.target.checked)}
                    />
                    <span>Giữ lại dòng trống</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={escapeFormulaInjection}
                      onChange={(e) => setEscapeFormulaInjection(e.target.checked)}
                    />
                    <span>Bảo vệ an toàn công thức khi nhập CSV (chặn thực thi =, +, -, @)</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {step === 2 && parsed && (
            <div className="space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Xem trước tối đa 25 dòng đầu tiên (giữ nguyên chuỗi số 0 đầu và xuống dòng).
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80">
                    <tr>
                      <th className="border-b border-r border-slate-200 px-2 py-1.5 font-mono text-slate-500 dark:border-slate-700">
                        #
                      </th>
                      {Array.from({ length: maxCols }).map((_, cIdx) => (
                        <th
                          key={cIdx}
                          className="border-b border-r border-slate-200 px-2.5 py-1.5 font-mono font-semibold text-slate-700 last:border-r-0 dark:border-slate-700 dark:text-slate-200"
                        >
                          {colIndexToLetter(cIdx)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.slice(0, 25).map((r, rIdx) => (
                      <tr
                        key={rIdx}
                        className={rIdx === headerRowIndex ? 'bg-emerald-50/70 font-semibold dark:bg-emerald-950/30' : ''}
                      >
                        <td className="border-b border-r border-slate-200 px-2 py-1.5 font-mono tabular-nums text-slate-400 dark:border-slate-800">
                          {rIdx + 1}
                        </td>
                        {Array.from({ length: maxCols }).map((_, cIdx) => (
                          <td
                            key={cIdx}
                            className="max-w-[220px] truncate border-b border-r border-slate-200 px-2.5 py-1.5 last:border-r-0 dark:border-slate-800"
                            title={r[cIdx] ?? ''}
                          >
                            {r[cIdx] ?? ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {step === 3 && parsed && (
            <div className="space-y-4">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Chọn dòng tiêu đề (Header Row)</span>
                <select
                  value={headerRowIndex}
                  onChange={(e) => setHeaderRowIndex(Number(e.target.value))}
                  className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {parsed.rows.slice(0, 10).map((r, idx) => (
                    <option key={idx} value={idx}>
                      Dòng {idx + 1}: {r.slice(0, 4).join(' | ').slice(0, 80)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Các dòng phía trên dòng tiêu đề sẽ bị bỏ qua; dữ liệu sẽ bắt đầu từ dòng {headerRowIndex + 2} (tổng{' '}
                <span className="font-semibold tabular-nums">{dataRows.length.toLocaleString('vi-VN')}</span> bản ghi).
              </div>
            </div>
          )}

          {step === 4 && parsed && (
            <div className="space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Chọn cột cần nhập và chỉnh lại tên tiêu đề nếu cần.
              </div>
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {Array.from({ length: maxCols }).map((_, cIdx) => {
                  const included = colIncluded[cIdx] !== false;
                  return (
                    <div key={cIdx} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                      <label className="flex items-center gap-2 text-xs font-mono text-slate-500 min-w-[72px]">
                        <input
                          type="checkbox"
                          checked={included}
                          onChange={(e) => setColIncluded((prev) => ({ ...prev, [cIdx]: e.target.checked }))}
                        />
                        Cột {colIndexToLetter(cIdx)}
                      </label>
                      <input
                        type="text"
                        disabled={!included}
                        value={colLabels[cIdx] ?? headerRow[cIdx] ?? `Cột ${cIdx + 1}`}
                        onChange={(e) => setColLabels((prev) => ({ ...prev, [cIdx]: e.target.value }))}
                        className="flex-1 min-w-[180px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800"
                      />
                      <span className="max-w-[180px] truncate text-xs text-slate-400">
                        Mẫu: {dataRows[0]?.[cIdx] || '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 5 && parsed && (
            <div className="space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Chuỗi có số 0 ở đầu (ví dụ <code>000123</code>) luôn được giữ ở dạng văn bản (<code>@</code>).
              </div>
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {Array.from({ length: maxCols }).map((_, cIdx) => {
                  if (colIncluded[cIdx] === false) return null;
                  return (
                    <div key={cIdx} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          {colLabels[cIdx] ?? headerRow[cIdx] ?? `Cột ${cIdx + 1}`}
                        </div>
                        <div className="truncate text-xs text-slate-400">
                          Mẫu: {dataRows[0]?.[cIdx] || '—'}
                        </div>
                      </div>
                      <select
                        value={colTypes[cIdx] || 'auto'}
                        onChange={(e) =>
                          setColTypes((prev) => ({
                            ...prev,
                            [cIdx]: e.target.value as CsvColumnDataType,
                          }))
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                      >
                        <option value="auto">Tự động (giữ số 0 đầu)</option>
                        <option value="text">Văn bản (@)</option>
                        <option value="number">Số</option>
                        <option value="date">Ngày tháng</option>
                        <option value="boolean">Logic (TRUE/FALSE)</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 6 && parsed && (
            <div className="space-y-4">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Kiểm tra trùng mã theo cột (tùy chọn)</span>
                <select
                  value={idColumnIndex}
                  onChange={(e) => setIdColumnIndex(Number(e.target.value))}
                  className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value={-1}>Không kiểm tra trùng mã</option>
                  {Array.from({ length: maxCols }).map((_, cIdx) => (
                    <option key={cIdx} value={cIdx}>
                      {colLabels[cIdx] ?? headerRow[cIdx] ?? `Cột ${cIdx + 1}`}
                    </option>
                  ))}
                </select>
              </label>

              {duplicateIds.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    Phát hiện <strong>{duplicateIds.length}</strong> mã trùng lặp: {duplicateIds.slice(0, 10).join(', ')}
                    {duplicateIds.length > 10 ? '...' : ''}
                  </div>
                </div>
              )}

              {parsed.diagnostics.length === 0 && duplicateIds.length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Không phát hiện lỗi ngoặc kép, lệch cột hoặc mã trùng lặp.
                </div>
              ) : (
                <div className="space-y-2">
                  {parsed.diagnostics.slice(0, 30).map((d, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                    >
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{d.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 7 && parsed && (
            <div className="space-y-4">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Tên Sheet mới (không ghi đè sheet hiện tại)</span>
                <input
                  type="text"
                  value={sheetName}
                  onChange={(e) => setSheetName(e.target.value)}
                  maxLength={28}
                  className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm space-y-1.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div>
                  Số bản ghi sẽ nhập:{' '}
                  <strong className="tabular-nums">{dataRows.length.toLocaleString('vi-VN')}</strong>
                </div>
                <div>
                  Số cột được chọn:{' '}
                  <strong className="tabular-nums">
                    {Array.from({ length: maxCols }).filter((_, c) => colIncluded[c] !== false).length}
                  </strong>
                </div>
                <div>
                  Bảo vệ công thức CSV:{' '}
                  <strong>{escapeFormulaInjection ? 'Bật (khóa ô bắt đầu bằng =, +, -, @)' : 'Tắt'}</strong>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Dữ liệu được nhập vào một Sheet mới riêng biệt để giữ nguyên toàn bộ sheet đang làm việc.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={step === 0 ? onClose : () => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {step === 0 ? 'Hủy' : 'Quay lại'}
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              disabled={!parsed}
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Tiếp theo
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!parsed}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Nhập vào Sheet mới
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
