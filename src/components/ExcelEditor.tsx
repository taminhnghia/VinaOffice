import React, { useEffect, useMemo, useRef, useState } from 'react';
import { localExcelAnalyze, localExcelGenerate } from '../utils/localOfficeEngine';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownAZ,
  ArrowRight,
  ArrowUpZA,
  BarChart3,
  Bold,
  Bookmark,
  BookOpen,
  Calculator,
  Camera,
  ChevronDown,
  CircleDot,
  Columns,
  Combine,
  Download,
  Eye,
  Filter,
  FolderMinus,
  GitBranch,
  Grid2x2,
  History,
  Image as ImageIcon,
  Italic,
  ListChecks,
  Loader2,
  Lock,
  Palette,
  Pin,
  Play,
  Plus,
  Printer,
  Redo2,
  Rows3,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Table2,
  Target,
  Trash2,
  TrendingUp,
  Underline,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  WrapText,
  X,
  QrCode,
  FileStack,
  Layers,
  Languages,
  KeyRound,
  Paintbrush,
  Search,
  Strikethrough,
  Ruler,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  FileText,
  Presentation,
  Receipt,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AppLanguage,
  CellFormatType,
  CellStyle,
  DocType,
  ExcelCellImage,
  ExcelColumnFilter,
  ExcelConditionalRule,
  ExcelMergeRange,
  ExcelPayload,
  ExcelRowGroup,
  ExcelSheet,
  ExcelSparklineConfig,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';
import { t } from '../i18n';
import { OFFICE_FONTS, resolveFontCss } from '../data/fonts';
import {
  colIndexToLetter,
  evaluateCell,
  EXCEL_FUNCTION_CATALOG,
  expandRange,
  extractFormulaReferences,
  formatCellValue,
  parseCellRef,
  shiftFormulaRefs,
} from '../utils/formulaEngine';
import {
  downloadBlob,
  exportElementToPdf,
  exportExcelToXlsx,
  importXlsxFile,
  sanitizeFilename,
} from '../utils/officeIO';
import { DataValidationModal, PivotTableModal, ReceiptOcrModal } from './ExcelProModals';
import {
  buildVnExcelTemplate,
  ExcelDataToolsModal,
  GoalSeekModal,
  SparklineGroupModal,
} from './ExcelAdvancedModals';
import {
  AiFormulaCopilotModal,
  CellImageQrModal,
  CellNoteModal,
  ColumnFilterPopover,
  ConditionalFormatModal,
  NameManagerHistoryModal,
  VnFinanceToolkitModal,
} from './ExcelProPlusModals';
import { BackstageTab, OfficeBackstageModal } from './OfficeBackstageModal';
import { ExcelPowerCleanModal } from './ExcelPowerCleanModal';
import { PdfStudioModal, VietQrBarcodeModal } from './PdfAndQrStudioModals';
import { VnCalculatorsModal } from './VnOfficeToolsModals';
import { ExcelConsolidateAndSparklineModal } from './ExcelConsolidateAndSparklineModal';
import { VnEncodingModal } from './WordBusinessToolsModals';
import { AesVaultLockModal } from './OfficeSnippetsAndVaultModal';
import { ExcelCellFormatModal } from './ExcelCellFormatModal';
import { ExcelProToolkitModal } from './ExcelProToolkitModal';
import { transformVietnameseText } from '../utils/officeProEngines';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { BatchInvoiceOcrModal, type ExtractedInvoiceRow } from './AutomationSuiteModals';
import {
  buildPptDeckFromExcelSnapshot,
  buildWordReportFromExcelSnapshot,
  extractExcelSheetSnapshot,
} from '../utils/automationEngine';
import { ExcelWhatIfProModal } from './ExcelWhatIfModals';
import { SheetGoalSeekScenarioModal } from './SheetGoalSeekScenarioModal';
import {
  applySmartTableToSheet,
  ColumnStatsDrawer,
  FilterViewsModal,
  SmartCleanupModal,
  SmartTableBuilderModal,
  STATUS_DROPDOWN_COLOR_PRESET,
} from './GoogleSheetsWorkspaceWidgets';

interface ExcelEditorProps {
  title: string;
  payload: ExcelPayload;
  lang: AppLanguage;
  allDocs?: OfficeDocument[];
  onChange: (next: ExcelPayload) => void;
  onLocationChange?: (label: string) => void;
  onCreateDoc?: (type: DocType) => void;
  onOpenDoc?: (docId: string) => void;
  onSaveNow?: () => void;
  onSaveAs?: (newTitle: string, folder: string) => void;
  onCreateWordDoc?: (docTitle: string, wordPayload: WordPayload) => void;
  onCreatePptDoc?: (deckTitle: string, pptPayload: PptPayload) => void;
  showAiPanel: boolean;
  onCloseAiPanel: () => void;
}

interface AiAnalysisResult {
  executiveSummary: string;
  insights: string[];
  anomalies: string[];
  suggestedFormulas: {
    label: string;
    targetCell: string;
    formula: string;
    explanation: string;
  }[];
}

type ExcelTab = 'home' | 'formulas' | 'data';

const COLS_COUNT = 26; // Max A..Z for imports/exports; visible sheet grid uses activeColsCount
const DEFAULT_ROW_HEIGHT = 32;
const CHART_COLORS = ['#1d4ed8', '#059669', '#ea580c', '#7c3aed', '#0891b2', '#d97706'];
const FILL_PALETTE = ['', '#f1f5f9', '#ecfdf5', '#eff6ff', '#fef3c7', '#fee2e2', '#f3e8ff'];
const TEXT_PALETTE = ['#0f172a', '#1d4ed8', '#059669', '#dc2626', '#d97706', '#7c3aed'];

