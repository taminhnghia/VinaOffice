import type { MeetRobotVariant, MeetVideoEffectConfig } from '../types/meet';

export interface VirtualBgPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  accent: string;
}

export const VIRTUAL_BG_PRESETS: VirtualBgPreset[] = [
  { id: 'office', labelVi: 'Văn phòng sáng', labelEn: 'Daylight Office', accent: '#38bdf8' },
  { id: 'executive', labelVi: 'Phòng họp gỗ', labelEn: 'Executive Room', accent: '#f59e0b' },
  { id: 'library', labelVi: 'Thư viện ấm', labelEn: 'Warm Library', accent: '#d97706' },
  { id: 'studio', labelVi: 'Studio công nghệ', labelEn: 'Tech Studio', accent: '#6366f1' },
  { id: 'sunset', labelVi: 'Hoàng hôn biển', labelEn: 'Sunset Coast', accent: '#fb7185' },
  { id: 'minimal', labelVi: 'Tối giản sang', labelEn: 'Minimal Dark', accent: '#94a3b8' },
];

export const ROBOT_VARIANTS: { id: MeetRobotVariant; labelVi: string; labelEn: string }[] = [
  { id: 'nova', labelVi: 'Nova Studio', labelEn: 'Nova Studio' },
  { id: 'cyber', labelVi: 'Cyber HUD', labelEn: 'Cyber HUD' },
  { id: 'cute', labelVi: 'Mimi Dễ thương', labelEn: 'Mimi Bot' },
  { id: 'holo', labelVi: 'Holo AI', labelEn: 'Holo AI' },
];

export const ROBOT_COLORS = [
  '#3b82f6',
  '#10b981',
  '#8b5cf6',
  '#f43f5e',
  '#f59e0b',
  '#06b6d4',
];

export const DEFAULT_VIDEO_EFFECT: MeetVideoEffectConfig = {
  mode: 'none',
  presetId: 'office',
  robotVariant: 'nova',
  robotColor: '#3b82f6',
  showNameBadge: true,
};

const EFFECTS_STORAGE_KEY = 'vinaoffice_meet_video_effects_v1';

export function loadSavedVideoEffect(): MeetVideoEffectConfig {
  try {
    const raw = localStorage.getItem(EFFECTS_STORAGE_KEY);
    if (!raw) return DEFAULT_VIDEO_EFFECT;
    const parsed = JSON.parse(raw) as Partial<MeetVideoEffectConfig>;
    return {
      mode: parsed.mode || 'none',
      presetId: VIRTUAL_BG_PRESETS.some((p) => p.id === parsed.presetId) ? (parsed.presetId as string) : 'office',
      customBgDataUrl: typeof parsed.customBgDataUrl === 'string' ? parsed.customBgDataUrl : undefined,
      robotVariant: ROBOT_VARIANTS.some((r) => r.id === parsed.robotVariant)
        ? (parsed.robotVariant as MeetRobotVariant)
        : 'nova',
      robotColor: typeof parsed.robotColor === 'string' ? parsed.robotColor : '#3b82f6',
      showNameBadge: typeof parsed.showNameBadge === 'boolean' ? parsed.showNameBadge : true,
    };
  } catch {
    return DEFAULT_VIDEO_EFFECT;
  }
}

