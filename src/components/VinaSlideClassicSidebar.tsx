import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Image as ImageIcon,
  Images,
  Italic,
  Layers,
  Lock,
  Palette,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppLanguage,
  PptPayload,
  SlideAnimationEffect,
  SlideBgPattern,
  SlideElement,
  SlideEmphasisEffect,
  SlideItem,
  SlideThemeId,
  SlideTransition,
} from '../types';
import {
  ELEMENT_GRADIENTS,
  SLIDE_ANIMATION_CATALOG,
  SLIDE_BG_PATTERNS,
  SLIDE_EMPHASIS_CATALOG,
  SLIDE_TRANSITION_CATALOG,
} from './VinaSlideEffectsStudioModal';

export type ClassicSidebarTab = 'properties' | 'styles' | 'gallery' | 'navigator' | 'transitions' | 'animations';

export type SlidePresetId = 'title' | 'content' | 'two_col' | 'kpi3' | 'quote' | 'process3' | 'blank';

interface ThemeDef {
  nameVi: string;
  nameEn: string;
  bg: string;
  headingColor: string;
  textColor: string;
  accent: string;
  cardBg: string;
}

export interface VinaSlideClassicSidebarProps {
  lang: AppLanguage;
  payload: PptPayload;
  activeSlide?: SlideItem;
  activeIdx: number;
  selectedEl: SlideElement | null;
  themes: Record<SlideThemeId, ThemeDef>;
  gradients: { id: string; label: string; value: string }[];
  open: boolean;
  onToggleOpen: (next: boolean) => void;
  onSelectElement: (id: string | null) => void;
  onUpdateSlide: (updater: (s: SlideItem) => SlideItem) => void;
  onUpdateElement: (elId: string, patch: Partial<SlideElement>) => void;
  onDeleteElement: (elId: string) => void;
  onDuplicateElement: (el?: SlideElement) => void;
  onReorderElement: (dir: 'front' | 'back') => void;
  onSetTheme: (themeId: SlideThemeId) => void;
  onSetTransition: (t: SlideTransition) => void;
  onApplyTransitionAll: (t: SlideTransition) => void;
  onSetTransitionDuration: (ms: number) => void;
  onPreviewTransition: () => void;
  onToggleShowSlideNumbers: () => void;
  onOpenMasterModal: () => void;
  onAddSlideFromPreset: (preset: SlidePresetId) => void;
  onOpenAutoLayout: () => void;
  onTriggerImageUpload: () => void;
  onAddElement: (type: SlideElement['type']) => void;
  onOpenDiagrams: () => void;
  onOpenLinkedChart: () => void;
  onOpenFontwork: () => void;
  onOpenEffects: (tab: 'shapes' | 'blueprints' | 'timeline') => void;
}

