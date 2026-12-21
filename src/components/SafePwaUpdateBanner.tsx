import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, X } from 'lucide-react';
import {
  applyPwaUpdateSafely,
  evaluateSafePwaUpdate,
  type SafePwaUpdateState,
} from '../utils/safePwaUpdate';

declare global {
  interface Window {
    __vinaOfficeApplySwUpdate?: () => void;
  }
}

export const SafePwaUpdateBanner: React.FC<{ lang?: 'vi' | 'en' }> = ({ lang = 'vi' }) => {
  const [updateWaiting, setUpdateWaiting] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [evalState, setEvalState] = useState<SafePwaUpdateState>(() => evaluateSafePwaUpdate(false));
  const isVi = lang === 'vi';

  useEffect(() => {
    const onUpdateReady = () => {
      setDismissed(false);
      setUpdateWaiting(true);
      setEvalState(evaluateSafePwaUpdate(true));
    };
    window.addEventListener('vinaoffice:pwa-update-ready', onUpdateReady);
    return () => window.removeEventListener('vinaoffice:pwa-update-ready', onUpdateReady);
  }, []);

  if (!updateWaiting || dismissed) return null;

  const handleApply = () => {
    const stateNow = evaluateSafePwaUpdate(true);
    setEvalState(stateNow);
    const res = applyPwaUpdateSafely(() => {
      if (window.__vinaOfficeApplySwUpdate) {
        window.__vinaOfficeApplySwUpdate();
      } else {
        window.location.reload();
      }
    });
    if (!res.applied) {
      setEvalState(evaluateSafePwaUpdate(true));
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] w-[min(94vw,520px)] rounded-2xl border border-blue-200 dark:border-blue-800 bg-white/95 dark:bg-slate-900/95 shadow-xl px-4 py-3 flex items-start gap-3 backdrop-blur"
    >
      {evalState.deferredBecauseDirty ? (
        <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
      ) : (
        <RefreshCw className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
      )}
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-slate-900 dark:text-white">
          {evalState.deferredBecauseDirty
            ? isVi
              ? 'Tạm hoãn cập nhật để bảo vệ tài liệu chưa lưu'
              : 'Update deferred to protect unsaved changes'
            : isVi
              ? 'Phiên bản VinaOffice AI mới đã sẵn sàng'
              : 'New VinaOffice AI version is ready'}
        </div>
        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
          {evalState.messageVi}
        </p>
        <div className="flex items-center gap-2 mt-2">
          <button
            type="button"
            onClick={handleApply}
            className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 text-[11px] font-semibold"
          >
            {evalState.deferredBecauseDirty
              ? isVi
                ? 'Kiểm tra lại & Cập nhật'
                : 'Re-check & Update'
              : isVi
                ? 'Cập nhật ngay'
                : 'Update Now'}
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300"
          >
            {isVi ? 'Để sau' : 'Later'}
          </button>
        </div>
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={() => setDismissed(true)}
        className="text-slate-400 hover:text-slate-600"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
