import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeftRight,
  ArrowRight,
  Box,
  Circle,
  Cloud,
  CornerDownRight,
  Crop,
  Cylinder,
  Diamond,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Grid3x3,
  Heart,
  Hexagon,
  Link2,
  Magnet,
  MessageSquare,
  Minus,
  MousePointer2,
  PaintBucket,
  Paintbrush,
  PenTool,
  Play,
  Printer,
  RotateCcw,
  RotateCw,
  Search,
  Smile,
  SpellCheck2,
  Square,
  Star,
  Triangle,
  Type,
  ZoomIn,
  ZoomOut,
  FileDown,
} from 'lucide-react';
import type { AppLanguage, SlideElement, SlideShapeKind } from '../types';

export interface VinaSlideDrawingBarProps {
  lang: AppLanguage;
  selectedEl: SlideElement | null;
  showCanvasGrid: boolean;
  snapToGrid: boolean;
  formatPainterActive: boolean;
  zoomPct: number;
  activeSlideSkipped?: boolean;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onToggleFormatPainter: () => void;
  onZoomChange: (pct: number) => void;
  onToggleSkipSlide: () => void;
  onStartFromCurrent: () => void;
  onExportPdf: () => void;
  onPrint: () => void;
  onOpenFindReplace: () => void;
  onOpenSpellCheck: () => void;
  onOpenSymbols: () => void;
  onOpenFontwork: () => void;
  onOpenHyperlink: () => void;
  onClearSelection: () => void;
  onInsertQuickShape: (kind: SlideShapeKind) => void;
  onUpdateSelected: (patch: Partial<SlideElement>) => void;
  onReorderSelected: (dir: 'front' | 'back') => void;
  onDistribute: (axis: 'horizontal' | 'vertical') => void;
  onOpenEffectsShapes?: () => void;
}

const CROP_OPTIONS: { id: NonNullable<SlideElement['cropShape']>; vi: string; en: string }[] = [
  { id: 'none', vi: 'Gốc', en: 'Original' },
  { id: 'rounded', vi: 'Bo góc', en: 'Rounded' },
  { id: 'circle', vi: 'Tròn', en: 'Circle' },
  { id: 'arch', vi: 'Vòm', en: 'Arch' },
  { id: 'diamond', vi: 'Thoi', en: 'Diamond' },
  { id: 'hexagon', vi: 'Lục giác', en: 'Hexagon' },
  { id: 'star', vi: 'Ngôi sao', en: 'Star' },
];

