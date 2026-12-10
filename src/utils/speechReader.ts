export type SpeechLangCode =
  | 'vi-VN'
  | 'en-US'
  | 'ja-JP'
  | 'ko-KR'
  | 'zh-CN'
  | 'fr-FR'
  | 'de-DE'
  | 'es-ES'
  | 'th-TH'
  | 'ru-RU';

export type SpeechLangMode = 'auto' | SpeechLangCode;

export type StudioVoiceId = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir' | 'device';
export type StudioStyleId = 'studio_anchor' | 'warm_story' | 'executive_brief' | 'calm_audiobook';

export interface StudioVoiceOption {
  id: StudioVoiceId;
  labelVi: string;
  labelEn: string;
  shortLabel: string;
}

export interface StudioStyleOption {
  id: StudioStyleId;
  labelVi: string;
  labelEn: string;
  promptHint: string;
}

export const STUDIO_VOICE_OPTIONS: StudioVoiceOption[] = [
  { id: 'Kore', labelVi: 'Studio · Nữ ấm áp (Kore)', labelEn: 'Studio · Warm Female (Kore)', shortLabel: 'Kore' },
  { id: 'Zephyr', labelVi: 'Studio · Nữ MC trẻ trung (Zephyr)', labelEn: 'Studio · Bright Female (Zephyr)', shortLabel: 'Zephyr' },
  { id: 'Puck', labelVi: 'Studio · Nam năng động (Puck)', labelEn: 'Studio · Dynamic Male (Puck)', shortLabel: 'Puck' },
  { id: 'Charon', labelVi: 'Studio · Nam trầm phát thanh (Charon)', labelEn: 'Studio · Deep Male (Charon)', shortLabel: 'Charon' },
  { id: 'Fenrir', labelVi: 'Studio · Nam thuyết trình (Fenrir)', labelEn: 'Studio · Bold Male (Fenrir)', shortLabel: 'Fenrir' },
  { id: 'device', labelVi: 'Giọng thiết bị (Nhanh / Offline)', labelEn: 'Device Voice (Fast / Offline)', shortLabel: 'Device' },
];

export const STUDIO_STYLE_OPTIONS: StudioStyleOption[] = [
  {
    id: 'studio_anchor',
    labelVi: 'Phát thanh Studio',
    labelEn: 'Studio Broadcast',
    promptHint: 'Clean studio broadcast narrator, crisp articulation, balanced studio pacing, zero background noise.',
  },
  {
    id: 'warm_story',
    labelVi: 'Kể chuyện truyền cảm',
    labelEn: 'Warm Storytelling',
    promptHint: 'Warm, expressive studio audiobook narrator with natural emotional nuance and smooth phrasing.',
  },
  {
    id: 'executive_brief',
    labelVi: 'Thuyết trình chuyên nghiệp',
    labelEn: 'Executive Briefing',
    promptHint: 'Confident, authoritative studio presenter tone suited for business reports and formal documents.',
  },
  {
    id: 'calm_audiobook',
    labelVi: 'Đọc sách thư giãn',
    labelEn: 'Calm Reading',
    promptHint: 'Calm, gentle, relaxing studio reading voice with soft cadence for comfortable long listening.',
  },
];

export interface SpeechLangMeta {
  code: SpeechLangCode;
  labelVi: string;
  labelEn: string;
  shortLabel: string;
  aiStyleHint: string;
}