export const ExcelEditor: React.FC<ExcelEditorProps> = ({
  title,
  payload,
  lang,
  allDocs = [],
  onChange,
  onLocationChange,
  onCreateDoc,
  onOpenDoc,
  onSaveNow,
  onSaveAs,
  onCreateWordDoc,
  onCreatePptDoc,
  showAiPanel,
  onCloseAiPanel,
}) => {
  const [excelTab, setExcelTab] = useState<ExcelTab>('home');
  const [anchorCell, setAnchorCell] = useState<string>('A1');
  const [focusCell, setFocusCell] = useState<string>('A1');
  const [isDraggingRange, setIsDraggingRange] = useState(false);
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [rowCount, setRowCount] = useState<number>(30);
  const [showChartPanel, setShowChartPanel] = useState<boolean>(false);
  const [showFunctionLib, setShowFunctionLib] = useState<boolean>(false);
  const [filterQuery, setFilterQuery] = useState<string>('');
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [resizingCol, setResizingCol] = useState<{ col: string; startX: number; startW: number; currentW: number } | null>(null);
  const [resizingRow, setResizingRow] = useState<{ row: number; startY: number; startH: number; currentH: number } | null>(null);
  const [fillDragTarget, setFillDragTarget] = useState<string | null>(null);
  const [isDraggingFillHandle, setIsDraggingFillHandle] = useState(false);
  const [formatPainterStyle, setFormatPainterStyle] = useState<CellStyle | null>(null);
  const [formatPainterLocked, setFormatPainterLocked] = useState(false);
  const [showCellSizeModal, setShowCellSizeModal] = useState(false);
  const [showProToolkitModal, setShowProToolkitModal] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [gridZoom, setGridZoom] = useState<number>(100);
  const [showPivotModal, setShowPivotModal] = useState(false);
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [showOcrModal, setShowOcrModal] = useState(false);
  const [backstageTab, setBackstageTab] = useState<BackstageTab | null>(null);
  const [showGoalSeek, setShowGoalSeek] = useState(false);
  const [showDataTools, setShowDataTools] = useState(false);
  const [showSparklineModal, setShowSparklineModal] = useState(false);
  // Excel Pro+ (B1–B10) state
  const [showCondFormatModal, setShowCondFormatModal] = useState(false);
  const [activeFilterCol, setActiveFilterCol] = useState<string | null>(null);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showFinanceToolkit, setShowFinanceToolkit] = useState(false);
  const [showCopilotModal, setShowCopilotModal] = useState(false);
  const [showCellImageModal, setShowCellImageModal] = useState(false);
  const [showPowerCleanModal, setShowPowerCleanModal] = useState(false);
  const [showVnCalcModal, setShowVnCalcModal] = useState(false);
  const [showVietQrModal, setShowVietQrModal] = useState(false);
  const [showPdfStudioModal, setShowPdfStudioModal] = useState(false);
  const [nameHistoryTab, setNameHistoryTab] = useState<'names' | 'history' | null>(null);
  const [traceMode, setTraceMode] = useState<'none' | 'precedents' | 'dependents'>('none');
  const [recordingMacro, setRecordingMacro] = useState(false);
  const [macroSteps, setMacroSteps] = useState<
    Array<
      | { kind: 'style'; patch: Partial<CellStyle> }
      | { kind: 'sort'; dir: 'asc' | 'desc' }
      | { kind: 'fill'; dir: 'down' | 'right' }
    >
  >([]);
  const [toastMsg, setToastMsg] = useState('');
  const [showConsolidateModal, setShowConsolidateModal] = useState(false);
  const [showVnEncodingModal, setShowVnEncodingModal] = useState(false);
  const [showAesVaultModal, setShowAesVaultModal] = useState(false);
  const [formulaBarFocused, setFormulaBarFocused] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [showBatchInvoiceModal, setShowBatchInvoiceModal] = useState(false);
  const [exportingCrossApp, setExportingCrossApp] = useState<'word' | 'ppt' | null>(null);
  const [whatIfTab, setWhatIfTab] = useState<'goalseek' | 'scenarios' | 'audit' | 'validation' | null>(null);
  const [showColumnStats, setShowColumnStats] = useState(false);
  const [showFilterViewsModal, setShowFilterViewsModal] = useState(false);
  const [showSmartTableModal, setShowSmartTableModal] = useState(false);
  const [showSmartCleanupModal, setShowSmartCleanupModal] = useState(false);
  const [showCalcGoalSeekModal, setShowCalcGoalSeekModal] = useState(false);
  const tableRef = useRef<HTMLTableElement | null>(null);
  const toggleShowFormulasRef = useRef<() => void>(() => {});

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? '' : curr)), 3200);
  };

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        onSaveNow?.();
        notify(lang === 'vi' ? 'Đã lưu bảng tính!' : 'Workbook saved!');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setBackstageTab('print');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setShowFindReplace((v) => !v);
      } else if (e.key === 'Escape') {
        setFormatPainterStyle(null);
        setFormatPainterLocked(false);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === '`' || e.code === 'Backquote')) {
        e.preventDefault();
        toggleShowFormulasRef.current();
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [lang, onSaveNow]);

  // Undo/Redo stack
  const undoStackRef = useRef<ExcelPayload[]>([]);
  const redoStackRef = useRef<ExcelPayload[]>([]);

  // AI State
  const [aiMode, setAiMode] = useState<'analyze' | 'generate'>('analyze');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState<AiAnalysisResult | null>(null);

  const activeSheet: ExcelSheet = useMemo(() => {
    return (
      payload.sheets.find((s) => s.id === payload.activeSheetId) ||
      payload.sheets[0] || {
        id: 'sheet_1',
        name: 'Sheet 1',
        cells: {},
        styles: {},
      }
    );
  }, [payload]);

  const commitChange = (next: ExcelPayload) => {
    undoStackRef.current = [...undoStackRef.current.slice(-29), payload];
    redoStackRef.current = [];
    onChange(next);
  };

  const handleBatchInvoicesToSheet = (rows: ExtractedInvoiceRow[]) => {
    if (!rows.length) return;
    const cells: Record<string, string> = {
      A1: 'Ngày HĐ',
      B1: 'Số hóa đơn',
      C1: 'Nhà cung cấp',
      D1: 'Mã số thuế',
      E1: 'Tiền hàng',
      F1: 'Thuế VAT',
      G1: 'Tổng cộng',
      H1: 'Phân loại',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1'].forEach((ref) => {
      styles[ref] = { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'center' };
    });

    rows.forEach((r, idx) => {
      const rn = idx + 2;
      cells[`A${rn}`] = r.date || '';
      cells[`B${rn}`] = r.invoiceNo || '';
      cells[`C${rn}`] = r.vendor || '';
      cells[`D${rn}`] = r.taxId || '';
      cells[`E${rn}`] = String(r.subtotal || 0);
      cells[`F${rn}`] = String(r.vat || 0);
      cells[`G${rn}`] = `=E${rn}+F${rn}`;
      cells[`H${rn}`] = r.category || 'Chi phí vận hành';
      styles[`E${rn}`] = { format: 'vnd', align: 'right' };
      styles[`F${rn}`] = { format: 'vnd', align: 'right' };
      styles[`G${rn}`] = { format: 'vnd', bold: true, align: 'right', color: '#047857' };
    });

    const totalRow = rows.length + 2;
    cells[`A${totalRow}`] = 'TỔNG CỘNG';
    cells[`C${totalRow}`] = `${rows.length} hóa đơn`;
    cells[`E${totalRow}`] = `=SUM(E2:E${totalRow - 1})`;
    cells[`F${totalRow}`] = `=SUM(F2:F${totalRow - 1})`;
    cells[`G${totalRow}`] = `=SUM(G2:G${totalRow - 1})`;
    ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].forEach((col) => {
      styles[`${col}${totalRow}`] = {
        bold: true,
        bg: '#eff6ff',
        color: '#1e3a8a',
        format: ['E', 'F', 'G'].includes(col) ? 'vnd' : undefined,
        align: ['E', 'F', 'G'].includes(col) ? 'right' : 'left',
      };
    });

    const newSheetId = `sheet_inv_${Date.now()}`;
    const newSheet: ExcelSheet = {
      id: newSheetId,
      name: `Bảng kê HĐ (${rows.length})`,
      cells,
      styles,
      colWidths: { A: 105, B: 100, C: 220, D: 115, E: 125, F: 110, G: 135, H: 145 },
      freezeRow1: true,
      colCount: 10,
    };

    commitChange({
      ...payload,
      activeSheetId: newSheetId,
      sheets: [...payload.sheets, newSheet],
    });
    notify(`Đã tạo sheet "Bảng kê HĐ (${rows.length})" kèm công thức =SUM() tự động!`);
  };

  const handleExportExcelToWord = async () => {
    if (!onCreateWordDoc) return;
    setExportingCrossApp('word');
    try {
      const snap = extractExcelSheetSnapshot(payload);
      let aiAnalysisHtml: string | undefined;
      try {
        const res = await fetch('/api/ai/excel-to-doc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            target: 'word',
            title,
            sheetName: snap.sheetName,
            headers: snap.headers,
            rows: snap.rows.slice(0, 15),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data?.analysisHtml === 'string' && data.analysisHtml.trim()) {
            aiAnalysisHtml = data.analysisHtml;
          }
        }
      } catch {
        // Fallback to structured deterministic report below
      }
      const wordPayload = buildWordReportFromExcelSnapshot(title || snap.sheetName, snap, aiAnalysisHtml);
      onCreateWordDoc(`Báo cáo Phân tích - ${title || snap.sheetName}`, wordPayload);
      notify('Đã xuất Báo cáo Word kèm KPI & Biểu đồ SVG từ bảng tính!');
    } finally {
      setExportingCrossApp(null);
    }
  };

  const handleExportExcelToPpt = async () => {
    if (!onCreatePptDoc) return;
    setExportingCrossApp('ppt');
    try {
      const snap = extractExcelSheetSnapshot(payload);
      const pptPayload = buildPptDeckFromExcelSnapshot(title || snap.sheetName, snap);
      onCreatePptDoc(`Slide Báo cáo - ${title || snap.sheetName}`, pptPayload);
      notify('Đã tạo Bộ Slide PowerPoint 3 trang kèm KPI trực quan từ bảng tính!');
    } finally {
      setExportingCrossApp(null);
    }
  };

  const handleUndo = () => {
    if (undoStackRef.current.length === 0) return;
    const prev = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current.slice(-29), payload];
    onChange(prev);
  };

  const handleRedo = () => {
    if (redoStackRef.current.length === 0) return;
    const next = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current.slice(-29), payload];
    onChange(next);
  };

  const updateActiveSheet = (updater: (sheet: ExcelSheet) => ExcelSheet) => {
    const nextSheets = payload.sheets.map((s) => (s.id === activeSheet.id ? updater(s) : s));
    commitChange({ ...payload, sheets: nextSheets });
  };

  const selectedRangeCells = useMemo(() => {
    const list = expandRange(anchorCell, focusCell);
    return list.length > 0 ? list : [anchorCell];
  }, [anchorCell, focusCell]);

  const selectedSet = useMemo(() => new Set(selectedRangeCells), [selectedRangeCells]);

  const selectionLabel = anchorCell === focusCell ? anchorCell : `${anchorCell}:${focusCell}`;

  const setCellRaw = (cellKey: string, value: string) => {
    if (
      activeSheet.protected &&
      (activeSheet.cells[cellKey] || '').startsWith('=') &&
      !(activeSheet.unlockedCells || []).includes(cellKey)
    ) {
      notify(
        lang === 'vi'
          ? `Ô công thức ${cellKey} đang được khóa bảo vệ! Bấm "Mở khóa Sheet" để chỉnh sửa.`
          : `Formula cell ${cellKey} is protected!`
      );
      return;
    }
    updateActiveSheet((s) => {
      const oldVal = s.cells[cellKey] ?? '';
      const nextCells = { ...s.cells };
      if (value === '') delete nextCells[cellKey];
      else nextCells[cellKey] = value;
      const nextHistory =
        oldVal !== value
          ? [
              {
                id: `eh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                cell: cellKey,
                oldVal,
                newVal: value,
                author: lang === 'vi' ? 'Bạn' : 'You',
                timestamp: Date.now(),
              },
              ...(s.editHistory || []),
            ].slice(0, 80)
          : s.editHistory;
      return { ...s, cells: nextCells, editHistory: nextHistory };
    });
  };

  toggleShowFormulasRef.current = () => {
    updateActiveSheet((s) => {
      const next = !s.showFormulas;
      notify(
        next
          ? lang === 'vi'
            ? 'Đã bật chế độ Hiện tất cả Công thức (Ctrl+`)'
            : 'Show Formulas enabled (Ctrl+`)'
          : lang === 'vi'
          ? 'Đã quay lại chế độ hiển thị giá trị tính toán'
          : 'Returned to calculated values'
      );
      return { ...s, showFormulas: next };
    });
  };

  // Apply style patch to ALL cells in the selected range!
  const updateRangeStyle = (patch: Partial<CellStyle>) => {
    if (recordingMacro) {
      setMacroSteps((prev) => [...prev, { kind: 'style', patch }]);
    }
    updateActiveSheet((s) => {
      const nextStyles = { ...s.styles };
      for (const k of selectedRangeCells) {
        nextStyles[k] = { ...(nextStyles[k] || {}), ...patch };
      }
      return { ...s, styles: nextStyles };
    });
  };

  const selectSingleCell = (key: string) => {
    setAnchorCell(key);
    setFocusCell(key);
    onLocationChange?.(`${activeSheet.name} · ${key}`);
  };

  const selectedStyle = activeSheet.styles[anchorCell] || {};
  const selectedRaw = activeSheet.cells[anchorCell] ?? '';

  const evaluatedMap = useMemo(() => {
    const map: Record<string, string | number | boolean> = {};
    for (const key of Object.keys(activeSheet.cells)) {
      map[key] = evaluateCell(key, activeSheet.cells, new Set(), activeSheet.namedRanges);
    }
    return map;
  }, [activeSheet.cells, activeSheet.namedRanges]);

  // Max numeric value per column for Data Bars conditional formatting
  const colMaxNumeric = useMemo(() => {
    const maxMap: Record<string, number> = {};
    if (!activeSheet.showDataBars) return maxMap;
    for (const [k, v] of Object.entries(evaluatedMap)) {
      if (typeof v === 'number' && v > 0) {
        const col = k.replace(/\d+$/, '');
        maxMap[col] = Math.max(maxMap[col] || 0, v);
      }
    }
    return maxMap;
  }, [evaluatedMap, activeSheet.showDataBars]);

  // B1. Compute Conditional Formatting Styles (Color Scales, Icon Sets, Duplicates, Top 10%, Above/Below Avg)
  const conditionalStyleMap = useMemo(() => {
    const map: Record<string, { bg?: string; color?: string; icon?: string }> = {};
    const rules = activeSheet.conditionalRules || [];
    if (rules.length === 0) return map;

    for (const rule of rules) {
      const parts = rule.range.split(':');
      const keys = parts.length === 2 ? expandRange(parts[0].trim(), parts[1].trim()) : [rule.range.trim()];
      if (keys.length === 0) continue;

      if (rule.kind === 'duplicates') {
        const counts = new Map<string, number>();
        for (const k of keys) {
          const v = String(evaluatedMap[k] ?? '').trim();
          if (v) counts.set(v, (counts.get(v) || 0) + 1);
        }
        for (const k of keys) {
          const v = String(evaluatedMap[k] ?? '').trim();
          if (v && (counts.get(v) || 0) > 1) {
            map[k] = { ...map[k], bg: '#ffe4e6', color: '#be123c' };
          }
        }
        continue;
      }

      const numEntries: { k: string; val: number }[] = [];
      for (const k of keys) {
        const rawV = evaluatedMap[k];
        if (typeof rawV === 'number' && Number.isFinite(rawV)) {
          numEntries.push({ k, val: rawV });
        }
      }
      if (numEntries.length === 0) continue;

      const vals = numEntries.map((e) => e.val);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const span = max - min || 1;
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;

      if (rule.kind === 'color_scale_gyr') {
        for (const { k, val } of numEntries) {
          const ratio = (val - min) / span;
          const hue = Math.round(ratio * 120); // 0=red, 60=yellow, 120=green
          map[k] = { ...map[k], bg: `hsl(${hue}, 78%, 88%)`, color: '#0f172a' };
        }
      } else if (rule.kind === 'color_scale_blue') {
        for (const { k, val } of numEntries) {
          const ratio = (val - min) / span;
          const light = Math.round(97 - ratio * 28);
          map[k] = { ...map[k], bg: `hsl(214, 88%, ${light}%)`, color: '#0f172a' };
        }
      } else if (rule.kind === 'icon_arrows') {
        for (const { k, val } of numEntries) {
          const ratio = (val - min) / span;
          const icon = ratio >= 0.66 ? '▲' : ratio >= 0.33 ? '►' : '▼';
          map[k] = { ...map[k], icon };
        }
      } else if (rule.kind === 'icon_traffic') {
        for (const { k, val } of numEntries) {
          const ratio = (val - min) / span;
          const icon = ratio >= 0.66 ? '🟢' : ratio >= 0.33 ? '🟡' : '🔴';
          map[k] = { ...map[k], icon };
        }
      } else if (rule.kind === 'top10pct') {
        const sortedDesc = [...vals].sort((a, b) => b - a);
        const cutoffIdx = Math.max(0, Math.ceil(sortedDesc.length * 0.1) - 1);
        const threshold = sortedDesc[cutoffIdx];
        for (const { k, val } of numEntries) {
          if (val >= threshold) {
            map[k] = { ...map[k], bg: '#dcfce7', color: '#166534' };
          }
        }
      } else if (rule.kind === 'above_avg') {
        for (const { k, val } of numEntries) {
          if (val > avg) map[k] = { ...map[k], bg: '#d1fae5', color: '#065f46' };
        }
      } else if (rule.kind === 'below_avg') {
        for (const { k, val } of numEntries) {
          if (val < avg) map[k] = { ...map[k], bg: '#ffedd5', color: '#9a3412' };
        }
      }
    }
    return map;
  }, [activeSheet.conditionalRules, evaluatedMap]);

  // B2. Formula Auditing (Trace Precedents & Trace Dependents)
  const auditHighlights = useMemo(() => {
    const precedents = new Set<string>();
    const dependents = new Set<string>();
    if (traceMode === 'none') return { precedents, dependents };

    if (traceMode === 'precedents') {
      const raw = activeSheet.cells[anchorCell] || '';
      for (const ref of extractFormulaReferences(raw, activeSheet.namedRanges)) {
        precedents.add(ref);
      }
    } else if (traceMode === 'dependents') {
      for (const [k, raw] of Object.entries(activeSheet.cells)) {
        if (!raw.startsWith('=')) continue;
        const refs = extractFormulaReferences(raw, activeSheet.namedRanges);
        if (refs.includes(anchorCell)) dependents.add(k);
      }
    }
    return { precedents, dependents };
  }, [traceMode, anchorCell, activeSheet.cells, activeSheet.namedRanges]);

  // Dynamic visible columns (14..26) & Hidden Columns/Rows support
  const activeColsCount = Math.max(14, Math.min(26, activeSheet.colCount || 14));
  const hiddenColsSet = useMemo(() => new Set(activeSheet.hiddenCols || []), [activeSheet.hiddenCols]);
  const hiddenRowsSet = useMemo(() => new Set(activeSheet.hiddenRows || []), [activeSheet.hiddenRows]);
  const visibleColIndices = useMemo(() => {
    const arr: number[] = [];
    for (let ci = 0; ci < activeColsCount; ci++) {
      if (!hiddenColsSet.has(colIndexToLetter(ci))) arr.push(ci);
    }
    return arr;
  }, [activeColsCount, hiddenColsSet]);

  const getRowHeight = (r: number) => activeSheet.rowHeights?.[r] ?? DEFAULT_ROW_HEIGHT;
  const getColWidth = (colLetter: string, ci: number) =>
    activeSheet.colWidths?.[colLetter] ?? (ci === 0 ? 185 : 132);

  // B9. Precompute sticky left & top offsets for custom multi-column/row Freeze Panes
  const freezeRowsCount = activeSheet.freezeRows ?? (activeSheet.freezeRow1 === false ? 0 : 1);
  const freezeColsCount = activeSheet.freezeCols ?? 0;
  const colLeftOffsets = useMemo(() => {
    const offsets: Record<number, number> = {};
    let acc = 44; // Row number header column w-11 (44px)
    for (const ci of visibleColIndices) {
      offsets[ci] = acc;
      const colLetter = colIndexToLetter(ci);
      acc += activeSheet.colWidths?.[colLetter] ?? (ci === 0 ? 185 : 132);
    }
    return offsets;
  }, [activeSheet.colWidths, visibleColIndices]);

  const rowTopOffsets = useMemo(() => {
    const offsets: Record<number, number> = {};
    let acc = 32; // Header height h-8 (32px)
    for (let r = 1; r <= rowCount; r++) {
      if (hiddenRowsSet.has(r)) continue;
      offsets[r] = acc;
      acc += activeSheet.rowHeights?.[r] ?? DEFAULT_ROW_HEIGHT;
    }
    return offsets;
  }, [activeSheet.rowHeights, rowCount, hiddenRowsSet]);

  const selectedBounds = useMemo(() => {
    const s = parseCellRef(anchorCell) || { col: 0, row: 1 };
    const e = parseCellRef(focusCell) || s;
    const rows: number[] = [];
    for (let r = Math.min(s.row, e.row); r <= Math.max(s.row, e.row); r++) rows.push(r);
    const cols: string[] = [];
    for (let c = Math.min(s.col, e.col); c <= Math.max(s.col, e.col); c++) cols.push(colIndexToLetter(c));
    return {
      minR: Math.min(s.row, e.row),
      maxR: Math.max(s.row, e.row),
      minC: Math.min(s.col, e.col),
      maxC: Math.max(s.col, e.col),
      rows,
      cols,
    };
  }, [anchorCell, focusCell]);

  // Live Excel Bottom Status Bar stats for the currently selected range
  const selectionStats = useMemo(() => {
    const nums: number[] = [];
    let nonEmpty = 0;
    for (const k of selectedRangeCells) {
      const v = evaluatedMap[k];
      if (v !== undefined && v !== '') nonEmpty++;
      if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
    }
    const sum = nums.reduce((a, b) => a + b, 0);
    const avg = nums.length ? sum / nums.length : 0;
    const min = nums.length ? Math.min(...nums) : 0;
    const max = nums.length ? Math.max(...nums) : 0;
    return { count: nonEmpty, numCount: nums.length, sum, avg, min, max };
  }, [selectedRangeCells, evaluatedMap]);

  // Compute merge lookup maps (top-left spans & covered cells to skip)
  const mergeLayout = useMemo(() => {
    const spans = new Map<string, { colSpan: number; rowSpan: number }>();
    const covered = new Set<string>();
    for (const mg of activeSheet.merges || []) {
      const s = parseCellRef(mg.start);
      const e = parseCellRef(mg.end);
      if (!s || !e) continue;
      const minC = Math.min(s.col, e.col);
      const maxC = Math.max(s.col, e.col);
      const minR = Math.min(s.row, e.row);
      const maxR = Math.max(s.row, e.row);
      const topLeft = `${colIndexToLetter(minC)}${minR}`;
      spans.set(topLeft, { colSpan: maxC - minC + 1, rowSpan: maxR - minR + 1 });
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const k = `${colIndexToLetter(c)}${r}`;
          if (k !== topLeft) covered.add(k);
        }
      }
    }
    return { spans, covered };
  }, [activeSheet.merges]);

  const toggleMergeSelection = () => {
    const s = parseCellRef(anchorCell);
    const e = parseCellRef(focusCell);
    if (!s || !e) return;
    const minC = Math.min(s.col, e.col);
    const maxC = Math.max(s.col, e.col);
    const minR = Math.min(s.row, e.row);
    const maxR = Math.max(s.row, e.row);
    const startKey = `${colIndexToLetter(minC)}${minR}`;
    const endKey = `${colIndexToLetter(maxC)}${maxR}`;

    const existing = activeSheet.merges || [];
    const overlapping = existing.some((mg) => {
      const cells = expandRange(mg.start, mg.end);
      return cells.some((k) => selectedSet.has(k));
    });

    if (overlapping) {
      updateActiveSheet((sh) => ({
        ...sh,
        merges: (sh.merges || []).filter((mg) => !expandRange(mg.start, mg.end).some((k) => selectedSet.has(k))),
      }));
      notify(lang === 'vi' ? 'Đã bỏ gộp ô!' : 'Unmerged cells!');
      return;
    }

    if (startKey === endKey) {
      notify(lang === 'vi' ? 'Hãy kéo chọn từ 2 ô trở lên để gộp ô.' : 'Select at least 2 cells to merge.');
      return;
    }

    const nextMerge: ExcelMergeRange = { start: startKey, end: endKey };
    updateActiveSheet((sh) => ({
      ...sh,
      merges: [...(sh.merges || []), nextMerge],
      styles: {
        ...sh.styles,
        [startKey]: { ...(sh.styles[startKey] || {}), align: 'center', bold: true },
      },
    }));
    notify(lang === 'vi' ? `Đã gộp vùng ${startKey}:${endKey}!` : `Merged ${startKey}:${endKey}!`);
  };

  const applyDropdownValidation = (options: string[] | null) => {
    updateActiveSheet((sh) => {
      const nextVal = { ...(sh.validations || {}) };
      for (const k of selectedRangeCells) {
        if (!options || options.length === 0) delete nextVal[k];
        else nextVal[k] = options;
      }
      return { ...sh, validations: nextVal };
    });
    notify(
      options
        ? lang === 'vi'
          ? `Đã gắn danh sách chọn cho ${selectionLabel}`
          : `Applied dropdown to ${selectionLabel}`
        : lang === 'vi'
        ? 'Đã xóa danh sách chọn'
        : 'Removed dropdown validation'
    );
  };

  // Column width resize pointer events (36px .. 540px like Microsoft Excel)
  useEffect(() => {
    if (!resizingCol) return;
    const onMove = (e: MouseEvent) => {
      const nextW = Math.max(36, Math.min(540, Math.round(resizingCol.startW + (e.clientX - resizingCol.startX))));
      setResizingCol((curr) => (curr ? { ...curr, currentW: nextW } : null));
      const nextSheets = payload.sheets.map((s) =>
        s.id === activeSheet.id
          ? { ...s, colWidths: { ...(s.colWidths || {}), [resizingCol.col]: nextW } }
          : s
      );
      onChange({ ...payload, sheets: nextSheets });
    };
    const onUp = () => setResizingCol(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [resizingCol, payload, activeSheet.id, onChange]);

  // Row height resize pointer events (18px .. 320px like Microsoft Excel)
  useEffect(() => {
    if (!resizingRow) return;
    const onMove = (e: MouseEvent) => {
      const nextH = Math.max(18, Math.min(320, Math.round(resizingRow.startH + (e.clientY - resizingRow.startY))));
      setResizingRow((curr) => (curr ? { ...curr, currentH: nextH } : null));
      const nextSheets = payload.sheets.map((s) =>
        s.id === activeSheet.id
          ? { ...s, rowHeights: { ...(s.rowHeights || {}), [resizingRow.row]: nextH } }
          : s
      );
      onChange({ ...payload, sheets: nextSheets });
    };
    const onUp = () => setResizingRow(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [resizingRow, payload, activeSheet.id, onChange]);

  // AutoFit Column Widths based on actual formatted text & font size
  const autoFitColumns = (cols?: string[]) => {
    const targetCols = cols && cols.length > 0 ? cols : visibleColIndices.map((ci) => colIndexToLetter(ci));
    updateActiveSheet((sh) => {
      const nextWidths = { ...(sh.colWidths || {}) };
      for (const colLetter of targetCols) {
        let maxW = 64;
        for (let r = 1; r <= rowCount; r++) {
          const k = `${colLetter}${r}`;
          const st = sh.styles[k] || {};
          const ev = evaluatedMap[k];
          const txt = sh.showFormulas ? sh.cells[k] || '' : formatCellValue(ev ?? '', st.format, st.decimals);
          if (!txt) continue;
          const longestLine = txt.split('\n').reduce((m, line) => Math.max(m, line.length), 0);
          const fontPx = st.fontSize || 12;
          const est = Math.round(longestLine * (fontPx * 0.62) + (st.bold ? 14 : 8) + 22);
          if (est > maxW) maxW = est;
        }
        nextWidths[colLetter] = Math.max(48, Math.min(440, maxW));
      }
      return { ...sh, colWidths: nextWidths };
    });
    notify(lang === 'vi' ? 'Đã AutoFit độ rộng cột theo nội dung!' : 'AutoFitted column widths!');
  };

  // AutoFit Row Heights based on font size, line breaks, and wrapped text
  const autoFitRows = (rows?: number[]) => {
    const targetRows = rows && rows.length > 0 ? rows : Array.from({ length: rowCount }, (_, i) => i + 1);
    updateActiveSheet((sh) => {
      const nextHeights = { ...(sh.rowHeights || {}) };
      for (const r of targetRows) {
        let maxH = 26;
        for (const ci of visibleColIndices) {
          const colLetter = colIndexToLetter(ci);
          const k = `${colLetter}${r}`;
          const st = sh.styles[k] || {};
          const ev = evaluatedMap[k];
          const txt = sh.showFormulas ? sh.cells[k] || '' : formatCellValue(ev ?? '', st.format, st.decimals);
          const fontPx = st.fontSize || 12;
          if (!txt) {
            if (sh.cellImages?.[k]) maxH = Math.max(maxH, 40);
            continue;
          }
          const colW = Math.max(40, (sh.colWidths?.[colLetter] ?? (ci === 0 ? 185 : 132)) - 16);
          const charsPerLine = Math.max(4, Math.floor(colW / (fontPx * 0.6)));
          let lines = 1;
          if (st.wrap) {
            lines = txt.split('\n').reduce((sum, seg) => sum + Math.max(1, Math.ceil(seg.length / charsPerLine)), 0);
          } else {
            lines = txt.split('\n').length;
          }
          const estH = Math.round(lines * (fontPx * 1.45) + 10);
          if (estH > maxH) maxH = estH;
        }
        nextHeights[r] = Math.max(20, Math.min(280, maxH));
      }
      return { ...sh, rowHeights: nextHeights };
    });
    notify(lang === 'vi' ? 'Đã AutoFit chiều cao hàng!' : 'AutoFitted row heights!');
  };

  // Smart Series AutoFill Helper (Drag-to-Autofill Fill Handle like Excel)
  const computeSmartSeriesValue = (srcVals: string[], stepOffset: number, rowDelta: number, colDelta: number): string => {
    const base = srcVals[0] ?? '';
    if (base.startsWith('=')) {
      return shiftFormulaRefs(base, rowDelta, colDelta);
    }
    // 2+ numeric seed cells -> arithmetic progression
    if (srcVals.length >= 2) {
      const nums = srcVals.map((v) => Number(v.replace(/,/g, '').trim()));
      if (nums.every((n) => !Number.isNaN(n) && vNonEmpty(srcVals))) {
        const diff = nums[1] - nums[0];
        return String(nums[nums.length - 1] + diff * stepOffset);
      }
    }
    // Pattern "Prefix + Number" (e.g. "Tháng 1", "Quý 1", "NV01", "SP-001")
    const seqMatch = base.match(/^(.*?)(\d+)$/);
    if (seqMatch) {
      const [, prefix, numStr] = seqMatch;
      const nextNum = parseInt(numStr, 10) + stepOffset;
      const padded = numStr.length > 1 && numStr.startsWith('0') ? String(nextNum).padStart(numStr.length, '0') : String(nextNum);
      return `${prefix}${padded}`;
    }
    // Date DD/MM/YYYY -> +1 day per step
    const dateMatch = base.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dateMatch) {
      const d = new Date(Number(dateMatch[3]), Number(dateMatch[2]) - 1, Number(dateMatch[1]));
      d.setDate(d.getDate() + stepOffset);
      return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    }
    // Single pure number -> copy or increment by 1 if integer <= 10000
    const singleNum = Number(base.trim());
    if (base.trim() !== '' && !Number.isNaN(singleNum) && Number.isInteger(singleNum) && Math.abs(singleNum) <= 9999) {
      return String(singleNum + stepOffset);
    }
    return srcVals[(stepOffset - 1) % srcVals.length] ?? base;
  };

  const vNonEmpty = (arr: string[]) => arr.every((v) => v.trim() !== '');

  // Commit Fill Handle Drag on mouseup
  useEffect(() => {
    if (!isDraggingFillHandle) return;
    const onUp = () => {
      if (fillDragTarget) {
        const targetPos = parseCellRef(fillDragTarget);
        if (targetPos) {
          const { minR, maxR, minC, maxC } = selectedBounds;
          const downRows = targetPos.row - maxR;
          const rightCols = targetPos.col - maxC;

          if (downRows > 0 && downRows >= rightCols) {
            updateActiveSheet((sh) => {
              const nextCells = { ...sh.cells };
              const nextStyles = { ...sh.styles };
              for (let c = minC; c <= maxC; c++) {
                const colL = colIndexToLetter(c);
                const srcVals: string[] = [];
                for (let r = minR; r <= maxR; r++) srcVals.push(sh.cells[`${colL}${r}`] ?? '');
                const srcLen = maxR - minR + 1;
                const templateStyle = sh.styles[`${colL}${maxR}`];
                for (let step = 1; step <= downRows; step++) {
                  const destR = maxR + step;
                  const destKey = `${colL}${destR}`;
                  const srcRefRow = minR + ((step - 1) % srcLen);
                  const srcRaw = sh.cells[`${colL}${srcRefRow}`] ?? '';
                  nextCells[destKey] = srcRaw.startsWith('=')
                    ? shiftFormulaRefs(srcRaw, destR - srcRefRow, 0)
                    : computeSmartSeriesValue(srcVals, step, destR - minR, 0);
                  if (templateStyle) nextStyles[destKey] = { ...templateStyle };
                }
              }
              return { ...sh, cells: nextCells, styles: nextStyles };
            });
            setFocusCell(`${colIndexToLetter(maxC)}${targetPos.row}`);
            notify(lang === 'vi' ? `Đã AutoFill xuống ${downRows} hàng!` : `AutoFilled down ${downRows} rows!`);
          } else if (rightCols > 0) {
            updateActiveSheet((sh) => {
              const nextCells = { ...sh.cells };
              const nextStyles = { ...sh.styles };
              for (let r = minR; r <= maxR; r++) {
                const srcVals: string[] = [];
                for (let c = minC; c <= maxC; c++) srcVals.push(sh.cells[`${colIndexToLetter(c)}${r}`] ?? '');
                const srcLen = maxC - minC + 1;
                const templateStyle = sh.styles[`${colIndexToLetter(maxC)}${r}`];
                for (let step = 1; step <= rightCols; step++) {
                  const destC = maxC + step;
                  const destKey = `${colIndexToLetter(destC)}${r}`;
                  const srcRefCol = minC + ((step - 1) % srcLen);
                  const srcRaw = sh.cells[`${colIndexToLetter(srcRefCol)}${r}`] ?? '';
                  nextCells[destKey] = srcRaw.startsWith('=')
                    ? shiftFormulaRefs(srcRaw, 0, destC - srcRefCol)
                    : computeSmartSeriesValue(srcVals, step, 0, destC - minC);
                  if (templateStyle) nextStyles[destKey] = { ...templateStyle };
                }
              }
              return { ...sh, cells: nextCells, styles: nextStyles };
            });
            setFocusCell(`${colIndexToLetter(targetPos.col)}${maxR}`);
            notify(lang === 'vi' ? `Đã AutoFill sang phải ${rightCols} cột!` : `AutoFilled right ${rightCols} cols!`);
          }
        }
      }
      setIsDraggingFillHandle(false);
      setFillDragTarget(null);
    };
    window.addEventListener('mouseup', onUp);
    return () => window.removeEventListener('mouseup', onUp);
  }, [isDraggingFillHandle, fillDragTarget, selectedBounds, lang]);

  // Excel Find & Replace handlers
  const handleExcelFindNext = () => {
    const q = findQuery.trim().toLowerCase();
    if (!q) return;
    const keys: string[] = [];
    for (let r = 1; r <= rowCount; r++) {
      for (let c = 0; c < activeColsCount; c++) {
        keys.push(`${colIndexToLetter(c)}${r}`);
      }
    }
    const startIdx = Math.max(0, keys.indexOf(anchorCell) + 1);
    const ordered = [...keys.slice(startIdx), ...keys.slice(0, startIdx)];
    const found = ordered.find((k) => {
      const raw = String(activeSheet.cells[k] ?? '').toLowerCase();
      const ev = String(evaluatedMap[k] ?? '').toLowerCase();
      return raw.includes(q) || ev.includes(q);
    });
    if (found) {
      selectSingleCell(found);
      notify(lang === 'vi' ? `Tìm thấy tại ô ${found}` : `Found at ${found}`);
    } else {
      notify(lang === 'vi' ? 'Không tìm thấy kết quả phù hợp.' : 'No matching cell found.');
    }
  };

  const handleExcelReplaceAll = () => {
    const q = findQuery.trim();
    if (!q) return;
    let count = 0;
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    updateActiveSheet((sh) => {
      const nextCells = { ...sh.cells };
      for (const [k, v] of Object.entries(nextCells)) {
        if (!v) continue;
        const replaced = v.replace(regex, replaceText);
        if (replaced !== v) {
          nextCells[k] = replaced;
          count++;
        }
      }
      return { ...sh, cells: nextCells };
    });
    notify(
      lang === 'vi'
        ? `Đã thay thế trong ${count} ô trên sheet "${activeSheet.name}"!`
        : `Replaced across ${count} cells!`
    );
  };

  // Global keyboard shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+C, Ctrl+V, Delete)
  const handleGridKeyDown = async (e: React.KeyboardEvent) => {
    if (editingCell) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      handleUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      handleRedo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      const s = parseCellRef(anchorCell);
      const end = parseCellRef(focusCell);
      if (!s || !end) return;
      const lines: string[] = [];
      for (let r = Math.min(s.row, end.row); r <= Math.max(s.row, end.row); r++) {
        const vals: string[] = [];
        for (let c = Math.min(s.col, end.col); c <= Math.max(s.col, end.col); c++) {
          const k = `${colIndexToLetter(c)}${r}`;
          vals.push(String(activeSheet.cells[k] ?? ''));
        }
        lines.push(vals.join('\t'));
      }
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
      } catch {
        // ignore clipboard denial
      }
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      updateActiveSheet((s) => {
        const nextCells = { ...s.cells };
        selectedRangeCells.forEach((k) => delete nextCells[k]);
        return { ...s, cells: nextCells };
      });
      return;
    }
    const pos = parseCellRef(anchorCell);
    if (!pos) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectSingleCell(`${colIndexToLetter(pos.col)}${Math.min(rowCount, pos.row + 1)}`);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectSingleCell(`${colIndexToLetter(pos.col)}${Math.max(1, pos.row - 1)}`);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      selectSingleCell(`${colIndexToLetter(Math.min(COLS_COUNT - 1, pos.col + 1))}${pos.row}`);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      selectSingleCell(`${colIndexToLetter(Math.max(0, pos.col - 1))}${pos.row}`);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      setEditingCell(anchorCell);
    }
  };

  // Multi-cell TSV paste support (paste directly from real Excel or Google Sheets!)
  const handleGridPaste = (e: React.ClipboardEvent) => {
    if (editingCell) return;
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    const start = parseCellRef(anchorCell);
    if (!start) return;
    e.preventDefault();
    const rows = text.replace(/\r/g, '').split('\n').filter((line, idx, arr) => idx < arr.length - 1 || line !== '');
    updateActiveSheet((s) => {
      const nextCells = { ...s.cells };
      rows.forEach((line, rOff) => {
        line.split('\t').forEach((val, cOff) => {
          if (start.col + cOff < COLS_COUNT && start.row + rOff <= 80) {
            const k = `${colIndexToLetter(start.col + cOff)}${start.row + rOff}`;
            nextCells[k] = val;
          }
        });
      });
      return { ...s, cells: nextCells };
    });
  };

  // Smart Fill Down / Fill Right with Excel relative formula reference shifting
  const handleFill = (direction: 'down' | 'right') => {
    if (recordingMacro) {
      setMacroSteps((prev) => [...prev, { kind: 'fill', dir: direction }]);
    }
    const s = parseCellRef(anchorCell);
    const e = parseCellRef(focusCell);
    if (!s || !e) return;
    const minC = Math.min(s.col, e.col);
    const maxC = Math.max(s.col, e.col);
    const minR = Math.min(s.row, e.row);
    const maxR = Math.max(s.row, e.row);

    updateActiveSheet((sh) => {
      const nextCells = { ...sh.cells };
      const nextStyles = { ...sh.styles };
      if (direction === 'down') {
        for (let c = minC; c <= maxC; c++) {
          const srcKey = `${colIndexToLetter(c)}${minR}`;
          const srcVal = sh.cells[srcKey] ?? '';
          const srcStyle = sh.styles[srcKey];
          const srcNum = srcVal !== '' && !srcVal.startsWith('=') && !Number.isNaN(Number(srcVal)) ? Number(srcVal) : null;
          for (let r = minR + 1; r <= maxR; r++) {
            const dstKey = `${colIndexToLetter(c)}${r}`;
            if (srcVal.startsWith('=')) {
              nextCells[dstKey] = shiftFormulaRefs(srcVal, 0, r - minR);
            } else if (srcNum !== null) {
              nextCells[dstKey] = String(srcNum + (r - minR));
            } else {
              nextCells[dstKey] = srcVal;
            }
            if (srcStyle) nextStyles[dstKey] = { ...srcStyle };
          }
        }
      } else {
        for (let r = minR; r <= maxR; r++) {
          const srcKey = `${colIndexToLetter(minC)}${r}`;
          const srcVal = sh.cells[srcKey] ?? '';
          const srcStyle = sh.styles[srcKey];
          for (let c = minC + 1; c <= maxC; c++) {
            const dstKey = `${colIndexToLetter(c)}${r}`;
            nextCells[dstKey] = srcVal.startsWith('=') ? shiftFormulaRefs(srcVal, c - minC, 0) : srcVal;
            if (srcStyle) nextStyles[dstKey] = { ...srcStyle };
          }
        }
      }
      return { ...sh, cells: nextCells, styles: nextStyles };
    });
  };

  // Insert / Delete Row or Column at active cell
  const mutateRowStructure = (mode: 'insert' | 'delete') => {
    const pos = parseCellRef(anchorCell);
    if (!pos) return;
    const targetRow = pos.row;
    updateActiveSheet((s) => {
      const nextCells: Record<string, string> = {};
      const nextStyles: Record<string, CellStyle> = {};
      for (const [k, val] of Object.entries(s.cells)) {
        const p = parseCellRef(k);
        if (!p) continue;
        if (mode === 'insert') {
          const nr = p.row >= targetRow ? p.row + 1 : p.row;
          nextCells[`${colIndexToLetter(p.col)}${nr}`] = val;
        } else {
          if (p.row === targetRow) continue;
          const nr = p.row > targetRow ? p.row - 1 : p.row;
          nextCells[`${colIndexToLetter(p.col)}${nr}`] = val;
        }
      }
      for (const [k, st] of Object.entries(s.styles)) {
        const p = parseCellRef(k);
        if (!p) continue;
        if (mode === 'insert') {
          const nr = p.row >= targetRow ? p.row + 1 : p.row;
          nextStyles[`${colIndexToLetter(p.col)}${nr}`] = st;
        } else {
          if (p.row === targetRow) continue;
          const nr = p.row > targetRow ? p.row - 1 : p.row;
          nextStyles[`${colIndexToLetter(p.col)}${nr}`] = st;
        }
      }
      return { ...s, cells: nextCells, styles: nextStyles };
    });
    if (mode === 'insert') setRowCount((r) => Math.min(80, r + 1));
  };

  const mutateColStructure = (mode: 'insert' | 'delete') => {
    const pos = parseCellRef(anchorCell);
    if (!pos) return;
    const targetCol = pos.col;
    updateActiveSheet((s) => {
      const nextCells: Record<string, string> = {};
      const nextStyles: Record<string, CellStyle> = {};
      for (const [k, val] of Object.entries(s.cells)) {
        const p = parseCellRef(k);
        if (!p) continue;
        if (mode === 'insert') {
          const nc = p.col >= targetCol ? p.col + 1 : p.col;
          if (nc < COLS_COUNT) nextCells[`${colIndexToLetter(nc)}${p.row}`] = val;
        } else {
          if (p.col === targetCol) continue;
          const nc = p.col > targetCol ? p.col - 1 : p.col;
          nextCells[`${colIndexToLetter(nc)}${p.row}`] = val;
        }
      }
      for (const [k, st] of Object.entries(s.styles)) {
        const p = parseCellRef(k);
        if (!p) continue;
        if (mode === 'insert') {
          const nc = p.col >= targetCol ? p.col + 1 : p.col;
          if (nc < COLS_COUNT) nextStyles[`${colIndexToLetter(nc)}${p.row}`] = st;
        } else {
          if (p.col === targetCol) continue;
          const nc = p.col > targetCol ? p.col - 1 : p.col;
          nextStyles[`${colIndexToLetter(nc)}${p.row}`] = st;
        }
      }
      return { ...s, cells: nextCells, styles: nextStyles };
    });
  };

  const handleAutoSum = () => {
    const match = anchorCell.match(/^([A-Z]+)(\d+)$/);
    if (!match) return;
    const col = match[1];
    const row = parseInt(match[2], 10);
    if (row <= 2) return;
    setCellRaw(anchorCell, `=SUM(${col}2:${col}${row - 1})`);
  };

  const handleSortColumn = (dir: 'asc' | 'desc', colOverride?: string) => {
    if (recordingMacro) {
      setMacroSteps((prev) => [...prev, { kind: 'sort', dir }]);
    }
    const match = anchorCell.match(/^([A-Z]+)(\d+)$/);
    const colLetter = colOverride || match?.[1];
    if (!colLetter) return;
    const dataRows: number[] = [];
    for (let r = 2; r <= rowCount; r++) {
      const hasAny = Array.from({ length: COLS_COUNT }, (_, ci) => activeSheet.cells[`${colIndexToLetter(ci)}${r}`]).some(Boolean);
      if (hasAny) dataRows.push(r);
    }
    if (dataRows.length < 2) return;

    const extracted = dataRows.map((r) => {
      const rowData: Record<number, { val?: string; style?: CellStyle }> = {};
      for (let ci = 0; ci < COLS_COUNT; ci++) {
        const k = `${colIndexToLetter(ci)}${r}`;
        rowData[ci] = { val: activeSheet.cells[k], style: activeSheet.styles[k] };
      }
      const sortVal = evaluateCell(`${colLetter}${r}`, activeSheet.cells, new Set(), activeSheet.namedRanges);
      return { r, sortVal, rowData };
    });

    extracted.sort((a, b) => {
      const an = typeof a.sortVal === 'number' ? a.sortVal : Number(a.sortVal);
      const bn = typeof b.sortVal === 'number' ? b.sortVal : Number(b.sortVal);
      if (!Number.isNaN(an) && !Number.isNaN(bn)) {
        return dir === 'asc' ? an - bn : bn - an;
      }
      return dir === 'asc'
        ? String(a.sortVal).localeCompare(String(b.sortVal))
        : String(b.sortVal).localeCompare(String(a.sortVal));
    });

    updateActiveSheet((s) => {
      const nextCells = { ...s.cells };
      const nextStyles = { ...s.styles };
      dataRows.forEach((targetRow, idx) => {
        const source = extracted[idx];
        for (let ci = 0; ci < COLS_COUNT; ci++) {
          const k = `${colIndexToLetter(ci)}${targetRow}`;
          if (source.rowData[ci].val !== undefined) nextCells[k] = source.rowData[ci].val!;
          else delete nextCells[k];
          if (source.rowData[ci].style) nextStyles[k] = source.rowData[ci].style!;
          else delete nextStyles[k];
        }
      });
      return { ...s, cells: nextCells, styles: nextStyles };
    });
  };

  const addSheet = () => {
    const id = `sheet_${Date.now()}`;
    const newSheet: ExcelSheet = {
      id,
      name: `${lang === 'vi' ? 'Trang tính' : 'Sheet'} ${payload.sheets.length + 1}`,
      cells: {},
      styles: {},
    };
    commitChange({
      ...payload,
      sheets: [...payload.sheets, newSheet],
      activeSheetId: id,
    });
  };

  const deleteSheet = (id: string) => {
    if (payload.sheets.length <= 1) return;
    const filtered = payload.sheets.filter((s) => s.id !== id);
    commitChange({
      ...payload,
      sheets: filtered,
      activeSheetId: filtered[0].id,
    });
  };

  const exportCsv = () => {
    const lines: string[] = [];
    for (let r = 1; r <= rowCount; r++) {
      const rowVals: string[] = [];
      let nonEmpty = false;
      for (let c = 0; c < COLS_COUNT; c++) {
        const k = `${colIndexToLetter(c)}${r}`;
        const val = evaluatedMap[k] ?? '';
        if (val !== '') nonEmpty = true;
        rowVals.push(`"${String(val).replace(/"/g, '""')}"`);
      }
      if (nonEmpty) lines.push(rowVals.join(','));
    }
    const blob = new Blob(['\ufeff', lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `${sanitizeFilename(title, 'VinaOffice_Sheet')}.csv`);
    notify(lang === 'vi' ? 'Đã xuất tệp .CSV thành công!' : 'Exported .CSV!');
  };

  const exportXlsx = () => {
    exportExcelToXlsx(title || 'VinaOffice_Excel', payload);
    notify(lang === 'vi' ? 'Đã xuất tệp Bảng tính (.xlsx) chuẩn gốc kèm công thức!' : 'Exported native .xlsx workbook!');
  };

  const buildSheetPrintHtml = () => {
    let tableRows = '';
    for (let r = 1; r <= rowCount; r++) {
      let tds = '';
      let nonEmpty = false;
      for (let c = 0; c < COLS_COUNT; c++) {
        const k = `${colIndexToLetter(c)}${r}`;
        const val = evaluatedMap[k] ?? '';
        if (val !== '') nonEmpty = true;
        const st = activeSheet.styles[k] || {};
        const formatted = formatCellValue(val, st.format, st.decimals);
        tds += `<td style="border:1px solid #cbd5e1;padding:5px 7px;font-size:11px;font-weight:${st.bold ? 700 : 400};text-align:${st.align || (typeof val === 'number' ? 'right' : 'left')};background:${st.bg || '#fff'};color:${st.color || '#0f172a'};">${String(formatted).replace(/</g, '&lt;')}</td>`;
      }
      if (nonEmpty) tableRows += `<tr>${tds}</tr>`;
    }
    return `<h2 style="font-size:16px;font-weight:700;margin-bottom:10px;">${title.replace(/</g, '&lt;')} — ${activeSheet.name.replace(/</g, '&lt;')}</h2><table style="width:100%;border-collapse:collapse;">${tableRows}</table>`;
  };

  const applyVnTemplate = (templateId: string) => {
    const tplSheet = buildVnExcelTemplate(templateId);
    commitChange({
      ...payload,
      sheets: [...payload.sheets, tplSheet],
      activeSheetId: tplSheet.id,
    });
    notify(
      lang === 'vi'
        ? `Đã tạo Sheet mẫu "${tplSheet.name}" kèm công thức động!`
        : `Created template sheet "${tplSheet.name}"!`
    );
  };

  const playExcelMacro = () => {
    if (macroSteps.length === 0) {
      notify(lang === 'vi' ? 'Chưa có Macro nào được ghi.' : 'No macro recorded yet.');
      return;
    }
    for (const step of macroSteps) {
      if (step.kind === 'style') updateRangeStyle(step.patch);
      else if (step.kind === 'sort') handleSortColumn(step.dir);
      else if (step.kind === 'fill') handleFill(step.dir);
    }
    notify(
      lang === 'vi'
        ? `Đã phát Macro (${macroSteps.length} thao tác) lên vùng ${selectionLabel}!`
        : `Replayed Macro (${macroSteps.length} steps) on ${selectionLabel}!`
    );
  };

  const handleExportPdf = async () => {
    if (!tableRef.current) return;
    try {
      await exportElementToPdf(tableRef.current, `${title}_${activeSheet.name}`, 'landscape');
      notify(lang === 'vi' ? 'Đã xuất bảng tính sang PDF!' : 'Exported PDF!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xuất PDF');
    }
  };

  const handleExportFitPdf = async (opts: {
    orientation: 'landscape' | 'portrait';
    fitMode: 'fit_cols' | 'fit_sheet';
    showGridlines: boolean;
    paperSize: 'a4' | 'a3';
  }) => {
    if (!tableRef.current) return;
    try {
      const canvas = await html2canvas(tableRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (_doc, clonedEl) => {
          if (!opts.showGridlines) {
            clonedEl.querySelectorAll('td, th').forEach((cell) => {
              (cell as HTMLElement).style.borderColor = 'transparent';
            });
          }
        },
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.94);
      const pdf = new jsPDF({
        orientation: opts.orientation,
        unit: 'mm',
        format: opts.paperSize,
      });
      const margin = 8;
      const pageW = pdf.internal.pageSize.getWidth() - margin * 2;
      const pageH = pdf.internal.pageSize.getHeight() - margin * 2;

      if (opts.fitMode === 'fit_sheet') {
        const scale = Math.min(pageW / canvas.width, pageH / canvas.height);
        const w = canvas.width * scale;
        const h = canvas.height * scale;
        pdf.addImage(imgData, 'JPEG', margin, margin, w, h, undefined, 'FAST');
      } else {
        const imgW = pageW;
        const imgH = (canvas.height * imgW) / canvas.width;
        let heightLeft = imgH;
        let position = margin;
        pdf.addImage(imgData, 'JPEG', margin, position, imgW, imgH, undefined, 'FAST');
        heightLeft -= pageH;
        while (heightLeft > 2) {
          position = heightLeft - imgH + margin;
          pdf.addPage();
          pdf.addImage(imgData, 'JPEG', margin, position, imgW, imgH, undefined, 'FAST');
          heightLeft -= pageH;
        }
      }
      pdf.save(`${(title || 'VinaOffice_Excel').replace(/[^\w\-\u00C0-\u1EF9]+/g, '_')}_${activeSheet.name}.pdf`);
      notify(lang === 'vi' ? 'Đã xuất PDF vừa khít trang chuẩn in!' : 'Exported Fit-to-Page PDF!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xuất PDF vừa trang');
    }
  };

  const importWorkbookFile = async (file: File) => {
    try {
      if (file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls')) {
        const importedSheets = await importXlsxFile(file);
        if (importedSheets.length > 0) {
          commitChange({
            ...payload,
            sheets: [...payload.sheets, ...importedSheets],
            activeSheetId: importedSheets[0].id,
          });
          notify(
            lang === 'vi'
              ? `Đã nhập ${importedSheets.length} sheet từ "${file.name}"!`
              : `Imported ${importedSheets.length} sheet(s) from "${file.name}"!`
          );
        }
      } else {
        const text = await file.text();
        const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
        const nextCells: Record<string, string> = {};
        const nextStyles: Record<string, CellStyle> = {};
        lines.slice(0, 60).forEach((line, rIdx) => {
          const parts = line.split(',').map((p) => p.replace(/^"|"$/g, '').trim());
          parts.slice(0, COLS_COUNT).forEach((val, cIdx) => {
            const key = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
            nextCells[key] = val;
            if (rIdx === 0) nextStyles[key] = { bold: true, bg: '#f1f5f9' };
          });
        });
        if (lines.length > rowCount) setRowCount(Math.min(70, lines.length + 5));
        updateActiveSheet((s) => ({ ...s, cells: nextCells, styles: nextStyles }));
        notify(lang === 'vi' ? `Đã nhập CSV "${file.name}"!` : `Imported "${file.name}"!`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi nhập tệp Excel');
    }
  };

  const handleImportWorkbook = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await importWorkbookFile(file);
    e.target.value = '';
  };

  const handleInsertOcrSheet = (sheetTitle: string, rows: string[][], summary: string) => {
    const newCells: Record<string, string> = {};
    const newStyles: Record<string, CellStyle> = {};
    rows.forEach((row, rIdx) => {
      row.slice(0, COLS_COUNT).forEach((val, cIdx) => {
        const key = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
        newCells[key] = String(val ?? '');
        if (rIdx === 0) {
          newStyles[key] = { bold: true, bg: '#ecfdf5', align: cIdx === 0 ? 'left' : 'right' };
        } else if (rIdx === rows.length - 1) {
          newStyles[key] = { bold: true, bg: '#f1f5f9', border: 'bottom', align: cIdx === 0 ? 'left' : 'right' };
        } else if (!Number.isNaN(Number(val)) && val !== '') {
          newStyles[key] = { align: 'right', format: Math.abs(Number(val)) >= 1000 ? 'vnd' : 'number' };
        }
      });
    });
    const id = `ocr_${Date.now()}`;
    const nextSheet: ExcelSheet = {
      id,
      name: sheetTitle.slice(0, 24),
      cells: newCells,
      styles: newStyles,
      freezeRow1: true,
    };
    commitChange({ ...payload, sheets: [...payload.sheets, nextSheet], activeSheetId: id });
    notify(summary || (lang === 'vi' ? 'Đã bóc tách hóa đơn sang Sheet mới!' : 'Extracted receipt to new sheet!'));
  };

  const chartCfg = payload.chartConfig || {
    type: 'bar' as const,
    labelCol: 'A',
    valueCol: 'F',
    startRow: 2,
    endRow: 6,
    title: lang === 'vi' ? 'Biểu đồ trực quan' : 'Live Chart',
  };

  const applySelectionToChart = () => {
    const s = parseCellRef(anchorCell);
    const e = parseCellRef(focusCell);
    if (!s || !e) return;
    const labelCol = colIndexToLetter(Math.min(s.col, e.col));
    const valueCol = colIndexToLetter(Math.max(s.col, e.col));
    const startRow = Math.min(s.row, e.row);
    const endRow = Math.max(s.row, e.row);
    commitChange({
      ...payload,
      chartConfig: { ...chartCfg, labelCol, valueCol, startRow, endRow },
    });
    setShowChartPanel(true);
  };

  const chartData = useMemo(() => {
    const rows: { name: string; value: number; secondary?: number; trend?: number }[] = [];
    for (let r = chartCfg.startRow; r <= chartCfg.endRow; r++) {
      const label = String(
        evaluateCell(`${chartCfg.labelCol}${r}`, activeSheet.cells, new Set(), activeSheet.namedRanges) || `Hàng ${r}`
      );
      const rawVal = evaluateCell(`${chartCfg.valueCol}${r}`, activeSheet.cells, new Set(), activeSheet.namedRanges);
      const num = typeof rawVal === 'number' ? rawVal : Number(String(rawVal).replace(/,/g, ''));
      if (!Number.isNaN(num)) {
        let secondary: number | undefined;
        if (chartCfg.secondaryCol) {
          const rawSec = evaluateCell(
            `${chartCfg.secondaryCol}${r}`,
            activeSheet.cells,
            new Set(),
            activeSheet.namedRanges
          );
          const secNum = typeof rawSec === 'number' ? rawSec : Number(String(rawSec).replace(/,/g, ''));
          if (!Number.isNaN(secNum)) secondary = secNum;
        }
        rows.push({ name: label.slice(0, 22), value: num, secondary });
      }
    }
    // B5. Linear Regression Trendline
    if (chartCfg.showTrendline && rows.length >= 2) {
      const n = rows.length;
      const sumX = (n * (n - 1)) / 2;
      const sumY = rows.reduce((s, r) => s + r.value, 0);
      const sumXY = rows.reduce((s, r, i) => s + i * r.value, 0);
      const sumXX = rows.reduce((s, _, i) => s + i * i, 0);
      const denom = n * sumXX - sumX * sumX || 1;
      const slope = (n * sumXY - sumX * sumY) / denom;
      const intercept = (sumY - slope * sumX) / n;
      rows.forEach((row, i) => {
        row.trend = Number((intercept + slope * i).toFixed(2));
      });
    }
    return rows;
  }, [activeSheet.cells, activeSheet.namedRanges, chartCfg]);

  // Helper: Unique values in a column (for B3 AutoFilter & B4 Slicers)
  const getUniqueColValues = (colLetter: string) => {
    const counts = new Map<string, number>();
    for (let r = 2; r <= rowCount; r++) {
      const hasAnyInRow = Array.from({ length: COLS_COUNT }, (_, ci) => activeSheet.cells[`${colIndexToLetter(ci)}${r}`]).some(Boolean);
      if (!hasAnyInRow) continue;
      const val = String(evaluatedMap[`${colLetter}${r}`] ?? '').trim();
      counts.set(val, (counts.get(val) || 0) + 1);
    }
    return counts;
  };

  const activeColFilterCount = Object.keys(activeSheet.columnFilters || {}).length;

  // Visible rows after quick Filter, B3 Per-Column AutoFilters, B4 Slicers & collapsed Row Groups
  const visibleRows = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    const collapsedGroups = (activeSheet.rowGroups || []).filter((g) => g.collapsed);
    const colFilters = activeSheet.columnFilters || {};
    const filterEntries = Object.entries(colFilters);

    const list: number[] = [];
    for (let r = 1; r <= rowCount; r++) {
      if (collapsedGroups.some((g) => r >= g.startRow && r <= g.endRow)) {
        continue;
      }
      if (r === 1) {
        list.push(r);
        continue;
      }

      // Check B3/B4 Per-Column AutoFilter rules
      if (filterEntries.length > 0) {
        const hasAnyData = Array.from({ length: COLS_COUNT }, (_, ci) => activeSheet.cells[`${colIndexToLetter(ci)}${r}`]).some(Boolean);
        if (hasAnyData) {
          let pass = true;
          for (const [colLetter, f] of filterEntries) {
            const rawVal = evaluatedMap[`${colLetter}${r}`];
            const strVal = String(rawVal ?? '').trim();
            if (f.excludedValues && f.excludedValues.includes(strVal)) {
              pass = false;
              break;
            }
            if (f.numOp && f.numOp !== 'none' && f.numVal1?.trim() !== '') {
              const num = typeof rawVal === 'number' ? rawVal : Number(strVal);
              const n1 = Number(f.numVal1);
              const n2 = Number(f.numVal2 || '0');
              if (Number.isNaN(num)) {
                pass = false;
                break;
              }
              if (f.numOp === 'gt' && !(num > n1)) pass = false;
              else if (f.numOp === 'gte' && !(num >= n1)) pass = false;
              else if (f.numOp === 'lt' && !(num < n1)) pass = false;
              else if (f.numOp === 'lte' && !(num <= n1)) pass = false;
              else if (f.numOp === 'between' && !(num >= Math.min(n1, n2) && num <= Math.max(n1, n2))) pass = false;
              if (!pass) break;
            }
          }
          if (!pass) continue;
        }
      }

      if (hiddenRowsSet.has(r)) continue;
      if (!q) {
        list.push(r);
        continue;
      }
      const matches = Array.from({ length: activeColsCount }, (_, ci) => {
        const k = `${colIndexToLetter(ci)}${r}`;
        return String(evaluatedMap[k] ?? '').toLowerCase();
      }).some((v) => v.includes(q));
      if (matches) list.push(r);
    }
    return list;
  }, [rowCount, filterQuery, evaluatedMap, activeSheet.rowGroups, activeSheet.columnFilters, activeSheet.cells, hiddenRowsSet, activeColsCount]);

  const toggleSlicerOption = (colLetter: string, val: string) => {
    const allVals = Array.from(getUniqueColValues(colLetter).keys());
    updateActiveSheet((s) => {
      const nextFilters = { ...(s.columnFilters || {}) };
      const curr = nextFilters[colLetter];
      const currExcluded = new Set(curr?.excludedValues || []);
      // If nothing excluded yet, clicking a slicer button selects ONLY that value
      if (currExcluded.size === 0) {
        const excluded = allVals.filter((v) => v !== val);
        if (excluded.length > 0) nextFilters[colLetter] = { ...(curr || {}), excludedValues: excluded };
      } else {
        // Toggle this value in/out of selection
        if (currExcluded.has(val)) {
          currExcluded.delete(val);
        } else {
          // If it's the only selected value left, clicking it clears filter
          const remainingSelected = allVals.filter((v) => !currExcluded.has(v));
          if (remainingSelected.length <= 1) {
            delete nextFilters[colLetter];
            return { ...s, columnFilters: nextFilters };
          }
          currExcluded.add(val);
        }
        if (currExcluded.size === 0 && (!curr?.numOp || curr.numOp === 'none')) {
          delete nextFilters[colLetter];
        } else {
          nextFilters[colLetter] = { ...(curr || {}), excludedValues: Array.from(currExcluded) };
        }
      }
      return { ...s, columnFilters: nextFilters };
    });
  };

  const renderSparklineSvg = (cfg: ExcelSparklineConfig) => {
    const parts = cfg.range.split(':');
    const keys = parts.length === 2 ? expandRange(parts[0].trim(), parts[1].trim()) : [cfg.range.trim()];
    const nums = keys
      .map((k) => {
        const v = evaluatedMap[k];
        return typeof v === 'number' ? v : Number(v);
      })
      .filter((n) => Number.isFinite(n));
    if (nums.length === 0) return null;

    const w = 104;
    const h = 24;
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const span = max - min || 1;

    if (cfg.type === 'bar' || cfg.type === 'winloss') {
      const barW = Math.max(3, Math.floor((w - 4) / nums.length) - 2);
      return (
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-6 overflow-visible">
          {nums.map((n, i) => {
            const x = 2 + i * ((w - 4) / nums.length);
            if (cfg.type === 'winloss') {
              const positive = n >= 0;
              return (
                <rect
                  key={i}
                  x={x}
                  y={positive ? 3 : h / 2 + 1}
                  width={barW}
                  height={h / 2 - 4}
                  rx={1}
                  fill={positive ? '#059669' : '#dc2626'}
                />
              );
            }
            const bh = Math.max(3, ((n - Math.min(0, min)) / (Math.max(max, 0) - Math.min(0, min) || 1)) * (h - 4));
            return (
              <rect
                key={i}
                x={x}
                y={h - bh - 2}
                width={barW}
                height={bh}
                rx={1}
                fill={cfg.color || '#059669'}
              />
            );
          })}
        </svg>
      );
    }

    const pts = nums
      .map((n, i) => {
        const x = nums.length === 1 ? w / 2 : 3 + (i / (nums.length - 1)) * (w - 6);
        const y = h - 3 - ((n - min) / span) * (h - 6);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    const lastPt = pts.split(' ').pop()?.split(',') || ['0', '0'];
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-6 overflow-visible">
        <polyline fill="none" stroke={cfg.color || '#1d4ed8'} strokeWidth={1.8} points={pts} />
        <circle cx={Number(lastPt[0])} cy={Number(lastPt[1])} r={2.4} fill="#059669" />
      </svg>
    );
  };

  const buildTablePreview = () => {
    const lines: string[] = [];
    for (let r = 1; r <= rowCount; r++) {
      const rowEntries: string[] = [];
      for (let c = 0; c < COLS_COUNT; c++) {
        const k = `${colIndexToLetter(c)}${r}`;
        if (activeSheet.cells[k]) {
          rowEntries.push(`${k}=${activeSheet.cells[k]} (val:${evaluatedMap[k]})`);
        }
      }
      if (rowEntries.length) lines.push(rowEntries.join(' | '));
    }
    return lines.join('\n');
  };

  const runExcelAi = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const data =
        aiMode === 'generate'
          ? localExcelGenerate(aiPrompt, lang === 'en' ? 'en' : 'vi')
          : localExcelAnalyze(activeSheet.name, buildTablePreview(), aiPrompt, lang === 'en' ? 'en' : 'vi');

      if (aiMode === 'generate' && 'rows' in data && Array.isArray(data.rows)) {
        const newCells: Record<string, string> = {};
        const newStyles: Record<string, CellStyle> = {};
        (data.rows as string[][]).forEach((row, rIdx) => {
          row.slice(0, COLS_COUNT).forEach((val, cIdx) => {
            const key = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
            newCells[key] = String(val ?? '');
            if (rIdx === 0) {
              newStyles[key] = { bold: true, bg: '#f1f5f9', align: cIdx === 0 ? 'left' : 'right' };
            } else if (rIdx === data.rows.length - 1) {
              newStyles[key] = { bold: true, bg: '#ecfdf5', align: cIdx === 0 ? 'left' : 'right' };
            } else if (!Number.isNaN(Number(val)) && val !== '') {
              newStyles[key] = { align: 'right', format: Number(val) >= 10000 ? 'vnd' : 'number' };
            }
          });
        });
        const newSheetId = `sheet_ai_${Date.now()}`;
        const newSheet: ExcelSheet = {
          id: newSheetId,
          name: String(data.sheetTitle || 'AI Sheet').slice(0, 24),
          cells: newCells,
          styles: newStyles,
        };
        commitChange({
          ...payload,
          sheets: [...payload.sheets, newSheet],
          activeSheetId: newSheetId,
        });
        setAiResult({
          executiveSummary:
            data.summary ||
            (lang === 'vi' ? 'Đã tạo bảng tính tự động kèm công thức.' : 'Generated spreadsheet table with formulas.'),
          insights: [],
          anomalies: [],
          suggestedFormulas: [],
        });
      } else {
        setAiResult(data as AiAnalysisResult);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Lỗi phân tích AI');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div
      className="flex flex-col flex-1 min-h-0 w-full max-w-full overflow-x-hidden bg-white dark:bg-slate-950"
      onMouseUp={() => setIsDraggingRange(false)}
    >
      {/* Excel Ribbon Tabs (Single-row horizontal swipe on mobile + collapsible toolbar) */}
      <div className="flex items-center justify-between gap-2 px-2.5 sm:px-3 pt-1.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setBackstageTab('new')}
            className="px-3 sm:px-3.5 py-1.5 mr-1 mb-1 rounded-md bg-[#1D6F42] hover:bg-[#165734] text-white text-xs font-bold whitespace-nowrap shadow-xs"
          >
            {lang === 'vi' ? 'Tệp' : 'File'}
          </button>
          {(
            [
              { id: 'home', vi: 'Trang chủ', en: 'Home' },
              { id: 'formulas', vi: 'Công thức', en: 'Formulas' },
              { id: 'data', vi: 'Dữ liệu', en: 'Data' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (excelTab === tab.id) setMobileToolsOpen((v) => !v);
                else {
                  setExcelTab(tab.id);
                  setMobileToolsOpen(true);
                }
              }}
              className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                excelTab === tab.id
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {lang === 'vi' ? tab.vi : tab.en}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 pb-1 shrink-0">
          <button
            type="button"
            onClick={() => setMobileToolsOpen((v) => !v)}
            className={`md:hidden flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border whitespace-nowrap ${
              mobileToolsOpen
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <span>{mobileToolsOpen ? 'Ẩn thanh' : 'Công cụ'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const keys = Array.from(selectedSet);
              if (keys.length === 0) return;
              updateActiveSheet((s) => {
                const cbSet = new Set<string>(s.checkboxCells || []);
                const nextCells = { ...s.cells };
                const allAlready = keys.every((k) => cbSet.has(k));
                keys.forEach((k) => {
                  if (allAlready) {
                    cbSet.delete(k);
                  } else {
                    cbSet.add(k);
                    if (!nextCells[k]) nextCells[k] = 'FALSE';
                  }
                });
                return { ...s, checkboxCells: Array.from(cbSet), cells: nextCells };
              });
              notify(lang === 'vi' ? `Đã bật/tắt Checkbox cho ${selectedSet.size} ô!` : `Toggled Checkboxes for ${selectedSet.size} cells!`);
            }}
            className="hidden lg:flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
            title={lang === 'vi' ? 'Chèn ô Checkbox tương tác (TRUE/FALSE)' : 'Insert Interactive Checkbox'}
          >
            <ListChecks className="w-3.5 h-3.5 text-emerald-600" />
            <span>Checkbox</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const keys = Array.from(selectedSet);
              if (keys.length === 0) return;
              const opts = lang === 'vi'
                ? ['Chưa làm', 'Đang xử lý', 'Chờ duyệt', 'Hoàn thành', 'Trễ hạn']
                : ['Pending', 'In Progress', 'Done', 'Overdue'];
              updateActiveSheet((s) => {
                const nextVal = { ...(s.validations || {}) };
                const nextColors = { ...(s.dropdownColors || {}) };
                const nextCells = { ...s.cells };
                keys.forEach((k) => {
                  nextVal[k] = opts;
                  nextColors[k] = { ...STATUS_DROPDOWN_COLOR_PRESET };
                  if (!nextCells[k]) nextCells[k] = opts[0];
                });
                return { ...s, validations: nextVal, dropdownColors: nextColors, cells: nextCells };
              });
              notify(lang === 'vi' ? `Đã gắn Dropdown Chip màu cho ${selectedSet.size} ô!` : `Applied Colored Dropdown Chips!`);
            }}
            className="hidden lg:flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap"
            title={lang === 'vi' ? 'Gắn Dropdown Chip Trạng thái có màu thông minh' : 'Colored Dropdown Status Chips'}
          >
            <CircleDot className="w-3.5 h-3.5 text-blue-600" />
            <span>{lang === 'vi' ? 'Chips màu' : 'Chips'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSmartTableModal(true)}
            className="hidden xl:flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
            title={lang === 'vi' ? 'Chuyển thành Bảng Thông minh (Smart Table + Footer SUM)' : 'Smart Table'}
          >
            <Table2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{lang === 'vi' ? 'Bảng TM' : 'Smart Table'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowFilterViewsModal(true)}
            className={`hidden xl:flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border whitespace-nowrap ${
              activeSheet.activeFilterViewId
                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
            title={lang === 'vi' ? 'Chế độ Lọc cá nhân (Filter Views)' : 'Filter Views'}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Filter Views' : 'Filter Views'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowColumnStats((v) => !v)}
            className={`hidden xl:flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border whitespace-nowrap ${
              showColumnStats
                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
            title={lang === 'vi' ? 'Thống kê phân bố cột tức thì (Column Stats)' : 'Column Stats'}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Thống kê cột' : 'Col Stats'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSmartCleanupModal(true)}
            className="hidden xl:flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 whitespace-nowrap"
            title={lang === 'vi' ? 'Dọn sạch khoảng trắng & trùng lặp (Smart Cleanup)' : 'Smart Cleanup'}
          >
            <Wand2 className="w-3.5 h-3.5 text-amber-600" />
            <span>{lang === 'vi' ? 'Dọn sạch' : 'Cleanup'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowOcrModal(true)}
            className="hidden sm:flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Quét hóa đơn AI' : 'AI Scan'}</span>
          </button>
          <label className="hidden sm:flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Nhập .XLSX' : 'Import'}</span>
            <input type="file" accept=".xlsx,.xls,.csv,text/csv" onChange={handleImportWorkbook} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => setBackstageTab('print')}
            className="hidden sm:flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 whitespace-nowrap"
            title={lang === 'vi' ? 'Xem trước khi in & Cài đặt lề (Ctrl+P)' : 'Print Preview & Setup (Ctrl+P)'}
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{lang === 'vi' ? 'Xem trước & In' : 'Print Preview'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="hidden md:flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="hidden md:flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={exportXlsx}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.XLSX</span>
          </button>
        </div>
      </div>

      {/* Contextual Ribbon Controls (Single-row horizontal swipe on Mobile, full wrap on Desktop) */}
      <div className={`${mobileToolsOpen ? 'flex' : 'hidden md:flex'} flex-nowrap md:flex-wrap items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-slate-50/80 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 shrink-0 overflow-x-auto md:overflow-visible no-scrollbar`}>
        {excelTab === 'home' && (
          <>
            <button type="button" onClick={handleUndo} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0" title="Undo (Ctrl+Z)">
              <Undo2 className="w-4 h-4" />
            </button>
            <button type="button" onClick={handleRedo} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0" title="Redo (Ctrl+Y)">
              <Redo2 className="w-4 h-4" />
            </button>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

            {/* Cell Font Family Picker */}
            <select
              aria-label="Cell Font Family"
              value={selectedStyle.fontFamily || 'Plus Jakarta Sans'}
              onChange={(e) => updateRangeStyle({ fontFamily: e.target.value })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 max-w-[155px] shrink-0"
            >
              {OFFICE_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>

            {/* Cell Font Size */}
            <select
              aria-label="Cell Font Size"
              value={selectedStyle.fontSize || 12}
              onChange={(e) => updateRangeStyle({ fontSize: Number(e.target.value) })}
              className="h-8 px-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-14 shrink-0"
            >
              {[10, 11, 12, 13, 14, 16, 18, 20].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => updateRangeStyle({ bold: !selectedStyle.bold })}
              className={`p-1.5 rounded shrink-0 ${
                selectedStyle.bold
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              title="Bold"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ italic: !selectedStyle.italic })}
              className={`p-1.5 rounded shrink-0 ${
                selectedStyle.italic
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              title="Italic"
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ underline: !selectedStyle.underline })}
              className={`p-1.5 rounded shrink-0 ${
                selectedStyle.underline
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              title="Underline"
            >
              <Underline className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ strike: !selectedStyle.strike })}
              className={`p-1.5 rounded shrink-0 ${
                selectedStyle.strike
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'Gạch ngang chữ (Strikethrough)' : 'Strikethrough'}
            >
              <Strikethrough className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (formatPainterStyle) {
                  setFormatPainterStyle(null);
                  setFormatPainterLocked(false);
                } else {
                  setFormatPainterStyle({ ...selectedStyle });
                  setFormatPainterLocked(false);
                  notify(lang === 'vi' ? 'Đã sao chép định dạng! Nhấn ô đích để quét (Double-click để khóa).' : 'Format Painter active!');
                }
              }}
              onDoubleClick={() => {
                setFormatPainterStyle({ ...selectedStyle });
                setFormatPainterLocked(true);
                notify(lang === 'vi' ? 'Đã khóa Chổi định dạng (Esc để tắt).' : 'Format Painter locked (Esc to cancel).');
              }}
              className={`p-1.5 rounded shrink-0 ${
                formatPainterStyle
                  ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-400 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'Chổi định dạng (Click 1 lần · Double-click để khóa)' : 'Format Painter'}
            >
              <Paintbrush className="w-4 h-4" />
            </button>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

            <button type="button" onClick={() => updateRangeStyle({ align: 'left' })} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0" title="Align Left">
              <AlignLeft className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => updateRangeStyle({ align: 'center' })} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0" title="Align Center">
              <AlignCenter className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => updateRangeStyle({ align: 'right' })} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0" title="Align Right">
              <AlignRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ vAlign: 'top' })}
              className={`p-1.5 rounded shrink-0 ${selectedStyle.vAlign === 'top' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'}`}
              title={lang === 'vi' ? 'Căn lề trên (Top Align)' : 'Top Align'}
            >
              <AlignVerticalJustifyStart className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ vAlign: 'middle' })}
              className={`p-1.5 rounded shrink-0 ${!selectedStyle.vAlign || selectedStyle.vAlign === 'middle' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'}`}
              title={lang === 'vi' ? 'Căn giữa dọc (Middle Align)' : 'Middle Align'}
            >
              <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ vAlign: 'bottom' })}
              className={`p-1.5 rounded shrink-0 ${selectedStyle.vAlign === 'bottom' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'}`}
              title={lang === 'vi' ? 'Căn lề dưới (Bottom Align)' : 'Bottom Align'}
            >
              <AlignVerticalJustifyEnd className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ wrap: !selectedStyle.wrap })}
              className={`p-1.5 rounded shrink-0 ${
                selectedStyle.wrap
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              title={lang === 'vi' ? 'Xuống dòng tự động (Wrap Text)' : 'Wrap Text'}
            >
              <WrapText className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleMergeSelection}
              className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
              title={lang === 'vi' ? 'Gộp ô & Căn giữa (hoặc Bỏ gộp)' : 'Merge & Center / Unmerge'}
            >
              <Combine className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Gộp ô' : 'Merge'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCellSizeModal(true)}
              className="flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 dark:text-emerald-300 whitespace-nowrap shrink-0"
              title={lang === 'vi' ? 'Tùy biến Chiều cao hàng, Độ rộng cột, AutoFit & Ẩn/Hiện' : 'Cell Size, AutoFit & Hide/Unhide'}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Kích thước Ô' : 'Cell Size'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFindReplace((v) => !v)}
              className={`flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium whitespace-nowrap shrink-0 ${
                showFindReplace
                  ? 'border-blue-400 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
              title="Ctrl+H"
            >
              <Search className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Tìm & Thay' : 'Find/Replace'}</span>
            </button>

            {/* Borders */}
            <select
              aria-label="Borders"
              value={selectedStyle.border || 'none'}
              onChange={(e) => updateRangeStyle({ border: e.target.value as CellStyle['border'] })}
              className="h-8 px-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0"
              title={lang === 'vi' ? 'Kẻ khung viền' : 'Borders'}
            >
              <option value="none">{lang === 'vi' ? 'Viền mặc định' : 'Default Border'}</option>
              <option value="all">{lang === 'vi' ? 'Viền đậm toàn ô' : 'Solid Borders'}</option>
              <option value="bottom">{lang === 'vi' ? 'Viền kẻ dưới (Tổng)' : 'Bottom Border'}</option>
              <option value="thick">{lang === 'vi' ? 'Khung nhấn đậm' : 'Thick Outline'}</option>
            </select>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

            {/* Number Format + Decimal Steppers */}
            <select
              aria-label="Number Format"
              value={selectedStyle.format || 'general'}
              onChange={(e) => updateRangeStyle({ format: e.target.value as CellFormatType })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shrink-0"
            >
              <option value="general">{lang === 'vi' ? 'Chung' : 'General'}</option>
              <option value="vnd">VND (₫)</option>
              <option value="accounting">{lang === 'vi' ? 'Kế toán (₫)' : 'Accounting'}</option>
              <option value="usd">USD ($)</option>
              <option value="percent">{lang === 'vi' ? 'Phần trăm (%)' : 'Percent'}</option>
              <option value="number">{lang === 'vi' ? 'Số (1.000,00)' : 'Number'}</option>
            </select>

            <button
              type="button"
              onClick={() => updateRangeStyle({ decimals: Math.max(0, (selectedStyle.decimals ?? 1) - 1) })}
              className="px-1.5 py-1 rounded text-[11px] font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 shrink-0"
              title={lang === 'vi' ? 'Giảm số thập phân' : 'Decrease decimals'}
            >
              .0←
            </button>
            <button
              type="button"
              onClick={() => updateRangeStyle({ decimals: Math.min(4, (selectedStyle.decimals ?? 0) + 1) })}
              className="px-1.5 py-1 rounded text-[11px] font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 shrink-0"
              title={lang === 'vi' ? 'Tăng số thập phân' : 'Increase decimals'}
            >
              .00→
            </button>

            {/* Fill & Text Colors */}
            <div className="flex items-center gap-1 ml-1 shrink-0">
              {FILL_PALETTE.map((bg, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => updateRangeStyle({ bg: bg || undefined })}
                  className="w-4 h-4 rounded-sm border border-slate-300 dark:border-slate-600"
                  style={{ backgroundColor: bg || '#ffffff' }}
                  title={bg ? `Fill ${bg}` : 'Clear fill'}
                />
              ))}
            </div>

            <div className="flex items-center gap-1 ml-1 pl-1 border-l border-slate-300 dark:border-slate-700 shrink-0">
              {TEXT_PALETTE.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => updateRangeStyle({ color: c })}
                  className="w-4 h-4 rounded-full border border-slate-300"
                  style={{ backgroundColor: c }}
                  title={`Text ${c}`}
                />
              ))}
            </div>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

            {/* B1. Conditional Formatting, B6. Cell Note, B9. In-Cell Image / VietQR */}
            <button
              type="button"
              onClick={() => setShowCondFormatModal(true)}
              className={`flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium whitespace-nowrap shrink-0 ${
                (activeSheet.conditionalRules || []).length > 0
                  ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
              title={lang === 'vi' ? 'Thang màu nhiệt, Icon KPI, Trùng lặp, Top 10%' : 'Conditional Formatting'}
            >
              <Palette className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {lang === 'vi' ? 'Định dạng ĐK' : 'Cond. Format'}
                {(activeSheet.conditionalRules || []).length > 0 ? ` (${activeSheet.conditionalRules?.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowNoteModal(true)}
              className={`flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium whitespace-nowrap shrink-0 ${
                activeSheet.notes?.[anchorCell]
                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
              title={lang === 'vi' ? 'Ghi chú ô (Tam giác đỏ góc ô)' : 'Cell Note'}
            >
              <StickyNote className="w-3.5 h-3.5 text-amber-500" />
              <span>{lang === 'vi' ? 'Ghi chú ô' : 'Note'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCellImageModal(true)}
              className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
              title={lang === 'vi' ? 'Chèn ảnh sản phẩm hoặc Mã VietQR vào ô' : 'Insert Image / QR in Cell'}
            >
              <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Ảnh / QR ô' : 'Cell Image'}</span>
            </button>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

            <button
              type="button"
              onClick={() => setShowBatchInvoiceModal(true)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              title="Quét 1–12 ảnh hóa đơn cùng lúc → Tự lập Bảng kê Kế toán có VAT & =SUM()"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Quét nhiều HĐ' : 'Batch OCR'}</span>
            </button>

            {onCreateWordDoc && (
              <button
                type="button"
                disabled={exportingCrossApp !== null}
                onClick={handleExportExcelToWord}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                title="Chuyển bảng tính này thành Báo cáo Word kèm Biểu đồ SVG & nhận định"
              >
                {exportingCrossApp === 'word' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                <span>{lang === 'vi' ? 'Xuất Word' : 'To Word'}</span>
              </button>
            )}

            {onCreatePptDoc && (
              <button
                type="button"
                disabled={exportingCrossApp !== null}
                onClick={handleExportExcelToPpt}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 hover:bg-orange-100 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                title="Tự động tạo 3 Slide PowerPoint báo cáo KPI từ bảng tính hiện tại"
              >
                {exportingCrossApp === 'ppt' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Presentation className="w-3.5 h-3.5" />}
                <span>{lang === 'vi' ? 'Tạo Slide' : 'To Slides'}</span>
              </button>
            )}
          </>
        )}

        {excelTab === 'formulas' && (
          <>
            <button
              type="button"
              onClick={() => setShowCopilotModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'AI Formula Copilot' : 'AI Formula Copilot'}</span>
            </button>

            <button
              type="button"
              onClick={handleAutoSum}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Sigma className="w-3.5 h-3.5" />
              <span>{t(lang, 'excelAutoSum')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFunctionLib((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                showFunctionLib
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? '50+ Hàm Excel & VN' : '50+ Functions'}</span>
            </button>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

            {/* B2. Formula Auditing */}
            <button
              type="button"
              onClick={() => toggleShowFormulasRef.current()}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                activeSheet.showFormulas
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
              title="Ctrl+`"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Hiện công thức (Ctrl+`)' : 'Show Formulas'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTraceMode((m) => (m === 'precedents' ? 'none' : 'precedents'))}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                traceMode === 'precedents'
                  ? 'bg-blue-100 border-blue-500 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
              title={lang === 'vi' ? 'Tô xanh các ô dữ liệu nguồn của công thức hiện tại' : 'Trace Precedents'}
            >
              <GitBranch className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Truy vết nguồn' : 'Precedents'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTraceMode((m) => (m === 'dependents' ? 'none' : 'dependents'))}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                traceMode === 'dependents'
                  ? 'bg-violet-100 border-violet-500 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
              title={lang === 'vi' ? 'Tô tím các ô công thức phụ thuộc vào ô đang chọn' : 'Trace Dependents'}
            >
              <GitBranch className="w-3.5 h-3.5 text-violet-600 rotate-180" />
              <span>{lang === 'vi' ? 'Ô phụ thuộc' : 'Dependents'}</span>
            </button>

            {/* B10. Name Manager */}
            <button
              type="button"
              onClick={() => setNameHistoryTab('names')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Bookmark className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {lang === 'vi' ? 'Vùng đặt tên' : 'Names'}
                {Object.keys(activeSheet.namedRanges || {}).length > 0
                  ? ` (${Object.keys(activeSheet.namedRanges || {}).length})`
                  : ''}
              </span>
            </button>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

            <button
              type="button"
              onClick={() => handleFill('down')}
              className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <ArrowDown className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Fill Xuống' : 'Fill Down'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleFill('right')}
              className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Fill Phải' : 'Fill Right'}</span>
            </button>

            {[
              { label: 'DOCSO', fn: '=DOCSO(F7)' },
              { label: 'THUETNCN', fn: '=THUETNCN(F2)' },
              { label: 'VND2USD', fn: '=VND2USD(F2)' },
              { label: 'CONVERT', fn: '=CONVERT(10,"km","m")' },
              { label: 'XLOOKUP', fn: '=XLOOKUP(A2,A2:A10,F2:F10,"Không thấy")' },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  setCellRaw(anchorCell, q.fn);
                  setEditingCell(anchorCell);
                }}
                className="px-2 py-1 rounded-md text-xs font-mono text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                {q.label}
              </button>
            ))}

            {/* B7. VN Finance Toolkit (Loan Schedule & Bank Recon) */}
            <button
              type="button"
              onClick={() => setShowFinanceToolkit(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Lịch Vay & Đối chiếu 2 Sheet' : 'Loan & Recon'}</span>
            </button>

            <button
              type="button"
              onClick={() => setWhatIfTab('goalseek')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              title="Goal Seek tìm mục tiêu, So sánh 3 Kịch bản What-If, Quét lỗi công thức & Dropdown phụ thuộc"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Goal Seek · Kịch bản · Quét lỗi' : 'Goal Seek · What-If · Audit'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCalcGoalSeekModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap shrink-0"
              title={lang === 'vi' ? 'Bộ giải Goal Seek & 3 Phương án What-If' : 'Goal Seek & 3-Scenario What-If Manager'}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Solver What-If' : 'What-If Solver'}</span>
            </button>

            <select
              aria-label="VN Financial Templates"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) applyVnTemplate(e.target.value);
                e.target.value = '';
              }}
              className="h-8 px-2 text-xs font-semibold rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0"
            >
              <option value="">{lang === 'vi' ? '+ Kho 8 Mẫu Excel Pro...' : '+ 8 Excel Pro Templates...'}</option>
              <option value="vn_payroll">Bảng lương BHXH & Thuế TNCN 7 bậc</option>
              <option value="vn_cashflow">Báo cáo Dòng tiền & P&L 4 Quý</option>
              <option value="vn_inventory">Quản lý Xuất–Nhập–Tồn & Cảnh báo Kho</option>
              <option value="vn_kpi_sales">Bảng KPI Doanh số & Hoa hồng Sales</option>
              <option value="vn_depreciation">Lịch Khấu hao TSCĐ (TT 45/BTC)</option>
              <option value="vn_invoice">Hóa đơn VAT & Hàm =DOCSO()</option>
              <option value="vn_student_budget">Quản lý Chi tiêu Sinh viên 50/30/20</option>
              <option value="vn_student_gpa">Bảng tính Điểm GPA Đại học (Hệ 4)</option>
            </select>
          </>
        )}

        {excelTab === 'data' && (
          <>
            <button
              type="button"
              onClick={() => handleSortColumn('asc')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <ArrowDownAZ className="w-3.5 h-3.5" />
              <span>A → Z</span>
            </button>
            <button
              type="button"
              onClick={() => handleSortColumn('desc')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <ArrowUpZA className="w-3.5 h-3.5" />
              <span>Z → A</span>
            </button>

            <div className="relative flex items-center shrink-0">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5" />
              <input
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={lang === 'vi' ? 'Lọc nhanh dòng...' : 'Filter rows...'}
                className="h-8 pl-8 pr-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-36"
              />
            </div>

            {activeColFilterCount > 0 && (
              <button
                type="button"
                onClick={() => updateActiveSheet((s) => ({ ...s, columnFilters: {} }))}
                className="px-2 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                ✕ Xóa {activeColFilterCount} bộ lọc cột
              </button>
            )}

            {/* B4. Add Visual Slicer for Active Column */}
            <button
              type="button"
              onClick={() => {
                const col = anchorCell.replace(/\d+$/, '') || 'A';
                updateActiveSheet((s) => {
                  const curr = s.slicerCols || [];
                  const exists = curr.includes(col);
                  return { ...s, slicerCols: exists ? curr.filter((c) => c !== col) : [...curr, col] };
                });
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                (activeSheet.slicerCols || []).includes(anchorCell.replace(/\d+$/, ''))
                  ? 'bg-emerald-100 border-emerald-500 text-emerald-800'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
              }`}
              title={lang === 'vi' ? 'Thêm thanh nút bấm lọc trực quan (Slicer) cho cột đang chọn' : 'Toggle Slicer for active column'}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" />
              <span>Slicer cột {anchorCell.replace(/\d+$/, '')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowProToolkitModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              title="Paste Special, Tách cột Text to Columns, Table Styles, Auto-Subtotal & In vừa 1 trang PDF"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Excel Pro Toolkit' : 'Excel Pro Toolkit'}</span>
            </button>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

            <button
              type="button"
              onClick={() => mutateRowStructure('insert')}
              className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Rows3 className="w-3.5 h-3.5 text-emerald-600" />
              <span>+ {lang === 'vi' ? 'Hàng' : 'Row'}</span>
            </button>
            <button
              type="button"
              onClick={() => mutateRowStructure('delete')}
              className="px-2 py-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-xs text-red-600 whitespace-nowrap shrink-0"
            >
              − {lang === 'vi' ? 'Hàng' : 'Row'}
            </button>
            <button
              type="button"
              onClick={() => mutateColStructure('insert')}
              className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Columns className="w-3.5 h-3.5 text-emerald-600" />
              <span>+ {lang === 'vi' ? 'Cột' : 'Col'}</span>
            </button>
            <button
              type="button"
              onClick={() => mutateColStructure('delete')}
              className="px-2 py-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-xs text-red-600 whitespace-nowrap shrink-0"
            >
              − {lang === 'vi' ? 'Cột' : 'Col'}
            </button>

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

            {/* B9. Custom Multi-Row & Multi-Col Freeze Panes */}
            <button
              type="button"
              onClick={() => {
                const pos = parseCellRef(anchorCell);
                if (!pos) return;
                const alreadyCustom = freezeRowsCount === pos.row && freezeColsCount === pos.col;
                if (alreadyCustom || (freezeRowsCount > 1 || freezeColsCount > 0)) {
                  updateActiveSheet((s) => ({ ...s, freezeRow1: true, freezeRows: 1, freezeCols: 0 }));
                  notify(lang === 'vi' ? 'Đã đặt lại cố định mặc định Hàng 1' : 'Reset Freeze Panes to Row 1');
                } else {
                  updateActiveSheet((s) => ({ ...s, freezeRow1: pos.row > 0, freezeRows: pos.row, freezeCols: pos.col }));
                  notify(
                    lang === 'vi'
                      ? `Đã cố định ${pos.row} hàng đầu & ${pos.col} cột đầu (tại ${anchorCell})!`
                      : `Frozen top ${pos.row} row(s) & ${pos.col} col(s)!`
                  );
                }
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                freezeRowsCount > 0 || freezeColsCount > 0
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70'
              }`}
              title={lang === 'vi' ? 'Cố định đa hàng & đa cột tại ô đang chọn (bấm lại để về mặc định)' : 'Custom Freeze Panes at active cell'}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>
                {freezeColsCount > 0 || freezeRowsCount > 1
                  ? `Đang cố định (${freezeRowsCount}H, ${freezeColsCount}C)`
                  : `Cố định tại ${anchorCell}`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => updateActiveSheet((s) => ({ ...s, showDataBars: !s.showDataBars }))}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                activeSheet.showDataBars
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Data Bars' : 'Data Bars'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowChartPanel((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                showChartPanel
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{t(lang, 'excelCharts')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPivotModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Pivot Table</span>
            </button>

            <button
              type="button"
              onClick={() => setShowValidationModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <ListChecks className="w-3.5 h-3.5 text-emerald-600" />
              <span>{lang === 'vi' ? 'Dropdown ô' : 'Dropdown'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGoalSeek(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/50 hover:bg-emerald-100 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <Target className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Goal Seek' : 'Goal Seek'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPowerCleanModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              title="Tách Họ & Tên, Chuẩn hóa SĐT, Xóa trùng, So sánh 2 Sheet (Diff), CSV/JSON"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Power Clean &amp; Diff</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVnCalcModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0"
              title="Tính Lương Gross-Net, Lãi vay, Khấu hao → Tạo Sheet Excel tự động"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Tính Lương/Vay</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVietQrModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap shrink-0"
              title="Tạo Mã QR Chuyển khoản VietQR & Mã vạch Barcode"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>VietQR/Barcode</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPdfStudioModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-xs font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap shrink-0"
              title="PDF Studio: Gộp, Tách, Xoay, Watermark PDF"
            >
              <FileStack className="w-3.5 h-3.5" />
              <span>PDF Studio</span>
            </button>

            <button
              type="button"
              onClick={() => setShowConsolidateModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              title="Gom nhiều File/Sheet Excel thành 1 bảng tổng hợp & Chèn Sparklines hàng loạt"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Gom File &amp; Sparklines</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVnEncodingModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap shrink-0"
              title="Chuyển bảng mã TCVN3 / VNI ↔ Unicode cho toàn bộ Sheet Excel"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>Chuyển mã VN</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAesVaultModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0"
              title="Mã hóa / Mở khóa Workbook Excel bằng mật khẩu AES-256-GCM"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Khóa AES-256</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDataTools(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Flash Fill / Tách cột' : 'Smart Tools'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSparklineModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Sparkline & Nhóm' : 'Sparklines'}</span>
            </button>

            {/* B10. Cell Edit History */}
            <button
              type="button"
              onClick={() => setNameHistoryTab('history')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <History className="w-3.5 h-3.5 text-blue-600" />
              <span>
                {lang === 'vi' ? 'Lịch sử ô' : 'History'}
                {(activeSheet.editHistory || []).length > 0 ? ` (${activeSheet.editHistory?.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const nextProtected = !activeSheet.protected;
                updateActiveSheet((s) => ({ ...s, protected: nextProtected }));
                notify(
                  nextProtected
                    ? lang === 'vi'
                      ? 'Đã khóa bảo vệ toàn bộ ô công thức trên Sheet này!'
                      : 'Protected formula cells on this sheet!'
                    : lang === 'vi'
                    ? 'Đã mở khóa chỉnh sửa Sheet!'
                    : 'Sheet unlocked!'
                );
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${
                activeSheet.protected
                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {activeSheet.protected ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{activeSheet.protected ? (lang === 'vi' ? 'Đang khóa' : 'Protected') : lang === 'vi' ? 'Khóa công thức' : 'Protect'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (recordingMacro) {
                  setRecordingMacro(false);
                  notify(
                    lang === 'vi'
                      ? `Đã dừng ghi Macro (${macroSteps.length} bước).`
                      : `Stopped Macro (${macroSteps.length} steps).`
                  );
                } else {
                  setMacroSteps([]);
                  setRecordingMacro(true);
                  notify(lang === 'vi' ? 'Đang ghi Macro Excel...' : 'Recording Excel Macro...');
                }
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${
                recordingMacro
                  ? 'border-rose-500 bg-rose-50 text-rose-700 animate-pulse'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <CircleDot className="w-3.5 h-3.5 text-rose-600" />
              <span>{recordingMacro ? (lang === 'vi' ? 'Dừng ghi' : 'Stop') : 'Macro'}</span>
            </button>

            {macroSteps.length > 0 && !recordingMacro && (
              <button
                type="button"
                onClick={playExcelMacro}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>
                  {lang === 'vi' ? `Phát (${macroSteps.length})` : `Run (${macroSteps.length})`}
                </span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Function Library Popover Strip */}
      {showFunctionLib && (
        <div className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'vi' ? 'Bấm vào hàm để chèn ngay vào ô ' : 'Click a function to insert into '}
              <span className="font-mono text-emerald-600">{anchorCell}</span>
            </span>
            <button type="button" onClick={() => setShowFunctionLib(false)} className="text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-44 overflow-y-auto">
            {EXCEL_FUNCTION_CATALOG.map((fn) => (
              <button
                key={fn.name}
                type="button"
                onClick={() => {
                  setCellRaw(anchorCell, fn.syntax);
                  setShowFunctionLib(false);
                }}
                className="text-left p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-400 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/30 transition-colors"
              >
                <div className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  {fn.name}
                </div>
                <div className="text-[11px] font-mono text-slate-500 truncate">{fn.syntax}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{fn.descVi}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Formula Bar with Live Formula Auto-Complete & Syntax Tooltip */}
      <div className="relative flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 w-full max-w-full">
        <div className="min-w-12 sm:min-w-20 px-1.5 sm:px-2 py-1 text-xs font-mono font-semibold text-center rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 tabular-nums shrink-0">
          {selectionLabel}
        </div>
        <button
          type="button"
          onClick={() => setShowFunctionLib((v) => !v)}
          className="px-1.5 py-0.5 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded shrink-0"
          title="Insert Function"
        >
          fx
        </button>
        <input
          type="text"
          value={selectedRaw}
          onFocus={() => setFormulaBarFocused(true)}
          onBlur={() => setTimeout(() => setFormulaBarFocused(false), 180)}
          onChange={(e) => setCellRaw(anchorCell, e.target.value)}
          placeholder={
            lang === 'vi'
              ? 'Nhập giá trị hoặc công thức (=SUM, =DOCTIEN, =XLOOKUP...)'
              : 'Enter value or formula (=SUM, =DOCTIEN, =XLOOKUP...)'
          }
          className="flex-1 min-w-0 px-2 sm:px-2.5 py-1 text-xs font-mono rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
        {formulaBarFocused && selectedRaw.startsWith('=') && (() => {
          const matchToken = selectedRaw.slice(1).match(/([A-Z_]+)$/i)?.[1]?.toUpperCase() || '';
          const matches = EXCEL_FUNCTION_CATALOG.filter((fn) =>
            matchToken ? fn.name.toUpperCase().includes(matchToken) : true
          ).slice(0, 7);
          if (matches.length === 0) return null;
          return (
            <div className="absolute left-28 right-4 top-full mt-0.5 z-50 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 rounded-lg shadow-xl overflow-hidden text-xs">
              <div className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/50 border-b border-emerald-200 dark:border-emerald-900 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                Gợi ý hàm nâng cao &amp; Việt hóa (bấm để chèn nhanh vào {anchorCell})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-52 overflow-y-auto">
                {matches.map((fn) => (
                  <button
                    key={fn.name}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setCellRaw(anchorCell, fn.syntax);
                      setFormulaBarFocused(false);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 flex items-center justify-between gap-3"
                  >
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0">{fn.syntax}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{fn.descVi}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Main Content Split: Grid + Chart / AI Panel */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          {/* Interactive Chart Studio Drawer */}
          {showChartPanel && (
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-4 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{t(lang, 'excelCharts')}</span>
                  <select
                    value={chartCfg.type}
                    onChange={(e) =>
                      commitChange({
                        ...payload,
                        chartConfig: {
                          ...chartCfg,
                          type: e.target.value as 'bar' | 'line' | 'area' | 'pie' | 'combo',
                          secondaryCol:
                            e.target.value === 'combo' && !chartCfg.secondaryCol
                              ? colIndexToLetter(Math.min(COLS_COUNT - 1, (parseCellRef(`${chartCfg.valueCol}1`)?.col ?? 1) + 1))
                              : chartCfg.secondaryCol,
                        },
                      })
                    }
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                  >
                    <option value="bar">{lang === 'vi' ? 'Biểu đồ Cột (Bar)' : 'Bar Chart'}</option>
                    <option value="line">{lang === 'vi' ? 'Biểu đồ Đường (Line)' : 'Line Chart'}</option>
                    <option value="combo">{lang === 'vi' ? 'Kết hợp (Cột + Đường 2 trục)' : 'Combo (Dual Y-Axis)'}</option>
                    <option value="area">{lang === 'vi' ? 'Biểu đồ Miền (Area)' : 'Area Chart'}</option>
                    <option value="pie">{lang === 'vi' ? 'Biểu đồ Tròn (Pie)' : 'Pie Chart'}</option>
                  </select>
                  <span className="text-slate-500">{lang === 'vi' ? 'Cột nhãn:' : 'Label:'}</span>
                  <input
                    value={chartCfg.labelCol}
                    onChange={(e) =>
                      commitChange({
                        ...payload,
                        chartConfig: { ...chartCfg, labelCol: e.target.value.toUpperCase().slice(0, 1) || 'A' },
                      })
                    }
                    className="w-10 px-1.5 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <span className="text-slate-500">{lang === 'vi' ? 'Cột số 1:' : 'Val 1:'}</span>
                  <input
                    value={chartCfg.valueCol}
                    onChange={(e) =>
                      commitChange({
                        ...payload,
                        chartConfig: { ...chartCfg, valueCol: e.target.value.toUpperCase().slice(0, 1) || 'B' },
                      })
                    }
                    className="w-10 px-1.5 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  {chartCfg.type === 'combo' && (
                    <>
                      <span className="text-slate-500">{lang === 'vi' ? 'Cột trục phải:' : 'Axis 2:'}</span>
                      <input
                        value={chartCfg.secondaryCol || 'C'}
                        onChange={(e) =>
                          commitChange({
                            ...payload,
                            chartConfig: { ...chartCfg, secondaryCol: e.target.value.toUpperCase().slice(0, 1) || 'C' },
                          })
                        }
                        className="w-10 px-1.5 py-1 text-center font-mono rounded border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-800"
                      />
                    </>
                  )}
                  <span className="text-slate-500">{lang === 'vi' ? 'Hàng:' : 'Rows:'}</span>
                  <input
                    type="number"
                    min={1}
                    max={rowCount}
                    value={chartCfg.startRow}
                    onChange={(e) =>
                      commitChange({
                        ...payload,
                        chartConfig: { ...chartCfg, startRow: Math.max(1, Number(e.target.value)) },
                      })
                    }
                    className="w-12 px-1.5 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <span>–</span>
                  <input
                    type="number"
                    min={1}
                    max={rowCount}
                    value={chartCfg.endRow}
                    onChange={(e) =>
                      commitChange({
                        ...payload,
                        chartConfig: { ...chartCfg, endRow: Math.max(1, Number(e.target.value)) },
                      })
                    }
                    className="w-12 px-1.5 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  {chartCfg.type !== 'pie' && (
                    <label className="flex items-center gap-1 cursor-pointer select-none px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                      <input
                        type="checkbox"
                        checked={!!chartCfg.showTrendline}
                        onChange={(e) =>
                          commitChange({
                            ...payload,
                            chartConfig: { ...chartCfg, showTrendline: e.target.checked },
                          })
                        }
                        className="accent-rose-600"
                      />
                      <span>{lang === 'vi' ? 'Đường xu hướng' : 'Trendline'}</span>
                    </label>
                  )}
                  <button
                    type="button"
                    onClick={applySelectionToChart}
                    className="px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium hover:bg-emerald-100"
                  >
                    {lang === 'vi' ? 'Dùng vùng đang chọn' : 'Use Selection'}
                  </button>
                </div>
                <button type="button" onClick={() => setShowChartPanel(false)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="h-56 w-full bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                {chartData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    {lang === 'vi' ? 'Chưa có dữ liệu số trong vùng cột đã chọn.' : 'No numeric data in selected range.'}
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    {chartCfg.type === 'combo' ? (
                      <ComposedChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="#1d4ed8" />
                        <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar yAxisId="left" dataKey="value" name={`Cột ${chartCfg.valueCol}`} fill="#059669" radius={[4, 4, 0, 0]} />
                        <Line yAxisId="right" type="monotone" dataKey="secondary" name={`Cột ${chartCfg.secondaryCol || 'C'}`} stroke="#1d4ed8" strokeWidth={2.5} dot={{ r: 4 }} />
                        {chartCfg.showTrendline && (
                          <Line yAxisId="left" type="linear" dataKey="trend" name="Xu hướng" stroke="#dc2626" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                        )}
                      </ComposedChart>
                    ) : chartCfg.type === 'bar' ? (
                      chartCfg.showTrendline ? (
                        <ComposedChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Bar dataKey="value" name={`Cột ${chartCfg.valueCol}`} fill="#059669" radius={[4, 4, 0, 0]} />
                          <Line type="linear" dataKey="trend" name="Xu hướng tuyến tính" stroke="#dc2626" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                        </ComposedChart>
                      ) : (
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                          <Bar dataKey="value" fill="#059669" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      )
                    ) : chartCfg.type === 'line' ? (
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                        <Line type="monotone" dataKey="value" name={`Cột ${chartCfg.valueCol}`} stroke="#1d4ed8" strokeWidth={2.5} dot={{ r: 4 }} />
                        {chartCfg.showTrendline && (
                          <Line type="linear" dataKey="trend" name="Xu hướng" stroke="#dc2626" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                        )}
                      </LineChart>
                    ) : chartCfg.type === 'area' ? (
                      <AreaChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                        <Area type="monotone" dataKey="value" stroke="#059669" fill="#a7f3d0" fillOpacity={0.5} />
                      </AreaChart>
                    ) : (
                      <PieChart>
                        <Tooltip formatter={(v) => Number(v).toLocaleString('vi-VN')} />
                        <Pie data={chartData} dataKey="value" nameKey="name" outerRadius={80} label>
                          {chartData.map((_, idx) => (
                            <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                      </PieChart>
                    )}
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          )}

          {/* B2. Formula Auditing Status Strip */}
          {(traceMode !== 'none' || activeSheet.showFormulas) && (
            <div className="px-3 py-1.5 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-800 dark:text-blue-200 shrink-0">
              <div className="flex flex-wrap items-center gap-3">
                {activeSheet.showFormulas && (
                  <span className="font-semibold">
                    👁️ Đang hiển thị công thức gốc (nhấn Ctrl+` để tắt)
                  </span>
                )}
                {traceMode === 'precedents' && (
                  <span>
                    🔵 Truy vết nguồn của <strong>{anchorCell}</strong>: tìm thấy{' '}
                    <strong>{auditHighlights.precedents.size}</strong> ô tham chiếu
                  </span>
                )}
                {traceMode === 'dependents' && (
                  <span>
                    🟣 Ô phụ thuộc vào <strong>{anchorCell}</strong>: tìm thấy{' '}
                    <strong>{auditHighlights.dependents.size}</strong> ô công thức sử dụng ô này
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {traceMode !== 'none' && (
                  <button
                    type="button"
                    onClick={() => setTraceMode('none')}
                    className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-blue-300 text-[11px] font-semibold"
                  >
                    Tắt truy vết
                  </button>
                )}
              </div>
            </div>
          )}

          {/* B4. Interactive Visual Slicers Bar */}
          {(activeSheet.slicerCols || []).length > 0 && (
            <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start gap-3 shrink-0">
              {(activeSheet.slicerCols || []).map((colLetter) => {
                const counts = getUniqueColValues(colLetter);
                const entries = Array.from(counts.entries());
                const headerLabel = String(evaluatedMap[`${colLetter}1`] || `Cột ${colLetter}`);
                const excluded = new Set(activeSheet.columnFilters?.[colLetter]?.excludedValues || []);
                return (
                  <div
                    key={colLetter}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs min-w-[200px] max-w-md"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                        <SlidersHorizontal className="w-3 h-3 text-emerald-600" />
                        <span>
                          {headerLabel} ({colLetter})
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {excluded.size > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveSheet((s) => {
                                const next = { ...(s.columnFilters || {}) };
                                delete next[colLetter];
                                return { ...s, columnFilters: next };
                              })
                            }
                            className="text-[10px] text-emerald-600 font-semibold hover:underline"
                          >
                            Bỏ lọc
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveSheet((s) => ({
                              ...s,
                              slicerCols: (s.slicerCols || []).filter((c) => c !== colLetter),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-500"
                          title="Đóng Slicer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {entries.slice(0, 14).map(([val, cnt]) => {
                        const isSelected = !excluded.has(val);
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => toggleSlicerOption(colLetter, val)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                              isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-slate-100 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {val || '(Trống)'} <span className="opacity-75">({cnt})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Collapsible Row Groups Quick Bar */}
          {(activeSheet.rowGroups || []).length > 0 && (
            <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-semibold text-slate-500 flex items-center gap-1">
                <FolderMinus className="w-3.5 h-3.5 text-emerald-600" />
                <span>{lang === 'vi' ? 'Nhóm dòng:' : 'Row Groups:'}</span>
              </span>
              {(activeSheet.rowGroups || []).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() =>
                    updateActiveSheet((s) => ({
                      ...s,
                      rowGroups: (s.rowGroups || []).map((item) =>
                        item.id === g.id ? { ...item, collapsed: !item.collapsed } : item
                      ),
                    }))
                  }
                  className={`px-2 py-0.5 rounded border font-medium ${
                    g.collapsed
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {g.collapsed ? '+' : '−'} {g.label} ({g.startRow}–{g.endRow})
                </button>
              ))}
            </div>
          )}

          {/* Inline Excel Find & Replace Bar (Ctrl+H) */}
          {showFindReplace && (
            <div className="px-3 py-2 bg-blue-50/80 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900 flex flex-wrap items-center gap-2 text-xs shrink-0">
              <Search className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <input
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleExcelFindNext();
                }}
                placeholder={lang === 'vi' ? 'Tìm trong ô / công thức...' : 'Find in cells/formulas...'}
                className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-44 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <input
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                placeholder={lang === 'vi' ? 'Thay thế bằng...' : 'Replace with...'}
                className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-40 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={handleExcelFindNext}
                className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                {lang === 'vi' ? 'Tìm tiếp' : 'Find Next'}
              </button>
              <button
                type="button"
                onClick={handleExcelReplaceAll}
                className="px-2.5 py-1 rounded border border-blue-300 bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-50"
              >
                {lang === 'vi' ? 'Thay tất cả' : 'Replace All'}
              </button>
              <button
                type="button"
                onClick={() => setShowFindReplace(false)}
                className="ml-auto p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Live Resize Dimension HUD Badge */}
          {(resizingCol || resizingRow) && (
            <div className="fixed bottom-12 right-6 z-50 px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-mono shadow-lg pointer-events-none">
              {resizingCol
                ? `${lang === 'vi' ? 'Cột' : 'Col'} ${resizingCol.col}: W = ${resizingCol.currentW}px`
                : resizingRow
                ? `${lang === 'vi' ? 'Hàng' : 'Row'} ${resizingRow.row}: H = ${resizingRow.currentH}px`
                : ''}
            </div>
          )}

          {/* Spreadsheet Grid */}
          <div
            tabIndex={0}
            onKeyDown={handleGridKeyDown}
            onPaste={handleGridPaste}
            className="flex-1 overflow-auto focus:outline-none select-none relative"
          >
            <table
              ref={tableRef}
              style={gridZoom !== 100 ? { zoom: `${gridZoom}%` } : undefined}
              className="border-collapse table-fixed text-xs"
            >
              <thead className="sticky top-0 z-30">
                <tr>
                  <th
                    onClick={() => {
                      setAnchorCell('A1');
                      setFocusCell(`${colIndexToLetter(activeColsCount - 1)}${rowCount}`);
                    }}
                    title={lang === 'vi' ? 'Chọn toàn bộ bảng tính' : 'Select All'}
                    className="w-11 bg-slate-100 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-800 text-slate-400 font-mono sticky left-0 z-40 cursor-pointer"
                  >
                    ◢
                  </th>
                  {visibleColIndices.map((ci) => {
                    const colLetter = colIndexToLetter(ci);
                    const width = getColWidth(colLetter, ci);
                    const activeCol = selectedBounds.cols.includes(colLetter);
                    const isFrozenCol = ci < freezeColsCount;
                    const hasColFilter = !!activeSheet.columnFilters?.[colLetter];
                    return (
                      <th
                        key={colLetter}
                        onClick={(e) => {
                          if ((e.target as HTMLElement).closest('button')) return;
                          setAnchorCell(`${colLetter}1`);
                          setFocusCell(`${colLetter}${rowCount}`);
                        }}
                        style={{
                          width: `${width}px`,
                          minWidth: `${width}px`,
                          left: isFrozenCol ? `${colLeftOffsets[ci]}px` : undefined,
                        }}
                        className={`h-8 border border-slate-200 dark:border-slate-800 font-semibold text-center select-none cursor-pointer ${
                          isFrozenCol ? 'sticky z-30' : 'relative'
                        } ${
                          activeCol
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1 px-1">
                          <span>{colLetter}</span>
                          {/* B3. Per-Column AutoFilter Dropdown Trigger */}
                          <button
                            type="button"
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveFilterCol(colLetter);
                            }}
                            className={`p-0.5 rounded transition-colors ${
                              hasColFilter
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80 dark:hover:bg-slate-800'
                            }`}
                            title={lang === 'vi' ? `Lọc & Sắp xếp Cột ${colLetter}` : `Filter Column ${colLetter}`}
                          >
                            <ChevronDown className="w-3 h-3" />
                          </button>
                        </div>
                        {/* Column Resize Handle (Drag to Resize · Double-click to AutoFit) */}
                        <div
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setResizingCol({ col: colLetter, startX: e.clientX, startW: width, currentW: width });
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            autoFitColumns([colLetter]);
                          }}
                          title={lang === 'vi' ? 'Kéo để đổi độ rộng cột · Nhấp đúp để AutoFit' : 'Drag to resize · Double-click to AutoFit'}
                          className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-emerald-500/70 transition-colors"
                        />
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((rowNum) => {
                  const isFrozenRow = rowNum <= freezeRowsCount;
                  const stickyTopPx = rowTopOffsets[rowNum] ?? 32 + (rowNum - 1) * DEFAULT_ROW_HEIGHT;
                  const rowH = getRowHeight(rowNum);
                  const activeRow = selectedBounds.rows.includes(rowNum);
                  return (
                    <tr
                      key={rowNum}
                      style={{
                        height: `${rowH}px`,
                        ...(isFrozenRow ? { top: `${stickyTopPx}px` } : {}),
                      }}
                      className={isFrozenRow ? 'sticky z-20 shadow-xs' : ''}
                    >
                      <td
                        onClick={() => {
                          setAnchorCell(`A${rowNum}`);
                          setFocusCell(`${colIndexToLetter(activeColsCount - 1)}${rowNum}`);
                        }}
                        style={{ height: `${rowH}px` }}
                        className={`text-center font-mono tabular-nums border border-slate-200 dark:border-slate-800 select-none sticky left-0 cursor-pointer relative ${
                          isFrozenRow ? 'z-30' : 'z-10'
                        } ${
                          activeRow
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                            : 'bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <span className="leading-none">{rowNum}</span>
                        {/* Row Height Resize Handle (Drag 18px-320px · Double-click to AutoFit) */}
                        <div
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setResizingRow({ row: rowNum, startY: e.clientY, startH: rowH, currentH: rowH });
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            autoFitRows([rowNum]);
                          }}
                          title={lang === 'vi' ? 'Kéo để đổi chiều cao hàng · Nhấp đúp để AutoFit' : 'Drag to resize row · Double-click to AutoFit'}
                          className="absolute left-0 right-0 bottom-0 h-1.5 cursor-row-resize hover:bg-emerald-500/70 transition-colors"
                        />
                      </td>
                      {visibleColIndices.map((ci) => {
                        const colLetter = colIndexToLetter(ci);
                        const key = `${colLetter}${rowNum}`;
                        if (mergeLayout.covered.has(key)) return null;
                        const span = mergeLayout.spans.get(key);
                        const depRule = activeSheet.dependentValidations?.[key];
                        const depParentVal = depRule ? String(evaluatedMap[depRule.sourceCell] ?? activeSheet.cells[depRule.sourceCell] ?? '').trim() : '';
                        const dropdownOpts =
                          (depRule && depParentVal && depRule.mapping[depParentVal]?.length ? depRule.mapping[depParentVal] : undefined) ||
                          activeSheet.validations?.[key];
                        const isAnchor = anchorCell === key;
                        const isSelectionBottomRight =
                          rowNum === selectedBounds.maxR && ci === selectedBounds.maxC;
                        const inRange = selectedSet.has(key);
                        const isEditing = editingCell === key;
                        const st = activeSheet.styles[key] || {};
                        const condSt = conditionalStyleMap[key];
                        const cellNote = activeSheet.notes?.[key];
                        const cellImg = activeSheet.cellImages?.[key];
                        const isFrozenCol = ci < freezeColsCount;
                        const isPrecedent = auditHighlights.precedents.has(key);
                        const isDependent = auditHighlights.dependents.has(key);
                        const evalVal = evaluatedMap[key] ?? '';
                        const rawFormulaText = activeSheet.cells[key] ?? '';
                        const numValRule = activeSheet.numberValidations?.[key];
                        const isNumOutOfRange =
                          Boolean(numValRule) &&
                          rawFormulaText.trim() !== '' &&
                          (!Number.isFinite(Number(evalVal)) ||
                            (numValRule?.min !== undefined && Number(evalVal) < numValRule.min) ||
                            (numValRule?.max !== undefined && Number(evalVal) > numValRule.max));
                        const formatted = activeSheet.showFormulas
                          ? rawFormulaText
                          : formatCellValue(evalVal, st.format, st.decimals);
                        const isNumeric = !activeSheet.showFormulas && typeof evalVal === 'number';
                        const isNegative = isNumeric && evalVal < 0;

                        const dataBarPct =
                          activeSheet.showDataBars && isNumeric && evalVal > 0 && colMaxNumeric[colLetter]
                            ? Math.min(100, Math.round((evalVal / colMaxNumeric[colLetter]) * 100))
                            : 0;

                        const borderClass = isNumOutOfRange
                          ? 'border-2 border-rose-500 bg-rose-50/50 dark:bg-rose-950/30'
                          : st.border === 'all'
                            ? 'border-slate-700 dark:border-slate-300'
                            : st.border === 'bottom'
                            ? 'border-slate-200 dark:border-slate-800 border-b-2 border-b-slate-800 dark:border-b-slate-200'
                            : st.border === 'thick'
                            ? 'border-2 border-slate-800 dark:border-slate-200'
                            : 'border-slate-200 dark:border-slate-800';

                        const liveFormulaRefs = selectedRaw.startsWith('=')
                          ? extractFormulaReferences(selectedRaw, activeSheet.namedRanges)
                          : [];
                        const liveRefIdx = liveFormulaRefs.indexOf(key);
                        const liveRefPalette = ['#2563eb', '#dc2626', '#7c3aed', '#059669', '#d97706'];
                        const liveRefColor = liveRefIdx >= 0 ? liveRefPalette[liveRefIdx % liveRefPalette.length] : undefined;

                        // Fill-handle live preview highlight
                        let inFillPreview = false;
                        if (isDraggingFillHandle && fillDragTarget) {
                          const tp = parseCellRef(fillDragTarget);
                          if (tp) {
                            const downD = tp.row - selectedBounds.maxR;
                            const rightD = tp.col - selectedBounds.maxC;
                            if (downD > 0 && downD >= rightD) {
                              inFillPreview =
                                ci >= selectedBounds.minC &&
                                ci <= selectedBounds.maxC &&
                                rowNum > selectedBounds.maxR &&
                                rowNum <= tp.row;
                            } else if (rightD > 0) {
                              inFillPreview =
                                rowNum >= selectedBounds.minR &&
                                rowNum <= selectedBounds.maxR &&
                                ci > selectedBounds.maxC &&
                                ci <= tp.col;
                            }
                          }
                        }

                        const vAlignCss =
                          st.vAlign === 'top' ? 'top' : st.vAlign === 'bottom' ? 'bottom' : 'middle';

                        return (
                          <td
                            key={key}
                            colSpan={span?.colSpan}
                            rowSpan={span?.rowSpan}
                            title={cellNote ? `Ghi chú (${key}): ${cellNote}` : undefined}
                            onMouseDown={(e) => {
                              if ((e.target as HTMLElement).tagName === 'SELECT') return;
                              if (editingCell && editingCell !== key) setEditingCell(null);
                              if (formatPainterStyle) {
                                updateActiveSheet((sh) => ({
                                  ...sh,
                                  styles: { ...sh.styles, [key]: { ...formatPainterStyle } },
                                }));
                                if (!formatPainterLocked) setFormatPainterStyle(null);
                              }
                              if (e.shiftKey) {
                                setFocusCell(key);
                              } else {
                                setAnchorCell(key);
                                setFocusCell(key);
                                setIsDraggingRange(true);
                                onLocationChange?.(`${activeSheet.name} · ${key}`);
                              }
                            }}
                            onMouseEnter={() => {
                              if (isDraggingFillHandle) {
                                setFillDragTarget(key);
                              } else if (isDraggingRange) {
                                setFocusCell(key);
                              }
                            }}
                            onDoubleClick={() => {
                              if (dropdownOpts) return;
                              setAnchorCell(key);
                              setFocusCell(key);
                              setEditingCell(key);
                            }}
                            style={{
                              height: `${rowH}px`,
                              verticalAlign: vAlignCss,
                              backgroundColor:
                                condSt?.bg || st.bg || (isFrozenRow || isFrozenCol ? '#f8fafc' : undefined),
                              color: condSt?.color || st.color || (isNegative ? '#dc2626' : undefined),
                              fontFamily: activeSheet.showFormulas
                                ? 'monospace'
                                : st.fontFamily
                                ? resolveFontCss(st.fontFamily)
                                : undefined,
                              fontSize: st.fontSize ? `${st.fontSize}px` : undefined,
                              left: isFrozenCol ? `${colLeftOffsets[ci]}px` : undefined,
                              outline: inFillPreview
                                ? '2px dashed #059669'
                                : !isAnchor && liveRefColor
                                ? `2px dashed ${liveRefColor}`
                                : undefined,
                              outlineOffset: inFillPreview || (!isAnchor && liveRefColor) ? '-2px' : undefined,
                            }}
                            className={`px-2 py-0.5 border ${formatPainterStyle ? 'cursor-crosshair' : 'cursor-cell'} ${borderClass} ${
                              isFrozenCol ? (isFrozenRow ? 'sticky z-30' : 'sticky z-10') : 'relative'
                            } ${st.wrap ? 'whitespace-normal leading-snug' : 'truncate'} ${
                              isAnchor
                                ? 'ring-2 ring-inset ring-emerald-600 z-20'
                                : isPrecedent
                                ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/70'
                                : isDependent
                                ? 'ring-2 ring-inset ring-violet-500 bg-violet-50/70'
                                : inFillPreview
                                ? 'bg-emerald-100/60 dark:bg-emerald-950/50'
                                : inRange
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/40'
                                : ''
                            } ${st.bold ? 'font-semibold' : ''} ${st.italic ? 'italic' : ''} ${
                              st.underline ? 'underline' : ''
                            } ${st.strike ? 'line-through' : ''} ${
                              st.align === 'right' || (!st.align && isNumeric)
                                ? 'text-right font-mono tabular-nums'
                                : st.align === 'center'
                                ? 'text-center'
                                : 'text-left'
                            } ${
                              !condSt?.color && !st.color && !isNegative ? 'text-slate-900 dark:text-slate-100' : ''
                            }`}
                          >
                            {/* B6. Classic Excel Red Corner Note Indicator */}
                            {cellNote && (
                              <span
                                aria-label="Cell Note"
                                className="absolute top-0 right-0 w-0 h-0 border-t-[7px] border-t-red-500 border-l-[7px] border-l-transparent pointer-events-none z-20"
                              />
                            )}

                            {dataBarPct > 0 && !isEditing && (
                              <div
                                className="absolute inset-y-1 left-0.5 bg-emerald-500/20 pointer-events-none rounded-xs"
                                style={{ width: `${dataBarPct}%` }}
                              />
                            )}

                            {(activeSheet.checkboxCells || []).includes(key) ? (
                              <div
                                onMouseDown={(e) => e.stopPropagation()}
                                className="flex items-center justify-center w-full h-full relative z-10"
                              >
                                <input
                                  type="checkbox"
                                  checked={String(activeSheet.cells[key] ?? '').toUpperCase() === 'TRUE'}
                                  onChange={(e) => setCellRaw(key, e.target.checked ? 'TRUE' : 'FALSE')}
                                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                                />
                              </div>
                            ) : dropdownOpts && dropdownOpts.length > 0 ? (
                              (() => {
                                const currentVal = activeSheet.cells[key] ?? '';
                                const chipTheme =
                                  activeSheet.dropdownColors?.[key]?.[currentVal] ||
                                  STATUS_DROPDOWN_COLOR_PRESET[currentVal];
                                return (
                                  <select
                                    value={currentVal}
                                    onChange={(e) => setCellRaw(key, e.target.value)}
                                    style={
                                      chipTheme
                                        ? {
                                            backgroundColor: chipTheme.bg,
                                            color: chipTheme.text,
                                          }
                                        : undefined
                                    }
                                    className={`w-full text-xs focus:outline-none cursor-pointer relative z-10 ${
                                      chipTheme
                                        ? 'rounded-md px-1.5 py-0.5 font-semibold'
                                        : 'h-full bg-transparent'
                                    }`}
                                  >
                                    <option value="">— Chọn —</option>
                                    {dropdownOpts.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                );
                              })()
                            ) : isEditing ? (
                              <input
                                autoFocus
                                value={activeSheet.cells[key] ?? ''}
                                onChange={(e) => setCellRaw(key, e.target.value)}
                                onBlur={() => setEditingCell(null)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    setEditingCell(null);
                                    selectSingleCell(`${colLetter}${Math.min(rowCount, rowNum + 1)}`);
                                  } else if (e.key === 'Tab') {
                                    e.preventDefault();
                                    setEditingCell(null);
                                    selectSingleCell(`${colIndexToLetter(Math.min(activeColsCount - 1, ci + 1))}${rowNum}`);
                                  } else if (e.key === 'Escape') {
                                    setEditingCell(null);
                                  }
                                }}
                                className="absolute inset-0 w-full h-full px-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs focus:outline-none z-20"
                              />
                            ) : activeSheet.sparklines?.[key] ? (
                              <div className="relative z-10 flex items-center h-full">
                                {renderSparklineSvg(activeSheet.sparklines[key])}
                              </div>
                            ) : cellImg ? (
                              <div className="relative z-10 flex items-center gap-1.5 h-full">
                                <img
                                  src={cellImg.url}
                                  alt={cellImg.label || key}
                                  className="h-7 w-7 object-contain rounded border border-slate-200 bg-white shrink-0"
                                />
                                <span className="truncate text-[11px]">{formatted || cellImg.label}</span>
                              </div>
                            ) : (
                              <span className="relative z-10 inline-flex items-center gap-1">
                                {condSt?.icon && <span className="text-[11px]">{condSt.icon}</span>}
                                <span>{formatted}</span>
                              </span>
                            )}

                            {/* Interactive Drag-to-Autofill Fill Handle on bottom-right of selection */}
                            {isSelectionBottomRight && !isEditing && (
                              <div
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  setIsDraggingFillHandle(true);
                                  setFillDragTarget(key);
                                }}
                                title={
                                  lang === 'vi'
                                    ? 'Kéo xuống hoặc kéo sang phải để AutoFill công thức / chuỗi số'
                                    : 'Drag down or right to AutoFill series/formulas'
                                }
                                className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-emerald-600 hover:scale-125 border border-white dark:border-slate-900 z-30 cursor-crosshair transition-transform"
                              />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="p-2 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRowCount((r) => Math.min(120, r + 20))}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-700 px-3 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                + {lang === 'vi' ? 'Thêm 20 hàng' : 'Add 20 rows'}
              </button>
              {activeColsCount < 26 && (
                <button
                  type="button"
                  onClick={() =>
                    updateActiveSheet((s) => ({
                      ...s,
                      colCount: Math.min(26, (s.colCount || 14) + 4),
                    }))
                  }
                  className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 px-3 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  + {lang === 'vi' ? `Thêm 4 cột (${activeColsCount}/26)` : `Add 4 cols (${activeColsCount}/26)`}
                </button>
              )}
              {((activeSheet.hiddenRows?.length || 0) > 0 || (activeSheet.hiddenCols?.length || 0) > 0) && (
                <button
                  type="button"
                  onClick={() =>
                    updateActiveSheet((s) => ({ ...s, hiddenRows: [], hiddenCols: [] }))
                  }
                  className="text-xs font-semibold text-amber-700 dark:text-amber-300 px-3 py-1 rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40"
                >
                  {lang === 'vi'
                    ? `Hiện lại ${activeSheet.hiddenRows?.length || 0} hàng & ${activeSheet.hiddenCols?.length || 0} cột đang ẩn`
                    : 'Unhide rows/cols'}
                </button>
              )}
              <span className="ml-auto text-[11px] text-slate-400 hidden sm:inline">
                {lang === 'vi'
                  ? 'Mẹo: Kéo viền hàng/cột để chỉnh kích thước · Nhấp đúp viền để AutoFit · Kéo chấm xanh góc ô để AutoFill'
                  : 'Tip: Drag borders to resize · Double-click to AutoFit · Drag corner square to AutoFill'}
              </span>
            </div>
          </div>

          {/* Bottom Sheet Tabs + Authentic Excel Live Calculation Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1 overflow-x-auto">
              {payload.sheets.map((s) => {
                const active = s.id === activeSheet.id;
                return (
                  <div
                    key={s.id}
                    className={`group flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium cursor-pointer shrink-0 ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border border-slate-200 dark:border-slate-700 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/60'
                    }`}
                    onClick={() => commitChange({ ...payload, activeSheetId: s.id })}
                    onDoubleClick={() => setRenamingSheetId(s.id)}
                  >
                    {renamingSheetId === s.id ? (
                      <input
                        autoFocus
                        defaultValue={s.name}
                        onBlur={(e) => {
                          const val = e.target.value.trim() || s.name;
                          commitChange({
                            ...payload,
                            sheets: payload.sheets.map((sh) => (sh.id === s.id ? { ...sh, name: val } : sh)),
                          });
                          setRenamingSheetId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        }}
                        className="w-24 bg-transparent border-b border-emerald-500 focus:outline-none"
                      />
                    ) : (
                      <span>{s.name}</span>
                    )}
                    {payload.sheets.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSheet(s.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={addSheet}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, 'excelAddSheet')}</span>
              </button>
            </div>

            {/* Live Selection Aggregation Strip (Excel Native Parity) */}
            <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
              <span>
                {lang === 'vi' ? 'Đếm' : 'Count'}: <strong>{selectionStats.count}</strong>
              </span>
              {selectionStats.numCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {lang === 'vi' ? 'Tổng' : 'Sum'}:{' '}
                    <strong>{selectionStats.sum.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {lang === 'vi' ? 'TB' : 'Avg'}:{' '}
                    <strong>{selectionStats.avg.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}</strong>
                  </span>
                  <span className="hidden md:inline" aria-hidden="true">·</span>
                  <span className="hidden md:inline">
                    Min/Max:{' '}
                    <strong>
                      {selectionStats.min.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} /{' '}
                      {selectionStats.max.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}
                    </strong>
                  </span>
                </>
              )}
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
              <div className="hidden sm:flex items-center gap-1.5">
                <input
                  type="range"
                  min={75}
                  max={140}
                  step={5}
                  value={gridZoom}
                  onChange={(e) => setGridZoom(Number(e.target.value))}
                  aria-label="Excel Zoom"
                  className="w-16 accent-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setGridZoom(100)}
                  className="text-[11px] font-mono w-9 text-right hover:text-emerald-600"
                  title={lang === 'vi' ? 'Nhấn để đặt về 100%' : 'Click to reset 100%'}
                >
                  {gridZoom}%
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right AI Data Analyst Panel */}
        {showAiPanel && (
          <aside className="w-full sm:w-96 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shrink-0">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t(lang, 'excelAiTitle')}
                </h3>
              </div>
              <button type="button" onClick={onCloseAiPanel} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setAiMode('analyze')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    aiMode === 'analyze'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t(lang, 'excelAnalyze')}
                </button>
                <button
                  type="button"
                  onClick={() => setAiMode('generate')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    aiMode === 'generate'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t(lang, 'excelGenerateTable')}
                </button>
              </div>

              <div>
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder={t(lang, 'excelPromptPlaceholder')}
                  className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={runExcelAi}
                  className="mt-2 w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{aiMode === 'analyze' ? t(lang, 'excelAnalyze') : t(lang, 'excelGenerateTable')}</span>
                </button>
              </div>

              {aiError && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {aiError}
                </div>
              )}

              {aiResult && (
                <div className="space-y-4 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      {lang === 'vi' ? 'Tổng quan điều hành' : 'Executive Summary'}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{aiResult.executiveSummary}</p>
                  </div>

                  {aiResult.insights?.length > 0 && (
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                        {lang === 'vi' ? 'Nhận định chính' : 'Key Insights'}
                      </div>
                      <ul className="space-y-1.5 list-disc pl-4 text-slate-600 dark:text-slate-300">
                        {aiResult.insights.map((ins, i) => (
                          <li key={i}>{ins}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {aiResult.anomalies?.length > 0 && (
                    <div>
                      <div className="font-semibold text-amber-700 dark:text-amber-400 mb-1.5">
                        {lang === 'vi' ? 'Điểm cần lưu ý / Bất thường' : 'Anomalies & Risks'}
                      </div>
                      <ul className="space-y-1.5 list-disc pl-4 text-slate-600 dark:text-slate-300">
                        {aiResult.anomalies.map((an, i) => (
                          <li key={i}>{an}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {aiResult.suggestedFormulas?.length > 0 && (
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mb-2">
                        {lang === 'vi' ? 'Công thức đề xuất' : 'Suggested Formulas'}
                      </div>
                      <div className="space-y-2">
                        {aiResult.suggestedFormulas.map((sf, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-800 dark:text-slate-100">{sf.label}</span>
                              <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                                {sf.targetCell}
                              </span>
                            </div>
                            <code className="block px-2 py-1 rounded bg-slate-100 dark:bg-slate-900 font-mono text-[11px] text-slate-800 dark:text-slate-200 overflow-x-auto">
                              {sf.formula}
                            </code>
                            <p className="text-slate-500 dark:text-slate-400">{sf.explanation}</p>
                            <button
                              type="button"
                              onClick={() => {
                                const target = sf.targetCell.toUpperCase().replace(/[^A-Z0-9]/g, '');
                                if (target) {
                                  setCellRaw(target, sf.formula);
                                  selectSingleCell(target);
                                }
                              }}
                              className="w-full py-1.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                            >
                              {t(lang, 'excelApplyFormula')} ({sf.targetCell})
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}

        {showColumnStats && (
          <ColumnStatsDrawer
            lang={lang}
            sheet={activeSheet}
            colLetter={anchorCell.replace(/\d+$/, '') || 'A'}
            rowCount={rowCount}
            onClose={() => setShowColumnStats(false)}
          />
        )}
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-12 right-5 z-50 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg border border-slate-700">
          {toastMsg}
        </div>
      )}

      {/* Excel Pro Modals */}
      {showPivotModal && (
        <PivotTableModal
          lang={lang}
          sheet={activeSheet}
          onCreatePivotSheet={(newSheet) => {
            commitChange({
              ...payload,
              sheets: [...payload.sheets, newSheet],
              activeSheetId: newSheet.id,
            });
            notify(lang === 'vi' ? `Đã tạo Pivot Sheet "${newSheet.name}"!` : `Created Pivot Sheet "${newSheet.name}"!`);
          }}
          onClose={() => setShowPivotModal(false)}
        />
      )}

      {showValidationModal && (
        <DataValidationModal
          lang={lang}
          selectionLabel={selectionLabel}
          initialOptions={activeSheet.validations?.[anchorCell] || []}
          onApply={applyDropdownValidation}
          onClose={() => setShowValidationModal(false)}
        />
      )}

      {showOcrModal && (
        <ReceiptOcrModal
          lang={lang}
          onInsertOcrSheet={handleInsertOcrSheet}
          onClose={() => setShowOcrModal(false)}
        />
      )}

      {showGoalSeek && (
        <GoalSeekModal
          lang={lang}
          sheet={activeSheet}
          defaultTargetCell={anchorCell}
          onApplyValue={(cell, val) => {
            setCellRaw(cell, val);
            notify(
              lang === 'vi'
                ? `Đã cập nhật ô ${cell} = ${val} theo lời giải Goal Seek!`
                : `Updated ${cell} = ${val} from Goal Seek!`
            );
          }}
          onClose={() => setShowGoalSeek(false)}
        />
      )}

      {showDataTools && (
        <ExcelDataToolsModal
          lang={lang}
          sheet={activeSheet}
          defaultCol={anchorCell.replace(/\d+$/, '') || 'A'}
          onApplyCells={(nextCells, msg) => {
            updateActiveSheet((s) => ({ ...s, cells: nextCells }));
            notify(msg);
          }}
          onClose={() => setShowDataTools(false)}
        />
      )}

      {showSparklineModal && (
        <SparklineGroupModal
          lang={lang}
          targetCell={anchorCell}
          existingGroups={activeSheet.rowGroups || []}
          onSaveSparkline={(cell, cfg) => {
            updateActiveSheet((s) => {
              const nextSpark = { ...(s.sparklines || {}) };
              if (!cfg) delete nextSpark[cell];
              else nextSpark[cell] = cfg;
              return { ...s, sparklines: nextSpark };
            });
            notify(
              cfg
                ? lang === 'vi'
                  ? `Đã chèn Sparkline vào ô ${cell}!`
                  : `Inserted Sparkline in ${cell}!`
                : lang === 'vi'
                ? `Đã xóa Sparkline tại ${cell}`
                : `Removed Sparkline from ${cell}`
            );
          }}
          onAddRowGroup={(grp: ExcelRowGroup) => {
            updateActiveSheet((s) => ({
              ...s,
              rowGroups: [...(s.rowGroups || []), grp],
            }));
            notify(lang === 'vi' ? `Đã tạo nhóm hàng "${grp.label}"` : `Added row group "${grp.label}"`);
          }}
          onToggleRowGroup={(id) => {
            updateActiveSheet((s) => ({
              ...s,
              rowGroups: (s.rowGroups || []).map((g) => (g.id === id ? { ...g, collapsed: !g.collapsed } : g)),
            }));
          }}
          onDeleteRowGroup={(id) => {
            updateActiveSheet((s) => ({
              ...s,
              rowGroups: (s.rowGroups || []).filter((g) => g.id !== id),
            }));
          }}
          onClose={() => setShowSparklineModal(false)}
        />
      )}

      {/* Excel Pro+ Modals (B1–B10) */}
      {showCondFormatModal && (
        <ConditionalFormatModal
          lang={lang}
          selectionRange={selectionLabel}
          rules={activeSheet.conditionalRules || []}
          onAddRule={(rule: ExcelConditionalRule) => {
            updateActiveSheet((s) => ({
              ...s,
              conditionalRules: [...(s.conditionalRules || []), rule],
            }));
            notify(lang === 'vi' ? `Đã áp dụng định dạng có điều kiện cho ${rule.range}` : `Added rule for ${rule.range}`);
          }}
          onDeleteRule={(id) => {
            updateActiveSheet((s) => ({
              ...s,
              conditionalRules: (s.conditionalRules || []).filter((r) => r.id !== id),
            }));
          }}
          onClose={() => setShowCondFormatModal(false)}
        />
      )}

      {activeFilterCol && (
        <ColumnFilterPopover
          colLetter={activeFilterCol}
          uniqueValues={Array.from(getUniqueColValues(activeFilterCol).keys())}
          currentFilter={activeSheet.columnFilters?.[activeFilterCol]}
          onSortCol={(dir) => handleSortColumn(dir, activeFilterCol)}
          onApplyFilter={(filter: ExcelColumnFilter | null) => {
            updateActiveSheet((s) => {
              const next = { ...(s.columnFilters || {}) };
              if (!filter) delete next[activeFilterCol];
              else next[activeFilterCol] = filter;
              return { ...s, columnFilters: next };
            });
          }}
          onClose={() => setActiveFilterCol(null)}
        />
      )}

      {showNoteModal && (
        <CellNoteModal
          cellKey={anchorCell}
          initialNote={activeSheet.notes?.[anchorCell] || ''}
          onSave={(note) => {
            updateActiveSheet((s) => {
              const nextNotes = { ...(s.notes || {}) };
              if (!note) delete nextNotes[anchorCell];
              else nextNotes[anchorCell] = note;
              return { ...s, notes: nextNotes };
            });
            notify(note ? `Đã lưu ghi chú cho ô ${anchorCell}!` : `Đã xóa ghi chú ô ${anchorCell}`);
          }}
          onClose={() => setShowNoteModal(false)}
        />
      )}

      {showFinanceToolkit && (
        <VnFinanceToolkitModal
          lang={lang}
          sheets={payload.sheets}
          onCreateSheet={(newSheet) => {
            commitChange({
              ...payload,
              sheets: [...payload.sheets, newSheet],
              activeSheetId: newSheet.id,
            });
            notify(lang === 'vi' ? `Đã tạo Sheet "${newSheet.name}"!` : `Created sheet "${newSheet.name}"!`);
          }}
          onClose={() => setShowFinanceToolkit(false)}
        />
      )}

      {showCopilotModal && (
        <AiFormulaCopilotModal
          lang={lang}
          activeCell={anchorCell}
          sheetName={activeSheet.name}
          tablePreview={buildTablePreview()}
          namedRanges={activeSheet.namedRanges}
          onInsertFormula={(cellKey, formula) => {
            const cleanKey = cellKey.toUpperCase().replace(/[^A-Z0-9]/g, '') || anchorCell;
            setCellRaw(cleanKey, formula);
            selectSingleCell(cleanKey);
            notify(lang === 'vi' ? `Đã chèn công thức AI vào ô ${cleanKey}!` : `Inserted AI formula into ${cleanKey}!`);
          }}
          onClose={() => setShowCopilotModal(false)}
        />
      )}

      {showCellImageModal && (
        <CellImageQrModal
          cellKey={anchorCell}
          current={activeSheet.cellImages?.[anchorCell]}
          onSave={(img: ExcelCellImage | null) => {
            updateActiveSheet((s) => {
              const nextImgs = { ...(s.cellImages || {}) };
              if (!img) delete nextImgs[anchorCell];
              else nextImgs[anchorCell] = img;
              return { ...s, cellImages: nextImgs };
            });
            notify(img ? `Đã chèn ảnh/QR vào ô ${anchorCell}!` : `Đã xóa ảnh ô ${anchorCell}`);
          }}
          onClose={() => setShowCellImageModal(false)}
        />
      )}

      {nameHistoryTab && (
        <NameManagerHistoryModal
          lang={lang}
          initialTab={nameHistoryTab}
          selectionRange={selectionLabel}
          activeCell={anchorCell}
          namedRanges={activeSheet.namedRanges || {}}
          editHistory={activeSheet.editHistory || []}
          onUpdateNamedRanges={(next) => {
            updateActiveSheet((s) => ({ ...s, namedRanges: next }));
            notify(lang === 'vi' ? 'Đã cập nhật Vùng đặt tên!' : 'Updated Named Ranges!');
          }}
          onInsertNameFormula={(formula) => {
            setCellRaw(anchorCell, formula);
            notify(lang === 'vi' ? `Đã chèn ${formula} vào ô ${anchorCell}` : `Inserted ${formula}`);
          }}
          onRestoreCellValue={(cellKey, val) => {
            setCellRaw(cellKey, val);
            selectSingleCell(cellKey);
            notify(lang === 'vi' ? `Đã khôi phục ô ${cellKey} về "${val || '(trống)'}"` : `Restored ${cellKey}`);
          }}
          onClose={() => setNameHistoryTab(null)}
        />
      )}

      {backstageTab && (
        <OfficeBackstageModal
          docType="excel"
          title={title}
          lang={lang}
          initialTab={backstageTab}
          allDocs={allDocs}
          printHtml={buildSheetPrintHtml()}
          onNewBlank={(type) => onCreateDoc?.(type)}
          onApplyTemplate={applyVnTemplate}
          onOpenDoc={(id) => onOpenDoc?.(id)}
          onImportLocalFile={(file) => {
            void importWorkbookFile(file);
          }}
          onSaveNow={() => onSaveNow?.()}
          onSaveAs={(newTitle, folder) => onSaveAs?.(newTitle, folder)}
          onExportFormat={(fmt) => {
            if (fmt === 'xlsx') exportXlsx();
            else if (fmt === 'csv') exportCsv();
            else if (fmt === 'pdf') void handleExportPdf();
          }}
          onClose={() => setBackstageTab(null)}
        />
      )}

      {showPowerCleanModal && (
        <ExcelPowerCleanModal
          lang={lang}
          sheets={payload.sheets}
          activeSheet={activeSheet}
          onUpdateActiveSheet={(nextCells, nextStyles, message) => {
            updateActiveSheet((s) => ({
              ...s,
              cells: nextCells,
              styles: nextStyles ?? s.styles,
            }));
            if (message) notify(message);
          }}
          onClose={() => setShowPowerCleanModal(false)}
        />
      )}

      {showVnCalcModal && (
        <VnCalculatorsModal
          lang={lang}
          onCreateExcelSheet={(sheetTitle, rows) => {
            const newCells: Record<string, string> = {};
            const newStyles: Record<string, CellStyle> = {};
            rows.forEach((row, rIdx) => {
              row.slice(0, COLS_COUNT).forEach((val, cIdx) => {
                const key = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
                newCells[key] = String(val ?? '');
                if (rIdx === 0) {
                  newStyles[key] = { bold: true, bg: '#f1f5f9', align: cIdx === 0 ? 'left' : 'right' };
                } else if (rIdx === rows.length - 1) {
                  newStyles[key] = { bold: true, bg: '#ecfdf5', align: cIdx === 0 ? 'left' : 'right' };
                } else if (!Number.isNaN(Number(val)) && val !== '') {
                  newStyles[key] = { align: 'right', format: Math.abs(Number(val)) >= 10000 ? 'vnd' : 'number' };
                }
              });
            });
            const newSheetId = `sheet_calc_${Date.now()}`;
            const newSheet: ExcelSheet = {
              id: newSheetId,
              name: sheetTitle.slice(0, 24),
              cells: newCells,
              styles: newStyles,
            };
            commitChange({
              ...payload,
              sheets: [...payload.sheets, newSheet],
              activeSheetId: newSheetId,
            });
            notify(`Đã tạo sheet "${sheetTitle}" thành công!`);
          }}
          onClose={() => setShowVnCalcModal(false)}
        />
      )}

      {showVietQrModal && (
        <VietQrBarcodeModal
          lang={lang}
          onClose={() => setShowVietQrModal(false)}
        />
      )}

      {showPdfStudioModal && (
        <PdfStudioModal
          lang={lang}
          onClose={() => setShowPdfStudioModal(false)}
        />
      )}

      {showConsolidateModal && (
        <ExcelConsolidateAndSparklineModal
          lang={lang}
          sheets={payload.sheets}
          activeSheet={activeSheet}
          onCreateMergedSheet={(sheetName, rows) => {
            const newCells: Record<string, string> = {};
            const newStyles: Record<string, CellStyle> = {};
            rows.forEach((row, rIdx) => {
              row.slice(0, COLS_COUNT).forEach((val, cIdx) => {
                const key = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
                newCells[key] = String(val ?? '');
                if (rIdx === 0) newStyles[key] = { bold: true, bg: '#f1f5f9' };
              });
            });
            const newSheetId = `sheet_merge_${Date.now()}`;
            const newSheet: ExcelSheet = {
              id: newSheetId,
              name: sheetName.slice(0, 24),
              cells: newCells,
              styles: newStyles,
            };
            commitChange({
              ...payload,
              sheets: [...payload.sheets, newSheet],
              activeSheetId: newSheetId,
            });
            notify(`Đã gom dữ liệu & tạo sheet "${sheetName}" (${rows.length} dòng)!`);
          }}
          onApplyBatchSparklines={(updates, toggleDataBars) => {
            updateActiveSheet((s) => ({
              ...s,
              sparklines: { ...(s.sparklines || {}), ...updates },
              showDataBars: toggleDataBars !== undefined ? toggleDataBars : s.showDataBars,
            }));
            notify(`Đã chèn ${Object.keys(updates).length} biểu đồ mini Sparklines!`);
          }}
          onClose={() => setShowConsolidateModal(false)}
        />
      )}

      {showVnEncodingModal && (
        <VnEncodingModal
          lang={lang}
          onApplyExcelSheet={(action) => {
            let count = 0;
            const nextCells: Record<string, string> = { ...activeSheet.cells };
            for (const [k, v] of Object.entries(nextCells)) {
              if (!v || v.startsWith('=')) continue;
              const conv = transformVietnameseText(v, action);
              if (conv !== v) {
                nextCells[k] = conv;
                count++;
              }
            }
            updateActiveSheet((s) => ({ ...s, cells: nextCells }));
            notify(`Đã chuyển mã Tiếng Việt cho ${count} ô trong Sheet "${activeSheet.name}"!`);
            return count;
          }}
          onClose={() => setShowVnEncodingModal(false)}
        />
      )}

      {showCellSizeModal && (
        <ExcelCellFormatModal
          lang={lang}
          selectedRows={selectedBounds.rows}
          selectedCols={selectedBounds.cols}
          currentRowHeight={getRowHeight(selectedBounds.minR)}
          currentColWidth={getColWidth(selectedBounds.cols[0] || 'A', selectedBounds.minC)}
          hiddenRowsCount={activeSheet.hiddenRows?.length || 0}
          hiddenColsCount={activeSheet.hiddenCols?.length || 0}
          colsCount={activeColsCount}
          onSetRowHeights={(rows, h) => {
            updateActiveSheet((s) => {
              const next = { ...(s.rowHeights || {}) };
              rows.forEach((r) => {
                next[r] = h;
              });
              return { ...s, rowHeights: next };
            });
            notify(lang === 'vi' ? `Đã đặt chiều cao ${h}px cho ${rows.length} hàng!` : `Set ${rows.length} rows to ${h}px!`);
          }}
          onSetColWidths={(cols, w) => {
            updateActiveSheet((s) => {
              const next = { ...(s.colWidths || {}) };
              cols.forEach((c) => {
                next[c] = w;
              });
              return { ...s, colWidths: next };
            });
            notify(lang === 'vi' ? `Đã đặt độ rộng ${w}px cho ${cols.length} cột!` : `Set ${cols.length} cols to ${w}px!`);
          }}
          onAutoFitRows={autoFitRows}
          onAutoFitCols={autoFitColumns}
          onHideRows={(rows) => {
            updateActiveSheet((s) => ({
              ...s,
              hiddenRows: Array.from(new Set([...(s.hiddenRows || []), ...rows])),
            }));
            notify(lang === 'vi' ? `Đã ẩn ${rows.length} hàng!` : `Hidden ${rows.length} rows!`);
          }}
          onHideCols={(cols) => {
            updateActiveSheet((s) => ({
              ...s,
              hiddenCols: Array.from(new Set([...(s.hiddenCols || []), ...cols])),
            }));
            notify(lang === 'vi' ? `Đã ẩn ${cols.length} cột!` : `Hidden ${cols.length} cols!`);
          }}
          onUnhideAll={() => {
            updateActiveSheet((s) => ({ ...s, hiddenRows: [], hiddenCols: [] }));
            notify(lang === 'vi' ? 'Đã hiện lại toàn bộ hàng và cột bị ẩn!' : 'Unhidden all rows & columns!');
          }}
          onResetAllSizes={() => {
            updateActiveSheet((s) => ({ ...s, rowHeights: {}, colWidths: {} }));
            notify(lang === 'vi' ? 'Đã đặt lại kích thước hàng & cột mặc định!' : 'Reset all cell sizes!');
          }}
          onAddColumns={(delta) => {
            updateActiveSheet((s) => ({
              ...s,
              colCount: Math.min(26, (s.colCount || 14) + delta),
            }));
            notify(lang === 'vi' ? `Đã mở rộng thêm ${delta} cột!` : `Added ${delta} columns!`);
          }}
          onClose={() => setShowCellSizeModal(false)}
        />
      )}

      {showProToolkitModal && (
        <ExcelProToolkitModal
          lang={lang}
          sheet={activeSheet}
          evaluatedMap={evaluatedMap}
          anchorCell={anchorCell}
          focusCell={focusCell}
          rowCount={rowCount}
          colsCount={activeColsCount}
          onApplySheetUpdate={(updater, msg) => {
            updateActiveSheet(updater);
            notify(msg);
          }}
          onExportFitPdf={handleExportFitPdf}
          onClose={() => setShowProToolkitModal(false)}
        />
      )}

      {showAesVaultModal && (
        <AesVaultLockModal
          lang={lang}
          docType="excel"
          docTitle={title}
          currentPayload={payload}
          onRestoreDecrypted={(restored) => {
            const ep = restored as ExcelPayload;
            if (ep && Array.isArray(ep.sheets) && ep.sheets.length > 0) {
              commitChange(ep);
              notify('Đã giải mã AES-256 và khôi phục toàn bộ Workbook Excel!');
            }
          }}
          onClose={() => setShowAesVaultModal(false)}
        />
      )}

      {showBatchInvoiceModal && (
        <BatchInvoiceOcrModal
          lang={lang}
          onClose={() => setShowBatchInvoiceModal(false)}
          onExportRowsToExcel={handleBatchInvoicesToSheet}
        />
      )}

      {whatIfTab && (
        <ExcelWhatIfProModal
          lang={lang}
          sheet={activeSheet}
          evaluatedMap={evaluatedMap}
          anchorCell={anchorCell}
          initialTab={whatIfTab}
          onApplyCellValue={(cell, value, message) => {
            setCellRaw(cell, value);
            notify(message);
          }}
          onUpdateSheet={(updater, message) => {
            updateActiveSheet(updater);
            notify(message);
          }}
          onCreateScenarioSheet={(sheetName, cells, styles) => {
            const newId = `sh_scen_${Date.now()}`;
            const nextSheets: ExcelSheet[] = [
              ...payload.sheets,
              { id: newId, name: sheetName, cells, styles },
            ];
            commitChange({ ...payload, sheets: nextSheets, activeSheetId: newId });
            notify(lang === 'vi' ? `Đã tạo Sheet "${sheetName}"!` : `Created sheet "${sheetName}"!`);
          }}
          onJumpToCell={(cell) => {
            setAnchorCell(cell);
            setFocusCell(cell);
            notify(lang === 'vi' ? `Đã chuyển tới ô ${cell}` : `Jumped to ${cell}`);
          }}
          onClose={() => setWhatIfTab(null)}
        />
      )}

      {showCalcGoalSeekModal && (
        <SheetGoalSeekScenarioModal
          lang={lang}
          sheet={activeSheet}
          onApplyCellValue={(cellKey, value) => {
            setCellRaw(cellKey, value);
            notify(lang === 'vi' ? `Đã áp dụng nghiệm Goal Seek vào ô ${cellKey} = ${value}` : `Applied Goal Seek to ${cellKey}`);
          }}
          onCreateScenarioSheet={(newSheet) => {
            const nextSheets = [...payload.sheets, newSheet];
            commitChange({ ...payload, sheets: nextSheets, activeSheetId: newSheet.id });
            notify(lang === 'vi' ? `Đã tạo Sheet "${newSheet.name}"!` : `Created sheet "${newSheet.name}"!`);
          }}
          onClose={() => setShowCalcGoalSeekModal(false)}
        />
      )}

      {showFilterViewsModal && (
        <FilterViewsModal
          lang={lang}
          filterViews={activeSheet.filterViews || []}
          activeFilterViewId={activeSheet.activeFilterViewId}
          currentFilters={activeSheet.columnFilters || {}}
          onSaveNewView={(viewName) => {
            const newView = {
              id: `fv_${Date.now()}`,
              name: viewName,
              columnFilters: { ...(activeSheet.columnFilters || {}) },
              createdAt: Date.now(),
            };
            updateActiveSheet((s) => ({
              ...s,
              filterViews: [...(s.filterViews || []), newView],
              activeFilterViewId: newView.id,
            }));
            notify(lang === 'vi' ? `Đã lưu chế độ lọc "${viewName}"!` : `Saved Filter View "${viewName}"!`);
          }}
          onApplyView={(view) => {
            if (!view) {
              updateActiveSheet((s) => ({
                ...s,
                columnFilters: {},
                activeFilterViewId: undefined,
              }));
              notify(lang === 'vi' ? 'Đã tắt bộ lọc cá nhân!' : 'Cleared Filter View!');
            } else {
              updateActiveSheet((s) => ({
                ...s,
                columnFilters: { ...view.columnFilters },
                activeFilterViewId: view.id,
              }));
              notify(lang === 'vi' ? `Đang xem bộ lọc "${view.name}"` : `Applied Filter View "${view.name}"`);
            }
          }}
          onDeleteView={(id) => {
            updateActiveSheet((s) => ({
              ...s,
              filterViews: (s.filterViews || []).filter((v) => v.id !== id),
              activeFilterViewId: s.activeFilterViewId === id ? undefined : s.activeFilterViewId,
            }));
          }}
          onClose={() => setShowFilterViewsModal(false)}
        />
      )}

      {showSmartTableModal && (
        <SmartTableBuilderModal
          lang={lang}
          defaultRange={selectionLabel.includes(':') ? selectionLabel : 'A1:F8'}
          onApplySmartTable={(cfg) => {
            updateActiveSheet((s) => applySmartTableToSheet(s, cfg));
            notify(lang === 'vi' ? `Đã tạo Bảng thông minh "${cfg.name}"!` : `Applied Smart Table "${cfg.name}"!`);
          }}
          onClose={() => setShowSmartTableModal(false)}
        />
      )}

      {showSmartCleanupModal && (
        <SmartCleanupModal
          lang={lang}
          sheet={activeSheet}
          rowCount={rowCount}
          colCount={activeColsCount}
          onApplyCleanup={(nextCells, summary) => {
            updateActiveSheet((s) => ({ ...s, cells: nextCells }));
            notify(summary);
          }}
          onClose={() => setShowSmartCleanupModal(false)}
        />
      )}
    </div>
  );
};
