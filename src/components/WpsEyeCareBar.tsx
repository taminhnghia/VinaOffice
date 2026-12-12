import React, { useEffect, useState } from 'react';
import { Eye, Pause, Play, RotateCcw, X } from 'lucide-react';
import type { AppLanguage } from '../types';
import { playGentleReminderChime } from './ScheduleReminderNotesModal';

const EYE_CARE_KEY = 'vinaoffice_eye_care_v1';

export function useEyeCareMode() {
  const [eyeCareOn, setEyeCareOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(EYE_CARE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [timerActive, setTimerActive] = useState(false);
  const [intervalMins, setIntervalMins] = useState<20 | 45>(20);
  const [secondsLeft, setSecondsLeft] = useState(20 * 60);
  const [breakDue, setBreakDue] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(EYE_CARE_KEY, eyeCareOn ? '1' : '0');
    } catch {
      // ignore
    }
  }, [eyeCareOn]);

  useEffect(() => {
    if (!timerActive || breakDue) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setBreakDue(true);
          playGentleReminderChime();
          return intervalMins * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, breakDue, intervalMins]);

  const toggleEyeCare = () => {
    setEyeCareOn((v) => {
      const next = !v;
      if (next && !timerActive) {
        setTimerActive(true);
      }
      return next;
    });
  };

  const changeInterval = (mins: 20 | 45) => {
    setIntervalMins(mins);
    setSecondsLeft(mins * 60);
    setBreakDue(false);
  };

  const resetTimer = () => {
    setSecondsLeft(intervalMins * 60);
    setBreakDue(false);
  };

  return {
    eyeCareOn,
    toggleEyeCare,
    timerActive,
    setTimerActive,
    intervalMins,
    changeInterval,
    secondsLeft,
    breakDue,
    dismissBreak: () => {
      setBreakDue(false);
      setSecondsLeft(intervalMins * 60);
    },
    resetTimer,
  };
}

export const WpsEyeCareControl: React.FC<{
  lang: AppLanguage;
  eyeCareOn: boolean;
  timerActive: boolean;
  intervalMins: 20 | 45;
  secondsLeft: number;
  onToggleEyeCare: () => void;
  onToggleTimer: () => void;
  onChangeInterval: (mins: 20 | 45) => void;
  onResetTimer: () => void;
}> = ({
  lang,
  eyeCareOn,
  timerActive,
  intervalMins,
  secondsLeft,
  onToggleEyeCare,
  onToggleTimer,
  onChangeInterval,
  onResetTimer,
}) => {
  const isVi = lang === 'vi';
  const [openMenu, setOpenMenu] = useState(false);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpenMenu((v) => !v)}
        title={isVi ? 'Chế độ Bảo vệ mắt WPS (Nền xanh dịu + hẹn nghỉ mắt 20-20-20)' : 'WPS Eye Protection Mode & Rest Timer'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
          eyeCareOn
            ? 'border-emerald-400 bg-[#E3EDCD] text-emerald-950'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
        }`}
      >
        <Eye className={`w-3.5 h-3.5 ${eyeCareOn ? 'text-emerald-700' : 'text-emerald-600 dark:text-emerald-400'}`} />
        <span className="hidden xl:inline">{isVi ? 'Bảo vệ mắt' : 'Eye Care'}</span>
        {timerActive && (
          <span className="font-mono tabular-nums text-[10.5px] opacity-80">
            {mm}:{ss}
          </span>
        )}
      </button>

      {openMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpenMenu(false)} />
          <div className="absolute right-0 top-10 z-50 w-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3.5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Eye className="w-4 h-4 text-emerald-600" />
                <span>{isVi ? 'Bảo vệ mắt (WPS Eye Care)' : 'WPS Eye Protection'}</span>
              </div>
              <button type="button" onClick={() => setOpenMenu(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#E3EDCD]/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {isVi ? 'Nền giấy Xanh đậu dịu mắt' : 'Soft Bean-Green Filter'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {isVi ? 'Giảm ánh sáng xanh khi soạn thảo dài' : 'Reduces blue-light glare during long writing'}
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleEyeCare}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  eyeCareOn ? 'bg-emerald-700 text-white' : 'bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {eyeCareOn ? (isVi ? 'Đang bật' : 'ON') : isVi ? 'Đang tắt' : 'OFF'}
              </button>
            </div>

            <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Bộ đếm nhắc nghỉ mắt' : 'Eye-Rest Countdown'}
                </span>
                <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                  {mm}:{ss}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {([20, 45] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeInterval(m)}
                    className={`flex-1 py-1 rounded-md border text-[11px] font-semibold ${
                      intervalMins === m
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m} {isVi ? 'phút' : 'min'}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleTimer}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white font-semibold"
                >
                  {timerActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{timerActive ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Bắt đầu đếm' : 'Start Timer'}</span>
                </button>
                <button
                  type="button"
                  onClick={onResetTimer}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  title={isVi ? 'Đặt lại bộ đếm' : 'Reset'}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const EyeRestBreakBanner: React.FC<{
  lang: AppLanguage;
  onDismiss: () => void;
}> = ({ lang, onDismiss }) => {
  const isVi = lang === 'vi';
  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-emerald-400 bg-[#F2F8E8] dark:bg-emerald-950 shadow-2xl p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-emerald-800 dark:text-emerald-300">
        <div className="flex items-center gap-1.5 font-bold text-xs">
          <Eye className="w-4 h-4 shrink-0" />
          <span>{isVi ? 'Đến lúc cho mắt nghỉ 20 giây!' : 'Time for a 20-Second Eye Rest!'}</span>
        </div>
        <button type="button" onClick={onDismiss} className="text-emerald-700 dark:text-emerald-400">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-[11.5px] text-emerald-900/90 dark:text-emerald-200 leading-relaxed">
        {isVi
          ? 'Quy tắc 20-20-20: Hãy nhìn ra xa khoảng 6 mét trong 20 giây và chớp mắt nhẹ để chống khô mỏi mắt.'
          : '20-20-20 Rule: Look 20 feet away for 20 seconds and blink gently to relax eye strain.'}
      </p>
      <button
        type="button"
        onClick={onDismiss}
        className="w-full py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
      >
        {isVi ? 'Đã nghỉ xong · Tiếp tục làm việc' : 'Done Resting · Resume'}
      </button>
    </div>
  );
};
