import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Circle,
  Download,
  Eraser,
  Grid,
  Highlighter,
  Minus,
  MousePointer2,
  Pencil,
  Presentation,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import type { MeetRemoteCursor, MeetWbItem, MeetWbTool } from '../types/meet';
import type { PptPayload } from '../types';

interface VinaMeetWhiteboardProps {
  items: MeetWbItem[];
  cursors: Record<string, MeetRemoteCursor>;
  selfName: string;
  roomTitle: string;
  isVi: boolean;
  onAddItem: (item: MeetWbItem) => void;
  onUpdateItem: (item: MeetWbItem) => void;
  onDeleteItem: (id: string) => void;
  onClearBoard: () => void;
  onCursorMove: (x: number, y: number) => void;
  onCreatePptDoc?: (title: string, payload: PptPayload, folder?: string) => void;
  onNotify?: (msg: string) => void;
}

const BOARD_W = 1440;
const BOARD_H = 860;

const PALETTE = [
  '#0f172a',
  '#2563eb',
  '#059669',
  '#dc2626',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#db2777',
];

const STICKY_BG: Record<string, string> = {
  '#d97706': '#fef3c7',
  '#2563eb': '#dbeafe',
  '#059669': '#d1fae5',
  '#dc2626': '#ffe4e6',
  '#7c3aed': '#ede9fe',
  '#0891b2': '#cffafe',
  '#db2777': '#fce7f3',
  '#0f172a': '#f1f5f9',
};

