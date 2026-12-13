/**
 * Vercel Serverless Function: POST /api/ai/tts
 *
 * Dual-engine Read Aloud TTS with full voice & style customization:
 * 1. Primary: Gemini Studio Neural TTS (gemini-3.8-flash-lite-tts on v1beta)
 *    supporting custom voices (Kore, Zephyr, Puck, Charon, Fenrir) & reading styles.
 * 2. Fallback: Multi-language Cloud Native TTS when GEMINI_API_KEY is not configured.
 */
import { GoogleGenAI } from '@google/genai';

const VALID_STUDIO_VOICES = new Set(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);

const VI_EXCLUSIVE_RE =
  /[ăâđêôơưĂÂĐÊÔƠƯạảãằắẳẵặầấẩẫậẹẻẽềếểễệỉĩịọỏõồốổỗộờớởỡợụủũừứửữựỳỷỹỵẠẢÃẰẮẲẴẶẦẤẨẪẬẸẺẼỀẾỂỄỆỈĨỊỌỎÕỒỐỔỖỘỜỚỞỠỢỤỦŨỪỨỬỮỰỲỶỸỴ]/;

function mapLang(langCode: string, text: string): { tl: string; bcp47: string } {
  const raw = (langCode || 'auto').trim().toLowerCase().replace('_', '-');
  if (!raw || raw === 'auto') {
    if (VI_EXCLUSIVE_RE.test(text)) return { tl: 'vi', bcp47: 'vi-VN' };
    if (/[\u3040-\u30FF]/.test(text)) return { tl: 'ja', bcp47: 'ja-JP' };
    if (/[\uAC00-\uD7AF]/.test(text)) return { tl: 'ko', bcp47: 'ko-KR' };
    if (/[\u4E00-\u9FFF]/.test(text)) return { tl: 'zh-CN', bcp47: 'zh-CN' };
    if (/[\u0E00-\u0E7F]/.test(text)) return { tl: 'th', bcp47: 'th-TH' };
    return { tl: 'vi', bcp47: 'vi-VN' };
  }
  if (raw.startsWith('vi')) return { tl: 'vi', bcp47: 'vi-VN' };
  if (raw.startsWith('en')) return { tl: 'en', bcp47: 'en-US' };
  if (raw.startsWith('ja')) return { tl: 'ja', bcp47: 'ja-JP' };
  if (raw.startsWith('ko')) return { tl: 'ko', bcp47: 'ko-KR' };
  if (raw.startsWith('zh')) return { tl: 'zh-CN', bcp47: 'zh-CN' };
  if (raw.startsWith('fr')) return { tl: 'fr', bcp47: 'fr-FR' };
  if (raw.startsWith('de')) return { tl: 'de', bcp47: 'de-DE' };
  if (raw.startsWith('es')) return { tl: 'es', bcp47: 'es-ES' };
  if (raw.startsWith('th')) return { tl: 'th', bcp47: 'th-TH' };
  if (raw.startsWith('ru')) return { tl: 'ru', bcp47: 'ru-RU' };
  return { tl: 'vi', bcp47: 'vi-VN' };
}

let cachedTtsAi: GoogleGenAI | null = null;
let cachedApiKey = '';

function getTtsClient(): GoogleGenAI | null {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    ''
  ).trim();
  if (!apiKey) return null;
  if (!cachedTtsAi || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedTtsAi;
}

async function generateGeminiStudioWavBase64(
  text: string,
  voiceName: string,
  styleHint: string
): Promise<string | null> {
  const ttsAi = getTtsClient();
  if (!ttsAi) return null;
  const safeVoice = VALID_STUDIO_VOICES.has(voiceName) ? voiceName : 'Kore';
  try {
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: {
                style: styleHint || 'Clear, natural studio narrator',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: safeVoice },
          },
        },
      },
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio && base64Audio.length > 200 ? base64Audio : null;
  } catch {
    return null;
  }
}

function splitSegments(input: string, maxLen = 170): string[] {
  const clean = input.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const out: string[] = [];
  let rem = clean;
  while (rem.length > maxLen) {
    let cut = rem.lastIndexOf('. ', maxLen);
    if (cut < 40) cut = rem.lastIndexOf(', ', maxLen);
    if (cut < 40) cut = rem.lastIndexOf(' ', maxLen);
    if (cut < 20) cut = maxLen;
    out.push(rem.slice(0, cut + 1).trim());
    rem = rem.slice(cut + 1).trim();
  }
  if (rem) out.push(rem);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function fetchSegmentAudio(seg: string, tl: string): Promise<Uint8Array | null> {
  const urls = [
    `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(seg)}`,
    `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(seg)}`,
    `https://translate.google.com.vn/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(seg)}`,
  ];
  for (const url of urls) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5500);
    try {
      const resp = await fetch(url, {
        signal: ctrl.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
          Referer: 'https://translate.google.com/',
          Accept: 'audio/mpeg, audio/*;q=0.9, */*;q=0.5',
        },
      });
      clearTimeout(timer);
      if (!resp.ok) continue;
      const ctype = (resp.headers.get('content-type') || '').toLowerCase();
      if (ctype && !ctype.includes('audio') && !ctype.includes('octet-stream')) continue;
      const ab = await resp.arrayBuffer();
      if (ab.byteLength > 200) return new Uint8Array(ab);
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      text?: string;
      langCode?: string;
      voiceName?: string;
      styleHint?: string;
    };
    const text = (body.text || '').trim().slice(0, 600);
    if (!text) {
      return Response.json({ error: 'Missing text' }, { status: 400 });
    }

    const { tl, bcp47 } = mapLang(body.langCode || 'auto', text);
    const requestedVoice = VALID_STUDIO_VOICES.has(String(body.voiceName || ''))
      ? String(body.voiceName)
      : 'Kore';
    const styleHint = String(body.styleHint || '').trim();

    // 1. Primary: Gemini Studio Neural TTS honoring custom voice & style
    const geminiWavB64 = await generateGeminiStudioWavBase64(text, requestedVoice, styleHint);
    if (geminiWavB64) {
      return Response.json(
        {
          audioBase64: geminiWavB64,
          mimeType: 'audio/wav',
          engine: 'gemini_studio',
          voice: requestedVoice,
          lang: bcp47,
        },
        {
          status: 200,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    // 2. Fallback: Cloud Native multi-language TTS
    const segments = splitSegments(text, 170);
    const parts: Uint8Array[] = [];
    for (const seg of segments) {
      const p = await fetchSegmentAudio(seg, tl);
      if (!p) break;
      parts.push(p);
    }
    if (parts.length === 0) {
      return Response.json({ error: 'TTS upstream unavailable' }, { status: 502 });
    }

    const total = parts.reduce((acc, c) => acc + c.byteLength, 0);
    const merged = new Uint8Array(total);
    let off = 0;
    for (const p of parts) {
      merged.set(p, off);
      off += p.byteLength;
    }

    return Response.json(
      {
        audioBase64: bytesToBase64(merged),
        mimeType: 'audio/mpeg',
        engine: 'cloud_native',
        voice: requestedVoice,
        lang: bcp47,
      },
      {
        status: 200,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch {
    return Response.json({ error: 'TTS server error' }, { status: 500 });
  }
}
