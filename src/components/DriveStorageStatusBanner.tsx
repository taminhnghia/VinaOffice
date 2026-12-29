import React, { useEffect, useState } from 'react';
import { AlertTriangle, CloudOff, HardDrive, ShieldCheck } from 'lucide-react';
import {
  fetchStorageStatus,
  formatStorageBytes,
  getStorageProviderLabelVi,
  type ClientStorageStatus,
} from '../services/storageAdapter';

export interface DriveStorageStatusBannerProps {
  usedBytes?: number;
  quotaBytes?: number;
  lang?: 'vi' | 'en';
}

/**
 * Displays honest real-time storage durability status (Supabase Private Bucket / R2 / Local)
 * and quota threshold alerts (70% / 85% / 95%).
 */
export const DriveStorageStatusBanner: React.FC<DriveStorageStatusBannerProps> = ({
  usedBytes = 0,
  quotaBytes,
  lang = 'vi',
}) => {
  const [status, setStatus] = useState<ClientStorageStatus | null>(null);
  const isVi = lang === 'vi';

  useEffect(() => {
    let active = true;
    fetchStorageStatus().then((res) => {
      if (active) setStatus(res);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!status) return null;

  const limit = quotaBytes ?? status.defaultUserQuotaBytes;
  const pct = limit > 0 ? Math.min(100, Math.round((usedBytes / limit) * 100)) : 0;
  const isNearFull = pct >= 85;
  const isWarn70 = pct >= 70 && pct < 85;

  const isDurable = status.durable && status.configured;
  const toneClasses = !isDurable
    ? 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
    : isNearFull
      ? 'border-rose-200 bg-rose-50/80 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
      : isWarn70
        ? 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
        : 'border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200';

  const barClass = !isDurable
    ? 'bg-amber-600'
    : pct >= 95
      ? 'bg-rose-600'
      : pct >= 85
        ? 'bg-orange-500'
        : pct >= 70
          ? 'bg-amber-500'
          : 'bg-emerald-600';

  return (
    <div className={`w-full rounded-xl border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${toneClasses}`}>
      <div className="flex items-center gap-2 min-w-0">
        {!isDurable ? (
          status.provider === 'ephemeral_local' ? (
            <HardDrive className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <CloudOff className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          )
        ) : isNearFull ? (
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
        ) : (
          <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        )}
        <div className="min-w-0">
          <div className="font-semibold truncate">
            {isDurable
              ? isVi
                ? `Lưu trữ bền vững: ${getStorageProviderLabelVi(status.provider)}${status.bucket ? ` · ${status.bucket}` : ''}`
                : `Durable Storage: ${status.provider}${status.bucket ? ` · ${status.bucket}` : ''}`
              : isVi
                ? 'Chưa cấu hình Cloud Storage bền vững'
                : 'Cloud Storage Not Configured'}
          </div>
          {isDurable ? (
            <div className="text-[11px] opacity-85 truncate">
              {isVi
                ? `Bucket riêng tư · Tối đa ${Math.round(status.maxUploadBytes / (1024 * 1024))} MB/tệp · Signed URL có thời hạn ngắn`
                : `Private bucket · Max ${Math.round(status.maxUploadBytes / (1024 * 1024))} MB/file · Short-lived signed URLs`}
              {pct >= 95
                ? isVi ? ' · Cảnh báo: sắp hết dung lượng (>=95%)' : ' · Critical: quota >=95%'
                : pct >= 85
                  ? isVi ? ' · Cảnh báo dung lượng (>=85%)' : ' · High quota warning (>=85%)'
                  : pct >= 70
                    ? isVi ? ' · Lưu ý dung lượng (>=70%)' : ' · Quota notice (>=70%)'
                    : ''}
            </div>
          ) : (
            <div className="text-[11px] opacity-85 truncate">
              {status.warning ||
                (isVi
                  ? 'Tệp chỉ lưu cục bộ trên trình duyệt (IndexedDB). Không giả lập tải lên đám mây.'
                  : 'Files are stored locally in browser IndexedDB only.')}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="w-24 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
          <div className={`h-full transition-all ${barClass}`} style={{ width: `${pct}%` }} />
        </div>
        <span className="font-mono text-[11px]">
          {formatStorageBytes(usedBytes)} / {formatStorageBytes(limit)}
        </span>
      </div>
    </div>
  );
};