export const VinaSlideDrawingBar: React.FC<VinaSlideDrawingBarProps> = ({
  lang,
  selectedEl,
  showCanvasGrid,
  snapToGrid,
  formatPainterActive,
  zoomPct,
  activeSlideSkipped,
  onToggleGrid,
  onToggleSnap,
  onToggleFormatPainter,
  onZoomChange,
  onToggleSkipSlide,
  onStartFromCurrent,
  onExportPdf,
  onPrint,
  onOpenFindReplace,
  onOpenSpellCheck,
  onOpenSymbols,
  onOpenFontwork,
  onOpenHyperlink,
  onClearSelection,
  onInsertQuickShape,
  onUpdateSelected,
  onReorderSelected,
  onDistribute,
  onOpenEffectsShapes,
}) => {
  const isVi = lang === 'vi';
  const quickShapes: { kind: SlideShapeKind; titleVi: string; titleEn: string; icon: React.ReactNode }[] = [
    { kind: 'line', titleVi: 'Đường kẻ thẳng', titleEn: 'Line', icon: <Minus className="w-3.5 h-3.5 -rotate-45" /> },
    { kind: 'arrow_line', titleVi: 'Mũi tên thẳng', titleEn: 'Arrow Line', icon: <ArrowRight className="w-3.5 h-3.5" /> },
    { kind: 'double_arrow', titleVi: 'Mũi tên 2 chiều', titleEn: 'Double Arrow', icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
    { kind: 'connector_elbow', titleVi: 'Đường nối góc', titleEn: 'Elbow Connector', icon: <CornerDownRight className="w-3.5 h-3.5" /> },
    { kind: 'rect', titleVi: 'Hình chữ nhật', titleEn: 'Rectangle', icon: <Square className="w-3.5 h-3.5" /> },
    { kind: 'circle', titleVi: 'Hình tròn / Elip', titleEn: 'Ellipse', icon: <Circle className="w-3.5 h-3.5" /> },
    { kind: 'diamond', titleVi: 'Hình thoi (Lưu đồ)', titleEn: 'Diamond', icon: <Diamond className="w-3.5 h-3.5" /> },
    { kind: 'triangle', titleVi: 'Tam giác', titleEn: 'Triangle', icon: <Triangle className="w-3.5 h-3.5" /> },
    { kind: 'hexagon', titleVi: 'Lục giác', titleEn: 'Hexagon', icon: <Hexagon className="w-3.5 h-3.5" /> },
    { kind: 'callout', titleVi: 'Khung chú thích', titleEn: 'Callout', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { kind: 'star', titleVi: 'Ngôi sao', titleEn: 'Star', icon: <Star className="w-3.5 h-3.5" /> },
    { kind: 'smile', titleVi: 'Biểu tượng mặt cười', titleEn: 'Smiley', icon: <Smile className="w-3.5 h-3.5" /> },
    { kind: 'cloud', titleVi: 'Đám mây ý tưởng', titleEn: 'Cloud', icon: <Cloud className="w-3.5 h-3.5" /> },
    { kind: 'heart', titleVi: 'Trái tim', titleEn: 'Heart', icon: <Heart className="w-3.5 h-3.5" /> },
    { kind: 'cylinder', titleVi: 'Hình trụ 3D', titleEn: '3D Cylinder', icon: <Cylinder className="w-3.5 h-3.5" /> },
  ];

  const btnBase =
    'p-1.5 rounded-md transition-colors text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 hover:text-slate-950 dark:hover:text-white shrink-0';
  const btnActive =
    'p-1.5 rounded-md transition-colors bg-orange-100 dark:bg-orange-950/70 text-[#B7472A] dark:text-orange-300 ring-1 ring-orange-400/70 shrink-0';

  return (
    <div className="hidden md:flex flex-col bg-slate-50/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 px-2.5 py-1 gap-1 shrink-0 select-none">
      {/* Row A: Drawing Shapes, Connectors, Utilities, Grid/Snap, Proofing & Show */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={onClearSelection}
          className={!selectedEl ? btnActive : btnBase}
          title={isVi ? 'Con trỏ chọn đối tượng' : 'Select'}
        >
          <MousePointer2 className="w-3.5 h-3.5" />
        </button>

        {/* Zoom Controls */}
        <div className="flex items-center gap-0.5 px-1 border-l border-slate-200 dark:border-slate-700 shrink-0">
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(50, zoomPct - 15))}
            className={btnBase}
            title={isVi ? 'Thu nhỏ sân khấu' : 'Zoom out'}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <select
            value={zoomPct}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            className="text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-1 py-0.5 text-slate-700 dark:text-slate-200 tabular-nums"
            title={isVi ? 'Tỷ lệ phóng đại' : 'Canvas zoom'}
          >
            <option value={50}>50%</option>
            <option value={75}>75%</option>
            <option value={100}>{isVi ? 'Vừa' : 'Fit'}</option>
            <option value={115}>115%</option>
            <option value={135}>135%</option>
            <option value={160}>160%</option>
          </select>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(160, zoomPct + 15))}
            className={btnBase}
            title={isVi ? 'Phóng to sân khấu' : 'Zoom in'}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Grid, Snap, Format Painter, Find/Replace, Spell Check */}
        <div className="flex items-center gap-0.5 pl-1.5 border-l border-slate-200 dark:border-slate-700 shrink-0">
          <button
            type="button"
            onClick={onToggleGrid}
            className={showCanvasGrid ? btnActive : btnBase}
            title={isVi ? 'Bật / tắt lưới căn chỉnh trên Slide' : 'Show Grid'}
          >
            <Grid3x3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleSnap}
            className={snapToGrid ? btnActive : btnBase}
            title={isVi ? 'Bắt dính lưới nam châm (bước 2.5%)' : 'Snap to Grid'}
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleFormatPainter}
            disabled={!selectedEl && !formatPainterActive}
            className={`${formatPainterActive ? btnActive : btnBase} disabled:opacity-35`}
            title={
              formatPainterActive
                ? isVi
                  ? 'Đang bật Sao chép định dạng — bấm vào đối tượng đích'
                  : 'Format Painter active — click target element'
                : isVi
                ? 'Sao chép định dạng (chọn đối tượng nguồn trước)'
                : 'Clone Formatting (Format Painter)'
            }
          >
            <Paintbrush className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenFindReplace}
            className={btnBase}
            title={isVi ? 'Tìm & Thay thế trên toàn bộ bài trình chiếu' : 'Find & Replace'}
          >
            <Search className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenSpellCheck}
            className={btnBase}
            title={isVi ? 'Kiểm tra chính tả & khoảng trắng (Việt/Anh)' : 'Spelling Check'}
          >
            <SpellCheck2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Insert Specials: Symbol Ω, Fontwork F, Hyperlink */}
        <div className="flex items-center gap-0.5 pl-1.5 border-l border-slate-200 dark:border-slate-700 shrink-0">
          <button
            type="button"
            onClick={onOpenSymbols}
            className={`${btnBase} px-1.5 text-xs font-serif font-bold`}
            title={isVi ? 'Chèn ký tự đặc biệt & biểu tượng (Ω)' : 'Insert Special Symbol'}
          >
            Ω
          </button>
          <button
            type="button"
            onClick={onOpenFontwork}
            className={`${btnBase} px-1.5 inline-flex items-center gap-0.5 text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400`}
            title={isVi ? 'Chèn chữ nghệ thuật 3D / Gradient (Fontwork)' : 'Insert Fontwork WordArt'}
          >
            <Type className="w-3.5 h-3.5" />
            <span>F</span>
          </button>
          <button
            type="button"
            onClick={onOpenHyperlink}
            disabled={!selectedEl}
            className={`${selectedEl?.hyperlink ? btnActive : btnBase} disabled:opacity-35`}
            title={isVi ? 'Gắn siêu liên kết web hoặc nhảy tới Slide' : 'Insert Hyperlink'}
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Quick Vector Shapes & Connectors Palette */}
        <div className="flex items-center gap-0.5 pl-1.5 border-l border-slate-200 dark:border-slate-700 shrink-0">
          {quickShapes.map((sh) => (
            <button
              key={sh.kind}
              type="button"
              onClick={() => onInsertQuickShape(sh.kind)}
              className={btnBase}
              title={isVi ? `Vẽ ${sh.titleVi}` : sh.titleEn}
            >
              {sh.icon}
            </button>
          ))}
          {onOpenEffectsShapes && (
            <button
              type="button"
              onClick={onOpenEffectsShapes}
              className={`${btnBase} px-1.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-0.5`}
              title={isVi ? 'Mở kho hình khối & mẫu Slide' : 'More Shapes'}
            >
              <PenTool className="w-3 h-3" />
              <span>+</span>
            </button>
          )}
        </div>

        {/* Right Quick Controls: Hide Slide, Present from Current, PDF, Print */}
        <div className="ml-auto flex items-center gap-0.5 pl-1.5 border-l border-slate-200 dark:border-slate-700 shrink-0">
          <button
            type="button"
            onClick={onToggleSkipSlide}
            className={activeSlideSkipped ? btnActive : btnBase}
            title={activeSlideSkipped ? (isVi ? 'Hiện lại Slide khi trình chiếu' : 'Show Slide') : isVi ? 'Ẩn Slide này khi trình chiếu' : 'Hide Slide'}
          >
            {activeSlideSkipped ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onStartFromCurrent}
            className={`${btnBase} px-1.5 inline-flex items-center gap-1 text-[10.5px] font-bold text-[#B7472A] dark:text-orange-400`}
            title={isVi ? 'Trình chiếu bắt đầu từ Slide hiện tại' : 'Start from Current Slide'}
          >
            <Play className="w-3 h-3 fill-current" />
            <span className="hidden xl:inline">{isVi ? 'Từ trang này' : 'From here'}</span>
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            className={btnBase}
            title={isVi ? 'Xuất PDF nhanh' : 'Export PDF'}
          >
            <FileDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
          </button>
          <button
            type="button"
            onClick={onPrint}
            className={btnBase}
            title={isVi ? 'In bản trình chiếu' : 'Print'}
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Row B: Contextual Stroke, Fill, 3D Extrude, Flip, Rotate, Crop & Align */}
      {selectedEl && (
        <div className="flex items-center gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800 overflow-x-auto no-scrollbar text-[10.5px]">
          <span className="text-slate-400 font-bold uppercase tracking-wider shrink-0">
            {isVi ? 'Vẽ & Biến đổi:' : 'Draw:'}
          </span>

          {/* Border / Stroke Width + Style + Color */}
          <select
            value={selectedEl.borderWidth ?? 0}
            onChange={(e) => onUpdateSelected({ borderWidth: Number(e.target.value) })}
            className="px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono"
            title={isVi ? 'Độ dày đường viền' : 'Stroke width'}
          >
            <option value={0}>{isVi ? 'Không viền' : 'No border'}</option>
            <option value={1}>1px</option>
            <option value={2}>2px</option>
            <option value={3}>3px</option>
            <option value={4}>4px</option>
            <option value={6}>6px</option>
            <option value={8}>8px</option>
          </select>

          <select
            value={selectedEl.borderStyle || 'solid'}
            onChange={(e) =>
              onUpdateSelected({ borderStyle: e.target.value as 'solid' | 'dashed' | 'dotted' })
            }
            className="px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            title={isVi ? 'Kiểu nét viền' : 'Line style'}
          >
            <option value="solid">{isVi ? 'Nét liền' : 'Solid'}</option>
            <option value="dashed">{isVi ? 'Nét đứt' : 'Dashed'}</option>
            <option value="dotted">{isVi ? 'Nét chấm' : 'Dotted'}</option>
          </select>

          <label className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer" title={isVi ? 'Màu đường viền' : 'Stroke color'}>
            <PenTool className="w-3 h-3 text-slate-500" />
            <input
              type="color"
              value={selectedEl.borderColor || '#0f172a'}
              onChange={(e) =>
                onUpdateSelected({
                  borderColor: e.target.value,
                  borderWidth: selectedEl.borderWidth || 2,
                })
              }
              className="w-4 h-4 border-0 cursor-pointer bg-transparent"
            />
          </label>

          <label className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer" title={isVi ? 'Màu tô nền' : 'Fill color'}>
            <PaintBucket className="w-3 h-3 text-slate-500" />
            <input
              type="color"
              value={selectedEl.bg || '#2563eb'}
              onChange={(e) => onUpdateSelected({ bg: e.target.value, bgGradient: undefined })}
              className="w-4 h-4 border-0 cursor-pointer bg-transparent"
            />
          </label>

          {/* 3D Extrusion Toggle */}
          <button
            type="button"
            onClick={() => onUpdateSelected({ extrude3d: !selectedEl.extrude3d })}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-semibold ${
              selectedEl.extrude3d
                ? 'border-indigo-500 bg-indigo-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
            title={isVi ? 'Bật / tắt hiệu ứng nổi 3D (Extrusion)' : 'Toggle 3D Extrusion'}
          >
            <Box className="w-3 h-3" />
            <span>3D</span>
          </button>

          {/* Rotate Quick Presets & Flip H/V */}
          <div className="flex items-center gap-0.5 pl-1.5 border-l border-slate-200 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateSelected({ rotation: ((selectedEl.rotation || 0) - 90) % 360 })}
              className={btnBase}
              title={isVi ? 'Xoay trái 90°' : 'Rotate -90°'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateSelected({ rotation: ((selectedEl.rotation || 0) + 90) % 360 })}
              className={btnBase}
              title={isVi ? 'Xoay phải 90°' : 'Rotate +90°'}
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateSelected({ flipH: !selectedEl.flipH })}
              className={selectedEl.flipH ? btnActive : btnBase}
              title={isVi ? 'Lật ngang' : 'Flip Horizontal'}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateSelected({ flipV: !selectedEl.flipV })}
              className={selectedEl.flipV ? btnActive : btnBase}
              title={isVi ? 'Lật dọc' : 'Flip Vertical'}
            >
              <FlipVertical2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Image Crop Shape Selector */}
          {selectedEl.type === 'image' && (
            <div className="flex items-center gap-1 pl-1.5 border-l border-slate-200 dark:border-slate-700 shrink-0">
              <Crop className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              <select
                value={selectedEl.cropShape || 'none'}
                onChange={(e) =>
                  onUpdateSelected({
                    cropShape: e.target.value as SlideElement['cropShape'],
                  })
                }
                className="px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                title={isVi ? 'Cắt ảnh theo hình khối' : 'Crop to shape'}
              >
                {CROP_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isVi ? opt.vi : opt.en}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Align & Arrange */}
          <div className="flex items-center gap-0.5 pl-1.5 border-l border-slate-200 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateSelected({ x: 4 })}
              className={btnBase}
              title={isVi ? 'Căn sát trái' : 'Align Left'}
            >
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected({ x: Math.max(0, Math.round((50 - selectedEl.w / 2) * 10) / 10) })
              }
              className={btnBase}
              title={isVi ? 'Căn giữa ngang' : 'Align Center'}
            >
              <AlignCenter className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected({ x: Math.max(0, Math.round((96 - selectedEl.w) * 10) / 10) })
              }
              className={btnBase}
              title={isVi ? 'Căn sát phải' : 'Align Right'}
            >
              <AlignRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDistribute('horizontal')}
              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 font-semibold"
              title={isVi ? 'Dàn đều khoảng cách ngang (3+ đối tượng)' : 'Distribute H'}
            >
              ⇄
            </button>
            <button
              type="button"
              onClick={() => onDistribute('vertical')}
              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 font-semibold"
              title={isVi ? 'Dàn đều khoảng cách dọc (3+ đối tượng)' : 'Distribute V'}
            >
              ⇅
            </button>
            <button
              type="button"
              onClick={() => onReorderSelected('front')}
              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 font-semibold"
              title={isVi ? 'Đưa lên trên cùng' : 'Bring to Front'}
            >
              ▲
            </button>
            <button
              type="button"
              onClick={() => onReorderSelected('back')}
              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 font-semibold"
              title={isVi ? 'Đưa xuống dưới cùng' : 'Send to Back'}
            >
              ▼
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
