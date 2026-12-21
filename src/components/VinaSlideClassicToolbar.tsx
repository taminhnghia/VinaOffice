import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Check,
  ChevronDown,
  Clipboard,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FilePlus2,
  FileText,
  FolderOpen,
  GitBranch,
  Grid3x3,
  Hash,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LayoutPanelTop,
  Link2,
  Magnet,
  Maximize2,
  Paintbrush,
  PanelRight,
  Play,
  Plus,
  Presentation,
  Printer,
  QrCode,
  Redo2,
  Save,
  Scissors,
  Search,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  SpellCheck2,
  Square,
  Table2,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Video,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import type { AppLanguage, SlideElement, SlideItem, SlideShapeKind } from '../types';

export type SlideClassicMenuId =
  | 'file'
  | 'edit'
  | 'view'
  | 'insert'
  | 'format'
  | 'slide'
  | 'slideshow'
  | 'tools'
  | 'window'
  | 'help';

interface ClassicMenuItem {
  id: string;
  label: string;
  shortcut?: string;
  icon?: React.ReactNode;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  separatorAfter?: boolean;
  onClick: () => void;
}

export interface VinaSlideClassicToolbarProps {
  lang: AppLanguage;
  activeSlide?: SlideItem;
  activeIdx: number;
  slidesCount: number;
  selectedEl: SlideElement | null;
  canUndo: boolean;
  canRedo: boolean;
  exportingPptx: boolean;
  showCanvasGrid: boolean;
  snapToGrid: boolean;
  showSlidesPane: boolean;
  showPropertiesSidebar: boolean;
  showDrawingBar: boolean;
  showGridView: boolean;
  showLayersPanel: boolean;
  showLayoutPicker: boolean;
  formatPainterActive: boolean;
  showAiPanel: boolean;
  onSwitchToRibbon: () => void;
  onOpenBackstage: (tab: 'new' | 'export' | 'print') => void;
  onSaveNow?: () => void;
  onExportPptx: () => void;
  onExportHtml: () => void;
  onExportHandout: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onDuplicateElement: () => void;
  onDeleteElement: () => void;
  onToggleFormatPainter: () => void;
  onOpenFindReplace: () => void;
  onOpenSpellCheck: () => void;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onToggleSlidesPane: () => void;
  onTogglePropertiesSidebar: () => void;
  onToggleDrawingBar: () => void;
  onToggleGridView: () => void;
  onToggleLayersPanel: () => void;
  onToggleLayoutPicker: () => void;
  onOpenMasterModal: () => void;
  onOpenAutoLayout: () => void;
  onOpenSmartArt: () => void;
  onOpenEffects: (tab: 'shapes' | 'blueprints' | 'timeline') => void;
  onOpenDiagrams: () => void;
  onOpenUltimateMedia: () => void;
  onOpenStudioExtra: () => void;
  onOpenApex: () => void;
  onOpenAiPanel: () => void;
  onOpenQaModal: () => void;
  onOpenLinkedChart: () => void;
  onOpenSymbols: () => void;
  onOpenFontwork: () => void;
  onOpenHyperlink: () => void;
  onAddElement: (type: SlideElement['type']) => void;
  onInsertQuickShape: (kind: SlideShapeKind) => void;
  onTriggerImageUpload: () => void;
  onAddSlide: () => void;
  onDuplicateSlide: () => void;
  onDeleteSlide: () => void;
  onMoveSlide: (delta: -1 | 1) => void;
  onToggleSkipSlide: () => void;
  onReorderElement: (dir: 'front' | 'back') => void;
  onDistribute: (axis: 'horizontal' | 'vertical') => void;
  onStartFromBeginning: () => void;
  onStartFromCurrent: () => void;
  onOpenPresenterStudio: () => void;
  onPreviewTransition: () => void;
  onResetZoom: () => void;
  onShareLink?: () => void;
  onClose?: () => void;
}

