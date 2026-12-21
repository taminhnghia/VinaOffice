import React, { useMemo, useState } from 'react';
import { CheckCircle2, Link2, Search, Sparkles, SpellCheck2, Type, X } from 'lucide-react';
import type { AppLanguage, SlideElement, SlideItem } from '../types';

export const FONTWORK_STYLES: {
  id: NonNullable<SlideElement['fontworkStyle']>;
  labelVi: string;
  labelEn: string;
  css: React.CSSProperties;
}[] = [
  {
    id: 'sunset',
    labelVi: 'Hoàng hôn rực rỡ',
    labelEn: 'Sunset Pop',
    css: {
      background: 'linear-gradient(135deg, #f97316, #e11d48)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      filter: 'drop-shadow(0 3px 6px rgba(225,29,72,0.35))',
    },
  },
  {
    id: 'ocean',
    labelVi: 'Đại dương hiện đại',
    labelEn: 'Ocean Pulse',
    css: {
      background: 'linear-gradient(135deg, #06b6d4, #2563eb)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      filter: 'drop-shadow(0 3px 6px rgba(37,99,235,0.35))',
    },
  },
  {
    id: 'gold',
    labelVi: 'Vàng kim cao cấp',
    labelEn: 'Luxury Gold',
    css: {
      background: 'linear-gradient(135deg, #fde047, #d97706, #fef08a)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      filter: 'drop-shadow(0 2px 4px rgba(180,83,9,0.5))',
    },
  },
  {
    id: 'neon',
    labelVi: 'Neon sân khấu',
    labelEn: 'Stage Neon',
    css: {
      color: '#e0f2fe',
      textShadow: '0 0 8px #38bdf8, 0 0 18px #6366f1, 0 0 28px #a855f7',
    },
  },
  {
    id: 'outline',
    labelVi: 'Viền rỗng tạp chí',
    labelEn: 'Editorial Outline',
    css: {
      color: 'transparent',
      WebkitTextStroke: '2px #f97316',
    },
  },
  {
    id: 'shadow3d',
    labelVi: 'Khối 3D đổ tầng',
    labelEn: '3D Block Stack',
    css: {
      color: '#ffffff',
      textShadow:
        '1px 1px 0 #ea580c, 2px 2px 0 #c2410c, 3px 3px 0 #9a3412, 4px 4px 8px rgba(0,0,0,0.45)',
    },
  },
  {
    id: 'emerald',
    labelVi: 'Ngọc lục bảo',
    labelEn: 'Emerald',
    css: {
      background: 'linear-gradient(135deg, #10b981, #047857)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      filter: 'drop-shadow(0 3px 6px rgba(5,150,105,0.35))',
    },
  },
  {
    id: 'crimson',
    labelVi: 'Đỏ quyền lực',
    labelEn: 'Crimson Impact',
    css: {
      background: 'linear-gradient(135deg, #ef4444, #7f1d1d)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      filter: 'drop-shadow(0 3px 6px rgba(127,29,29,0.4))',
    },
  },
];

export function getFontworkCss(styleId?: SlideElement['fontworkStyle']): React.CSSProperties {
  const found = FONTWORK_STYLES.find((f) => f.id === styleId);
  return found ? found.css : {};
}

const SYMBOL_GROUPS: { labelVi: string; labelEn: string; items: string[] }[] = [
  {
    labelVi: 'Mũi tên & Điều hướng',
    labelEn: 'Arrows',
    items: ['→', '←', '↑', '↓', '↔', '↕', '⇒', '⇐', '⇄', '➜', '➤', '↺', '↻', '⟶', '↗', '↘'],
  },
  {
    labelVi: 'Tiền tệ & Văn phòng',
    labelEn: 'Office & Currency',
    items: ['₫', '$', '€', '£', '¥', '©', '®', '™', '§', '¶', '†', '‡', '•', '◦', '▪', '✓', '✔', '✕', '✗', '☎', '✉'],
  },
  {
    labelVi: 'Toán học & So sánh',
    labelEn: 'Math',
    items: ['±', '×', '÷', '≠', '≈', '≤', '≥', '∞', '∑', '∏', '√', 'Δ', 'Ω', 'π', 'μ', '‰', '°', '½', '¼', '¾'],
  },
  {
    labelVi: 'Biểu tượng nhấn mạnh',
    labelEn: 'Highlights',
    items: ['★', '☆', '◆', '◇', '▲', '▼', '●', '○', '❖', '✦', '✧', '❤', '⚡', '🔥', '🎯', '🚀', '💡', '📊', '✅', '⚠️', '📌', '🏆'],
  },
];

