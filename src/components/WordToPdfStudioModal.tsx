import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AlignJustify,
  CheckCircle2,
  Download,
  FilePlus2,
  FileText,
  FileUp,
  LayoutTemplate,
  Loader2,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AppLanguage, OfficeDocument, WordPayload } from '../types';
import {
  buildWordToPdfScopedCss,
  DEFAULT_WORD_TO_PDF_OPTIONS,
  exportPaginatedPagesToPdf,
  findBalancedWordToPdfOptions,
  formatPageNumberLabel,
  loadWordSourceFileToHtml,
  markdownToCleanHtml,
  MM_PER_CM,
  paginateWordHtml,
  PX_PER_MM,
  SAMPLE_WORD_TO_PDF_HTML,
  WORD_TO_PDF_FONTS,
  WORD_TO_PDF_PRESETS,
  type WordToPdfBorderStyle,
  type WordToPdfFontId,
  type WordToPdfOptions,
  type WordToPdfPageNumFormat,
  type WordToPdfPageNumPos,
  type WordToPdfPaperSize,
  type WordToPdfPresetId,
  type WordToPdfQuality,
} from '../utils/wordToPdfEngine';

interface WordToPdfStudioModalProps {
  lang: AppLanguage;
  allDocs?: OfficeDocument[];
  initialDoc?: OfficeDocument | null;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
  onClose: () => void;
}

type RailTab = 'layout' | 'optimize' | 'print';
type StageMode = 'preview' | 'source';

const ACCENT_SWATCHES = ['#2563eb', '#1e3a8a', '#0f766e', '#0f172a', '#b91c1c', '#7c3aed'];
const WATERMARK_CHIPS = ['', 'BẢN NHÁP', 'MẬT', 'NỘI BỘ', 'BẢN SAO'];

