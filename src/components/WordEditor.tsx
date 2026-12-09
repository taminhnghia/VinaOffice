import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  Bold,
  BookMarked,
  Calendar,
  CaseSensitive,
  CheckSquare,
  ChevronDown,
  CircleDot,
  Clipboard,
  Code2,
  Columns3,
  Copy,
  Download,
  Eraser,
  FileCheck2,
  FileDiff,
  FileDown,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Indent,
  Italic,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Loader2,
  Mail,
  Mic,
  Minus,
  Outdent,
  Paintbrush,
  PenTool,
  Pilcrow,
  Play,
  Printer,
  QrCode,
  Redo2,
  RefreshCw,
  Ruler,
  Scale,
  Scissors,
  Search,
  SeparatorHorizontal,
  Sparkles,
  Square,
  Stamp,
  Strikethrough,
  Subscript,
  Superscript,
  Table,
  Table2,
  Type as TypeIcon,
  Underline,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BarChart3,
  BookOpen,
  Focus,
  Hash,
  History,
  LayoutTemplate,
  Lock,
  MessageSquarePlus,
  Network,
  Presentation,
  Puzzle,
  ShieldAlert,
  ShieldCheck,
  Sigma,
  Sliders,
  SplitSquareVertical,
  Zap,
} from 'lucide-react';
import type {
  AppLanguage,
  DocType,
  DocumentVersion,
  OfficeDocument,
  PptPayload,
  WordCustomMargins,
  WordDocumentTheme,
  WordFloatingObject,
  WordInlineComment,
  WordLiveExcelLink,
  WordPageNumberFormat,
  WordPayload,
  WordProtectionConfig,
  WordQuickPart,
  WordTrackedChange,
} from '../types';
import { t } from '../i18n';
import { OFFICE_FONTS, resolveFontCss } from '../data/fonts';
import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import {
  downloadBlob,
  exportElementToPdf,
  exportWordToDocx,
  importDocxToHtml,
  printHtmlSafely,
  resolveWordMarginsCm,
  sanitizeFilename,
} from '../utils/officeIO';
import { WordFloatingLayer } from './WordFloatingLayer';
import {
  MailMergeModal,
  SignatureStampModal,
  VoiceDictationBar,
} from './WordProModals';
import { OfficeBackstageModal, type BackstageTab } from './OfficeBackstageModal';
import {
  buildLiveExcelTableHtml,
  CompareDocsModal,
  LegalRedlineModal,
  LiveExcelLinkModal,
  SmartArtQrModal,
  TrackChangesDrawer,
  WORD_ND30_TEMPLATES,
  WordInteractiveRuler,
} from './WordAdvancedModals';
import {
  CaptionListModal,
  CoverPageGalleryModal,
  DocumentProtectModal,
  EquationEditorModal,
  InlineCommentsDrawer,
  QuickPartsModal,
  TextToTableModal,
  WordToSlidesModal,
} from './WordProPlusModals';
import {
  AutoCorrectModal,
  CrossRefIndexModal,
  DEFAULT_VN_AUTOCORRECT_RULES,
  DocumentInspectorModal,
  ParagraphTabDialogModal,
  Word365SmartArtChartModal,
} from './Word365Modals';
import {
  ImmersiveReaderOverlay,
  VersionHistoryModal,
  Word365CopilotModal,
  Word365NavigationPane,
} from './Word365WorkspaceTools';

interface WordEditorProps {
  title: string;
  payload: WordPayload;
  confidential: boolean;
  lang: AppLanguage;
  allDocs?: OfficeDocument[];
  excelDocs?: OfficeDocument[];
  versions?: DocumentVersion[];
  onCreateDoc?: (type: DocType) => void;
  onOpenDoc?: (docId: string) => void;
  onSaveNow?: () => void;
  onSaveAs?: (newTitle: string, folder: string) => void;
  onCreatePptDoc?: (deckTitle: string, pptPayload: PptPayload) => void;
  onChange: (next: WordPayload) => void;
  onLocationChange?: (label: string) => void;
  showAiPanel: boolean;
  onCloseAiPanel: () => void;
}

type RibbonTab = 'home' | 'insert' | 'design' | 'layout' | 'references' | 'mailings' | 'review' | 'view';

const FONT_SIZES = [9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 24, 28, 36, 48];
const TEXT_COLORS = [
  '#0f172a', '#334155', '#1d4ed8', '#0284c7', '#059669', '#15803d',
  '#dc2626', '#ea580c', '#d97706', '#7c3aed', '#be185d', '#ffffff',
];
const HIGHLIGHT_COLORS = [
  'transparent', '#fef08a', '#bbf7d0', '#bfdbfe', '#fecaca', '#fed7aa', '#e9d5ff', '#e2e8f0',
];
const SPECIAL_SYMBOLS = ['₫', '€', '£', '¥', '©', '®', '™', '±', '×', '÷', '≤', '≥', '≠', '≈', '→', '✓', '★', '§', '•', '°'];

