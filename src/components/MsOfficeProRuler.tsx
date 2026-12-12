import React, { useMemo, useRef, useState } from 'react';
import { AppLanguage, WordCustomMargins } from '../types';

export type TabStopAlignment = 'left' | 'center' | 'right' | 'decimal' | 'bar';

interface MsOfficeProHorizontalRulerProps {
  lang: AppLanguage;
  pageWidthPx: number;
  pageWidthCm: number;
  marginsCm: WordCustomMargins;
  firstLineIndentCm: number;
  leftIndentCm: number;
  rightIndentCm: number;
  tabStopsCm: number[];
  onChangeMargins: (next: WordCustomMargins) => void;
  onChangeIndents: (next: { firstLineIndentCm: number; leftIndentCm: number; rightIndentCm: number }) => void;
  onChangeTabStops: (next: number[]) => void;
}

const TAB_TYPES: { id: TabStopAlignment; symbol: string; labelVi: string; labelEn: string }[] = [
  { id: 'left', symbol: 'L', labelVi: 'Tab Trái (Left Tab)', labelEn: 'Left Tab' },
  { id: 'center', symbol: '⊥', labelVi: 'Tab Giữa (Center Tab)', labelEn: 'Center Tab' },
  { id: 'right', symbol: '⅃', labelVi: 'Tab Phải (Right Tab)', labelEn: 'Right Tab' },
  { id: 'decimal', symbol: '⟘', labelVi: 'Tab Thập phân (Decimal Tab)', labelEn: 'Decimal Tab' },
  { id: 'bar', symbol: '|', labelVi: 'Tab Đường kẻ (Bar Tab)', labelEn: 'Bar Tab' },
];

type DragMode =
  | null
  | { kind: 'left_margin' }
  | { kind: 'right_margin' }
  | { kind: 'first_line' }
  | { kind: 'hanging' }
  | { kind: 'left_both' }
  | { kind: 'right_indent' }
  | { kind: 'tab_stop'; index: number };

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));
const roundQuarterCm = (cm: number) => Math.round(cm * 10) / 10;

/**
 * Authentic MS Office Word Pro Horizontal Ruler:
 * - Tab-Type Selector box (Left / Center / Right / Decimal / Bar)
 * - Shaded Left/Right margins with draggable margin boundaries
 * - 3-part draggable Left Indent markers (▼ First-Line, ▲ Hanging, ▬ Left Both)
 * - Draggable Right Indent marker (▲)
 * - Clickable / draggable Tab Stops + live cm precision tooltip
 */
