/**
 * Vercel Serverless Function: POST /api/ai/knowledge
 * VinaKnowledge — Grounded Q&A across the user's entire VinaOffice document corpus with exact citations.
 */
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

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

interface CorpusChunkInput {
  docId: string;
  docTitle: string;
  docType: string;
  locationLabel: string;
  snippet: string;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      question?: string;
      chunks?: CorpusChunkInput[];
      lang?: 'vi' | 'en';
    };

    const question = String(body.question || '').trim();
    const chunks = Array.isArray(body.chunks) ? body.chunks.slice(0, 24) : [];
    const lang = body.lang === 'en' ? 'en' : 'vi';

    if (!question) {
      return jsonResp({ error: lang === 'en' ? 'Please enter a question.' : 'Vui lòng nhập câu hỏi cần tra cứu.' }, 400);
    }
    if (chunks.length === 0) {
      return jsonResp(
        { error: lang === 'en' ? 'No document content found to search.' : 'Chưa có nội dung tài liệu nào trong kho để tra cứu.' },
        400
      );
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return jsonResp(
        {
          error:
            lang === 'en'
              ? 'Server GEMINI_API_KEY is not configured. Showing local citation matches instead.'
              : 'Máy chủ chưa cấu hình GEMINI_API_KEY. Hệ thống đang hiển thị kết quả trích dẫn cục bộ.',
          errorCode: 'MISSING_KEY',
        },
        503
      );
    }

    const serializedCorpus = chunks
      .map(
        (c, idx) =>
          `[REF_${idx + 1}] docId="${c.docId}" | title="${c.docTitle}" | type="${c.docType}" | location="${c.locationLabel}"\n${String(c.snippet || '').slice(0, 1400)}`
      )
      .join('\n\n---\n\n');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Bạn là trợ lý VinaKnowledge chuyên tra cứu toàn bộ kho tài liệu nội bộ của doanh nghiệp.
Chỉ sử dụng thông tin có trong các đoạn tài liệu [REF_1..N] bên dưới để trả lời câu hỏi, KHÔNG bịa đặt dữ kiện ngoài tài liệu.
Ngôn ngữ trả lời: ${lang === 'en' ? 'English' : 'Tiếng Việt'}.

CÂU HỎI: ${question}

KHO TÀI LIỆU:
${serializedCorpus}

Trả về JSON chuẩn gồm:
- answer: Câu trả lời rõ ràng, có cấu trúc gạch đầu dòng ngắn gọn và dẫn chiếu số liệu/tên điều khoản nếu có.
- citations: Mảng các trích dẫn thực sự dùng để trả lời, gồm docId, docTitle, locationLabel, excerpt (đoạn trích ngắn nguyên văn <= 220 ký tự), relevanceNote (1 câu ngắn giải thích liên quan).
- followUps: 2-3 câu hỏi gợi ý tiếp theo phù hợp ngữ cảnh.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: { type: Type.STRING },
            citations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  docId: { type: Type.STRING },
                  docTitle: { type: Type.STRING },
                  locationLabel: { type: Type.STRING },
                  excerpt: { type: Type.STRING },
                  relevanceNote: { type: Type.STRING },
                },
              },
            },
            followUps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    return jsonResp({
      answer: String(parsed.answer || ''),
      citations: Array.isArray(parsed.citations) ? parsed.citations : [],
      followUps: Array.isArray(parsed.followUps) ? parsed.followUps.map(String).filter(Boolean) : [],
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'VinaKnowledge AI failed';
    return jsonResp({ error: msg, errorCode: 'UPSTREAM_ERROR' }, 500);
  }
}