export const WordEditor: React.FC<WordEditorProps> = ({
  title,
  payload,
  confidential,
  lang,
  allDocs = [],
  excelDocs = [],
  versions = [],
  onCreateDoc,
  onOpenDoc,
  onSaveNow,
  onSaveAs,
  onCreatePptDoc,
  onChange,
  onLocationChange,
  showAiPanel,
  onCloseAiPanel,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const pagePaperRef = useRef<HTMLDivElement | null>(null);
  const paperScrollRef = useRef<HTMLDivElement | null>(null);
  const lastHtmlRef = useRef<string>(payload.html);
  const savedSelectionRef = useRef<Range | null>(null);
  const selectedInlineImgRef = useRef<HTMLImageElement | null>(null);
  const selectedTableCellRef = useRef<HTMLTableCellElement | null>(null);

  const [ribbonTab, setRibbonTab] = useState<RibbonTab>('home');
  const [selectedFontSize, setSelectedFontSize] = useState<number>(13);
  const [selectedObjId, setSelectedObjId] = useState<string | null>(null);
  const [selectedInlineImgMeta, setSelectedInlineImgMeta] = useState<{ widthPct: number; align: string } | null>(null);
  const [inTableCell, setInTableCell] = useState(false);

  const [formatBrush, setFormatBrush] = useState<{
    bold: boolean;
    italic: boolean;
    underline: boolean;
    color: string;
    fontFamily: string;
  } | null>(null);

  const [showOutline, setShowOutline] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [tableHover, setTableHover] = useState({ r: 3, c: 4 });
  const [showLinkPopover, setShowLinkPopover] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [showSymbols, setShowSymbols] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState<'text' | 'bg' | 'case' | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Pro Feature Modals, Backstage, Track Changes & Macro Recorder
  const [backstageTab, setBackstageTab] = useState<BackstageTab | null>(null);
  const [showVoiceBar, setShowVoiceBar] = useState(false);
  const [showSignStampModal, setShowSignStampModal] = useState(false);
  const [showMailMergeModal, setShowMailMergeModal] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [showSmartArtModal, setShowSmartArtModal] = useState(false);
  const [showExcelLinkModal, setShowExcelLinkModal] = useState(false);
  const [showRedlineModal, setShowRedlineModal] = useState(false);
  const [showTrackDrawer, setShowTrackDrawer] = useState(false);
  // Word Pro+ (A1–A10) modals & drawers
  const [showEquationModal, setShowEquationModal] = useState(false);
  const [showInlineComments, setShowInlineComments] = useState(false);
  const [selectedQuoteText, setSelectedQuoteText] = useState('');
  const [showCaptionModal, setShowCaptionModal] = useState(false);
  const [showProtectModal, setShowProtectModal] = useState(false);
  const [showQuickPartsModal, setShowQuickPartsModal] = useState(false);
  const [showCoverPageModal, setShowCoverPageModal] = useState(false);
  const [showTextToTableModal, setShowTextToTableModal] = useState(false);
  const [showWordToSlidesModal, setShowWordToSlidesModal] = useState(false);
  // Word 365 Complete Suite (14 features) modals & workspace modes
  const [smartArtChartTab, setSmartArtChartTab] = useState<'smartart' | 'chart' | null>(null);
  const [showParagraphModal, setShowParagraphModal] = useState(false);
  const [showAutoCorrectModal, setShowAutoCorrectModal] = useState(false);
  const [showCrossRefModal, setShowCrossRefModal] = useState(false);
  const [showInspectorModal, setShowInspectorModal] = useState(false);
  const [showImmersiveReader, setShowImmersiveReader] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showWord365Copilot, setShowWord365Copilot] = useState(false);
  const [splitView, setSplitView] = useState(false);
  const [recordingMacro, setRecordingMacro] = useState(false);
  const [macroSteps, setMacroSteps] = useState<{ command: string; value?: string }[]>([]);
  const [busyExport, setBusyExport] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const isDocLocked = Boolean(payload.protection && payload.protection.mode !== 'none');

  // AI State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiAction, setAiAction] = useState<string>('draft');
  const [aiLang, setAiLang] = useState<'vi' | 'en' | 'bilingual'>(lang);
  const [aiTone, setAiTone] = useState('professional');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPreviewHtml, setAiPreviewHtml] = useState('');
  const [aiError, setAiError] = useState('');

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? '' : curr)), 3200);
  };

  const captureVersionSnapshot = (label: string) => {
    const html = editorRef.current?.innerHTML ?? payload.html;
    const words = html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
    const snap = {
      id: `ver_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label,
      html,
      wordCount: words,
      timestamp: Date.now(),
    };
    const nextVersions = [snap, ...(payload.localVersions || [])].slice(0, 25);
    onChange({ ...payload, html, localVersions: nextVersions });
  };

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (payload.html !== lastHtmlRef.current && el.innerHTML !== payload.html) {
      el.innerHTML = sanitizeDocumentHtml(payload.html);
      lastHtmlRef.current = payload.html;
    }
  }, [payload.html]);

  useEffect(() => {
    if (editorRef.current && !editorRef.current.innerHTML) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(payload.html);
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Global Keyboard Shortcuts: Ctrl+S (Save + Version Snapshot), Ctrl+P (Print Preview), Ctrl+F (Find)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'p') {
        e.preventDefault();
        setBackstageTab('print');
      } else if (k === 's') {
        e.preventDefault();
        captureVersionSnapshot(`Lưu tự động (${new Date().toLocaleTimeString('vi-VN')})`);
        onSaveNow?.();
        notify(lang === 'vi' ? 'Đã lưu tài liệu & chụp mốc Lịch sử phiên bản!' : 'Document saved & snapshot captured!');
      } else if (k === 'f') {
        e.preventDefault();
        setShowFindReplace(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSaveNow, lang, payload]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedSelectionRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const syncFromDom = (extraPatch?: Partial<WordPayload>) => {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    lastHtmlRef.current = html;
    onChange({ ...payload, ...(extraPatch || {}), html });
  };

  const exec = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    if (recordingMacro) {
      setMacroSteps((prev) => [...prev, { command, value }]);
    }
    syncFromDom();
  };

  const replayMacro = () => {
    if (macroSteps.length === 0) {
      notify(lang === 'vi' ? 'Chưa có thao tác Macro nào được ghi.' : 'No recorded macro steps.');
      return;
    }
    editorRef.current?.focus();
    macroSteps.forEach((step) => document.execCommand(step.command, false, step.value));
    syncFromDom();
    notify(lang === 'vi' ? `Đã phát lại Macro (${macroSteps.length} bước)!` : `Replayed ${macroSteps.length} macro steps!`);
  };

  const applyDropCap = () => {
    const sel = window.getSelection();
    const node = sel?.anchorNode;
    const block = node?.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node?.parentElement?.closest('p, div');
    if (block && editorRef.current?.contains(block)) {
      block.classList.toggle('word-dropcap');
      syncFromDom();
      notify(lang === 'vi' ? 'Đã bật/tắt Chữ cái lớn đầu đoạn (Drop Cap)!' : 'Toggled Drop Cap!');
    } else {
      notify(lang === 'vi' ? 'Hãy đặt con trỏ vào đoạn văn muốn tạo Drop Cap.' : 'Place cursor inside a paragraph first.');
    }
  };

  const applyNd30Template = (templateId: string) => {
    const tpl = WORD_ND30_TEMPLATES[templateId];
    if (!tpl || !editorRef.current) return;
    editorRef.current.innerHTML = sanitizeDocumentHtml(tpl.html);
    lastHtmlRef.current = editorRef.current.innerHTML;
    onChange({
      ...payload,
      html: editorRef.current.innerHTML,
      margins: 'vn_official',
      customMargins: { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 },
    });
    notify(`Đã áp dụng mẫu "${tpl.title}" chuẩn lề NĐ 30!`);
  };

  const syncLiveExcelLinks = () => {
    const links = payload.liveExcelLinks || [];
    if (links.length === 0 || !editorRef.current) {
      notify(lang === 'vi' ? 'Chưa có bảng Excel sống nào được nhúng trong tài liệu này.' : 'No live Excel links in document.');
      return;
    }
    let updatedCount = 0;
    links.forEach((lk) => {
      const container = editorRef.current?.querySelector(`[data-excel-link-id="${lk.id}"]`);
      const freshHtml = buildLiveExcelTableHtml(lk, excelDocs);
      if (container && freshHtml) {
        const tmp = document.createElement('div');
        tmp.innerHTML = sanitizeDocumentHtml(freshHtml);
        const replacement = tmp.firstElementChild;
        if (replacement) {
          container.replaceWith(replacement);
          updatedCount++;
        }
      }
    });
    syncFromDom();
    notify(
      updatedCount > 0
        ? `Đã đồng bộ lại ${updatedCount} bảng số liệu trực tiếp từ Excel!`
        : 'Không tìm thấy vùng bảng Excel liên kết để cập nhật.'
    );
  };

  const addTrackedChange = (originalText: string, newText: string, reason = '', severity?: 'high' | 'medium' | 'low') => {
    const item: WordTrackedChange = {
      id: `tc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      kind: originalText ? 'redline' : 'insert',
      originalText,
      newText,
      author: lang === 'vi' ? 'Bạn' : 'You',
      reason,
      severity,
      status: 'pending',
      timestamp: Date.now(),
    };
    onChange({
      ...payload,
      trackChangesEnabled: true,
      trackedChanges: [item, ...(payload.trackedChanges || [])],
    });
    setShowTrackDrawer(true);
    notify(lang === 'vi' ? 'Đã ghi nhận đề xuất vào Track Changes!' : 'Added change to Track Changes!');
  };

  const handleAcceptTrackedChange = (id: string) => {
    const target = (payload.trackedChanges || []).find((c) => c.id === id);
    if (!target || !editorRef.current) return;
    let nextHtml = editorRef.current.innerHTML;
    if (target.originalText && nextHtml.includes(target.originalText)) {
      nextHtml = nextHtml.replace(target.originalText, target.newText);
    } else if (target.newText) {
      nextHtml += `<p>${target.newText}</p>`;
    }
    editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
    lastHtmlRef.current = editorRef.current.innerHTML;
    onChange({
      ...payload,
      html: editorRef.current.innerHTML,
      trackedChanges: (payload.trackedChanges || []).map((c) => (c.id === id ? { ...c, status: 'accepted' } : c)),
    });
  };

  const handleRejectTrackedChange = (id: string) => {
    onChange({
      ...payload,
      trackedChanges: (payload.trackedChanges || []).map((c) => (c.id === id ? { ...c, status: 'rejected' } : c)),
    });
  };

  const handleAcceptAllTracked = () => {
    const pending = (payload.trackedChanges || []).filter((c) => c.status === 'pending');
    if (!editorRef.current) return;
    let nextHtml = editorRef.current.innerHTML;
    pending.forEach((t) => {
      if (t.originalText && nextHtml.includes(t.originalText)) {
        nextHtml = nextHtml.replace(t.originalText, t.newText);
      } else if (t.newText) {
        nextHtml += `<p>${t.newText}</p>`;
      }
    });
    editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
    lastHtmlRef.current = editorRef.current.innerHTML;
    onChange({
      ...payload,
      html: editorRef.current.innerHTML,
      trackedChanges: (payload.trackedChanges || []).map((c) => (c.status === 'pending' ? { ...c, status: 'accepted' } : c)),
    });
    notify(`Đã chấp nhận tất cả ${pending.length} thay đổi!`);
  };

  const applyFontFamily = (fontId: string) => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed && editorRef.current?.contains(sel.anchorNode)) {
      exec('fontName', fontId);
    } else {
      onChange({ ...payload, fontFamily: fontId });
    }
  };

  const applyFontSizePt = (pt: number) => {
    const clamped = Math.min(72, Math.max(8, pt));
    setSelectedFontSize(clamped);
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !editorRef.current?.contains(sel.anchorNode)) {
      return;
    }
    const text = sel.toString();
    if (!text) return;
    document.execCommand('insertHTML', false, `<span style="font-size:${clamped}pt">${text}</span>`);
    syncFromDom();
  };

  const applyTextCase = (mode: 'upper' | 'lower' | 'title' | 'sentence') => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !editorRef.current?.contains(sel.anchorNode)) return;
    const text = sel.toString();
    const transformed =
      mode === 'upper'
        ? text.toUpperCase()
        : mode === 'lower'
        ? text.toLowerCase()
        : mode === 'sentence'
        ? text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()
        : text.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    document.execCommand('insertText', false, transformed);
    syncFromDom();
    setShowColorMenu(null);
  };

  const sortSelectedParagraphs = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !editorRef.current?.contains(sel.anchorNode)) {
      notify(lang === 'vi' ? 'Hãy bôi đen các dòng muốn sắp xếp A → Z.' : 'Highlight lines to sort A → Z.');
      return;
    }
    const lines = sel.toString().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return;
    lines.sort((a, b) => a.localeCompare(b, lang === 'vi' ? 'vi' : 'en'));
    document.execCommand('insertHTML', false, lines.map((l) => `<p>${l}</p>`).join(''));
    syncFromDom();
  };

  const toggleFormatPainter = () => {
    if (formatBrush) {
      setFormatBrush(null);
      return;
    }
    const sel = window.getSelection();
    const node = sel?.anchorNode;
    const parentEl =
      node?.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node?.parentElement;
    if (!parentEl) return;
    const computed = window.getComputedStyle(parentEl);
    setFormatBrush({
      bold: Number(computed.fontWeight) >= 600 || computed.fontWeight === 'bold',
      italic: computed.fontStyle === 'italic',
      underline: computed.textDecorationLine.includes('underline'),
      color: computed.color,
      fontFamily: computed.fontFamily,
    });
  };

  const handleCanvasMouseUp = () => {
    if (!formatBrush) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !editorRef.current?.contains(sel.anchorNode)) return;
    const text = sel.toString();
    if (text) {
      const styleStr = `font-weight:${formatBrush.bold ? 700 : 400};font-style:${
        formatBrush.italic ? 'italic' : 'normal'
      };text-decoration:${formatBrush.underline ? 'underline' : 'none'};color:${
        formatBrush.color
      };font-family:${formatBrush.fontFamily};`;
      document.execCommand('insertHTML', false, `<span style="${styleStr}">${text}</span>`);
      syncFromDom();
    }
    setFormatBrush(null);
  };

  // Detect clicks on inline <img>, <mark data-comment-id>, or <td>/<th> inside contentEditable
  const highlightActiveTableCell = (td: HTMLTableCellElement | null) => {
    editorRef.current?.querySelectorAll('.word-cell-active').forEach((el) => el.classList.remove('word-cell-active'));
    if (td && editorRef.current?.contains(td)) {
      td.classList.add('word-cell-active');
      selectedTableCellRef.current = td;
      setInTableCell(true);
    } else {
      selectedTableCellRef.current = null;
      setInTableCell(false);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    setSelectedObjId(null);
    saveSelection();
    const target = e.target as HTMLElement;
    const xrefEl = target.closest('.word-xref[data-xref-target]') as HTMLElement | null;
    if (xrefEl && editorRef.current) {
      const targetText = (xrefEl.getAttribute('data-xref-target') || '').trim().toLowerCase();
      if (targetText) {
        const candidates = Array.from(editorRef.current.querySelectorAll('h1, h2, h3, .word-caption')) as HTMLElement[];
        const found = candidates.find((el) => (el.textContent || '').trim().toLowerCase().includes(targetText));
        if (found) {
          found.scrollIntoView({ behavior: 'smooth', block: 'center' });
          found.style.backgroundColor = '#fef08a';
          setTimeout(() => {
            found.style.backgroundColor = '';
          }, 1400);
          notify(`Đã nhảy tới mục tham chiếu: "${found.textContent?.slice(0, 42)}"`);
        }
      }
    }
    const commentMark = target.closest('mark[data-comment-id]') as HTMLElement | null;
    if (commentMark) {
      setShowInlineComments(true);
    }
    const td = target.closest('td, th') as HTMLTableCellElement | null;
    highlightActiveTableCell(td);

    if (selectedInlineImgRef.current) {
      selectedInlineImgRef.current.classList.remove('word-img-selected');
    }
    if (target.tagName === 'IMG') {
      const img = target as HTMLImageElement;
      img.classList.add('word-img-selected');
      selectedInlineImgRef.current = img;
      const pct = parseInt(img.style.width || '80', 10) || 80;
      const align = img.style.float || (img.style.margin === '0px auto' ? 'center' : 'left');
      setSelectedInlineImgMeta({ widthPct: Math.min(100, Math.max(15, pct)), align });
    } else {
      selectedInlineImgRef.current = null;
      setSelectedInlineImgMeta(null);
    }
  };

  // Native Word Table Tab navigation + Live AutoCorrect & Smart Text Expander on Space
  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && sel.isCollapsed && sel.anchorNode?.nodeType === Node.TEXT_NODE) {
        const textNode = sel.anchorNode as Text;
        const offset = sel.anchorOffset;
        const before = textNode.data.slice(0, offset);
        const activeRules = (payload.autoCorrectRules ?? DEFAULT_VN_AUTOCORRECT_RULES).filter((r) => r.enabled);
        const matched = activeRules.find((r) => {
          if (!before.endsWith(r.trigger)) return false;
          const prevChar = before.slice(0, before.length - r.trigger.length).slice(-1);
          return !prevChar || /\s|[\u00A0(]/.test(prevChar);
        });
        if (matched) {
          e.preventDefault();
          const now = new Date();
          const todayVn = `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
          const expanded = matched.replacement.replace(/\{\{TODAY_VN\}\}/g, todayVn);
          const startPos = offset - matched.trigger.length;
          textNode.replaceData(startPos, matched.trigger.length, `${expanded} `);
          const newRange = document.createRange();
          newRange.setStart(textNode, startPos + expanded.length + 1);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          syncFromDom();
          return;
        }
      }
    }

    if (e.key === 'Tab') {
      const sel = window.getSelection();
      const anchorEl =
        sel?.anchorNode?.nodeType === Node.ELEMENT_NODE
          ? (sel.anchorNode as HTMLElement)
          : sel?.anchorNode?.parentElement;
      const cell = (anchorEl?.closest('td, th') as HTMLTableCellElement | null) || selectedTableCellRef.current;
      const table = cell?.closest('table');
      if (cell && table && editorRef.current?.contains(table)) {
        e.preventDefault();
        const allCells = Array.from(table.querySelectorAll('th, td')) as HTMLTableCellElement[];
        const idx = allCells.indexOf(cell);
        let nextCell: HTMLTableCellElement | null = null;
        if (e.shiftKey) {
          nextCell = idx > 0 ? allCells[idx - 1] : allCells[0];
        } else if (idx < allCells.length - 1) {
          nextCell = allCells[idx + 1];
        } else {
          // Last cell: automatically append a new editable row just like Microsoft Word!
          const curRow = cell.closest('tr');
          if (curRow) {
            const newRow = document.createElement('tr');
            const cols = curRow.children.length || 3;
            for (let i = 0; i < cols; i++) {
              const td = document.createElement('td');
              td.innerHTML = '&nbsp;';
              newRow.appendChild(td);
            }
            curRow.parentElement?.appendChild(newRow);
            nextCell = newRow.querySelector('td');
            syncFromDom();
          }
        }
        if (nextCell) {
          highlightActiveTableCell(nextCell);
          const range = document.createRange();
          range.selectNodeContents(nextCell);
          range.collapse(false);
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
      }
    }
  };

  // Word 365 Feature Helpers: 1-Click Themes, Paragraph Dialog, Reorder Headings, Inspector, Page Numbering
  const applyDocumentTheme = (themeId: WordDocumentTheme) => {
    const presets: Record<WordDocumentTheme, Partial<WordPayload>> = {
      default: {
        documentTheme: 'default',
        fontFamily: 'Plus Jakarta Sans',
        lineSpacing: 1.6,
        firstLineIndentCm: 0,
        pageColor: 'white',
      },
      nd30_official: {
        documentTheme: 'nd30_official',
        fontFamily: 'Times New Roman',
        margins: 'vn_official',
        customMargins: { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 },
        lineSpacing: 1.35,
        firstLineIndentCm: 1.27,
        pageColor: 'white',
      },
      corporate_blue: {
        documentTheme: 'corporate_blue',
        fontFamily: 'Plus Jakarta Sans',
        margins: 'normal',
        customMargins: { top: 2.54, bottom: 2.54, left: 2.54, right: 2.54 },
        lineSpacing: 1.5,
        firstLineIndentCm: 0,
        pageColor: 'white',
      },
      academic_thesis: {
        documentTheme: 'academic_thesis',
        fontFamily: 'Merriweather',
        margins: 'vn_official',
        customMargins: { top: 2.5, bottom: 2.5, left: 3.5, right: 2.0 },
        lineSpacing: 1.5,
        firstLineIndentCm: 1.27,
        pageColor: 'ivory',
      },
      modern_minimal: {
        documentTheme: 'modern_minimal',
        fontFamily: 'Inter',
        margins: 'narrow',
        customMargins: { top: 1.8, bottom: 1.8, left: 2.0, right: 2.0 },
        lineSpacing: 1.65,
        firstLineIndentCm: 0,
        pageColor: 'white',
      },
    };
    onChange({ ...payload, ...presets[themeId] });
    notify(`Đã áp dụng Bộ chủ đề "${themeId}" cho toàn bộ tài liệu!`);
  };

  const applyParagraphFormatting = (patch: Partial<WordPayload>) => {
    if (editorRef.current) {
      const beforePt = patch.paragraphSpaceBeforePt ?? payload.paragraphSpaceBeforePt ?? 0;
      const afterPt = patch.paragraphSpaceAfterPt ?? payload.paragraphSpaceAfterPt ?? 6;
      editorRef.current.querySelectorAll('p').forEach((p) => {
        (p as HTMLElement).style.marginTop = `${beforePt}pt`;
        (p as HTMLElement).style.marginBottom = `${afterPt}pt`;
      });
      syncFromDom(patch);
    } else {
      onChange({ ...payload, ...patch });
    }
    notify('Đã áp dụng định dạng Đoạn văn & Giãn dòng!');
  };

  const moveHeadingSection = (headingIdx: number, direction: 'up' | 'down') => {
    const editor = editorRef.current;
    if (!editor) return;
    const allHeadings = Array.from(editor.querySelectorAll('h1, h2, h3')) as HTMLElement[];
    const h = allHeadings[headingIdx];
    if (!h) return;
    const getLevel = (el: Element) => Number(el.tagName.replace('H', '')) || 3;
    const collectGroup = (headEl: HTMLElement) => {
      const lvl = getLevel(headEl);
      const group: ChildNode[] = [headEl];
      let cur = headEl.nextSibling;
      while (cur) {
        if (cur.nodeType === Node.ELEMENT_NODE && /^H[1-3]$/.test((cur as HTMLElement).tagName)) {
          if (getLevel(cur as Element) <= lvl) break;
        }
        group.push(cur);
        cur = cur.nextSibling;
      }
      return group;
    };
    const groupA = collectGroup(h);
    if (direction === 'up' && headingIdx > 0) {
      const prevH = allHeadings[headingIdx - 1];
      if (!prevH || !prevH.parentNode) return;
      groupA.forEach((n) => prevH.parentNode!.insertBefore(n, prevH));
      syncFromDom();
      notify('Đã di chuyển đề mục lên trên!');
    } else if (direction === 'down' && headingIdx < allHeadings.length - 1) {
      const nextH = allHeadings[headingIdx + 1];
      if (!nextH) return;
      const groupB = collectGroup(nextH);
      const afterB = groupB[groupB.length - 1]?.nextSibling || null;
      groupA.forEach((n) => editor.insertBefore(n, afterB));
      syncFromDom();
      notify('Đã di chuyển đề mục xuống dưới!');
    }
  };

  const jumpToTextMatch = (snippet: string) => {
    const editor = editorRef.current;
    if (!editor || !snippet.trim()) return;
    const q = snippet.trim().toLowerCase();
    const els = Array.from(editor.querySelectorAll('p, h1, h2, h3, li, td')) as HTMLElement[];
    const match = els.find((el) => (el.textContent || '').toLowerCase().includes(q));
    if (match) {
      match.scrollIntoView({ behavior: 'smooth', block: 'center' });
      match.style.backgroundColor = '#fef08a';
      setTimeout(() => {
        match.style.backgroundColor = '';
      }, 1500);
    }
  };

  const cleanupDocumentWhitespace = () => {
    if (!editorRef.current) return;
    const cleaned = editorRef.current.innerHTML
      .replace(/(&nbsp;|\s){2,}/g, ' ')
      .replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '');
    editorRef.current.innerHTML = sanitizeDocumentHtml(cleaned);
    syncFromDom();
    notify('Đã dọn sạch khoảng trắng thừa và đoạn trống!');
  };

  const fixAllMissingImageAlts = () => {
    if (!editorRef.current) return;
    let fixed = 0;
    editorRef.current.querySelectorAll('img').forEach((img, idx) => {
      if (!img.getAttribute('alt')?.trim()) {
        img.setAttribute('alt', `Hình minh họa ${idx + 1} - ${title}`);
        fixed++;
      }
    });
    syncFromDom();
    notify(fixed > 0 ? `Đã tự động điền Alt Text cho ${fixed} hình ảnh!` : 'Tất cả hình ảnh đã có Alt Text.');
  };

  const formatPageNumberDisplay = (pageNum: number, totalPages: number) => {
    const start = Math.max(1, payload.pageNumberStartAt || 1);
    const num = start + pageNum - 1;
    const total = start + totalPages - 1;
    const fmt = payload.pageNumberFormat || 'page_of_total';
    const toRom = (n: number, upper: boolean) => {
      const map: [number, string][] = [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
      let x = n;
      let out = '';
      for (const [v, s] of map) {
        while (x >= v) {
          out += s;
          x -= v;
        }
      }
      return upper ? out || String(n) : (out || String(n)).toLowerCase();
    };
    if (fmt === 'roman_lower') return toRom(num, false);
    if (fmt === 'roman_upper') return toRom(num, true);
    if (fmt === 'arabic') return String(num);
    return lang === 'vi' ? `Trang ${num} / ${total}` : `Page ${num} of ${total}`;
  };

  const mutateActiveTable = (
    action:
      | 'addRowAbove'
      | 'addRowBelow'
      | 'delRow'
      | 'addColLeft'
      | 'addColRight'
      | 'delCol'
      | 'mergeRight'
      | 'mergeDown'
      | 'splitCell'
      | 'sortAsc'
      | 'sortDesc'
      | 'formulaSum'
      | 'formulaAvg'
      | 'formulaCount'
      | 'tableToText'
      | 'delTable',
    extra?: string
  ) => {
    const cell = selectedTableCellRef.current;
    const table = cell?.closest('table');
    if (!cell || !table || !editorRef.current?.contains(table)) {
      notify(lang === 'vi' ? 'Hãy bấm vào một ô bất kỳ trong bảng trước!' : 'Click any table cell first!');
      return;
    }

    if (action === 'delTable') {
      const wrapper = table.closest('.word-excel-link');
      (wrapper || table).remove();
      highlightActiveTableCell(null);
      syncFromDom();
      notify(lang === 'vi' ? 'Đã xóa bảng!' : 'Deleted table!');
      return;
    }

    if (action === 'tableToText') {
      const lines = Array.from(table.querySelectorAll('tr')).map((r) =>
        Array.from(r.children)
          .map((c) => (c.textContent || '').trim())
          .join(' — ')
      );
      const p = document.createElement('p');
      p.innerHTML = lines.map((l) => l.replace(/</g, '&lt;')).join('<br/>');
      table.replaceWith(p);
      highlightActiveTableCell(null);
      syncFromDom();
      notify(lang === 'vi' ? 'Đã chuyển đổi bảng thành văn bản!' : 'Converted table to text!');
      return;
    }

    const row = cell.closest('tr') as HTMLTableRowElement | null;
    if (!row) return;
    const colIndex = Array.from(row.children).indexOf(cell);

    if (action === 'addRowAbove' || action === 'addRowBelow') {
      const colCount = Array.from(row.children).reduce((acc, el) => acc + ((el as HTMLTableCellElement).colSpan || 1), 0) || 3;
      const newRow = document.createElement('tr');
      for (let i = 0; i < colCount; i++) {
        const td = document.createElement('td');
        td.innerHTML = '&nbsp;';
        newRow.appendChild(td);
      }
      if (action === 'addRowAbove') row.parentElement?.insertBefore(newRow, row);
      else row.parentElement?.insertBefore(newRow, row.nextSibling);
    } else if (action === 'delRow') {
      if (table.querySelectorAll('tr').length <= 1) {
        table.remove();
        highlightActiveTableCell(null);
      } else {
        row.remove();
        highlightActiveTableCell(null);
      }
    } else if (action === 'addColLeft' || action === 'addColRight') {
      Array.from(table.querySelectorAll('tr')).forEach((r, idx) => {
        const isHead = idx === 0 && Boolean(r.querySelector('th'));
        const el = document.createElement(isHead ? 'th' : 'td');
        el.innerHTML = isHead ? `Cột ${r.children.length + 1}` : '&nbsp;';
        const refNode = action === 'addColLeft' ? r.children[colIndex] || null : r.children[colIndex + 1] || null;
        r.insertBefore(el, refNode);
      });
    } else if (action === 'delCol') {
      const rows = Array.from(table.querySelectorAll('tr'));
      if (row.children.length <= 1) {
        table.remove();
        highlightActiveTableCell(null);
      } else {
        rows.forEach((r) => r.children[colIndex]?.remove());
        highlightActiveTableCell(null);
      }
    } else if (action === 'mergeRight') {
      const next = cell.nextElementSibling as HTMLTableCellElement | null;
      if (!next) {
        notify('Không có ô bên phải để gộp!');
        return;
      }
      const combined = `${cell.innerHTML.replace(/&nbsp;/g, '').trim()} ${next.innerHTML.replace(/&nbsp;/g, '').trim()}`.trim();
      cell.colSpan = (cell.colSpan || 1) + (next.colSpan || 1);
      cell.innerHTML = combined || '&nbsp;';
      next.remove();
    } else if (action === 'mergeDown') {
      const nextRow = row.nextElementSibling as HTMLTableRowElement | null;
      const below = nextRow?.children[colIndex] as HTMLTableCellElement | undefined;
      if (!below) {
        notify('Không có ô bên dưới để gộp!');
        return;
      }
      const combined = `${cell.innerHTML.replace(/&nbsp;/g, '').trim()}<br/>${below.innerHTML.replace(/&nbsp;/g, '').trim()}`;
      cell.rowSpan = (cell.rowSpan || 1) + (below.rowSpan || 1);
      cell.innerHTML = combined;
      below.remove();
    } else if (action === 'splitCell') {
      if ((cell.colSpan || 1) > 1) {
        const span = cell.colSpan;
        cell.colSpan = 1;
        for (let i = 1; i < span; i++) {
          const td = document.createElement(cell.tagName.toLowerCase());
          td.innerHTML = '&nbsp;';
          row.insertBefore(td, cell.nextSibling);
        }
      } else if ((cell.rowSpan || 1) > 1) {
        cell.rowSpan = 1;
        const nextRow = row.nextElementSibling as HTMLTableRowElement | null;
        if (nextRow) {
          const td = document.createElement('td');
          td.innerHTML = '&nbsp;';
          nextRow.insertBefore(td, nextRow.children[colIndex] || null);
        }
      } else {
        // Split a single cell into 2 horizontally by expanding other rows' last cell or adding a sibling cell
        const td = document.createElement(cell.tagName.toLowerCase());
        td.innerHTML = '&nbsp;';
        row.insertBefore(td, cell.nextSibling);
      }
    } else if (action === 'sortAsc' || action === 'sortDesc') {
      const tbody = table.querySelector('tbody') || table;
      const allTrs = Array.from(tbody.querySelectorAll('tr'));
      const hasInlineHeader = !table.querySelector('thead') && allTrs[0]?.querySelector('th');
      const sortable = hasInlineHeader ? allTrs.slice(1) : allTrs;
      sortable.sort((a, b) => {
        const av = (a.children[colIndex]?.textContent || '').trim();
        const bv = (b.children[colIndex]?.textContent || '').trim();
        const an = Number(av.replace(/[^\d.-]/g, ''));
        const bn = Number(bv.replace(/[^\d.-]/g, ''));
        if (av && bv && !Number.isNaN(an) && !Number.isNaN(bn)) {
          return action === 'sortAsc' ? an - bn : bn - an;
        }
        return action === 'sortAsc' ? av.localeCompare(bv, 'vi') : bv.localeCompare(av, 'vi');
      });
      sortable.forEach((tr) => tbody.appendChild(tr));
      notify(action === 'sortAsc' ? 'Đã sắp xếp cột bảng A → Z!' : 'Đã sắp xếp cột bảng Z → A!');
    } else if (action === 'formulaSum' || action === 'formulaAvg' || action === 'formulaCount') {
      const allRows = Array.from(table.querySelectorAll('tr'));
      const curRowIdx = allRows.indexOf(row);
      const nums: number[] = [];
      for (let i = 0; i < curRowIdx; i++) {
        const txt = (allRows[i].children[colIndex]?.textContent || '').trim();
        const cleaned = txt.replace(/[.,\s₫đ$%]/g, (m) => (m === '.' ? '' : '')).replace(/[^\d-]/g, '');
        // Better numeric parser supporting VN thousands (1.200.000) or standard decimals
        const rawNumStr = txt.replace(/[^\d.,-]/g, '');
        const parsed =
          rawNumStr.includes('.') && rawNumStr.split('.').slice(1).every((p) => p.length === 3)
            ? Number(rawNumStr.replace(/\./g, '').replace(',', '.'))
            : Number(rawNumStr.replace(/,/g, ''));
        if (rawNumStr && Number.isFinite(parsed)) nums.push(parsed);
        else if (cleaned && Number.isFinite(Number(cleaned))) nums.push(Number(cleaned));
      }
      const val =
        action === 'formulaSum'
          ? nums.reduce((a, b) => a + b, 0)
          : action === 'formulaAvg'
          ? nums.length
            ? nums.reduce((a, b) => a + b, 0) / nums.length
            : 0
          : nums.length;
      cell.innerHTML = `<strong>${Math.round(val * 100) / 100 === Math.round(val) ? Math.round(val).toLocaleString('vi-VN') : val.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}</strong>`;
      cell.style.textAlign = 'right';
      notify(`Đã tính ${action === 'formulaSum' ? '=SUM(ABOVE)' : action === 'formulaAvg' ? '=AVG(ABOVE)' : '=COUNT(ABOVE)'} (${nums.length} ô)!`);
    }

    if (extra) {
      // unused
    }
    syncFromDom();
  };

  const styleActiveTable = (patch: {
    cellBg?: string;
    cellAlign?: 'left' | 'center' | 'right';
    borderMode?: 'all' | 'horizontal' | 'none' | 'thick';
    theme?: 'office_blue' | 'finance_green' | 'dark_slate' | 'zebra';
  }) => {
    const cell = selectedTableCellRef.current;
    const table = cell?.closest('table');
    if (!cell || !table || !editorRef.current?.contains(table)) return;

    if (patch.cellBg !== undefined) {
      cell.style.backgroundColor = patch.cellBg;
    }
    if (patch.cellAlign) {
      cell.style.textAlign = patch.cellAlign;
    }
    if (patch.borderMode) {
      table.querySelectorAll('th, td').forEach((el) => {
        const h = el as HTMLElement;
        if (patch.borderMode === 'all') h.style.border = '1px solid #94a3b8';
        else if (patch.borderMode === 'thick') h.style.border = '2px solid #1e293b';
        else if (patch.borderMode === 'none') h.style.border = 'none';
        else if (patch.borderMode === 'horizontal') {
          h.style.border = 'none';
          h.style.borderBottom = '1px solid #cbd5e1';
        }
      });
    }
    if (patch.theme) {
      const palette =
        patch.theme === 'office_blue'
          ? { headBg: '#1d4ed8', headColor: '#ffffff', altBg: '#eff6ff' }
          : patch.theme === 'finance_green'
          ? { headBg: '#047857', headColor: '#ffffff', altBg: '#ecfdf5' }
          : patch.theme === 'dark_slate'
          ? { headBg: '#0f172a', headColor: '#ffffff', altBg: '#f8fafc' }
          : { headBg: '#e2e8f0', headColor: '#0f172a', altBg: '#f1f5f9' };
      const rows = Array.from(table.querySelectorAll('tr'));
      rows.forEach((r, idx) => {
        Array.from(r.children).forEach((el) => {
          const h = el as HTMLElement;
          if (idx === 0) {
            h.style.backgroundColor = palette.headBg;
            h.style.color = palette.headColor;
            h.style.fontWeight = '700';
          } else {
            h.style.backgroundColor = idx % 2 === 0 ? palette.altBg : '#ffffff';
            h.style.color = '#0f172a';
          }
        });
      });
    }
    syncFromDom();
  };

  // A4. Multi-level Heading Auto-Numbering (1. / 1.1. / 1.1.1., I./A./1., CHƯƠNG I / Điều 1.)
  const applyHeadingNumbering = (scheme: 'none' | 'decimal' | 'roman' | 'vn_legal') => {
    const editor = editorRef.current;
    if (!editor) return;
    const toRoman = (num: number) => {
      const map: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
      let n = num;
      let out = '';
      for (const [v, s] of map) {
        while (n >= v) {
          out += s;
          n -= v;
        }
      }
      return out || String(num);
    };
    let c1 = 0;
    let c2 = 0;
    let c3 = 0;
    editor.querySelectorAll('h1, h2, h3').forEach((el) => {
      const raw = (el.textContent || '')
        .replace(/^(CHƯƠNG\s+[IVX]+\.\s*|Điều\s+\d+\.\s*|Khoản\s+\d+\.\s*|[IVX]+\.\s*|[A-Z]\.\s*|\d+(\.\d+)*\.\s*)/i, '')
        .trim();
      if (scheme === 'none') {
        el.textContent = raw;
        return;
      }
      if (el.tagName === 'H1') {
        c1++;
        c2 = 0;
        c3 = 0;
        el.textContent =
          scheme === 'decimal'
            ? `${c1}. ${raw}`
            : scheme === 'roman'
            ? `${toRoman(c1)}. ${raw}`
            : `CHƯƠNG ${toRoman(c1)}. ${raw}`;
      } else if (el.tagName === 'H2') {
        c2++;
        c3 = 0;
        el.textContent =
          scheme === 'decimal'
            ? `${Math.max(1, c1)}.${c2}. ${raw}`
            : scheme === 'roman'
            ? `${String.fromCharCode(64 + ((c2 - 1) % 26) + 1)}. ${raw}`
            : `Điều ${c2}. ${raw}`;
      } else {
        c3++;
        el.textContent =
          scheme === 'decimal'
            ? `${Math.max(1, c1)}.${Math.max(1, c2)}.${c3}. ${raw}`
            : scheme === 'roman'
            ? `${c3}. ${raw}`
            : `Khoản ${c3}. ${raw}`;
      }
    });
    syncFromDom({ headingNumbering: scheme });
    notify(
      scheme === 'none'
        ? 'Đã gỡ đánh số đề mục tự động!'
        : `Đã đánh số tự động toàn bộ đề mục H1–H3!`
    );
  };

  // A3. Inline Comments & @Mention Anchoring
  const handleAddInlineComment = (text: string, quote: string) => {
    const id = `icmt_${Date.now()}`;
    const mentions = text.match(/@[A-Za-z0-9_\u00C0-\u1EF9]+/g) || [];
    const newComment: WordInlineComment = {
      id,
      quote,
      author: lang === 'vi' ? 'Bạn' : 'You',
      text,
      mentions,
      resolved: false,
      timestamp: Date.now(),
      replies: [],
    };
    const editor = editorRef.current;
    if (editor && savedSelectionRef.current && !savedSelectionRef.current.collapsed && editor.contains(savedSelectionRef.current.commonAncestorContainer)) {
      try {
        const mark = document.createElement('mark');
        mark.className = 'word-comment-mark';
        mark.setAttribute('data-comment-id', id);
        mark.setAttribute('title', text);
        const frag = savedSelectionRef.current.extractContents();
        mark.appendChild(frag);
        savedSelectionRef.current.insertNode(mark);
        syncFromDom({ inlineComments: [newComment, ...(payload.inlineComments || [])] });
        notify('Đã gắn bình luận trực tiếp lên đoạn chữ!');
        return;
      } catch {
        // fallback if selection crosses element boundaries
      }
    }
    onChange({ ...payload, inlineComments: [newComment, ...(payload.inlineComments || [])] });
    notify('Đã thêm bình luận vào tài liệu!');
  };

  const updateInlineImg = (patch: { widthPct?: number; align?: 'left' | 'center' | 'right' | 'wrap-left' | 'wrap-right'; rounded?: boolean; shadow?: boolean; remove?: boolean }) => {
    const img = selectedInlineImgRef.current;
    if (!img) return;
    if (patch.remove) {
      img.remove();
      selectedInlineImgRef.current = null;
      setSelectedInlineImgMeta(null);
      syncFromDom();
      return;
    }
    if (patch.widthPct !== undefined) {
      img.style.width = `${patch.widthPct}%`;
      img.style.height = 'auto';
    }
    if (patch.align) {
      img.style.float = 'none';
      img.style.display = 'block';
      img.style.margin = '12px 0';
      if (patch.align === 'center') img.style.margin = '12px auto';
      else if (patch.align === 'right') img.style.margin = '12px 0 12px auto';
      else if (patch.align === 'wrap-left') {
        img.style.float = 'left';
        img.style.margin = '4px 16px 12px 0';
      } else if (patch.align === 'wrap-right') {
        img.style.float = 'right';
        img.style.margin = '4px 0 12px 16px';
      }
    }
    if (patch.rounded !== undefined) {
      img.style.borderRadius = patch.rounded ? '12px' : '0px';
    }
    if (patch.shadow !== undefined) {
      img.style.boxShadow = patch.shadow ? '0 10px 25px rgba(15,23,42,0.18)' : 'none';
    }
    setSelectedInlineImgMeta((prev) =>
      prev
        ? {
            widthPct: patch.widthPct ?? prev.widthPct,
            align: patch.align ?? prev.align,
          }
        : null
    );
    syncFromDom();
  };

  const insertHtmlAtCursor = (html: string, extraPatch?: Partial<WordPayload>) => {
    const editor = editorRef.current;
    if (!editor) return;
    const safe = sanitizeDocumentHtml(html);
    const tmp = document.createElement('div');
    tmp.innerHTML = safe;
    const frag = document.createDocumentFragment();
    let lastInserted: ChildNode | null = null;
    while (tmp.firstChild) {
      lastInserted = tmp.firstChild;
      frag.appendChild(tmp.firstChild);
    }
    if (!lastInserted) return;

    editor.focus();
    const sel = window.getSelection();
    let activeRange: Range | null = null;

    if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
      activeRange = sel.getRangeAt(0);
    } else if (
      savedSelectionRef.current &&
      editor.contains(savedSelectionRef.current.commonAncestorContainer)
    ) {
      activeRange = savedSelectionRef.current;
    }

    if (activeRange) {
      activeRange.deleteContents();
      activeRange.insertNode(frag);
      const afterRange = document.createRange();
      afterRange.setStartAfter(lastInserted);
      afterRange.collapse(true);
      sel?.removeAllRanges();
      sel?.addRange(afterRange);
      savedSelectionRef.current = afterRange.cloneRange();
    } else {
      editor.appendChild(frag);
      if (lastInserted.nodeType === Node.ELEMENT_NODE) {
        (lastInserted as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    syncFromDom(extraPatch);
  };

  // Floating Objects CRUD (Textboxes, Resizable Images, Signatures, Stamps, Shapes)
  const objects = payload.objects || [];

  const addFloatingObject = (obj: Omit<WordFloatingObject, 'id'>) => {
    const id = `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const next: WordFloatingObject = { id, ...obj };
    onChange({ ...payload, objects: [...objects, next] });
    setSelectedObjId(id);
  };

  const updateFloatingObject = (id: string, patch: Partial<WordFloatingObject>) => {
    onChange({
      ...payload,
      objects: objects.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    });
  };

  const duplicateFloatingObject = (id: string) => {
    const src = objects.find((o) => o.id === id);
    if (!src) return;
    addFloatingObject({ ...src, x: src.x + 24, y: src.y + 24 });
  };

  const deleteFloatingObject = (id: string) => {
    onChange({ ...payload, objects: objects.filter((o) => o.id !== id) });
    if (selectedObjId === id) setSelectedObjId(null);
  };

  const insertTextbox = (shapeKind: WordFloatingObject['shapeKind'] = 'rect') => {
    addFloatingObject({
      kind: shapeKind === 'rect' ? 'textbox' : 'shape',
      shapeKind,
      x: 90 + (objects.length % 4) * 20,
      y: 120 + (objects.length % 4) * 24,
      w: 260,
      h: 110,
      text:
        lang === 'vi'
          ? 'Nhập nội dung Textbox tại đây. Kéo thanh trên để di chuyển hoặc kéo 8 nút góc để thay đổi kích thước.'
          : 'Type inside this Textbox. Drag top bar to move or use 8 handles to resize.',
      bg: shapeKind === 'callout' ? '#eff6ff' : '#ffffff',
      borderColor: '#2563eb',
      borderWidth: 1.5,
      borderStyle: 'solid',
      textColor: '#0f172a',
      fontSize: 13,
      fontFamily: payload.fontFamily || 'Plus Jakarta Sans',
      align: 'left',
      shadow: shapeKind === 'callout',
    });
    notify(lang === 'vi' ? 'Đã tạo Textbox có 8 handle kéo giãn!' : 'Inserted resizable Textbox!');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, asFloating: boolean) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 800;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const isPng = file.type === 'image/png';
        const compressed = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.85);
        if (asFloating) {
          const boxW = Math.min(340, canvas.width);
          const boxH = Math.round((boxW / Math.max(1, canvas.width)) * canvas.height);
          addFloatingObject({
            kind: 'image',
            x: 120,
            y: 140,
            w: boxW,
            h: Math.max(80, boxH),
            imageUrl: compressed,
            rounded: 8,
            shadow: true,
          });
          notify(lang === 'vi' ? 'Đã chèn ảnh tự do có 8 nút kéo & canh lề!' : 'Inserted floating image with 8 handles!');
        } else {
          insertHtmlAtCursor(
            `<p><img src="${compressed}" alt="${file.name}" style="width:70%;height:auto;border-radius:8px;display:block;margin:12px auto;" /></p>`
          );
          notify(lang === 'vi' ? 'Bấm trực tiếp vào ảnh để chỉnh kích thước & canh lề.' : 'Click the image to resize & align.');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const insertTable = (rows: number, cols: number) => {
    const headerCells = Array.from({ length: cols }, (_, i) => `<th>Cột ${i + 1}</th>`).join('');
    const bodyRows = Array.from({ length: Math.max(1, rows - 1) }, () => {
      const cells = Array.from({ length: cols }, () => '<td>&nbsp;</td>').join('');
      return `<tr>${cells}</tr>`;
    }).join('');
    insertHtmlAtCursor(`<table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table><p><br/></p>`);
    setShowTablePicker(false);
    notify(lang === 'vi' ? `Đã chèn bảng ${rows} hàng × ${cols} cột!` : `Inserted ${rows} × ${cols} table!`);
  };

  const insertVnOfficialHeader = () => {
    const today = new Date();
    const dateStr = `Ngày ${String(today.getDate()).padStart(2, '0')} tháng ${String(
      today.getMonth() + 1
    ).padStart(2, '0')} năm ${today.getFullYear()}`;
    insertHtmlAtCursor(`
      <table>
        <tbody>
          <tr>
            <td style="border:none;text-align:center;width:42%">
              <strong>CÔNG TY CỔ PHẦN VINAOFFICE</strong><br/>
              <span>Số: .../2026/CV-VO</span>
            </td>
            <td style="border:none;text-align:center;width:58%">
              <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>
              <strong><u>Độc lập - Tự do - Hạnh phúc</u></strong><br/>
              <em>TP. Hồ Chí Minh, ${dateStr}</em>
            </td>
          </tr>
        </tbody>
      </table>
      <p></p>
    `);
  };

  const insertSignatureBlock = () => {
    insertHtmlAtCursor(`
      <table>
        <tbody>
          <tr>
            <td style="border:none;width:50%">
              <strong><em>Nơi nhận:</em></strong><br/>
              - Như trên;<br/>
              - Ban Giám đốc (để b/c);<br/>
              - Lưu: VT, HCNS.
            </td>
            <td style="border:none;text-align:center;width:50%">
              <strong>TM. BAN GIÁM ĐỐC</strong><br/>
              <strong>GIÁM ĐỐC ĐIỀU HÀNH</strong><br/>
              <em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/>
              <strong>Nguyễn Minh Tuấn</strong>
            </td>
          </tr>
        </tbody>
      </table>
      <p></p>
    `);
  };

  const insertAutoTableOfContents = () => {
    if (headings.length === 0) {
      notify(lang === 'vi' ? 'Chưa có thẻ Tiêu đề (H1/H2/H3) trong văn bản để tạo Mục lục.' : 'Add H1/H2/H3 headings first to build a Table of Contents.');
      return;
    }
    const items = headings
      .map(
        (h, i) =>
          `<p style="margin-left:${(h.level - 1) * 18}px;margin-bottom:4px;">${i + 1}. ${h.text} ..................................... Trang ${
            Math.max(1, Math.ceil((i + 1) / 3))
          }</p>`
      )
      .join('');
    insertHtmlAtCursor(
      `<div class="word-callout"><strong>${lang === 'vi' ? 'MỤC LỤC TỰ ĐỘNG' : 'TABLE OF CONTENTS'}</strong>${items}</div><p></p>`
    );
  };

  const insertFootnote = () => {
    const num = (payload.html.match(/<sup>\[\d+\]<\/sup>/g) || []).length + 1;
    insertHtmlAtCursor(`<sup>[${num}]</sup>`);
    if (editorRef.current) {
      editorRef.current.innerHTML += `<p style="font-size:10pt;color:#475569;border-top:1px solid #cbd5e1;padding-top:6px;">[${num}] ${
        lang === 'vi' ? 'Nội dung chú thích chân trang...' : 'Footnote reference text...'
      }</p>`;
      syncFromDom();
    }
  };

  const insertVietnameseDate = () => {
    const d = new Date();
    const text =
      lang === 'vi'
        ? `Ngày ${String(d.getDate()).padStart(2, '0')} tháng ${String(d.getMonth() + 1).padStart(2, '0')} năm ${d.getFullYear()}`
        : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    exec('insertText', text);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editorRef.current) return;
    try {
      let html = '';
      if (file.name.toLowerCase().endsWith('.docx')) {
        html = await importDocxToHtml(file);
      } else {
        const raw = await file.text();
        html = file.name.toLowerCase().endsWith('.html')
          ? raw
          : raw
              .split(/\r?\n\r?\n/)
              .map((p) => `<p>${p.replace(/\r?\n/g, '<br/>')}</p>`)
              .join('');
      }
      editorRef.current.innerHTML = sanitizeDocumentHtml(html);
      syncFromDom();
      notify(lang === 'vi' ? `Đã nhập thành công tệp "${file.name}"` : `Imported "${file.name}"`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi nhập tệp');
    }
    e.target.value = '';
  };

  const findMatchCount = useMemo(() => {
    if (!findText.trim()) return 0;
    const plain = (payload.html || '').replace(/<[^>]+>/g, ' ');
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return (plain.match(new RegExp(escaped, 'gi')) || []).length;
  }, [findText, payload.html]);

  const handleReplaceAll = () => {
    if (!findText || !editorRef.current) return;
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    const nextHtml = editorRef.current.innerHTML.replace(regex, replaceText);
    editorRef.current.innerHTML = sanitizeDocumentHtml(nextHtml);
    syncFromDom();
  };

  const toggleReadAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const text = editorRef.current?.innerText?.trim();
    if (!text) return;
    const utter = new SpeechSynthesisUtterance(text.slice(0, 4000));
    utter.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const stats = useMemo(() => {
    const plain = (payload.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const words = plain ? plain.split(' ').length : 0;
    const chars = plain.length;
    const paragraphs = Math.max(1, (payload.html.match(/<(p|h[1-3]|li|blockquote)/gi) || []).length);
    const estPages = Math.max(1, Math.ceil(words / 420));
    const readMins = Math.max(1, Math.ceil(words / 200));
    return { words, chars, paragraphs, estPages, readMins };
  }, [payload.html]);

  const headings = useMemo(() => {
    const matches: { level: number; text: string; idx: number }[] = [];
    const regex = /<h([1-3])[^>]*>(.*?)<\/h\1>/gi;
    let m: RegExpExecArray | null;
    let idx = 0;
    while ((m = regex.exec(payload.html || '')) !== null) {
      const clean = m[2].replace(/<[^>]+>/g, '').trim();
      if (clean) matches.push({ level: Number(m[1]), text: clean, idx: idx++ });
    }
    return matches;
  }, [payload.html]);

  const scrollToHeading = (headingIndex: number) => {
    const nodes = editorRef.current?.querySelectorAll('h1, h2, h3');
    const target = nodes?.[headingIndex];
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      onLocationChange?.(target.textContent?.slice(0, 32) || 'Đang soạn thảo');
    }
  };

  // Build printable HTML combining body + floating textboxes/images/signatures/stamps
  const buildPrintableHtml = (overrideBodyHtml?: string) => {
    const body = overrideBodyHtml ?? payload.html;
    const cssFont = resolveFontCss(payload.fontFamily);
    const objHtml = objects
      .map((o) => {
        const baseStyle = `position:absolute;left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px;transform:${
          o.rotate ? `rotate(${o.rotate}deg)` : 'none'
        };opacity:${o.opacity ?? 1};z-index:${o.zIndex || 20};`;
        if (o.kind === 'textbox' || o.kind === 'shape') {
          return `<div style="${baseStyle}background:${o.bg || '#fff'};border:${o.borderWidth ?? 1.5}px ${
            o.borderStyle || 'solid'
          } ${o.borderColor || '#2563eb'};border-radius:${o.rounded ?? 4}px;padding:10px;color:${
            o.textColor || '#0f172a'
          };font-size:${o.fontSize || 13}px;text-align:${o.align || 'left'};white-space:pre-wrap;">${(
            o.text || ''
          ).replace(/</g, '&lt;')}</div>`;
        }
        return `<img src="${o.imageUrl}" style="${baseStyle}object-fit:contain;border-radius:${o.rounded ?? 0}px;" />`;
      })
      .join('');

    return `
      <div style="position:relative;font-family:${cssFont};line-height:${payload.lineSpacing || 1.65};min-height:950px;">
        ${payload.headerText ? `<div style="font-size:11px;color:#64748b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;margin-bottom:16px;">${payload.headerText}</div>` : ''}
        <div>${body}</div>
        ${objHtml}
        ${payload.footerText ? `<div style="font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:6px;margin-top:24px;">${payload.footerText}</div>` : ''}
      </div>
    `;
  };

  const handlePrintNow = () => {
    const cssFont = resolveFontCss(payload.fontFamily);
    printHtmlSafely(
      title || 'VinaOffice Word',
      buildPrintableHtml(),
      `body { font-family: ${cssFont}; line-height: ${payload.lineSpacing || 1.65}; }`
    );
    notify(lang === 'vi' ? 'Đã mở hộp thoại in tài liệu!' : 'Opened print dialog!');
  };

  const handleExportPdf = async () => {
    if (!pagePaperRef.current) return;
    setSelectedObjId(null);
    setBusyExport(true);
    try {
      await new Promise((r) => setTimeout(r, 80));
      await exportElementToPdf(pagePaperRef.current, title || 'VinaOffice_Word', payload.orientation || 'portrait');
      notify(lang === 'vi' ? 'Đã xuất tệp PDF thành công!' : 'Exported PDF successfully!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xuất PDF');
    } finally {
      setBusyExport(false);
      setShowExportMenu(false);
    }
  };

  const exportDocument = async (format: 'docx' | 'pdf' | 'doc' | 'html' | 'md' | 'txt') => {
    setShowExportMenu(false);
    if (format === 'pdf') {
      await handleExportPdf();
      return;
    }
    if (format === 'docx') {
      setBusyExport(true);
      try {
        await exportWordToDocx(title, payload);
        notify(lang === 'vi' ? 'Đã xuất tệp Microsoft Word (.docx) chuẩn nguyên bản!' : 'Exported native .docx!');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Lỗi xuất .docx');
      } finally {
        setBusyExport(false);
      }
      return;
    }

    const safeName = sanitizeFilename(title, 'VinaOffice_Doc');
    const cssFont = resolveFontCss(payload.fontFamily);
    let blob: Blob;
    if (format === 'txt') {
      blob = new Blob([editorRef.current?.innerText || ''], { type: 'text/plain;charset=utf-8' });
    } else if (format === 'md') {
      const md = (payload.html || '')
        .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
        .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
        .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
        .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
        .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
        .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
        .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
        .replace(/<[^>]+>/g, '');
      blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    } else if (format === 'doc') {
      const wordHtml = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>${title}</title><style>body{font-family:${cssFont};line-height:${payload.lineSpacing || 1.6};}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #cbd5e1;padding:6px;}</style></head><body>${buildPrintableHtml()}</body></html>`;
      blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
    } else {
      const fullHtml = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${title}</title><style>body{max-width:820px;margin:40px auto;font-family:${cssFont};line-height:${payload.lineSpacing || 1.7};padding:0 24px;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #cbd5e1;padding:8px;}</style></head><body>${buildPrintableHtml()}</body></html>`;
      blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    }
    downloadBlob(blob, `${safeName}.${format}`);
    notify(lang === 'vi' ? `Đã tải xuống ${safeName}.${format}` : `Downloaded ${safeName}.${format}`);
  };

  const runWordAi = async (forcedAction?: string) => {
    const actionToRun = forcedAction || aiAction;
    setAiAction(actionToRun);
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/ai/word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: actionToRun,
          prompt: aiPrompt || title,
          content: editorRef.current?.innerHTML || payload.html,
          language: aiLang,
          tone: aiTone,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI error');
      setAiPreviewHtml(sanitizeDocumentHtml(data.html || ''));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Không thể kết nối AI');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiResult = (mode: 'insert' | 'replace') => {
    if (!aiPreviewHtml || !editorRef.current) return;
    if (mode === 'replace') {
      editorRef.current.innerHTML = sanitizeDocumentHtml(aiPreviewHtml);
      syncFromDom();
    } else {
      editorRef.current.innerHTML = `${editorRef.current.innerHTML}<hr />${sanitizeDocumentHtml(aiPreviewHtml)}`;
      syncFromDom();
    }
    setAiPreviewHtml('');
  };

  const marginsCm = useMemo(() => resolveWordMarginsCm(payload), [payload.margins, payload.customMargins]);
  const CM_TO_PX = 37.8;
  const pageWidthCm =
    payload.orientation === 'landscape'
      ? payload.pageSize === 'A5'
        ? 21.0
        : payload.pageSize === 'Letter'
        ? 27.94
        : 29.7
      : payload.pageSize === 'A5'
      ? 14.8
      : payload.pageSize === 'Letter'
      ? 21.59
      : 21.0;

  const pageWidthPx = Math.round(pageWidthCm * CM_TO_PX);

  const maxWClass =
    payload.orientation === 'landscape'
      ? 'max-w-[1122px]'
      : payload.pageSize === 'A5'
      ? 'max-w-[560px]'
      : payload.pageSize === 'Letter'
      ? 'max-w-[816px]'
      : 'max-w-[794px]';

  const pageBgClass =
    payload.pageColor === 'ivory'
      ? 'bg-[#FDFBF5] text-stone-900'
      : payload.pageColor === 'sky'
      ? 'bg-[#F3F8FF] text-slate-900'
      : payload.pageColor === 'dark'
      ? 'bg-slate-900 text-slate-100'
      : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100';

  const pageBorderClass =
    payload.pageBorder === 'thin'
      ? 'border-2 border-slate-800 dark:border-slate-300'
      : payload.pageBorder === 'double'
      ? 'border-4 border-double border-blue-900 dark:border-blue-400'
      : payload.pageBorder === 'shadow'
      ? 'border border-slate-300 shadow-2xl'
      : 'border border-slate-200 dark:border-slate-800 shadow-sm';

  const activeFontValue =
    payload.fontFamily === 'sans'
      ? 'Plus Jakarta Sans'
      : payload.fontFamily === 'serif'
      ? 'Lora'
      : payload.fontFamily === 'mono'
      ? 'JetBrains Mono'
      : payload.fontFamily || 'Plus Jakarta Sans';

  const ribbonTabs: { id: RibbonTab; vi: string; en: string }[] = [
    { id: 'home', vi: 'Trang chủ', en: 'Home' },
    { id: 'insert', vi: 'Chèn', en: 'Insert' },
    { id: 'design', vi: 'Thiết kế', en: 'Design' },
    { id: 'layout', vi: 'Bố cục', en: 'Layout' },
    { id: 'references', vi: 'Tham chiếu', en: 'References' },
    { id: 'mailings', vi: 'Trộn thư', en: 'Mailings' },
    { id: 'review', vi: 'Xem xét', en: 'Review' },
    { id: 'view', vi: 'Hiển thị', en: 'View' },
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-slate-100 dark:bg-slate-950 relative">
      {/* Toast feedback */}
      {toastMsg && (
        <div className="no-print fixed bottom-12 right-5 z-50 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg border border-slate-700">
          {toastMsg}
        </div>
      )}

      {/* Authentic Microsoft Word Blue Ribbon Tab Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 px-3 pt-1.5 bg-[#2B579A] text-white shrink-0 relative z-30">
        <div className="flex flex-wrap items-center gap-0.5">
          {/* Authentic Microsoft Word FILE Backstage Tab */}
          <button
            type="button"
            onClick={() => setBackstageTab('new')}
            className="px-3.5 py-1.5 mr-1 text-xs font-bold rounded-t-md bg-[#1B3E74] hover:bg-[#142F59] text-white transition-colors whitespace-nowrap"
          >
            {lang === 'vi' ? 'Tệp (File)' : 'File'}
          </button>

          {ribbonTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRibbonTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-t-md transition-colors whitespace-nowrap ${
                ribbonTab === tab.id
                  ? 'bg-slate-50 dark:bg-slate-900 text-[#2B579A] dark:text-blue-400'
                  : 'text-blue-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              {lang === 'vi' ? tab.vi : tab.en}
            </button>
          ))}
        </div>

        {/* Right Persistent Print Preview, Export (.docx/.pdf), Voice & Macro */}
        <div className="flex items-center gap-1 pb-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowVoiceBar((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap transition-colors ${
              showVoiceBar ? 'bg-red-500 text-white' : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title={lang === 'vi' ? 'Nghe giọng viết chữ (Voice Dictation)' : 'Voice Dictation'}
          >
            <Mic className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{lang === 'vi' ? 'Nói viết chữ' : 'Dictate'}</span>
          </button>

          <button
            type="button"
            onClick={() => setBackstageTab('print')}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-xs font-semibold whitespace-nowrap"
            title={lang === 'vi' ? 'Xem trước khi in & Canh lề (Ctrl+P)' : 'Print Preview & Page Setup'}
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{lang === 'vi' ? 'Xem trước & In' : 'Print'}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              disabled={busyExport}
              onClick={() => setShowExportMenu((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-white text-[#2B579A] hover:bg-blue-50 whitespace-nowrap"
            >
              {busyExport ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>{t(lang, 'export')}</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {showExportMenu && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl py-1 z-50 text-slate-800 dark:text-slate-100">
                <button type="button" onClick={() => exportDocument('docx')} className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between font-semibold text-blue-700 dark:text-blue-400">
                  <span>Microsoft Word (.docx)</span>
                  <span className="text-[10px] opacity-75">Chuẩn gốc</span>
                </button>
                <button type="button" onClick={() => exportDocument('pdf')} className="w-full text-left px-3 py-2 text-xs hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-between font-semibold text-emerald-700 dark:text-emerald-400">
                  <span>Xuất PDF trực tiếp (.pdf)</span>
                  <span className="text-[10px] opacity-75">In ấn</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button type="button" onClick={() => exportDocument('doc')} className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  Word 97-2003 (.doc)
                </button>
                <button type="button" onClick={() => exportDocument('html')} className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  Web Document (.html)
                </button>
                <button type="button" onClick={() => exportDocument('md')} className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  Markdown (.md)
                </button>
                <button type="button" onClick={() => exportDocument('txt')} className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  Plain Text (.txt)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Classic Microsoft Word Grouped Ribbon Toolbar (Wraps cleanly inside viewport — zero clipping!) */}
      <div className="no-print flex flex-wrap items-stretch gap-x-2.5 gap-y-2 px-3 py-2 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 relative z-20">
        {ribbonTab === 'home' && (
          <>
            {/* Group 1: Clipboard */}
            <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-700 shrink-0">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const txt = await navigator.clipboard.readText();
                      if (txt) exec('insertText', txt);
                    } catch {
                      exec('paste');
                    }
                  }}
                  className="flex flex-col items-center justify-center px-2 py-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  title="Paste"
                >
                  <Clipboard className="w-4 h-4 text-amber-600" />
                  <span className="text-[10px] mt-0.5">{lang === 'vi' ? 'Dán' : 'Paste'}</span>
                </button>
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-0.5">
                    <button type="button" onClick={() => exec('cut')} className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Cut">
                      <Scissors className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => exec('copy')} className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Copy">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => exec('undo')} className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Undo">
                      <Undo2 className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => exec('redo')} className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Redo">
                      <Redo2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={toggleFormatPainter}
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium ${
                      formatBrush ? 'bg-blue-600 text-white' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Paintbrush className="w-3 h-3" />
                    <span>{lang === 'vi' ? 'Chổi định dạng' : 'Format Painter'}</span>
                  </button>
                </div>
              </div>
              <div className="text-[10px] text-center text-slate-400 mt-1">Clipboard</div>
            </div>

            {/* Group 2: Font (2-row Microsoft Word style) */}
            <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-700 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-1">
                  <select
                    aria-label="Font Family"
                    value={activeFontValue}
                    onChange={(e) => applyFontFamily(e.target.value)}
                    className="h-7 px-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-36"
                  >
                    <optgroup label={lang === 'vi' ? 'Không chân (Sans)' : 'Sans-serif'}>
                      {OFFICE_FONTS.filter((f) => f.category === 'sans').map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </optgroup>
                    <optgroup label={lang === 'vi' ? 'Có chân & Công văn (Serif)' : 'Serif'}>
                      {OFFICE_FONTS.filter((f) => f.category === 'serif').map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </optgroup>
                    <optgroup label={lang === 'vi' ? 'Chữ viết tay' : 'Script'}>
                      {OFFICE_FONTS.filter((f) => f.category === 'script').map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Monospace">
                      {OFFICE_FONTS.filter((f) => f.category === 'mono').map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </optgroup>
                  </select>

                  <select
                    aria-label="Font Size"
                    value={selectedFontSize}
                    onChange={(e) => applyFontSizePt(Number(e.target.value))}
                    className="h-7 px-1 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-14"
                  >
                    {FONT_SIZES.map((sz) => (
                      <option key={sz} value={sz}>{sz}</option>
                    ))}
                  </select>

                  <button type="button" onClick={() => applyFontSizePt(selectedFontSize + 2)} className="px-1.5 h-7 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200" title="Increase Font Size">
                    A↑
                  </button>
                  <button type="button" onClick={() => applyFontSizePt(selectedFontSize - 2)} className="px-1.5 h-7 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200" title="Decrease Font Size">
                    A↓
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowColorMenu(showColorMenu === 'case' ? null : 'case')}
                      className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      title={lang === 'vi' ? 'Đổi kiểu chữ Hoa / Thường' : 'Change Case'}
                    >
                      <CaseSensitive className="w-3.5 h-3.5" />
                    </button>
                    {showColorMenu === 'case' && (
                      <div className="absolute left-0 top-full mt-1 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 z-50 text-xs">
                        <button type="button" onClick={() => applyTextCase('sentence')} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">Viết hoa đầu câu</button>
                        <button type="button" onClick={() => applyTextCase('lower')} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">chữ thường</button>
                        <button type="button" onClick={() => applyTextCase('upper')} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">CHỮ IN HOA</button>
                        <button type="button" onClick={() => applyTextCase('title')} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">Viết Hoa Từng Từ</button>
                      </div>
                    )}
                  </div>

                  <button type="button" onClick={() => exec('removeFormat')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Clear All Formatting">
                    <Eraser className="w-3.5 h-3.5 text-rose-500" />
                  </button>
                </div>

                <div className="flex items-center gap-0.5">
                  <button type="button" onClick={() => exec('bold')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Bold"><Bold className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('italic')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Italic"><Italic className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('underline')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Underline"><Underline className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('strikeThrough')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Strikethrough"><Strikethrough className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('subscript')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Subscript"><Subscript className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('superscript')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Superscript"><Superscript className="w-3.5 h-3.5" /></button>

                  <div className="relative ml-1">
                    <button type="button" onClick={() => setShowColorMenu(showColorMenu === 'bg' ? null : 'bg')} className="px-1.5 py-0.5 rounded bg-yellow-200 text-slate-900 text-[11px] font-bold" title="Highlight">ab</button>
                    {showColorMenu === 'bg' && (
                      <div className="absolute left-0 top-full mt-1 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg grid grid-cols-4 gap-1.5 z-50 w-36">
                        {HIGHLIGHT_COLORS.map((c) => (
                          <button key={c} type="button" onClick={() => { exec('hiliteColor', c); setShowColorMenu(null); }} className="w-6 h-5 rounded border border-slate-300" style={{ backgroundColor: c === 'transparent' ? '#ffffff' : c }} />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="relative ml-1">
                    <button type="button" onClick={() => setShowColorMenu(showColorMenu === 'text' ? null : 'text')} className="px-1.5 py-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-xs font-extrabold border-b-2 border-red-600 text-slate-800 dark:text-slate-100" title="Font Color">A</button>
                    {showColorMenu === 'text' && (
                      <div className="absolute left-0 top-full mt-1 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg grid grid-cols-6 gap-1.5 z-50 w-44">
                        {TEXT_COLORS.map((c) => (
                          <button key={c} type="button" onClick={() => { exec('foreColor', c); setShowColorMenu(null); }} className="w-5 h-5 rounded-full border border-slate-300" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-[10px] text-center text-slate-400 mt-1">Font</div>
            </div>

            {/* Group 3: Paragraph (2-row Microsoft Word style) */}
            <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-700 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-0.5">
                  <button type="button" onClick={() => exec('insertUnorderedList')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Bullets"><List className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('insertOrderedList')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Numbering"><ListOrdered className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => insertHtmlAtCursor('<p>☐ Hạng mục công việc...</p>')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Checklist"><CheckSquare className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('outdent')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Decrease Indent"><Outdent className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('indent')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Increase Indent"><Indent className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={sortSelectedParagraphs} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Sort A→Z"><ArrowDownAZ className="w-3.5 h-3.5" /></button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...payload, showFormattingMarks: !payload.showFormattingMarks })}
                    className={`p-1.5 rounded ${payload.showFormattingMarks ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`}
                    title={lang === 'vi' ? 'Hiện/Ẩn ký hiệu định dạng (¶)' : 'Show/Hide Formatting Marks (¶)'}
                  >
                    <Pilcrow className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-0.5">
                  <button type="button" onClick={() => exec('justifyLeft')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Align Left"><AlignLeft className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('justifyCenter')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Center"><AlignCenter className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('justifyRight')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Align Right"><AlignRight className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => exec('justifyFull')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200" title="Justify"><AlignJustify className="w-3.5 h-3.5" /></button>
                  <select
                    aria-label="Line Spacing"
                    value={payload.lineSpacing || 1.65}
                    onChange={(e) => onChange({ ...payload, lineSpacing: Number(e.target.value) })}
                    className="h-6 ml-1 px-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    title={lang === 'vi' ? 'Giãn dòng' : 'Line Spacing'}
                  >
                    <option value={1.15}>1.15×</option>
                    <option value={1.35}>1.35×</option>
                    <option value={1.65}>1.65×</option>
                    <option value={2}>2.0×</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowParagraphModal(true)}
                    className="ml-1 px-1.5 h-6 rounded border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[11px] font-semibold flex items-center gap-1 hover:bg-blue-100"
                    title={lang === 'vi' ? 'Hộp thoại Đoạn văn & Tab chấm ... (Paragraph & Tabs)' : 'Paragraph & Tab Stops'}
                  >
                    <Sliders className="w-3 h-3" />
                    <span>Tab ...</span>
                  </button>
                </div>
              </div>
              <div className="text-[10px] text-center text-slate-400 mt-1">Paragraph</div>
            </div>

            {/* Group 4: Visual Styles Gallery (Matches Screenshot!) */}
            <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-700 shrink-0">
              <div className="flex items-center gap-1">
                {[
                  { label: 'Normal', preview: 'AaBbCc', cls: 'text-slate-800 dark:text-slate-200 text-xs', action: () => exec('formatBlock', 'p') },
                  { label: 'Heading 1', preview: 'AaBbCc', cls: 'text-blue-700 dark:text-blue-400 text-sm font-bold', action: () => exec('formatBlock', 'h1') },
                  { label: 'Heading 2', preview: 'AaBbCc', cls: 'text-blue-600 dark:text-blue-300 text-xs font-semibold', action: () => exec('formatBlock', 'h2') },
                  { label: 'Emphasis', preview: 'AaBbCc', cls: 'text-slate-700 dark:text-slate-300 text-xs italic', action: () => exec('italic') },
                  { label: 'Strong', preview: 'AaBbCc', cls: 'text-slate-900 dark:text-white text-xs font-extrabold', action: () => exec('bold') },
                  { label: 'Quote', preview: '“AaBb”', cls: 'text-slate-500 text-xs italic', action: () => exec('formatBlock', 'blockquote') },
                ].map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={st.action}
                    className="flex flex-col items-center justify-center px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 min-w-[66px]"
                  >
                    <span className={st.cls}>{st.preview}</span>
                    <span className="text-[10px] text-slate-500 mt-0.5">{st.label}</span>
                  </button>
                ))}
              </div>
              <div className="text-[10px] text-center text-slate-400 mt-1">Styles</div>
            </div>

            {/* Group 5: Editing & AutoCorrect */}
            <div className="flex flex-col justify-between shrink-0">
              <div className="flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={() => setShowFindReplace((v) => !v)}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5 text-blue-600" />
                  <span>{lang === 'vi' ? 'Tìm & Thay thế' : 'Find & Replace'}</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => exec('selectAll')}
                    className="flex items-center gap-1 px-2 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    <Square className="w-3 h-3 text-slate-500" />
                    <span>{lang === 'vi' ? 'Chọn hết' : 'Select All'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAutoCorrectModal(true)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 text-xs font-semibold whitespace-nowrap"
                    title="Gõ tắt AutoCorrect (VD: /chxh + Space)"
                  >
                    <Zap className="w-3 h-3" />
                    <span>Gõ tắt</span>
                  </button>
                </div>
              </div>
              <div className="text-[10px] text-center text-slate-400 mt-1">Editing</div>
            </div>
          </>
        )}

        {ribbonTab === 'insert' && (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            {/* Create Floating Textbox & Shapes */}
            <button
              type="button"
              onClick={() => insertTextbox('rect')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <TypeIcon className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Textbox' : 'Textbox'}</span>
            </button>

            <button
              type="button"
              onClick={() => insertTextbox('callout')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-medium whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Hình khối' : 'Shape'}</span>
            </button>

            {/* Insert Floating Image with 8 Handles */}
            <label className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap">
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Ảnh 8 Handle' : 'Float Image'}</span>
              <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, true)} className="hidden" />
            </label>

            <label className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap">
              <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Ảnh trong dòng' : 'Inline Img'}</span>
              <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, false)} className="hidden" />
            </label>

            {/* Digital Hand Signature & Official Red Stamp */}
            <button
              type="button"
              onClick={() => setShowSignStampModal(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 hover:bg-red-100 text-xs font-semibold whitespace-nowrap"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Ký tay & Mộc' : 'Sign & Stamp'}</span>
            </button>

            {/* 8x8 Table Picker */}
            <div className="relative">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setShowTablePicker((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap ${
                  showTablePicker
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 hover:bg-blue-50 text-slate-800 dark:text-slate-100'
                }`}
              >
                <Table className="w-3.5 h-3.5 text-blue-600" />
                <span>{lang === 'vi' ? 'Chèn Bảng' : 'Table'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {showTablePicker && (
                <div className="absolute left-0 top-full mt-1.5 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-50 w-60">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                    <span>{lang === 'vi' ? `Chèn bảng ${tableHover.r} × ${tableHover.c}` : `Table ${tableHover.r} × ${tableHover.c}`}</span>
                    <button type="button" onClick={() => setShowTablePicker(false)} className="text-slate-400 hover:text-slate-700">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-8 gap-1 mb-2.5">
                    {Array.from({ length: 64 }, (_, idx) => {
                      const r = Math.floor(idx / 8) + 1;
                      const c = (idx % 8) + 1;
                      const active = r <= tableHover.r && c <= tableHover.c;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseEnter={() => setTableHover({ r, c })}
                          onClick={() => insertTable(r, c)}
                          className={`w-5 h-5 rounded-xs border transition-colors ${
                            active ? 'bg-blue-500 border-blue-600' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {[
                      { r: 3, c: 3 },
                      { r: 4, c: 4 },
                      { r: 5, c: 5 },
                    ].map((p) => (
                      <button
                        key={`${p.r}x${p.c}`}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => insertTable(p.r, p.c)}
                        className="flex-1 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                      >
                        {p.r}×{p.c}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative shrink-0">
              <button type="button" onClick={() => setShowLinkPopover((v) => !v)} className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                <Link2 className="w-3.5 h-3.5" />
                <span>Link</span>
              </button>
              {showLinkPopover && (
                <div className="absolute left-0 top-full mt-1 p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-50 flex items-center gap-2 w-72">
                  <input type="url" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} className="flex-1 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  <button type="button" onClick={() => { if (linkUrl.trim()) exec('createLink', linkUrl.trim()); setShowLinkPopover(false); }} className="px-2.5 py-1.5 text-xs font-medium bg-blue-600 text-white rounded">OK</button>
                </div>
              )}
            </div>

            <button type="button" onClick={() => insertHtmlAtCursor('<div class="word-page-break"></div><p></p>')} className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <SeparatorHorizontal className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Ngắt trang' : 'Page Break'}</span>
            </button>

            <button type="button" onClick={insertVietnameseDate} className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <Calendar className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Ngày' : 'Date'}</span>
            </button>

            <div className="relative shrink-0">
              <button type="button" onClick={() => setShowSymbols((v) => !v)} className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                <span className="font-serif font-bold">Ω</span>
                <span>{lang === 'vi' ? 'Ký hiệu' : 'Symbols'}</span>
              </button>
              {showSymbols && (
                <div className="absolute left-0 top-full mt-1 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg grid grid-cols-5 gap-1 z-50 w-48">
                  {SPECIAL_SYMBOLS.map((sym) => (
                    <button key={sym} type="button" onClick={() => { exec('insertText', sym); setShowSymbols(false); }} className="h-8 rounded hover:bg-blue-50 dark:hover:bg-slate-800 text-sm font-medium">{sym}</button>
                  ))}
                </div>
              )}
            </div>

            <button type="button" onClick={() => setSmartArtChartTab('smartart')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0">
              <Network className="w-3.5 h-3.5" />
              <span>SmartArt Pro</span>
            </button>

            <button type="button" onClick={() => setSmartArtChartTab('chart')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Biểu đồ Word</span>
            </button>

            <button type="button" onClick={() => setShowSmartArtModal(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-semibold whitespace-nowrap shrink-0">
              <GitBranch className="w-3.5 h-3.5" />
              <span>Sơ đồ & QR</span>
            </button>

            <button type="button" onClick={() => setShowExcelLinkModal(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-semibold whitespace-nowrap shrink-0">
              <Table2 className="w-3.5 h-3.5" />
              <span>Bảng Excel sống</span>
            </button>

            <button type="button" onClick={() => insertHtmlAtCursor('<div class="word-section-break"></div><p></p>')} className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 hover:bg-blue-50 text-xs font-medium whitespace-nowrap shrink-0">
              <SeparatorHorizontal className="w-3.5 h-3.5 text-blue-600" />
              <span>Ngắt phần</span>
            </button>

            <button type="button" onClick={() => insertHtmlAtCursor('<div class="word-landscape-section" data-section-orientation="landscape"><h3>PHỤ LỤC BẢNG BIỂU KHỔ NGANG (LANDSCAPE BAND)</h3><p>Nhập hoặc dán bảng số liệu nhiều cột tại đây...</p></div><p></p>')} className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap shrink-0">
              <span>Khối Khổ Ngang</span>
            </button>

            <button type="button" onClick={applyDropCap} className="px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-serif font-bold whitespace-nowrap shrink-0" title="Drop Cap (Chữ cái lớn đầu đoạn)">
              Drop Cap
            </button>

            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  applyNd30Template(e.target.value);
                  e.target.value = '';
                }
              }}
              className="h-8 px-2 text-xs font-semibold rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 shrink-0"
            >
              <option value="" disabled>Mẫu NĐ 30/2020...</option>
              <option value="nd30_congvan">Công văn hành chính</option>
              <option value="nd30_quyetdinh">Quyết định Bổ nhiệm</option>
              <option value="nd30_totrinh">Tờ trình Ngân sách</option>
              <option value="hd_kinhte">Hợp đồng Kinh tế</option>
            </select>

            <button type="button" onClick={insertVnOfficialHeader} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold whitespace-nowrap shrink-0">
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Quốc hiệu</span>
            </button>

            <button type="button" onClick={insertSignatureBlock} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold whitespace-nowrap shrink-0">
              <Stamp className="w-3.5 h-3.5" />
              <span>Khối chữ ký</span>
            </button>

            <button type="button" onClick={() => setShowCoverPageModal(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold whitespace-nowrap shrink-0">
              <LayoutTemplate className="w-3.5 h-3.5" />
              <span>Trang bìa (6 mẫu)</span>
            </button>

            <button type="button" onClick={() => setShowEquationModal(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 hover:bg-violet-100 text-xs font-semibold whitespace-nowrap shrink-0">
              <Sigma className="w-3.5 h-3.5" />
              <span>Công thức Toán</span>
            </button>

            <button type="button" onClick={() => setShowQuickPartsModal(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-semibold whitespace-nowrap shrink-0">
              <Puzzle className="w-3.5 h-3.5" />
              <span>Quick Parts</span>
            </button>

            <button type="button" onClick={() => setShowTextToTableModal(true)} className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap shrink-0">
              <Table2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Chữ → Bảng</span>
            </button>

            <button type="button" onClick={() => insertHtmlAtCursor('<pre><code>// Code\n</code></pre><p></p>')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0" title="Code Block">
              <Code2 className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => exec('insertHorizontalRule')} className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0" title="Horizontal Line">
              <Minus className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {ribbonTab === 'design' && (
          <div className="flex flex-wrap items-center gap-2 w-full">
            {/* 1-Click Document Themes & Style Sets */}
            <div className="flex flex-wrap items-center gap-1.5 pr-2.5 border-r border-slate-200 dark:border-slate-700">
              <span className="text-[11px] font-bold text-slate-500 mr-0.5">Chủ đề 1-Click:</span>
              {(
                [
                  { id: 'default', label: 'Mặc định', swatch: '#2563eb' },
                  { id: 'nd30_official', label: 'Hành chính NĐ 30', swatch: '#0f172a' },
                  { id: 'corporate_blue', label: 'Doanh nghiệp Xanh', swatch: '#1d4ed8' },
                  { id: 'academic_thesis', label: 'Luận văn Học thuật', swatch: '#7c2d12' },
                  { id: 'modern_minimal', label: 'Hiện đại Tối giản', swatch: '#059669' },
                ] as const
              ).map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => applyDocumentTheme(th.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
                    (payload.documentTheme || 'default') === th.id
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: th.swatch }} />
                  <span>{th.label}</span>
                </button>
              ))}
            </div>

            <select
              value={payload.pageColor || 'white'}
              onChange={(e) => onChange({ ...payload, pageColor: e.target.value as WordPayload['pageColor'] })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="white">{lang === 'vi' ? 'Nền giấy Trắng' : 'White Page'}</option>
              <option value="ivory">{lang === 'vi' ? 'Nền Kem đọc sách' : 'Warm Ivory'}</option>
              <option value="sky">{lang === 'vi' ? 'Nền Xanh dịu mắt' : 'Soft Blue'}</option>
              <option value="dark">{lang === 'vi' ? 'Nền Tối ban đêm' : 'Dark Mode'}</option>
            </select>

            <select
              value={payload.pageBorder || 'none'}
              onChange={(e) => onChange({ ...payload, pageBorder: e.target.value as WordPayload['pageBorder'] })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="none">{lang === 'vi' ? 'Không viền trang' : 'No Page Border'}</option>
              <option value="thin">{lang === 'vi' ? 'Viền đơn trang trọng' : 'Single Border'}</option>
              <option value="double">{lang === 'vi' ? 'Viền đôi (Bằng khen / Công văn)' : 'Double Certificate Border'}</option>
              <option value="shadow">{lang === 'vi' ? 'Viền nổi bóng đổ' : 'Shadow Box'}</option>
            </select>

            <input
              value={payload.watermarkText || ''}
              onChange={(e) => onChange({ ...payload, watermarkText: e.target.value })}
              placeholder={lang === 'vi' ? 'Chữ chìm Watermark (VD: BẢN NHÁP / MẬT)...' : 'Watermark text...'}
              className="h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-56 max-w-full"
            />
          </div>
        )}

        {ribbonTab === 'layout' && (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            <select
              value={payload.pageSize}
              onChange={(e) => onChange({ ...payload, pageSize: e.target.value as WordPayload['pageSize'] })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="A4">Khổ A4</option>
              <option value="Letter">US Letter</option>
              <option value="A5">Khổ A5</option>
            </select>

            <select
              value={payload.orientation || 'portrait'}
              onChange={(e) => onChange({ ...payload, orientation: e.target.value as 'portrait' | 'landscape' })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="portrait">{lang === 'vi' ? 'Khổ Dọc' : 'Portrait'}</option>
              <option value="landscape">{lang === 'vi' ? 'Khổ Ngang' : 'Landscape'}</option>
            </select>

            <select
              value={payload.margins}
              onChange={(e) => {
                const m = e.target.value as WordPayload['margins'];
                const nextCm: WordCustomMargins =
                  m === 'vn_official'
                    ? { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 }
                    : m === 'narrow'
                    ? { top: 1.27, bottom: 1.27, left: 1.27, right: 1.27 }
                    : m === 'wide'
                    ? { top: 2.54, bottom: 2.54, left: 4.5, right: 4.5 }
                    : m === 'custom'
                    ? marginsCm
                    : { top: 2.54, bottom: 2.54, left: 2.54, right: 2.54 };
                onChange({ ...payload, margins: m, customMargins: nextCm });
              }}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="normal">{lang === 'vi' ? 'Lề chuẩn (2.54cm)' : 'Normal'}</option>
              <option value="vn_official">{lang === 'vi' ? 'Hành chính NĐ 30 (Tr:3cm)' : 'VN Official'}</option>
              <option value="narrow">{lang === 'vi' ? 'Lề hẹp (1.27cm)' : 'Narrow'}</option>
              <option value="wide">{lang === 'vi' ? 'Lề rộng' : 'Wide'}</option>
              <option value="custom">{lang === 'vi' ? 'Lề tùy chỉnh' : 'Custom'}</option>
            </select>

            {/* Live 4-side Margin Spinners (cm) — wide enough to never clip 2.54 */}
            <div className="flex flex-wrap items-center gap-1.5 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]">
              {(
                [
                  { k: 'top', lbl: 'T' },
                  { k: 'bottom', lbl: 'D' },
                  { k: 'left', lbl: 'Tr' },
                  { k: 'right', lbl: 'Ph' },
                ] as const
              ).map((m) => (
                <label key={m.k} className="flex items-center gap-1" title={`Lề ${m.lbl} (cm)`}>
                  <span className="text-slate-500 font-semibold">{m.lbl}:</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.5}
                    max={6}
                    value={marginsCm[m.k]}
                    onChange={(e) => {
                      const val = Math.max(0.5, Math.min(6, Number(e.target.value) || 0.5));
                      onChange({
                        ...payload,
                        margins: 'custom',
                        customMargins: { ...marginsCm, [m.k]: val },
                      });
                    }}
                    className="w-14 px-1.5 py-0.5 font-mono text-[11px] text-center rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                </label>
              ))}
              <span className="text-slate-400 font-medium">cm</span>
            </div>

            <div className="flex items-center gap-0.5 border border-slate-200 dark:border-slate-700 rounded-md px-1.5 h-8 bg-white dark:bg-slate-800">
              <Columns3 className="w-3.5 h-3.5 text-slate-500 mr-0.5" />
              {([1, 2, 3] as const).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => onChange({ ...payload, columns: col })}
                  className={`px-1.5 py-0.5 text-xs rounded ${
                    (payload.columns || 1) === col ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {col} {lang === 'vi' ? 'cột' : 'col'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onChange({ ...payload, showRuler: !(payload.showRuler ?? true) })}
              className={`flex items-center gap-1 px-2 h-8 rounded-md text-xs font-medium ${
                (payload.showRuler ?? true) ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' : 'text-slate-600 bg-white border border-slate-200'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Thước cm' : 'Ruler'}</span>
            </button>

            <label className="flex items-center gap-1 px-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={Boolean(payload.differentFirstPage)}
                onChange={(e) => onChange({ ...payload, differentFirstPage: e.target.checked })}
                className="accent-blue-600"
              />
              <span>Trang bìa khác</span>
            </label>

            <input
              value={payload.headerText || ''}
              onChange={(e) => onChange({ ...payload, headerText: e.target.value })}
              placeholder="Header đầu trang..."
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-36"
            />
            <input
              value={payload.footerText || ''}
              onChange={(e) => onChange({ ...payload, footerText: e.target.value })}
              placeholder="Footer chân trang..."
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-36"
            />

            <button
              type="button"
              onClick={() => onChange({ ...payload, showLineNumbers: !payload.showLineNumbers })}
              className={`flex items-center gap-1 px-2 h-8 rounded-md text-xs font-medium ${
                payload.showLineNumbers ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' : 'text-slate-600 bg-white border border-slate-200 dark:bg-slate-800 dark:border-slate-700'
              }`}
            >
              <Hash className="w-3.5 h-3.5" />
              <span>Số dòng pháp lý</span>
            </button>

            <select
              value={payload.headingNumbering || 'none'}
              onChange={(e) => applyHeadingNumbering(e.target.value as 'none' | 'decimal' | 'roman' | 'vn_legal')}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              title="Đánh số đề mục tự động đa cấp H1-H3"
            >
              <option value="none">Đánh số đề mục: Tắt</option>
              <option value="decimal">Đa cấp: 1. / 1.1. / 1.1.1.</option>
              <option value="roman">La Mã: I. / A. / 1.</option>
              <option value="vn_legal">Pháp lý VN: CHƯƠNG I / Điều 1.</option>
            </select>

            <select
              value={payload.pageNumberFormat || 'page_of_total'}
              onChange={(e) => onChange({ ...payload, showPageNumbers: true, pageNumberFormat: e.target.value as WordPageNumberFormat })}
              className="h-8 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              title="Định dạng đánh số trang"
            >
              <option value="page_of_total">Số trang: Trang 1 / N</option>
              <option value="arabic">Số trang: 1, 2, 3</option>
              <option value="roman_lower">Số trang: i, ii, iii</option>
              <option value="roman_upper">Số trang: I, II, III</option>
            </select>

            <label className="flex items-center gap-1 px-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] whitespace-nowrap">
              <span className="text-slate-500">Bắt đầu từ:</span>
              <input
                type="number"
                min={1}
                max={999}
                value={payload.pageNumberStartAt || 1}
                onChange={(e) => onChange({ ...payload, pageNumberStartAt: Math.max(1, Number(e.target.value) || 1) })}
                className="w-12 px-1 py-0.5 text-center font-mono rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              />
            </label>

            <button
              type="button"
              onClick={() => setShowParagraphModal(true)}
              className="flex items-center gap-1 px-2.5 h-8 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold whitespace-nowrap"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Đoạn văn & Tab ...</span>
            </button>

            {(payload.liveExcelLinks?.length || 0) > 0 && (
              <button
                type="button"
                onClick={syncLiveExcelLinks}
                className="flex items-center gap-1 px-2.5 h-8 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Đồng bộ Excel sống</span>
              </button>
            )}
          </div>
        )}

        {ribbonTab === 'references' && (
          <div className="flex flex-wrap items-center gap-2 w-full">
            <button
              type="button"
              onClick={insertAutoTableOfContents}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <ListTree className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Chèn Mục lục tự động' : 'Insert Table of Contents'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCaptionModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-semibold whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Chú thích Hình/Bảng & Danh mục' : 'Captions & Figure Lists'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCrossRefModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Link2 className="w-4 h-4" />
              <span>Tham chiếu chéo · Index · Endnotes</span>
            </button>
            <button
              type="button"
              onClick={insertFootnote}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
            >
              <BookMarked className="w-4 h-4 text-blue-600" />
              <span>{lang === 'vi' ? 'Chèn Footnote' : 'Insert Footnote'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowOutline((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium whitespace-nowrap"
            >
              <ListTree className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Điều hướng 3-in-1' : '3-in-1 Navigation Pane'}</span>
            </button>
          </div>
        )}

        {ribbonTab === 'mailings' && (
          <div className="flex flex-wrap items-center gap-2 w-full">
            <button
              type="button"
              onClick={() => setShowMailMergeModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Mail className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Mở Trộn thư tự động (Từ Excel)' : 'Open Mail Merge Studio'}</span>
            </button>
            {['{{HoTen}}', '{{ChucVu}}', '{{PhongBan}}', '{{Luong}}'].map((tok) => (
              <button
                key={tok}
                type="button"
                onClick={() => exec('insertText', tok)}
                className="px-2.5 py-1.5 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-mono text-xs whitespace-nowrap"
              >
                + {tok}
              </button>
            ))}
          </div>
        )}

        {ribbonTab === 'review' && (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            <button
              type="button"
              onClick={() => setShowTrackDrawer((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                showTrackDrawer || payload.trackChangesEnabled ? 'bg-rose-600 text-white' : 'border border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                Track Changes
                {(payload.trackedChanges?.filter((c) => c.status === 'pending').length || 0) > 0
                  ? ` (${payload.trackedChanges?.filter((c) => c.status === 'pending').length})`
                  : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
            >
              <FileDiff className="w-3.5 h-3.5 text-blue-600" />
              <span>So sánh văn bản</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRedlineModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>AI Rà soát Hợp đồng</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (recordingMacro) {
                  setRecordingMacro(false);
                  notify(`Đã dừng ghi Macro (${macroSteps.length} bước). Bấm "Phát Macro" để dùng!`);
                } else {
                  setMacroSteps([]);
                  setRecordingMacro(true);
                  notify('Đang ghi Macro... Hãy bấm các nút định dạng muốn lặp lại.');
                }
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                recordingMacro ? 'bg-red-600 text-white animate-pulse' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              <CircleDot className="w-3.5 h-3.5 text-red-500" />
              <span>{recordingMacro ? 'Dừng Macro' : 'Ghi Macro'}</span>
            </button>

            {macroSteps.length > 0 && (
              <button
                type="button"
                onClick={replayMacro}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Phát Macro ({macroSteps.length})</span>
              </button>
            )}

            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => setShowVoiceBar((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                showVoiceBar ? 'bg-red-600 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              <Mic className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Nói viết chữ' : 'Voice'}</span>
            </button>

            <button
              type="button"
              onClick={toggleReadAloud}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap ${
                isSpeaking ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{isSpeaking ? (lang === 'vi' ? 'Dừng đọc' : 'Stop') : (lang === 'vi' ? 'Đọc văn bản' : 'Read')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFindReplace((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Tìm & Thay' : 'Find'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const txt = window.getSelection()?.toString().trim() || '';
                setSelectedQuoteText(txt);
                setShowInlineComments((v) => !v);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                showInlineComments ? 'bg-amber-500 text-white' : 'border border-amber-300 bg-amber-50 text-amber-800'
              }`}
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>
                Bình luận @Tag{(payload.inlineComments?.length || 0) > 0 ? ` (${payload.inlineComments?.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowProtectModal(true)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                isDocLocked ? 'bg-rose-600 text-white' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              {isDocLocked ? <Lock className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5 text-rose-600" />}
              <span>{isDocLocked ? 'Đang khóa' : 'Bảo vệ / Mật khẩu'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowWord365Copilot(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Copilot NĐ 30 & Tóm tắt</span>
            </button>

            <button
              type="button"
              onClick={() => setShowInspectorModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 hover:bg-amber-100 text-xs font-semibold whitespace-nowrap"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Kiểm tra chuẩn (Inspector)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAutoCorrectModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>Gõ tắt</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSignStampModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 text-xs font-semibold whitespace-nowrap"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Ký tay & Mộc đỏ</span>
            </button>

            <button
              type="button"
              onClick={() => setShowWordToSlidesModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Presentation className="w-3.5 h-3.5" />
              <span>AI → PowerPoint</span>
            </button>

            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-medium cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5 text-blue-600" />
              <span>{lang === 'vi' ? 'Nhập .DOCX' : 'Import'}</span>
              <input type="file" accept=".docx,.html,.htm,.txt,.md" onChange={handleImportFile} className="hidden" />
            </label>
          </div>
        )}

        {ribbonTab === 'view' && (
          <div className="flex flex-wrap items-center gap-2 w-full">
            <button
              type="button"
              onClick={() => setShowImmersiveReader(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Focus className="w-3.5 h-3.5" />
              <span>Đọc tập trung (Focus Mode)</span>
            </button>

            <button
              type="button"
              onClick={() => setSplitView((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                splitView ? 'bg-indigo-600 text-white' : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              <SplitSquareVertical className="w-3.5 h-3.5" />
              <span>{splitView ? 'Tắt Chia đôi màn hình' : 'Chia đôi màn hình (Split)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOutline((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                showOutline ? 'bg-blue-100 text-blue-700 border border-blue-300' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
              <span>Thanh Điều hướng 3-in-1</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVersionHistory(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 text-xs font-semibold whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" />
              <span>Lịch sử Phiên bản ({(payload.localVersions?.length || 0) + versions.length})</span>
            </button>

            <button
              type="button"
              onClick={() => onChange({ ...payload, showFormattingMarks: !payload.showFormattingMarks })}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                payload.showFormattingMarks ? 'bg-blue-600 text-white' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              <Pilcrow className="w-3.5 h-3.5" />
              <span>Ký tự ẩn ¶</span>
            </button>

            <button
              type="button"
              onClick={() => onChange({ ...payload, showRuler: !(payload.showRuler ?? true) })}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                (payload.showRuler ?? true) ? 'bg-blue-100 text-blue-700' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>Thước cm</span>
            </button>

            <button
              type="button"
              onClick={() => onChange({ ...payload, showLineNumbers: !payload.showLineNumbers })}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                payload.showLineNumbers ? 'bg-blue-100 text-blue-700' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              <Hash className="w-3.5 h-3.5" />
              <span>Số dòng</span>
            </button>

            <div className="flex items-center gap-1 ml-auto">
              {[75, 100, 125].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => onChange({ ...payload, zoom: z })}
                  className={`px-2 py-1 rounded text-xs font-mono ${
                    (payload.zoom || 100) === z ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {z}%
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Document Protection Lock Banner */}
      {isDocLocked && (
        <div className="no-print px-4 py-2 bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            <span>
              Tài liệu đang được bảo vệ ({payload.protection?.mode === 'readonly' ? 'Chỉ xem - Read-Only' : 'Chỉ cho phép Bình luận'}).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowProtectModal(true)}
            className="px-3 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold"
          >
            Mở khóa chỉnh sửa
          </button>
        </div>
      )}

      {/* Live Voice-to-Text Dictation Bar */}
      {showVoiceBar && (
        <VoiceDictationBar
          lang={lang}
          onInsertText={(text) => exec('insertText', text)}
          onClose={() => setShowVoiceBar(false)}
        />
      )}

      {/* Inline Image Alignment & Resize Bar (when user clicks any inline image) */}
      {selectedInlineImgMeta && (
        <div className="no-print px-4 py-1.5 bg-slate-900 text-white border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-blue-300">
              {lang === 'vi' ? 'Chỉnh sửa hình ảnh:' : 'Image Format:'}
            </span>
            <label className="flex items-center gap-1.5">
              <span>{selectedInlineImgMeta.widthPct}%</span>
              <input
                type="range"
                min={15}
                max={100}
                value={selectedInlineImgMeta.widthPct}
                onChange={(e) => updateInlineImg({ widthPct: Number(e.target.value) })}
                className="w-28 accent-blue-500"
              />
            </label>
            {[25, 50, 75, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => updateInlineImg({ widthPct: pct })}
                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 font-mono text-[11px]"
              >
                {pct}%
              </button>
            ))}
            <div className="w-px h-4 bg-slate-700 mx-1" />
            <button type="button" onClick={() => updateInlineImg({ align: 'left' })} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Trái</button>
            <button type="button" onClick={() => updateInlineImg({ align: 'center' })} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Giữa</button>
            <button type="button" onClick={() => updateInlineImg({ align: 'right' })} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Phải</button>
            <button type="button" onClick={() => updateInlineImg({ align: 'wrap-left' })} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Chữ ôm phải</button>
            <button type="button" onClick={() => updateInlineImg({ align: 'wrap-right' })} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Chữ ôm trái</button>
            <button type="button" onClick={() => updateInlineImg({ rounded: true, shadow: true })} className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700">Khung bóng</button>
            <button type="button" onClick={() => updateInlineImg({ remove: true })} className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700">Xóa ảnh</button>
          </div>
          <button type="button" onClick={() => setSelectedInlineImgMeta(null)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Microsoft Word Contextual Table Design & Layout Bar (Editable Table Controls) */}
      {inTableCell && (
        <div className="no-print px-4 py-2 bg-slate-900 text-white border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-blue-300 mr-1">
              {lang === 'vi' ? 'Thiết kế & Sửa Bảng:' : 'Table Tools:'}
            </span>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('addRowAbove')} className="px-2 py-0.5 rounded bg-blue-700 hover:bg-blue-600 font-medium">+ Hàng trên</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('addRowBelow')} className="px-2 py-0.5 rounded bg-blue-700 hover:bg-blue-600 font-medium">+ Hàng dưới</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('addColLeft')} className="px-2 py-0.5 rounded bg-blue-700 hover:bg-blue-600 font-medium">+ Cột trái</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('addColRight')} className="px-2 py-0.5 rounded bg-blue-700 hover:bg-blue-600 font-medium">+ Cột phải</button>
            <span className="text-slate-600">|</span>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('mergeRight')} className="px-2 py-0.5 rounded bg-indigo-700 hover:bg-indigo-600">Gộp phải</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('mergeDown')} className="px-2 py-0.5 rounded bg-indigo-700 hover:bg-indigo-600">Gộp dưới</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('splitCell')} className="px-2 py-0.5 rounded bg-indigo-700 hover:bg-indigo-600">Tách ô</button>
            <span className="text-slate-600">|</span>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('formulaSum')} className="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 font-mono text-[11px]">=SUM</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('formulaAvg')} className="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 font-mono text-[11px]">=AVG</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('sortAsc')} className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600">A→Z</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('sortDesc')} className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600">Z→A</button>
            <span className="text-slate-600">|</span>
            <div className="flex items-center gap-1" title="Màu nền ô">
              {['#ffffff', '#eff6ff', '#ecfdf5', '#fef3c7', '#fee2e2', '#1d4ed8'].map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => styleActiveTable({ cellBg: bg })}
                  className="w-4 h-4 rounded-xs border border-slate-500"
                  style={{ backgroundColor: bg }}
                />
              ))}
            </div>
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) styleActiveTable({ theme: e.target.value as 'office_blue' | 'finance_green' | 'dark_slate' | 'zebra' });
                e.target.value = '';
              }}
              className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px]"
            >
              <option value="" disabled>Mẫu màu bảng...</option>
              <option value="office_blue">Xanh Office</option>
              <option value="finance_green">Xanh Tài chính</option>
              <option value="dark_slate">Đen Sang trọng</option>
              <option value="zebra">Sọc Xám Tối giản</option>
            </select>
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) styleActiveTable({ borderMode: e.target.value as 'all' | 'horizontal' | 'none' | 'thick' });
                e.target.value = '';
              }}
              className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px]"
            >
              <option value="" disabled>Viền...</option>
              <option value="all">Đủ khung</option>
              <option value="horizontal">Chỉ gạch ngang</option>
              <option value="thick">Viền đậm</option>
              <option value="none">Không viền</option>
            </select>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => styleActiveTable({ cellAlign: 'left' })} className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Trái</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => styleActiveTable({ cellAlign: 'center' })} className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Giữa</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => styleActiveTable({ cellAlign: 'right' })} className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Phải</button>
            <span className="text-slate-600">|</span>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('tableToText')} className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600">Bảng → Chữ</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('delRow')} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-rose-300">Xóa hàng</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('delCol')} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-rose-300">Xóa cột</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => mutateActiveTable('delTable')} className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 font-semibold">Xóa bảng</button>
          </div>
          <button type="button" onClick={() => highlightActiveTableCell(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Find & Replace Bar */}
      {showFindReplace && (
        <div className="no-print px-4 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder={lang === 'vi' ? 'Tìm kiếm...' : 'Find...'}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-44"
          />
          {findText && <span className="text-[11px] font-mono text-blue-600">{findMatchCount} kết quả</span>}
          <input
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder={lang === 'vi' ? 'Thay thế bằng...' : 'Replace with...'}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-44"
          />
          <button type="button" onClick={handleReplaceAll} className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-medium">
            {lang === 'vi' ? 'Thay tất cả' : 'Replace All'}
          </button>
          <button type="button" onClick={() => setShowFindReplace(false)} className="ml-auto p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Workspace Body: 3-in-1 Navigation Pane + Split/Paginated Canvas + AI Panel */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {showOutline && (
          <Word365NavigationPane
            lang={lang}
            html={payload.html}
            outline={headings.map((h) => ({ text: h.text, tag: `H${h.level}`, idx: h.idx }))}
            onJumpToHeading={scrollToHeading}
            onMoveHeadingSection={moveHeadingSection}
            onJumpToTextMatch={jumpToTextMatch}
            onScrollToPercent={(pct) => {
              const scroller = paperScrollRef.current;
              if (scroller) {
                scroller.scrollTo({
                  top: pct * Math.max(0, scroller.scrollHeight - scroller.clientHeight),
                  behavior: 'smooth',
                });
              }
            }}
            onClose={() => setShowOutline(false)}
          />
        )}

        {/* Center Document Area (Supports Microsoft Word Vertical Split View) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {splitView && (
            <div className="no-print h-56 shrink-0 border-b-2 border-blue-500 bg-slate-50 dark:bg-slate-950 flex flex-col overflow-hidden">
              <div className="px-4 py-1 bg-blue-600 text-white text-[11px] font-semibold flex items-center justify-between shrink-0">
                <span className="flex items-center gap-1.5">
                  <SplitSquareVertical className="w-3.5 h-3.5" />
                  Khung đối chiếu trên (Split View — Cuộn độc lập để đối chiếu khi soạn bên dưới)
                </span>
                <button type="button" onClick={() => setSplitView(false)} className="hover:underline">
                  Đóng Split
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-6 py-4">
                <div
                  className={`word-editor-canvas word-theme-${payload.documentTheme || 'default'} mx-auto ${maxWClass} bg-white dark:bg-slate-900 p-6 rounded border border-slate-200 dark:border-slate-800 text-[13px]`}
                  style={{ fontFamily: resolveFontCss(payload.fontFamily), lineHeight: payload.lineSpacing || 1.5 }}
                  dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(payload.html) }}
                />
              </div>
            </div>
          )}

          {/* Paginated Word Paper */}
          <div
            ref={paperScrollRef}
            className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8"
            onMouseDown={() => setSelectedObjId(null)}
          >
            {/* Interactive Draggable Centimeter Ruler (Left/Right Margins & First-Line Indent) */}
            {(payload.showRuler ?? true) && (
              <WordInteractiveRuler
                widthPx={pageWidthPx}
                widthCm={pageWidthCm}
                marginsCm={marginsCm}
                firstLineIndentCm={payload.firstLineIndentCm || 0}
                lang={lang}
                onChangeMargins={(nextCm) => onChange({ ...payload, margins: 'custom', customMargins: nextCm })}
                onChangeFirstLineIndent={(cm) => onChange({ ...payload, firstLineIndentCm: cm })}
              />
            )}

            <div
              ref={pagePaperRef}
              className={`print-only-page relative mx-auto ${maxWClass} min-h-[1040px] ${pageBgClass} ${pageBorderClass} transition-transform origin-top`}
              style={{
                transform: `scale(${(payload.zoom || 100) / 100})`,
                fontFamily: resolveFontCss(payload.fontFamily),
              }}
            >
              {/* Watermark */}
              {(confidential || payload.watermarkText) && (
                <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0">
                  <span className="text-5xl sm:text-6xl font-extrabold tracking-widest text-slate-300/35 dark:text-slate-700/35 -rotate-30 uppercase text-center px-6">
                    {payload.watermarkText || (lang === 'vi' ? 'TÀI LIỆU MẬT' : 'CONFIDENTIAL')}
                  </span>
                </div>
              )}

              {/* Header (hidden on page 1 when Different First Page is active) */}
              {payload.headerText && !payload.differentFirstPage && (
                <div className="px-12 pt-5 pb-2 text-[11px] text-slate-400 border-b border-dashed border-slate-200 dark:border-slate-800 flex justify-between">
                  <span>{payload.headerText}</span>
                  <span>{title}</span>
                </div>
              )}

              {/* Legal Margin Line Numbers Gutter (A9) */}
              {payload.showLineNumbers && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute left-2 top-20 bottom-12 w-7 flex flex-col text-right pr-1.5 font-mono text-[10px] text-slate-400/80 border-r border-slate-200/70 dark:border-slate-800 overflow-hidden z-10"
                  style={{ lineHeight: `${Math.round(15 * (payload.lineSpacing || 1.65))}px` }}
                >
                  {Array.from({ length: 42 }, (_, idx) => (
                    <div key={idx}>{idx + 1}</div>
                  ))}
                </div>
              )}

              {/* Interactive Rich Text Canvas with True Centimeter Margins & 1-Click Theme */}
              <div
                ref={editorRef}
                contentEditable={!isDocLocked}
                suppressContentEditableWarning
                onInput={() => syncFromDom()}
                onClick={handleCanvasClick}
                onKeyDown={handleCanvasKeyDown}
                onMouseUp={() => {
                  saveSelection();
                  handleCanvasMouseUp();
                }}
                onBlur={saveSelection}
                onKeyUp={() => {
                  saveSelection();
                  onLocationChange?.(lang === 'vi' ? 'Đang soạn thảo Word' : 'Editing Word');
                }}
                style={{
                  lineHeight: payload.lineSpacing || 1.65,
                  columnCount: payload.columns || 1,
                  columnGap: '2rem',
                  paddingTop: `${Math.round(marginsCm.top * CM_TO_PX)}px`,
                  paddingBottom: `${Math.round(marginsCm.bottom * CM_TO_PX)}px`,
                  paddingLeft: `${Math.round((marginsCm.left + (payload.hangingIndentCm || 0)) * CM_TO_PX)}px`,
                  paddingRight: `${Math.round(marginsCm.right * CM_TO_PX)}px`,
                  textIndent: payload.hangingIndentCm
                    ? `-${Math.round(payload.hangingIndentCm * CM_TO_PX)}px`
                    : payload.firstLineIndentCm
                    ? `${Math.round(payload.firstLineIndentCm * CM_TO_PX)}px`
                    : undefined,
                }}
                className={`word-editor-canvas word-theme-${payload.documentTheme || 'default'} ${
                  payload.showFormattingMarks ? 'show-formatting-marks' : ''
                } relative z-10 min-h-[960px] text-[15px]`}
              />

              {/* Floating Interactive Objects Layer (Textboxes, Resizable Images, Signatures, Stamps) */}
              <WordFloatingLayer
                objects={objects}
                selectedId={selectedObjId}
                pageWidthPx={pageWidthPx}
                lang={lang}
                onSelect={setSelectedObjId}
                onUpdate={updateFloatingObject}
                onDuplicate={duplicateFloatingObject}
                onDelete={deleteFloatingObject}
              />

              {/* Footer */}
              {(payload.footerText || payload.showPageNumbers) && !payload.differentFirstPage && (
                <div className="px-12 pb-5 pt-2 text-[11px] text-slate-400 border-t border-dashed border-slate-200 dark:border-slate-800 flex justify-between">
                  <span>{payload.footerText || 'VinaOffice AI'}</span>
                  {(payload.showPageNumbers ?? true) && (
                    <span>{formatPageNumberDisplay(1, stats.estPages)}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Inline Comments & @Mention Drawer (A3) */}
        {showInlineComments && (
          <InlineCommentsDrawer
            lang={lang}
            comments={payload.inlineComments || []}
            selectedQuote={selectedQuoteText}
            onAddComment={handleAddInlineComment}
            onReply={(cid, replyText) => {
              onChange({
                ...payload,
                inlineComments: (payload.inlineComments || []).map((c) =>
                  c.id === cid
                    ? {
                        ...c,
                        replies: [
                          ...c.replies,
                          { id: `rep_${Date.now()}`, author: lang === 'vi' ? 'Bạn' : 'You', text: replyText, timestamp: Date.now() },
                        ],
                      }
                    : c
                ),
              });
            }}
            onToggleResolve={(cid) => {
              onChange({
                ...payload,
                inlineComments: (payload.inlineComments || []).map((c) =>
                  c.id === cid ? { ...c, resolved: !c.resolved } : c
                ),
              });
            }}
            onDelete={(cid) => {
              const mark = editorRef.current?.querySelector(`mark[data-comment-id="${cid}"]`);
              if (mark) {
                const parent = mark.parentNode;
                while (mark.firstChild) parent?.insertBefore(mark.firstChild, mark);
                mark.remove();
                syncFromDom({ inlineComments: (payload.inlineComments || []).filter((c) => c.id !== cid) });
              } else {
                onChange({ ...payload, inlineComments: (payload.inlineComments || []).filter((c) => c.id !== cid) });
              }
            }}
            onFocusComment={(cid) => {
              const mark = editorRef.current?.querySelector(`mark[data-comment-id="${cid}"]`) as HTMLElement | null;
              if (mark) {
                mark.scrollIntoView({ behavior: 'smooth', block: 'center' });
                mark.style.outline = '2px solid #f59e0b';
                setTimeout(() => {
                  mark.style.outline = '';
                }, 1500);
              }
            }}
            onClose={() => setShowInlineComments(false)}
          />
        )}

        {/* Track Changes Review Drawer */}
        {showTrackDrawer && (
          <TrackChangesDrawer
            lang={lang}
            enabled={Boolean(payload.trackChangesEnabled)}
            changes={payload.trackedChanges || []}
            onToggleEnabled={() => onChange({ ...payload, trackChangesEnabled: !payload.trackChangesEnabled })}
            onAddProposedEdit={(orig, nextTxt, reason) => addTrackedChange(orig, nextTxt, reason)}
            onAccept={handleAcceptTrackedChange}
            onReject={handleRejectTrackedChange}
            onAcceptAll={handleAcceptAllTracked}
            onClose={() => setShowTrackDrawer(false)}
          />
        )}

        {/* Right Gemini Word AI Assistant */}
        {showAiPanel && (
          <aside className="no-print w-full sm:w-88 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 z-20">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t(lang, 'wordAiTitle')}</h3>
              </div>
              <button type="button" onClick={onCloseAiPanel} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'draft', label: t(lang, 'wordDraft') },
                  { id: 'rewrite', label: t(lang, 'wordRewrite') },
                  { id: 'summarize', label: t(lang, 'wordSummarize') },
                  { id: 'expand', label: t(lang, 'wordExpand') },
                  { id: 'translate_en', label: t(lang, 'wordTranslateEn') },
                  { id: 'translate_vi', label: t(lang, 'wordTranslateVi') },
                  { id: 'proofread', label: t(lang, 'wordProofread') },
                ].map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setAiAction(act.id)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-medium text-left border transition-colors ${
                      aiAction === act.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {lang === 'vi' ? 'Ngôn ngữ xuất' : 'Output Language'}
                  </label>
                  <select
                    value={aiLang}
                    onChange={(e) => setAiLang(e.target.value as 'vi' | 'en' | 'bilingual')}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                    <option value="bilingual">Song ngữ VI - EN</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {lang === 'vi' ? 'Văn phong' : 'Tone'}
                  </label>
                  <select
                    value={aiTone}
                    onChange={(e) => setAiTone(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="professional">{lang === 'vi' ? 'Chuyên nghiệp' : 'Professional'}</option>
                    <option value="executive">{lang === 'vi' ? 'Điều hành' : 'Executive'}</option>
                    <option value="legal">{lang === 'vi' ? 'Hành chính - Pháp lý' : 'Legal'}</option>
                    <option value="persuasive">{lang === 'vi' ? 'Thuyết phục' : 'Persuasive'}</option>
                  </select>
                </div>
              </div>

              <textarea
                rows={4}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder={t(lang, 'wordAiPlaceholder')}
                className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <button
                type="button"
                disabled={aiLoading}
                onClick={() => runWordAi()}
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>
                  {aiLoading
                    ? lang === 'vi'
                      ? 'Đang tạo nội dung...'
                      : 'Generating...'
                    : lang === 'vi'
                      ? 'Chạy trợ lý AI'
                      : 'Run AI Assistant'}
                </span>
              </button>

              {aiError && <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs">{aiError}</div>}

              {aiPreviewHtml && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {lang === 'vi' ? 'Bản xem trước từ AI' : 'AI Preview'}
                    </span>
                    <button type="button" onClick={() => setAiPreviewHtml('')} className="text-[11px] text-slate-400">
                      {lang === 'vi' ? 'Xóa' : 'Clear'}
                    </button>
                  </div>
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 max-h-64 overflow-y-auto text-xs word-editor-canvas" dangerouslySetInnerHTML={{ __html: aiPreviewHtml }} />
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => applyAiResult('insert')} className="py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium">
                      {t(lang, 'wordInsertBelow')}
                    </button>
                    <button type="button" onClick={() => applyAiResult('replace')} className="py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium">
                      {t(lang, 'wordReplaceAll')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Microsoft Word 365 Bottom Status Bar */}
      <footer className="no-print h-8 px-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
        <div className="flex items-center gap-3 tabular-nums overflow-x-auto whitespace-nowrap">
          <span>{formatPageNumberDisplay(1, stats.estPages)}</span>
          <span>·</span>
          <span>{stats.words} {lang === 'vi' ? 'từ' : 'words'}</span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">{stats.chars} {lang === 'vi' ? 'ký tự' : 'chars'}</span>
          {objects.length > 0 && (
            <>
              <span>·</span>
              <span className="text-blue-600 dark:text-blue-400 font-medium">
                {objects.length} {lang === 'vi' ? 'đối tượng nổi' : 'objects'}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowOutline((v) => !v)}
            className={`hidden md:flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${showOutline ? 'text-blue-600 font-semibold' : ''}`}
            title="Thanh Điều hướng 3-in-1"
          >
            <ListTree className="w-3 h-3" />
            <span>Điều hướng</span>
          </button>
          <button
            type="button"
            onClick={() => setShowImmersiveReader(true)}
            className="hidden md:flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Đọc tập trung (Focus Mode)"
          >
            <Focus className="w-3 h-3" />
            <span>Focus</span>
          </button>
          <button
            type="button"
            onClick={() => setSplitView((v) => !v)}
            className={`hidden md:flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${splitView ? 'text-indigo-600 font-semibold' : ''}`}
            title="Chia đôi màn hình (Split View)"
          >
            <SplitSquareVertical className="w-3 h-3" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => setShowVersionHistory(true)}
            className="hidden lg:flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Lịch sử Phiên bản"
          >
            <History className="w-3 h-3" />
            <span>Lịch sử</span>
          </button>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
          <span className="hidden sm:inline">{activeFontValue} · {payload.pageSize}</span>
          <button type="button" onClick={() => onChange({ ...payload, zoom: Math.max(70, (payload.zoom || 100) - 10) })} className="p-0.5 hover:text-slate-900"><ZoomOut className="w-3.5 h-3.5" /></button>
          <span className="font-mono tabular-nums w-9 text-center">{payload.zoom || 100}%</span>
          <button type="button" onClick={() => onChange({ ...payload, zoom: Math.min(140, (payload.zoom || 100) + 10) })} className="p-0.5 hover:text-slate-900"><ZoomIn className="w-3.5 h-3.5" /></button>
        </div>
      </footer>

      {/* Pro Modals */}
      {showSignStampModal && (
        <SignatureStampModal
          lang={lang}
          onInsertImage={(dataUrl, kind, w, h) => {
            addFloatingObject({
              kind,
              x: Math.max(40, pageWidthPx - w - 90),
              y: 420,
              w,
              h,
              imageUrl: dataUrl,
            });
            notify(
              kind === 'signature'
                ? lang === 'vi'
                  ? 'Đã chèn chữ ký tay! Kéo để đặt vào vị trí ký.'
                  : 'Inserted signature! Drag to place.'
                : lang === 'vi'
                ? 'Đã đóng dấu mộc lên văn bản! Kéo góc để chỉnh cỡ.'
                : 'Applied stamp! Drag handles to resize.'
            );
          }}
          onClose={() => setShowSignStampModal(false)}
        />
      )}

      {showMailMergeModal && (
        <MailMergeModal
          lang={lang}
          templateHtml={payload.html}
          excelDocs={excelDocs}
          onInsertPlaceholder={(tok) => {
            exec('insertText', tok);
            notify(`Đã chèn trường ${tok}`);
          }}
          onApplyMergedBatch={(combinedHtml) => {
            if (editorRef.current) {
              editorRef.current.innerHTML = sanitizeDocumentHtml(combinedHtml);
              syncFromDom();
              notify(lang === 'vi' ? 'Đã trộn hàng loạt vào trang Word!' : 'Applied merged batch to document!');
            }
          }}
          onExportMergedDocx={async (combinedHtml) => {
            await exportWordToDocx(`${title}_MailMerge`, { ...payload, html: combinedHtml });
            notify(lang === 'vi' ? 'Đã xuất hàng loạt ra tệp .DOCX!' : 'Exported Mail Merge .DOCX!');
          }}
          onClose={() => setShowMailMergeModal(false)}
        />
      )}

      {/* Microsoft Office File Backstage (New, Open, Save, Save As, Print Preview + Live Margins, Export) */}
      {backstageTab && (
        <OfficeBackstageModal
          docType="word"
          title={title}
          lang={lang}
          initialTab={backstageTab}
          allDocs={allDocs}
          printHtml={buildPrintableHtml()}
          printFontCss={resolveFontCss(payload.fontFamily)}
          pageSetup={{
            pageSize: payload.pageSize,
            orientation: payload.orientation || 'portrait',
            marginsPreset: payload.margins,
            customMargins: marginsCm,
            showPageNumbers: payload.showPageNumbers ?? true,
            differentFirstPage: payload.differentFirstPage,
            headerText: payload.headerText,
            footerText: payload.footerText,
          }}
          onUpdatePageSetup={(next) =>
            onChange({
              ...payload,
              pageSize: next.pageSize,
              orientation: next.orientation,
              margins: next.marginsPreset,
              customMargins: next.customMargins,
              differentFirstPage: next.differentFirstPage,
            })
          }
          onNewBlank={(type) => onCreateDoc?.(type)}
          onApplyTemplate={applyNd30Template}
          onOpenDoc={(id) => onOpenDoc?.(id)}
          onImportLocalFile={async (file) => {
            if (!editorRef.current) return;
            const html = file.name.toLowerCase().endsWith('.docx')
              ? await importDocxToHtml(file)
              : await file.text();
            editorRef.current.innerHTML = sanitizeDocumentHtml(html);
            syncFromDom();
            notify(`Đã mở tệp "${file.name}"!`);
          }}
          onSaveNow={() => onSaveNow?.()}
          onSaveAs={(newTitle, folder) => onSaveAs?.(newTitle, folder)}
          onExportFormat={(fmt) => exportDocument(fmt as 'docx' | 'pdf' | 'doc' | 'html' | 'md' | 'txt')}
          onClose={() => setBackstageTab(null)}
        />
      )}

      {showCompareModal && (
        <CompareDocsModal
          lang={lang}
          currentTitle={title}
          currentHtml={payload.html}
          wordDocs={allDocs.filter((d) => d.type === 'word')}
          versions={versions}
          onInsertComparisonReport={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn biên bản so sánh 2 phiên bản!');
          }}
          onClose={() => setShowCompareModal(false)}
        />
      )}

      {showSmartArtModal && (
        <SmartArtQrModal
          lang={lang}
          onInsertFloatingGraphic={(dataUrl, w, h) => {
            addFloatingObject({
              kind: 'image',
              x: 110,
              y: 180,
              w,
              h,
              imageUrl: dataUrl,
              rounded: 8,
              shadow: true,
            });
            notify('Đã chèn Sơ đồ SmartArt / Mã QR có 8 tay nắm kéo thả!');
          }}
          onClose={() => setShowSmartArtModal(false)}
        />
      )}

      {showExcelLinkModal && (
        <LiveExcelLinkModal
          lang={lang}
          excelDocs={excelDocs}
          onInsertLink={(link: WordLiveExcelLink, html: string) => {
            insertHtmlAtCursor(html, {
              liveExcelLinks: [...(payload.liveExcelLinks || []), link],
            });
            notify(`Đã nhúng bảng Excel sống "${link.title}"!`);
          }}
          onClose={() => setShowExcelLinkModal(false)}
        />
      )}

      {showRedlineModal && (
        <LegalRedlineModal
          lang={lang}
          docHtml={payload.html}
          onApplyRewrite={(orig, next) => {
            if (!editorRef.current) return;
            const cur = editorRef.current.innerHTML;
            editorRef.current.innerHTML = sanitizeDocumentHtml(
              orig && cur.includes(orig) ? cur.replace(orig, next) : `${cur}<p>${next}</p>`
            );
            syncFromDom();
            notify('Đã áp dụng điều khoản sửa đổi từ AI Luật sư!');
          }}
          onSendToTrackChanges={(finding) =>
            addTrackedChange(finding.originalQuote, finding.suggestedRewrite, `${finding.title}: ${finding.riskExplanation}`, finding.severity)
          }
          onClose={() => setShowRedlineModal(false)}
        />
      )}

      {/* Word Pro+ Modals (A1, A5, A6, A7, A8, A9, A10) */}
      {showEquationModal && (
        <EquationEditorModal
          lang={lang}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn công thức Toán / Khoa học vào tài liệu!');
          }}
          onClose={() => setShowEquationModal(false)}
        />
      )}

      {showCaptionModal && (
        <CaptionListModal
          lang={lang}
          docHtml={payload.html}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Chú thích / Danh mục tự động!');
          }}
          onClose={() => setShowCaptionModal(false)}
        />
      )}

      {showProtectModal && (
        <DocumentProtectModal
          lang={lang}
          protection={payload.protection}
          onUpdateProtection={(next: WordProtectionConfig) => {
            onChange({ ...payload, protection: next });
            notify(
              next.mode === 'none'
                ? 'Đã mở khóa tài liệu thành công!'
                : 'Đã bật chế độ Bảo vệ Tài liệu!'
            );
          }}
          onClose={() => setShowProtectModal(false)}
        />
      )}

      {showQuickPartsModal && (
        <QuickPartsModal
          lang={lang}
          customParts={payload.quickParts || []}
          selectedText={window.getSelection()?.toString() || ''}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn khối Quick Part vào văn bản!');
          }}
          onSaveCustomPart={(part: WordQuickPart) => {
            onChange({ ...payload, quickParts: [part, ...(payload.quickParts || [])] });
            notify(`Đã lưu Quick Part "${part.title}"!`);
          }}
          onDeleteCustomPart={(id) => {
            onChange({ ...payload, quickParts: (payload.quickParts || []).filter((p) => p.id !== id) });
          }}
          onClose={() => setShowQuickPartsModal(false)}
        />
      )}

      {showCoverPageModal && (
        <CoverPageGalleryModal
          lang={lang}
          docTitle={title}
          onInsertCover={(coverHtml) => {
            if (!editorRef.current) return;
            editorRef.current.innerHTML = sanitizeDocumentHtml(`${coverHtml}${editorRef.current.innerHTML}`);
            syncFromDom({ differentFirstPage: true });
            notify('Đã chèn Trang bìa chuyên nghiệp lên đầu tài liệu!');
          }}
          onClose={() => setShowCoverPageModal(false)}
        />
      )}

      {showTextToTableModal && (
        <TextToTableModal
          lang={lang}
          initialText={window.getSelection()?.toString() || ''}
          onInsertTableHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chuyển văn bản thành bảng chỉnh sửa được!');
          }}
          onClose={() => setShowTextToTableModal(false)}
        />
      )}

      {showWordToSlidesModal && (
        <WordToSlidesModal
          lang={lang}
          docTitle={title}
          docHtml={payload.html}
          onCreatePptDeck={(deckTitle, pptPayload) => {
            onCreatePptDoc?.(deckTitle, pptPayload);
            setShowWordToSlidesModal(false);
          }}
          onClose={() => setShowWordToSlidesModal(false)}
        />
      )}

      {/* Word 365 Complete Suite Modals & Overlays (All 14 Features) */}
      {smartArtChartTab && (
        <Word365SmartArtChartModal
          lang={lang}
          initialTab={smartArtChartTab}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify(
              smartArtChartTab === 'smartart'
                ? 'Đã chèn sơ đồ SmartArt Pro vào tài liệu!'
                : 'Đã chèn Biểu đồ Word độ phân giải cao (tương thích In/PDF/DOCX)!'
            );
          }}
          onClose={() => setSmartArtChartTab(null)}
        />
      )}

      {showParagraphModal && (
        <ParagraphTabDialogModal
          lang={lang}
          payload={payload}
          onApplyParagraph={applyParagraphFormatting}
          onInsertTabLeaderHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn dòng Tab chấm tự động chuẩn biểu mẫu!');
          }}
          onClose={() => setShowParagraphModal(false)}
        />
      )}

      {showAutoCorrectModal && (
        <AutoCorrectModal
          lang={lang}
          rules={payload.autoCorrectRules ?? DEFAULT_VN_AUTOCORRECT_RULES}
          onSaveRules={(next) => {
            onChange({ ...payload, autoCorrectRules: next });
            notify('Đã lưu cấu hình Gõ tắt AutoCorrect!');
          }}
          onClose={() => setShowAutoCorrectModal(false)}
        />
      )}

      {showCrossRefModal && (
        <CrossRefIndexModal
          lang={lang}
          html={payload.html}
          indexTerms={payload.indexTerms || []}
          endnotes={payload.endnotes || []}
          onInsertHtml={(html) => {
            insertHtmlAtCursor(html);
            notify('Đã chèn Tham chiếu / Chỉ mục / Endnote vào tài liệu!');
          }}
          onUpdateIndexTerms={(terms) => onChange({ ...payload, indexTerms: terms })}
          onUpdateEndnotes={(notes) => onChange({ ...payload, endnotes: notes })}
          onClose={() => setShowCrossRefModal(false)}
        />
      )}

      {showInspectorModal && (
        <DocumentInspectorModal
          lang={lang}
          html={payload.html}
          inlineComments={payload.inlineComments || []}
          trackedChanges={payload.trackedChanges || []}
          showPageNumbers={payload.showPageNumbers ?? true}
          onCleanupWhitespace={cleanupDocumentWhitespace}
          onFixAllMissingAlt={fixAllMissingImageAlts}
          onEnablePageNumbers={() => {
            onChange({ ...payload, showPageNumbers: true });
            notify('Đã bật tự động đánh số trang!');
          }}
          onClose={() => setShowInspectorModal(false)}
        />
      )}

      {showImmersiveReader && (
        <ImmersiveReaderOverlay
          title={title}
          html={payload.html}
          lang={lang}
          onClose={() => setShowImmersiveReader(false)}
        />
      )}

      {showVersionHistory && (
        <VersionHistoryModal
          lang={lang}
          currentHtml={payload.html}
          localVersions={payload.localVersions || []}
          cloudVersions={versions}
          onCaptureSnapshot={(lbl) => {
            captureVersionSnapshot(lbl);
            notify(`Đã lưu mốc phiên bản "${lbl}"!`);
          }}
          onRestoreHtml={(restoredHtml, lbl) => {
            if (!editorRef.current) return;
            captureVersionSnapshot(`Sao lưu trước khi khôi phục (${new Date().toLocaleTimeString('vi-VN')})`);
            editorRef.current.innerHTML = sanitizeDocumentHtml(restoredHtml);
            syncFromDom();
            notify(`Đã khôi phục tài liệu về phiên bản "${lbl}"!`);
          }}
          onClose={() => setShowVersionHistory(false)}
        />
      )}

      {showWord365Copilot && (
        <Word365CopilotModal
          title={title}
          html={payload.html}
          lang={lang}
          onApplyNd30Html={(formattedHtml) => {
            if (!editorRef.current) return;
            captureVersionSnapshot('Trước khi AI chuẩn hóa NĐ 30');
            editorRef.current.innerHTML = sanitizeDocumentHtml(formattedHtml);
            syncFromDom({
              documentTheme: 'nd30_official',
              fontFamily: 'Times New Roman',
              margins: 'vn_official',
              customMargins: { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 },
              lineSpacing: 1.35,
              firstLineIndentCm: 1.27,
            });
            notify('AI đã chuẩn hóa toàn bộ văn bản theo Nghị định 30/2020/NĐ-CP!');
          }}
          onInsertExecutiveSummary={(boxHtml) => {
            if (!editorRef.current) return;
            editorRef.current.innerHTML = sanitizeDocumentHtml(`${boxHtml}${editorRef.current.innerHTML}`);
            syncFromDom();
            notify('AI đã chèn Khung Tóm tắt Điều hành lên đầu văn bản!');
          }}
          onAddAiComments={(newComments) => {
            onChange({
              ...payload,
              inlineComments: [...newComments, ...(payload.inlineComments || [])],
            });
            setShowInlineComments(true);
            notify(`AI đã gắn ${newComments.length} bình luận rà soát rủi ro vào lề tài liệu!`);
          }}
          onClose={() => setShowWord365Copilot(false)}
        />
      )}
    </div>
  );
};