const LAYOUT_WIREFRAMES: {
  id: SlidePresetId;
  vi: string;
  en: string;
  svg: React.ReactNode;
}[] = [
  {
    id: 'blank',
    vi: 'Trắng',
    en: 'Blank',
    svg: <rect x="3" y="3" width="42" height="26" rx="1" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.55" />,
  },
  {
    id: 'title',
    vi: 'Trang bìa',
    en: 'Title Slide',
    svg: (
      <>
        <rect x="7" y="7" width="34" height="7" rx="0.5" fill="#2563eb" opacity="0.8" />
        <rect x="11" y="17" width="26" height="8" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 1" />
      </>
    ),
  },
  {
    id: 'content',
    vi: 'Tiêu đề & Ý',
    en: 'Title & Content',
    svg: (
      <>
        <rect x="6" y="5" width="36" height="5" rx="0.5" fill="#2563eb" opacity="0.8" />
        <rect x="6" y="13" width="36" height="14" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1" />
        <line x1="9" y1="17" x2="36" y2="17" stroke="currentColor" strokeWidth="1" opacity="0.6" />
        <line x1="9" y1="21" x2="32" y2="21" stroke="currentColor" strokeWidth="1" opacity="0.6" />
        <line x1="9" y1="25" x2="28" y2="25" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      </>
    ),
  },
  {
    id: 'two_col',
    vi: '2 Cột',
    en: '2 Columns',
    svg: (
      <>
        <rect x="6" y="5" width="36" height="4.5" rx="0.5" fill="#2563eb" opacity="0.8" />
        <rect x="6" y="12" width="16.5" height="15" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1" />
        <rect x="25.5" y="12" width="16.5" height="15" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1" />
      </>
    ),
  },
  {
    id: 'kpi3',
    vi: '3 KPI',
    en: '3 KPI Cards',
    svg: (
      <>
        <rect x="6" y="5" width="36" height="4.5" rx="0.5" fill="#2563eb" opacity="0.8" />
        <rect x="6" y="13" width="10.5" height="13" rx="1" fill="#2563eb" opacity="0.3" stroke="#2563eb" strokeWidth="0.8" />
        <rect x="18.7" y="13" width="10.5" height="13" rx="1" fill="#059669" opacity="0.3" stroke="#059669" strokeWidth="0.8" />
        <rect x="31.5" y="13" width="10.5" height="13" rx="1" fill="#d97706" opacity="0.3" stroke="#d97706" strokeWidth="0.8" />
      </>
    ),
  },
  {
    id: 'process3',
    vi: 'Quy trình',
    en: '3-Step Process',
    svg: (
      <>
        <rect x="6" y="5" width="36" height="4.5" rx="0.5" fill="#2563eb" opacity="0.8" />
        <rect x="5" y="15" width="10" height="8" rx="1" fill="none" stroke="currentColor" strokeWidth="1" />
        <line x1="15.5" y1="19" x2="18.5" y2="19" stroke="#2563eb" strokeWidth="1.2" />
        <rect x="19" y="15" width="10" height="8" rx="1" fill="none" stroke="currentColor" strokeWidth="1" />
        <line x1="29.5" y1="19" x2="32.5" y2="19" stroke="#2563eb" strokeWidth="1.2" />
        <rect x="33" y="15" width="10" height="8" rx="1" fill="none" stroke="currentColor" strokeWidth="1" />
      </>
    ),
  },
  {
    id: 'quote',
    vi: 'Trích dẫn',
    en: 'Quote',
    svg: (
      <>
        <rect x="7" y="10" width="34" height="10" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 1" />
        <line x1="14" y1="24" x2="34" y2="24" stroke="#2563eb" strokeWidth="1.4" />
      </>
    ),
  },
];