function drawItem(ctx: CanvasRenderingContext2D, item: MeetWbItem, isPreview = false) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (isPreview) ctx.globalAlpha = 0.85;

  if (item.kind === 'pen' || item.kind === 'highlighter') {
    const pts = item.points || [];
    if (pts.length === 0) {
      ctx.restore();
      return;
    }
    if (item.kind === 'highlighter') {
      ctx.globalAlpha = 0.34;
    }
    ctx.strokeStyle = item.color;
    ctx.lineWidth = item.kind === 'highlighter' ? Math.max(12, item.strokeWidth * 3) : item.strokeWidth;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 1) {
      ctx.lineTo(pts[0].x + 0.5, pts[0].y + 0.5);
    } else {
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const midX = (prev.x + curr.x) / 2;
        const midY = (prev.y + curr.y) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  const x1 = item.x1 ?? 0;
  const y1 = item.y1 ?? 0;
  const x2 = item.x2 ?? x1;
  const y2 = item.y2 ?? y1;

  if (item.kind === 'line' || item.kind === 'arrow') {
    ctx.strokeStyle = item.color;
    ctx.lineWidth = item.strokeWidth;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (item.kind === 'arrow') {
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const headLen = Math.max(10, item.strokeWidth * 3.6);
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headLen * Math.cos(ang - Math.PI / 6), y2 - headLen * Math.sin(ang - Math.PI / 6));
      ctx.lineTo(x2 - headLen * Math.cos(ang + Math.PI / 6), y2 - headLen * Math.sin(ang + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    }
  } else if (item.kind === 'rect') {
    ctx.strokeStyle = item.color;
    ctx.lineWidth = item.strokeWidth;
    ctx.fillStyle = `${item.color}14`;
    const rx = Math.min(x1, x2);
    const ry = Math.min(y1, y2);
    const rw = Math.abs(x2 - x1);
    const rh = Math.abs(y2 - y1);
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 8);
    ctx.fill();
    ctx.stroke();
  } else if (item.kind === 'ellipse') {
    ctx.strokeStyle = item.color;
    ctx.lineWidth = item.strokeWidth;
    ctx.fillStyle = `${item.color}14`;
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const rx = Math.max(2, Math.abs(x2 - x1) / 2);
    const ry = Math.max(2, Math.abs(y2 - y1) / 2);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (item.kind === 'sticky') {
    const sw = Math.max(150, Math.abs(x2 - x1) || 190);
    const sh = Math.max(100, Math.abs(y2 - y1) || 128);
    const sx = x1;
    const sy = y1;
    ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = item.bg || STICKY_BG[item.color] || '#fef3c7';
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 10);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 14px "Inter", "Segoe UI", system-ui, sans-serif';
    wrapCanvasText(ctx, item.text || 'Ghi chú...', sx + 12, sy + 26, sw - 24, 19, 5);
    if (item.authorName) {
      ctx.fillStyle = '#64748b';
      ctx.font = '500 10px "Inter", "Segoe UI", system-ui, sans-serif';
      ctx.fillText(item.authorName.slice(0, 22), sx + 12, sy + sh - 10);
    }
  } else if (item.kind === 'text') {
    ctx.fillStyle = item.color;
    ctx.font = `700 ${Math.max(15, item.strokeWidth * 5)}px "Inter", "Segoe UI", system-ui, sans-serif`;
    wrapCanvasText(ctx, item.text || 'Văn bản', x1, y1 + 18, 420, Math.max(22, item.strokeWidth * 6), 8);
  }

  ctx.restore();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  const paragraphs = text.split('\n');
  let curY = y;
  let lineCount = 0;
  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const testLine = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = words[i];
        curY += lineHeight;
        lineCount++;
        if (lineCount >= maxLines) return;
      } else {
        line = testLine;
      }
    }
    if (line && lineCount < maxLines) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      lineCount++;
    }
  }
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function hitTestItem(item: MeetWbItem, px: number, py: number): boolean {
  if (item.kind === 'pen' || item.kind === 'highlighter') {
    const pts = item.points || [];
    const tol = Math.max(12, item.strokeWidth * 2);
    for (let i = 1; i < pts.length; i++) {
      if (distToSegment(px, py, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) <= tol) {
        return true;
      }
    }
    if (pts.length === 1) return Math.hypot(px - pts[0].x, py - pts[0].y) <= tol;
    return false;
  }
  const x1 = item.x1 ?? 0;
  const y1 = item.y1 ?? 0;
  const x2 = item.x2 ?? x1;
  const y2 = item.y2 ?? y1;
  if (item.kind === 'line' || item.kind === 'arrow') {
    return distToSegment(px, py, x1, y1, x2, y2) <= Math.max(12, item.strokeWidth * 2);
  }
  if (item.kind === 'sticky') {
    const sw = Math.max(150, Math.abs(x2 - x1) || 190);
    const sh = Math.max(100, Math.abs(y2 - y1) || 128);
    return px >= x1 && px <= x1 + sw && py >= y1 && py <= y1 + sh;
  }
  if (item.kind === 'text') {
    return px >= x1 - 6 && px <= x1 + 260 && py >= y1 - 4 && py <= y1 + 48;
  }
  const minX = Math.min(x1, x2) - 8;
  const maxX = Math.max(x1, x2) + 8;
  const minY = Math.min(y1, y2) - 8;
  const maxY = Math.max(y1, y2) + 8;
  return px >= minX && px <= maxX && py >= minY && py <= maxY;
}