export const WordToPdfStudioModal: React.FC<WordToPdfStudioModalProps> = ({
  lang,
  allDocs = [],
  initialDoc,
  onCreateWordDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(
    () => allDocs.filter((d) => d.type === 'word'),
    [allDocs]
  );

  const [docTitle, setDocTitle] = useState<string>(() => {
    if (initialDoc && initialDoc.type === 'word') return initialDoc.title || 'Tai_lieu';
    return 'Bao_cao_tong_ket_Q4';
  });
  const [sourceHtml, setSourceHtml] = useState<string>(() => {
    if (initialDoc && initialDoc.type === 'word') {
      const p = initialDoc.payload as WordPayload;
      if (p?.html && p.html.trim()) return p.html;
    }
    return SAMPLE_WORD_TO_PDF_HTML;
  });
  const [sourceName, setSourceName] = useState<string>(() => {
    if (initialDoc && initialDoc.type === 'word') return `${initialDoc.title} (VinaDoc)`;
    return isVi ? 'Bản mẫu báo cáo chuẩn' : 'Sample report';
  });
  const [sourceTextDraft, setSourceTextDraft] = useState<string>('');
  const [opts, setOpts] = useState<WordToPdfOptions>(() => {
    if (initialDoc && initialDoc.type === 'word') {
      const p = initialDoc.payload as WordPayload;
      return {
        ...DEFAULT_WORD_TO_PDF_OPTIONS,
        paperSize: p.pageSize || 'A4',
        orientation: p.orientation || 'portrait',
        headerText: p.headerText || '',
        footerText: p.footerText || '',
      };
    }
    return { ...DEFAULT_WORD_TO_PDF_OPTIONS };
  });

  const [railTab, setRailTab] = useState<RailTab>('layout');
  const [stageMode, setStageMode] = useState<StageMode>('preview');
  const [zoom, setZoom] = useState<number>(() => (typeof window !== 'undefined' && window.innerWidth < 900 ? 0.44 : 0.72));
  const [dragging, setDragging] = useState(false);
  const [loadingFile, setLoadingFile] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ cur: number; total: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [activePreviewPage, setActivePreviewPage] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const statusTimerRef = useRef<number | null>(null);

  const flash = (text: string, type: 'ok' | 'warn' = 'ok') => {
    setStatusMsg({ type, text });
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setStatusMsg(null), 4000);
  };

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  // Re-paginate cleanly whenever source HTML or optimization options change
  const paginated = useMemo(() => {
    return paginateWordHtml(sourceHtml, opts);
  }, [sourceHtml, opts]);

  const scopedCss = useMemo(() => buildWordToPdfScopedCss(opts), [opts]);

  // Clamp active preview page index
  useEffect(() => {
    if (activePreviewPage >= paginated.pages.length) {
      setActivePreviewPage(Math.max(0, paginated.pages.length - 1));
    }
  }, [paginated.pages.length, activePreviewPage]);

  const updateOpt = <K extends keyof WordToPdfOptions>(key: K, val: WordToPdfOptions[K]) => {
    setOpts((prev) => ({ ...prev, [key]: val }));
  };

  const updateMargin = (side: keyof WordToPdfOptions['marginsCm'], raw: string) => {
    const num = parseFloat(raw);
    const clamped = Number.isFinite(num) ? Math.max(0.5, Math.min(5, num)) : 1.5;
    setOpts((prev) => ({
      ...prev,
      marginsCm: { ...prev.marginsCm, [side]: clamped },
    }));
  };

  const applyPreset = (presetId: WordToPdfPresetId) => {
    const found = WORD_TO_PDF_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setOpts((prev) => ({
      ...prev,
      preset: presetId,
      ...found.patch,
      marginsCm: found.patch.marginsCm ? { ...found.patch.marginsCm } : prev.marginsCm,
    }));
    flash(
      isVi
        ? `Đã áp dụng bố cục "${found.labelVi}"`
        : `Applied "${found.labelEn}" preset`
    );
  };

  const handleLoadFile = async (file: File | undefined) => {
    if (!file) return;
    const okExt = /\.(docx|doc|html|htm|md|markdown|txt)$/i.test(file.name);
    if (!okExt) {
      flash(
        isVi
          ? 'Hỗ trợ tệp .docx, .doc, .html, .md và .txt.'
          : 'Supported files: .docx, .doc, .html, .md, .txt.',
        'warn'
      );
      return;
    }
    setLoadingFile(true);
    setWarnings([]);
    try {
      const loaded = await loadWordSourceFileToHtml(file);
      setSourceHtml(loaded.html);
      setDocTitle(loaded.title);
      setSourceName(file.name);
      setWarnings(loaded.warnings);
      setStageMode('preview');
      setActivePreviewPage(0);
      flash(
        isVi
          ? `Đã nạp "${file.name}" và tự động phân trang tối ưu!`
          : `Loaded "${file.name}" and auto-paginated!`
      );
    } catch {
      flash(
        isVi
          ? `Không đọc được tệp "${file.name}". Hãy kiểm tra tệp có bị lỗi hoặc đặt mật khẩu không.`
          : `Could not read "${file.name}".`,
        'warn'
      );
    } finally {
      setLoadingFile(false);
    }
  };

  const handlePickWorkspaceDoc = (docId: string) => {
    const doc = wordDocs.find((d) => d.id === docId);
    if (!doc) return;
    const p = doc.payload as WordPayload;
    setSourceHtml(p?.html || '<p></p>');
    setDocTitle(doc.title || 'Tai_lieu');
    setSourceName(`${doc.title} (VinaDoc)`);
    setOpts((prev) => ({
      ...prev,
      paperSize: p?.pageSize || prev.paperSize,
      orientation: p?.orientation || prev.orientation,
      headerText: p?.headerText || prev.headerText,
      footerText: p?.footerText || prev.footerText,
    }));
    setStageMode('preview');
    setActivePreviewPage(0);
    flash(isVi ? `Đã mở "${doc.title}" từ không gian làm việc!` : `Loaded "${doc.title}"!`);
  };

  const handleAutoBalance = (targetPages?: number) => {
    const res = findBalancedWordToPdfOptions(sourceHtml, opts, targetPages);
    if (res.improved) {
      setOpts(res.opts);
      flash(
        isVi
          ? `Đã tự cân đối thành ${res.result.stats.totalPages} trang đẹp (lấp đầy TB ${res.result.stats.avgFillPct}%)!`
          : `Balanced into ${res.result.stats.totalPages} pages (${res.result.stats.avgFillPct}% avg fill)!`
      );
    } else if (targetPages) {
      flash(
        isVi
          ? `Nội dung hiện khá dài để ép gọn ${targetPages} trang mà vẫn dễ đọc — thử chọn khổ Ngang hoặc cỡ chữ nhỏ hơn.`
          : `Content is too long for ${targetPages} readable pages.`,
        'warn'
      );
    } else {
      flash(
        isVi
          ? 'Bố cục các trang hiện đã khá cân đối và đẹp mắt!'
          : 'Pages are already well-balanced!'
      );
    }
  };

  const handleResetDefaults = () => {
    setOpts({ ...DEFAULT_WORD_TO_PDF_OPTIONS });
    flash(isVi ? 'Đã đưa thiết lập phân trang về mặc định.' : 'Reset layout options.');
  };

  const handleOpenSourceEditor = () => {
    if (stageMode === 'preview') {
      // Convert HTML lightly back to editable HTML view when user opens editor
      setSourceTextDraft(sourceHtml);
      setStageMode('source');
    } else {
      setStageMode('preview');
    }
  };

  const handleApplySourceDraft = () => {
    const raw = sourceTextDraft.trim();
    if (!raw) return;
    const isHtml = /<(p|h[1-4]|table|ul|ol|div|blockquote|strong|br)\b/i.test(raw);
    setSourceHtml(isHtml ? raw : markdownToCleanHtml(raw));
    setStageMode('preview');
    flash(isVi ? 'Đã cập nhật nội dung và phân trang lại!' : 'Updated content & re-paginated!');
  };

  const handleExportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    setExportProgress({ cur: 0, total: paginated.stats.totalPages });
    try {
      const blob = await exportPaginatedPagesToPdf(
        docTitle,
        paginated,
        opts,
        (cur, total) => setExportProgress({ cur, total })
      );
      const sizeKb = Math.round(blob.size / 1024);
      flash(
        isVi
          ? `Đã xuất PDF (${paginated.stats.totalPages} trang · ${sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`})!`
          : `Exported PDF (${paginated.stats.totalPages} pages)!`
      );
    } catch {
      flash(
        isVi
          ? 'Có lỗi khi tạo tệp PDF. Hãy thử chọn chất lượng "Nhẹ" hoặc giảm bớt ảnh.'
          : 'Failed to generate PDF.',
        'warn'
      );
    } finally {
      setExporting(false);
      setExportProgress(null);
    }
  };

  const handleSendToVinaDoc = () => {
    if (!onCreateWordDoc) return;
    const marginPreset =
      opts.preset === 'nd30'
        ? 'vn_official'
        : opts.preset === 'compact'
        ? 'narrow'
        : 'custom';
    onCreateWordDoc(
      `${docTitle} (Chuẩn PDF)`,
      {
        html: paginated.optimizedHtml,
        fontFamily: opts.fontId === 'times' ? 'times' : opts.fontId === 'georgia' ? 'georgia' : 'inter',
        pageSize: opts.paperSize,
        orientation: opts.orientation,
        margins: marginPreset,
        customMargins: { ...opts.marginsCm },
        firstLineIndentCm: opts.firstLineIndentCm,
        lineSpacing: opts.lineSpacing,
        headerText: opts.headerText,
        footerText: opts.footerText,
        showPageNumbers: opts.pageNumberPosition !== 'none',
        pageNumberStartAt: opts.pageNumberStartAt,
        differentFirstPage: opts.differentFirstPage,
        zoom: 100,
      },
      'Word → PDF'
    );
    onClose();
  };

  const scrollToPage = (idx: number) => {
    setActivePreviewPage(idx);
    pageRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const mTopPx = Math.round(opts.marginsCm.top * MM_PER_CM * PX_PER_MM);
  const mBottomPx = Math.round(opts.marginsCm.bottom * MM_PER_CM * PX_PER_MM);
  const mLeftPx = Math.round(opts.marginsCm.left * MM_PER_CM * PX_PER_MM);
  const mRightPx = Math.round(opts.marginsCm.right * MM_PER_CM * PX_PER_MM);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-0 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Chuyển đổi Word sang PDF có phân trang"
    >
      <style>{scopedCss}</style>

      <div className="w-full h-full sm:max-w-[1440px] sm:h-[94vh] sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="shrink-0 px-3 sm:px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileText className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white truncate">
                  {isVi ? 'Chuyển Word → PDF Chuẩn In Ấn' : 'Word → PDF Paginated Studio'}
                </h2>
                <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10.5px] font-semibold shrink-0 tabular-nums">
                  {paginated.stats.totalPages} {isVi ? 'trang' : 'pages'} · {opts.paperSize}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                <span className="truncate">{sourceName}</span>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline tabular-nums">
                  {paginated.stats.wordCount.toLocaleString()} {isVi ? 'từ' : 'words'}
                </span>
                {paginated.stats.removedBlankCount > 0 && (
                  <span className="hidden lg:inline text-emerald-600 dark:text-emerald-400 font-medium">
                    · {isVi ? `Đã dọn ${paginated.stats.removedBlankCount} dòng trống thừa` : `Cleaned ${paginated.stats.removedBlankCount} blanks`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {statusMsg && (
              <div
                className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                  statusMsg.type === 'ok'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                }`}
              >
                {statusMsg.type === 'ok' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="max-w-[260px] truncate">{statusMsg.text}</span>
              </div>
            )}

            {onCreateWordDoc && (
              <button
                type="button"
                onClick={handleSendToVinaDoc}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                title={isVi ? 'Lưu bản đã canh đẹp sang trình soạn VinaDoc' : 'Open optimized copy in VinaDoc'}
              >
                <FilePlus2 className="w-3.5 h-3.5 text-blue-600" />
                <span className="hidden md:inline">{isVi ? 'Mở ở VinaDoc' : 'Edit in VinaDoc'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exporting || loadingFile}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors"
            >
              {exporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span className="tabular-nums">
                    {exportProgress ? `${exportProgress.cur}/${exportProgress.total}` : '...'}
                  </span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Xuất PDF' : 'Export PDF'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              title="Đóng"
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 text-slate-500 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body Split Layout */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Settings Rail */}
          <aside className="w-full lg:w-[340px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-col max-h-[42vh] lg:max-h-none overflow-hidden">
            {/* Upload / Source Picker */}
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2 shrink-0 bg-white dark:bg-slate-900">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  void handleLoadFile(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-xl border border-dashed px-3 py-2.5 flex items-center gap-2.5 cursor-pointer transition-colors ${
                  dragging
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-slate-800'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                  {loadingFile ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileUp className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {isVi ? 'Chọn hoặc kéo thả tệp Word (.docx)' : 'Drop or pick Word (.docx) file'}
                  </div>
                  <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                    {isVi ? 'Hỗ trợ .docx, .doc, .html, .md, .txt · Chạy offline' : '.docx, .doc, .html, .md, .txt · 100% local'}
                  </div>
                </div>
                <Upload className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".docx,.doc,.html,.htm,.md,.markdown,.txt"
                  className="hidden"
                  onChange={(e) => {
                    void handleLoadFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder={isVi ? 'Tên tệp PDF khi xuất...' : 'Output PDF filename...'}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                {wordDocs.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) handlePickWorkspaceDoc(e.target.value);
                      e.target.value = '';
                    }}
                    className="max-w-[130px] px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                    title={isVi ? 'Mở tệp VinaDoc có sẵn' : 'Pick existing VinaDoc'}
                  >
                    <option value="">{isVi ? 'Từ VinaDoc...' : 'VinaDoc...'}</option>
                    {wordDocs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Rail Sub-Tabs */}
            <div className="px-3 pt-2.5 pb-1.5 border-b border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-1 shrink-0">
              {(
                [
                  { id: 'layout', icon: LayoutTemplate, label: isVi ? 'Bố cục' : 'Layout' },
                  { id: 'optimize', icon: Sparkles, label: isVi ? 'Tối ưu' : 'Optimize' },
                  { id: 'print', icon: Printer, label: isVi ? 'Trang & In' : 'Header' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRailTab(t.id)}
                  className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11.5px] font-bold transition-colors ${
                    railTab === t.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <t.icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* Scrollable Rail Controls */}
            <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
              {railTab === 'layout' && (
                <>
                  {/* Style Presets */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {isVi ? 'Mẫu canh chuẩn nhanh' : 'Quick Layout Presets'}
                      </span>
                      <button
                        type="button"
                        onClick={handleResetDefaults}
                        className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-500 hover:text-blue-600"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{isVi ? 'Đặt lại' : 'Reset'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {WORD_TO_PDF_PRESETS.map((p) => {
                        const active = opts.preset === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => applyPreset(p.id)}
                            className={`text-left px-2.5 py-2 rounded-lg border transition-colors ${
                              active
                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40'
                                : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/60 hover:border-blue-300'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className={`text-[11.5px] font-bold ${
                                  active
                                    ? 'text-blue-700 dark:text-blue-300'
                                    : 'text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {isVi ? p.labelVi : p.labelEn}
                              </span>
                              {active && <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                            </div>
                            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                              {isVi ? p.descVi : p.descEn}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Paper Size & Orientation */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {isVi ? 'Khổ giấy' : 'Paper Size'}
                      </label>
                      <select
                        value={opts.paperSize}
                        onChange={(e) => updateOpt('paperSize', e.target.value as WordToPdfPaperSize)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
                      >
                        <option value="A4">A4 (210 × 297 mm)</option>
                        <option value="Letter">Letter (216 × 279 mm)</option>
                        <option value="A5">A5 (148 × 210 mm)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {isVi ? 'Hướng trang' : 'Orientation'}
                      </label>
                      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
                        {(['portrait', 'landscape'] as const).map((ori) => (
                          <button
                            key={ori}
                            type="button"
                            onClick={() => updateOpt('orientation', ori)}
                            className={`py-1 rounded-md text-[11px] font-bold transition-colors ${
                              opts.orientation === ori
                                ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-xs'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {ori === 'portrait' ? (isVi ? 'Dọc' : 'Portrait') : isVi ? 'Ngang' : 'Land.'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Margins */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {isVi ? 'Canh lề (cm)' : 'Margins (cm)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateOpt('marginsCm', { top: 2, bottom: 2, left: 3, right: 1.5 })}
                        className="text-[10px] font-semibold text-blue-600 hover:underline"
                      >
                        NĐ 30 (2-2-3-1.5)
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { k: 'top', label: isVi ? 'Trên' : 'Top' },
                          { k: 'bottom', label: isVi ? 'Dưới' : 'Bot' },
                          { k: 'left', label: isVi ? 'Trái' : 'Left' },
                          { k: 'right', label: isVi ? 'Phải' : 'Right' },
                        ] as const
                      ).map((m) => (
                        <div key={m.k} className="space-y-0.5">
                          <span className="block text-[10px] text-slate-500 text-center">{m.label}</span>
                          <input
                            type="number"
                            min={0.5}
                            max={5}
                            step={0.1}
                            value={opts.marginsCm[m.k]}
                            onChange={(e) => updateMargin(m.k, e.target.value)}
                            className="w-full px-1.5 py-1 text-center tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11.5px] font-semibold"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Typography */}
                  <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {isVi ? 'Phông chữ tiếng Việt' : 'Font Family'}
                      </label>
                      <select
                        value={opts.fontId}
                        onChange={(e) => updateOpt('fontId', e.target.value as WordToPdfFontId)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
                      >
                        {(Object.keys(WORD_TO_PDF_FONTS) as WordToPdfFontId[]).map((fid) => (
                          <option key={fid} value={fid}>
                            {WORD_TO_PDF_FONTS[fid].label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-600 dark:text-slate-300">{isVi ? 'Cỡ chữ' : 'Size'}</span>
                          <span className="font-bold text-blue-600 tabular-nums">{opts.fontSizePt}pt</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateOpt('fontSizePt', Math.max(8, Number((opts.fontSizePt - 0.5).toFixed(1))))}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="range"
                            min={8}
                            max={16}
                            step={0.5}
                            value={opts.fontSizePt}
                            onChange={(e) => updateOpt('fontSizePt', parseFloat(e.target.value))}
                            className="flex-1 min-w-0 accent-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => updateOpt('fontSizePt', Math.min(16, Number((opts.fontSizePt + 0.5).toFixed(1))))}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-600 dark:text-slate-300">{isVi ? 'Giãn dòng' : 'Line Height'}</span>
                          <span className="font-bold text-blue-600 tabular-nums">{opts.lineSpacing.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={1.1}
                          max={2.0}
                          step={0.05}
                          value={opts.lineSpacing}
                          onChange={(e) => updateOpt('lineSpacing', parseFloat(e.target.value))}
                          className="w-full mt-2 accent-blue-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-600 dark:text-slate-300">{isVi ? 'Cách đoạn' : 'Spacing'}</span>
                          <span className="font-bold text-blue-600 tabular-nums">{opts.paragraphSpacePt}pt</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={16}
                          step={1}
                          value={opts.paragraphSpacePt}
                          onChange={(e) => updateOpt('paragraphSpacePt', parseInt(e.target.value, 10))}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          {isVi ? 'Thụt đầu dòng' : 'First-Line'}
                        </label>
                        <select
                          value={opts.firstLineIndentCm}
                          onChange={(e) => updateOpt('firstLineIndentCm', parseFloat(e.target.value))}
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11.5px] font-semibold"
                        >
                          <option value={0}>{isVi ? 'Không thụt (0 cm)' : 'None (0 cm)'}</option>
                          <option value={0.8}>0.8 cm</option>
                          <option value={1.0}>1.0 cm</option>
                          <option value={1.27}>1.27 cm (NĐ 30)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {railTab === 'optimize' && (
                <>
                  {/* 1-Click Auto Balance Card */}
                  <div className="p-3 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white space-y-2 shadow-xs">
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Wand2 className="w-4 h-4" />
                      <span>{isVi ? 'Cân đối trang thông minh' : 'Smart Page Balancer'}</span>
                    </div>
                    <p className="text-[11px] text-blue-100 leading-snug">
                      {isVi
                        ? 'Tự tinh chỉnh nhẹ giãn dòng, khoảng đoạn và cỡ chữ để tránh trang cuối chỉ lác đác vài dòng.'
                        : 'Subtly tunes spacing to prevent awkward trailing orphan lines.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleAutoBalance()}
                      className="w-full py-1.5 rounded-lg bg-white text-blue-700 hover:bg-blue-50 text-[11.5px] font-bold transition-colors"
                    >
                      {isVi ? 'Tự động cân đối vừa đẹp' : 'Auto-balance pages'}
                    </button>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <span className="text-[10.5px] text-blue-100 shrink-0">
                        {isVi ? 'Ép gọn:' : 'Fit to:'}
                      </span>
                      {[1, 2, 3].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => handleAutoBalance(n)}
                          className="flex-1 py-1 rounded-md bg-white/15 hover:bg-white/25 text-[11px] font-semibold transition-colors tabular-nums"
                        >
                          {n} {isVi ? 'trang' : 'pg'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Smart Toggle List */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {isVi ? 'Tự động làm sạch & canh chuẩn' : 'Auto Cleanup & Alignment'}
                    </div>
                    {(
                      [
                        {
                          key: 'justifyBody',
                          title: isVi ? 'Căn đều 2 bên đoạn văn' : 'Justify body paragraphs',
                          desc: isVi ? 'Lề trái & phải thẳng hàng chuẩn báo cáo' : 'Clean flush left & right edges',
                        },
                        {
                          key: 'collapseBlankLines',
                          title: isVi ? 'Dọn sạch dòng trống thừa' : 'Collapse extra blank lines',
                          desc: isVi ? 'Loại bỏ Enter thừa giúp trang gọn gàng' : 'Remove redundant empty paragraphs',
                        },
                        {
                          key: 'keepHeadingsWithNext',
                          title: isVi ? 'Không tách tiêu đề khỏi đoạn' : 'Keep headings with next block',
                          desc: isVi ? 'Tránh tiêu đề lẻ loi ở cuối trang' : 'Prevents orphan headings at page bottom',
                        },
                        {
                          key: 'preventSplitBlocks',
                          title: isVi ? 'Không cắt ngang dòng/bảng' : 'Smart block/row splitting',
                          desc: isVi ? 'Ngắt trang sạch giữa các đoạn & hàng bảng' : 'Clean breaks between paragraphs & rows',
                        },
                        {
                          key: 'repeatTableHeader',
                          title: isVi ? 'Lặp tiêu đề bảng sang trang mới' : 'Repeat table header rows',
                          desc: isVi ? 'Bảng dài tự gắn lại dòng tiêu đề đầu bảng' : 'Clones header row on continuation pages',
                        },
                        {
                          key: 'polishTables',
                          title: isVi ? 'Chuẩn hóa viền & nền bảng đẹp' : 'Polish table styling',
                          desc: isVi ? 'Full ngang 100%, viền mảnh, nền xen kẽ' : '100% width, crisp borders, zebra rows',
                        },
                        {
                          key: 'fitImagesToPage',
                          title: isVi ? 'Tự co giãn ảnh vừa khung' : 'Fit oversized images',
                          desc: isVi ? 'Giữ đúng tỷ lệ, không tràn lề trang giấy' : 'Scales large images & centers neatly',
                        },
                        {
                          key: 'normalizeFonts',
                          title: isVi ? 'Đồng bộ phông chữ tiếng Việt' : 'Normalize Vietnamese fonts',
                          desc: isVi ? 'Xóa lỗi nhảy font lẫn lộn từ file Word gốc' : 'Fixes mixed fonts from raw .docx',
                        },
                      ] as const
                    ).map((item) => {
                      const on = Boolean(opts[item.key]);
                      return (
                        <label
                          key={item.key}
                          className="flex items-start gap-2.5 p-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/50 cursor-pointer hover:border-blue-300 transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={(e) => updateOpt(item.key, e.target.checked)}
                            className="mt-0.5 w-3.5 h-3.5 accent-blue-600 rounded shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                              {item.title}
                            </div>
                            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                              {item.desc}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}

              {railTab === 'print' && (
                <>
                  {/* Header / Footer */}
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {isVi ? 'Đầu trang (Header)' : 'Header Text'}
                      </label>
                      <input
                        type="text"
                        value={opts.headerText}
                        onChange={(e) => updateOpt('headerText', e.target.value)}
                        placeholder={isVi ? 'VD: Báo cáo nội bộ · Quý IV/2026' : 'e.g. Quarterly Report'}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {isVi ? 'Chân trang (Footer)' : 'Footer Text'}
                      </label>
                      <input
                        type="text"
                        value={opts.footerText}
                        onChange={(e) => updateOpt('footerText', e.target.value)}
                        placeholder={isVi ? 'VD: Tài liệu lưu hành nội bộ' : 'e.g. Confidential'}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                  </div>

                  {/* Page Numbers */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          {isVi ? 'Vị trí số trang' : 'Page # Position'}
                        </label>
                        <select
                          value={opts.pageNumberPosition}
                          onChange={(e) => updateOpt('pageNumberPosition', e.target.value as WordToPdfPageNumPos)}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11.5px] font-medium"
                        >
                          <option value="footer_right">{isVi ? 'Chân · Phải' : 'Footer Right'}</option>
                          <option value="footer_center">{isVi ? 'Chân · Giữa' : 'Footer Center'}</option>
                          <option value="footer_left">{isVi ? 'Chân · Trái' : 'Footer Left'}</option>
                          <option value="header_right">{isVi ? 'Đầu · Phải' : 'Header Right'}</option>
                          <option value="header_left">{isVi ? 'Đầu · Trái' : 'Header Left'}</option>
                          <option value="none">{isVi ? 'Không đánh số' : 'None'}</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          {isVi ? 'Định dạng' : 'Format'}
                        </label>
                        <select
                          value={opts.pageNumberFormat}
                          onChange={(e) => updateOpt('pageNumberFormat', e.target.value as WordToPdfPageNumFormat)}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11.5px] font-medium"
                        >
                          <option value="page_of_total">1 / 5</option>
                          <option value="trang_of_total">Trang 1 / 5</option>
                          <option value="arabic">1, 2, 3</option>
                          <option value="roman_lower">i, ii, iii</option>
                          <option value="roman_upper">I, II, III</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-[11.5px] text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={opts.differentFirstPage}
                          onChange={(e) => updateOpt('differentFirstPage', e.target.checked)}
                          className="w-3.5 h-3.5 accent-blue-600 rounded"
                        />
                        <span>{isVi ? 'Ẩn số trang & header ở trang 1' : 'Hide header/number on page 1'}</span>
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {isVi ? 'Bắt đầu đánh từ số' : 'Start numbering at'}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        value={opts.pageNumberStartAt}
                        onChange={(e) =>
                          updateOpt('pageNumberStartAt', Math.max(1, parseInt(e.target.value || '1', 10) || 1))
                        }
                        className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-center text-xs font-semibold tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Watermark */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {isVi ? 'Chữ chìm (Watermark)' : 'Watermark'}
                    </label>
                    <input
                      type="text"
                      value={opts.watermarkText}
                      onChange={(e) => updateOpt('watermarkText', e.target.value)}
                      placeholder={isVi ? 'Để trống nếu không dùng' : 'Leave blank for none'}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                    <div className="flex flex-wrap gap-1">
                      {WATERMARK_CHIPS.map((w) => (
                        <button
                          key={w || 'none'}
                          type="button"
                          onClick={() => updateOpt('watermarkText', w)}
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold border transition-colors ${
                            opts.watermarkText === w
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400'
                          }`}
                        >
                          {w || (isVi ? 'Tắt' : 'Off')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Page Border & Accent Color */}
                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {isVi ? 'Viền trang' : 'Page Border'}
                      </label>
                      <select
                        value={opts.borderStyle}
                        onChange={(e) => updateOpt('borderStyle', e.target.value as WordToPdfBorderStyle)}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11.5px]"
                      >
                        <option value="none">{isVi ? 'Không viền' : 'None'}</option>
                        <option value="thin">{isVi ? 'Viền đơn mảnh' : 'Thin Single'}</option>
                        <option value="double">{isVi ? 'Viền đôi trang trọng' : 'Double Frame'}</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {isVi ? 'Màu nhấn' : 'Accent Color'}
                      </label>
                      <div className="flex items-center gap-1.5 pt-1">
                        {ACCENT_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateOpt('accentColor', hex)}
                            style={{ backgroundColor: hex }}
                            className={`w-5 h-5 rounded-full border border-black/15 transition-transform ${
                              opts.accentColor === hex ? 'scale-115 ring-2 ring-blue-400 ring-offset-1' : ''
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Export Quality */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {isVi ? 'Chất lượng xuất PDF' : 'PDF Export Quality'}
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'standard', label: isVi ? 'Nhẹ' : 'Light', sub: '1.5×' },
                          { id: 'high', label: isVi ? 'Sắc nét' : 'Sharp', sub: '2.0×' },
                          { id: 'ultra', label: isVi ? 'In ấn' : 'Print', sub: '2.5×' },
                        ] as { id: WordToPdfQuality; label: string; sub: string }[]
                      ).map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => updateOpt('quality', q.id)}
                          className={`py-1.5 rounded-lg border text-center transition-colors ${
                            opts.quality === q.id
                              ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <div className="text-[11px] font-bold">{q.label}</div>
                          <div className="text-[9.5px] opacity-75 tabular-nums">{q.sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </aside>

          {/* Right Live Paginated Sheet Preview Stage */}
          <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#e9edf3] dark:bg-slate-950 overflow-hidden">
            {/* Preview Toolbar */}
            <div className="shrink-0 px-3 py-2 border-b border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => setStageMode('preview')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                      stageMode === 'preview'
                        ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {isVi ? 'Xem phân trang' : 'Page Preview'}
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenSourceEditor}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                      stageMode === 'source'
                        ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {isVi ? 'Sửa nội dung' : 'Edit Source'}
                  </button>
                </div>

                {/* Page Fill & Balance Signal */}
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  <AlignJustify className="w-3 h-3 text-blue-600" />
                  <span>
                    {paginated.stats.totalPages} {isVi ? 'trang' : 'pg'} · TB {paginated.stats.avgFillPct}%
                  </span>
                </span>

                {paginated.stats.hasSparseLastPage && (
                  <button
                    type="button"
                    onClick={() => handleAutoBalance()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-100 text-[11px] font-bold transition-colors"
                  >
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span className="tabular-nums">
                      {isVi
                        ? `Trang cuối chỉ ${paginated.stats.lastPageFillPct}% · Bấm gọn còn ${paginated.stats.totalPages - 1} trang`
                        : `Last page ${paginated.stats.lastPageFillPct}% · Fit to ${paginated.stats.totalPages - 1}`}
                    </span>
                  </button>
                )}

                {/* Quick Page Jumper */}
                {stageMode === 'preview' && paginated.pages.length > 1 && (
                  <div className="hidden md:flex items-center gap-1 pl-1">
                    {paginated.pages.slice(0, 12).map((pg) => (
                      <button
                        key={pg.index}
                        type="button"
                        onClick={() => scrollToPage(pg.index)}
                        className={`w-6 h-6 rounded-md text-[10.5px] font-bold tabular-nums transition-colors ${
                          activePreviewPage === pg.index
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-100'
                        }`}
                        title={`Trang ${pg.index + 1} · Lấp đầy ${pg.fillPct}%`}
                      >
                        {pg.index + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {stageMode === 'preview' && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    title="Thu nhỏ"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-bold tabular-nums w-10 text-center text-slate-700 dark:text-slate-200">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    title="Phóng to"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Mobile/Compact Status & Warnings */}
            {(statusMsg || warnings.length > 0) && (
              <div className="px-3 pt-2 space-y-1.5 shrink-0">
                {statusMsg && (
                  <div
                    className={`xl:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                      statusMsg.type === 'ok'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {statusMsg.type === 'ok' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{statusMsg.text}</span>
                  </div>
                )}
                {warnings.length > 0 && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 flex items-start justify-between gap-2">
                    <span className="leading-snug">
                      {isVi
                        ? `Lưu ý khi đọc tệp gốc: ${warnings[0]}`
                        : `Import note: ${warnings[0]}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setWarnings([])}
                      className="shrink-0 opacity-70 hover:opacity-100"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Main Preview or Source Editor */}
            {stageMode === 'source' ? (
              <div className="flex-1 min-h-0 p-4 flex flex-col gap-2.5 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {isVi
                      ? 'Chỉnh sửa trực tiếp nội dung HTML hoặc Markdown. Chèn '
                      : 'Edit HTML or Markdown directly. Insert '}
                    <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[11px]">
                      ---page---
                    </code>
                    {isVi ? ' để ngắt trang thủ công.' : ' for a manual page break.'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setStageMode('preview')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {isVi ? 'Hủy' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={handleApplySourceDraft}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Áp dụng & Phân trang lại' : 'Apply & Re-paginate'}</span>
                    </button>
                  </div>
                </div>
                <textarea
                  value={sourceTextDraft}
                  onChange={(e) => setSourceTextDraft(e.target.value)}
                  className="flex-1 min-h-0 w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
                />
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-auto px-3 sm:px-6 py-5">
                <div className="flex flex-col items-center gap-6 pb-8">
                  {paginated.pages.map((page, i) => {
                    const pageNum = Math.max(1, opts.pageNumberStartAt || 1) + i;
                    const totalDisplay =
                      paginated.stats.totalPages + Math.max(1, opts.pageNumberStartAt || 1) - 1;
                    const hideChrome = opts.differentFirstPage && i === 0;
                    const numLabel =
                      opts.pageNumberPosition !== 'none' && !hideChrome
                        ? formatPageNumberLabel(pageNum, totalDisplay, opts.pageNumberFormat)
                        : '';
                    const isSparse =
                      paginated.stats.totalPages >= 2 &&
                      i === paginated.stats.totalPages - 1 &&
                      page.fillPct <= 24;

                    return (
                      <div
                        key={`${page.index}_${paginated.stats.totalPages}`}
                        ref={(el) => {
                          pageRefs.current[i] = el;
                        }}
                        onClick={() => setActivePreviewPage(i)}
                        className="flex flex-col items-center gap-1.5"
                      >
                        {/* Scaled A4/Letter/A5 Sheet Wrapper */}
                        <div
                          style={{
                            width: Math.round(paginated.stats.pageWidthPx * zoom),
                            height: Math.round(paginated.stats.pageHeightPx * zoom),
                          }}
                          className="relative shrink-0"
                        >
                          <div
                            style={{
                              width: paginated.stats.pageWidthPx,
                              height: paginated.stats.pageHeightPx,
                              transform: `scale(${zoom})`,
                              transformOrigin: 'top left',
                              fontFamily: WORD_TO_PDF_FONTS[opts.fontId].css,
                            }}
                            className={`absolute top-0 left-0 bg-white text-slate-900 overflow-hidden shadow-[0_10px_30px_-8px_rgba(15,23,42,0.22)] ring-1 ${
                              activePreviewPage === i ? 'ring-blue-500/70' : 'ring-slate-300/70'
                            }`}
                          >
                            {/* Border Frame */}
                            {opts.borderStyle !== 'none' && (
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: '18px',
                                  pointerEvents: 'none',
                                  border:
                                    opts.borderStyle === 'double'
                                      ? '3px double #334155'
                                      : '1px solid #94a3b8',
                                }}
                              />
                            )}

                            {/* Watermark */}
                            {opts.watermarkText.trim() && (
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '52px',
                                  fontWeight: 800,
                                  letterSpacing: '0.14em',
                                  color: 'rgba(100, 116, 139, 0.11)',
                                  transform: 'rotate(-32deg)',
                                  pointerEvents: 'none',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {opts.watermarkText.trim().slice(0, 48)}
                              </div>
                            )}

                            {/* Header Band */}
                            {!hideChrome &&
                              (opts.headerText.trim() || opts.pageNumberPosition.startsWith('header_')) && (
                                <div
                                  style={{
                                    position: 'absolute',
                                    top: Math.max(12, Math.round(mTopPx * 0.42)),
                                    left: mLeftPx,
                                    right: mRightPx,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    fontSize: '9.5pt',
                                    color: '#64748b',
                                    paddingBottom: 4,
                                    borderBottom: opts.headerText.trim() ? '0.75pt solid #e2e8f0' : 'none',
                                  }}
                                >
                                  <span>
                                    {opts.pageNumberPosition === 'header_left'
                                      ? numLabel
                                      : opts.headerText.trim()}
                                  </span>
                                  <span>
                                    {opts.pageNumberPosition === 'header_right'
                                      ? numLabel
                                      : opts.pageNumberPosition === 'header_left'
                                      ? opts.headerText.trim()
                                      : ''}
                                  </span>
                                </div>
                              )}

                            {/* Exact Paginated Body */}
                            <div
                              className="vpdf-page-content"
                              style={{
                                position: 'absolute',
                                top: mTopPx,
                                left: mLeftPx,
                                right: mRightPx,
                                height: paginated.stats.contentHeightPx + 4,
                                overflow: 'hidden',
                              }}
                              dangerouslySetInnerHTML={{ __html: page.html }}
                            />

                            {/* Footer Band */}
                            {!hideChrome &&
                              (opts.footerText.trim() || opts.pageNumberPosition.startsWith('footer_')) && (
                                <div
                                  style={{
                                    position: 'absolute',
                                    bottom: Math.max(12, Math.round(mBottomPx * 0.36)),
                                    left: mLeftPx,
                                    right: mRightPx,
                                    display: 'grid',
                                    gridTemplateColumns: '1fr auto 1fr',
                                    alignItems: 'center',
                                    fontSize: '9pt',
                                    color: '#64748b',
                                    paddingTop: 4,
                                    borderTop: opts.footerText.trim() ? '0.75pt solid #e2e8f0' : 'none',
                                  }}
                                >
                                  <span style={{ textAlign: 'left' }}>
                                    {opts.pageNumberPosition === 'footer_left'
                                      ? numLabel
                                      : opts.footerText.trim()}
                                  </span>
                                  <span style={{ textAlign: 'center' }}>
                                    {opts.pageNumberPosition === 'footer_center' ? numLabel : ''}
                                  </span>
                                  <span style={{ textAlign: 'right' }}>
                                    {opts.pageNumberPosition === 'footer_right'
                                      ? numLabel
                                      : opts.pageNumberPosition === 'footer_left'
                                      ? opts.footerText.trim()
                                      : ''}
                                  </span>
                                </div>
                              )}
                          </div>
                        </div>

                        {/* Compact Page Fill Caption */}
                        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                          <span>
                            {isVi ? `Trang ${i + 1} / ${paginated.stats.totalPages}` : `Page ${i + 1} / ${paginated.stats.totalPages}`}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="w-16 h-1.5 rounded-full bg-slate-300/80 dark:bg-slate-700 overflow-hidden">
                              <span
                                className={`block h-full rounded-full ${
                                  isSparse ? 'bg-amber-500' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(4, page.fillPct))}%` }}
                              />
                            </span>
                            <span className={isSparse ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}>
                              {page.fillPct}%
                            </span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