export function saveVideoEffect(config: MeetVideoEffectConfig): void {
  try {
    const toSave: MeetVideoEffectConfig = {
      ...config,
      // Guard against oversized custom images breaking localStorage quota
      customBgDataUrl:
        config.customBgDataUrl && config.customBgDataUrl.length < 700_000
          ? config.customBgDataUrl
          : undefined,
    };
    localStorage.setItem(EFFECTS_STORAGE_KEY, JSON.stringify(toSave));
  } catch {
    // Ignore storage quota errors
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function renderPresetBackground(ctx: CanvasRenderingContext2D, presetId: string, w: number, h: number) {
  ctx.save();
  if (presetId === 'office') {
    // Modern bright glass daylight office
    const sky = ctx.createLinearGradient(0, 0, w, h);
    sky.addColorStop(0, '#dbeafe');
    sky.addColorStop(0.55, '#bae6fd');
    sky.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Distant soft skyline blocks
    ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
    const towers = [
      [0.05, 0.34, 0.1, 0.45],
      [0.18, 0.25, 0.08, 0.55],
      [0.29, 0.4, 0.11, 0.4],
      [0.58, 0.28, 0.1, 0.5],
      [0.72, 0.2, 0.12, 0.58],
      [0.86, 0.36, 0.1, 0.42],
    ];
    towers.forEach(([x, y, tw, th]) => ctx.fillRect(x * w, y * h, tw * w, th * h));

    // Warm sun bokeh glow
    const sun = ctx.createRadialGradient(w * 0.22, h * 0.18, 10, w * 0.22, h * 0.18, w * 0.42);
    sun.addColorStop(0, 'rgba(255, 251, 235, 0.85)');
    sun.addColorStop(0.5, 'rgba(255, 255, 255, 0.28)');
    sun.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Clean window mullions
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.fillRect(w * 0.34, 0, w * 0.022, h * 0.78);
    ctx.fillRect(w * 0.68, 0, w * 0.022, h * 0.78);
    ctx.fillRect(0, h * 0.72, w, h * 0.04);

    // Left white accent wall + shelf
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, w * 0.13, h);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(w * 0.13, 0, 3, h);

    // Wooden desk surface hint
    const desk = ctx.createLinearGradient(0, h * 0.76, 0, h);
    desk.addColorStop(0, '#d6b48c');
    desk.addColorStop(1, '#a98258');
    ctx.fillStyle = desk;
    ctx.fillRect(0, h * 0.76, w, h * 0.24);

    // Subtle green indoor plant silhouette on right
    ctx.fillStyle = 'rgba(22, 101, 52, 0.65)';
    ctx.beginPath();
    ctx.ellipse(w * 0.87, h * 0.62, w * 0.045, h * 0.13, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.92, h * 0.6, w * 0.04, h * 0.11, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    drawRoundedRect(ctx, w * 0.855, h * 0.71, w * 0.075, h * 0.11, 8);
    ctx.fill();
  } else if (presetId === 'executive') {
    // Warm architectural wood-slat boardroom
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#1e293b');
    base.addColorStop(0.6, '#27272a');
    base.addColorStop(1, '#18181b');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Wood slat panel on center-right
    const slats = 22;
    const startX = w * 0.14;
    const panelW = w * 0.72;
    for (let i = 0; i < slats; i++) {
      const sx = startX + (panelW / slats) * i;
      const g = ctx.createLinearGradient(sx, 0, sx + panelW / slats, 0);
      g.addColorStop(0, '#784928');
      g.addColorStop(0.6, '#9c6238');
      g.addColorStop(1, '#58331a');
      ctx.fillStyle = g;
      ctx.fillRect(sx, 0, (panelW / slats) * 0.66, h * 0.85);
    }

    // Recessed warm ceiling spotlight
    const light = ctx.createRadialGradient(w * 0.5, 0, 10, w * 0.5, h * 0.15, w * 0.55);
    light.addColorStop(0, 'rgba(253, 230, 138, 0.45)');
    light.addColorStop(0.55, 'rgba(245, 158, 11, 0.12)');
    light.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);

    // Framed subtle minimal art on left
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, w * 0.03, h * 0.24, w * 0.09, h * 0.36, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Dark credenza
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h * 0.84, w, h * 0.16);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
    ctx.fillRect(0, h * 0.84, w, 2);
  } else if (presetId === 'library') {
    // Cozy warm home library bokeh
    const wall = ctx.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, '#2e1a12');
    wall.addColorStop(1, '#1c100a');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    const rows = 4;
    const rowH = (h * 0.88) / rows;
    const bookColors = ['#b45309', '#1e40af', '#047857', '#9f1239', '#6d28d9', '#d97706', '#475569', '#a16207'];
    for (let r = 0; r < rows; r++) {
      const sy = h * 0.05 + r * rowH;
      // Shelf plank
      ctx.fillStyle = '#4a291a';
      ctx.fillRect(w * 0.04, sy + rowH - 10, w * 0.92, 12);
      // Soft book blocks
      let bx = w * 0.06;
      let idx = r * 7;
      while (bx < w * 0.9) {
        const bw = 12 + ((idx * 17) % 16);
        const bh = rowH * (0.48 + ((idx * 13) % 28) / 100);
        if ((idx + r) % 9 !== 0) {
          ctx.fillStyle = bookColors[idx % bookColors.length];
          ctx.globalAlpha = 0.62;
          drawRoundedRect(ctx, bx, sy + rowH - 10 - bh, bw, bh, 2);
          ctx.fill();
        }
        bx += bw + 4;
        idx++;
      }
      ctx.globalAlpha = 1;
    }

    // Warm lamp bokeh circles
    const glows = [
      [0.2, 0.28, 110, 'rgba(253, 186, 116, 0.22)'],
      [0.82, 0.24, 130, 'rgba(254, 215, 170, 0.2)'],
      [0.5, 0.55, 190, 'rgba(251, 146, 60, 0.14)'],
    ] as const;
    glows.forEach(([gx, gy, gr, col]) => {
      const rad = ctx.createRadialGradient(gx * w, gy * h, 8, gx * w, gy * h, gr);
      rad.addColorStop(0, col);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);
    });
  } else if (presetId === 'studio') {
    // Deep tech studio with soft neon diagonal beams & subtle grid
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.5, '#1e1b4b');
    bg.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle perspective grid
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += w / 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += h / 9) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Glowing orbs
    const orb1 = ctx.createRadialGradient(w * 0.15, h * 0.2, 8, w * 0.15, h * 0.2, w * 0.36);
    orb1.addColorStop(0, 'rgba(99, 102, 241, 0.55)');
    orb1.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, w, h);

    const orb2 = ctx.createRadialGradient(w * 0.85, h * 0.72, 8, w * 0.85, h * 0.72, w * 0.38);
    orb2.addColorStop(0, 'rgba(34, 211, 238, 0.45)');
    orb2.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, w, h);

    // Diagonal light streak
    ctx.fillStyle = 'rgba(165, 180, 252, 0.08)';
    ctx.beginPath();
    ctx.moveTo(w * 0.62, 0);
    ctx.lineTo(w * 0.76, 0);
    ctx.lineTo(w * 0.42, h);
    ctx.lineTo(w * 0.28, h);
    ctx.closePath();
    ctx.fill();
  } else if (presetId === 'sunset') {
    // Sunset coastal horizon
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    sky.addColorStop(0, '#312e81');
    sky.addColorStop(0.35, '#be185d');
    sky.addColorStop(0.7, '#f97316');
    sky.addColorStop(1, '#fde047');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.68);

    // Sun glow
    const sun = ctx.createRadialGradient(w * 0.5, h * 0.62, 6, w * 0.5, h * 0.62, w * 0.28);
    sun.addColorStop(0, 'rgba(255, 255, 240, 0.95)');
    sun.addColorStop(0.3, 'rgba(253, 224, 71, 0.6)');
    sun.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Soft clouds
    ctx.fillStyle = 'rgba(254, 215, 170, 0.22)';
    ctx.beginPath();
    ctx.ellipse(w * 0.22, h * 0.34, w * 0.16, h * 0.04, 0, 0, Math.PI * 2);
    ctx.ellipse(w * 0.78, h * 0.28, w * 0.18, h * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ocean gradient
    const sea = ctx.createLinearGradient(0, h * 0.66, 0, h);
    sea.addColorStop(0, '#9d174d');
    sea.addColorStop(0.5, '#1e3a8a');
    sea.addColorStop(1, '#0f172a');
    ctx.fillStyle = sea;
    ctx.fillRect(0, h * 0.66, w, h * 0.34);

    // Shimmer reflection
    for (let i = 0; i < 8; i++) {
      const rw = w * (0.14 + (i % 3) * 0.05) * (1 - i * 0.05);
      ctx.fillStyle = `rgba(253, 224, 71, ${0.32 - i * 0.03})`;
      ctx.fillRect(w * 0.5 - rw / 2, h * (0.68 + i * 0.038), rw, 3);
    }
  } else {
    // Minimal dark architectural studio
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, 20, w * 0.5, h * 0.5, w * 0.75);
    bg.addColorStop(0, '#334155');
    bg.addColorStop(0.55, '#1e293b');
    bg.addColorStop(1, '#020617');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, h * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, h * 0.85, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