export const VinaSlideClassicToolbar: React.FC<VinaSlideClassicToolbarProps> = (props) => {
  const {
    lang,
    activeSlide,
    activeIdx,
    slidesCount,
    selectedEl,
    canUndo,
    canRedo,
    exportingPptx,
    showCanvasGrid,
    snapToGrid,
    showSlidesPane,
    showPropertiesSidebar,
    showDrawingBar,
    showGridView,
    showLayersPanel,
    showLayoutPicker,
    formatPainterActive,
    showAiPanel,
  } = props;

  const vi = lang === 'vi';
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [openMenu, setOpenMenu] = useState<SlideClassicMenuId | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top: number }>({ left: 8, top: 80 });
  const [popover, setPopover] = useState<{ id: 'save' | 'shapes' | 'slide'; left: number; top: number } | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setPopover(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setPopover(null);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const openMenuAt = (id: SlideClassicMenuId, el: HTMLElement) => {
    if (openMenu === id) {
      setOpenMenu(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setPopover(null);
    setMenuPos({
      left: Math.min(Math.max(6, r.left), Math.max(6, window.innerWidth - 260)),
      top: r.bottom + 2,
    });
    setOpenMenu(id);
  };

  const togglePopoverAt = (id: 'save' | 'shapes' | 'slide', el: HTMLElement) => {
    if (popover?.id === id) {
      setPopover(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setOpenMenu(null);
    setPopover({
      id,
      left: Math.min(Math.max(6, r.left), Math.max(6, window.innerWidth - 210)),
      top: r.bottom + 2,
    });
  };

  const run = (fn: () => void) => {
    setOpenMenu(null);
    setPopover(null);
    fn();
  };

  const menus: { id: SlideClassicMenuId; label: string; items: ClassicMenuItem[] }[] = [
    {
      id: 'file',
      label: vi ? 'Tệp' : 'File',
      items: [
        { id: 'new', label: vi ? 'Mới / Mẫu trình chiếu...' : 'New / Templates...', shortcut: 'Ctrl+N', icon: <FilePlus2 className="w-3.5 h-3.5" />, onClick: () => props.onOpenBackstage('new') },
        { id: 'save', label: vi ? 'Lưu bản trình bày' : 'Save', shortcut: 'Ctrl+S', icon: <Save className="w-3.5 h-3.5" />, onClick: () => (props.onSaveNow ? props.onSaveNow() : props.onExportPptx()), separatorAfter: true },
        { id: 'pptx', label: vi ? 'Xuất PowerPoint (.PPTX)' : 'Export PowerPoint (.PPTX)', icon: <Download className="w-3.5 h-3.5 text-orange-600" />, onClick: props.onExportPptx },
        { id: 'pdf', label: vi ? 'Xuất PDF / Hình ảnh...' : 'Export PDF / Options...', icon: <FileDown className="w-3.5 h-3.5 text-rose-600" />, onClick: () => props.onOpenBackstage('export') },
        { id: 'html', label: vi ? 'Xuất trang Web (.HTML)' : 'Export Web (.HTML)', icon: <FileText className="w-3.5 h-3.5" />, onClick: props.onExportHtml },
        { id: 'handout', label: vi ? 'Tài liệu phát tay / → VinaDoc' : 'Handout / → VinaDoc', icon: <BookOpen className="w-3.5 h-3.5 text-blue-600" />, onClick: props.onExportHandout, separatorAfter: true },
        { id: 'print', label: vi ? 'Xem trước & In...' : 'Print...', shortcut: 'Ctrl+P', icon: <Printer className="w-3.5 h-3.5" />, onClick: () => props.onOpenBackstage('print') },
        ...(props.onShareLink ? [{ id: 'share', label: vi ? 'Sao chép liên kết chia sẻ' : 'Copy Share Link', icon: <Link2 className="w-3.5 h-3.5 text-orange-600" />, onClick: props.onShareLink, separatorAfter: Boolean(props.onClose) }] : []),
        ...(props.onClose ? [{ id: 'close', label: vi ? 'Đóng tài liệu' : 'Close Document', icon: <X className="w-3.5 h-3.5" />, danger: true, onClick: props.onClose }] : []),
      ],
    },
    {
      id: 'edit',
      label: vi ? 'Sửa' : 'Edit',
      items: [
        { id: 'undo', label: vi ? 'Hoàn tác' : 'Undo', shortcut: 'Ctrl+Z', disabled: !canUndo, icon: <Undo2 className="w-3.5 h-3.5" />, onClick: props.onUndo },
        { id: 'redo', label: vi ? 'Làm lại' : 'Redo', shortcut: 'Ctrl+Y', disabled: !canRedo, icon: <Redo2 className="w-3.5 h-3.5" />, onClick: props.onRedo, separatorAfter: true },
        { id: 'dup_el', label: vi ? 'Nhân bản đối tượng' : 'Duplicate Object', shortcut: 'Ctrl+D', disabled: !selectedEl, icon: <Copy className="w-3.5 h-3.5" />, onClick: props.onDuplicateElement },
        { id: 'del_el', label: vi ? 'Xóa đối tượng đang chọn' : 'Delete Selected', shortcut: 'Del', disabled: !selectedEl, danger: true, icon: <Trash2 className="w-3.5 h-3.5" />, onClick: props.onDeleteElement, separatorAfter: true },
        { id: 'painter', label: vi ? 'Sao chép định dạng (Format Painter)' : 'Clone Formatting', active: formatPainterActive, icon: <Paintbrush className="w-3.5 h-3.5" />, onClick: props.onToggleFormatPainter, separatorAfter: true },
        { id: 'find', label: vi ? 'Tìm & Thay thế...' : 'Find & Replace...', shortcut: 'Ctrl+H', icon: <Search className="w-3.5 h-3.5" />, onClick: props.onOpenFindReplace },
      ],
    },
    {
      id: 'view',
      label: vi ? 'Xem' : 'View',
      items: [
        { id: 'ribbon_mode', label: vi ? 'Chuyển sang Giao diện Ribbon hiện đại' : 'Switch to Ribbon UI', icon: <LayoutPanelTop className="w-3.5 h-3.5 text-orange-600" />, onClick: props.onSwitchToRibbon, separatorAfter: true },
        { id: 'pane_slides', label: vi ? 'Ngăn danh sách Slides (trái)' : 'Slide Pane (Left)', active: showSlidesPane, icon: <PanelRight className="w-3.5 h-3.5 rotate-180" />, onClick: props.onToggleSlidesPane },
        { id: 'pane_props', label: vi ? 'Bảng Thuộc tính (phải)' : 'Properties Sidebar (Right)', active: showPropertiesSidebar, icon: <PanelRight className="w-3.5 h-3.5" />, onClick: props.onTogglePropertiesSidebar },
        { id: 'bar_draw', label: vi ? 'Thanh công cụ Vẽ (Drawing)' : 'Drawing Toolbar', active: showDrawingBar, icon: <Shapes className="w-3.5 h-3.5" />, onClick: props.onToggleDrawingBar },
        { id: 'pane_layers', label: vi ? 'Quản lý Lớp đối tượng (Layers)' : 'Layers Panel', active: showLayersPanel, icon: <Layers className="w-3.5 h-3.5" />, onClick: props.onToggleLayersPanel, separatorAfter: true },
        { id: 'grid_sorter', label: vi ? 'Sắp xếp dạng Lưới (Slide Sorter)' : 'Slide Sorter Grid', active: showGridView, icon: <LayoutGrid className="w-3.5 h-3.5" />, onClick: props.onToggleGridView },
        { id: 'master', label: vi ? 'Chỉnh sửa Master Slide...' : 'Slide Master...', icon: <SlidersHorizontal className="w-3.5 h-3.5" />, onClick: props.onOpenMasterModal, separatorAfter: true },
        { id: 'grid', label: vi ? 'Hiển thị lưới tọa độ' : 'Display Grid', active: showCanvasGrid, icon: <Grid3x3 className="w-3.5 h-3.5" />, onClick: props.onToggleGrid },
        { id: 'snap', label: vi ? 'Hút theo lưới (Snap to Grid)' : 'Snap to Grid', active: snapToGrid, icon: <Magnet className="w-3.5 h-3.5" />, onClick: props.onToggleSnap },
        { id: 'zoom_reset', label: vi ? 'Đặt lại tỷ lệ 100%' : 'Reset Zoom 100%', icon: <Maximize2 className="w-3.5 h-3.5" />, onClick: props.onResetZoom },
      ],
    },
    {
      id: 'insert',
      label: vi ? 'Chèn' : 'Insert',
      items: [
        { id: 'ins_heading', label: vi ? 'Tiêu đề lớn' : 'Heading Box', icon: <TypeIcon className="w-3.5 h-3.5" />, onClick: () => props.onAddElement('heading') },
        { id: 'ins_text', label: vi ? 'Hộp văn bản (Text Box)' : 'Text Box', shortcut: 'F2', icon: <TypeIcon className="w-3.5 h-3.5" />, onClick: () => props.onAddElement('text') },
        { id: 'ins_bullets', label: vi ? 'Danh sách gạch đầu dòng' : 'Bullet List', icon: <FileText className="w-3.5 h-3.5" />, onClick: () => props.onAddElement('bullets'), separatorAfter: true },
        { id: 'ins_img', label: vi ? 'Hình ảnh từ máy...' : 'Image...', icon: <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onTriggerImageUpload },
        { id: 'ins_table', label: vi ? 'Bảng dữ liệu' : 'Table', icon: <Table2 className="w-3.5 h-3.5 text-blue-600" />, onClick: () => props.onAddElement('table') },
        { id: 'ins_chart', label: vi ? 'Biểu đồ liên kết VinaSheet...' : 'Linked Sheet Chart...', icon: <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />, onClick: props.onOpenLinkedChart },
        { id: 'ins_kpi', label: vi ? 'Thẻ KPI nổi bật' : 'KPI Card', icon: <Sparkles className="w-3.5 h-3.5 text-amber-600" />, onClick: () => props.onAddElement('kpi') },
        { id: 'ins_video', label: vi ? 'Video / Âm thanh / Thuyết minh...' : 'Audio / Video / Voiceover...', icon: <Video className="w-3.5 h-3.5 text-rose-600" />, onClick: props.onOpenUltimateMedia, separatorAfter: true },
        { id: 'ins_shape', label: vi ? 'Kho Hình khối & Effects...' : 'Shapes & Effects...', icon: <Shapes className="w-3.5 h-3.5" />, onClick: () => props.onOpenEffects('shapes') },
        { id: 'ins_smartart', label: vi ? 'Sơ đồ SmartArt...' : 'SmartArt Diagram...', icon: <GitBranch className="w-3.5 h-3.5 text-violet-600" />, onClick: props.onOpenSmartArt },
        { id: 'ins_diagrams', label: vi ? 'Sơ đồ Doanh nghiệp (SVG)...' : 'Business Diagrams...', icon: <GitBranch className="w-3.5 h-3.5 text-purple-600" />, onClick: props.onOpenDiagrams },
        { id: 'ins_fontwork', label: vi ? 'Chữ nghệ thuật (Fontwork)...' : 'Fontwork...', icon: <Wand2 className="w-3.5 h-3.5" />, onClick: props.onOpenFontwork },
        { id: 'ins_sym', label: vi ? 'Ký hiệu đặc biệt...' : 'Special Character...', icon: <Hash className="w-3.5 h-3.5" />, onClick: props.onOpenSymbols },
        { id: 'ins_link', label: vi ? 'Siêu liên kết...' : 'Hyperlink...', disabled: !selectedEl, shortcut: 'Ctrl+K', icon: <Link2 className="w-3.5 h-3.5" />, onClick: props.onOpenHyperlink },
      ],
    },
    {
      id: 'format',
      label: vi ? 'Định dạng' : 'Format',
      items: [
        { id: 'fmt_front', label: vi ? 'Đưa lên trên cùng' : 'Bring to Front', disabled: !selectedEl, icon: <Layers className="w-3.5 h-3.5" />, onClick: () => props.onReorderElement('front') },
        { id: 'fmt_back', label: vi ? 'Đưa xuống dưới cùng' : 'Send to Back', disabled: !selectedEl, icon: <Layers className="w-3.5 h-3.5 opacity-60" />, onClick: () => props.onReorderElement('back'), separatorAfter: true },
        { id: 'fmt_dh', label: vi ? 'Phân bổ đều theo chiều ngang' : 'Distribute Horizontally', icon: <SlidersHorizontal className="w-3.5 h-3.5" />, onClick: () => props.onDistribute('horizontal') },
        { id: 'fmt_dv', label: vi ? 'Phân bổ đều theo chiều dọc' : 'Distribute Vertically', icon: <SlidersHorizontal className="w-3.5 h-3.5 rotate-90" />, onClick: () => props.onDistribute('vertical'), separatorAfter: true },
        { id: 'fmt_fontwork', label: vi ? 'Kiểu chữ nghệ thuật (Fontwork)' : 'Fontwork Style', icon: <Wand2 className="w-3.5 h-3.5" />, onClick: props.onOpenFontwork },
        { id: 'fmt_effects', label: vi ? 'Hiệu ứng Hình khối & Timeline...' : 'Shapes & Effects Studio...', icon: <Zap className="w-3.5 h-3.5 text-amber-600" />, onClick: () => props.onOpenEffects('shapes') },
        { id: 'fmt_blueprints', label: vi ? 'Mẫu Slide Blueprints...' : 'Slide Blueprints...', icon: <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />, onClick: () => props.onOpenEffects('blueprints') },
      ],
    },
    {
      id: 'slide',
      label: vi ? 'Trang chiếu' : 'Slide',
      items: [
        { id: 'sl_new', label: vi ? 'Thêm trang chiếu mới' : 'New Slide', shortcut: 'Ctrl+M', icon: <Plus className="w-3.5 h-3.5 text-orange-600" />, onClick: props.onAddSlide },
        { id: 'sl_dup', label: vi ? 'Nhân bản trang chiếu hiện tại' : 'Duplicate Slide', icon: <Copy className="w-3.5 h-3.5" />, onClick: props.onDuplicateSlide },
        { id: 'sl_del', label: vi ? 'Xóa trang chiếu này' : 'Delete Slide', disabled: slidesCount <= 1, danger: true, icon: <Trash2 className="w-3.5 h-3.5" />, onClick: props.onDeleteSlide, separatorAfter: true },
        { id: 'sl_layout', label: vi ? 'Chọn nhanh bố cục Slide' : 'Slide Layouts...', active: showLayoutPicker, icon: <LayoutGrid className="w-3.5 h-3.5" />, onClick: props.onToggleLayoutPicker },
        { id: 'sl_autolayout', label: vi ? 'Tự động dàn trang thông minh' : 'Smart Auto-Layout...', icon: <Sparkles className="w-3.5 h-3.5 text-indigo-600" />, onClick: props.onOpenAutoLayout },
        { id: 'sl_master', label: vi ? 'Thuộc tính Master Slide...' : 'Master Slide...', icon: <SlidersHorizontal className="w-3.5 h-3.5" />, onClick: props.onOpenMasterModal, separatorAfter: true },
        { id: 'sl_up', label: vi ? 'Di chuyển lên trên' : 'Move Slide Up', disabled: activeIdx <= 0, icon: <ChevronDown className="w-3.5 h-3.5 rotate-180" />, onClick: () => props.onMoveSlide(-1) },
        { id: 'sl_down', label: vi ? 'Di chuyển xuống dưới' : 'Move Slide Down', disabled: activeIdx >= slidesCount - 1, icon: <ChevronDown className="w-3.5 h-3.5" />, onClick: () => props.onMoveSlide(1) },
        { id: 'sl_skip', label: activeSlide?.skipped ? (vi ? 'Bỏ ẩn trang chiếu này' : 'Show Slide') : (vi ? 'Ẩn trang chiếu khi trình chiếu' : 'Hide Slide'), active: Boolean(activeSlide?.skipped), icon: activeSlide?.skipped ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />, onClick: props.onToggleSkipSlide },
      ],
    },
    {
      id: 'slideshow',
      label: vi ? 'Trình chiếu' : 'Slide Show',
      items: [
        { id: 'ss_first', label: vi ? 'Bắt đầu từ trang đầu tiên' : 'Start from First Slide', shortcut: 'F5', icon: <Play className="w-3.5 h-3.5 text-orange-600" />, onClick: props.onStartFromBeginning },
        { id: 'ss_cur', label: vi ? 'Bắt đầu từ trang hiện tại' : 'Start from Current Slide', shortcut: 'Shift+F5', icon: <Presentation className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onStartFromCurrent, separatorAfter: true },
        { id: 'ss_presenter', label: vi ? 'Presenter Studio & QR Điều khiển' : 'Presenter Studio & QR Remote', icon: <QrCode className="w-3.5 h-3.5" />, onClick: props.onOpenPresenterStudio },
        { id: 'ss_preview', label: vi ? 'Xem thử hiệu ứng chuyển tiếp' : 'Preview Transition', icon: <Zap className="w-3.5 h-3.5 text-indigo-600" />, onClick: props.onPreviewTransition },
        { id: 'ss_qa', label: vi ? 'Hỏi đáp khán giả (Q&A)' : 'Audience Q&A', icon: <Sparkles className="w-3.5 h-3.5" />, onClick: props.onOpenQaModal },
      ],
    },
    {
      id: 'tools',
      label: vi ? 'Công cụ' : 'Tools',
      items: [
        { id: 'tl_spell', label: vi ? 'Kiểm tra chính tả Tiếng Việt' : 'Spelling Check', shortcut: 'F7', icon: <SpellCheck2 className="w-3.5 h-3.5 text-emerald-600" />, onClick: props.onOpenSpellCheck },
        { id: 'tl_timeline', label: vi ? 'Dòng thời gian hiệu ứng...' : 'Animation Timeline...', icon: <Zap className="w-3.5 h-3.5" />, onClick: () => props.onOpenEffects('timeline'), separatorAfter: true },
        { id: 'tl_ai', label: vi ? 'Trợ lý thiết kế AI Slide' : 'AI Slide Designer', active: showAiPanel, icon: <Sparkles className="w-3.5 h-3.5 text-orange-600" />, onClick: props.onOpenAiPanel },
        { id: 'tl_studio', label: vi ? 'Studio Pro (Poll QR, Brand Kit)' : 'Studio Pro (Poll QR, Brand Kit)', icon: <Sparkles className="w-3.5 h-3.5 text-indigo-600" />, onClick: props.onOpenStudioExtra },
        { id: 'tl_apex', label: vi ? 'VinaSlide Apex (What-If, Pitch, Video)' : 'VinaSlide Apex AI', icon: <Sparkles className="w-3.5 h-3.5 text-amber-500" />, onClick: props.onOpenApex },
      ],
    },
    {
      id: 'window',
      label: vi ? 'Cửa sổ' : 'Window',
      items: [
        { id: 'wn_classic', label: vi ? 'Giao diện Cổ điển (Đang bật)' : 'Classic Impress UI (Active)', active: true, icon: <Check className="w-3.5 h-3.5 text-orange-600" />, onClick: () => {} },
        { id: 'wn_ribbon', label: vi ? 'Chuyển sang Giao diện Ribbon' : 'Switch to Ribbon UI', icon: <LayoutPanelTop className="w-3.5 h-3.5" />, onClick: props.onSwitchToRibbon, separatorAfter: true },
        { id: 'wn_slides', label: vi ? 'Ẩn/Hiện ngăn Slides' : 'Toggle Slides Pane', active: showSlidesPane, onClick: props.onToggleSlidesPane },
        { id: 'wn_props', label: vi ? 'Ẩn/Hiện bảng Thuộc tính' : 'Toggle Properties Sidebar', active: showPropertiesSidebar, onClick: props.onTogglePropertiesSidebar },
        { id: 'wn_draw', label: vi ? 'Ẩn/Hiện thanh Vẽ' : 'Toggle Drawing Toolbar', active: showDrawingBar, onClick: props.onToggleDrawingBar },
      ],
    },
    {
      id: 'help',
      label: vi ? 'Trợ giúp' : 'Help',
      items: [
        { id: 'hp_keys', label: vi ? 'Phím tắt: F5 Chiếu · Ctrl+M Trang mới · Ctrl+Z Hoàn tác' : 'Shortcuts: F5 Present · Ctrl+M New Slide', onClick: () => {} },
        { id: 'hp_about', label: vi ? 'VinaSlide Classic Workspace (tương thích LibreOffice Impress)' : 'VinaSlide Classic Workspace', onClick: () => {} },
      ],
    },
  ];

  const activeMenuObj = menus.find((m) => m.id === openMenu) || null;

  const iconBtn = (active = false, disabled = false) =>
    `inline-flex items-center justify-center h-[24px] w-[24px] rounded-[3px] border border-transparent transition-colors shrink-0 ${
      disabled
        ? 'opacity-35 cursor-not-allowed'
        : active
        ? 'bg-[#cfe4fa] dark:bg-orange-900/60 border-[#7cb5eb] dark:border-orange-500 text-slate-900 dark:text-orange-100'
        : 'text-slate-700 dark:text-slate-200 hover:bg-[#e5f1fb] dark:hover:bg-slate-800 hover:border-[#b8d6f3] dark:hover:border-slate-600'
    }`;

  const sep = <div className="h-[18px] w-px bg-slate-300 dark:bg-slate-700 mx-[3px] shrink-0" />;

  return (
    <div ref={rootRef} className="hidden md:flex flex-col select-none shrink-0 relative z-30">
      {/* Row 1: Classic Menu Bar (LibreOffice Impress Style) */}
      <div className="flex items-center justify-between h-[26px] px-1.5 bg-[#f3f3f3] dark:bg-slate-900 border-b border-slate-300/90 dark:border-slate-700/80 text-[12px]">
        <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
          {menus.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={(e) => openMenuAt(m.id, e.currentTarget)}
              onMouseEnter={(e) => {
                if (openMenu && openMenu !== m.id) openMenuAt(m.id, e.currentTarget);
              }}
              className={`px-2 py-[2px] rounded-[3px] whitespace-nowrap transition-colors ${
                openMenu === m.id
                  ? 'bg-[#cce4f7] dark:bg-orange-900/50 text-slate-950 dark:text-white font-medium'
                  : 'text-slate-800 dark:text-slate-200 hover:bg-[#e5f1fb] dark:hover:bg-slate-800'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 shrink-0 pl-2">
          <button
            type="button"
            onClick={props.onPreviewTransition}
            className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-[3px] text-[11px] font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/60 whitespace-nowrap"
            title={vi ? 'Xem thử hiệu ứng chuyển tiếp' : 'Preview Transition'}
          >
            <Zap className="w-3 h-3" />
            <span className="hidden lg:inline">{vi ? 'Xem thử' : 'Preview'}</span>
          </button>
          <button
            type="button"
            onClick={props.onStartFromBeginning}
            className="inline-flex items-center gap-1 px-2 py-[2px] rounded-[3px] bg-[#B7472A] hover:bg-[#993920] text-white text-[11px] font-semibold whitespace-nowrap"
            title={vi ? 'Trình chiếu từ đầu (F5)' : 'Start Slide Show (F5)'}
          >
            <Play className="w-3 h-3 fill-current" />
            <span>{vi ? 'Chiếu' : 'Present'}</span>
          </button>
          <button
            type="button"
            onClick={props.onSwitchToRibbon}
            className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-[3px] border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-medium whitespace-nowrap"
            title={vi ? 'Chuyển sang Giao diện Ribbon hiện đại' : 'Switch to Modern Ribbon Menu'}
          >
            <LayoutPanelTop className="w-3.5 h-3.5 text-[#B7472A] dark:text-orange-400" />
            <span>Ribbon</span>
          </button>
          {props.onShareLink && (
            <button
              type="button"
              onClick={props.onShareLink}
              className="p-1 rounded-[3px] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              title={vi ? 'Sao chép liên kết chia sẻ' : 'Copy Share Link'}
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
          )}
          {props.onClose && (
            <button
              type="button"
              onClick={props.onClose}
              className="p-1 rounded-[3px] hover:bg-rose-600 hover:text-white text-slate-600 dark:text-slate-300"
              title={vi ? 'Đóng tài liệu' : 'Close Document'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Standard Icon Toolbar (Matches LibreOffice Impress Screenshot) */}
      <div className="flex items-center gap-[2px] h-[32px] px-1.5 bg-[#f8f9fa] dark:bg-slate-900/95 border-b border-slate-300/80 dark:border-slate-700/80 overflow-x-auto no-scrollbar">
        <button type="button" onClick={() => props.onOpenBackstage('new')} className={iconBtn()} title={vi ? 'Tạo mới / Mẫu trình chiếu' : 'New'}>
          <FilePlus2 className="w-[15px] h-[15px] text-[#B7472A] dark:text-orange-400" />
        </button>
        <button type="button" onClick={() => props.onOpenBackstage('new')} className={iconBtn()} title={vi ? 'Mở tệp / Mẫu' : 'Open'}>
          <FolderOpen className="w-[15px] h-[15px] text-amber-600" />
        </button>
        <button
          type="button"
          onClick={(e) => togglePopoverAt('save', e.currentTarget)}
          className={`${iconBtn()} w-auto px-1 gap-0.5`}
          title={vi ? 'Lưu / Xuất .PPTX' : 'Save / Export'}
        >
          <Save className="w-[15px] h-[15px] text-violet-700 dark:text-violet-400" />
          <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
        </button>
        <button type="button" onClick={() => props.onOpenBackstage('export')} className={iconBtn()} title={vi ? 'Xuất PDF trực tiếp' : 'Export Directly as PDF'}>
          <FileDown className="w-[15px] h-[15px] text-rose-600" />
        </button>
        <button type="button" onClick={() => props.onOpenBackstage('print')} className={iconBtn()} title={vi ? 'In bản trình bày (Ctrl+P)' : 'Print'}>
          <Printer className="w-[15px] h-[15px]" />
        </button>

        {sep}

        <button type="button" onClick={props.onDeleteElement} disabled={!selectedEl} className={iconBtn(false, !selectedEl)} title={vi ? 'Xóa / Cắt đối tượng' : 'Cut / Delete'}>
          <Scissors className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={props.onDuplicateElement} disabled={!selectedEl} className={iconBtn(false, !selectedEl)} title={vi ? 'Nhân bản đối tượng (Ctrl+D)' : 'Duplicate'}>
          <Copy className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={props.onDuplicateSlide} className={iconBtn()} title={vi ? 'Nhân bản Slide hiện tại' : 'Paste / Duplicate Slide'}>
          <Clipboard className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={props.onToggleFormatPainter} disabled={!selectedEl && !formatPainterActive} className={iconBtn(formatPainterActive, !selectedEl && !formatPainterActive)} title={vi ? 'Sao chép định dạng (Format Painter)' : 'Clone Formatting'}>
          <Paintbrush className="w-[14px] h-[14px] text-amber-600" />
        </button>

        {sep}

        <button type="button" onClick={props.onUndo} disabled={!canUndo} className={iconBtn(false, !canUndo)} title={vi ? 'Hoàn tác (Ctrl+Z)' : 'Undo'}>
          <Undo2 className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={props.onRedo} disabled={!canRedo} className={iconBtn(false, !canRedo)} title={vi ? 'Làm lại (Ctrl+Y)' : 'Redo'}>
          <Redo2 className="w-[14px] h-[14px]" />
        </button>

        {sep}

        <button type="button" onClick={props.onOpenFindReplace} className={iconBtn()} title={vi ? 'Tìm & Thay thế (Ctrl+H)' : 'Find and Replace'}>
          <Search className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={props.onOpenSpellCheck} className={iconBtn()} title={vi ? 'Kiểm tra chính tả (F7)' : 'Spelling'}>
          <SpellCheck2 className="w-[14px] h-[14px] text-emerald-600" />
        </button>

        {sep}

        <button type="button" onClick={props.onToggleGrid} className={iconBtn(showCanvasGrid)} title={vi ? 'Hiển thị lưới' : 'Display Grid'}>
          <Grid3x3 className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={props.onToggleSnap} className={iconBtn(snapToGrid)} title={vi ? 'Hút theo lưới (Snap to Grid)' : 'Snap to Grid'}>
          <Magnet className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={props.onOpenMasterModal} className={iconBtn()} title={vi ? 'Chỉnh sửa Master Slide' : 'Master Slide'}>
          <SlidersHorizontal className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={props.onToggleSlidesPane} className={iconBtn(showSlidesPane)} title={vi ? 'Bật/Tắt ngăn Slides trái' : 'Toggle Slides Pane'}>
          <PanelRight className="w-[14px] h-[14px] rotate-180" />
        </button>

        {sep}

        <button type="button" onClick={props.onStartFromBeginning} className={iconBtn()} title={vi ? 'Trình chiếu từ trang đầu (F5)' : 'Start from First Slide (F5)'}>
          <Play className="w-[14px] h-[14px] text-emerald-600 fill-emerald-600" />
        </button>
        <button type="button" onClick={props.onStartFromCurrent} className={iconBtn()} title={vi ? 'Trình chiếu từ trang hiện tại (Shift+F5)' : 'Start from Current Slide (Shift+F5)'}>
          <Presentation className="w-[14px] h-[14px] text-orange-600" />
        </button>

        {sep}

        <button type="button" onClick={() => props.onAddElement('table')} className={iconBtn()} title={vi ? 'Chèn bảng' : 'Insert Table'}>
          <Table2 className="w-[14px] h-[14px] text-blue-600" />
        </button>
        <button type="button" onClick={props.onTriggerImageUpload} className={iconBtn()} title={vi ? 'Chèn hình ảnh' : 'Insert Image'}>
          <ImageIcon className="w-[14px] h-[14px] text-sky-600" />
        </button>
        <button type="button" onClick={props.onOpenUltimateMedia} className={iconBtn()} title={vi ? 'Chèn Video / Âm thanh / Thuyết minh' : 'Insert Audio or Video'}>
          <Video className="w-[14px] h-[14px] text-rose-600" />
        </button>
        <button type="button" onClick={props.onOpenLinkedChart} className={iconBtn()} title={vi ? 'Chèn biểu đồ' : 'Insert Chart'}>
          <BarChart3 className="w-[14px] h-[14px] text-orange-500" />
        </button>

        {sep}

        <button type="button" onClick={() => props.onAddElement('text')} className={iconBtn()} title={vi ? 'Chèn hộp văn bản (Text Box)' : 'Insert Text Box'}>
          <TypeIcon className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={props.onOpenSymbols} className={iconBtn()} title={vi ? 'Ký hiệu đặc biệt' : 'Special Character'}>
          <Hash className="w-[14px] h-[14px]" />
        </button>
        <button type="button" onClick={props.onOpenFontwork} className={iconBtn()} title={vi ? 'Chữ nghệ thuật (Fontwork)' : 'Insert Fontwork'}>
          <Wand2 className="w-[14px] h-[14px] text-blue-700 dark:text-blue-400" />
        </button>
        <button type="button" onClick={props.onOpenHyperlink} disabled={!selectedEl} className={iconBtn(false, !selectedEl)} title={vi ? 'Chèn liên kết (Ctrl+K)' : 'Insert Hyperlink'}>
          <Link2 className="w-[14px] h-[14px]" />
        </button>
        <button
          type="button"
          onClick={(e) => togglePopoverAt('shapes', e.currentTarget)}
          className={`${iconBtn()} w-auto px-1 gap-0.5`}
          title={vi ? 'Chèn hình khối nhanh' : 'Insert Shape'}
        >
          <Shapes className="w-[14px] h-[14px] text-indigo-600" />
          <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
        </button>

        {sep}

        <button
          type="button"
          onClick={(e) => togglePopoverAt('slide', e.currentTarget)}
          className={`${iconBtn()} w-auto px-1 gap-0.5`}
          title={vi ? 'Trang chiếu mới / Bố cục' : 'New Slide'}
        >
          <Plus className="w-[14px] h-[14px] text-[#B7472A]" />
          <ChevronDown className="w-2.5 h-2.5 text-slate-500" />
        </button>
        <button type="button" onClick={props.onDuplicateSlide} className={iconBtn()} title={vi ? 'Nhân bản trang chiếu' : 'Duplicate Slide'}>
          <Copy className="w-[13.5px] h-[13.5px] text-slate-600" />
        </button>
        <button type="button" onClick={props.onDeleteSlide} disabled={slidesCount <= 1} className={iconBtn(false, slidesCount <= 1)} title={vi ? 'Xóa trang chiếu' : 'Delete Slide'}>
          <Trash2 className="w-[13.5px] h-[13.5px] text-rose-500" />
        </button>
        <button type="button" onClick={props.onTogglePropertiesSidebar} className={iconBtn(showPropertiesSidebar)} title={vi ? 'Bật/Tắt bảng Thuộc tính phải' : 'Toggle Properties Sidebar'}>
          <PanelRight className="w-[14px] h-[14px] text-[#B7472A] dark:text-orange-400" />
        </button>

        {sep}

        <button
          type="button"
          onClick={props.onOpenAiPanel}
          className={`inline-flex items-center gap-1 h-[22px] px-2 rounded-[3px] text-[11px] font-semibold whitespace-nowrap shrink-0 border ${
            showAiPanel
              ? 'bg-orange-600 text-white border-orange-600'
              : 'bg-orange-50 dark:bg-orange-950/50 border-orange-300 dark:border-orange-700 text-[#B7472A] dark:text-orange-300 hover:bg-orange-100'
          }`}
          title={vi ? 'Trợ lý AI tạo Slide' : 'AI Slide Assistant'}
        >
          <Sparkles className="w-3 h-3" />
          <span className="hidden xl:inline">AI Slide</span>
        </button>
      </div>

      {/* Fixed Menu Dropdown */}
      {activeMenuObj && (
        <div
          style={{ left: menuPos.left, top: menuPos.top }}
          className="fixed z-[120] min-w-[250px] max-h-[75vh] overflow-y-auto rounded-[4px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl py-1 text-[12px] text-slate-800 dark:text-slate-100"
        >
          {activeMenuObj.items.map((item) => (
            <React.Fragment key={item.id}>
              <button
                type="button"
                disabled={item.disabled}
                onClick={() => run(item.onClick)}
                className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-4 text-left disabled:opacity-40 ${
                  item.danger
                    ? 'hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600'
                    : item.active
                    ? 'bg-orange-50 dark:bg-orange-950/40 text-[#B7472A] dark:text-orange-300 font-medium'
                    : 'hover:bg-[#e5f1fb] dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-4 flex items-center justify-center shrink-0 text-slate-500">
                    {item.icon || (item.active ? <Check className="w-3.5 h-3.5 text-orange-600" /> : null)}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.shortcut && <span className="text-[10.5px] font-mono text-slate-400 shrink-0">{item.shortcut}</span>}
              </button>
              {item.separatorAfter && <div className="my-1 border-t border-slate-200 dark:border-slate-800" />}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Fixed Split Popovers */}
      {popover && (
        <div
          style={{ left: popover.left, top: popover.top }}
          className="fixed z-[120] w-[200px] rounded-[4px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-1 text-[12px] text-slate-800 dark:text-slate-100"
        >
          {popover.id === 'save' && (
            <div className="space-y-0.5">
              {props.onSaveNow && (
                <button type="button" onClick={() => run(props.onSaveNow!)} className="w-full px-2 py-1.5 rounded hover:bg-[#e5f1fb] dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                  <Save className="w-3.5 h-3.5 text-violet-600" /> {vi ? 'Lưu ngay (Ctrl+S)' : 'Save Now'}
                </button>
              )}
              <button type="button" disabled={exportingPptx} onClick={() => run(props.onExportPptx)} className="w-full px-2 py-1.5 rounded hover:bg-[#e5f1fb] dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Download className="w-3.5 h-3.5 text-orange-600" /> {vi ? 'Xuất PowerPoint (.PPTX)' : 'Export .PPTX'}
              </button>
              <button type="button" onClick={() => run(() => props.onOpenBackstage('export'))} className="w-full px-2 py-1.5 rounded hover:bg-[#e5f1fb] dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <FileDown className="w-3.5 h-3.5 text-rose-600" /> {vi ? 'Xuất PDF...' : 'Export PDF...'}
              </button>
              <button type="button" onClick={() => run(props.onExportHtml)} className="w-full px-2 py-1.5 rounded hover:bg-[#e5f1fb] dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <FileText className="w-3.5 h-3.5 text-slate-500" /> {vi ? 'Xuất Web (.HTML)' : 'Export .HTML'}
              </button>
            </div>
          )}
          {popover.id === 'shapes' && (
            <div className="space-y-0.5">
              {(
                [
                  { id: 'rect', vi: 'Hình chữ nhật', en: 'Rectangle' },
                  { id: 'circle', vi: 'Hình tròn / Elip', en: 'Circle / Ellipse' },
                  { id: 'triangle', vi: 'Tam giác', en: 'Triangle' },
                  { id: 'diamond', vi: 'Hình thoi', en: 'Diamond' },
                  { id: 'arrow_right', vi: 'Mũi tên khối', en: 'Block Arrow' },
                  { id: 'callout', vi: 'Hộp thoại Callout', en: 'Callout' },
                  { id: 'star', vi: 'Ngôi sao', en: 'Star' },
                ] as { id: SlideShapeKind; vi: string; en: string }[]
              ).map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => run(() => props.onInsertQuickShape(sh.id))}
                  className="w-full px-2 py-1.5 rounded hover:bg-[#e5f1fb] dark:hover:bg-slate-800 flex items-center gap-2 text-left"
                >
                  <Square className="w-3.5 h-3.5 text-indigo-600" /> {vi ? sh.vi : sh.en}
                </button>
              ))}
              <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
              <button type="button" onClick={() => run(() => props.onOpenEffects('shapes'))} className="w-full px-2 py-1.5 rounded hover:bg-orange-50 dark:hover:bg-slate-800 flex items-center gap-2 text-left text-[#B7472A] dark:text-orange-300 font-medium">
                <Sparkles className="w-3.5 h-3.5" /> {vi ? 'Mở kho Effects & Shapes...' : 'More Shapes...'}
              </button>
            </div>
          )}
          {popover.id === 'slide' && (
            <div className="space-y-0.5">
              <button type="button" onClick={() => run(props.onAddSlide)} className="w-full px-2 py-1.5 rounded hover:bg-[#e5f1fb] dark:hover:bg-slate-800 flex items-center gap-2 text-left font-medium">
                <Plus className="w-3.5 h-3.5 text-orange-600" /> {vi ? 'Trang chiếu mới' : 'New Slide'}
              </button>
              <button type="button" onClick={() => run(props.onDuplicateSlide)} className="w-full px-2 py-1.5 rounded hover:bg-[#e5f1fb] dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Copy className="w-3.5 h-3.5" /> {vi ? 'Nhân bản trang hiện tại' : 'Duplicate Slide'}
              </button>
              <button type="button" onClick={() => run(props.onToggleLayoutPicker)} className="w-full px-2 py-1.5 rounded hover:bg-[#e5f1fb] dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" /> {vi ? 'Chọn bố cục mẫu...' : 'Choose Layout...'}
              </button>
              <button type="button" onClick={() => run(props.onOpenAutoLayout)} className="w-full px-2 py-1.5 rounded hover:bg-[#e5f1fb] dark:hover:bg-slate-800 flex items-center gap-2 text-left">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" /> {vi ? 'Tự động dàn trang AI' : 'Smart Auto-Layout'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
