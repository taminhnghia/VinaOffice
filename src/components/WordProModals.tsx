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
          <button
            type="button"
            onClick={() => {
              onExportMergedDocx(combinedBatchHtml);
              onClose();
            }}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? `Xuất ${records.length} bản ra .DOCX` : `Export ${records.length} to .DOCX`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Voice-to-Text Dictation Bar (Dual Engine: Live Speech API + Gemini AI)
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
  const [dictLang, setDictLang] = useState<'vi-VN' | 'en-US'>(lang === 'vi' ? 'vi-VN' : 'en-US');
  const [mode, setMode] = useState<'live' | 'ai'>('live');
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [aiProcessing, setAiProcessing] = useState(false);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      try {
        mediaRecorderRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const applyVoicePunctuation = (raw: string) => {
    return raw
      .replace(/\b(xuống dòng|new line)\b/gi, '\n')
      .replace(/\b(chấm câu|dấu chấm)\b/gi, '.')
      .replace(/\b(dấu phẩy)\b/gi, ',');
  };

  const toggleLiveSpeech = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setInterimText('');
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatusMsg(
        lang === 'vi'
          ? 'Trình duyệt không hỗ trợ Live Speech — tự chuyển sang chế độ Ghi âm AI chuẩn xác!'
          : 'Browser lacks Live Speech — switching to Gemini AI Voice Dictation!'
      );
      setMode('ai');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = dictLang;
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            onInsertText(applyVoicePunctuation(transcript.trim()) + ' ');
          } else {
            interim += transcript;
          }
        }
        setInterimText(interim);
      };

      rec.onerror = (ev: any) => {
        setIsListening(false);
        setStatusMsg(
          ev.error === 'not-allowed'
            ? lang === 'vi'
              ? 'Vui lòng cấp quyền Microphone cho trình duyệt hoặc thử chế độ Ghi âm AI.'
              : 'Please allow Microphone permission.'
            : lang === 'vi'
            ? `Live Speech gián đoạn (${ev.error}). Bạn có thể chuyển sang nút "Ghi âm AI".`
            : `Speech error (${ev.error}). Try AI Record mode.`
        );
      };

      rec.onend = () => {
        setIsListening(false);
        setInterimText('');
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setStatusMsg(
        lang === 'vi'
          ? 'Đang nghe... Hãy nói tự nhiên (nói "xuống dòng", "dấu chấm", "dấu phẩy").'
          : 'Listening... Speak naturally into your microphone.'
      );
    } catch {
      setMode('ai');
    }
  };

  const toggleAiRecording = async () => {
    if (isListening) {
      mediaRecorderRef.current?.stop();
      setIsListening(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const mr = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 400) return;
        setAiProcessing(true);
        setStatusMsg(lang === 'vi' ? 'AI đang chuyển giọng nói thành chữ...' : 'AI transcribing voice...');
        try {
          const base64: string = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          const res = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType,
              language: dictLang.startsWith('en') ? 'en' : 'vi',
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Transcribe failed');
          if (data.text) {
            onInsertText(data.text + ' ');
            setStatusMsg(lang === 'vi' ? 'Đã chèn văn bản từ giọng nói!' : 'Inserted transcribed text!');
          }
        } catch (err) {
          setStatusMsg(err instanceof Error ? err.message : 'Lỗi nhận diện giọng nói');
        } finally {
          setAiProcessing(false);
        }
      };

      mediaRecorderRef.current = mr;
      mr.start();
      setIsListening(true);
      setStatusMsg(
        lang === 'vi'
          ? 'Đang ghi âm AI... Bấm Dừng khi đọc xong để AI chèn chữ chuẩn dấu câu.'
          : 'Recording for AI transcription... Click Stop when finished.'
      );
    } catch {
      setStatusMsg(
        lang === 'vi'
          ? 'Không truy cập được Microphone. Hãy cấp quyền Micro trên thanh địa chỉ trình duyệt.'
          : 'Microphone access denied. Please enable mic permission.'
      );
    }
  };

  return (
    <div className="no-print px-4 py-2 bg-blue-50 dark:bg-blue-950/60 border-b border-blue-200 dark:border-blue-900 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          disabled={aiProcessing}
          onClick={mode === 'live' ? toggleLiveSpeech : toggleAiRecording}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-white transition-colors ${
            isListening
              ? 'bg-red-600 hover:bg-red-700 animate-pulse'
              : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {isListening ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          <span>
            {isListening
              ? lang === 'vi'
                ? 'Dừng nghe'
                : 'Stop'
              : aiProcessing
              ? lang === 'vi'
                ? 'Đang chép lời...'
                : 'Transcribing...'
              : lang === 'vi'
              ? 'Bắt đầu nói'
              : 'Start Dictation'}
          </span>
        </button>

        <div className="flex rounded-lg border border-blue-200 dark:border-blue-800 overflow-hidden bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setMode('live')}
            className={`px-2.5 py-1 text-[11px] font-medium ${
              mode === 'live' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'vi' ? 'Trực tiếp' : 'Live'}
          </button>
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={`px-2.5 py-1 text-[11px] font-medium ${
              mode === 'ai' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'vi' ? 'Ghi âm AI (Siêu chuẩn)' : 'AI Transcribe'}
          </button>
        </div>

        <select
          value={dictLang}
          onChange={(e) => setDictLang(e.target.value as 'vi-VN' | 'en-US')}
          className="px-2 py-1 rounded border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="vi-VN">Tiếng Việt</option>
          <option value="en-US">English</option>
        </select>

        <span className="text-blue-800 dark:text-blue-200">
          {interimText ? `"${interimText}..."` : statusMsg || (lang === 'vi' ? 'Bấm "Bắt đầu nói" để nhập văn bản bằng giọng nói.' : 'Click Start Dictation to speak.')}
        </span>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="p-1 rounded hover:bg-blue-100 dark:hover:bg-blue-900 text-blue-700 dark:text-blue-300"
      >
        <MicOff className="w-4 h-4" />
      </button>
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
