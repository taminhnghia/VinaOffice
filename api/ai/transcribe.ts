/**
 * Vercel Serverless Function: POST /api/ai/transcribe
 *
 * Transcribes recorded voice audio (WebM/MP4/WAV/MP3/OGG) into clean
 * Vietnamese/English text on Vercel production (e.g. https://www.vinaoffice.asia/)
 * using the @google/genai SDK with active models and v1beta client routing.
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
      return jsonResp({ error: 'Thiếu dữ liệu âm thanh để chép lời.', errorCode: 'EMPTY_AUDIO' }, 400);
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
          errorCode: 'MISSING_KEY',
        },
        503
      );
    }

    const trimmedAudio = audioBase64.trim();
    const commaIdx = trimmedAudio.indexOf(',');
    const cleanedBase64 = (
      trimmedAudio.startsWith('data:') && commaIdx !== -1
        ? trimmedAudio.slice(commaIdx + 1)
        : trimmedAudio.replace(/^data:[^,]*;base64,/i, '')
    )
      .replace(/\s+/g, '')
      .trim();
    if (!cleanedBase64) {
      return jsonResp({ error: 'Dữ liệu âm thanh trống sau khi giải mã.', errorCode: 'EMPTY_AUDIO' }, 400);
    }
    if (cleanedBase64.length > 6_000_000) {
      return jsonResp(
        {
          error: 'Đoạn ghi âm quá dài cho một lần gửi. Hãy dừng mỗi 1–2 phút để chép nhanh hơn.',
          errorCode: 'PAYLOAD_TOO_LARGE',
        },
        413
      );
    }

    const buf = Buffer.from(cleanedBase64, 'base64');
    if (buf.length < 100) {
      return jsonResp({ error: 'Đoạn ghi âm quá ngắn hoặc không có dữ liệu âm thanh.', errorCode: 'EMPTY_AUDIO' }, 400);
    }

    let detectedMime = '';
    if (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WAVE'
    ) {
      detectedMime = 'audio/wav';
    } else if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'OggS') {
      detectedMime = 'audio/ogg';
    } else if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'fLaC') {
      detectedMime = 'audio/flac';
    } else if (
      buf.length >= 3 &&
      (buf.subarray(0, 3).toString('ascii') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0))
    ) {
      detectedMime = 'audio/mpeg';
    } else if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
      detectedMime = 'audio/webm';
    } else if (buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
      detectedMime = 'audio/mp4';
    }

    const rawMime = String(body.mimeType || 'audio/wav').split(';')[0].trim().toLowerCase();
    let safeMime = detectedMime || 'audio/wav';
    if (!detectedMime) {
      if (rawMime === 'video/mp4' || rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a' || rawMime === 'audio/mp4') {
        safeMime = 'audio/mp4';
      } else if (rawMime === 'audio/mp3' || rawMime === 'audio/mpeg') {
        safeMime = 'audio/mpeg';
      } else if (rawMime === 'audio/ogg' || rawMime === 'audio/opus') {
        safeMime = 'audio/ogg';
      } else if (rawMime === 'audio/wav' || rawMime === 'audio/x-wav') {
        safeMime = 'audio/wav';
      } else if (rawMime.startsWith('audio/')) {
        safeMime = rawMime;
      }
    }

    const language = body.language || 'vi';
    const prompt =
      language === 'en'
        ? 'Transcribe this speech accurately into clean, properly punctuated English text suitable for a document. Return ONLY the transcribed text with no commentary. If there is no speech, return an empty string.'
        : language === 'vi'
        ? 'Chép lại chính xác đoạn giọng nói tiếng Việt này thành văn bản chuẩn dấu câu, viết hoa đầu câu, phù hợp chèn thẳng vào tài liệu. Chỉ trả về đúng văn bản đã nghe được, không thêm giải thích. Nếu không có lời nói, trả về chuỗi rỗng.'
        : 'Auto-detect the spoken language (Vietnamese, English, or bilingual) and transcribe this speech accurately with proper punctuation and capitalization for a document. Return ONLY the transcribed text with no commentary. If there is no speech, return an empty string.';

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

    const httpOptions = { headers: { 'User-Agent': 'aistudio-build' } };
    const betaAi = new GoogleGenAI({ apiKey, apiVersion: 'v1beta', httpOptions });
    const stdAi = new GoogleGenAI({ apiKey, httpOptions });

    const attempts: { model: string; client: GoogleGenAI }[] = [
      { model: 'gemini-3.5-transcribe', client: stdAi },
      { model: 'gemini-3.5-transcribe', client: betaAi },
      { model: 'gemini-4-hydrogen', client: stdAi },
    ];

    let lastErr: unknown = null;
    for (const { model, client } of attempts) {
      try {
        const response = await client.models.generateContent({
          model,
          contents: audioContents,
        });
        const textOut = (response.text || '').trim();
        return jsonResp({ text: textOut, model }, 200);
      } catch (err) {
        lastErr = err;
        continue;
      }
    }

    const errMsg = lastErr instanceof Error ? lastErr.message : 'Lỗi chép lời AI.';
    return jsonResp({ error: errMsg, errorCode: 'UPSTREAM_ERROR' }, 502);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Voice transcription failed';
    return jsonResp({ error: errMsg, errorCode: 'SERVER_ERROR' }, 500);
  }
}
