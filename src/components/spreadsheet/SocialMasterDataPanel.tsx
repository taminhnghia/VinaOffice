import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  GitCompare,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ExcelSheet } from '../../types';
import {
  checkDuplicatePublishingGuard,
  compareMasterDataWorkbooks,
  extractSocialMasterRecords,
  type SocialPostStatus,
  VALID_SOCIAL_STATUSES,
} from '../../utils/socialMasterData';
import { serializeSafeCsv } from '../../utils/safeXlsxAdapter';
import { downloadBlob, sanitizeFilename } from '../../utils/fileHelpers';

export interface SocialMasterDataPanelProps {
  open: boolean;
  sheets: ExcelSheet[];
  activeSheet: ExcelSheet;
  onClose: () => void;
  onUpdateCell: (cellKey: string, value: string) => void;
  onNotify: (msg: string) => void;
}

export const SocialMasterDataPanel: React.FC<SocialMasterDataPanelProps> = ({
  open,
  sheets,
  activeSheet,
  onClose,
  onUpdateCell,
  onNotify,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ISSUES' | SocialPostStatus>('ALL');
  const [compareSheetId, setCompareSheetId] = useState<string>('');
  const [overrideNote, setOverrideNote] = useState<string>('');
  const [guardMessage, setGuardMessage] = useState<string | null>(null);

  const extracted = useMemo(() => extractSocialMasterRecords(activeSheet), [activeSheet]);

  const compareSheet = useMemo(
    () => sheets.find((s) => s.id === compareSheetId && s.id !== activeSheet.id) || null,
    [sheets, compareSheetId, activeSheet.id]
  );

  const diffResult = useMemo(() => {
    if (!compareSheet) return null;
    const other = extractSocialMasterRecords(compareSheet);
    return compareMasterDataWorkbooks(other.records, extracted.records);
  }, [compareSheet, extracted.records]);

  const filteredRecords = useMemo(() => {
    return extracted.records.filter((r) => {
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'ISSUES') return !r.validationOk;
      return r.normalizedStatus === statusFilter;
    });
  }, [extracted.records, statusFilter]);

  if (!open) return null;

  const statusColIdx = extracted.mapping.status;

  const handleStatusChange = (rowNumber: number, currentStatus: string, nextStatus: string) => {
    const guard = checkDuplicatePublishingGuard(currentStatus, nextStatus, overrideNote);
    if (!guard.allowed) {
      setGuardMessage(guard.reasonVi || 'Đã chặn thay đổi trạng thái.');
      onNotify(guard.reasonVi || 'Đã chặn thay đổi trạng thái.');
      return;
    }
    if (statusColIdx === undefined) {
      onNotify('Chưa tìm thấy cột Status trong bảng hiện tại.');
      return;
    }
    const letter = String.fromCharCode(65 + statusColIdx);
    onUpdateCell(`${letter}${rowNumber}`, nextStatus);
    setGuardMessage(null);
    onNotify(
      guard.requiresOverride
        ? `Đã cập nhật trạng thái dòng ${rowNumber} -> ${nextStatus} (có ghi nhận lý do ghi đè).`
        : `Đã cập nhật trạng thái dòng ${rowNumber} -> ${nextStatus}.`
    );
  };

  const handleExportSafeCsv = () => {
    const headers = extracted.headers;
    const rows = [
      headers,
      ...extracted.records.map((r) => headers.map((h) => r.rawRow[h] ?? '')),
    ];
    const csv = serializeSafeCsv(rows, { includeBom: true, escapeFormulaInjection: true });
    downloadBlob(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      `${sanitizeFilename(activeSheet.name, 'MasterData')}_safe.csv`
    );
    onNotify('Đã xuất CSV an toàn (UTF-8 BOM, khóa tự động ký tự công thức).');
  };

  const s = extracted.summary;

  return (
    <div className="fixed inset-0 z-[115] flex justify-end bg-slate-900/40" role="dialog" aria-modal="true" aria-label="Quản trị dữ liệu nội dung">
      <div className="flex h-full w-full max-w-3xl flex-col border-l border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold">Quản trị nội dung & đối chiếu Master Data</h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Sheet đang mở: {activeSheet.name} · Google Sheets chưa kết nối trực tiếp (nhập/xuất thủ công)
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportSafeCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất CSV an toàn
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Computed Dashboard KPIs (zero hardcoded numbers) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tổng bản ghi</div>
              <div className="mt-1 text-xl font-semibold tabular-nums">{s.totalRecords}</div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">HOLD / READY</div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {s.statusCounts.HOLD} / {s.statusCounts.READY}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">PUBLISHED / HISTORY</div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {s.statusCounts.PUBLISHED} / {s.statusCounts.PUBLISHED_HISTORY}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">Trùng mã / Lỗi media</div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {s.duplicatePostIds.length} / {s.mediaIssueCount}
              </div>
            </div>
          </div>

          {s.unverifiedMediaCount > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <span>
                Có <strong className="tabular-nums">{s.unverifiedMediaCount}</strong> đường dẫn media bên ngoài được đánh dấu{' '}
                <strong>UNVERIFIED</strong> (VinaSheet không tự tải URL ngoài trong chế độ kiểm tra cục bộ).
              </span>
            </div>
          )}

          {guardMessage && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <div>{guardMessage}</div>
            </div>
          )}

          {/* Filter + Override Reason */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['ALL', 'HOLD', 'READY', 'PUBLISHED', 'ISSUES'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    statusFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  {tab === 'ALL' ? 'Tất cả' : tab === 'ISSUES' ? 'Lỗi kiểm tra' : tab}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={overrideNote}
              onChange={(e) => setOverrideNote(e.target.value)}
              placeholder="Lý do ghi đè PUBLISHED → READY (≥6 ký tự)"
              className="w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          {/* Records Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Dòng</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Mã bài</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Tiêu đề</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Lịch đăng</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Trạng thái</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-slate-700">Kiểm tra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                      Không có bản ghi phù hợp. Hãy nhập bảng tính có cột Post ID và Status.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.slice(0, 200).map((rec) => (
                    <tr key={`${rec.rowNumber}_${rec.postId}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-400">{rec.rowNumber}</td>
                      <td className="px-3 py-2 font-mono tabular-nums font-medium">{rec.postId || '—'}</td>
                      <td className="max-w-[200px] truncate px-3 py-2">{rec.title || rec.captionVi || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-600 dark:text-slate-300">
                        {rec.scheduledDate || '—'} {rec.scheduledTime}
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={rec.normalizedStatus === 'UNKNOWN' ? '' : rec.normalizedStatus}
                          onChange={(e) => handleStatusChange(rec.rowNumber, rec.status, e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          {rec.normalizedStatus === 'UNKNOWN' && (
                            <option value="">{rec.status || 'Chưa rõ'}</option>
                          )}
                          {VALID_SOCIAL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                        {rec.validationOk ? (
                          'Hợp lệ'
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            {[
                              rec.isDuplicateId ? 'Trùng ID' : '',
                              rec.missingFields.length ? `Thiếu ${rec.missingFields.join('/')}` : '',
                              rec.normalizedStatus === 'UNKNOWN' ? 'Sai Status' : '',
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Cảnh báo'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Google Sheets Coexistence Dry-run Diff */}
          <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-slate-500" />
              <h3 className="text-sm font-semibold">Đối chiếu Dry-run (Google Sheets ↔ VinaSheet)</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chọn một Sheet khác (ví dụ bản CSV xuất thủ công từ Google Sheets) để xem khác biệt trước khi chỉnh sửa. Không tự ghi đè dữ liệu.
            </p>
            <select
              value={compareSheetId}
              onChange={(e) => setCompareSheetId(e.target.value)}
              className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Chọn Sheet để đối chiếu...</option>
              {sheets
                .filter((sh) => sh.id !== activeSheet.id)
                .map((sh) => (
                  <option key={sh.id} value={sh.id}>
                    {sh.name}
                  </option>
                ))}
            </select>

            {diffResult && (
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="text-slate-500">Thêm mới</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums">{diffResult.added.length}</div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="text-slate-500">Thay đổi</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums">{diffResult.changed.length}</div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="text-slate-500">Không đổi</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums">{diffResult.unchanged.length}</div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="text-slate-500">Chỉ có ở bản cũ</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums">{diffResult.removed.length}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