export const VinaSlideClassicSidebar: React.FC<VinaSlideClassicSidebarProps> = ({
  lang,
  payload,
  activeSlide,
  selectedEl,
  themes,
  gradients,
  open,
  onToggleOpen,
  onSelectElement,
  onUpdateSlide,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onReorderElement,
  onSetTheme,
  onSetTransition,
  onApplyTransitionAll,
  onSetTransitionDuration,
  onPreviewTransition,
  onToggleShowSlideNumbers,
  onOpenMasterModal,
  onAddSlideFromPreset,
  onOpenAutoLayout,
  onTriggerImageUpload,
  onAddElement,
  onOpenDiagrams,
  onOpenLinkedChart,
  onOpenFontwork,
  onOpenEffects,
}) => {
  const vi = lang === 'vi';
  const [tab, setTab] = useState<ClassicSidebarTab>('properties');
  const [slideSectionOpen, setSlideSectionOpen] = useState(true);
  const [layoutsOpen, setLayoutsOpen] = useState(true);
  const [objectOpen, setObjectOpen] = useState(true);

  const bgMode: 'none' | 'color' | 'gradient' | 'pattern' = activeSlide?.bgGradient
    ? 'gradient'
    : activeSlide?.bgPattern && activeSlide.bgPattern !== 'none'
    ? 'pattern'
    : activeSlide?.bgOverride
    ? 'color'
    : 'none';

  const railItems: { id: ClassicSidebarTab; label: string; icon: React.ReactNode }[] = [
    { id: 'properties', label: vi ? 'Thuộc tính' : 'Properties', icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'styles', label: vi ? 'Chủ đề' : 'Styles', icon: <Palette className="w-4 h-4" /> },
    { id: 'gallery', label: vi ? 'Thư viện' : 'Gallery', icon: <Images className="w-4 h-4" /> },
    { id: 'navigator', label: vi ? 'Điều hướng' : 'Navigator', icon: <Compass className="w-4 h-4" /> },
    { id: 'transitions', label: vi ? 'Chuyển tiếp' : 'Slide Transition', icon: <Zap className="w-4 h-4" /> },
    { id: 'animations', label: vi ? 'Hiệu ứng' : 'Animation', icon: <Sparkles className="w-4 h-4" /> },
  ];

  const handleTabClick = (id: ClassicSidebarTab) => {
    if (open && tab === id) {
      onToggleOpen(false);
    } else {
      setTab(id);
      onToggleOpen(true);
    }
  };

  const tabTitle = railItems.find((i) => i.id === tab)?.label || (vi ? 'Thuộc tính' : 'Properties');
  const activeTransition: SlideTransition = activeSlide?.transitionOverride || payload.transition || 'fade';
  const durationMs = payload.transitionDurationMs ?? 600;

  return (
    <div className="hidden md:flex shrink-0 bg-[#f3f3f3] dark:bg-slate-900 border-l border-slate-300 dark:border-slate-700/80 select-none">
      {/* Main Docked Panel */}
      {open && (
        <div className="w-[248px] flex flex-col min-h-0 border-r border-slate-300/80 dark:border-slate-700/80 bg-[#f5f6f7] dark:bg-slate-900 text-[11.5px] text-slate-800 dark:text-slate-100">
          {/* Header */}
          <div className="flex items-center justify-between px-2.5 h-[28px] border-b border-slate-300/80 dark:border-slate-800 bg-[#eceef0] dark:bg-slate-950/60 shrink-0">
            <span className="font-bold text-[12px] tracking-tight truncate">{tabTitle}</span>
            <button
              type="button"
              onClick={() => onToggleOpen(false)}
              className="p-0.5 rounded hover:bg-slate-300/70 dark:hover:bg-slate-800 text-slate-500"
              title={vi ? 'Thu gọn bảng bên' : 'Collapse sidebar'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {/* TAB: PROPERTIES */}
            {tab === 'properties' && (
              <>
                {selectedEl && (
                  <section className="rounded-[3px] border border-slate-300/90 dark:border-slate-700 bg-white dark:bg-slate-950/40 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setObjectOpen((v) => !v)}
                      className="w-full flex items-center justify-between px-2 py-1 bg-[#e9edf1] dark:bg-slate-800 font-semibold text-left"
                    >
                      <span className="capitalize">
                        {vi ? `Đối tượng: ${selectedEl.type}` : `Object: ${selectedEl.type}`}
                      </span>
                      {objectOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    </button>
                    {objectOpen && (
                      <div className="p-2 space-y-2">
                        <div className="grid grid-cols-4 gap-1 text-[10.5px]">
                          <label className="space-y-0.5">
                            <span className="text-slate-500">X%</span>
                            <input
                              type="number"
                              value={Math.round(selectedEl.x)}
                              onChange={(e) => onUpdateElement(selectedEl.id, { x: Number(e.target.value) })}
                              className="w-full px-1 py-0.5 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-slate-500">Y%</span>
                            <input
                              type="number"
                              value={Math.round(selectedEl.y)}
                              onChange={(e) => onUpdateElement(selectedEl.id, { y: Number(e.target.value) })}
                              className="w-full px-1 py-0.5 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-slate-500">W%</span>
                            <input
                              type="number"
                              min={4}
                              value={Math.round(selectedEl.w)}
                              onChange={(e) => onUpdateElement(selectedEl.id, { w: Math.max(4, Number(e.target.value)) })}
                              className="w-full px-1 py-0.5 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-slate-500">H%</span>
                            <input
                              type="number"
                              min={2}
                              value={Math.round(selectedEl.h)}
                              onChange={(e) => onUpdateElement(selectedEl.id, { h: Math.max(2, Number(e.target.value)) })}
                              className="w-full px-1 py-0.5 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </label>
                        </div>

                        {(selectedEl.type === 'heading' || selectedEl.type === 'text' || selectedEl.type === 'bullets' || selectedEl.type === 'shape') && (
                          <div className="flex items-center gap-1 flex-wrap">
                            <input
                              type="number"
                              min={10}
                              max={72}
                              value={selectedEl.fontSize || 18}
                              onChange={(e) => onUpdateElement(selectedEl.id, { fontSize: Number(e.target.value) })}
                              className="w-12 px-1 py-0.5 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                              title={vi ? 'Cỡ chữ' : 'Font size'}
                            />
                            <button
                              type="button"
                              onClick={() => onUpdateElement(selectedEl.id, { bold: !selectedEl.bold })}
                              className={`p-1 rounded-[2px] border ${selectedEl.bold ? 'bg-orange-100 border-orange-400 text-[#B7472A]' : 'border-slate-300 dark:border-slate-700'}`}
                            >
                              <Bold className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateElement(selectedEl.id, { italic: !selectedEl.italic })}
                              className={`p-1 rounded-[2px] border ${selectedEl.italic ? 'bg-orange-100 border-orange-400 text-[#B7472A]' : 'border-slate-300 dark:border-slate-700'}`}
                            >
                              <Italic className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateElement(selectedEl.id, { align: 'left' })}
                              className={`p-1 rounded-[2px] border ${selectedEl.align === 'left' ? 'bg-orange-100 border-orange-400 text-[#B7472A]' : 'border-slate-300 dark:border-slate-700'}`}
                            >
                              <AlignLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateElement(selectedEl.id, { align: 'center' })}
                              className={`p-1 rounded-[2px] border ${selectedEl.align === 'center' ? 'bg-orange-100 border-orange-400 text-[#B7472A]' : 'border-slate-300 dark:border-slate-700'}`}
                            >
                              <AlignCenter className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateElement(selectedEl.id, { align: 'right' })}
                              className={`p-1 rounded-[2px] border ${selectedEl.align === 'right' ? 'bg-orange-100 border-orange-400 text-[#B7472A]' : 'border-slate-300 dark:border-slate-700'}`}
                            >
                              <AlignRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2">
                          <label className="flex items-center justify-between text-[11px] gap-1">
                            <span className="text-slate-600 dark:text-slate-300">{vi ? 'Màu chữ' : 'Text'}</span>
                            <input
                              type="color"
                              value={selectedEl.color?.startsWith('#') ? selectedEl.color : '#0f172a'}
                              onChange={(e) => onUpdateElement(selectedEl.id, { color: e.target.value })}
                              className="w-7 h-5 rounded border border-slate-300 cursor-pointer"
                            />
                          </label>
                          <label className="flex items-center justify-between text-[11px] gap-1">
                            <span className="text-slate-600 dark:text-slate-300">{vi ? 'Màu nền' : 'Fill'}</span>
                            <input
                              type="color"
                              value={selectedEl.bg?.startsWith('#') ? selectedEl.bg : '#ffffff'}
                              onChange={(e) => onUpdateElement(selectedEl.id, { bg: e.target.value, bgGradient: undefined })}
                              className="w-7 h-5 rounded border border-slate-300 cursor-pointer"
                            />
                          </label>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {ELEMENT_GRADIENTS.slice(0, 8).map((gr) => (
                            <button
                              key={gr.id}
                              type="button"
                              onClick={() => onUpdateElement(selectedEl.id, { bgGradient: gr.value || undefined })}
                              title={gr.label}
                              className={`w-5 h-5 rounded-[2px] border ${
                                (selectedEl.bgGradient || '') === gr.value ? 'border-[#B7472A] ring-1 ring-[#B7472A]' : 'border-slate-300'
                              }`}
                              style={{ background: gr.value || '#e2e8f0' }}
                            />
                          ))}
                        </div>

                        <label className="block space-y-0.5">
                          <div className="flex justify-between text-[10.5px] text-slate-500">
                            <span>{vi ? 'Độ mờ (Opacity)' : 'Opacity'}</span>
                            <span className="font-mono">{Math.round((selectedEl.opacity ?? 1) * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            value={Math.round((selectedEl.opacity ?? 1) * 100)}
                            onChange={(e) => onUpdateElement(selectedEl.id, { opacity: Number(e.target.value) / 100 })}
                            className="w-full accent-[#B7472A]"
                          />
                        </label>

                        <div className="flex items-center gap-1 flex-wrap pt-1 border-t border-slate-200 dark:border-slate-800">
                          <button type="button" onClick={() => onReorderElement('front')} className="px-1.5 py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10.5px]">
                            {vi ? 'Lên trên' : 'Front'}
                          </button>
                          <button type="button" onClick={() => onReorderElement('back')} className="px-1.5 py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10.5px]">
                            {vi ? 'Xuống dưới' : 'Back'}
                          </button>
                          <button type="button" onClick={() => onUpdateElement(selectedEl.id, { locked: !selectedEl.locked })} className="p-1 rounded-[2px] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title={vi ? 'Khóa/Mở khóa' : 'Lock'}>
                            {selectedEl.locked ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5" />}
                          </button>
                          <button type="button" onClick={() => onDuplicateElement(selectedEl)} className="p-1 rounded-[2px] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title={vi ? 'Nhân bản' : 'Duplicate'}>
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => onDeleteElement(selectedEl.id)} className="p-1 rounded-[2px] border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 ml-auto" title={vi ? 'Xóa' : 'Delete'}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* Slide Section (Mirrors Screenshot) */}
                <section className="rounded-[3px] border border-slate-300/90 dark:border-slate-700 bg-white dark:bg-slate-950/40 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setSlideSectionOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-2 py-1 bg-[#e9edf1] dark:bg-slate-800 font-semibold text-left"
                  >
                    <span>{vi ? 'Trang chiếu (Slide)' : 'Slide'}</span>
                    {slideSectionOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                  {slideSectionOpen && (
                    <div className="p-2 space-y-2">
                      <div className="grid grid-cols-[78px_1fr] items-center gap-1.5">
                        <span className="text-slate-600 dark:text-slate-300 text-right">{vi ? 'Định dạng:' : 'Format:'}</span>
                        <div className="px-1.5 py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px]">
                          Screen 16:9
                        </div>

                        <span className="text-slate-600 dark:text-slate-300 text-right">{vi ? 'Hướng:' : 'Orientation:'}</span>
                        <div className="px-1.5 py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px]">
                          {vi ? 'Ngang (Landscape)' : 'Landscape'}
                        </div>

                        <span className="text-slate-600 dark:text-slate-300 text-right">{vi ? 'Nền:' : 'Background:'}</span>
                        <select
                          value={bgMode}
                          onChange={(e) => {
                            const next = e.target.value;
                            if (next === 'none') {
                              onUpdateSlide((s) => ({ ...s, bgOverride: undefined, bgGradient: undefined, bgPattern: 'none' }));
                            } else if (next === 'color') {
                              onUpdateSlide((s) => ({ ...s, bgOverride: s.bgOverride || '#ffffff', bgGradient: undefined, bgPattern: 'none' }));
                            } else if (next === 'gradient') {
                              onUpdateSlide((s) => ({ ...s, bgGradient: s.bgGradient || gradients[1]?.value, bgPattern: 'none' }));
                            } else if (next === 'pattern') {
                              onUpdateSlide((s) => ({ ...s, bgPattern: 'dots' as SlideBgPattern, bgGradient: undefined }));
                            }
                          }}
                          className="w-full px-1.5 py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                        >
                          <option value="none">{vi ? 'Mặc định Theme' : 'None (Theme)'}</option>
                          <option value="color">{vi ? 'Màu đơn sắc' : 'Color'}</option>
                          <option value="gradient">{vi ? 'Dải màu Gradient' : 'Gradient'}</option>
                          <option value="pattern">{vi ? 'Họa tiết Pattern' : 'Pattern'}</option>
                        </select>
                      </div>

                      {bgMode === 'color' && (
                        <div className="flex items-center justify-between gap-2 pl-2">
                          <span className="text-[10.5px] text-slate-500">{vi ? 'Chọn màu nền:' : 'Fill Color:'}</span>
                          <input
                            type="color"
                            value={activeSlide?.bgOverride || '#ffffff'}
                            onChange={(e) => onUpdateSlide((s) => ({ ...s, bgOverride: e.target.value, bgGradient: undefined }))}
                            className="w-10 h-6 rounded border border-slate-300 cursor-pointer"
                          />
                        </div>
                      )}

                      {bgMode === 'gradient' && (
                        <div className="grid grid-cols-4 gap-1">
                          {gradients.filter((g) => g.value).map((gr) => (
                            <button
                              key={gr.id}
                              type="button"
                              onClick={() => onUpdateSlide((s) => ({ ...s, bgGradient: gr.value }))}
                              title={gr.label}
                              className={`h-6 rounded-[2px] border ${
                                activeSlide?.bgGradient === gr.value ? 'border-[#2563eb] ring-1 ring-[#2563eb]' : 'border-slate-300'
                              }`}
                              style={{ background: gr.value }}
                            />
                          ))}
                        </div>
                      )}

                      {bgMode === 'pattern' && (
                        <select
                          value={activeSlide?.bgPattern || 'none'}
                          onChange={(e) => onUpdateSlide((s) => ({ ...s, bgPattern: e.target.value as SlideBgPattern }))}
                          className="w-full px-1.5 py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                        >
                          {SLIDE_BG_PATTERNS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {vi ? p.vi : p.en}
                            </option>
                          ))}
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={onTriggerImageUpload}
                        className="w-full py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-[#f1f3f5] dark:bg-slate-800 hover:bg-[#e5f1fb] dark:hover:bg-slate-700 text-[11.5px] font-medium flex items-center justify-center gap-1.5"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
                        <span>{vi ? 'Chèn Hình ảnh...' : 'Insert Image...'}</span>
                      </button>

                      <div className="grid grid-cols-[78px_1fr] items-center gap-1.5 pt-1">
                        <span className="text-slate-600 dark:text-slate-300 text-right">Master Slide:</span>
                        <select
                          value={payload.theme}
                          onChange={(e) => onSetTheme(e.target.value as SlideThemeId)}
                          className="w-full px-1.5 py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                        >
                          {(Object.entries(themes) as [SlideThemeId, ThemeDef][]).map(([id, th]) => (
                            <option key={id} value={id}>
                              {vi ? th.nameVi : th.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1 pl-1 text-[11px]">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={payload.master?.showSlideNumbers ?? true}
                            onChange={onToggleShowSlideNumbers}
                            className="accent-[#2563eb]"
                          />
                          <span>{vi ? 'Hiển thị số trang chiếu' : 'Show Slide Numbers'}</span>
                        </label>
                      </div>

                      <button
                        type="button"
                        onClick={onOpenMasterModal}
                        className="w-full py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-[#f1f3f5] dark:bg-slate-800 hover:bg-[#e5f1fb] dark:hover:bg-slate-700 text-[11.5px] font-medium"
                      >
                        {vi ? 'Chế độ Master View' : 'Master View'}
                      </button>
                    </div>
                  )}
                </section>

                {/* Layouts Wireframe Grid (Mirrors LibreOffice Impress Screenshot) */}
                <section className="rounded-[3px] border border-slate-300/90 dark:border-slate-700 bg-white dark:bg-slate-950/40 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setLayoutsOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-2 py-1 bg-[#e9edf1] dark:bg-slate-800 font-semibold text-left"
                  >
                    <span>{vi ? 'Bố cục (Layouts)' : 'Layouts'}</span>
                    {layoutsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                  {layoutsOpen && (
                    <div className="p-2 space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        {LAYOUT_WIREFRAMES.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onAddSlideFromPreset(item.id)}
                            title={vi ? `Thêm Slide bố cục: ${item.vi}` : `Add ${item.en} slide`}
                            className="flex flex-col items-center p-1 rounded-[2px] border border-slate-300 dark:border-slate-700 hover:border-[#2563eb] hover:bg-blue-50/70 dark:hover:bg-blue-950/40 text-slate-600 dark:text-slate-300 transition-colors"
                          >
                            <svg viewBox="0 0 48 32" className="w-full h-auto">
                              {item.svg}
                            </svg>
                            <span className="text-[9px] truncate w-full text-center mt-0.5">{vi ? item.vi : item.en}</span>
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={onOpenAutoLayout}
                        className="w-full py-1 rounded-[2px] border border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-[11px] font-medium flex items-center justify-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{vi ? 'Tự động dàn trang thông minh' : 'Smart Auto-Layout'}</span>
                      </button>
                    </div>
                  )}
                </section>
              </>
            )}

            {/* TAB: STYLES / THEMES */}
            {tab === 'styles' && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {vi ? 'Chọn Chủ đề Master Slide' : 'Slide Master Themes'}
                </div>
                {(Object.entries(themes) as [SlideThemeId, ThemeDef][]).map(([id, th]) => {
                  const active = payload.theme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSetTheme(id)}
                      className={`w-full p-2 rounded-[3px] border text-left transition-colors ${
                        active
                          ? 'border-[#2563eb] ring-1 ring-[#2563eb]/40 bg-blue-50/40 dark:bg-blue-950/30'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-[11.5px] truncate">{vi ? th.nameVi : th.nameEn}</span>
                        {active && <span className="text-[9.5px] font-bold text-[#2563eb]">{vi ? 'Đang dùng' : 'Active'}</span>}
                      </div>
                      <div className="flex h-3 rounded-[2px] overflow-hidden border border-black/10">
                        <div className="flex-1" style={{ backgroundColor: th.bg }} />
                        <div className="w-6" style={{ backgroundColor: th.accent }} />
                        <div className="w-6" style={{ backgroundColor: th.cardBg }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* TAB: GALLERY / QUICK INSERT */}
            {tab === 'gallery' && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {vi ? 'Chèn nhanh thành phần' : 'Quick Insert Gallery'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={() => onAddElement('heading')} className="p-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 hover:bg-blue-50 text-[11px] font-medium text-left">
                    {vi ? 'Tiêu đề lớn' : 'Heading'}
                  </button>
                  <button type="button" onClick={() => onAddElement('text')} className="p-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 hover:bg-blue-50 text-[11px] font-medium text-left">
                    {vi ? 'Văn bản' : 'Text Box'}
                  </button>
                  <button type="button" onClick={() => onAddElement('kpi')} className="p-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 hover:bg-blue-50 text-[11px] font-medium text-left">
                    {vi ? 'Thẻ KPI' : 'KPI Card'}
                  </button>
                  <button type="button" onClick={() => onAddElement('table')} className="p-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 hover:bg-blue-50 text-[11px] font-medium text-left">
                    {vi ? 'Bảng số liệu' : 'Table'}
                  </button>
                  <button type="button" onClick={onTriggerImageUpload} className="p-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 hover:bg-blue-50 text-[11px] font-medium text-left">
                    {vi ? 'Hình ảnh...' : 'Image...'}
                  </button>
                  <button type="button" onClick={onOpenLinkedChart} className="p-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 hover:bg-blue-50 text-[11px] font-medium text-left">
                    {vi ? 'Biểu đồ' : 'Chart'}
                  </button>
                  <button type="button" onClick={onOpenDiagrams} className="p-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 hover:bg-blue-50 text-[11px] font-medium text-left">
                    {vi ? 'Sơ đồ SVG' : 'Diagrams'}
                  </button>
                  <button type="button" onClick={onOpenFontwork} className="p-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 hover:bg-blue-50 text-[11px] font-medium text-left">
                    Fontwork
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenEffects('shapes')}
                  className="w-full py-1.5 rounded-[3px] border border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold"
                >
                  {vi ? 'Mở Kho Hình khối & Blueprints' : 'Open Shapes & Blueprints'}
                </button>
              </div>
            )}

            {/* TAB: NAVIGATOR / LAYERS */}
            {tab === 'navigator' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <span>{vi ? 'Đối tượng trên Slide' : 'Slide Objects'}</span>
                  <span className="font-mono text-slate-400">{activeSlide?.elements.length || 0}</span>
                </div>
                {(!activeSlide || activeSlide.elements.length === 0) ? (
                  <div className="p-3 rounded-[3px] border border-dashed border-slate-300 dark:border-slate-700 text-center text-[11px] text-slate-500">
                    {vi ? 'Slide hiện đang trống.' : 'No objects on this slide.'}
                  </div>
                ) : (
                  [...activeSlide.elements].reverse().map((el) => {
                    const isSel = selectedEl?.id === el.id;
                    return (
                      <div
                        key={el.id}
                        onClick={() => onSelectElement(el.id)}
                        className={`flex items-center gap-1.5 px-2 py-1.5 rounded-[3px] border cursor-pointer ${
                          isSel
                            ? 'border-[#2563eb] bg-blue-50/70 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 hover:bg-slate-50'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="flex-1 truncate text-[11px]">
                          <strong className="capitalize mr-1">{el.type}</strong>
                          <span className="text-slate-500">{el.content?.slice(0, 18) || ''}</span>
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateElement(el.id, { locked: !el.locked });
                          }}
                          className="p-0.5 text-slate-400 hover:text-amber-600"
                        >
                          {el.locked ? <Lock className="w-3 h-3 text-amber-600" /> : <Unlock className="w-3 h-3" />}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB: SLIDE TRANSITION */}
            {tab === 'transitions' && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {vi ? 'Hiệu ứng chuyển tiếp Slide' : 'Slide Transition'}
                </div>
                <div className="grid grid-cols-2 gap-1 max-h-[260px] overflow-y-auto pr-0.5">
                  {SLIDE_TRANSITION_CATALOG.map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => onSetTransition(tr.id)}
                      className={`px-2 py-1.5 rounded-[3px] border text-left text-[11px] truncate ${
                        activeTransition === tr.id
                          ? 'border-[#2563eb] bg-blue-50 dark:bg-blue-950/50 text-[#1d4ed8] dark:text-blue-300 font-semibold'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/40 hover:bg-slate-100'
                      }`}
                    >
                      {vi ? tr.vi : tr.en}
                    </button>
                  ))}
                </div>
                <label className="block space-y-0.5 pt-1">
                  <div className="flex justify-between text-[10.5px] text-slate-500">
                    <span>{vi ? 'Thời lượng' : 'Duration'}</span>
                    <span className="font-mono">{(durationMs / 1000).toFixed(2)}s</span>
                  </div>
                  <input
                    type="range"
                    min={200}
                    max={1800}
                    step={100}
                    value={durationMs}
                    onChange={(e) => onSetTransitionDuration(Number(e.target.value))}
                    className="w-full accent-[#2563eb]"
                  />
                </label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={onPreviewTransition}
                    className="flex-1 py-1.5 rounded-[2px] border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold flex items-center justify-center gap-1"
                  >
                    <Play className="w-3 h-3" /> {vi ? 'Xem thử' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyTransitionAll(activeTransition)}
                    className="flex-1 py-1.5 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-[11px] font-medium"
                  >
                    {vi ? 'Áp dụng tất cả' : 'Apply to All'}
                  </button>
                </div>
              </div>
            )}

            {/* TAB: ANIMATIONS */}
            {tab === 'animations' && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {vi ? 'Hiệu ứng đối tượng' : 'Object Animation'}
                </div>
                {!selectedEl ? (
                  <div className="p-3 rounded-[3px] border border-dashed border-slate-300 dark:border-slate-700 text-center text-[11px] text-slate-500">
                    {vi ? 'Hãy chọn một đối tượng trên Slide để gắn hiệu ứng.' : 'Select an object on the slide to add animations.'}
                  </div>
                ) : (
                  <>
                    <div className="space-y-1">
                      <span className="text-[10.5px] text-slate-500">{vi ? 'Xuất hiện (Entrance)' : 'Entrance'}</span>
                      <select
                        value={selectedEl.animation?.effect || 'none'}
                        onChange={(e) =>
                          onUpdateElement(selectedEl.id, {
                            animation: {
                              effect: e.target.value as SlideAnimationEffect,
                              order: selectedEl.animation?.order ?? 1,
                              durationMs: selectedEl.animation?.durationMs,
                              delayMs: selectedEl.animation?.delayMs,
                              emphasis: selectedEl.animation?.emphasis,
                            },
                          })
                        }
                        className="w-full px-1.5 py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                      >
                        {SLIDE_ANIMATION_CATALOG.map((an) => (
                          <option key={an.id} value={an.id}>{vi ? an.vi : an.en}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10.5px] text-slate-500">{vi ? 'Nhấn mạnh (Emphasis)' : 'Emphasis'}</span>
                      <select
                        value={selectedEl.animation?.emphasis || 'none'}
                        onChange={(e) =>
                          onUpdateElement(selectedEl.id, {
                            animation: {
                              effect: selectedEl.animation?.effect || 'none',
                              order: selectedEl.animation?.order ?? 1,
                              durationMs: selectedEl.animation?.durationMs,
                              delayMs: selectedEl.animation?.delayMs,
                              emphasis: e.target.value as SlideEmphasisEffect,
                            },
                          })
                        }
                        className="w-full px-1.5 py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                      >
                        {SLIDE_EMPHASIS_CATALOG.map((em) => (
                          <option key={em.id} value={em.id}>{vi ? em.vi : em.en}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10.5px] text-slate-500">{vi ? 'Thứ tự xuất hiện (Step)' : 'Reveal Step'}</span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={selectedEl.animation?.order ?? 0}
                        onChange={(e) =>
                          onUpdateElement(selectedEl.id, {
                            animation: {
                              effect: selectedEl.animation?.effect || 'none',
                              order: Math.max(0, Number(e.target.value)),
                              durationMs: selectedEl.animation?.durationMs,
                              delayMs: selectedEl.animation?.delayMs,
                              emphasis: selectedEl.animation?.emphasis,
                            },
                          })
                        }
                        className="w-full px-1.5 py-1 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenEffects('timeline')}
                      className="w-full py-1.5 rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-[11px] font-medium"
                    >
                      {vi ? 'Mở Dòng thời gian Hiệu ứng...' : 'Open Animation Timeline...'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Rightmost Vertical Icon Rail (LibreOffice Impress Style) */}
      <div className="w-[32px] flex flex-col items-center py-1.5 gap-1 bg-[#f0f2f4] dark:bg-slate-950 shrink-0">
        {railItems.map((item) => {
          const active = open && tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabClick(item.id)}
              title={item.label}
              className={`w-[26px] h-[26px] flex items-center justify-center rounded-[3px] border transition-colors ${
                active
                  ? 'bg-[#cfe4fa] dark:bg-orange-900/60 border-[#7cb5eb] dark:border-orange-500 text-slate-950 dark:text-orange-100'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-[#e5f1fb] dark:hover:bg-slate-800'
              }`}
            >
              {item.icon}
            </button>
          );
        })}
      </div>
    </div>
  );
};