export const SUPPORTED_SPEECH_LANGS: SpeechLangMeta[] = [
  {
    code: 'vi-VN',
    labelVi: 'Tiếng Việt',
    labelEn: 'Vietnamese',
    shortLabel: 'VI',
    aiStyleHint: 'Read smoothly and naturally in native Vietnamese with accurate Vietnamese tones and clear diction.',
  },
  {
    code: 'en-US',
    labelVi: 'Tiếng Anh (English)',
    labelEn: 'English',
    shortLabel: 'EN',
    aiStyleHint: 'Read clearly and naturally in native standard English pronunciation.',
  },
  {
    code: 'ja-JP',
    labelVi: 'Tiếng Nhật (日本語)',
    labelEn: 'Japanese',
    shortLabel: 'JA',
    aiStyleHint: 'Read clearly and naturally in native Japanese pronunciation.',
  },
  {
    code: 'ko-KR',
    labelVi: 'Tiếng Hàn (한국어)',
    labelEn: 'Korean',
    shortLabel: 'KO',
    aiStyleHint: 'Read clearly and naturally in native Korean pronunciation.',
  },
  {
    code: 'zh-CN',
    labelVi: 'Tiếng Trung (中文)',
    labelEn: 'Chinese',
    shortLabel: 'ZH',
    aiStyleHint: 'Read clearly and naturally in native Mandarin Chinese pronunciation.',
  },
  {
    code: 'fr-FR',
    labelVi: 'Tiếng Pháp (Français)',
    labelEn: 'French',
    shortLabel: 'FR',
    aiStyleHint: 'Read clearly and naturally in native French pronunciation.',
  },
  {
    code: 'de-DE',
    labelVi: 'Tiếng Đức (Deutsch)',
    labelEn: 'German',
    shortLabel: 'DE',
    aiStyleHint: 'Read clearly and naturally in native German pronunciation.',
  },
  {
    code: 'es-ES',
    labelVi: 'Tiếng Tây Ban Nha',
    labelEn: 'Spanish',
    shortLabel: 'ES',
    aiStyleHint: 'Read clearly and naturally in native Spanish pronunciation.',
  },
  {
    code: 'th-TH',
    labelVi: 'Tiếng Thái (ไทย)',
    labelEn: 'Thai',
    shortLabel: 'TH',
    aiStyleHint: 'Read clearly and naturally in native Thai pronunciation.',
  },
  {
    code: 'ru-RU',
    labelVi: 'Tiếng Nga (Русский)',
    labelEn: 'Russian',
    shortLabel: 'RU',
    aiStyleHint: 'Read clearly and naturally in native Russian pronunciation.',
  },
];

export function getSpeechLangMeta(code: SpeechLangCode): SpeechLangMeta {
  return SUPPORTED_SPEECH_LANGS.find((l) => l.code === code) || SUPPORTED_SPEECH_LANGS[0];
}

// Vietnamese-exclusive characters (letters & tonal combinations that do not occur together in English/French/German)
const VI_EXCLUSIVE_REGEX = /[ăâđêôơưĂÂĐÊÔƠƯạảãằắẳẵặầấẩẫậẹẻẽềếểễệỉĩịọỏõồốổỗộờớởỡợụủũừứửữựỳỷỹỵẠẢÃẰẮẲẴẶẦẤẨẪẬẸẺẼỀẾỂỄỆỈĨỊỌỎÕỒỐỔỖỘỜỚỞỠỢỤỦŨỪỨỬỮỰỲỶỸỴ]/g;

const VI_COMMON_WORDS = new Set([
  'không', 'của', 'trong', 'được', 'với', 'những', 'người', 'này', 'việc', 'cho',
  'các', 'một', 'tại', 'theo', 'từ', 'khi', 'như', 'về', 'để', 'có', 'là', 'và',
  'đã', 'sẽ', 'đang', 'nếu', 'nhưng', 'vì', 'hoặc', 'báo', 'cáo', 'tài', 'liệu',
  'hợp', 'đồng', 'kính', 'gửi', 'cộng', 'hòa', 'xã', 'hội', 'việt', 'nam', 'chào',
  'mừng', 'bạn', 'anh', 'chị', 'công', 'ty', 'doanh', 'nghiệp', 'trình', 'bày',
  'khong', 'cua', 'duoc', 'nhung', 'nguoi', 'viec', 'tai', 'lieu', 'tieng', 'viet',
]);

const EN_COMMON_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'will', 'your',
  'are', 'was', 'were', 'been', 'being', 'about', 'into', 'which', 'their', 'there',
  'would', 'could', 'should', 'please', 'document', 'report', 'summary', 'project',
  'overview', 'welcome', 'hello', 'thank', 'company', 'business', 'market', 'data',
]);

