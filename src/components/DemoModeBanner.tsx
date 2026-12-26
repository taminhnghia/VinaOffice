import React, { useState } from 'react';
import { FlaskConical, RotateCcw, X } from 'lucide-react';
import { DEMO_ENVIRONMENT_BANNER_VI, isDemoModeActive } from '../demo/demoEnvironment';

export interface DemoModeBannerProps {
  lang?: 'vi' | 'en';
}

export const DemoModeBanner: React.FC<DemoModeBannerProps> = ({ lang = 'vi' }) => {
  const [dismissed, setDismissed] = useState(false);
  const [resetNote, setResetNote] = useState<string | null>(null);
  if (dismissed || !isDemoModeActive()) return null;

  const handleResetHint = () => {
    setResetNote(
      lang === 'vi'
        ? 'Để khôi phục dữ liệu Demo trên máy chủ, gọi POST /api/demo/reset bằng tài khoản quản trị demo.'
        : 'To reset server demo data, call POST /api/demo/reset with an authorized demo admin account.',
    );
  };

  return (
    <div
      role="status"
      className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-lg z-50 rounded-xl border border-amber-300 bg-amber-50/95 dark:bg-amber-950/95 dark:border-amber-700 px-3.5 py-2.5 text-amber-950 dark:text-amber-100 shadow-lg backdrop-blur flex items-start gap-2.5"
    >
      <FlaskConical className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
      <div className="min-w-0 flex-1 text-xs leading-relaxed">
        <div className="font-bold">
          {lang === 'vi' ? DEMO_ENVIRONMENT_BANNER_VI : 'ISOLATED DEMO ENVIRONMENT — Synthetic data only; zero real payments or emails.'}
        </div>
        {resetNote && <div className="mt-1 text-[11px] opacity-85">{resetNote}</div>}
      </div>
      <button
        type="button"
        onClick={handleResetHint}
        title={lang === 'vi' ? 'Hướng dẫn đặt lại dữ liệu Demo' : 'Demo reset info'}
        className="p-1 rounded-lg hover:bg-amber-200/70 dark:hover:bg-amber-800/70 shrink-0"
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label={lang === 'vi' ? 'Ẩn thông báo Demo' : 'Dismiss demo banner'}
        className="p-1 rounded-lg hover:bg-amber-200/70 dark:hover:bg-amber-800/70 shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