export const MsOfficeProHorizontalRuler: React.FC<MsOfficeProHorizontalRulerProps> = ({
  lang,
  pageWidthPx,
  pageWidthCm,
  marginsCm,
  firstLineIndentCm,
  leftIndentCm,
  rightIndentCm,
  tabStopsCm,
  onChangeMargins,
  onChangeIndents,
  onChangeTabStops,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [tabTypeIdx, setTabTypeIdx] = useState(0);
  const [dragMode, setDragMode] = useState<DragMode>(null);
  const [liveTooltip, setLiveTooltip] = useState<{ xPx: number; label: string } | null>(null);

  const pxPerCm = pageWidthPx / Math.max(10, pageWidthCm);
  const leftMarginPx = marginsCm.left * pxPerCm;
  const rightMarginPx = marginsCm.right * pxPerCm;
  const textAreaCm = Math.max(4, pageWidthCm - marginsCm.left - marginsCm.right);

  const leftIndentX = leftMarginPx + leftIndentCm * pxPerCm;
  const firstLineX = leftMarginPx + (leftIndentCm + firstLineIndentCm) * pxPerCm;
  const rightIndentX = pageWidthPx - rightMarginPx - rightIndentCm * pxPerCm;

  const activeTabType = TAB_TYPES[tabTypeIdx] || TAB_TYPES[0];

  const cmTicks = useMemo(() => {
    const ticks: { xPx: number; cm: number; label: string; isMajor: boolean; isHalf: boolean; inMargin: boolean }[] = [];
    const totalQuarters = Math.floor(pageWidthCm * 4);
    for (let q = 0; q <= totalQuarters; q += 1) {
      const absCm = q * 0.25;
      const xPx = absCm * pxPerCm;
      const relCm = absCm - marginsCm.left;
      const inMargin = absCm < marginsCm.left - 0.01 || absCm > pageWidthCm - marginsCm.right + 0.01;
      const nearestWhole = Math.round(relCm);
      const isMajor = Math.abs(relCm - nearestWhole) < 0.08 && Math.abs(nearestWhole) > 0;
      const isHalf = !isMajor && Math.abs(Math.abs(relCm % 1) - 0.5) < 0.08;
      ticks.push({
        xPx,
        cm: absCm,
        label: isMajor ? String(Math.abs(nearestWhole)) : '',
        isMajor,
        isHalf,
        inMargin,
      });
    }
    return ticks;
  }, [pageWidthCm, pxPerCm, marginsCm.left, marginsCm.right]);

  const startDrag = (mode: DragMode, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragMode(mode);

    const onMove = (ev: PointerEvent) => {
      if (!trackRef.current || !mode) return;
      const rect = trackRef.current.getBoundingClientRect();
      const relX = clamp(ev.clientX - rect.left, 0, pageWidthPx);
      const absCm = relX / pxPerCm;

      if (mode.kind === 'left_margin') {
        const nextLeft = roundQuarterCm(clamp(absCm, 0.8, Math.min(6, pageWidthCm - marginsCm.right - 5)));
        onChangeMargins({ ...marginsCm, left: nextLeft });
        setLiveTooltip({
          xPx: nextLeft * pxPerCm,
          label: `${lang === 'vi' ? 'Lề trái' : 'Left Margin'}: ${nextLeft.toFixed(1)} cm`,
        });
      } else if (mode.kind === 'right_margin') {
        const nextRight = roundQuarterCm(clamp(pageWidthCm - absCm, 0.8, Math.min(6, pageWidthCm - marginsCm.left - 5)));
        onChangeMargins({ ...marginsCm, right: nextRight });
        setLiveTooltip({
          xPx: pageWidthPx - nextRight * pxPerCm,
          label: `${lang === 'vi' ? 'Lề phải' : 'Right Margin'}: ${nextRight.toFixed(1)} cm`,
        });
      } else if (mode.kind === 'first_line') {
        const relFromMargin = absCm - marginsCm.left;
        const nextFirst = roundQuarterCm(clamp(relFromMargin - leftIndentCm, -leftIndentCm, Math.min(6, textAreaCm - leftIndentCm - 2)));
        onChangeIndents({ firstLineIndentCm: nextFirst, leftIndentCm, rightIndentCm });
        setLiveTooltip({
          xPx: leftMarginPx + (leftIndentCm + nextFirst) * pxPerCm,
          label: `${lang === 'vi' ? 'Thụt dòng đầu' : 'First Line'}: ${(leftIndentCm + nextFirst).toFixed(1)} cm`,
        });
      } else if (mode.kind === 'hanging') {
        const nextLeftInd = roundQuarterCm(clamp(absCm - marginsCm.left, 0, Math.max(0, textAreaCm - rightIndentCm - 3)));
        const keepFirstAbs = leftIndentCm + firstLineIndentCm;
        const nextFirst = roundQuarterCm(clamp(keepFirstAbs - nextLeftInd, -nextLeftInd, 5));
        onChangeIndents({ firstLineIndentCm: nextFirst, leftIndentCm: nextLeftInd, rightIndentCm });
        setLiveTooltip({
          xPx: leftMarginPx + nextLeftInd * pxPerCm,
          label: `${lang === 'vi' ? 'Thụt lề treo' : 'Hanging Indent'}: ${nextLeftInd.toFixed(1)} cm`,
        });
      } else if (mode.kind === 'left_both') {
        const nextLeftInd = roundQuarterCm(clamp(absCm - marginsCm.left, 0, Math.max(0, textAreaCm - rightIndentCm - 3)));
        onChangeIndents({ firstLineIndentCm, leftIndentCm: nextLeftInd, rightIndentCm });
        setLiveTooltip({
          xPx: leftMarginPx + nextLeftInd * pxPerCm,
          label: `${lang === 'vi' ? 'Thụt lề trái' : 'Left Indent'}: ${nextLeftInd.toFixed(1)} cm`,
        });
      } else if (mode.kind === 'right_indent') {
        const distFromRightMargin = pageWidthCm - marginsCm.right - absCm;
        const nextRightInd = roundQuarterCm(clamp(distFromRightMargin, 0, Math.max(0, textAreaCm - leftIndentCm - 3)));
        onChangeIndents({ firstLineIndentCm, leftIndentCm, rightIndentCm: nextRightInd });
        setLiveTooltip({
          xPx: pageWidthPx - rightMarginPx - nextRightInd * pxPerCm,
          label: `${lang === 'vi' ? 'Thụt lề phải' : 'Right Indent'}: ${nextRightInd.toFixed(1)} cm`,
        });
      } else if (mode.kind === 'tab_stop') {
        const pulledOff = ev.clientY - rect.bottom > 22 || rect.top - ev.clientY > 22;
        if (pulledOff) {
          setLiveTooltip({
            xPx: relX,
            label: lang === 'vi' ? 'Thả để xóa điểm Tab' : 'Release to remove Tab',
          });
          return;
        }
        const relFromMargin = roundQuarterCm(clamp(absCm - marginsCm.left, 0.5, textAreaCm - 0.5));
        const nextTabs = tabStopsCm.map((t, i) => (i === mode.index ? relFromMargin : t)).sort((a, b) => a - b);
        onChangeTabStops(nextTabs);
        setLiveTooltip({
          xPx: leftMarginPx + relFromMargin * pxPerCm,
          label: `Tab (${activeTabType.symbol}): ${relFromMargin.toFixed(1)} cm`,
        });
      }
    };

    const onUp = (ev: PointerEvent) => {
      if (trackRef.current && mode?.kind === 'tab_stop') {
        const rect = trackRef.current.getBoundingClientRect();
        if (ev.clientY - rect.bottom > 22 || rect.top - ev.clientY > 22) {
          onChangeTabStops(tabStopsCm.filter((_, i) => i !== mode.index));
        }
      }
      setDragMode(null);
      setLiveTooltip(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!trackRef.current || dragMode) return;
    const rect = trackRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const absCm = clickX / pxPerCm;
    if (absCm < marginsCm.left + 0.3 || absCm > pageWidthCm - marginsCm.right - 0.3) return;
    const relCm = roundQuarterCm(absCm - marginsCm.left);
    const existingIdx = tabStopsCm.findIndex((t) => Math.abs(t - relCm) < 0.35);
    if (existingIdx >= 0) {
      onChangeTabStops(tabStopsCm.filter((_, i) => i !== existingIdx));
    } else {
      onChangeTabStops([...tabStopsCm, relCm].sort((a, b) => a - b));
    }
  };

  return (
    <div
      className="no-print sticky top-0 z-20 w-full flex items-center justify-center bg-slate-100/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 backdrop-blur-sm py-1 select-none"
      data-no-export="true"
    >
      <div className="flex items-center gap-0" style={{ width: `${pageWidthPx + 28}px` }}>
        {/* MS Word Pro Tab-Type Selector Box on far left */}
        <button
          type="button"
          onClick={() => setTabTypeIdx((prev) => (prev + 1) % TAB_TYPES.length)}
          title={`${lang === 'vi' ? activeTabType.labelVi : activeTabType.labelEn} — ${
            lang === 'vi' ? 'Bấm để đổi kiểu Tab' : 'Click to cycle tab type'
          }`}
          className="w-6 h-6 mr-1 shrink-0 rounded-[4px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center justify-center shadow-2xs transition-colors"
        >
          {activeTabType.symbol}
        </button>

        {/* Horizontal Ruler Bar */}
        <div
          ref={trackRef}
          onClick={handleTrackClick}
          className="relative h-6 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[2px] shadow-2xs cursor-pointer overflow-visible"
          style={{ width: `${pageWidthPx}px` }}
          title={
            lang === 'vi'
              ? 'Thước MS Word Pro: Kéo ranh giới xám để chỉnh lề trái/phải, kéo mũi tên ▼/▲/▬ để thụt dòng, bấm thanh trắng để đặt Tab Stop'
              : 'MS Word Pro Ruler: Drag gray boundaries for margins, drag ▼/▲/▬ for indents, click track for Tab Stops'
          }
        >
          {/* Left Shaded Margin Zone */}
          <div
            className="absolute inset-y-0 left-0 bg-slate-200/85 dark:bg-slate-700/75 pointer-events-none"
            style={{ width: `${leftMarginPx}px` }}
          />
          {/* Right Shaded Margin Zone */}
          <div
            className="absolute inset-y-0 right-0 bg-slate-200/85 dark:bg-slate-700/75 pointer-events-none"
            style={{ width: `${rightMarginPx}px` }}
          />

          {/* Graduation Ticks & Centimeter Numbers */}
          {cmTicks.map((t, idx) => (
            <div
              key={idx}
              className="absolute bottom-0 pointer-events-none"
              style={{ left: `${t.xPx}px` }}
            >
              {t.isMajor ? (
                <>
                  <span className="absolute -top-5 -translate-x-1/2 text-[9px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    {t.label}
                  </span>
                  <div className="w-px h-2 bg-slate-400 dark:bg-slate-500" />
                </>
              ) : t.isHalf ? (
                <div className="w-px h-1.5 bg-slate-400/80 dark:bg-slate-500/80" />
              ) : (
                <div className="w-px h-1 bg-slate-300 dark:bg-slate-600" />
              )}
            </div>
          ))}

          {/* Draggable Left Margin Boundary */}
          <div
            onPointerDown={(e) => startDrag({ kind: 'left_margin' }, e)}
            title={`${lang === 'vi' ? 'Kéo chỉnh Lề Trái' : 'Drag Left Margin'} (${marginsCm.left.toFixed(1)} cm)`}
            className="absolute inset-y-0 w-2 -ml-1 cursor-ew-resize z-10 group"
            style={{ left: `${leftMarginPx}px` }}
          >
            <div className="mx-auto w-[1.5px] h-full bg-slate-400/70 group-hover:bg-blue-600 transition-colors" />
          </div>

          {/* Draggable Right Margin Boundary */}
          <div
            onPointerDown={(e) => startDrag({ kind: 'right_margin' }, e)}
            title={`${lang === 'vi' ? 'Kéo chỉnh Lề Phải' : 'Drag Right Margin'} (${marginsCm.right.toFixed(1)} cm)`}
            className="absolute inset-y-0 w-2 -ml-1 cursor-ew-resize z-10 group"
            style={{ left: `${pageWidthPx - rightMarginPx}px` }}
          >
            <div className="mx-auto w-[1.5px] h-full bg-slate-400/70 group-hover:bg-blue-600 transition-colors" />
          </div>

          {/* Tab Stops */}
          {tabStopsCm.map((tabCm, idx) => (
            <button
              key={`${tabCm}-${idx}`}
              type="button"
              onPointerDown={(e) => startDrag({ kind: 'tab_stop', index: idx }, e)}
              onContextMenu={(e) => {
                e.preventDefault();
                onChangeTabStops(tabStopsCm.filter((_, i) => i !== idx));
              }}
              title={`Tab ${tabCm.toFixed(1)} cm — ${lang === 'vi' ? 'Kéo để di chuyển, kéo xuống hoặc chuột phải để xóa' : 'Drag to move, pull off or right-click to remove'}`}
              className="absolute bottom-0 -translate-x-1/2 z-20 px-0.5 text-[10px] leading-none font-bold text-blue-700 dark:text-blue-400 hover:text-rose-600"
              style={{ left: `${leftMarginPx + tabCm * pxPerCm}px` }}
            >
              {activeTabType.symbol}
            </button>
          ))}

          {/* MS Word 3-part Left Indent Marker: 1) First-Line Indent (top ▼) */}
          <div
            onPointerDown={(e) => startDrag({ kind: 'first_line' }, e)}
            title={`${lang === 'vi' ? 'Thụt dòng đầu (First Line Indent)' : 'First Line Indent'}: ${(leftIndentCm + firstLineIndentCm).toFixed(1)} cm`}
            className="absolute -top-0.5 -translate-x-1/2 z-30 cursor-ew-resize group"
            style={{ left: `${clamp(firstLineX, 4, pageWidthPx - 12)}px` }}
          >
            <svg width="11" height="9" viewBox="0 0 11 9" className="drop-shadow-xs">
              <polygon
                points="0.5,0.5 10.5,0.5 10.5,4 5.5,8.5 0.5,4"
                className="fill-white dark:fill-slate-200 stroke-blue-700 dark:stroke-blue-400 group-hover:fill-blue-600"
                strokeWidth="1.2"
              />
            </svg>
          </div>

          {/* MS Word 3-part Left Indent Marker: 2) Hanging Indent (middle ▲) */}
          <div
            onPointerDown={(e) => startDrag({ kind: 'hanging' }, e)}
            title={`${lang === 'vi' ? 'Thụt lề treo (Hanging Indent)' : 'Hanging Indent'}: ${leftIndentCm.toFixed(1)} cm`}
            className="absolute top-[11px] -translate-x-1/2 z-30 cursor-ew-resize group"
            style={{ left: `${clamp(leftIndentX, 4, pageWidthPx - 12)}px` }}
          >
            <svg width="11" height="8" viewBox="0 0 11 8" className="drop-shadow-xs">
              <polygon
                points="5.5,0.5 10.5,5 10.5,7.5 0.5,7.5 0.5,5"
                className="fill-white dark:fill-slate-200 stroke-blue-700 dark:stroke-blue-400 group-hover:fill-blue-600"
                strokeWidth="1.2"
              />
            </svg>
          </div>

          {/* MS Word 3-part Left Indent Marker: 3) Left Indent Box (bottom ▬) */}
          <div
            onPointerDown={(e) => startDrag({ kind: 'left_both' }, e)}
            title={`${lang === 'vi' ? 'Thụt cả đoạn trái (Left Indent)' : 'Left Indent'}: ${leftIndentCm.toFixed(1)} cm`}
            className="absolute top-[19px] -translate-x-1/2 z-30 cursor-ew-resize group"
            style={{ left: `${clamp(leftIndentX, 4, pageWidthPx - 12)}px` }}
          >
            <div className="w-[11px] h-[5px] rounded-[1px] bg-white dark:bg-slate-200 border border-blue-700 dark:border-blue-400 group-hover:bg-blue-600" />
          </div>

          {/* MS Word Right Indent Marker (right ▲) */}
          <div
            onPointerDown={(e) => startDrag({ kind: 'right_indent' }, e)}
            title={`${lang === 'vi' ? 'Thụt lề phải (Right Indent)' : 'Right Indent'}: ${rightIndentCm.toFixed(1)} cm`}
            className="absolute bottom-0 -translate-x-1/2 z-30 cursor-ew-resize group"
            style={{ left: `${clamp(rightIndentX, 12, pageWidthPx - 4)}px` }}
          >
            <svg width="11" height="9" viewBox="0 0 11 9" className="drop-shadow-xs">
              <polygon
                points="5.5,0.5 10.5,5.5 10.5,8.5 0.5,8.5 0.5,5.5"
                className="fill-white dark:fill-slate-200 stroke-blue-700 dark:stroke-blue-400 group-hover:fill-blue-600"
                strokeWidth="1.2"
              />
            </svg>
          </div>

          {/* Active vertical dashed guide line while dragging */}
          {liveTooltip && (
            <>
              <div
                className="absolute top-6 h-[680px] w-px border-l border-dashed border-blue-500/75 pointer-events-none z-40"
                style={{ left: `${liveTooltip.xPx}px` }}
              />
              <div
                className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-semibold whitespace-nowrap shadow-md pointer-events-none z-50 tabular-nums"
                style={{ left: `${clamp(liveTooltip.xPx, 52, pageWidthPx - 52)}px` }}
              >
                {liveTooltip.label}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface MsOfficeProVerticalRulerProps {
  lang: AppLanguage;
  pageHeightPx: number;
  pageHeightCm: number;
  marginsCm: WordCustomMargins;
  onChangeMargins: (next: WordCustomMargins) => void;
}

/**
 * Interactive MS Office Word Pro Vertical Ruler on the left edge of the page:
 * - Shaded Top & Bottom margins
 * - Draggable Top/Bottom margin handles with live cm readout
 */
export const MsOfficeProVerticalRuler: React.FC<MsOfficeProVerticalRulerProps> = ({
  lang,
  pageHeightPx,
  pageHeightCm,
  marginsCm,
  onChangeMargins,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [liveTip, setLiveTip] = useState<{ yPx: number; label: string } | null>(null);

  const pxPerCm = pageHeightPx / Math.max(15, pageHeightCm);
  const topPx = marginsCm.top * pxPerCm;
  const bottomPx = marginsCm.bottom * pxPerCm;

  const ticks = useMemo(() => {
    const arr: { yPx: number; label: string; isMajor: boolean }[] = [];
    const totalHalves = Math.floor(pageHeightCm * 2);
    for (let h = 0; h <= totalHalves; h += 1) {
      const absCm = h * 0.5;
      const relCm = absCm - marginsCm.top;
      const nearest = Math.round(relCm);
      const isMajor = Math.abs(relCm - nearest) < 0.08 && Math.abs(nearest) > 0;
      arr.push({
        yPx: absCm * pxPerCm,
        label: isMajor ? String(Math.abs(nearest)) : '',
        isMajor,
      });
    }
    return arr;
  }, [pageHeightCm, pxPerCm, marginsCm.top]);

  const startMarginDrag = (edge: 'top' | 'bottom', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const onMove = (ev: PointerEvent) => {
      if (!trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const relY = clamp(ev.clientY - rect.top, 0, pageHeightPx);
      const absCm = relY / pxPerCm;
      if (edge === 'top') {
        const nextTop = roundQuarterCm(clamp(absCm, 0.8, Math.min(6, pageHeightCm - marginsCm.bottom - 8)));
        onChangeMargins({ ...marginsCm, top: nextTop });
        setLiveTip({
          yPx: nextTop * pxPerCm,
          label: `${lang === 'vi' ? 'Lề trên' : 'Top'}: ${nextTop.toFixed(1)} cm`,
        });
      } else {
        const nextBottom = roundQuarterCm(clamp(pageHeightCm - absCm, 0.8, Math.min(6, pageHeightCm - marginsCm.top - 8)));
        onChangeMargins({ ...marginsCm, bottom: nextBottom });
        setLiveTip({
          yPx: pageHeightPx - nextBottom * pxPerCm,
          label: `${lang === 'vi' ? 'Lề dưới' : 'Bottom'}: ${nextBottom.toFixed(1)} cm`,
        });
      }
    };
    const onUp = () => {
      setLiveTip(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      ref={trackRef}
      data-no-export="true"
      className="no-print hidden lg:block relative w-6 shrink-0 mr-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[2px] shadow-2xs select-none"
      style={{ height: `${pageHeightPx}px` }}
      title={lang === 'vi' ? 'Thước dọc MS Word Pro — kéo ranh giới xám để chỉnh Lề Trên / Lề Dưới' : 'MS Word Pro Vertical Ruler — drag gray borders for Top / Bottom margins'}
    >
      {/* Top margin shaded zone */}
      <div
        className="absolute inset-x-0 top-0 bg-slate-200/85 dark:bg-slate-700/75 pointer-events-none"
        style={{ height: `${topPx}px` }}
      />
      {/* Bottom margin shaded zone */}
      <div
        className="absolute inset-x-0 bottom-0 bg-slate-200/85 dark:bg-slate-700/75 pointer-events-none"
        style={{ height: `${bottomPx}px` }}
      />

      {ticks.map((t, idx) => (
        <div key={idx} className="absolute right-0 pointer-events-none" style={{ top: `${t.yPx}px` }}>
          {t.isMajor ? (
            <>
              <span className="absolute right-2.5 -translate-y-1/2 text-[8.5px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {t.label}
              </span>
              <div className="h-px w-1.5 bg-slate-400 dark:bg-slate-500" />
            </>
          ) : (
            <div className="h-px w-1 bg-slate-300 dark:bg-slate-600" />
          )}
        </div>
      ))}

      {/* Top Margin Handle */}
      <div
        onPointerDown={(e) => startMarginDrag('top', e)}
        className="absolute inset-x-0 h-2 -mt-1 cursor-ns-resize z-10 group"
        style={{ top: `${topPx}px` }}
        title={`${lang === 'vi' ? 'Kéo chỉnh Lề Trên' : 'Drag Top Margin'} (${marginsCm.top.toFixed(1)} cm)`}
      >
        <div className="my-auto h-[1.5px] w-full bg-slate-400/70 group-hover:bg-blue-600 transition-colors" />
      </div>

      {/* Bottom Margin Handle */}
      <div
        onPointerDown={(e) => startMarginDrag('bottom', e)}
        className="absolute inset-x-0 h-2 -mt-1 cursor-ns-resize z-10 group"
        style={{ top: `${pageHeightPx - bottomPx}px` }}
        title={`${lang === 'vi' ? 'Kéo chỉnh Lề Dưới' : 'Drag Bottom Margin'} (${marginsCm.bottom.toFixed(1)} cm)`}
      >
        <div className="my-auto h-[1.5px] w-full bg-slate-400/70 group-hover:bg-blue-600 transition-colors" />
      </div>

      {liveTip && (
        <div
          className="absolute left-7 -translate-y-1/2 px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-semibold whitespace-nowrap shadow-md z-50 pointer-events-none tabular-nums"
          style={{ top: `${clamp(liveTip.yPx, 16, pageHeightPx - 16)}px` }}
        >
          {liveTip.label}
        </div>
      )}
    </div>
  );
};