const FR_COMMON_WORDS = new Set([
  'le', 'la', 'les', 'des', 'une', 'pour', 'avec', 'dans', 'sur', 'est', 'sont',
  'nous', 'vous', 'bonjour', 'merci', 'document', 'rapport', 'entreprise', 'mais',
]);

const DE_COMMON_WORDS = new Set([
  'der', 'die', 'das', 'und', 'ist', 'sind', 'nicht', 'mit', 'für', 'von', 'auf',
  'ein', 'eine', 'wird', 'werden', 'hallo', 'danke', 'bericht', 'unternehmen',
]);

const ES_COMMON_WORDS = new Set([
  'el', 'los', 'las', 'una', 'para', 'con', 'por', 'que', 'del', 'como', 'pero',
  'hola', 'gracias', 'documento', 'informe', 'empresa', 'proyecto', 'sobre',
]);

/**
 * High-accuracy client-side language detection for Read Aloud.
 * Reliably distinguishes Vietnamese (with or without full diacritics), English,
 * Japanese, Korean, Chinese, Thai, Russian, French, German, and Spanish.
 */
export function detectSpeechLanguage(
  rawText: string,
  fallbackLang: SpeechLangCode = 'vi-VN'
): SpeechLangCode {
  const text = (rawText || '').trim();
  if (!text) return fallbackLang;

  // 1. Non-Latin script detection (instant & exact)
  const kanaCount = (text.match(/[\u3040-\u309F\u30A0-\u30FF]/g) || []).length;
  if (kanaCount >= 2) return 'ja-JP';

  const hangulCount = (text.match(/[\uAC00-\uD7AF\u1100-\u11FF]/g) || []).length;
  if (hangulCount >= 2) return 'ko-KR';

  const thaiCount = (text.match(/[\u0E00-\u0E7F]/g) || []).length;
  if (thaiCount >= 2) return 'th-TH';

  const cyrillicCount = (text.match(/[\u0400-\u04FF]/g) || []).length;
  if (cyrillicCount >= 3) return 'ru-RU';

  const cjkCount = (text.match(/[\u4E00-\u9FFF]/g) || []).length;
  if (cjkCount >= 2) return 'zh-CN';

  // 2. Latin-script scoring (Vietnamese vs English vs French/German/Spanish)
  const viExclusiveHits = (text.match(VI_EXCLUSIVE_REGEX) || []).length;
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  if (words.length === 0) return fallbackLang;

  let viScore = viExclusiveHits * 3.5;
  let enScore = 0;
  let frScore = (text.match(/[çœæÇŒÆ]/g) || []).length * 4;
  let deScore = (text.match(/[ßäöüÄÖÜ]/g) || []).length * 4;
  let esScore = (text.match(/[ñÑ¿¡]/g) || []).length * 5;

  for (const w of words) {
    if (VI_COMMON_WORDS.has(w)) viScore += 2.2;
    if (EN_COMMON_WORDS.has(w)) enScore += 2.0;
    if (FR_COMMON_WORDS.has(w)) frScore += 1.8;
    if (DE_COMMON_WORDS.has(w)) deScore += 1.8;
    if (ES_COMMON_WORDS.has(w)) esScore += 1.8;
  }

  // Even 1 strictly Vietnamese-only character (đ, ă, ơ, ư, ệ, ồ, ủ, ỹ...) is an unmistakable Vietnamese signal
  if (viExclusiveHits >= 1 && viScore >= frScore && viScore >= deScore && viScore >= esScore) {
    return 'vi-VN';
  }

  const candidates: { code: SpeechLangCode; score: number }[] = [
    { code: 'vi-VN', score: viScore },
    { code: 'en-US', score: enScore },
    { code: 'fr-FR', score: frScore },
    { code: 'de-DE', score: deScore },
    { code: 'es-ES', score: esScore },
  ];
  candidates.sort((a, b) => b.score - a.score);

  if (candidates[0].score < 1.5) {
    // Pure ASCII text with English-like words and zero Vietnamese accents -> English when fallback isn't forced
    if (viExclusiveHits === 0 && /[a-zA-Z]{3,}/.test(text) && !/[àáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ]/i.test(text)) {
      return fallbackLang === 'en-US' ? 'en-US' : fallbackLang;
    }
    return fallbackLang;
  }

  return candidates[0].code;
}