export const VinaMeetWhiteboard: React.FC<VinaMeetWhiteboardProps> = ({
  items,
  cursors,
  selfName,
  roomTitle,
  isVi,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onClearBoard,
  onCursorMove,
  onCreatePptDoc,
  onNotify,
}) => {
  const [tool, setTool] = useState<MeetWbTool>('pen');
  const [color, setColor] = useState('#2563eb');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [bgStyle, setBgStyle] = useState<'dots' | 'grid' | 'plain'>('dots');
  const [draftItem, setDraftItem] = useState<MeetWbItem | null>(null);
  const [pendingText, setPendingText] = useState<{
    kind: 'sticky' | 'text';
    x: number;
    y: number;
    value: string;
    editId?: string;
  } | null>(null);
  const [undoStack, setUndoStack] = useState<string[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef<MeetWbItem | null>(null);
  const draggingRef = useRef<{ item: MeetWbItem; startX: number; startY: number; origX1: number; origY1: number; origX2: number; origY2: number } | null>(null);
  const lastCursorEmitRef = useRef(0);

  const renderBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, BOARD_W, BOARD_H);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    // Background pattern
    if (bgStyle === 'dots') {
      ctx.fillStyle = '#cbd5e1';
      for (let x = 24; x < BOARD_W; x += 28) {
        for (let y = 24; y < BOARD_H; y += 28) {
          ctx.beginPath();
          ctx.arc(x, y, 1.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (bgStyle === 'grid') {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (let x = 0; x <= BOARD_W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, BOARD_H);
        ctx.stroke();
      }
      for (let y = 0; y <= BOARD_H; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(BOARD_W, y);
        ctx.stroke();
      }
    }

    for (const item of items) {
      drawItem(ctx, item, false);
    }
    if (draftItem) {
      drawItem(ctx, draftItem, true);
    }
  }, [items, draftItem, bgStyle]);

  useEffect(() => {
    renderBoard();
  }, [renderBoard]);

  const toBoardCoords = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = BOARD_W / Math.max(1, rect.width);
    const scaleY = BOARD_H / Math.max(1, rect.height);
    return {
      x: Math.round((e.clientX - rect.left) * scaleX),
      y: Math.round((e.clientY - rect.top) * scaleY),
    };
  };

  const emitCursorThrottled = (x: number, y: number) => {
    const now = Date.now();
    if (now - lastCursorEmitRef.current < 48) return;
    lastCursorEmitRef.current = now;
    onCursorMove(x, y);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toBoardCoords(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'sticky' || tool === 'text') {
      setPendingText({ kind: tool, x: pt.x, y: pt.y, value: '' });
      return;
    }

    if (tool === 'eraser') {
      for (let i = items.length - 1; i >= 0; i--) {
        if (hitTestItem(items[i], pt.x, pt.y)) {
          onDeleteItem(items[i].id);
          break;
        }
      }
      return;
    }

    if (tool === 'select') {
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if ((it.kind === 'sticky' || it.kind === 'text' || it.kind === 'rect' || it.kind === 'ellipse' || it.kind === 'line' || it.kind === 'arrow') && hitTestItem(it, pt.x, pt.y)) {
          draggingRef.current = {
            item: it,
            startX: pt.x,
            startY: pt.y,
            origX1: it.x1 ?? 0,
            origY1: it.y1 ?? 0,
            origX2: it.x2 ?? it.x1 ?? 0,
            origY2: it.y2 ?? it.y1 ?? 0,
          };
          break;
        }
      }
      return;
    }

    const id = `wb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newItem: MeetWbItem =
      tool === 'pen' || tool === 'highlighter'
        ? {
            id,
            kind: tool,
            color,
            strokeWidth,
            points: [pt],
            authorName: selfName,
            updatedAt: Date.now(),
          }
        : {
            id,
            kind: tool,
            color,
            strokeWidth,
            x1: pt.x,
            y1: pt.y,
            x2: pt.x,
            y2: pt.y,
            authorName: selfName,
            updatedAt: Date.now(),
          };
    drawingRef.current = newItem;
    setDraftItem(newItem);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toBoardCoords(e);
    emitCursorThrottled(pt.x, pt.y);

    if (draggingRef.current) {
      const d = draggingRef.current;
      const dx = pt.x - d.startX;
      const dy = pt.y - d.startY;
      const moved: MeetWbItem = {
        ...d.item,
        x1: d.origX1 + dx,
        y1: d.origY1 + dy,
        x2: d.origX2 + dx,
        y2: d.origY2 + dy,
        updatedAt: Date.now(),
      };
      setDraftItem(moved);
      return;
    }

    if (tool === 'eraser' && e.buttons === 1) {
      for (let i = items.length - 1; i >= 0; i--) {
        if (hitTestItem(items[i], pt.x, pt.y)) {
          onDeleteItem(items[i].id);
          break;
        }
      }
      return;
    }

    if (!drawingRef.current) return;
    const cur = drawingRef.current;
    if (cur.kind === 'pen' || cur.kind === 'highlighter') {
      const pts = cur.points || [];
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 3) {
        const next: MeetWbItem = { ...cur, points: [...pts.slice(-398), pt], updatedAt: Date.now() };
        drawingRef.current = next;
        setDraftItem(next);
      }
    } else {
      const next: MeetWbItem = { ...cur, x2: pt.x, y2: pt.y, updatedAt: Date.now() };
      drawingRef.current = next;
      setDraftItem(next);
    }
  };

  const handlePointerUp = () => {
    if (draggingRef.current && draftItem) {
      onUpdateItem(draftItem);
      draggingRef.current = null;
      setDraftItem(null);
      return;
    }
    draggingRef.current = null;

    if (drawingRef.current) {
      const finalized = drawingRef.current;
      drawingRef.current = null;
      setDraftItem(null);
      setUndoStack((prev) => [...prev.slice(-29), finalized.id]);
      onAddItem(finalized);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) * BOARD_W) / Math.max(1, rect.width));
    const y = Math.round(((e.clientY - rect.top) * BOARD_H) / Math.max(1, rect.height));
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if ((it.kind === 'sticky' || it.kind === 'text') && hitTestItem(it, x, y)) {
        setPendingText({ kind: it.kind, x: it.x1 ?? x, y: it.y1 ?? y, value: it.text || '', editId: it.id });
        break;
      }
    }
  };

  const commitPendingText = () => {
    if (!pendingText) return;
    const txt = pendingText.value.trim();
    if (!txt) {
      setPendingText(null);
      return;
    }
    if (pendingText.editId) {
      const existing = items.find((i) => i.id === pendingText.editId);
      if (existing) {
        onUpdateItem({ ...existing, text: txt, updatedAt: Date.now() });
      }
    } else {
      const id = `wb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const item: MeetWbItem =
        pendingText.kind === 'sticky'
          ? {
              id,
              kind: 'sticky',
              color,
              bg: STICKY_BG[color] || '#fef3c7',
              strokeWidth: 2,
              x1: pendingText.x,
              y1: pendingText.y,
              x2: pendingText.x + 190,
              y2: pendingText.y + 128,
              text: txt,
              authorName: selfName,
              updatedAt: Date.now(),
            }
          : {
              id,
              kind: 'text',
              color,
              strokeWidth: Math.max(3, strokeWidth),
              x1: pendingText.x,
              y1: pendingText.y,
              text: txt,
              authorName: selfName,
              updatedAt: Date.now(),
            };
      setUndoStack((prev) => [...prev.slice(-29), id]);
      onAddItem(item);
    }
    setPendingText(null);
  };

  const handleUndo = () => {
    if (undoStack.length > 0) {
      const lastId = undoStack[undoStack.length - 1];
      setUndoStack((prev) => prev.slice(0, -1));
      onDeleteItem(lastId);
      return;
    }
    if (items.length > 0) {
      onDeleteItem(items[items.length - 1].id);
    }
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `VinaMeet_BangTrang_${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
    onNotify?.(isVi ? 'Đã xuất ảnh bảng trắng PNG sắc nét!' : 'Exported whiteboard PNG!');
  };

  const handleExportToSlide = () => {
    if (!onCreatePptDoc || !canvasRef.current) return;
    const imgUrl = canvasRef.current.toDataURL('image/jpeg', 0.9);
    const payload: PptPayload = {
      theme: 'minimal',
      transition: 'fade',
      activeSlideIndex: 0,
      slides: [
        {
          id: `sl_wb_${Date.now()}`,
          title: `Bảng trắng — ${roomTitle}`,
          layout: 'blank',
          bgOverride: '#ffffff',
          speakerNotes: `Xuất trực tiếp từ bảng trắng cộng tác phòng họp "${roomTitle}" lúc ${new Date().toLocaleTimeString('vi-VN')}.`,
          elements: [
            {
              id: `el_wb_${Date.now()}`,
              type: 'image',
              x: 2,
              y: 4,
              w: 96,
              h: 92,
              content: imgUrl,
            },
          ],
        },
      ],
    };
    onCreatePptDoc(`Bảng trắng - ${roomTitle}`, payload, 'VinaMeet · Bảng trắng');
    onNotify?.(isVi ? 'Đã chuyển bảng trắng thành bản trình chiếu VinaSlide!' : 'Saved whiteboard to VinaSlide!');
  };

  const activeCursors = Object.values(cursors).filter((c) => Date.now() - c.lastSeen < 4500);

  const TOOLS: { id: MeetWbTool; icon: React.ReactNode; label: string }[] = [
    { id: 'select', icon: <MousePointer2 className="w-4 h-4" />, label: isVi ? 'Di chuyển' : 'Move' },
    { id: 'pen', icon: <Pencil className="w-4 h-4" />, label: isVi ? 'Bút vẽ' : 'Pen' },
    { id: 'highlighter', icon: <Highlighter className="w-4 h-4" />, label: isVi ? 'Bút dạ' : 'Highlighter' },
    { id: 'eraser', icon: <Eraser className="w-4 h-4" />, label: isVi ? 'Tẩy' : 'Eraser' },
    { id: 'line', icon: <Minus className="w-4 h-4" />, label: isVi ? 'Đường thẳng' : 'Line' },
    { id: 'arrow', icon: <ArrowUpRight className="w-4 h-4" />, label: isVi ? 'Mũi tên' : 'Arrow' },
    { id: 'rect', icon: <Square className="w-4 h-4" />, label: isVi ? 'Chữ nhật' : 'Rect' },
    { id: 'ellipse', icon: <Circle className="w-4 h-4" />, label: isVi ? 'Hình tròn' : 'Circle' },
    { id: 'sticky', icon: <StickyNote className="w-4 h-4" />, label: isVi ? 'Ghi chú' : 'Sticky' },
    { id: 'text', icon: <Type className="w-4 h-4" />, label: isVi ? 'Chữ' : 'Text' },
  ];

  return (
    <div className="w-full h-full flex flex-col bg-slate-100 dark:bg-slate-900 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 shrink-0">
        <div className="flex items-center gap-0.5 flex-wrap">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              title={t.label}
              className={`p-1.5 rounded-lg transition-colors ${
                tool === t.id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {t.icon}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center gap-1 pr-2 border-r border-slate-200 dark:border-slate-700">
            {PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                style={{ backgroundColor: hex }}
                className={`w-4 h-4 rounded-full transition-transform ${
                  color === hex ? 'scale-125 ring-2 ring-offset-1 ring-blue-500' : 'hover:scale-110'
                }`}
                title={hex}
              />
            ))}
          </div>

          <select
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
            className="text-[11px] font-semibold px-1.5 py-1 rounded-md border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200"
            title={isVi ? 'Độ dày nét' : 'Stroke width'}
          >
            <option value={2}>2px</option>
            <option value={3}>3px</option>
            <option value={5}>5px</option>
            <option value={8}>8px</option>
          </select>

          <button
            type="button"
            onClick={() => setBgStyle((s) => (s === 'dots' ? 'grid' : s === 'grid' ? 'plain' : 'dots'))}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            title={isVi ? 'Đổi nền bảng (Chấm / Ô vuông / Trơn)' : 'Toggle board grid'}
          >
            <Grid className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleUndo}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            title={isVi ? 'Hoàn tác' : 'Undo'}
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setUndoStack([]);
              onClearBoard();
            }}
            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            title={isVi ? 'Xóa toàn bộ bảng' : 'Clear board'}
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PNG</span>
          </button>
          {onCreatePptDoc && (
            <button
              type="button"
              onClick={handleExportToSlide}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-amber-500 hover:bg-amber-600 text-white"
              title={isVi ? 'Lưu bảng trắng thành bản trình chiếu VinaSlide' : 'Save to VinaSlide'}
            >
              <Presentation className="w-3.5 h-3.5" />
              <span className="hidden md:inline">VinaSlide</span>
            </button>
          )}
        </div>
      </div>

      {/* Canvas Stage */}
      <div
        ref={wrapRef}
        className="relative flex-1 min-h-0 flex items-center justify-center p-2 overflow-hidden bg-slate-200/70 dark:bg-slate-950/80"
      >
        <div className="relative w-full h-full flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={BOARD_W}
            height={BOARD_H}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={handleDoubleClick}
            className={`max-w-full max-h-full aspect-[1440/860] w-auto h-auto rounded-lg shadow-lg border border-slate-300 dark:border-slate-700 bg-white touch-none ${
              tool === 'eraser'
                ? 'cursor-cell'
                : tool === 'select'
                ? 'cursor-grab'
                : tool === 'text' || tool === 'sticky'
                ? 'cursor-text'
                : 'cursor-crosshair'
            }`}
          />

          {/* Live Remote Peer Cursors */}
          {activeCursors.map((cur) => (
            <div
              key={cur.clientId}
              style={{
                left: `${(cur.x / BOARD_W) * 100}%`,
                top: `${(cur.y / BOARD_H) * 100}%`,
              }}
              className="pointer-events-none absolute -translate-x-1 -translate-y-1 z-20 transition-all duration-75"
            >
              <div
                style={{ backgroundColor: cur.color }}
                className="w-2.5 h-2.5 rounded-full ring-2 ring-white shadow"
              />
              <span
                style={{ backgroundColor: cur.color }}
                className="ml-2 mt-0.5 inline-block px-1.5 py-0.5 rounded text-[10px] font-bold text-white shadow whitespace-nowrap"
              >
                {cur.name}
              </span>
            </div>
          ))}

          {/* Inline Text / Sticky Note Input Overlay */}
          {pendingText && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/30 backdrop-blur-[1px] p-4">
              <div className="w-full max-w-sm bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {pendingText.kind === 'sticky'
                    ? isVi
                      ? 'Nhập nội dung ghi chú dán'
                      : 'Sticky note text'
                    : isVi
                    ? 'Nhập văn bản lên bảng trắng'
                    : 'Text on whiteboard'}
                </div>
                <textarea
                  autoFocus
                  rows={pendingText.kind === 'sticky' ? 3 : 2}
                  maxLength={300}
                  value={pendingText.value}
                  onChange={(e) => setPendingText({ ...pendingText, value: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      commitPendingText();
                    } else if (e.key === 'Escape') {
                      setPendingText(null);
                    }
                  }}
                  placeholder={isVi ? 'Gõ nội dung rồi nhấn Enter...' : 'Type and press Enter...'}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingText(null)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    {isVi ? 'Hủy' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={commitPendingText}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {isVi ? 'Lưu lên bảng' : 'Place'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Subtle status footer */}
      <div className="flex items-center justify-between px-3 py-1 text-[10px] text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 shrink-0">
        <span>
          {isVi
            ? `${items.length} đối tượng đồng bộ thời gian thực · Nhấn đúp vào ghi chú/chữ để sửa`
            : `${items.length} synced items · Double-click note/text to edit`}
        </span>
        <span>
          {activeCursors.length > 0
            ? isVi
              ? `${activeCursors.length} người đang vẽ cùng bạn`
              : `${activeCursors.length} active cursors`
            : isVi
            ? 'Sẵn sàng cộng tác'
            : 'Ready'}
        </span>
      </div>
    </div>
  );
};
