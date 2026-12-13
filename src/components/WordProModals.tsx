import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  FileDown,
  Mail,
  Mic,
  MicOff,
  PenTool,
  Printer,
  Square,
  Stamp,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument } from '../types';
import { colIndexToLetter, evaluateCell } from '../utils/formulaEngine';

// ---------------------------------------------------------------------------
// 1. Digital Hand Signature & Vietnamese Red Official Stamp Studio Modal
// ---------------------------------------------------------------------------
interface SignatureStampModalProps {
  lang: AppLanguage;
  onInsertImage: (dataUrl: string, kind: 'signature' | 'stamp', w: number, h: number) => void;
  onClose: () => void;
}

export const SignatureStampModal: React.FC<SignatureStampModalProps> = ({
  lang,
  onInsertImage,
  onClose,
}) => {
  const [tab, setTab] = useState<'sign' | 'stamp'>('sign');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stampCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [inkColor, setInkColor] = useState('#1d4ed8');
  const [strokeWidth, setStrokeWidth] = useState(3);

  // Stamp Config
  const [stampKind, setStampKind] = useState<'round' | 'approved' | 'copy'>('round');
  const [companyName, setCompanyName] = useState('CÔNG TY CỔ PHẦN VINAOFFICE AI');
  const [taxCode, setTaxCode] = useState('M.S.D.N: 0316889900');
  const [province, setProvince] = useState('TP. HỒ CHÍ MINH');

  const getPos = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const { x, y } = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const moveDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  // Draw crisp Vietnamese official company stamp onto transparent canvas
  useEffect(() => {
    if (tab !== 'stamp') return;
    const canvas = stampCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const red = '#dc2626';
    ctx.strokeStyle = red;
    ctx.fillStyle = red;

    if (stampKind === 'round') {
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const rOuter = 104;
      const rInner = 74;

      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter - 5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
      ctx.stroke();

      // Top curved company name
      const drawArcText = (text: string, radius: number, startAngle: number, endAngle: number, flip = false) => {
        const chars = text.toUpperCase().split('');
        if (!chars.length) return;
        const step = (endAngle - startAngle) / Math.max(1, chars.length - 1);
        ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        chars.forEach((ch, i) => {
          const angle = startAngle + i * step;
          ctx.save();
          ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
          ctx.rotate(angle + (flip ? -Math.PI / 2 : Math.PI / 2));
          ctx.fillText(ch, 0, 0);
          ctx.restore();
        });
      };

      drawArcText(companyName.slice(0, 32), 88, -Math.PI * 0.88, -Math.PI * 0.12, false);
      drawArcText(province.slice(0, 20), 88, Math.PI * 0.72, Math.PI * 0.28, true);

      // Center stars + Tax Code
      ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', cx - 56, cy + 2);
      ctx.fillText('★', cx + 56, cy + 2);

      ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(taxCode.slice(0, 24), cx, cy - 6);
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('VINAOFFICE VERIFIED', cx, cy + 14);
    } else {
      const label = stampKind === 'approved' ? 'ĐÃ PHÊ DUYỆT' : 'SAO Y BẢN CHÍNH';
      const today = new Date().toLocaleDateString('vi-VN');
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(-0.08);
      ctx.lineWidth = 4;
      ctx.strokeRect(-118, -46, 236, 92);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-112, -40, 224, 80);
      ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, -4);
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Ngày: ${today}`, 0, 22);
      ctx.restore();
    }
  }, [tab, stampKind, companyName, taxCode, province]);

  const handleUploadStamp = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onInsertImage(String(reader.result), 'stamp', 180, 180);
      onClose();
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            {tab === 'sign' ? <PenTool className="w-4 h-4 text-blue-600" /> : <Stamp className="w-4 h-4 text-red-600" />}
            <span>{lang === 'vi' ? 'Ký tay điện tử & Đóng dấu mộc' : 'Hand Signature & Official Stamp'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2">
          <button
            type="button"
            onClick={() => setTab('sign')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 ${
              tab === 'sign' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'
            }`}
          >
            {lang === 'vi' ? 'Vẽ chữ ký tay' : 'Draw Signature'}
          </button>
          <button
            type="button"
            onClick={() => setTab('stamp')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 ${
              tab === 'stamp' ? 'border-red-600 text-red-600' : 'border-transparent text-slate-500'
            }`}
          >
            {lang === 'vi' ? 'Tạo dấu mộc đỏ VN' : 'Company Red Stamp'}
          </button>
        </div>

        {tab === 'sign' ? (
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{lang === 'vi' ? 'Màu mực:' : 'Ink:'}</span>
                {['#1d4ed8', '#0f172a', '#dc2626'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setInkColor(c)}
                    className={`w-5 h-5 rounded-full border-2 ${inkColor === c ? 'border-slate-900 scale-110' : 'border-slate-300'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <select
                  value={strokeWidth}
                  onChange={(e) => setStrokeWidth(Number(e.target.value))}
                  className="ml-2 text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value={2}>Nét mảnh</option>
                  <option value={3}>Nét vừa</option>
                  <option value={5}>Nét đậm</option>
                </select>
              </div>
              <button
                type="button"
                onClick={clearSignature}
                className="flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Xóa ký lại' : 'Clear'}</span>
              </button>
            </div>

            <div className="rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden">
              <canvas
                ref={canvasRef}
                width={460}
                height={180}
                onMouseDown={startDraw}
                onMouseMove={moveDraw}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={moveDraw}
                onTouchEnd={endDraw}
                className="w-full h-44 cursor-crosshair touch-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                {lang === 'vi' ? 'Hủy' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const dataUrl = canvasRef.current?.toDataURL('image/png');
                  if (dataUrl) onInsertImage(dataUrl, 'signature', 210, 88);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Chèn chữ ký lên văn bản' : 'Insert Signature'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <div className="flex gap-2">
              {(
                [
                  { id: 'round', label: 'Dấu tròn Công ty' },
                  { id: 'approved', label: 'Dấu ĐÃ PHÊ DUYỆT' },
                  { id: 'copy', label: 'Dấu SAO Y BẢN CHÍNH' },
                ] as const
              ).map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setStampKind(k.id)}
                  className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-lg border ${
                    stampKind === k.id
                      ? 'bg-red-50 border-red-500 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>

            {stampKind === 'round' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Tên công ty..."
                  className="sm:col-span-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  value={taxCode}
                  onChange={(e) => setTaxCode(e.target.value)}
                  placeholder="M.S.D.N..."
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  placeholder="Tỉnh / Thành phố..."
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}

            <div className="flex justify-center py-2 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
              <canvas ref={stampCanvasRef} width={260} height={230} className="h-44 w-auto" />
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Tải dấu PNG riêng' : 'Upload PNG Stamp'}</span>
                <input type="file" accept="image/png,image/*" onChange={handleUploadStamp} className="hidden" />
              </label>

              <button
                type="button"
                onClick={() => {
                  const dataUrl = stampCanvasRef.current?.toDataURL('image/png');
                  if (dataUrl) {
                    onInsertImage(dataUrl, 'stamp', stampKind === 'round' ? 160 : 200, stampKind === 'round' ? 160 : 92);
                  }
                  onClose();
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white"
              >
                <Stamp className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Đóng dấu lên văn bản' : 'Apply Stamp'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Mail Merge Studio Modal (Excel -> Batch Word Documents)
// ---------------------------------------------------------------------------
interface MailMergeModalProps {
  lang: AppLanguage;
  templateHtml: string;
  excelDocs: OfficeDocument[];
  onInsertPlaceholder: (token: string) => void;
  onApplyMergedBatch: (combinedHtml: string) => void;
  onExportMergedDocx: (combinedHtml: string) => void;
  onExportMergedZip?: (items: { fileName: string; html: string }[]) => void;
  onClose: () => void;
}

const SAMPLE_RECORDS: Record<string, string>[] = [
  { HoTen: 'Nguyễn Văn An', ChucVu: 'Trưởng phòng Kinh doanh', PhongBan: 'Kinh doanh Miền Nam', Luong: '38.000.000 ₫', Email: 'an.nguyen@vinaoffice.vn' },
  { HoTen: 'Trần Thị Minh Châu', ChucVu: 'Chuyên viên Tài chính', PhongBan: 'Kế toán - Tài chính', Luong: '26.500.000 ₫', Email: 'chau.tran@vinaoffice.vn' },
  { HoTen: 'Lê Hoàng Khôi', ChucVu: 'Kỹ sư Phần mềm', PhongBan: 'Công nghệ AI', Luong: '45.000.000 ₫', Email: 'khoi.le@vinaoffice.vn' },
];

export const MailMergeModal: React.FC<MailMergeModalProps> = ({
  lang,
  templateHtml,
  excelDocs,
  onInsertPlaceholder,
  onApplyMergedBatch,
  onExportMergedDocx,
  onExportMergedZip,
  onClose,
}) => {
  const [sourceId, setSourceId] = useState<string>(excelDocs[0]?.id || 'sample');
  const [previewIdx, setPreviewIdx] = useState(0);

  const { headers, records } = useMemo(() => {
    if (sourceId === 'sample') {
      return { headers: Object.keys(SAMPLE_RECORDS[0]), records: SAMPLE_RECORDS };
    }
    const doc = excelDocs.find((d) => d.id === sourceId);
    if (!doc) return { headers: Object.keys(SAMPLE_RECORDS[0]), records: SAMPLE_RECORDS };
    const payload = doc.payload as ExcelPayload;
    const sheet = payload.sheets.find((s) => s.id === payload.activeSheetId) || payload.sheets[0];
    if (!sheet) return { headers: Object.keys(SAMPLE_RECORDS[0]), records: SAMPLE_RECORDS };

    const cols: { letter: string; name: string }[] = [];
    for (let c = 0; c < 14; c++) {
      const letter = colIndexToLetter(c);
      const headerVal = String(sheet.cells[`${letter}1`] || '').trim();
      if (headerVal) cols.push({ letter, name: headerVal });
    }
    if (cols.length === 0) return { headers: Object.keys(SAMPLE_RECORDS[0]), records: SAMPLE_RECORDS };

    const rows: Record<string, string>[] = [];
    for (let r = 2; r <= 40; r++) {
      const rec: Record<string, string> = {};
      let hasData = false;
      for (const col of cols) {
        const val = evaluateCell(`${col.letter}${r}`, sheet.cells);
        const str = val === undefined || val === '' ? '' : String(val);
        if (str) hasData = true;
        rec[col.name] = str;
      }
      if (hasData) rows.push(rec);
    }
    return {
      headers: cols.map((c) => c.name),
      records: rows.length > 0 ? rows : SAMPLE_RECORDS,
    };
  }, [sourceId, excelDocs]);

  const safeIdx = Math.min(previewIdx, Math.max(0, records.length - 1));

  const mergeRecord = (html: string, rec: Record<string, string>) => {
    let out = html;
    for (const [k, v] of Object.entries(rec)) {
      const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(`\\{\\{\\s*${escaped}\\s*\\}\\}`, 'gi'), v);
    }
    return out;
  };

  const previewHtml = useMemo(
    () => (records[safeIdx] ? mergeRecord(templateHtml, records[safeIdx]) : templateHtml),
    [templateHtml, records, safeIdx]
  );

  const combinedBatchHtml = useMemo(
    () => records.map((r) => mergeRecord(templateHtml, r)).join('<div class="word-page-break"></div>'),
    [templateHtml, records]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Mail className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Trộn thư tự động (Mail Merge từ Excel)' : 'Mail Merge Studio'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {lang === 'vi' ? 'Nguồn dữ liệu Excel' : 'Excel Data Source'}
              </label>
              <select
                value={sourceId}
                onChange={(e) => {
                  setSourceId(e.target.value);
                  setPreviewIdx(0);
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="sample">
                  {lang === 'vi' ? 'Danh sách Nhân sự mẫu (3 người)' : 'Sample Employee List (3 records)'}
                </option>
                {excelDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    Excel: {d.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {lang === 'vi' ? 'Bấm để chèn trường trộn vào văn bản' : 'Click to insert merge field'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {headers.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => onInsertPlaceholder(`{{${h}}}`)}
                    className="px-2 py-1 text-[11px] font-mono rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100"
                  >
                    {`{{${h}}}`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {lang === 'vi'
                  ? `Xem trước bản trộn (${safeIdx + 1} / ${records.length})`
                  : `Live Merge Preview (${safeIdx + 1} / ${records.length})`}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
                  className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewIdx((i) => Math.min(records.length - 1, i + 1))}
                  className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div
              className="p-5 max-h-60 overflow-y-auto bg-white dark:bg-slate-950 word-editor-canvas text-xs"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              onApplyMergedBatch(combinedBatchHtml);
              onClose();
            }}
            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {lang === 'vi' ? `Gộp ${records.length} bản vào trang Word` : `Insert All ${records.length} Pages`}
          </button>
          {onExportMergedZip && (
            <button
              type="button"
              onClick={() => {
                const items = records.map((r, idx) => {
                  const firstVal = Object.values(r).find((v) => v.trim().length > 0) || `Nguoi_nhan_${idx + 1}`;
                  return {
                    fileName: firstVal,
                    html: mergeRecord(templateHtml, r),
                  };
                });
                onExportMergedZip(items);
                onClose();
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? `Xuất ZIP (${records.length} file .DOCX riêng)` : `Export ZIP (${records.length} .DOCX)`}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onExportMergedDocx(combinedBatchHtml);
              onClose();
            }}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? `Xuất gộp ${records.length} bản (.DOCX)` : `Export Merged (${records.length})`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Voice-to-Text Dictation Bar (Dual Engine: Live Speech API + VinaOffice AI)
// ---------------------------------------------------------------------------
interface VoiceDictationBarProps {
  lang: AppLanguage;
  onInsertText: (text: string) => void;
  onClose: () => void;
}

export const VoiceDictationBar: React.FC<VoiceDictationBarProps> = ({
  lang,
  onInsertText,
  onClose,
}) => {
  // Always hold the freshest onInsertText callback so long-lived SpeechRecognition /
  // MediaRecorder event handlers never overwrite state with a stale WordEditor closure.
  const onInsertTextRef = useRef(onInsertText);
  onInsertTextRef.current = onInsertText;

  // Prefer instant 0đ browser SpeechRecognition whenever supported on standalone domains (e.g. vinaoffice.asia).
  // Fall back to VinaOffice AI recording only when Web Speech API is missing or inside restricted WebView/iframe.
  const prefersAiRecording = (() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return true;
    const ua = navigator.userAgent || '';
    const isInAppWebView = /FBAN|FBAV|Instagram|Zalo|Line|MicroMessenger|wv\b/i.test(ua);
    const isIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();
    const hasSpeechRec = Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    return !hasSpeechRec || isInAppWebView || isIframe;
  })();

  const [dictLang, setDictLang] = useState<'auto' | 'vi-VN' | 'en-US'>('vi-VN');
  const [mode, setMode] = useState<'ai' | 'live'>(prefersAiRecording ? 'ai' : 'live');
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [aiProcessing, setAiProcessing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [capturedWords, setCapturedWords] = useState(0);
  const [micLevel, setMicLevel] = useState(0);

  const recognitionRef = useRef<any>(null);
  const wantListeningRef = useRef(false);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const interimTextRef = useRef('');
  const lastCommittedRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearStartWatchdog = () => {
    if (startWatchdogRef.current) {
      clearTimeout(startWatchdogRef.current);
      startWatchdogRef.current = null;
    }
  };

  const stopMicMeter = () => {
    if (meterRafRef.current != null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  };

  const clearRestartTimer = () => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecordSeconds(0);
  };

  const stopMediaTracks = () => {
    stopMicMeter();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const applyVoicePunctuation = (raw: string) => {
    return raw
      .replace(/\b(xuống dòng|new line)\b/gi, '\n')
      .replace(/\b(chấm câu|dấu chấm)\b/gi, '.')
      .replace(/\b(dấu phẩy)\b/gi, ',')
      .replace(/\b(dấu hỏi|chấm hỏi)\b/gi, '?')
      .replace(/\b(dấu chấm than)\b/gi, '!')
      .replace(/\s+([.,?!])/g, '$1');
  };

  const commitDictatedText = (rawText: string) => {
    const cleaned = applyVoicePunctuation(rawText.trim());
    if (!cleaned) return;
    const now = Date.now();
    // Prevent duplicate final emissions from Android Chrome / WebKit
    if (
      lastCommittedRef.current.text === cleaned &&
      now - lastCommittedRef.current.at < 1800
    ) {
      return;
    }
    lastCommittedRef.current = { text: cleaned, at: now };
    onInsertTextRef.current(cleaned + ' ');
    const wc = cleaned.split(/\s+/).filter(Boolean).length;
    setCapturedWords((prev) => prev + wc);
  };

  const flushPendingInterim = () => {
    const pending = interimTextRef.current.trim();
    interimTextRef.current = '';
    setInterimText('');
    if (pending) {
      commitDictatedText(pending);
      setStatusMsg(
        lang === 'vi'
          ? `Đã chèn đoạn vừa nói: "${pending.slice(0, 60)}${pending.length > 60 ? '...' : ''}"`
          : `Inserted: "${pending.slice(0, 60)}"`
      );
    }
  };

  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      clearRestartTimer();
      clearStartWatchdog();
      stopTimer();
      try {
        recognitionRef.current?.abort?.();
        recognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      stopMediaTracks();
    };
  }, []);

  const transcribeAudioBlob = async (blob: Blob, explicitMime?: string) => {
    setAiProcessing(true);
    setStatusMsg(
      lang === 'vi'
        ? 'VinaOffice AI đang chép giọng nói thành văn bản chuẩn dấu...'
        : 'VinaOffice AI is transcribing your voice...'
    );
    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ghi âm.'));
        reader.readAsDataURL(blob);
      });

      const rawBase64 = dataUrl.includes(',')
        ? dataUrl.slice(dataUrl.indexOf(',') + 1).replace(/\s+/g, '')
        : dataUrl.replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '');

      const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
      const isAppleBrowser =
        /iPad|iPhone|iPod/i.test(ua) || (/Safari/i.test(ua) && !/Chrome|Chromium|Android/i.test(ua));
      const rawMime = (explicitMime || blob.type || (isAppleBrowser ? 'audio/mp4' : 'audio/webm'))
        .split(';')[0]
        .trim()
        .toLowerCase();
      const mimeType =
        rawMime === 'video/mp4' || rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a' || rawMime === 'audio/mp4'
          ? 'audio/mp4'
          : rawMime.startsWith('audio/')
          ? rawMime
          : isAppleBrowser
          ? 'audio/mp4'
          : 'audio/webm';
      const languageParam = dictLang === 'auto' ? 'auto' : dictLang === 'en-US' ? 'en' : 'vi';

      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: rawBase64,
          mimeType,
          language: languageParam,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!res.ok) {
        if (res.status === 404 && !json.error) {
          throw new Error(
            lang === 'vi'
              ? 'Máy chủ chưa có endpoint chép lời AI (404).'
              : 'Transcribe API not found on this deployment (404).'
          );
        }
        const rawErr = String(json.error || `Lỗi chép lời (${res.status})`);
        const safeErr =
          rawErr.length > 220 || rawErr.includes('base64,')
            ? lang === 'vi'
              ? `Máy chủ AI từ chối định dạng âm thanh (${res.status}). Hãy thử nói lại hoặc dùng chế độ Trực tiếp (0đ).`
              : `AI server rejected audio payload (${res.status}). Please retry or use Browser Live Speech.`
            : rawErr;
        throw new Error(safeErr);
      }
      const finalText = (json.text || '').trim();
      if (finalText) {
        commitDictatedText(finalText);
        setStatusMsg(
          lang === 'vi'
            ? 'Đã chèn văn bản vào tài liệu! Bấm "Bắt đầu nói" để tiếp tục.'
            : 'Inserted transcribed text! Click Start to continue.'
        );
      } else {
        setStatusMsg(
          lang === 'vi'
            ? 'Chưa nghe rõ lời nói. Bạn hãy nói gần micro hơn rồi thử lại nhé.'
            : 'No speech detected. Please speak closer to the mic and try again.'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối chép lời AI.';
      const hasLiveSpeech = Boolean(
        typeof window !== 'undefined' && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
      );
      if (hasLiveSpeech) {
        setMode('live');
        setStatusMsg(
          lang === 'vi'
            ? `${msg} — Đã tự chuyển sang chế độ "Trực tiếp (0đ)" chạy ngay trên trình duyệt! Bấm "Bắt đầu nói" để dùng ngay.`
            : `${msg} — Switched automatically to 0đ Browser Live Speech! Click Start to dictate immediately.`
        );
      } else {
        setStatusMsg(msg);
      }
    } finally {
      setAiProcessing(false);
    }
  };

  const startAiRecording = async () => {
    if (isListening && mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
      stopTimer();
      setIsListening(false);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setStatusMsg(
        lang === 'vi'
          ? 'Trình duyệt hiện tại chặn micro trực tiếp — hãy bấm nút "File âm thanh" bên cạnh!'
          : 'Direct mic is blocked in this browser — use the Audio File button!'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      chunksRef.current = [];

      const candidateMimes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/aac',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime =
        typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
          ? candidateMimes.find((m) => MediaRecorder.isTypeSupported(m)) || ''
          : '';

      // Start live visual microphone signal meter
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          const tickMeter = () => {
            if (!audioCtxRef.current) return;
            analyser.getByteTimeDomainData(dataArr);
            let sumSq = 0;
            for (let i = 0; i < dataArr.length; i += 1) {
              const v = (dataArr[i] - 128) / 128;
              sumSq += v * v;
            }
            const rms = Math.sqrt(sumSq / dataArr.length);
            setMicLevel(Math.min(100, Math.round(rms * 380)));
            meterRafRef.current = requestAnimationFrame(tickMeter);
          };
          meterRafRef.current = requestAnimationFrame(tickMeter);
        }
      } catch {
        // ignore WebAudio meter fallback
      }

      // Speech-optimized 32kbps bitrate keeps payloads tiny (~240KB/min) for Vercel serverless limits
      let recorder: MediaRecorder;
      try {
        recorder = chosenMime
          ? new MediaRecorder(stream, { mimeType: chosenMime, audioBitsPerSecond: 32000 })
          : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      } catch {
        recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stopTimer();
        stopMediaTracks();
        setIsListening(false);
        const blobType = chosenMime || recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        chunksRef.current = [];
        if (blob.size < 400) {
          setStatusMsg(
            lang === 'vi'
              ? 'Đoạn ghi âm quá ngắn. Hãy giữ nói ít nhất 1–2 giây rồi bấm Dừng.'
              : 'Recording too short. Speak for at least 1–2 seconds then stop.'
          );
          return;
        }
        void transcribeAudioBlob(blob, blobType);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsListening(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
      setStatusMsg(
        lang === 'vi'
          ? 'Đang ghi âm... Nói xong bấm "Dừng & Chép" để chèn văn bản chuẩn dấu.'
          : 'Recording audio... Click "Stop" when done to transcribe.'
      );
    } catch (err) {
      stopTimer();
      stopMediaTracks();
      setIsListening(false);
      const name = (err as { name?: string })?.name || '';
      setStatusMsg(
        name === 'NotAllowedError' || name === 'PermissionDeniedError'
          ? lang === 'vi'
            ? 'Vui lòng cấp quyền Microphone cho trang web trong Cài đặt trình duyệt (hoặc dùng nút File âm thanh).'
            : 'Please allow Microphone permission in browser settings (or upload an audio file).'
          : lang === 'vi'
          ? 'Không mở được Microphone trên trình duyệt này. Hãy thử mở bằng Chrome/Safari hoặc dùng nút File âm thanh.'
          : 'Could not access microphone. Try Chrome/Safari or upload an audio file.'
      );
    }
  };

  const launchLiveRecognitionSession = (explicitLang?: 'auto' | 'vi-VN' | 'en-US') => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return false;

    // Abort any stale instance cleanly before creating a fresh one
    try {
      recognitionRef.current?.abort?.();
    } catch {
      // ignore
    }
    recognitionRef.current = null;

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isAndroidOrIos = /Android|iPhone|iPad|iPod/i.test(ua);
    const chosenLang = explicitLang || dictLang;

    try {
      const rec = new SpeechRec();
      rec.lang = chosenLang === 'en-US' ? 'en-US' : 'vi-VN';
      // Desktop Chrome/Edge/Safari works best with continuous=true; mobile restarts smoothly per utterance
      rec.continuous = !isAndroidOrIos;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      let receivedAnyAudio = false;
      let startedOk = false;
      let lastFinalIdx = -1;

      clearStartWatchdog();
      startWatchdogRef.current = setTimeout(() => {
        if (recognitionRef.current !== rec || startedOk || !wantListeningRef.current) return;
        try {
          rec.abort();
        } catch {
          // ignore
        }
        wantListeningRef.current = false;
        setIsListening(false);
        setMode('ai');
        setStatusMsg(
          lang === 'vi'
            ? 'Trình duyệt không phản hồi nhận diện trực tiếp — đã tự chuyển sang "Ghi âm AI". Bấm "Bắt đầu nói" để ghi âm và chép chữ chuẩn dấu!'
            : 'Live Speech timed out — switched to AI Record. Click Start to record & transcribe!'
        );
      }, 3500);

      rec.onstart = () => {
        if (recognitionRef.current !== rec) return;
        startedOk = true;
        clearStartWatchdog();
        setIsListening(true);
        setStatusMsg(
          lang === 'vi'
            ? 'Micro đã bật — hãy nói tự nhiên (hỗ trợ nói "xuống dòng", "dấu chấm", "dấu phẩy").'
            : 'Microphone active — speak naturally.'
        );
      };

      rec.onaudiostart = () => {
        if (recognitionRef.current !== rec) return;
        startedOk = true;
        clearStartWatchdog();
        receivedAnyAudio = true;
      };

      rec.onspeechstart = () => {
        if (recognitionRef.current !== rec) return;
        receivedAnyAudio = true;
        setStatusMsg(
          lang === 'vi' ? 'Đang nghe & chuyển giọng nói thành văn bản...' : 'Listening & converting speech...'
        );
      };

      rec.onresult = (event: any) => {
        if (recognitionRef.current !== rec) return;
        startedOk = true;
        clearStartWatchdog();
        receivedAnyAudio = true;
        let interim = '';
        // Guard against Safari / Android Chrome resetting results list length between turns
        if (event.results.length <= lastFinalIdx) {
          lastFinalIdx = -1;
        }
        const startIdx = Math.max(event.resultIndex || 0, lastFinalIdx + 1);
        for (let i = startIdx; i < event.results.length; i++) {
          const resItem = event.results[i];
          const transcript = String(resItem?.[0]?.transcript || '');
          if (!transcript) continue;
          if (resItem.isFinal) {
            lastFinalIdx = i;
            interimTextRef.current = '';
            commitDictatedText(transcript);
            setStatusMsg(
              lang === 'vi'
                ? 'Đã chèn chữ vào tài liệu! Tiếp tục nói hoặc bấm "Dừng nghe".'
                : 'Inserted into document! Keep speaking or click Stop.'
            );
          } else {
            interim += transcript;
          }
        }
        interimTextRef.current = interim;
        setInterimText(interim);
      };

      rec.onerror = (ev: any) => {
        if (recognitionRef.current !== rec) return;
        clearStartWatchdog();
        const errCode = String(ev?.error || '');
        if (errCode === 'no-speech') {
          setStatusMsg(
            lang === 'vi'
              ? 'Micro đang mở nhưng chưa nghe tiếng nói — hãy nói to & gần micro hơn...'
              : 'Mic is open — please speak louder or closer to the mic...'
          );
          return;
        }
        if (errCode === 'aborted') {
          return;
        }

        // Flush any uncommitted interim words before stopping
        flushPendingInterim();
        wantListeningRef.current = false;
        clearRestartTimer();
        setIsListening(false);

        if (errCode === 'service-not-allowed' || errCode === 'network' || errCode === 'language-not-supported') {
          setMode('ai');
          setStatusMsg(
            lang === 'vi'
              ? 'Trình duyệt không kết nối được dịch vụ giọng nói trực tiếp — đã chuyển sang "Ghi âm AI". Bấm "Bắt đầu nói" ngay để ghi âm!'
              : 'Browser Live Speech unavailable — switched to AI Record. Click Start to record!'
          );
          return;
        }
        setStatusMsg(
          errCode === 'not-allowed'
            ? lang === 'vi'
              ? `Trình duyệt đang chặn Micro trên ${window.location.hostname}. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ → Cho phép Microphone rồi bấm "Bắt đầu nói"!`
              : `Microphone blocked on ${window.location.hostname}. Click the lock icon in the address bar and allow Microphone.`
            : errCode === 'audio-capture'
            ? lang === 'vi'
              ? 'Không tìm thấy thiết bị Micro đang hoạt động (hoặc ứng dụng khác đang chiếm micro). Hãy kiểm tra lại micro trên máy.'
              : 'No active microphone detected. Please check your input device.'
            : lang === 'vi'
            ? `Nhận diện trực tiếp tạm dừng (${errCode}). Bấm "Bắt đầu nói" để thử lại hoặc chuyển sang "Ghi âm AI".`
            : `Speech error (${errCode}). Retry or switch to AI Record mode.`
        );
      };

      rec.onend = () => {
        if (recognitionRef.current !== rec) return;
        // Flush any spoken interim words that browser hadn't finalized before ending the turn
        if (interimTextRef.current.trim()) {
          flushPendingInterim();
        }
        if (wantListeningRef.current) {
          clearRestartTimer();
          restartTimerRef.current = setTimeout(() => {
            if (!wantListeningRef.current) return;
            const restarted = launchLiveRecognitionSession(chosenLang);
            if (!restarted) {
              wantListeningRef.current = false;
              setIsListening(false);
            }
          }, receivedAnyAudio ? 180 : 420);
          return;
        }
        wantListeningRef.current = false;
        setIsListening(false);
      };

      recognitionRef.current = rec;
      // Start synchronously within click gesture so Safari/Chrome never reject or lock the mic twice
      rec.start();
      return true;
    } catch {
      return false;
    }
  };

  const toggleLiveSpeech = () => {
    if (isListening || wantListeningRef.current) {
      wantListeningRef.current = false;
      clearRestartTimer();
      // Commit any interim words right away so nothing spoken is lost on Stop
      flushPendingInterim();
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setStatusMsg(
        lang === 'vi'
          ? 'Trình duyệt yêu cầu truy cập qua HTTPS (https://) để bật Micro nói viết chữ.'
          : 'Microphone dictation requires a secure HTTPS connection.'
      );
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMode('ai');
      void startAiRecording();
      return;
    }

    wantListeningRef.current = true;
    setIsListening(true);
    setStatusMsg(
      lang === 'vi'
        ? 'Đang bật Micro nhận diện trực tiếp... Hãy bắt đầu nói.'
        : 'Starting live voice dictation... Begin speaking.'
    );

    const started = launchLiveRecognitionSession(dictLang);
    if (!started) {
      wantListeningRef.current = false;
      setIsListening(false);
      setMode('ai');
      void startAiRecording();
    }
  };

  const handleAudioFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void transcribeAudioBlob(file, file.type || 'audio/mp4');
  };

  const fmtSec = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="no-print px-2.5 sm:px-4 py-2 bg-blue-50/95 dark:bg-blue-950/60 border-b border-blue-200 dark:border-blue-900 flex flex-col gap-1.5 text-xs">
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={aiProcessing}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (mode === 'ai') {
                void startAiRecording();
              } else {
                toggleLiveSpeech();
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-white transition-colors whitespace-nowrap ${
              isListening
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-blue-600 hover:bg-blue-700 disabled:opacity-60'
            }`}
          >
            {isListening ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span>
              {isListening
                ? mode === 'ai'
                  ? `${lang === 'vi' ? 'Dừng & Chép' : 'Stop'} (${fmtSec(recordSeconds)})`
                  : lang === 'vi'
                  ? 'Dừng nghe'
                  : 'Stop'
                : aiProcessing
                ? lang === 'vi'
                  ? 'Đang chép...'
                  : 'Transcribing...'
                : lang === 'vi'
                ? 'Bắt đầu nói'
                : 'Start'}
            </span>
          </button>

          {/* Dual Engine Switcher: Trực tiếp 0đ vs Ghi âm AI */}
          <div className="flex rounded-lg border border-blue-200 dark:border-blue-800 overflow-hidden bg-white dark:bg-slate-900 shrink-0">
            <button
              type="button"
              disabled={isListening || aiProcessing}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setMode('live');
                setStatusMsg('');
              }}
              className={`px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                mode === 'live' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
              title="Nhận diện giọng nói trực tiếp 0đ ngay trên trình duyệt"
            >
              {lang === 'vi' ? 'Trực tiếp (0đ)' : 'Live (Free)'}
            </button>
            <button
              type="button"
              disabled={isListening || aiProcessing}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setMode('ai');
                setStatusMsg('');
              }}
              className={`px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                mode === 'ai' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
              title="Ghi âm AI — chép lời chuẩn dấu câu, tương thích iPhone, Safari & mọi trình duyệt"
            >
              {lang === 'vi' ? 'Ghi âm AI' : 'AI Record'}
            </button>
          </div>

          <select
            value={dictLang}
            onChange={(e) => {
              const nextLang = e.target.value as 'auto' | 'vi-VN' | 'en-US';
              setDictLang(nextLang);
              if (mode === 'live' && wantListeningRef.current) {
                launchLiveRecognitionSession(nextLang);
              }
            }}
            className="px-1.5 py-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-[11px] font-medium"
          >
            <option value="vi-VN">Tiếng Việt</option>
            <option value="en-US">English</option>
            <option value="auto">{lang === 'vi' ? 'Tự động' : 'Auto'}</option>
          </select>

          <label
            className="px-2 py-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 text-[11px] font-semibold cursor-pointer hover:bg-blue-50 whitespace-nowrap"
            title={lang === 'vi' ? 'Tải file ghi âm / Voice Memo lên để chép thành chữ' : 'Upload audio file to transcribe'}
          >
            <span>{lang === 'vi' ? 'File âm thanh' : 'Audio File'}</span>
            <input
              type="file"
              accept="audio/*"
              onChange={handleAudioFileUpload}
              disabled={aiProcessing}
              className="hidden"
            />
          </label>

          {interimText.trim() && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={flushPendingInterim}
              className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold whitespace-nowrap"
            >
              {lang === 'vi' ? 'Chèn ngay' : 'Insert now'}
            </button>
          )}

          {capturedWords > 0 && (
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              +{capturedWords} {lang === 'vi' ? 'từ' : 'words'}
            </span>
          )}
        </div>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (interimTextRef.current.trim()) flushPendingInterim();
            onClose();
          }}
          className="p-1.5 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900 text-blue-700 dark:text-blue-300 shrink-0"
          title={lang === 'vi' ? 'Đóng thanh Nói viết chữ' : 'Close Voice Dictation'}
        >
          <MicOff className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-[11px] text-blue-800 dark:text-blue-200 leading-snug flex-1 min-w-[200px]">
          {interimText
            ? `${lang === 'vi' ? 'Đang nghe: ' : 'Hearing: '}"${interimText}..."`
            : statusMsg ||
              (mode === 'ai'
                ? lang === 'vi'
                  ? 'Chế độ Ghi âm AI: Bấm "Bắt đầu nói", nói xong bấm "Dừng & Chép" để tự động chèn văn bản chuẩn dấu câu.'
                  : 'AI Recording: Click Start, speak, then click Stop to transcribe.'
                : lang === 'vi'
                ? 'Đặt con trỏ vào vị trí cần chèn rồi bấm "Bắt đầu nói" để nhập văn bản trực tiếp bằng giọng nói.'
                : 'Place cursor in the document and click Start to dictate live.')}
        </div>
        {isListening && mode === 'ai' && (
          <div className="flex items-center gap-1.5 shrink-0" title={lang === 'vi' ? 'Cường độ tín hiệu Micro' : 'Mic input level'}>
            <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-300">Mic</span>
            <div className="w-20 h-2 rounded-full bg-blue-200/80 dark:bg-blue-900 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-75"
                style={{ width: `${Math.max(8, micLevel)}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. Print Preview & Direct PDF / DOCX Download Modal
// ---------------------------------------------------------------------------
interface PrintPreviewModalProps {
  title: string;
  lang: AppLanguage;
  previewHtml: string;
  onPrintNow: () => void;
  onDownloadPdf: () => void;
  onDownloadDocx: () => void;
  busyPdf: boolean;
  onClose: () => void;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  title,
  lang,
  previewHtml,
  onPrintNow,
  onDownloadPdf,
  onDownloadDocx,
  busyPdf,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Printer className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? `Xem trước khi in: ${title}` : `Print Preview: ${title}`}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDownloadDocx}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileDown className="w-3.5 h-3.5 text-blue-600" />
              <span>.DOCX</span>
            </button>
            <button
              type="button"
              disabled={busyPdf}
              onClick={onDownloadPdf}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{busyPdf ? (lang === 'vi' ? 'Đang xuất PDF...' : 'Exporting...') : 'Tải PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onPrintNow}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'In ngay' : 'Print Now'}</span>
            </button>
            <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-200 dark:bg-slate-950 p-6 flex justify-center">
          <div
            className="w-full max-w-[794px] min-h-[960px] bg-white text-slate-900 shadow-lg p-12 word-editor-canvas"
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        </div>
      </div>
    </div>
  );
};