/**
 * Splits long text into natural paragraph/sentence chunks (~180-240 chars)
 * so browser SpeechSynthesis never truncates and bilingual docs can switch voices smoothly.
 */
export function splitIntoSpeechChunks(rawText: string, maxChars = 220): string[] {
  const cleaned = (rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
  if (!cleaned) return [];

  const paragraphs = cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const para of paragraphs) {
    if (para.length <= maxChars) {
      chunks.push(para);
      continue;
    }
    // Split on sentence boundaries while keeping punctuation
    const sentences = para.match(/[^.!?。！？]+[.!?。！？]*\s*/g) || [para];
    let buf = '';
    for (const sent of sentences) {
      const s = sent.trim();
      if (!s) continue;
      if (buf && (buf.length + 1 + s.length) > maxChars) {
        chunks.push(buf);
        buf = s;
      } else {
        buf = buf ? `${buf} ${s}` : s;
      }
      // Guard ultra-long sentence without punctuation
      while (buf.length > maxChars * 1.4) {
        const cutIdx = buf.lastIndexOf(' ', maxChars);
        const splitAt = cutIdx > 40 ? cutIdx : maxChars;
        chunks.push(buf.slice(0, splitAt).trim());
        buf = buf.slice(splitAt).trim();
      }
    }
    if (buf) chunks.push(buf);
  }
  return chunks;
}

/**
 * Reliably retrieves browser voices (waiting briefly for Chrome/Edge async `voiceschanged`).
 */
export function getBrowserVoicesAsync(timeoutMs = 700): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing && existing.length > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', onVoices);
      resolve(window.speechSynthesis.getVoices() || []);
    };
    const onVoices = () => finish();
    window.speechSynthesis.addEventListener?.('voiceschanged', onVoices);
    setTimeout(finish, timeoutMs);
  });
}

/**
 * Picks the highest-quality native SpeechSynthesisVoice strictly matching the target language.
 * Returns null if the OS/browser has NO voice installed for that language (never falls back to wrong accent!).
 */
export function pickBestNativeVoice(
  voices: SpeechSynthesisVoice[],
  langCode: SpeechLangCode
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const targetFull = langCode.toLowerCase().replace('_', '-');
  const targetPrefix = targetFull.split('-')[0];

  const matching = voices.filter((v) => {
    const vLang = (v.lang || '').toLowerCase().replace('_', '-');
    return vLang === targetFull || vLang.startsWith(`${targetPrefix}-`) || vLang === targetPrefix;
  });

  if (matching.length === 0) return null;

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    let score = 0;
    const name = (v.name || '').toLowerCase();
    const vLang = (v.lang || '').toLowerCase().replace('_', '-');
    if (vLang === targetFull) score += 20;
    if (name.includes('natural') || name.includes('neural')) score += 45;
    if (name.includes('online')) score += 25;
    if (name.includes('google')) score += 22;
    if (
      targetPrefix === 'vi' &&
      (name.includes('hoaimy') || name.includes('namminh') || name.includes('linh') || name.includes('tiếng việt') || name.includes('vietnam'))
    ) {
      score += 35;
    }
    if (targetPrefix === 'en' && (name.includes('aria') || name.includes('jenny') || name.includes('samantha') || name.includes('us english'))) {
      score += 20;
    }
    if (!v.localService) score += 8;
    return score;
  };

  return [...matching].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || null;
}

export interface SmartSpeechStatus {
  speaking: boolean;
  loading: boolean;
  activeLang: SpeechLangCode;
  voiceLabel: string;
  usingAiVoice: boolean;
  chunkIndex: number;
  totalChunks: number;
  blockIndex?: number;
}