const presetThumbCache = new Map<string, string>();

export function getPresetThumbnail(presetId: string): string {
  const cached = presetThumbCache.get(presetId);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 90;
  const ctx = c.getContext('2d');
  if (ctx) {
    renderPresetBackground(ctx, presetId, c.width, c.height);
  }
  const url = c.toDataURL('image/jpeg', 0.82);
  presetThumbCache.set(presetId, url);
  return url;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement,
  sw: number,
  sh: number,
  dw: number,
  dh: number
) {
  if (!sw || !sh) return;
  const sRatio = sw / sh;
  const dRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let cw = sw;
  let ch = sh;
  if (sRatio > dRatio) {
    cw = sh * dRatio;
    sx = (sw - cw) / 2;
  } else {
    ch = sw / dRatio;
    sy = (sh - ch) / 2;
  }
  ctx.drawImage(source, sx, sy, cw, ch, 0, 0, dw, dh);
}

function renderRobotFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tSec: number,
  variant: MeetRobotVariant,
  accent: string,
  audioLevel: number,
  headOffsetX: number,
  headOffsetY: number,
  displayName: string,
  showNameBadge: boolean
) {
  const level = Math.max(0, Math.min(1, audioLevel / 70));
  const bobY = Math.sin(tSec * 2.1) * 5;
  const tilt = headOffsetX * 0.14 + Math.sin(tSec * 0.9) * 0.025;
  const blinkPhase = tSec % 3.8;
  const isBlinking = blinkPhase > 3.62;
  const cx = w * 0.5 + headOffsetX * w * 0.09;
  const cy = h * 0.48 + headOffsetY * h * 0.07 + bobY;

  // Dynamic studio backdrop matched to robot accent
  const bg = ctx.createRadialGradient(cx, cy - h * 0.05, 16, w * 0.5, h * 0.5, w * 0.72);
  if (variant === 'cute') {
    bg.addColorStop(0, '#3b2452');
    bg.addColorStop(0.55, '#1e1b3a');
    bg.addColorStop(1, '#0f1021');
  } else if (variant === 'cyber') {
    bg.addColorStop(0, '#0f2847');
    bg.addColorStop(0.6, '#0b1426');
    bg.addColorStop(1, '#030712');
  } else if (variant === 'holo') {
    bg.addColorStop(0, '#0b2f3d');
    bg.addColorStop(0.6, '#0a192f');
    bg.addColorStop(1, '#020617');
  } else {
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(0.6, '#0f172a');
    bg.addColorStop(1, '#020617');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Sound pulse halo rings behind robot
  const ringCount = 2;
  for (let i = 0; i < ringCount; i++) {
    const r = h * (0.28 + i * 0.1 + level * 0.08 + Math.sin(tSec * 2 + i) * 0.015);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.14 + level * 0.25 - i * 0.05;
    ctx.lineWidth = 2 + level * 3;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Subtle floor grid dots
  ctx.fillStyle = 'rgba(148, 163, 184, 0.15)';
  for (let gx = 40; gx < w; gx += 48) {
    ctx.beginPath();
    ctx.arc(gx, h * 0.92, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  if (variant === 'nova') {
    // Shoulders
    const shGrad = ctx.createLinearGradient(-85, 65, 85, 160);
    shGrad.addColorStop(0, '#e2e8f0');
    shGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = shGrad;
    drawRoundedRect(ctx, -96, 84, 192, 100, 48);
    ctx.fill();

    // Chest voice arc
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -38, 102, 76, 18, 9);
    ctx.fill();
    ctx.fillStyle = accent;
    const barW = 14 + level * 52;
    drawRoundedRect(ctx, -barW / 2, 106, barW, 10, 5);
    ctx.fill();

    // Antenna
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.lineTo(0, -112);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12 + level * 14;
    ctx.beginPath();
    ctx.arc(0, -116, 10 + level * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Ear pods
    ctx.fillStyle = '#94a3b8';
    drawRoundedRect(ctx, -104, -26, 20, 52, 10);
    ctx.fill();
    drawRoundedRect(ctx, 84, -26, 20, 52, 10);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-100, -10, 6, 20);
    ctx.fillRect(94, -10, 6, 20);

    // Rounded ceramic head
    const headGrad = ctx.createLinearGradient(-88, -82, 88, 72);
    headGrad.addColorStop(0, '#f8fafc');
    headGrad.addColorStop(0.55, '#e2e8f0');
    headGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = headGrad;
    drawRoundedRect(ctx, -88, -82, 176, 154, 46);
    ctx.fill();

    // Glossy dark visor
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -68, -50, 136, 94, 28);
    ctx.fill();

    // Glowing LED eyes
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10 + level * 8;
    const eyeH = isBlinking ? 4 : 24 + level * 4;
    drawRoundedRect(ctx, -44, -18 - eyeH / 2, 28, eyeH, 12);
    ctx.fill();
    drawRoundedRect(ctx, 16, -18 - eyeH / 2, 28, eyeH, 12);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Eye highlights
    if (!isBlinking) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-34, -24, 4, 0, Math.PI * 2);
      ctx.arc(26, -24, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Reactive mouth (smile idle -> oval speaking)
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    ctx.lineWidth = 4;
    if (level > 0.14) {
      drawRoundedRect(ctx, -20 - level * 8, 18 - level * 6, 40 + level * 16, 10 + level * 18, 9);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 10, 22, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.stroke();
    }
  } else if (variant === 'cyber') {
    // Shoulders angular
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-110, 175);
    ctx.lineTo(-82, 92);
    ctx.lineTo(82, 92);
    ctx.lineTo(110, 175);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Angular helmet
    const hg = ctx.createLinearGradient(0, -88, 0, 74);
    hg.addColorStop(0, '#334155');
    hg.addColorStop(1, '#0f172a');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(-64, -84);
    ctx.lineTo(64, -84);
    ctx.lineTo(92, -32);
    ctx.lineTo(78, 52);
    ctx.lineTo(0, 82);
    ctx.lineTo(-78, 52);
    ctx.lineTo(-92, -32);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Glowing HUD visor strip
    ctx.fillStyle = '#020617';
    drawRoundedRect(ctx, -70, -34, 140, 44, 10);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;
    if (isBlinking) {
      ctx.fillRect(-52, -14, 104, 4);
    } else {
      ctx.beginPath();
      ctx.moveTo(-54, -22);
      ctx.lineTo(-14, -14);
      ctx.lineTo(-54, -2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(54, -22);
      ctx.lineTo(14, -14);
      ctx.lineTo(54, -2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // Equalizer mouth bars
    const bars = 9;
    for (let i = 0; i < bars; i++) {
      const dist = Math.abs(i - (bars - 1) / 2);
      const bh = 5 + (level * 28 + Math.sin(tSec * 12 + i * 1.3) * level * 14) * (1 - dist * 0.14);
      ctx.fillStyle = i % 2 === 0 ? accent : '#38bdf8';
      drawRoundedRect(ctx, -44 + i * 10, 38 - bh / 2, 6, Math.max(4, bh), 3);
      ctx.fill();
    }
  } else if (variant === 'cute') {
    // Soft rounded body
    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(ctx, -84, 78, 168, 106, 52);
    ctx.fill();
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, -30, 96, 60, 14, 7);
    ctx.fill();

    // Cute ear pods
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.ellipse(-56, -86, 18, 36, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(56, -86, 18, 36, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.ellipse(-56, -86, 9, 22, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(56, -86, 9, 22, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Rounded head
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, -90, -76, 180, 152, 62);
    ctx.fill();

    // Dark screen face
    ctx.fillStyle = '#1e1b4b';
    drawRoundedRect(ctx, -68, -44, 136, 92, 36);
    ctx.fill();

    // Blushing cheeks
    ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-46, 12, 12, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(46, 12, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Happy arched or wide cute eyes
    ctx.strokeStyle = '#fef08a';
    ctx.fillStyle = '#fef08a';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    if (isBlinking) {
      ctx.beginPath();
      ctx.moveTo(-44, -10);
      ctx.lineTo(-20, -10);
      ctx.moveTo(20, -10);
      ctx.lineTo(44, -10);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-32, -10, 13 + level * 2, 0, Math.PI * 2);
      ctx.arc(32, -10, 13 + level * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(-32, -10, 5, 0, Math.PI * 2);
      ctx.arc(32, -10, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-28, -14, 3.5, 0, Math.PI * 2);
      ctx.arc(36, -14, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mouth
    ctx.strokeStyle = '#fda4af';
    ctx.fillStyle = '#fda4af';
    ctx.lineWidth = 4;
    if (level > 0.12) {
      ctx.beginPath();
      ctx.ellipse(0, 20, 14 + level * 8, 6 + level * 12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(-7, 14, 7, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(7, 14, 7, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  } else {
    // Holographic AI orb avatar
    ctx.save();
    ctx.rotate(tSec * 0.45);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 108, 42, 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 108, 42, -0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;

    // Translucent core sphere
    const og = ctx.createRadialGradient(-20, -24, 12, 0, 0, 78);
    og.addColorStop(0, '#ffffff');
    og.addColorStop(0.32, accent);
    og.addColorStop(1, 'rgba(15, 23, 42, 0.9)');
    ctx.fillStyle = og;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 24 + level * 20;
    ctx.beginPath();
    ctx.arc(0, 0, 68 + level * 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Inner voice waveform line
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = -46; x <= 46; x += 4) {
      const env = Math.cos((x / 46) * (Math.PI / 2));
      const y = Math.sin(x * 0.25 + tSec * 14) * env * (4 + level * 26);
      if (x === -46) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Base pedestal glow
    const ped = ctx.createRadialGradient(0, 118, 8, 0, 118, 92);
    ped.addColorStop(0, accent);
    ped.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.35 + level * 0.3;
    ctx.fillStyle = ped;
    ctx.fillRect(-110, 96, 220, 44);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  if (showNameBadge && displayName) {
    ctx.save();
    ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
    const text = level > 0.14 ? `● ${displayName}` : displayName;
    const tw = ctx.measureText(text).width + 22;
    drawRoundedRect(ctx, w - tw - 14, 14, tw, 26, 13);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.fillStyle = level > 0.14 ? '#34d399' : '#e2e8f0';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w - tw - 3, 27);
    ctx.restore();
  }
}

type SegmenterLike = {
  segmentForVideo: (
    frame: HTMLVideoElement,
    timestampMs: number
  ) => {
    confidenceMasks?: {
      width: number;
      height: number;
      getAsFloat32Array: () => Float32Array;
      close: () => void;
    }[];
    close: () => void;
  };
  getLabels: () => string[];
  close: () => void;
};

let sharedSegmenterPromise: Promise<{ segmenter: SegmenterLike; personIdx: number; invertFirst: boolean } | null> | null = null;

async function loadImageSegmenter(): Promise<{
  segmenter: SegmenterLike;
  personIdx: number;
  invertFirst: boolean;
} | null> {
  if (sharedSegmenterPromise) return sharedSegmenterPromise;
  sharedSegmenterPromise = (async () => {
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const wasmFileset = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm'
      );
      const modelAssetPath =
        'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

      let segmenter: SegmenterLike;
      try {
        segmenter = (await vision.ImageSegmenter.createFromOptions(wasmFileset, {
          baseOptions: { modelAssetPath, delegate: 'GPU' },
          runningMode: 'VIDEO',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        })) as unknown as SegmenterLike;
      } catch {
        // Fallback to CPU delegate when WebGL context isn't available
        segmenter = (await vision.ImageSegmenter.createFromOptions(wasmFileset, {
          baseOptions: { modelAssetPath, delegate: 'CPU' },
          runningMode: 'VIDEO',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        })) as unknown as SegmenterLike;
      }

      const labels = segmenter.getLabels?.() || [];
      let personIdx = labels.findIndex((l) => /person|foreground|selfie/i.test(l));
      let invertFirst = false;
      if (personIdx < 0) {
        if (labels.length === 1 && /background/i.test(labels[0])) {
          personIdx = 0;
          invertFirst = true;
        } else if (labels.length >= 2) {
          personIdx = 1;
        } else {
          personIdx = 0;
        }
      }
      return { segmenter, personIdx, invertFirst };
    } catch {
      return null;
    }
  })();
  return sharedSegmenterPromise;
}

export interface EffectsStatusCallback {
  (status: 'idle' | 'loading_ai' | 'ai_ready' | 'fallback'): void;
}

export class MeetVideoEffectsProcessor {
  private outputCanvas: HTMLCanvasElement;
  private outputCtx: CanvasRenderingContext2D;
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private fgCanvas: HTMLCanvasElement;
  private fgCtx: CanvasRenderingContext2D;
  private maskCanvas: HTMLCanvasElement;
  private maskCtx: CanvasRenderingContext2D;
  private pixelCanvas: HTMLCanvasElement;
  private pixelCtx: CanvasRenderingContext2D;
  private customBgImg: HTMLImageElement | null = null;
  private customBgUrl = '';
  private cachedPresetId = '';

  private sourceVideo: HTMLVideoElement;
  private rawStream: MediaStream | null = null;
  private outputStream: MediaStream | null = null;

  private config: MeetVideoEffectConfig = DEFAULT_VIDEO_EFFECT;
  private audioLevel = 0;
  private displayName = '';
  private headX = 0;
  private headY = 0;

  private running = false;
  private rafId = 0;
  private lastFrameMs = 0;
  private lastSegMs = -1;
  private aiBundle: { segmenter: SegmenterLike; personIdx: number; invertFirst: boolean } | null = null;
  private aiRequested = false;
  private onStatus?: EffectsStatusCallback;
  private width = 640;
  private height = 360;

  constructor(onStatus?: EffectsStatusCallback) {
    this.onStatus = onStatus;

    this.outputCanvas = document.createElement('canvas');
    this.outputCanvas.width = this.width;
    this.outputCanvas.height = this.height;
    this.outputCtx = this.outputCanvas.getContext('2d')!;

    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = this.width;
    this.bgCanvas.height = this.height;
    this.bgCtx = this.bgCanvas.getContext('2d')!;

    this.fgCanvas = document.createElement('canvas');
    this.fgCanvas.width = this.width;
    this.fgCanvas.height = this.height;
    this.fgCtx = this.fgCanvas.getContext('2d')!;

    this.maskCanvas = document.createElement('canvas');
    this.maskCanvas.width = 256;
    this.maskCanvas.height = 144;
    this.maskCtx = this.maskCanvas.getContext('2d')!;

    this.pixelCanvas = document.createElement('canvas');
    this.pixelCanvas.width = 40;
    this.pixelCanvas.height = 24;
    this.pixelCtx = this.pixelCanvas.getContext('2d')!;

    this.sourceVideo = document.createElement('video');
    this.sourceVideo.autoplay = true;
    this.sourceVideo.muted = true;
    this.sourceVideo.playsInline = true;
  }

  public setConfig(config: MeetVideoEffectConfig) {
    this.config = config;
    if (config.mode === 'bg_preset' && this.cachedPresetId !== config.presetId) {
      this.cachedPresetId = config.presetId;
      renderPresetBackground(this.bgCtx, config.presetId, this.width, this.height);
    }
    if (config.customBgDataUrl && config.customBgDataUrl !== this.customBgUrl) {
      this.customBgUrl = config.customBgDataUrl;
      const img = new Image();
      img.onload = () => {
        this.customBgImg = img;
      };
      img.src = config.customBgDataUrl;
    }
    if (this.needsSegmentation() && !this.aiBundle && !this.aiRequested) {
      void this.ensureSegmenter();
    }
    if (!this.needsSegmentation()) {
      this.onStatus?.('idle');
    } else if (this.aiBundle) {
      this.onStatus?.('ai_ready');
    }
  }

  public setAudioLevel(level: number) {
    this.audioLevel = level;
  }

  public setDisplayName(name: string) {
    this.displayName = name;
  }

  public setRawStream(stream: MediaStream | null) {
    this.rawStream = stream;
    if (this.sourceVideo.srcObject !== stream) {
      this.sourceVideo.srcObject = stream;
      if (stream) {
        this.sourceVideo.play().catch(() => {});
      }
    }
  }

  public start(): MediaStream {
    if (!this.outputStream) {
      this.outputStream = this.outputCanvas.captureStream(24);
    }
    if (!this.running) {
      this.running = true;
      this.lastFrameMs = 0;
      this.tick(performance.now());
    }
    return this.outputStream;
  }

  public stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  public destroy() {
    this.stop();
    this.outputStream?.getTracks().forEach((t) => t.stop());
    this.outputStream = null;
    this.sourceVideo.srcObject = null;
  }

  private needsSegmentation(): boolean {
    const m = this.config.mode;
    return m === 'blur_light' || m === 'blur_strong' || m === 'bg_preset' || m === 'bg_custom';
  }

  private async ensureSegmenter() {
    this.aiRequested = true;
    this.onStatus?.('loading_ai');
    const res = await loadImageSegmenter();
    if (res) {
      this.aiBundle = res;
      this.onStatus?.('ai_ready');
    } else {
      this.onStatus?.('fallback');
    }
  }

  private hasLiveVideoFrame(): boolean {
    return (
      Boolean(this.rawStream?.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)) &&
      this.sourceVideo.readyState >= 2 &&
      this.sourceVideo.videoWidth > 0
    );
  }

  private updateMaskFromSegmenter(nowMs: number): boolean {
    if (!this.aiBundle || !this.hasLiveVideoFrame()) return false;
    const ts = Math.max(nowMs, this.lastSegMs + 1);
    this.lastSegMs = ts;
    try {
      const result = this.aiBundle.segmenter.segmentForVideo(this.sourceVideo, ts);
      const masks = result.confidenceMasks;
      if (!masks || masks.length === 0) {
        result.close?.();
        return false;
      }
      const chosen = masks[Math.min(this.aiBundle.personIdx, masks.length - 1)];
      const data = chosen.getAsFloat32Array();
      const mw = chosen.width;
      const mh = chosen.height;
      if (this.maskCanvas.width !== mw || this.maskCanvas.height !== mh) {
        this.maskCanvas.width = mw;
        this.maskCanvas.height = mh;
      }
      const imgData = this.maskCtx.createImageData(mw, mh);
      const px = imgData.data;

      let sumX = 0;
      let sumY = 0;
      let count = 0;

      for (let i = 0; i < data.length; i++) {
        const rawP = this.aiBundle.invertFirst ? 1 - data[i] : data[i];
        // Smooth edge threshold curve for crisp hair/shoulder separation
        const alpha = rawP <= 0.25 ? 0 : rawP >= 0.72 ? 1 : (rawP - 0.25) / 0.47;
        const p4 = i * 4;
        px[p4] = 255;
        px[p4 + 1] = 255;
        px[p4 + 2] = 255;
        px[p4 + 3] = Math.round(alpha * 255);

        if (alpha > 0.65 && i % 8 === 0) {
          sumX += (i % mw) / mw;
          sumY += Math.floor(i / mw) / mh;
          count++;
        }
      }
      this.maskCtx.putImageData(imgData, 0, 0);

      if (count > 20) {
        const targetX = (sumX / count - 0.5) * 2; // -1..1
        const targetY = (sumY / count - 0.45) * 2;
        this.headX += (targetX - this.headX) * 0.14;
        this.headY += (targetY - this.headY) * 0.14;
      }

      masks.forEach((m) => m.close?.());
      result.close?.();
      return true;
    } catch {
      return false;
    }
  }

  private drawFallbackPortraitCutout(ctx: CanvasRenderingContext2D, w: number, h: number) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.52, w * 0.24, h * 0.4, 0, 0, Math.PI * 2);
    ctx.clip();
    drawCoverImage(ctx, this.sourceVideo, this.sourceVideo.videoWidth, this.sourceVideo.videoHeight, w, h);
    ctx.restore();
  }

  private drawNameBadge(ctx: CanvasRenderingContext2D, w: number) {
    if (!this.config.showNameBadge || !this.displayName) return;
    ctx.save();
    ctx.font = '700 12px "Be Vietnam Pro", system-ui, sans-serif';
    const text = this.displayName;
    const tw = ctx.measureText(text).width + 18;
    drawRoundedRect(ctx, w - tw - 12, 12, tw, 24, 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
    ctx.fill();
    ctx.fillStyle = '#f1f5f9';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w - tw - 3, 24);
    ctx.restore();
  }

  private tick = (nowMs: number) => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.tick);
    // Cap at ~24 FPS to preserve CPU/battery in group calls
    if (nowMs - this.lastFrameMs < 40) return;
    this.lastFrameMs = nowMs;

    const w = this.width;
    const h = this.height;
    const ctx = this.outputCtx;
    const mode = this.config.mode;
    const tSec = nowMs / 1000;

    if (mode === 'avatar_robot') {
      if (this.aiBundle && this.hasLiveVideoFrame()) {
        // Optional subtle head-position tracking when AI segmenter is already loaded
        this.updateMaskFromSegmenter(nowMs);
      }
      renderRobotFrame(
        ctx,
        w,
        h,
        tSec,
        this.config.robotVariant,
        this.config.robotColor,
        this.audioLevel,
        this.headX,
        this.headY,
        this.displayName,
        this.config.showNameBadge
      );
      return;
    }

    if (!this.hasLiveVideoFrame()) {
      // Clean standby frame when camera isn't ready yet
      renderPresetBackground(ctx, 'minimal', w, h);
      this.drawNameBadge(ctx, w);
      return;
    }

    const vw = this.sourceVideo.videoWidth;
    const vh = this.sourceVideo.videoHeight;

    if (mode === 'mask_blur_all') {
      ctx.save();
      ctx.filter = 'blur(22px)';
      drawCoverImage(ctx, this.sourceVideo, vw, vh, w, h);
      ctx.restore();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.fillRect(0, 0, w, h);
      this.drawNameBadge(ctx, w);
      return;
    }

    if (mode === 'mask_pixel') {
      this.pixelCtx.imageSmoothingEnabled = false;
      drawCoverImage(this.pixelCtx, this.sourceVideo, vw, vh, this.pixelCanvas.width, this.pixelCanvas.height);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.pixelCanvas, 0, 0, w, h);
      ctx.restore();
      this.drawNameBadge(ctx, w);
      return;
    }

    if (mode === 'mask_circle' || mode === 'mask_card') {
      renderPresetBackground(ctx, this.config.presetId || 'minimal', w, h);
      ctx.save();
      if (mode === 'mask_circle') {
        const rad = Math.min(w, h) * 0.42;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, rad, 0, Math.PI * 2);
        ctx.clip();
        drawCoverImage(ctx, this.sourceVideo, vw, vh, w, h);
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = this.config.robotColor || '#38bdf8';
        ctx.lineWidth = 4 + Math.min(6, this.audioLevel / 14);
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        const cw = w * 0.56;
        const ch = h * 0.8;
        const cx = (w - cw) / 2;
        const cy = (h - ch) / 2;
        drawRoundedRect(ctx, cx, cy, cw, ch, 26);
        ctx.clip();
        drawCoverImage(ctx, this.sourceVideo, vw, vh, w, h);
        ctx.restore();
        ctx.save();
        drawRoundedRect(ctx, cx, cy, cw, ch, 26);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
      this.drawNameBadge(ctx, w);
      return;
    }

    // Background blur or replacement modes
    const hasMask = this.updateMaskFromSegmenter(nowMs);

    if (mode === 'blur_light' || mode === 'blur_strong') {
      const blurPx = mode === 'blur_light' ? 9 : 19;
      ctx.save();
      ctx.filter = `blur(${blurPx}px)`;
      drawCoverImage(ctx, this.sourceVideo, vw, vh, w, h);
      ctx.restore();

      if (hasMask) {
        this.fgCtx.clearRect(0, 0, w, h);
        this.fgCtx.globalCompositeOperation = 'source-over';
        drawCoverImage(this.fgCtx, this.sourceVideo, vw, vh, w, h);
        this.fgCtx.globalCompositeOperation = 'destination-in';
        this.fgCtx.save();
        this.fgCtx.filter = 'blur(3px)';
        this.fgCtx.drawImage(this.maskCanvas, 0, 0, w, h);
        this.fgCtx.restore();
        this.fgCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(this.fgCanvas, 0, 0, w, h);
      } else {
        // Soft radial focus fallback while AI loads or offline
        this.drawFallbackPortraitCutout(ctx, w, h);
      }
      this.drawNameBadge(ctx, w);
      return;
    }

    if (mode === 'bg_preset' || mode === 'bg_custom') {
      if (mode === 'bg_custom' && this.customBgImg) {
        drawCoverImage(ctx, this.customBgImg, this.customBgImg.naturalWidth, this.customBgImg.naturalHeight, w, h);
      } else {
        if (this.cachedPresetId !== this.config.presetId) {
          this.cachedPresetId = this.config.presetId;
          renderPresetBackground(this.bgCtx, this.config.presetId, w, h);
        }
        ctx.drawImage(this.bgCanvas, 0, 0, w, h);
      }

      if (hasMask) {
        this.fgCtx.clearRect(0, 0, w, h);
        this.fgCtx.globalCompositeOperation = 'source-over';
        drawCoverImage(this.fgCtx, this.sourceVideo, vw, vh, w, h);
        this.fgCtx.globalCompositeOperation = 'destination-in';
        this.fgCtx.save();
        this.fgCtx.filter = 'blur(3px)';
        this.fgCtx.drawImage(this.maskCanvas, 0, 0, w, h);
        this.fgCtx.restore();
        this.fgCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(this.fgCanvas, 0, 0, w, h);
      } else {
        this.drawFallbackPortraitCutout(ctx, w, h);
      }
      this.drawNameBadge(ctx, w);
      return;
    }

    // Raw passthrough fallback
    drawCoverImage(ctx, this.sourceVideo, vw, vh, w, h);
  };
}
