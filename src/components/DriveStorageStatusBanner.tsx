import React, { useEffect, useState } from 'react';
import { CloudOff, HardDrive, ShieldCheck } from 'lucide-react';
import { fetchStorageStatus, formatStorageBytes, type ClientStorageStatus } from '../services/storageAdapter';

export interface DriveStorageStatusBannerProps {
  usedBytes?: number;
  quotaBytes?: number;
  lang?: 'vi' | 'en';
}

/**
 * Displays honest real-time storage durability status (Durable Cloud vs Ephemeral vs Local IndexedDB)
 * so users are never misled about whether uploaded file bytes are persisted in durable cloud storage.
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

  const isDurable = status.durable && status.configured;
  const toneClasses = isDurable
    ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
    : 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200';

  return (
    <div className={`w-full rounded-xl border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${toneClasses}`}>
      <div className="flex items-center gap-2 min-w-0">
        {isDurable ? (
          <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : status.provider === 'ephemeral_local' ? (
          <HardDrive className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
        ) : (
          <CloudOff className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
        )}
        <div className="min-w-0">
          <div className="font-semibold truncate">
            {isDurable
              ? isVi
                ? `Lưu trữ bền vững: ${status.provider === 'r2_s3' ? 'Cloudflare R2 / S3' : 'Firebase Storage'}`
                : `Durable Cloud Storage: ${status.provider}`
              : isVi
                ? 'Chế độ cục bộ / Chưa cấu hình Cloud Storage (CONFIG_REQUIRED)'
                : 'Local Only / Cloud Storage Not Configured (CONFIG_REQUIRED)'}
          </div>
          {!isDurable && (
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
          <div
            className={`h-full transition-all ${isDurable ? 'bg-emerald-600' : 'bg-amber-600'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="font-mono text-[11px]">
          {formatStorageBytes(usedBytes)} / {formatStorageBytes(limit)}
        </span>
      </div>
    </div>
  );
};
