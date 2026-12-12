import React, { useEffect, useState } from 'react';
import { FileText, Presentation, Table2 } from 'lucide-react';
import { AppLanguage } from '../types';

interface VinaSplashScreenProps {
  lang: AppLanguage;
  onDone?: () => void;
}

/**
 * WPS Office-inspired fast branded startup splash screen (~850ms + smooth fade-out).
 * Never blocks interaction for long and respects system/saved dark mode cleanly.
 */
export const VinaSplashScreen: React.FC<VinaSplashScreenProps> = ({ lang, onDone }) => {
  const [progress, setProgress] = useState(14);
  const [fadingOut, setFadingOut] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setProgress(58), 160);
    const t2 = window.setTimeout(() => setProgress(92), 460);
    const t3 = window.setTimeout(() => {
      setProgress(100);
      setFadingOut(true);
    }, 760);
    const t4 = window.setTimeout(() => {
      setHidden(true);
      onDone?.();
    }, 1060);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [onDone]);

  if (hidden) return null;

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 transition-opacity duration-300 select-none ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="VinaOffice AI Loading"
    >
      <div className="flex flex-col items-center px-6 max-w-sm w-full">
        {/* WPS-inspired crisp centered logo emblem */}
        <div className="relative mb-5">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 shadow-xl shadow-blue-600/25 flex items-center justify-center border border-white/25">
            <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
              <path
                d="M14 16L27 48H33L46 16H38.5L30 38.5L21.5 16H14Z"
                fill="#FFFFFF"
              />
              <circle cx="48" cy="45" r="5" fill="#38BDF8" />
            </svg>
          </div>
        </div>

        {/* Brand wordmark */}
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            VinaOffice <span className="text-blue-600 dark:text-blue-400">AI</span>
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'vi'
              ? 'Bộ ứng dụng văn phòng Việt Nam thế hệ mới'
              : 'All-in-One Vietnamese Cloud Office Suite'}
          </p>
        </div>

        {/* 3 Suite module indicators (WPS-style clean icon row) */}
        <div className="mt-6 flex items-center justify-center gap-5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-md bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FileText className="w-3.5 h-3.5" />
            </span>
            <span>VinaDoc</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-md bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Table2 className="w-3.5 h-3.5" />
            </span>
            <span>VinaSheet</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-md bg-orange-600/10 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <Presentation className="w-3.5 h-3.5" />
            </span>
            <span>VinaSlide</span>
          </div>
        </div>

        {/* Slim loading progress bar */}
        <div className="mt-7 w-56 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-400 transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="mt-3 text-[10px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
          {lang === 'vi' ? 'Đang khởi động không gian làm việc...' : 'Launching workspace...'}
        </p>
      </div>
    </div>
  );
};
