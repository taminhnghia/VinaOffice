/**
 * Vercel Serverless Function: POST /api/ai/transcribe
 *
 * Transcribes recorded voice audio (WebM/MP4/WAV/MP3/OGG) into clean
 * Vietnamese/English text on Vercel production (e.g. https://www.vinaoffice.asia/)
 * using the @google/genai SDK with automatic model fallback.
 */
import { GoogleGenAI } from '@google/genai';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonResp(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
    },
  });
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      audioBase64?: string;
      mimeType?: string;
      language?: string;
    };

    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
    if (!audioBase64.trim()) {
      return jsonResp({ error: 'Thiếu dữ liệu âm thanh để chép lời.' }, 400);
    }

    const apiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.VITE_GEMINI_API_KEY ||
      ''
    ).trim();

    if (!apiKey) {
      return jsonResp(
        {
          error:
            'Máy chủ chưa cấu hình khóa GEMINI_API_KEY cho Ghi âm AI. Hãy dùng chế độ "Trực tiếp (0đ)" ngay bên cạnh (không cần API key).',
        },
        503
      );
    }

    const cleanedBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
    const rawMime = String(body.mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    let safeMime = 'audio/webm';
    if (rawMime === 'video/mp4' || rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a' || rawMime === 'audio/mp4') {
      safeMime = 'audio/mp4';
    } else if (rawMime === 'audio/mp3' || rawMime === 'audio/mpeg') {
      safeMime = 'audio/mpeg';
    } else if (rawMime.startsWith('audio/')) {
      safeMime = rawMime;
    }

    const language = body.language || 'vi';
    const prompt =
      language === 'en'
        ? 'Transcribe this speech accurately into clean, properly punctuated English text suitable for a document. Return ONLY the transcribed text with no commentary.'
        : language === 'vi'
        ? 'Chép lại chính xác đoạn giọng nói tiếng Việt này thành văn bản chuẩn dấu câu, viết hoa đầu câu, phù hợp chèn thẳng vào tài liệu. Chỉ trả về đúng văn bản đã nghe được, không thêm giải thích.'
        : 'Auto-detect the spoken language (Vietnamese, English, or bilingual) and transcribe this speech accurately with proper punctuation and capitalization for a document. Return ONLY the transcribed text with no commentary.';

    const audioContents = {
      parts: [
        {
          inlineData: {
            mimeType: safeMime,
            data: cleanedBase64,
          },
        },
        { text: prompt },
      ],
    };

    const ai = new GoogleGenAI({ apiKey });
    const candidateModels = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.5-transcribe'];

    let lastErr: unknown = null;
    for (const modelName of candidateModels) {
      try {
        const client =
          modelName === 'gemini-3.5-transcribe'
            ? new GoogleGenAI({ apiKey, apiVersion: 'v1beta' })
            : ai;
        const response = await client.models.generateContent({
          model: modelName,
          contents: audioContents,
        });
        const textOut = (response.text || '').trim();
        return jsonResp({ text: textOut, model: modelName }, 200);
      } catch (err) {
        lastErr = err;
        continue;
      }
    }

    const errMsg = lastErr instanceof Error ? lastErr.message : 'Lỗi chép lời AI.';
    return jsonResp({ error: errMsg }, 502);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Voice transcription failed';
    return jsonResp({ error: errMsg }, 500);
  }
}