interface FindReplaceDialogProps {
  lang: AppLanguage;
  slides: SlideItem[];
  onJumpSlide: (idx: number) => void;
  onReplaceAll: (findText: string, replaceText: string, caseSensitive: boolean) => number;
  onClose: () => void;
}

export const FindReplaceDialog: React.FC<FindReplaceDialogProps> = ({
  lang,
  slides,
  onJumpSlide,
  onReplaceAll,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [query, setQuery] = useState('');
  const [replaceWith, setReplaceWith] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const matches = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    const results: { slideIdx: number; title: string; count: number; snippet: string }[] = [];
    slides.forEach((s, idx) => {
      const hay = [
        s.title || '',
        s.speakerNotes || '',
        ...s.elements.map((e) => `${e.content || ''} ${e.subContent || ''}`),
      ].join(' ');
      const cmpHay = caseSensitive ? hay : hay.toLowerCase();
      const cmpQ = caseSensitive ? q : q.toLowerCase();
      let count = 0;
      let pos = 0;
      let firstPos = -1;
      while ((pos = cmpHay.indexOf(cmpQ, pos)) !== -1) {
        if (firstPos < 0) firstPos = pos;
        count++;
        pos += cmpQ.length;
      }
      if (count > 0) {
        const start = Math.max(0, firstPos - 18);
        results.push({
          slideIdx: idx,
          title: s.title || `Slide ${idx + 1}`,
          count,
          snippet: hay.slice(start, start + 64).trim(),
        });
      }
    });
    return results;
  }, [query, slides, caseSensitive]);

  const handleReplace = () => {
    if (!query.trim()) return;
    const total = onReplaceAll(query, replaceWith, caseSensitive);
    setStatusMsg(
      isVi
        ? `Đã thay thế ${total} vị trí trên toàn bộ bài trình chiếu.`
        : `Replaced ${total} occurrences across deck.`
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <Search className="w-4 h-4 text-orange-600" />
            <span>{isVi ? 'Tìm & Thay thế toàn bài' : 'Find & Replace'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-3 text-xs">
          <div className="space-y-1">
            <label className="font-semibold text-slate-600 dark:text-slate-300">
              {isVi ? 'Tìm nội dung:' : 'Find:'}
            </label>
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setStatusMsg('');
              }}
              placeholder={isVi ? 'Nhập từ khóa cần tìm...' : 'Search text...'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <label className="font-semibold text-slate-600 dark:text-slate-300">
              {isVi ? 'Thay bằng:' : 'Replace with:'}
            </label>
            <input
              value={replaceWith}
              onChange={(e) => setReplaceWith(e.target.value)}
              placeholder={isVi ? 'Nội dung mới...' : 'Replacement text...'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={caseSensitive}
              onChange={(e) => setCaseSensitive(e.target.checked)}
              className="accent-orange-600"
            />
            {isVi ? 'Phân biệt chữ hoa / thường' : 'Match case'}
          </label>

          {query.trim() && (
            <div className="max-h-40 overflow-y-auto space-y-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2 border border-slate-200 dark:border-slate-700">
              {matches.length === 0 ? (
                <div className="text-slate-400 text-center py-2">
                  {isVi ? 'Không tìm thấy kết quả nào.' : 'No matches found.'}
                </div>
              ) : (
                matches.map((m) => (
                  <button
                    key={m.slideIdx}
                    type="button"
                    onClick={() => onJumpSlide(m.slideIdx)}
                    className="w-full text-left p-2 rounded-lg hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-orange-300 transition-colors"
                  >
                    <div className="flex items-center justify-between font-bold text-slate-800 dark:text-slate-100">
                      <span>Slide {m.slideIdx + 1}: {m.title}</span>
                      <span className="px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300 text-[10px]">
                        {m.count}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">…{m.snippet}…</div>
                  </button>
                ))
              )}
            </div>
          )}

          {statusMsg && (
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800">
              {statusMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
            >
              {isVi ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              disabled={!query.trim() || matches.length === 0}
              onClick={handleReplace}
              className="px-3.5 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold disabled:opacity-40"
            >
              {isVi ? 'Thay thế tất cả' : 'Replace All'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SymbolPickerDialogProps {
  lang: AppLanguage;
  onInsertSymbol: (sym: string) => void;
  onClose: () => void;
}

export const SymbolPickerDialog: React.FC<SymbolPickerDialogProps> = ({
  lang,
  onInsertSymbol,
  onClose,
}) => {
  const isVi = lang === 'vi';
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <span className="font-serif text-lg text-orange-600">Ω</span>
            <span>{isVi ? 'Chèn ký tự đặc biệt & biểu tượng' : 'Insert Special Characters'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-3 max-h-[68vh] overflow-y-auto">
          {SYMBOL_GROUPS.map((grp) => (
            <div key={grp.labelEn} className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                {isVi ? grp.labelVi : grp.labelEn}
              </div>
              <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5">
                {grp.items.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => onInsertSymbol(sym)}
                    className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-orange-950/60 hover:border-orange-400 text-base font-medium flex items-center justify-center transition-colors"
                    title={sym}
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface FontworkPickerDialogProps {
  lang: AppLanguage;
  onInsertFontwork: (text: string, styleId: NonNullable<SlideElement['fontworkStyle']>) => void;
  onClose: () => void;
}

export const FontworkPickerDialog: React.FC<FontworkPickerDialogProps> = ({
  lang,
  onInsertFontwork,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [text, setText] = useState(isVi ? 'TIÊU ĐỀ NỔI BẬT' : 'BOLD TITLE');
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <Type className="w-4 h-4 text-indigo-600" />
            <span>{isVi ? 'Kho chữ nghệ thuật Fontwork' : 'Fontwork WordArt Gallery'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-3">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={isVi ? 'Nhập chữ nghệ thuật...' : 'Display text...'}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {FONTWORK_STYLES.map((fw) => (
              <button
                key={fw.id}
                type="button"
                onClick={() => onInsertFontwork(text.trim() || 'VinaSlide', fw.id)}
                className="flex flex-col items-center justify-center gap-1.5 h-24 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900/95 hover:border-orange-400 hover:scale-[1.02] transition-all"
              >
                <span className="text-base font-extrabold tracking-wide leading-tight truncate max-w-full" style={fw.css}>
                  {text.trim() || 'ABC'}
                </span>
                <span className="text-[10px] text-slate-400 font-semibold">
                  {isVi ? fw.labelVi : fw.labelEn}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

interface HyperlinkDialogProps {
  lang: AppLanguage;
  slides: SlideItem[];
  currentLink?: string;
  onSave: (hyperlink: string | undefined) => void;
  onClose: () => void;
}

export const HyperlinkDialog: React.FC<HyperlinkDialogProps> = ({
  lang,
  slides,
  currentLink,
  onSave,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const isInitialSlide = Boolean(currentLink?.startsWith('#slide:'));
  const [mode, setMode] = useState<'url' | 'slide'>(isInitialSlide ? 'slide' : 'url');
  const [urlVal, setUrlVal] = useState(isInitialSlide ? '' : currentLink || '');
  const [slideNum, setSlideNum] = useState(
    isInitialSlide ? Number(currentLink?.replace('#slide:', '')) || 1 : 1
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <Link2 className="w-4 h-4 text-blue-600" />
            <span>{isVi ? 'Gắn siêu liên kết cho đối tượng' : 'Insert Hyperlink'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('url')}
              className={`py-1.5 rounded-lg font-bold ${
                mode === 'url' ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-xs' : 'text-slate-500'
              }`}
            >
              {isVi ? 'Địa chỉ Web (URL)' : 'Web URL'}
            </button>
            <button
              type="button"
              onClick={() => setMode('slide')}
              className={`py-1.5 rounded-lg font-bold ${
                mode === 'slide' ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-xs' : 'text-slate-500'
              }`}
            >
              {isVi ? 'Nhảy tới Slide' : 'Jump to Slide'}
            </button>
          </div>
          {mode === 'url' ? (
            <input
              value={urlVal}
              onChange={(e) => setUrlVal(e.target.value)}
              placeholder="https://vinaoffice.asia"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
          ) : (
            <select
              value={slideNum}
              onChange={(e) => setSlideNum(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {slides.map((s, idx) => (
                <option key={s.id} value={idx + 1}>
                  Slide {idx + 1}: {s.title || (isVi ? 'Không tiêu đề' : 'Untitled')}
                </option>
              ))}
            </select>
          )}
          <div className="flex items-center justify-between pt-1">
            {currentLink ? (
              <button
                type="button"
                onClick={() => {
                  onSave(undefined);
                  onClose();
                }}
                className="px-2.5 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold"
              >
                {isVi ? 'Gỡ liên kết' : 'Remove'}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold">
                {isVi ? 'Hủy' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const link =
                    mode === 'slide'
                      ? `#slide:${slideNum}`
                      : urlVal.trim()
                      ? /^https?:\/\//i.test(urlVal.trim())
                        ? urlVal.trim()
                        : `https://${urlVal.trim()}`
                      : undefined;
                  onSave(link);
                  onClose();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                {isVi ? 'Lưu liên kết' : 'Save Link'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SpellIssue {
  id: string;
  slideIdx: number;
  elId: string;
  bad: string;
  fix: string;
  reasonVi: string;
  reasonEn: string;
}

const COMMON_VN_TYPOS: { bad: string; fix: string; noteVi: string }[] = [
  { bad: 'xuất xắc', fix: 'xuất sắc', noteVi: 'Chính tả tiếng Việt' },
  { bad: 'sát nhập', fix: 'sáp nhập', noteVi: 'Chính tả tiếng Việt' },
  { bad: 'chia sẽ', fix: 'chia sẻ', noteVi: 'Chính tả tiếng Việt' },
  { bad: 'chỉnh chu', fix: 'chỉn chu', noteVi: 'Chính tả tiếng Việt' },
  { bad: 'bỗ sung', fix: 'bổ sung', noteVi: 'Sai dấu hỏi/ngã' },
  { bad: 'giãi pháp', fix: 'giải pháp', noteVi: 'Sai dấu hỏi/ngã' },
  { bad: 'phát triễn', fix: 'phát triển', noteVi: 'Sai dấu hỏi/ngã' },
  { bad: 'teh ', fix: 'the ', noteVi: 'Typo tiếng Anh' },
  { bad: 'recieve', fix: 'receive', noteVi: 'Typo tiếng Anh' },
];

interface SpellCheckDialogProps {
  lang: AppLanguage;
  slides: SlideItem[];
  onApplyFix: (slideIdx: number, elId: string, bad: string, fix: string) => void;
  onJumpSlide: (idx: number) => void;
  onClose: () => void;
}

export const SpellCheckDialog: React.FC<SpellCheckDialogProps> = ({
  lang,
  slides,
  onApplyFix,
  onJumpSlide,
  onClose,
}) => {
  const isVi = lang === 'vi';

  const issues = useMemo<SpellIssue[]>(() => {
    const out: SpellIssue[] = [];
    slides.forEach((s, sIdx) => {
      s.elements.forEach((el) => {
        const text = el.content || '';
        if (!text) return;
        if (/ {2,}/.test(text)) {
          out.push({
            id: `${el.id}_space`,
            slideIdx: sIdx,
            elId: el.id,
            bad: '  ',
            fix: ' ',
            reasonVi: 'Dư khoảng trắng kép',
            reasonEn: 'Double space',
          });
        }
        const dupWord = text.match(/\b([a-zA-ZÀ-ỹ]+)\s+\1\b/i);
        if (dupWord && dupWord[0]) {
          out.push({
            id: `${el.id}_dup_${dupWord[1]}`,
            slideIdx: sIdx,
            elId: el.id,
            bad: dupWord[0],
            fix: dupWord[1],
            reasonVi: 'Lặp từ liên tiếp',
            reasonEn: 'Repeated word',
          });
        }
        const lower = text.toLowerCase();
        COMMON_VN_TYPOS.forEach((t) => {
          if (lower.includes(t.bad.toLowerCase())) {
            out.push({
              id: `${el.id}_typo_${t.bad}`,
              slideIdx: sIdx,
              elId: el.id,
              bad: t.bad,
              fix: t.fix,
              reasonVi: t.noteVi,
              reasonEn: 'Spelling suggestion',
            });
          }
        });
      });
    });
    return out;
  }, [slides]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <SpellCheck2 className="w-4 h-4 text-emerald-600" />
            <span>{isVi ? 'Soát lỗi chính tả & trình bày' : 'Spell & Style Check'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-2.5 max-h-[60vh] overflow-y-auto text-xs">
          {issues.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-8 h-8" />
              <div className="font-bold text-sm">
                {isVi ? 'Tuyệt vời! Không phát hiện lỗi chính tả hoặc khoảng trắng dư.' : 'All slides look clean!'}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>
                  {isVi ? `Phát hiện ${issues.length} gợi ý sửa:` : `${issues.length} suggestions:`}
                </span>
                <button
                  type="button"
                  onClick={() => issues.forEach((it) => onApplyFix(it.slideIdx, it.elId, it.bad, it.fix))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  <Sparkles className="w-3 h-3" />
                  {isVi ? 'Sửa tất cả' : 'Fix All'}
                </button>
              </div>
              {issues.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onJumpSlide(it.slideIdx)}
                      className="text-[11px] font-bold text-orange-600 hover:underline"
                    >
                      Slide {it.slideIdx + 1} · {isVi ? it.reasonVi : it.reasonEn}
                    </button>
                    <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px]">
                      <span className="line-through text-rose-600 bg-rose-50 dark:bg-rose-950/50 px-1 rounded">
                        {it.bad === '  ' ? '␣␣' : it.bad}
                      </span>
                      <span>→</span>
                      <span className="text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-50 dark:bg-emerald-950/50 px-1 rounded">
                        {it.fix === ' ' ? '␣' : it.fix}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyFix(it.slideIdx, it.elId, it.bad, it.fix)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold shrink-0"
                  >
                    {isVi ? 'Sửa' : 'Fix'}
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
