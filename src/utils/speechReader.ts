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

  // If strong Vietnamese diacritics exist (e.g. >= 2 distinct Vietnamese-only letters), prioritize vi-VN unless clearly dominated by another language
  if (viExclusiveHits >= 2 && viScore >= enScore * 0.8) {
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
    // Purely Latin text without clear function words or diacritics -> check fallback or default English if ASCII words
    if (viExclusiveHits === 0 && /[a-zA-Z]{3,}/.test(text) && fallbackLang !== 'vi-VN') {
      return fallbackLang;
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
}

export interface SmartSpeechOptions {
  langMode?: SpeechLangMode;
  fallbackLang?: SpeechLangCode;
  rate?: number;
  preferAiVoice?: boolean;
  onStatus?: (status: SmartSpeechStatus) => void;
}

/**
 * Smart multi-language Read Aloud controller:
 * - Auto-detects the language of each paragraph/sentence (Vietnamese, English, Japanese, Korean, Chinese, etc.)
 * - Explicitly binds the exact matching native voice (`utter.voice`) so Vietnamese NEVER sounds like English
 * - Automatically falls back to Server Neural TTS (`/api/ai/tts`) whenever the device lacks a native voice for that language
 */
export class SmartSpeechPlayer {
  private runId = 0;
  private activeAudio: HTMLAudioElement | null = null;
  private abortCtrl: AbortController | null = null;
  private currentRate = 1;
  private isRunning = false;

  public stop(): void {
    this.runId += 1;
    this.isRunning = false;
    if (this.abortCtrl) {
      this.abortCtrl.abort();
      this.abortCtrl = null;
    }
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.src = '';
      } catch {
        // ignore
      }
      this.activeAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public setRate(rate: number): void {
    this.currentRate = Math.max(0.6, Math.min(2, rate || 1));
    if (this.activeAudio) {
      this.activeAudio.playbackRate = this.currentRate;
    }
  }

  private async fetchAiTtsChunk(
    text: string,
    langCode: SpeechLangCode,
    signal: AbortSignal
  ): Promise<string | null> {
    try {
      const meta = getSpeechLangMeta(langCode);
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          langCode,
          styleHint: meta.aiStyleHint,
        }),
        signal,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { audioBase64?: string };
      return data.audioBase64 || null;
    } catch {
      return null;
    }
  }

  private playWavBase64(base64: string, myRunId: number): Promise<void> {
    return new Promise((resolve) => {
      if (this.runId !== myRunId) {
        resolve();
        return;
      }
      const audio = new Audio(`data:audio/wav;base64,${base64}`);
      audio.playbackRate = this.currentRate;
      this.activeAudio = audio;
      const done = () => {
        if (this.activeAudio === audio) this.activeAudio = null;
        resolve();
      };
      audio.onended = done;
      audio.onerror = done;
      audio.play().catch(done);
    });
  }

  private speakNativeChunk(
    text: string,
    langCode: SpeechLangCode,
    voice: SpeechSynthesisVoice | null,
    myRunId: number
  ): Promise<void> {
    return new Promise((resolve) => {
      if (this.runId !== myRunId || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = voice?.lang || langCode;
      if (voice) utter.voice = voice;
      utter.rate = this.currentRate;
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        resolve();
      };
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
    });
  }

  public async start(rawText: string, options: SmartSpeechOptions = {}): Promise<void> {
    this.stop();
    const myRunId = this.runId;
    this.currentRate = options.rate || 1;
    const chunks = splitIntoSpeechChunks(rawText.slice(0, 12000), 210);
    if (chunks.length === 0) return;

    const langMode: SpeechLangMode = options.langMode || 'auto';
    const docLang =
      langMode === 'auto'
        ? detectSpeechLanguage(rawText, options.fallbackLang || 'vi-VN')
        : langMode;

    this.isRunning = true;
    this.abortCtrl = new AbortController();
    const signal = this.abortCtrl.signal;

    const voices = await getBrowserVoicesAsync();
    if (this.runId !== myRunId) return;

    // Pre-compute language for each chunk (enables seamless voice switching in bilingual docs)
    const plan = chunks.map((text) => {
      const chunkLang = langMode === 'auto' ? detectSpeechLanguage(text, docLang) : langMode;
      const nativeVoice = pickBestNativeVoice(voices, chunkLang);
      const shouldUseAi = Boolean(options.preferAiVoice) || !nativeVoice;
      return { text, chunkLang, nativeVoice, shouldUseAi };
    });

    // Optional background prefetch cache for AI TTS chunks
    const aiCache = new Map<number, Promise<string | null>>();
    const prefetchAi = (idx: number) => {
      if (idx >= plan.length || !plan[idx].shouldUseAi || aiCache.has(idx)) return;
      aiCache.set(idx, this.fetchAiTtsChunk(plan[idx].text, plan[idx].chunkLang, signal));
    };

    try {
      for (let i = 0; i < plan.length; i++) {
        if (this.runId !== myRunId || !this.isRunning) break;
        const step = plan[i];
        const meta = getSpeechLangMeta(step.chunkLang);

        if (step.shouldUseAi) {
          options.onStatus?.({
            speaking: true,
            loading: !aiCache.has(i),
            activeLang: step.chunkLang,
            voiceLabel: `AI Neural · ${meta.labelVi}`,
            usingAiVoice: true,
            chunkIndex: i,
            totalChunks: plan.length,
          });
          prefetchAi(i);
          prefetchAi(i + 1);
          const audioB64 = await aiCache.get(i);
          if (this.runId !== myRunId || !this.isRunning) break;

          if (audioB64) {
            options.onStatus?.({
              speaking: true,
              loading: false,
              activeLang: step.chunkLang,
              voiceLabel: `AI Neural · ${meta.labelVi}`,
              usingAiVoice: true,
              chunkIndex: i,
              totalChunks: plan.length,
            });
            await this.playWavBase64(audioB64, myRunId);
            continue;
          }
          // If AI TTS unavailable (e.g. offline), gracefully fall back to browser synthesis
        }

        options.onStatus?.({
          speaking: true,
          loading: false,
          activeLang: step.chunkLang,
          voiceLabel: step.nativeVoice ? `${step.nativeVoice.name}` : meta.labelVi,
          usingAiVoice: false,
          chunkIndex: i,
          totalChunks: plan.length,
        });
        await this.speakNativeChunk(step.text, step.chunkLang, step.nativeVoice, myRunId);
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
        });
      }
    }
  }
}