export interface SmartSpeechOptions {
  langMode?: SpeechLangMode;
  fallbackLang?: SpeechLangCode;
  rate?: number;
  voiceId?: StudioVoiceId;
  studioStyle?: StudioStyleId;
  preferAiVoice?: boolean;
  blocks?: { blockIndex: number; text: string }[];
  startFromBlockIndex?: number;
  onStatus?: (status: SmartSpeechStatus) => void;
}

export async function downloadSpeechAudioMp3(
  rawText: string,
  langCode: SpeechLangCode,
  voiceName: StudioVoiceId = 'Kore',
  fileName = 'vinaoffice-audio.mp3'
): Promise<boolean> {
  const chunks = splitIntoSpeechChunks(rawText.slice(0, 6000), 170);
  if (chunks.length === 0) return false;
  const safeVoice = voiceName === 'device' ? 'Kore' : voiceName;
  const parts: BlobPart[] = [];
  for (const ch of chunks) {
    const params = new URLSearchParams({
      text: ch,
      lang: langCode,
      voice: safeVoice,
    });
    const res = await fetch(`/api/ai/tts-stream?${params.toString()}`);
    if (!res.ok) continue;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 0) parts.push(buf);
  }
  if (parts.length === 0) return false;
  const blob = new Blob(parts, { type: 'audio/mpeg' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.mp3') ? fileName : `${fileName}.mp3`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

/**
 * Smart multi-language Read Aloud controller:
 * - Auto-detects the language of each paragraph/sentence (Vietnamese, English, Japanese, Korean, Chinese, etc.)
 * - Calls `sharedAudio.play()` SYNCHRONOUSLY inside the tap/click gesture pointing directly at `/api/ai/tts-stream`
 *   (100% reliable on iOS Safari, iPhone in-app WebViews, Android Chrome, and Desktop — zero autoplay blocking!)
 * - Supports block-level follow-along highlighting, prev/next paragraph skipping, and speeds up to 3.0x
 * - NEVER falls back to a mismatched-language browser voice (e.g. English voice reading Vietnamese)
 */
export class SmartSpeechPlayer {
  private runId = 0;
  private sharedAudio: HTMLAudioElement | null = null;
  private currentRate = 1;
  private isRunning = false;

  private ensureSharedAudio(): HTMLAudioElement {
    if (!this.sharedAudio) {
      const audio = new Audio();
      audio.preload = 'auto';
      // Inline playback attribute for iOS Safari
      (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      audio.setAttribute('playsinline', '');
      this.sharedAudio = audio;
    }
    return this.sharedAudio;
  }

  public stop(): void {
    this.runId += 1;
    this.isRunning = false;
    if (this.sharedAudio) {
      try {
        this.sharedAudio.onended = null;
        this.sharedAudio.onerror = null;
        this.sharedAudio.onplaying = null;
        this.sharedAudio.pause();
        this.sharedAudio.removeAttribute('src');
        this.sharedAudio.load();
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public setRate(rate: number): void {
    this.currentRate = Math.max(0.6, Math.min(3, rate || 1));
    if (this.sharedAudio) {
      try {
        this.sharedAudio.playbackRate = this.currentRate;
      } catch {
        // ignore
      }
    }
  }

  private buildStreamUrl(
    text: string,
    langCode: SpeechLangCode,
    voiceName: Exclude<StudioVoiceId, 'device'>,
    studioStyle: StudioStyleId
  ): string {
    const meta = getSpeechLangMeta(langCode);
    const styleObj = STUDIO_STYLE_OPTIONS.find((s) => s.id === studioStyle) || STUDIO_STYLE_OPTIONS[0];
    const params = new URLSearchParams({
      text,
      lang: langCode,
      voice: voiceName,
      style: `${meta.aiStyleHint} ${styleObj.promptHint}`,
    });
    return `/api/ai/tts-stream?${params.toString()}`;
  }

  /**
   * Plays a stream URL directly on the single persistent HTMLAudioElement.
   * Crucially, for chunk 0 this is invoked SYNCHRONOUSLY inside the user's tap handler (before any `await`),
   * keeping iOS Safari / WebView audio fully unlocked for chunk 0 and all subsequent chunks!
   */
  private playStreamUrl(
    url: string,
    myRunId: number,
    onPlaying?: () => void
  ): Promise<boolean> {
    if (this.runId !== myRunId || typeof window === 'undefined') {
      return Promise.resolve(false);
    }
    const audio = this.ensureSharedAudio();
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        resolve(ok);
      };

      audio.onplaying = () => {
        if (this.runId !== myRunId) {
          finish(false);
          return;
        }
        try {
          audio.playbackRate = this.currentRate;
        } catch {
          // ignore
        }
        onPlaying?.();
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);

      audio.src = url;
      try {
        audio.playbackRate = this.currentRate;
      } catch {
        // ignore
      }
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => finish(false));
      }
    });
  }

  private speakStrictNativeVoice(
    text: string,
    langCode: SpeechLangCode,
    voice: SpeechSynthesisVoice,
    myRunId: number
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (this.runId !== myRunId || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve(false);
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.voice = voice;
      utter.lang = voice.lang || langCode;
      utter.rate = this.currentRate;
      let finished = false;
      const done = (ok: boolean) => {
        if (finished) return;
        finished = true;
        resolve(ok);
      };
      utter.onend = () => done(true);
      utter.onerror = () => done(false);
      window.speechSynthesis.speak(utter);
    });
  }

  public start(rawText: string, options: SmartSpeechOptions = {}): Promise<void> {
    this.stop();
    const myRunId = this.runId;
    this.currentRate = Math.max(0.6, Math.min(3, options.rate || 1));
    const selectedVoice: StudioVoiceId = options.voiceId || (options.preferAiVoice === false ? 'device' : 'Kore');
    const studioStyle: StudioStyleId = options.studioStyle || 'studio_anchor';
    const wantCloudVoice = selectedVoice !== 'device';
    const aiVoiceName: Exclude<StudioVoiceId, 'device'> =
      selectedVoice === 'device' ? 'Kore' : selectedVoice;

    // Build chunk entries preserving DOM blockIndex when provided
    const rawEntries: { text: string; blockIndex?: number }[] = [];
    if (options.blocks && options.blocks.length > 0) {
      const startBlk = Math.max(0, options.startFromBlockIndex || 0);
      for (const blk of options.blocks) {
        if (blk.blockIndex < startBlk) continue;
        const subChunks = splitIntoSpeechChunks(blk.text, 165);
        for (const ch of subChunks) {
          rawEntries.push({ text: ch, blockIndex: blk.blockIndex });
        }
      }
    } else {
      const chunks = splitIntoSpeechChunks(rawText.slice(0, 12000), 165);
      for (const ch of chunks) {
        rawEntries.push({ text: ch });
      }
    }

    if (rawEntries.length === 0) return Promise.resolve();

    const langMode: SpeechLangMode = options.langMode || 'auto';
    const docLang =
      langMode === 'auto'
        ? detectSpeechLanguage(rawText, options.fallbackLang || 'vi-VN')
        : langMode;

    // Synchronously read any already-loaded native voices (NEVER await before audio.play()!)
    const syncVoices =
      typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis.getVoices() || []
        : [];

    const plan = rawEntries.map(({ text, blockIndex }) => {
      const chunkLang = langMode === 'auto' ? detectSpeechLanguage(text, docLang) : langMode;
      const strictNativeVoice = pickBestNativeVoice(syncVoices, chunkLang);
      const useStream = wantCloudVoice || !strictNativeVoice;
      return { text, blockIndex, chunkLang, strictNativeVoice, useStream };
    });

    this.isRunning = true;
    const voiceMeta = STUDIO_VOICE_OPTIONS.find((v) => v.id === aiVoiceName) || STUDIO_VOICE_OPTIONS[0];

    // Kick off chunk 0 SYNCHRONOUSLY inside this call stack so iOS Safari unlocks `sharedAudio` immediately!
    const first = plan[0];
    const firstMeta = getSpeechLangMeta(first.chunkLang);
    options.onStatus?.({
      speaking: true,
      loading: first.useStream,
      activeLang: first.chunkLang,
      voiceLabel: first.useStream
        ? `${wantCloudVoice ? `Studio ${voiceMeta.shortLabel}` : 'Giọng chuẩn'} · ${firstMeta.labelVi}`
        : first.strictNativeVoice?.name || firstMeta.labelVi,
      usingAiVoice: first.useStream,
      chunkIndex: 0,
      totalChunks: plan.length,
      blockIndex: first.blockIndex,
    });

    const firstPlaybackPromise = first.useStream
      ? this.playStreamUrl(
          this.buildStreamUrl(first.text, first.chunkLang, aiVoiceName, studioStyle),
          myRunId,
          () => {
            options.onStatus?.({
              speaking: true,
              loading: false,
              activeLang: first.chunkLang,
              voiceLabel: `${wantCloudVoice ? `Studio ${voiceMeta.shortLabel}` : 'Giọng chuẩn'} · ${firstMeta.labelVi}`,
              usingAiVoice: true,
              chunkIndex: 0,
              totalChunks: plan.length,
              blockIndex: first.blockIndex,
            });
          }
        )
      : this.speakStrictNativeVoice(first.text, first.chunkLang, first.strictNativeVoice!, myRunId);

    return (async () => {
      try {
        const firstOk = await firstPlaybackPromise;
        if (!firstOk && this.runId === myRunId && this.isRunning && first.useStream && first.strictNativeVoice) {
          await this.speakStrictNativeVoice(first.text, first.chunkLang, first.strictNativeVoice, myRunId);
        }

        for (let i = 1; i < plan.length; i++) {
          if (this.runId !== myRunId || !this.isRunning) break;
          const step = plan[i];
          const meta = getSpeechLangMeta(step.chunkLang);

          if (step.useStream) {
            options.onStatus?.({
              speaking: true,
              loading: true,
              activeLang: step.chunkLang,
              voiceLabel: `${wantCloudVoice ? `Studio ${voiceMeta.shortLabel}` : 'Giọng chuẩn'} · ${meta.labelVi}`,
              usingAiVoice: true,
              chunkIndex: i,
              totalChunks: plan.length,
              blockIndex: step.blockIndex,
            });
            const ok = await this.playStreamUrl(
              this.buildStreamUrl(step.text, step.chunkLang, aiVoiceName, studioStyle),
              myRunId,
              () => {
                options.onStatus?.({
                  speaking: true,
                  loading: false,
                  activeLang: step.chunkLang,
                  voiceLabel: `${wantCloudVoice ? `Studio ${voiceMeta.shortLabel}` : 'Giọng chuẩn'} · ${meta.labelVi}`,
                  usingAiVoice: true,
                  chunkIndex: i,
                  totalChunks: plan.length,
                  blockIndex: step.blockIndex,
                });
              }
            );
            if (!ok && this.runId === myRunId && this.isRunning && step.strictNativeVoice) {
              await this.speakStrictNativeVoice(step.text, step.chunkLang, step.strictNativeVoice, myRunId);
            }
          } else if (step.strictNativeVoice) {
            options.onStatus?.({
              speaking: true,
              loading: false,
              activeLang: step.chunkLang,
              voiceLabel: step.strictNativeVoice.name,
              usingAiVoice: false,
              chunkIndex: i,
              totalChunks: plan.length,
              blockIndex: step.blockIndex,
            });
            await this.speakStrictNativeVoice(step.text, step.chunkLang, step.strictNativeVoice, myRunId);
          }
        }
      } finally {
        if (this.runId === myRunId) {
          this.isRunning = false;
          options.onStatus?.({
            speaking: false,
            loading: false,
            activeLang: docLang,
            voiceLabel: '',
            usingAiVoice: false,
            chunkIndex: 0,
            totalChunks: 0,
            blockIndex: undefined,
          });
        }
      }
    })();
  }
}
