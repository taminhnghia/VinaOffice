/**
 * Vercel Serverless Function: POST /api/ai/phone-scan
 * Mobile-to-Desktop QR Document Capture & Structured Extraction (Invoices, ID Cards/CCCD, Whiteboards, Business Cards).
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

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      imageBase64?: string;
      mimeType?: string;
      scanType?: 'invoice' | 'id_card' | 'whiteboard' | 'business_card';
      lang?: 'vi' | 'en';
    };

    const rawBase64 = String(body.imageBase64 || '').trim();
    const mimeType = String(body.mimeType || 'image/jpeg').trim();
    const scanType = body.scanType || 'invoice';
    const lang = body.lang === 'en' ? 'en' : 'vi';

    if (!rawBase64) {
      return jsonResp({ error: lang === 'en' ? 'Missing image payload.' : 'Thiếu dữ liệu ảnh cần quét.' }, 400);
    }

    const cleanBase64 = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;
    if (cleanBase64.length > 5_200_000) {
      return jsonResp(
        { error: lang === 'en' ? 'Image is too large (max 3.8MB).' : 'Ảnh vượt quá giới hạn 3.8MB. Vui lòng chụp lại.' },
        413
      );
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return jsonResp(
        {
          error:
            lang === 'en'
              ? 'Server GEMINI_API_KEY is not configured.'
              : 'Máy chủ chưa cấu hình GEMINI_API_KEY để bóc tách ảnh bằng AI.',
          errorCode: 'MISSING_KEY',
        },
        503
      );
    }

    const modeHint: Record<string, string> = {
      invoice: 'Hóa đơn GTGT / Biên lai bán lẻ (Số hóa đơn, Ngày, Nhà cung cấp, Mã số thuế, Tiền trước thuế, Thuế VAT, Tổng thanh toán, Diễn giải).',
      id_card: 'CCCD / CMND / Giấy phép kinh doanh (Họ tên hoặc Tên công ty, Số CCCD/MST, Ngày sinh/Ngày cấp, Địa chỉ thường trú/Trụ sở, Cơ quan cấp).',
      whiteboard: 'Bảng viết tay / Ghi chú cuộc họp (Tiêu đề, Các ý chính, Đầu việc cần làm & Người phụ trách, Hạn chót).',
      business_card: 'Danh thiếp đối tác (Họ và tên, Chức danh, Công ty, Số điện thoại, Email, Địa chỉ, Website).',
    };

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: cleanBase64,
            },
          },
          {
            text: `Bạn là hệ thống OCR & bóc tách cấu trúc văn phòng VinaOffice.
Loại tài liệu cần đọc: ${modeHint[scanType] || modeHint.invoice}
Ngôn ngữ nhãn trường: ${lang === 'en' ? 'English' : 'Tiếng Việt'}.
Hãy đọc chính xác toàn bộ nội dung trong ảnh và trả về JSON theo schema:
- title: Tiêu đề ngắn gọn cho tài liệu vừa quét
- summary: 1-2 câu mô tả tóm tắt
- fields: Mảng các cặp { label, value } bóc tách chuẩn xác (chỉ ghi những gì có trong ảnh, không bịa)
- fullText: Toàn bộ văn bản sạch đã sắp xếp thành các đoạn rõ ràng để chèn thẳng vào VinaDoc.`,
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            summary: { type: Type.STRING },
            fields: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                },
              },
            },
            fullText: { type: Type.STRING },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    return jsonResp({
      title: String(parsed.title || 'Tài liệu quét từ điện thoại'),
      summary: String(parsed.summary || ''),
      fields: Array.isArray(parsed.fields) ? parsed.fields : [],
      fullText: String(parsed.fullText || ''),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Phone OCR scan failed';
    return jsonResp({ error: msg, errorCode: 'UPSTREAM_ERROR' }, 500);
  }
}
