import React, { useMemo, useState } from 'react';
import { localWordCopilot } from '../utils/localOfficeEngine';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Clock,
  FileCheck2,
  FileText,
  Focus,
  History,
  LayoutGrid,
  ListTree,
  Loader2,
  RotateCcw,
  Save,
  Scale,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  DocumentVersion,
  WordInlineComment,
  WordVersionSnapshot,
} from '../types';
import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';

// ===========================================================================
// 5. Focus Mode / Immersive Reader Overlay (Line Focus Ruler + Themes + TTS)
// ===========================================================================
export const ImmersiveReaderOverlay: React.FC<{
  title: string;
  html: string;
  lang: AppLanguage;
  onClose: () => void;
}> = ({ title, html, lang, onClose }) => {
  const [theme, setTheme] = useState<'paper' | 'sepia' | 'sage' | 'dark'>('sepia');
  const [fontSize, setFontSize] = useState(19);
  const [wideSpacing, setWideSpacing] = useState(false);
  const [rulerLines, setRulerLines] = useState<0 | 1 | 3>(1);
  const [rulerY, setRulerY] = useState(280);
  const [speaking, setSpeaking] = useState(false);

  const themeClass = {
    paper: 'bg-white text-slate-900',
    sepia: 'bg-[#f8f1e3] text-[#3d2f1e]',
    sage: 'bg-[#eef6f0] text-[#1d3528]',
    dark: 'bg-[#0f172a] text-slate-100',
  }[theme];

  const toggleReadAloud = () => {
    if (!('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const plain = new DOMParser().parseFromString(html || '', 'text/html').body.textContent || '';
    if (!plain.trim()) return;
    const utter = new SpeechSynthesisUtterance(plain.slice(0, 6000));
    utter.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
  };

  const bandHeight = rulerLines === 1 ? fontSize * 2.1 : fontSize * 5.2;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col ${themeClass} transition-colors`}
      onMouseMove={(e) => {
        if (rulerLines > 0) setRulerY(e.clientY);
      }}
    >
      {/* Immersive Top Controls */}
      <div className="px-5 py-3 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-black/5">
        <div className="flex items-center gap-2 font-bold text-sm">
          <Focus className="w-4 h-4 text-blue-600" />
          <span className="truncate max-w-xs">{title}</span>
          <span className="text-[11px] font-medium opacity-70">· Chế độ Đọc tập trung (Immersive Reader)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Themes */}
          {(
            [
              { id: 'paper', label: 'Trắng', dot: '#ffffff' },
              { id: 'sepia', label: 'Sepia', dot: '#f3e5c7' },
              { id: 'sage', label: 'Xanh dịu', dot: '#d8eedf' },
              { id: 'dark', label: 'Ban đêm', dot: '#0f172a' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTheme(t.id)}
              className={`flex items-center gap-1 px-2 py-1 rounded-md border ${
                theme === t.id ? 'border-blue-600 ring-1 ring-blue-600 font-semibold' : 'border-black/15'
              }`}
            >
              <span className="w-3 h-3 rounded-full border border-black/20" style={{ backgroundColor: t.dot }} />
              <span>{t.label}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => setFontSize((s) => Math.max(14, s - 2))}
            className="px-2 py-1 rounded border border-black/15 font-bold"
          >
            A−
          </button>
          <span className="font-mono text-[11px]">{fontSize}px</span>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.min(30, s + 2))}
            className="px-2 py-1 rounded border border-black/15 font-bold"
          >
            A+
          </button>

          <button
            type="button"
            onClick={() => setWideSpacing((v) => !v)}
            className={`px-2.5 py-1 rounded border ${wideSpacing ? 'bg-blue-600 text-white border-blue-600' : 'border-black/15'}`}
          >
            Giãn chữ rộng
          </button>

          <select
            value={rulerLines}
            onChange={(e) => setRulerLines(Number(e.target.value) as 0 | 1 | 3)}
            className="px-2 py-1 rounded border border-black/15 bg-transparent"
          >
            <option value={0}>Tắt thước đọc</option>
            <option value={1}>Thước đọc 1 dòng</option>
            <option value={3}>Thước đọc 3 dòng</option>
          </select>

          <button
            type="button"
            onClick={toggleReadAloud}
            className={`flex items-center gap-1 px-2.5 py-1 rounded border font-semibold ${
              speaking ? 'bg-rose-600 text-white border-rose-600' : 'border-black/15'
            }`}
          >
            {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{speaking ? 'Dừng đọc' : 'Đọc to'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if ('speechSynthesis' in window) window.speechSynthesis.cancel();
              onClose();
            }}
            className="px-3 py-1 rounded-md bg-slate-900 text-white font-semibold hover:bg-slate-800"
          >
            Thoát Đọc tập trung
          </button>
        </div>
      </div>

      {/* Line Focus Spotlight Mask */}
      {rulerLines > 0 && (
        <div className="pointer-events-none fixed inset-x-0 top-[54px] bottom-0 z-10">
          <div
            className="absolute inset-x-0 top-0 bg-black/35 transition-[height] duration-75"
            style={{ height: Math.max(0, rulerY - 54 - bandHeight / 2) }}
          />
          <div
            className="absolute inset-x-0 border-y-2 border-blue-500/50"
            style={{ top: Math.max(0, rulerY - 54 - bandHeight / 2), height: bandHeight }}
          />
          <div
            className="absolute inset-x-0 bottom-0 bg-black/35 transition-[top] duration-75"
            style={{ top: Math.max(0, rulerY - 54 + bandHeight / 2) }}
          />
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-12">
        <div
          className="word-editor-canvas mx-auto max-w-3xl"
          style={{
            fontSize: `${fontSize}px`,
            lineHeight: wideSpacing ? 2.1 : 1.75,
            letterSpacing: wideSpacing ? '0.06em' : '0.01em',
            wordSpacing: wideSpacing ? '0.2em' : 'normal',
          }}
          dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(html) }}
        />
      </div>
    </div>
  );
};

// ===========================================================================
// 11. Version History Modal (Snapshots + Preview + 1-Click Restore)
// ===========================================================================
export const VersionHistoryModal: React.FC<{
  lang: AppLanguage;
  currentHtml: string;
  localVersions: WordVersionSnapshot[];
  cloudVersions?: DocumentVersion[];
  onCaptureSnapshot: (label: string) => void;
  onRestoreHtml: (html: string, label: string) => void;
  onClose: () => void;
}> = ({ lang, currentHtml, localVersions, cloudVersions = [], onCaptureSnapshot, onRestoreHtml, onClose }) => {
  const [label, setLabel] = useState('');
  const allItems = useMemo(() => {
    const merged: WordVersionSnapshot[] = [...localVersions];
    for (const cv of cloudVersions) {
      const p = cv.payload as { html?: string };
      if (typeof p?.html === 'string' && !merged.some((m) => m.id === cv.id)) {
        const words = p.html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
        merged.push({
          id: cv.id,
          label: `${cv.label} (Cloud)`,
          html: p.html,
          wordCount: words,
          timestamp: cv.createdAt,
        });
      }
    }
    return merged.sort((a, b) => b.timestamp - a.timestamp);
  }, [localVersions, cloudVersions]);

  const [selectedId, setSelectedId] = useState<string>(allItems[0]?.id || '');
  const selected = allItems.find((v) => v.id === selectedId) || allItems[0];

  const currentWords = useMemo(
    () => currentHtml.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length,
    [currentHtml]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-4xl h-[82vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <History className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Lịch sử Phiên bản Tài liệu (Version History)' : 'Document Version History'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center gap-2 shrink-0 text-xs">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Đặt tên mốc lưu (VD: Bản trình Sếp lần 1)..."
            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <button
            type="button"
            onClick={() => {
              onCaptureSnapshot(label.trim() || `Bản lưu lúc ${new Date().toLocaleTimeString('vi-VN')}`);
              setLabel('');
            }}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Chụp mốc Phiên bản ngay ({currentWords} từ)</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <div className="w-full md:w-72 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-3 space-y-2 shrink-0">
            {allItems.length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-8">
                Chưa có mốc phiên bản nào. Hãy bấm <strong>Chụp mốc Phiên bản ngay</strong> hoặc nhấn Ctrl+S để lưu tự động.
              </div>
            ) : (
              allItems.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedId(v.id)}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                    selected?.id === v.id
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="font-semibold text-slate-900 dark:text-white truncate">{v.label}</div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(v.timestamp).toLocaleString('vi-VN')}
                    </span>
                    <span className="font-mono">{v.wordCount} từ</span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-100/60 dark:bg-slate-950">
            {selected ? (
              <>
                <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs shrink-0">
                  <div>
                    <span className="font-bold">{selected.label}</span>
                    <span className="text-slate-500 ml-2">
                      ({selected.wordCount} từ · chênh {selected.wordCount - currentWords >= 0 ? '+' : ''}
                      {selected.wordCount - currentWords} từ so với bản hiện tại)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreHtml(selected.html, selected.label);
                      onClose();
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5 shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi phục bản này</span>
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-6">
                  <div
                    className="word-editor-canvas bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-8 rounded-lg shadow-sm border border-slate-200 dark:border-slate-800 max-w-3xl mx-auto"
                    dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(selected.html) }}
                  />
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                Chọn một phiên bản bên trái để xem trước và khôi phục.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 13. 3-in-1 Word 365 Navigation Pane (Headings Reorder · Page Thumbnails · Search)
// ===========================================================================
export const Word365NavigationPane: React.FC<{
  lang: AppLanguage;
  html: string;
  outline: { text: string; tag: string; idx: number }[];
  onJumpToHeading: (idx: number) => void;
  onMoveHeadingSection: (idx: number, direction: 'up' | 'down') => void;
  onJumpToTextMatch: (snippet: string) => void;
  onScrollToPercent: (pct: number) => void;
  onClose: () => void;
}> = ({
  lang,
  html,
  outline,
  onJumpToHeading,
  onMoveHeadingSection,
  onJumpToTextMatch,
  onScrollToPercent,
  onClose,
}) => {
  const [navTab, setNavTab] = useState<'headings' | 'pages' | 'results'>('headings');
  const [searchQ, setSearchQ] = useState('');

  const pageChunks = useMemo(() => {
    const raw = (html || '').split(/<div[^>]*word-(?:page|section)-break[^>]*>[\s\S]*?<\/div>/i);
    if (raw.length > 1) return raw;
    // Estimate visual pages by character length (~1800 chars/page)
    const plain = (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const count = Math.max(1, Math.min(12, Math.ceil(plain.length / 1800)));
    return Array.from({ length: count }, (_, i) => plain.slice(i * 1800, (i + 1) * 1800));
  }, [html]);

  const searchMatches = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q || typeof window === 'undefined') return [];
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    const hits: string[] = [];
    doc.querySelectorAll('p, h1, h2, h3, li, td').forEach((el) => {
      const txt = el.textContent?.trim() || '';
      if (txt.toLowerCase().includes(q)) hits.push(txt.slice(0, 120));
    });
    return hits.slice(0, 30);
  }, [html, searchQ]);

  return (
    <aside className="hidden lg:flex w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-col shrink-0">
      <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
          {lang === 'vi' ? 'Điều hướng Word 365' : 'Navigation Pane'}
        </span>
        <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3-in-1 Tabs */}
      <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold">
        <button
          type="button"
          onClick={() => setNavTab('headings')}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            navTab === 'headings' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'
          }`}
        >
          <ListTree className="w-3 h-3" /> Đề mục
        </button>
        <button
          type="button"
          onClick={() => setNavTab('pages')}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            navTab === 'pages' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'
          }`}
        >
          <LayoutGrid className="w-3 h-3" /> Trang
        </button>
        <button
          type="button"
          onClick={() => setNavTab('results')}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            navTab === 'results' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'
          }`}
        >
          <Search className="w-3 h-3" /> Tìm
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {navTab === 'headings' && (
          <>
            {outline.length === 0 ? (
              <p className="text-[11px] text-slate-400 p-2 leading-relaxed">
                Dùng Heading 1–3 để xem cây đề mục và sắp xếp nhanh thứ tự các chương.
              </p>
            ) : (
              outline.map((item, i) => (
                <div
                  key={`${item.idx}-${i}`}
                  className={`group flex items-center justify-between gap-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 pr-1 ${
                    item.tag === 'H1' ? 'font-semibold text-slate-900 dark:text-slate-100' : item.tag === 'H2' ? 'pl-2.5 text-slate-700 dark:text-slate-300' : 'pl-5 text-slate-500'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onJumpToHeading(item.idx)}
                    className="flex-1 text-left text-xs px-2 py-1.5 truncate"
                    title={item.text}
                  >
                    {item.text}
                  </button>
                  <div className="opacity-0 group-hover:opacity-100 flex items-center shrink-0">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => onMoveHeadingSection(item.idx, 'up')}
                      className="p-0.5 text-slate-400 hover:text-blue-600 disabled:opacity-30"
                      title="Đẩy mục này lên trên"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={i === outline.length - 1}
                      onClick={() => onMoveHeadingSection(item.idx, 'down')}
                      className="p-0.5 text-slate-400 hover:text-blue-600 disabled:opacity-30"
                      title="Đẩy mục này xuống dưới"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {navTab === 'pages' && (
          <div className="space-y-2.5">
            {pageChunks.map((chunk, i) => {
              const snippet = chunk.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onScrollToPercent(pageChunks.length <= 1 ? 0 : i / (pageChunks.length - 1))}
                  className="w-full text-left group"
                >
                  <div className="aspect-[210/270] w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 overflow-hidden shadow-xs group-hover:border-blue-500 group-hover:ring-2 group-hover:ring-blue-500/20 transition-all">
                    <div className="text-[7px] leading-[1.45] text-slate-500 dark:text-slate-400 line-clamp-[16]">
                      {snippet || '(Trang trống)'}
                    </div>
                  </div>
                  <div className="text-[11px] text-center font-semibold text-slate-500 mt-1 group-hover:text-blue-600">
                    Trang {i + 1}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {navTab === 'results' && (
          <div className="space-y-2">
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Gõ từ khóa cần tìm..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            {searchQ.trim() && (
              <div className="text-[11px] text-slate-500">
                Tìm thấy <strong>{searchMatches.length}</strong> kết quả
              </div>
            )}
            <div className="space-y-1.5">
              {searchMatches.map((m, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onJumpToTextMatch(m.slice(0, 35))}
                  className="w-full text-left p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50/50 text-[11px] text-slate-700 dark:text-slate-300 line-clamp-3"
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

// ===========================================================================
// 14. Word 365 AI Copilot Suite Modal (NĐ 30 · Contract Inline Audit · Executive Summary)
// ===========================================================================
export const Word365CopilotModal: React.FC<{
  title: string;
  html: string;
  lang: AppLanguage;
  onApplyNd30Html: (formattedHtml: string) => void;
  onInsertExecutiveSummary: (boxHtml: string) => void;
  onAddAiComments: (comments: WordInlineComment[]) => void;
  onClose: () => void;
}> = ({ title, html, lang, onApplyNd30Html, onInsertExecutiveSummary, onAddAiComments, onClose }) => {
  const [loadingMode, setLoadingMode] = useState<'nd30' | 'executive_summary' | 'contract_comments' | null>(null);
  const [error, setError] = useState('');
  const [resultMsg, setResultMsg] = useState('');

  const runCopilot = async (mode: 'nd30' | 'executive_summary' | 'contract_comments') => {
    setLoadingMode(mode);
    setError('');
    setResultMsg('');
    try {
      const data = localWordCopilot(mode, title, html, lang === 'en' ? 'en' : 'vi') as {
        html?: string;
        bullets?: string[];
        boxTitle?: string;
        headline?: string;
        overview?: string;
        annotations?: Array<{ quote: string; severity: string; comment: string }>;
      };

      if (mode === 'nd30' && data.html) {
        onApplyNd30Html(sanitizeDocumentHtml(data.html));
        setResultMsg(
          `Đã chuẩn hóa toàn bộ văn bản theo Nghị định 30/2020/NĐ-CP (kèm font Times New Roman & lề hành chính chuẩn)!`
        );
      } else if (mode === 'executive_summary') {
        const bullets = Array.isArray(data.bullets) ? data.bullets : [];
        const boxHtml = `<div class="word-exec-summary">
          <div style="font-size:12px;font-weight:800;color:#1d4ed8;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:4px;">✨ ${String(data.boxTitle || 'TÓM TẮT ĐIỀU HÀNH (EXECUTIVE BRIEF)').replace(/</g, '&lt;')}</div>
          <p style="font-weight:700;margin:0 0 8px;">${String(data.headline || '').replace(/</g, '&lt;')}</p>
          <ul style="margin:0;padding-left:18px;">${bullets
            .map((b: string) => `<li style="margin-bottom:4px;">${String(b).replace(/</g, '&lt;')}</li>`)
            .join('')}</ul>
        </div><p></p>`;
        onInsertExecutiveSummary(boxHtml);
        setResultMsg('Đã chèn Hộp Tóm tắt Điều hành 5 điểm nổi bật ngay đầu trang tài liệu!');
      } else if (mode === 'contract_comments') {
        const anns = Array.isArray(data.annotations) ? data.annotations : [];
        const comments: WordInlineComment[] = anns.map(
          (a: { quote: string; severity: string; comment: string }, idx: number) => ({
            id: `ai_cmt_${Date.now()}_${idx}`,
            quote: a.quote || 'Điều khoản cần lưu ý',
            author: `AI Luật sư [${a.severity || 'Cảnh báo'}]`,
            text: a.comment || '',
            mentions: ['@PhápChế'],
            resolved: false,
            timestamp: Date.now() + idx,
            replies: [],
          })
        );
        onAddAiComments(comments);
        setResultMsg(
          `${data.overview || 'Hoàn tất rà soát.'} Đã gắn ${comments.length} bình luận cảnh báo pháp lý vào thanh Bình luận bên lề!`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối AI Copilot');
    } finally {
      setLoadingMode(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Trợ lý AI Word 365 Chuyên sâu' : 'Word 365 Specialized AI Copilot'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3">
            {/* 1. Executive Summary */}
            <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-blue-600" />
                  <span>AI Tóm tắt Điều hành (Executive Summary Box)</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  Đọc toàn bộ tài liệu dài và tự chèn khung Tóm tắt 5 gạch đầu dòng cốt lõi ngay đầu trang 1.
                </p>
              </div>
              <button
                type="button"
                disabled={loadingMode !== null}
                onClick={() => runCopilot('executive_summary')}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold shrink-0 flex items-center gap-1.5"
              >
                {loadingMode === 'executive_summary' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Tóm tắt ngay</span>
              </button>
            </div>

            {/* 2. ND 30 Formatter */}
            <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-emerald-600" />
                  <span>AI Chuẩn hóa Văn bản Hành chính (Nghị định 30/2020/NĐ-CP)</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  Tự động chuyển nội dung hiện tại sang đúng thể thức Quốc hiệu, Tiêu ngữ, Số ký hiệu, Căn cứ, Nơi nhận, font Times New Roman & lề chuẩn 2–2–3–1.5cm.
                </p>
              </div>
              <button
                type="button"
                disabled={loadingMode !== null}
                onClick={() => runCopilot('nd30')}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold shrink-0 flex items-center gap-1.5"
              >
                {loadingMode === 'nd30' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                <span>Chuẩn hóa NĐ 30</span>
              </button>
            </div>

            {/* 3. Contract Risk Inline Comments */}
            <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-amber-600" />
                  <span>AI Rà soát Hợp đồng & Gắn Bình luận Cảnh báo bên lề</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  Quét điều khoản rủi ro, thiếu ngày hiệu lực, phạt vi phạm, bảo mật và tự động gắn bình luận @PhápChế ngay thanh bình luận bên phải.
                </p>
              </div>
              <button
                type="button"
                disabled={loadingMode !== null}
                onClick={() => runCopilot('contract_comments')}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-semibold shrink-0 flex items-center gap-1.5"
              >
                {loadingMode === 'contract_comments' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Scale className="w-3.5 h-3.5" />}
                <span>Gắn Bình luận AI</span>
              </button>
            </div>
          </div>

          {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 border border-red-200">{error}</div>}
          {resultMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium flex items-center justify-between gap-2">
              <span>✅ {resultMsg}</span>
              <button type="button" onClick={onClose} className="px-3 py-1 rounded bg-emerald-600 text-white font-semibold shrink-0">
                Xem kết quả
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
