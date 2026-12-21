import React, { useMemo, useRef } from 'react';
import {
  Ban,
  Bot,
  Circle,
  Crop,
  Droplets,
  Grid,
  ImagePlus,
  Loader2,
  Shield,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type { MeetRobotVariant, MeetVideoEffectConfig } from '../types/meet';
import {
  ROBOT_COLORS,
  ROBOT_VARIANTS,
  VIRTUAL_BG_PRESETS,
  getPresetThumbnail,
} from '../services/meetVideoEffects';

interface VinaMeetEffectsPanelProps {
  isVi: boolean;
  config: MeetVideoEffectConfig;
  aiStatus: 'idle' | 'loading_ai' | 'ai_ready' | 'fallback';
  onChange: (next: MeetVideoEffectConfig) => void;
  onClose?: () => void;
  compact?: boolean;
}

export const VinaMeetEffectsPanel: React.FC<VinaMeetEffectsPanelProps> = ({
  isVi,
  config,
  aiStatus,
  onChange,
  onClose,
  compact = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const thumbnails = useMemo(() => {
    const map: Record<string, string> = {};
    if (typeof document !== 'undefined') {
      VIRTUAL_BG_PRESETS.forEach((p) => {
        map[p.id] = getPresetThumbnail(p.id);
      });
    }
    return map;
  }, []);

  const handleUploadBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({
          ...config,
          mode: 'bg_custom',
          customBgDataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className={`bg-slate-900/95 backdrop-blur-md border border-slate-700/80 text-white rounded-2xl shadow-2xl ${
        compact ? 'p-3 space-y-3' : 'p-4 space-y-4'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="text-xs sm:text-sm font-extrabold truncate">
            {isVi ? 'Phông nền, Che cắt & Robot ẩn danh' : 'Background, Mask & Robot Avatar'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {aiStatus === 'loading_ai' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-bold">
              <Loader2 className="w-3 h-3 animate-spin" />
              {isVi ? 'Đang tải tách nền AI…' : 'Loading AI…'}
            </span>
          )}
          {aiStatus === 'ai_ready' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
              {isVi ? 'Tách nền AI bật' : 'AI Ready'}
            </span>
          )}
          {aiStatus === 'fallback' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
              {isVi ? 'Chế độ khung nét' : 'Portrait Focus'}
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              title={isVi ? 'Đóng' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Core Modes */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        <button
          type="button"
          onClick={() => onChange({ ...config, mode: 'none' })}
          className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl border text-[10px] font-bold transition-all ${
            config.mode === 'none'
              ? 'bg-blue-600/25 border-blue-500 text-white'
              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Ban className="w-4 h-4" />
          <span>{isVi ? 'Gốc' : 'None'}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...config, mode: 'blur_light' })}
          className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl border text-[10px] font-bold transition-all ${
            config.mode === 'blur_light'
              ? 'bg-blue-600/25 border-blue-500 text-white'
              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Droplets className="w-4 h-4 text-sky-400" />
          <span>{isVi ? 'Mờ nhẹ' : 'Light Blur'}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...config, mode: 'blur_strong' })}
          className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl border text-[10px] font-bold transition-all ${
            config.mode === 'blur_strong'
              ? 'bg-blue-600/25 border-blue-500 text-white'
              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Droplets className="w-4 h-4 text-indigo-400" />
          <span>{isVi ? 'Mờ sâu' : 'Deep Blur'}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...config, mode: 'mask_blur_all' })}
          className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl border text-[10px] font-bold transition-all ${
            config.mode === 'mask_blur_all'
              ? 'bg-amber-600/25 border-amber-500 text-white'
              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Shield className="w-4 h-4 text-amber-400" />
          <span>{isVi ? 'Che mờ hết' : 'Hide Blur'}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...config, mode: 'mask_pixel' })}
          className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl border text-[10px] font-bold transition-all ${
            config.mode === 'mask_pixel'
              ? 'bg-amber-600/25 border-amber-500 text-white'
              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Grid className="w-4 h-4 text-rose-400" />
          <span>{isVi ? 'Ẩn mosaic' : 'Pixelate'}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...config, mode: 'avatar_robot' })}
          className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl border text-[10px] font-bold transition-all ${
            config.mode === 'avatar_robot'
              ? 'bg-emerald-600/25 border-emerald-400 text-white shadow-inner'
              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Bot className="w-4 h-4 text-emerald-400" />
          <span>{isVi ? 'Robot ảo' : 'Robot'}</span>
        </button>
      </div>

      {/* Crop & Mask Row */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
          <Crop className="w-3.5 h-3.5 text-cyan-400" />
          <span>{isVi ? 'Che cắt khung chân dung' : 'Portrait Crop & Frame'}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ ...config, mode: 'mask_circle' })}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-semibold transition-all ${
              config.mode === 'mask_circle'
                ? 'bg-cyan-600/25 border-cyan-400 text-white'
                : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Circle className="w-3.5 h-3.5" />
            {isVi ? 'Cắt tròn nổi bật' : 'Circle Frame'}
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...config, mode: 'mask_card' })}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-semibold transition-all ${
              config.mode === 'mask_card'
                ? 'bg-cyan-600/25 border-cyan-400 text-white'
                : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
            {isVi ? 'Khung thẻ gọn' : 'Card Crop'}
          </button>
        </div>
      </div>

      {/* Virtual Background Scenes */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-300">
            {isVi ? 'Đổi phông nền ảo' : 'Virtual Backgrounds'}
          </span>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-sky-300"
          >
            <ImagePlus className="w-3 h-3" />
            {isVi ? 'Tải ảnh riêng' : 'Upload'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadBg}
            className="hidden"
          />
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {VIRTUAL_BG_PRESETS.map((preset) => {
            const active =
              (config.mode === 'bg_preset' || config.mode === 'mask_circle' || config.mode === 'mask_card') &&
              config.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    ...config,
                    presetId: preset.id,
                    mode:
                      config.mode === 'mask_circle' || config.mode === 'mask_card'
                        ? config.mode
                        : 'bg_preset',
                  })
                }
                className={`group relative rounded-xl overflow-hidden border transition-all aspect-video ${
                  active ? 'border-blue-400 ring-2 ring-blue-500/60' : 'border-slate-700 hover:border-slate-500'
                }`}
                title={isVi ? preset.labelVi : preset.labelEn}
              >
                {thumbnails[preset.id] && (
                  <img
                    src={thumbnails[preset.id]}
                    alt={isVi ? preset.labelVi : preset.labelEn}
                    className="w-full h-full object-cover"
                  />
                )}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 to-transparent px-1 py-0.5 text-[9px] font-bold text-white truncate">
                  {isVi ? preset.labelVi : preset.labelEn}
                </span>
              </button>
            );
          })}
        </div>
        {config.customBgDataUrl && (
          <button
            type="button"
            onClick={() => onChange({ ...config, mode: 'bg_custom' })}
            className={`w-full flex items-center gap-2 p-1.5 rounded-xl border text-[11px] font-semibold transition-all ${
              config.mode === 'bg_custom'
                ? 'bg-blue-600/20 border-blue-400 text-white'
                : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <img
              src={config.customBgDataUrl}
              alt="Custom background"
              className="w-12 h-7 rounded object-cover border border-slate-600"
            />
            <span className="truncate">{isVi ? 'Ảnh nền riêng đã tải lên' : 'Custom uploaded background'}</span>
          </button>
        )}
      </div>

      {/* Robot Avatar Customization (always visible when robot selected) */}
      {config.mode === 'avatar_robot' && (
        <div className="space-y-2 rounded-xl bg-emerald-950/35 border border-emerald-500/35 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-emerald-300">
              {isVi ? 'Chọn mẫu Robot ẩn hình thật (nhép miệng theo giọng)' : 'Robot Avatar (voice-reactive)'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {ROBOT_VARIANTS.map((rv) => (
              <button
                key={rv.id}
                type="button"
                onClick={() => onChange({ ...config, robotVariant: rv.id as MeetRobotVariant })}
                className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold transition-all ${
                  config.robotVariant === rv.id
                    ? 'bg-emerald-600/30 border-emerald-400 text-white'
                    : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {isVi ? rv.labelVi : rv.labelEn}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              {ROBOT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChange({ ...config, robotColor: c })}
                  style={{ backgroundColor: c }}
                  className={`w-5 h-5 rounded-full border-2 transition-transform ${
                    config.robotColor === c ? 'border-white scale-110' : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                  title={c}
                />
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showNameBadge}
                onChange={(e) => onChange({ ...config, showNameBadge: e.target.checked })}
                className="rounded border-slate-600 accent-emerald-500"
              />
              {isVi ? 'Hiện tên trong khung' : 'Show name badge'}
            </label>
          </div>
        </div>
      )}

      {config.mode !== 'none' && (
        <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] text-slate-400">
          <span>
            {config.mode === 'avatar_robot'
              ? isVi
                ? 'Hình ảnh thật được ẩn 100% · Robot tự chuyển động & nhép miệng khi bạn nói.'
                : 'Real camera hidden 100% · Robot animates with your voice.'
              : isVi
              ? 'Hiệu ứng áp dụng trực tiếp lên luồng video gửi cho mọi người trong phòng.'
              : 'Effect applies live to the video stream sent to everyone in the room.'}
          </span>
          <label className="inline-flex items-center gap-1 shrink-0 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={config.showNameBadge}
              onChange={(e) => onChange({ ...config, showNameBadge: e.target.checked })}
              className="rounded border-slate-600 accent-blue-500"
            />
            {isVi ? 'Nhãn tên' : 'Badge'}
          </label>
        </div>
      )}
    </div>
  );
};
