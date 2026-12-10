import dotenv from 'dotenv';
dotenv.config();
dotenv.config({ path: '.env.local', override: false });
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-4-hydrogen';

class MissingApiKeyError extends Error {
  constructor() {
    super(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra hoặc chọn API key trong mục Settings > Secrets rồi thử lại.'
    );
    this.name = 'MissingApiKeyError';
  }
}

function getGeminiClient(): GoogleGenAI {
  const rawKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  const apiKey = rawKey === 'MY_GEMINI_API_KEY' ? '' : rawKey;
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedTtsClient: GoogleGenAI | null = null;
let cachedTtsKey = '';
function getTtsGeminiClient(): GoogleGenAI {
  const rawKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  const apiKey = rawKey === 'MY_GEMINI_API_KEY' ? '' : rawKey;
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  if (!cachedTtsClient || cachedTtsKey !== apiKey) {
    cachedTtsKey = apiKey;
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsClient;
}

function getHttpStatus(error: unknown): number {
  if (error instanceof MissingApiKeyError) return 503;
  const numericStatus = (error as { status?: unknown })?.status;
  if (typeof numericStatus === 'number' && numericStatus >= 400 && numericStatus < 600) {
    return numericStatus;
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('404') || msg.includes('NOT_FOUND')) return 404;
  if (msg.includes('400') || msg.includes('API_KEY_INVALID')) return 400;
  return 500;
}

function sendAiError(res: express.Response, label: string, error: unknown, fallbackMessage: string) {
  const status = getHttpStatus(error);
  if (error instanceof MissingApiKeyError) {
    console.warn(`${label}: GEMINI_API_KEY not configured in Settings > Secrets.`);
    return res.status(503).json({ error: error.message, code: 'MISSING_API_KEY' });
  }
  const msg = error instanceof Error ? error.message : fallbackMessage;
  if (status === 403 && (/free tier/i.test(msg) || /billing/i.test(msg))) {
    console.warn(`${label}: Project requires billing-enabled Gemini API key.`);
    return res.status(403).json({
      code: 'BILLING_REQUIRED',
      error:
        'Dự án của API key hiện tại không hỗ trợ gói miễn phí Gemini API (403). Vui lòng bật thanh toán (billing) hoặc chọn một API key đã bật thanh toán trong Settings > Secrets của AI Studio.',
    });
  }
  if (status === 403 || msg.includes('API_KEY_INVALID')) {
    console.warn(`${label}: Invalid or unauthorized Gemini API key (${status}).`);
    return res.status(status).json({
      code: 'API_KEY_INVALID',
      error: 'API key Gemini không hợp lệ hoặc bị từ chối quyền. Vui lòng kiểm tra hoặc chọn lại khóa trong Settings > Secrets.',
    });
  }
  if (status === 429) {
    console.warn(`${label}: Gemini API rate/quota limit reached (429).`);
    return res.status(429).json({
      code: 'RATE_LIMITED',
      error: 'Đã chạm giới hạn lượt gọi Gemini AI (429). Vui lòng thử lại sau ít phút hoặc chọn API key có bật thanh toán trong Settings > Secrets.',
    });
  }
  console.error(`${label}:`, error);
  return res.status(status).json({ error: msg || fallbackMessage });
}

// WebSocket Real-Time Collaboration Rooms (Presence, Live Cursors, Live Team Chat, Delta Broadcast)
interface CollaboratorPresence {
  clientId: string;
  userId: string;
  name: string;
  color: string;
  docId: string;
  locationLabel?: string;
  lastSeen: number;
}

interface CollabClient {
  ws: WebSocket;
  presence: CollaboratorPresence | null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
      if (pathname === '/ws/collab') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  const rooms = new Map<string, Set<CollabClient>>();

  const broadcastRoom = (docId: string, payload: unknown, exclude?: WebSocket) => {
    const clients = rooms.get(docId);
    if (!clients) return;
    const raw = JSON.stringify(payload);
    for (const c of clients) {
      if (c.ws !== exclude && c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(raw);
      }
    }
  };

  const getRoomUsers = (docId: string): CollaboratorPresence[] => {
    const clients = rooms.get(docId);
    if (!clients) return [];
    const list: CollaboratorPresence[] = [];
    for (const c of clients) {
      if (c.presence) list.push(c.presence);
    }
    return list;
  };

  wss.on('connection', (ws) => {
    const client: CollabClient = { ws, presence: null };

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(String(data));
        if (msg.type === 'room:join' && typeof msg.docId === 'string') {
          if (client.presence && client.presence.docId !== msg.docId) {
            const oldRoom = rooms.get(client.presence.docId);
            oldRoom?.delete(client);
            broadcastRoom(client.presence.docId, {
              type: 'presence:update',
              users: getRoomUsers(client.presence.docId),
            });
          }
          const docId = msg.docId.slice(0, 128);
          if (!rooms.has(docId)) rooms.set(docId, new Set());
          rooms.get(docId)!.add(client);
          client.presence = {
            clientId: String(msg.clientId || '').slice(0, 64),
            userId: String(msg.userId || 'guest').slice(0, 64),
            name: String(msg.name || 'Thành viên').slice(0, 80),
            color: String(msg.color || '#2563EB').slice(0, 20),
            docId,
            locationLabel: String(msg.locationLabel || '').slice(0, 60),
            lastSeen: Date.now(),
          };
          broadcastRoom(docId, {
            type: 'presence:update',
            users: getRoomUsers(docId),
          });
        } else if (msg.type === 'cursor:move' && client.presence) {
          client.presence.locationLabel = String(msg.locationLabel || '').slice(0, 60);
          client.presence.lastSeen = Date.now();
          broadcastRoom(
            client.presence.docId,
            {
              type: 'presence:update',
              users: getRoomUsers(client.presence.docId),
            },
            ws
          );
        } else if (msg.type === 'doc:sync' && client.presence) {
          broadcastRoom(
            client.presence.docId,
            {
              type: 'doc:sync',
              docId: client.presence.docId,
              senderId: client.presence.clientId,
              senderName: client.presence.name,
              patch: msg.patch,
              timestamp: Date.now(),
            },
            ws
          );
        } else if (msg.type === 'chat:message' && client.presence) {
          const text = String(msg.text || '').trim().slice(0, 1000);
          if (!text) return;
          broadcastRoom(client.presence.docId, {
            type: 'chat:message',
            id: String(msg.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
            senderId: client.presence.userId,
            senderName: client.presence.name,
            senderColor: client.presence.color,
            text,
            timestamp: Date.now(),
          });
        }
      } catch {
        // Ignore malformed websocket frames
      }
    });

    ws.on('close', () => {
      if (client.presence) {
        const docId = client.presence.docId;
        const room = rooms.get(docId);
        room?.delete(client);
        if (room && room.size === 0) {
          rooms.delete(docId);
        } else {
          broadcastRoom(docId, {
            type: 'presence:update',
            users: getRoomUsers(docId),
          });
        }
      }
    });
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  // 1. Word AI Assistant Endpoint
  app.post('/api/ai/word', async (req, res) => {
    try {
      const { action, prompt, content, language = 'vi', tone = 'professional' } = req.body ?? {};
      const ai = getGeminiClient();

      const langInstruction =
        language === 'en'
          ? 'Write naturally in clear, polished English.'
          : language === 'bilingual'
          ? 'Write cleanly in both Vietnamese and English side-by-side or section-by-section.'
          : 'Viết bằng tiếng Việt chuẩn mực, tự nhiên, chuyên nghiệp, phù hợp văn phong doanh nghiệp Việt Nam.';

      const actionGuides: Record<string, string> = {
        draft: `Soạn thảo tài liệu hoàn chỉnh theo yêu cầu của người dùng. Trả về mã HTML sạch dùng các thẻ <h1>, <h2>, <h3>, <p>, <ul>, <li>, <table>, <strong>, <em> (KHÔNG bao gồm <html>, <body> hay markdown code fence \`\`\`).`,
        rewrite: `Viết lại đoạn văn bản dưới đây theo phong cách "${tone}". Giữ nguyên ý chính, cải thiện độ mạch lạc và chuyên nghiệp. Trả về HTML sạch.`,
        summarize: `Tóm tắt ngắn gọn văn bản dưới đây thành các ý chính (executive summary + bullet points). Trả về HTML sạch.`,
        expand: `Mở rộng chi tiết văn bản dưới đây với lập luận, ví dụ thực tiễn và cấu trúc rõ ràng. Trả về HTML sạch.`,
        translate_en: `Translate the following content accurately into professional business English, preserving HTML structure cleanly.`,
        translate_vi: `Dịch nội dung sau sang tiếng Việt doanh nghiệp chuẩn xác, tự nhiên, giữ nguyên cấu trúc HTML.`,
        proofread: `Kiểm tra chính tả, ngữ pháp, dấu câu và đề xuất phiên bản chỉnh sửa tối ưu cho văn bản sau. Trả về HTML sạch gồm phiên bản đã sửa và danh sách ngắn các lỗi đã khắc phục.`,
      };

      const guide = actionGuides[String(action)] || actionGuides.draft;
      const safeContent = String(content || '').slice(0, 18000);
      const safePrompt = String(prompt || '').slice(0, 3000);

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Yêu cầu / Prompt: ${safePrompt}\n\nNội dung hiện tại (HTML/Text):\n${safeContent}`,
        config: {
          systemInstruction: `Bạn là trợ lý soạn thảo văn bản cao cấp của VinaOffice AI. ${langInstruction} ${guide} Tuyệt đối không bọc kết quả trong markdown code block (\`\`\`html). Chỉ xuất HTML nội dung sạch để chèn trực tiếp vào trình soạn thảo.`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const cleanedHtml = (response.text || '')
        .replace(/^```html\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      res.json({ html: cleanedHtml });
    } catch (error) {
      sendAiError(res, 'AI Word Error', error, 'AI Word request failed');
    }
  });

  // 2. Excel AI Data Analysis & Smart Table Generation Endpoint
  app.post('/api/ai/excel', async (req, res) => {
    try {
      const { mode = 'analyze', prompt, sheetName, tablePreview, language = 'vi' } = req.body ?? {};
      const ai = getGeminiClient();
      const langText =
        language === 'en'
          ? 'Respond in crisp business English.'
          : 'Trả lời bằng tiếng Việt doanh nghiệp ngắn gọn, sắc bén, dùng đơn vị tiền tệ/số liệu rõ ràng.';

      if (mode === 'generate') {
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Tạo bảng dữ liệu Excel mẫu cho yêu cầu: ${String(prompt || 'Báo cáo doanh thu theo quý').slice(0, 2000)}`,
          config: {
            systemInstruction: `Bạn là chuyên gia phân tích tài chính & bảng tính VinaOffice AI. ${langText} Tạo bảng tính gồm 6 đến 10 hàng và 5 đến 7 cột. Hàng đầu tiên là tiêu đề cột. Hàng cuối cùng phải có công thức Excel thật (như =SUM(B2:B7), =AVERAGE(C2:C7)). Các ô số phải là số thuần (ví dụ "125000000" không có chữ) hoặc công thức bắt đầu bằng "=".`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                sheetTitle: { type: Type.STRING },
                summary: { type: Type.STRING },
                rows: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
              },
              required: ['sheetTitle', 'summary', 'rows'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const parsed = JSON.parse((response.text || '{}').trim());
        return res.json(parsed);
      }

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Sheet: ${String(sheetName || 'Sheet1')}\nCâu hỏi của người dùng: ${String(prompt || 'Phân tích tổng quan dữ liệu, tìm xu hướng, bất thường và gợi ý công thức tối ưu.').slice(0, 2000)}\n\nDữ liệu bảng (tọa độ ô -> giá trị):\n${String(tablePreview || '').slice(0, 16000)}`,
        config: {
          systemInstruction: `Bạn là chuyên gia phân tích dữ liệu BI của VinaOffice AI. ${langText} Hãy phân tích dữ liệu bảng tính được cung cấp, rút ra chỉ số chính, nhận định xu hướng, phát hiện bất thường và gợi ý các công thức Excel thực tế có thể áp dụng ngay (chỉ dùng các hàm chuẩn: SUM, AVERAGE, MIN, MAX, COUNT, IF, ROUND, SUMIF, COUNTIF).`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING },
              insights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              anomalies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedFormulas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    targetCell: { type: Type.STRING },
                    formula: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['label', 'targetCell', 'formula', 'explanation'],
                },
              },
            },
            required: ['executiveSummary', 'insights', 'anomalies', 'suggestedFormulas'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Excel Error', error, 'AI Excel analysis failed');
    }
  });

  // 3. PowerPoint Smart Slide Designer Endpoint
  app.post('/api/ai/slides', async (req, res) => {
    try {
      const { prompt, slideCount = 5, language = 'vi', theme = 'navy' } = req.body ?? {};
      const count = Math.min(8, Math.max(3, Number(slideCount) || 5));
      const ai = getGeminiClient();

      const langText =
        language === 'en'
          ? 'Write all slide titles, bullet points, metrics, and speaker notes in crisp executive English.'
          : language === 'bilingual'
          ? 'Write concise Vietnamese titles with English subtitles and bilingual executive takeaways.'
          : 'Viết toàn bộ tiêu đề slide, nội dung gạch đầu dòng, chỉ số KPI và ghi chú diễn giả bằng tiếng Việt chuyên nghiệp, súc tích.';

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Thiết kế bộ slide thuyết trình gồm đúng ${count} slide về chủ đề: "${String(prompt || 'Chiến lược chuyển đổi số doanh nghiệp').slice(0, 2000)}". Phong cách chủ đề: ${theme}.`,
        config: {
          systemInstruction: `Bạn là giám đốc thiết kế bài thuyết trình của VinaOffice AI. ${langText} Tạo đúng ${count} slide có bố cục đa dạng: slide đầu tiên là "title", các slide tiếp theo kết hợp hài hòa giữa "bullets", "two-column", "kpi", "quote". Mỗi gạch đầu dòng ngắn gọn dưới 18 từ để trình chiếu đẹp mắt.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deckTitle: { type: Type.STRING },
              slides: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    layout: {
                      type: Type.STRING,
                      enum: ['title', 'bullets', 'two-column', 'kpi', 'quote'],
                    },
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    bullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    rightColumnTitle: { type: Type.STRING },
                    rightColumnBullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    kpiValue: { type: Type.STRING },
                    kpiLabel: { type: Type.STRING },
                    speakerNotes: { type: Type.STRING },
                  },
                  required: ['layout', 'title', 'bullets', 'speakerNotes'],
                },
              },
            },
            required: ['deckTitle', 'slides'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Slides Error', error, 'AI Slide designer failed');
    }
  });

  // 4. 24/7 Vietnam Enterprise Support Assistant Endpoint
  app.post('/api/ai/support', async (req, res) => {
    try {
      const { message, history = [], language = 'vi' } = req.body ?? {};
      const ai = getGeminiClient();

      const safeHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Người dùng' : 'Hỗ trợ'}: ${String(h.text || '').slice(0, 500)}`)
            .join('\n')
        : '';

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `${safeHistory ? `Lịch sử hội thoại:\n${safeHistory}\n\n` : ''}Câu hỏi mới: ${String(message || '').slice(0, 2000)}`,
        config: {
          systemInstruction: `Bạn là chuyên viên hỗ trợ kỹ thuật 24/7 của VinaOffice AI tại Việt Nam. Trả lời bằng ${language === 'en' ? 'English' : 'tiếng Việt'} ngắn gọn, chính xác, hữu ích về cách dùng Word, công thức Excel (SUM, AVERAGE, IF, VLOOKUP, SUMIF...), thiết kế PowerPoint, chế độ ngoại tuyến (PWA), chia sẻ làm việc nhóm thời gian thực, bảo mật doanh nghiệp (tuân thủ Nghị định 13/2023/NĐ-CP, phân quyền RBAC) và các gói cước Việt Nam (Cá nhân 0đ, Doanh nghiệp SME 79.000đ/tháng, Tập đoàn 169.000đ/tháng).`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ reply: (response.text || '').trim() });
    } catch (error) {
      sendAiError(res, 'AI Support Error', error, 'Support assistant failed');
    }
  });

  // 5. AI Receipt / Printed Table OCR -> Structured Excel Sheet Endpoint
  app.post('/api/ai/excel-ocr', async (req, res) => {
    try {
      const { imageBase64, mimeType = 'image/jpeg', language = 'vi', hint = '' } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Missing image data' });
      }
      const ai = getGeminiClient();
      const cleanedBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      const langPrompt =
        language === 'en'
          ? 'Extract all tabular data, line items, quantities, unit prices, and totals cleanly in English.'
          : 'Trích xuất chính xác toàn bộ dữ liệu hóa đơn / bảng giấy (tên mặt hàng, số lượng, đơn giá, thành tiền, thuế VAT...) sang bảng Excel tiếng Việt sạch đẹp.';

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType),
                data: cleanedBase64,
              },
            },
            {
              text: `${langPrompt} ${hint ? `Ghi chú thêm: ${String(hint).slice(0, 400)}` : ''} Hàng đầu tiên phải là tiêu đề cột. Các cột số tiền/số lượng để dưới dạng số thuần (không dấu phẩy hay chữ đ, ví dụ "150000"). Thêm hàng cuối "Tổng cộng" với công thức Excel thật như =SUM(D2:D8).`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sheetTitle: { type: Type.STRING },
              summary: { type: Type.STRING },
              rows: {
                type: Type.ARRAY,
                items: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
            },
            required: ['sheetTitle', 'summary', 'rows'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Excel OCR Error', error, 'AI Receipt OCR failed');
    }
  });

  // 6. AI Voice Dictation Transcription Endpoint (gemini-3.5-transcribe on v1beta + gemini-4-hydrogen fallback)
  app.post('/api/ai/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType = 'audio/webm', language = 'auto' } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return res.status(400).json({ error: 'Thiếu dữ liệu âm thanh để chép lời.' });
      }
      const cleanedBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const rawMime = String(mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
      let safeMime = 'audio/webm';
      if (rawMime === 'video/mp4' || rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a' || rawMime === 'audio/mp4') {
        safeMime = 'audio/mp4';
      } else if (rawMime === 'audio/mp3' || rawMime === 'audio/mpeg') {
        safeMime = 'audio/mpeg';
      } else if (rawMime.startsWith('audio/')) {
        safeMime = rawMime;
      }

      const prompt =
        language === 'en'
          ? 'Transcribe this speech accurately into clean, properly punctuated English text suitable for a Word document. Return ONLY the transcribed text with no commentary.'
          : language === 'vi'
          ? 'Chép lại chính xác đoạn giọng nói tiếng Việt này thành văn bản chuẩn dấu câu, viết hoa đầu câu, phù hợp chèn thẳng vào tài liệu Word. Chỉ trả về đúng văn bản đã nghe được, không thêm giải thích.'
          : 'Auto-detect the spoken language (Vietnamese, English, or bilingual) and transcribe this speech accurately with proper punctuation and capitalization for a Word document. Return ONLY the transcribed text with no commentary.';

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

      let textOut = '';
      try {
        // Dedicated v1beta client avoids 404 NOT_FOUND on SDK 3.x default v1 for gemini-3.5-transcribe
        const betaAi = getTtsGeminiClient();
        const response = await betaAi.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: audioContents,
        });
        textOut = (response.text || '').trim();
      } catch (primaryErr) {
        const primaryStatus = getHttpStatus(primaryErr);
        // If gemini-3.5-transcribe returns 404/400 (model unavailable or format mismatch), fall back to multimodal gemini-4-hydrogen
        if (primaryStatus === 404 || primaryStatus === 400) {
          const ai = getGeminiClient();
          const fallbackResp = await ai.models.generateContent({
            model: MODEL,
            contents: audioContents,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
          textOut = (fallbackResp.text || '').trim();
        } else {
          throw primaryErr;
        }
      }

      res.json({ text: textOut });
    } catch (error) {
      sendAiError(res, 'AI Transcribe Error', error, 'Voice transcription failed');
    }
  });

  // 7. AI Legal Contract Redline & Risk Audit Endpoint
  app.post('/api/ai/word-redline', async (req, res) => {
    try {
      const { content = '', language = 'vi' } = req.body ?? {};
      const plain = String(content).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!plain || plain.length < 15) {
        return res.status(400).json({ error: 'Văn bản quá ngắn để phân tích rủi ro pháp lý.' });
      }
      const ai = getGeminiClient();
      const langPrompt =
        language === 'en'
          ? 'Respond in crisp business/legal English.'
          : 'Trả lời bằng tiếng Việt pháp lý chuẩn mực (tham chiếu Bộ luật Dân sự 2015, Luật Thương mại, Bộ luật Lao động, Nghị định 30/2020/NĐ-CP khi phù hợp).';

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Hãy rà soát rủi ro pháp lý, điều khoản bất lợi, thiếu sót (ngày hiệu lực, mức phạt vi phạm, thanh toán, bảo mật, chấm dứt hợp đồng...) và đề xuất câu chữ sửa trực tiếp cho văn bản sau:\n\n${plain.slice(0, 18000)}`,
        config: {
          systemInstruction: `Bạn là Luật sư doanh nghiệp cấp cao của VinaOffice AI. ${langPrompt} Hãy đánh giá điểm an toàn pháp lý (0-100), tóm tắt ngắn gọn và liệt kê 3 đến 6 điểm rủi ro cụ thể kèm câu trích dẫn gốc (originalQuote) và câu đề xuất chỉnh sửa thay thế (suggestedRewrite).`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              safetyScore: { type: Type.INTEGER },
              summary: { type: Type.STRING },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                    originalQuote: { type: Type.STRING },
                    riskExplanation: { type: Type.STRING },
                    suggestedRewrite: { type: Type.STRING },
                  },
                  required: ['title', 'severity', 'originalQuote', 'riskExplanation', 'suggestedRewrite'],
                },
              },
            },
            required: ['safetyScore', 'summary', 'findings'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Legal Redline Error', error, 'Legal redline review failed');
    }
  });

  // 8. AI 1-Click Word Document -> PowerPoint Slide Deck Endpoint
  app.post('/api/ai/word-to-slides', async (req, res) => {
    try {
      const { title = 'Bài thuyết trình', content = '', slideCount = 6, language = 'vi', theme = 'navy' } = req.body ?? {};
      const plain = String(content).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!plain || plain.length < 20) {
        return res.status(400).json({ error: 'Nội dung Word quá ngắn để chuyển sang Slide PowerPoint.' });
      }
      const count = Math.min(8, Math.max(4, Number(slideCount) || 6));
      const ai = getGeminiClient();
      const langText =
        language === 'en'
          ? 'Summarize and structure all slides in sharp executive English.'
          : 'Tóm tắt và cấu trúc toàn bộ bài thuyết trình bằng tiếng Việt súc tích, chuyên nghiệp, giữ nguyên số liệu chính từ văn bản Word.';

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Tiêu đề văn bản gốc: "${String(title).slice(0, 200)}"\nSố slide cần tạo: ${count}\nPhong cách: ${theme}\n\nNội dung tài liệu Word:\n${plain.slice(0, 18000)}`,
        config: {
          systemInstruction: `Bạn là Giám đốc thiết kế thuyết trình của VinaOffice AI. ${langText} Hãy chuyển hóa tài liệu Word trên thành đúng ${count} slide PowerPoint hấp dẫn: slide 1 là "title", các slide sau phối hợp đa dạng "bullets", "two-column", "kpi", "quote". Mỗi bullet dưới 18 từ, kèm speakerNotes chi tiết để người thuyết trình đọc.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deckTitle: { type: Type.STRING },
              slides: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    layout: { type: Type.STRING, enum: ['title', 'bullets', 'two-column', 'kpi', 'quote'] },
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                    rightColumnTitle: { type: Type.STRING },
                    rightColumnBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                    kpiValue: { type: Type.STRING },
                    kpiLabel: { type: Type.STRING },
                    speakerNotes: { type: Type.STRING },
                  },
                  required: ['layout', 'title', 'bullets', 'speakerNotes'],
                },
              },
            },
            required: ['deckTitle', 'slides'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Word-to-Slides Error', error, 'Word to Slides conversion failed');
    }
  });

  // 9. AI Excel Formula Copilot & Natural Language Query Endpoint
  app.post('/api/ai/excel-copilot', async (req, res) => {
    try {
      const { question = '', activeCell = 'B10', sheetName = 'Sheet1', tablePreview = '', namedRanges = {}, language = 'vi' } = req.body ?? {};
      if (!String(question).trim()) {
        return res.status(400).json({ error: 'Vui lòng nhập câu hỏi hoặc yêu cầu viết công thức.' });
      }
      const ai = getGeminiClient();
      const langText =
        language === 'en'
          ? 'Answer concisely in English.'
          : 'Trả lời ngắn gọn, dễ hiểu bằng tiếng Việt.';

      const namedSummary = Object.entries(namedRanges || {})
        .map(([k, v]) => `${k}=${v}`)
        .join(', ');

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Sheet: ${sheetName} | Ô đang chọn: ${activeCell}\n${namedSummary ? `Vùng đặt tên (Named Ranges): ${namedSummary}\n` : ''}Yêu cầu người dùng: ${String(question).slice(0, 1500)}\n\nDữ liệu bảng (tọa độ ô -> giá trị):\n${String(tablePreview).slice(0, 16000)}`,
        config: {
          systemInstruction: `Bạn là AI Formula Copilot của VinaOffice Excel. ${langText} Hãy trả lời trực tiếp câu hỏi phân tích dữ liệu (answer) VÀ tạo 1 công thức Excel chính xác bắt đầu bằng dấu "=" (formula) có thể chèn ngay vào ô. Chỉ dùng các hàm được hỗ trợ: SUM, AVERAGE, MEDIAN, MIN, MAX, COUNT, COUNTA, IF, IFERROR, SUMIF, COUNTIF, AVERAGEIF, SUMIFS, COUNTIFS, AVERAGEIFS, VLOOKUP, XLOOKUP, INDEX, MATCH, RANK, ROUND, PMT, FV, PV, NPV, IRR, DOCSO, THUETNCN, CONVERT, VND2USD, USD2VND, TEXTJOIN, UNIQUE, FILTER, EOMONTH, DATEDIF, CONCAT, LEFT, RIGHT, MID, UPPER, LOWER.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              formula: { type: Type.STRING },
              recommendedCell: { type: Type.STRING },
              explanation: { type: Type.STRING },
            },
            required: ['answer', 'formula', 'recommendedCell', 'explanation'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Excel Copilot Error', error, 'Excel Formula Copilot failed');
    }
  });

  // 10. Word 365 AI Copilot Suite (NĐ 30/2020 Formatter, Executive Summary Box, Contract Inline Comment Audit)
  app.post('/api/ai/word-copilot', async (req, res) => {
    try {
      const { mode = 'executive_summary', title = '', content = '', language = 'vi' } = req.body ?? {};
      const plain = String(content).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!plain || plain.length < 15) {
        return res.status(400).json({ error: 'Nội dung văn bản quá ngắn để AI xử lý.' });
      }
      const ai = getGeminiClient();

      if (mode === 'nd30') {
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Tiêu đề: ${String(title).slice(0, 200)}\n\nNội dung gốc cần chuẩn hóa theo Nghị định 30/2020/NĐ-CP:\n${plain.slice(0, 18000)}`,
          config: {
            systemInstruction: `Bạn là Chuyên gia Văn thư - Lưu trữ của VinaOffice AI. Hãy định dạng lại toàn bộ văn bản sau thành HTML sạch, đúng thể thức Nghị định 30/2020/NĐ-CP của Chính phủ Việt Nam gồm: bảng 2 cột không viền trên cùng (bên trái: TÊN CƠ QUAN CHỦ QUẢN / TÊN ĐƠN VỊ + Số ký hiệu; bên phải: CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM / Độc lập - Tự do - Hạnh phúc / Địa danh, ngày... tháng... năm...), Tên loại văn bản in hoa đậm căn giữa, Trích yếu nội dung, các Căn cứ in nghiêng, nội dung các Điều/Mục rõ ràng, và bảng 2 cột không viền cuối trang (Nơi nhận bên trái, Chức vụ & Ký tên bên phải). Trả về JSON { "html": "...", "notes": ["..."] }.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                html: { type: Type.STRING },
                notes: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['html', 'notes'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        return res.json(JSON.parse((response.text || '{}').trim()));
      }

      if (mode === 'contract_comments') {
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Văn bản hợp đồng / pháp lý cần gắn bình luận cảnh báo bên lề:\n${plain.slice(0, 18000)}`,
          config: {
            systemInstruction: `Bạn là Luật sư rà soát hợp đồng của VinaOffice AI. Hãy đọc văn bản và phát hiện 3 đến 6 điểm rủi ro pháp lý, điều khoản thiếu sót (ngày hiệu lực, điều khoản phạt vi phạm, chấm dứt, bảo mật, thanh toán, mâu thuẫn số liệu). Mỗi phát hiện phải có: quote (trích đúng 1 cụm từ 3–12 từ CÓ THẬT trong văn bản gốc để gắn highlight), severity ("Cao" | "Trung bình" | "Thấp"), comment (giải thích rủi ro ngắn gọn + đề xuất câu sửa chuẩn pháp lý bằng ${language === 'en' ? 'English' : 'tiếng Việt'}).`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overview: { type: Type.STRING },
                annotations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      quote: { type: Type.STRING },
                      severity: { type: Type.STRING },
                      comment: { type: Type.STRING },
                    },
                    required: ['quote', 'severity', 'comment'],
                  },
                },
              },
              required: ['overview', 'annotations'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        return res.json(JSON.parse((response.text || '{}').trim()));
      }

      // Default: executive_summary
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Tiêu đề: ${String(title).slice(0, 200)}\n\nNội dung tài liệu cần tóm tắt điều hành:\n${plain.slice(0, 18000)}`,
        config: {
          systemInstruction: `Bạn là Trợ lý Ban Giám đốc (Executive Copilot). Hãy tóm tắt tài liệu thành 1 tiêu đề hộp tóm tắt, 1 câu kết luận cốt lõi (headline), và đúng 5 gạch đầu dòng súc tích (bullets) nêu rõ số liệu, quyết định và hành động cần làm bằng ${language === 'en' ? 'English' : 'tiếng Việt'}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              boxTitle: { type: Type.STRING },
              headline: { type: Type.STRING },
              bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['boxTitle', 'headline', 'bullets'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      return res.json(JSON.parse((response.text || '{}').trim()));
    } catch (error) {
      sendAiError(res, 'AI Word Copilot Error', error, 'Word 365 AI Copilot failed');
    }
  });

  // 10. Microsoft Word Proofing Suite (Spelling & Grammar, Thesaurus, Quick Translate)
  app.post('/api/ai/word-proofing', async (req, res) => {
    try {
      const { mode = 'proofing', text = '', targetLang = 'en', language = 'vi' } = req.body ?? {};
      const ai = getGeminiClient();
      const plain = String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!plain) {
        return res.status(400).json({ error: 'Vui lòng nhập hoặc chọn đoạn văn bản trước khi kiểm tra.' });
      }

      if (mode === 'thesaurus') {
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Từ hoặc cụm từ cần tra Từ điển đồng nghĩa (Thesaurus): "${plain.slice(0, 120)}"`,
          config: {
            systemInstruction: `Bạn là Từ điển Đồng nghĩa chuẩn học thuật & văn phòng (Việt - Anh). Hãy trả về: word (từ gốc), synonyms (6–10 từ đồng nghĩa phổ biến), formalAlternatives (4–6 cách diễn đạt trang trọng dùng trong công văn / hợp đồng), antonyms (3–5 từ trái nghĩa), và example (1 câu ví dụ chuẩn văn phòng). Phản hồi bằng ngôn ngữ của từ đầu vào (${language === 'en' ? 'English' : 'Tiếng Việt'}).`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
                formalAlternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
                antonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
                example: { type: Type.STRING },
              },
              required: ['word', 'synonyms', 'formalAlternatives', 'antonyms', 'example'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        return res.json(JSON.parse((response.text || '{}').trim()));
      }

      if (mode === 'translate') {
        const langMap: Record<string, string> = {
          vi: 'Tiếng Việt tự nhiên, chuẩn hành chính văn phòng',
          en: 'Natural, professional business English',
          ja: 'Polite business Japanese (Keigo)',
          ko: 'Polite business Korean',
          zh: 'Professional Simplified Chinese',
          fr: 'Professional business French',
        };
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Dịch chính xác đoạn văn sau sang ${langMap[targetLang] || targetLang}:\n\n${plain.slice(0, 12000)}`,
          config: {
            systemInstruction: 'Bạn là biên dịch viên chuyên nghiệp trong Microsoft Word. Chỉ trả về đúng bản dịch hoàn chỉnh, giữ đúng ngữ cảnh và định dạng câu, không thêm lời bình.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        return res.json({ translatedText: (response.text || '').trim() });
      }

      // Default: Spelling & Grammar Proofing
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Kiểm tra lỗi chính tả, dấu câu, ngữ pháp và cách diễn đạt văn phòng của đoạn văn bản sau:\n\n${plain.slice(0, 14000)}`,
        config: {
          systemInstruction: `Bạn là bộ kiểm tra Chính tả & Ngữ pháp (Editor / Spelling & Grammar) chuẩn Microsoft Word cho tiếng Việt và tiếng Anh. Hãy tìm các lỗi chính tả (typo, sai dấu hỏi/ngã, sai phụ âm đầu), lỗi lặp từ, lỗi ngữ pháp hoặc câu rườm rà. Mỗi lỗi phải có: wrong (trích đúng cụm từ bị sai CÓ THẬT trong văn bản gốc), suggestion (cụm từ sửa đúng), reason (giải thích ngắn gọn 1 câu), category ("Chính tả" | "Ngữ pháp" | "Văn phong"). Nếu văn bản đã rất sạch, trả về mảng issues rỗng và lời khen trong summary.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              score: { type: Type.NUMBER },
              issues: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    wrong: { type: Type.STRING },
                    suggestion: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    category: { type: Type.STRING },
                  },
                  required: ['wrong', 'suggestion', 'reason', 'category'],
                },
              },
            },
            required: ['summary', 'score', 'issues'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      return res.json(JSON.parse((response.text || '{}').trim()));
    } catch (error) {
      sendAiError(res, 'AI Word Proofing Error', error, 'Word Proofing failed');
    }
  });

  // 11. AI OCR Image / Scanned PDF -> Clean Editable Word HTML Endpoint
  app.post('/api/ai/ocr-extract', async (req, res) => {
    try {
      const { base64Data = '', mimeType = 'image/png', mode = 'preserve_layout', language = 'vi' } = req.body ?? {};
      const cleaned = String(base64Data).replace(/^data:[^;]+;base64,/, '').trim();
      if (!cleaned) {
        return res.status(400).json({ error: 'Vui lòng chọn tệp ảnh hoặc PDF scan để trích xuất.' });
      }
      const ai = getGeminiClient();
      const modeHint =
        mode === 'table_only'
          ? 'Trích xuất toàn bộ bảng biểu trong ảnh/PDF thành thẻ <table> HTML chuẩn xác từng hàng/cột.'
          : mode === 'plain_text'
          ? 'Trích xuất văn bản thuần sạch đẹp, mỗi đoạn bọc trong thẻ <p>.'
          : 'Trích xuất chính xác toàn bộ nội dung văn bản, giữ nguyên tiêu đề (<h1>/<h2>), đoạn văn (<p>), danh sách (<ul>/<ol>) và bảng biểu (<table>) bằng HTML sạch để chèn thẳng vào Microsoft Word.';

      const prompt =
        language === 'en'
          ? `Perform high-accuracy OCR on this uploaded document/image. ${modeHint} Return ONLY valid inner HTML (no <html>, <body>, or markdown code fences).`
          : `Hãy thực hiện nhận dạng chữ quang học (OCR) chính xác tuyệt đối cho tệp ảnh/PDF đính kèm (giữ chuẩn dấu tiếng Việt, số liệu, ngày tháng, bảng biểu). ${modeHint} Chỉ trả về đúng đoạn HTML sạch bên trong (không bọc markdown \`\`\`html, không có thẻ <html> hay <body>).`;

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType),
                data: cleaned,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const raw = (response.text || '')
        .trim()
        .replace(/^```html?\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      res.json({ html: raw || '<p></p>' });
    } catch (error) {
      sendAiError(res, 'AI OCR Extract Error', error, 'OCR extraction failed');
    }
  });

  // 12. Multi-Language Natural Text-to-Speech (Gemini Studio TTS + Instant Native Cloud MP3 Fallback)
  let geminiTtsCooldownUntil = 0;

  const mapLangToCloudTts = (langCode: string): string => {
    const lc = String(langCode || 'vi-VN').toLowerCase().replace('_', '-');
    if (lc.startsWith('vi')) return 'vi';
    if (lc.startsWith('en')) return 'en';
    if (lc.startsWith('ja')) return 'ja';
    if (lc.startsWith('ko')) return 'ko';
    if (lc.startsWith('zh')) return 'zh-CN';
    if (lc.startsWith('fr')) return 'fr';
    if (lc.startsWith('de')) return 'de';
    if (lc.startsWith('es')) return 'es';
    if (lc.startsWith('th')) return 'th';
    if (lc.startsWith('ru')) return 'ru';
    return 'vi';
  };

  const splitForCloudTts = (input: string, maxLen = 175): string[] => {
    const clean = input.replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const parts: string[] = [];
    let remaining = clean;
    while (remaining.length > maxLen) {
      let cut = remaining.lastIndexOf('. ', maxLen);
      if (cut < 40) cut = remaining.lastIndexOf(', ', maxLen);
      if (cut < 40) cut = remaining.lastIndexOf(' ', maxLen);
      if (cut < 20) cut = maxLen;
      parts.push(remaining.slice(0, cut + 1).trim());
      remaining = remaining.slice(cut + 1).trim();
    }
    if (remaining) parts.push(remaining);
    return parts;
  };

  const fetchNativeCloudTtsMp3Buffer = async (text: string, langCode: string): Promise<Buffer | null> => {
    try {
      const tl = mapLangToCloudTts(langCode);
      const segments = splitForCloudTts(text, 175);
      const buffers: Buffer[] = [];
      for (const seg of segments) {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(
          tl
        )}&q=${encodeURIComponent(seg)}`;
        const resp = await fetch(url, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Referer: 'https://translate.google.com/',
          },
        });
        if (!resp.ok) {
          return null;
        }
        const arrBuf = await resp.arrayBuffer();
        if (arrBuf.byteLength > 0) {
          buffers.push(Buffer.from(arrBuf));
        }
      }
      if (buffers.length === 0) return null;
      return Buffer.concat(buffers);
    } catch {
      return null;
    }
  };

  const synthesizeSpeechBuffer = async (
    cleanedText: string,
    langCode: string,
    voiceName: string,
    styleHint: string
  ): Promise<{ buffer: Buffer; mimeType: string; engine: 'gemini_studio' | 'cloud_native' } | null> => {
    // Attempt 1: Gemini 3.8 Studio Neural TTS (skip if recently returned 403/503/400/429 to avoid latency & stderr noise)
    if (Date.now() > geminiTtsCooldownUntil) {
      try {
        const ttsAi = getTtsGeminiClient();
        const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
        const safeVoice = allowedVoices.has(voiceName) ? voiceName : 'Kore';
        const style =
          styleHint.trim() ||
          (langCode.toLowerCase().startsWith('vi')
            ? 'Read smoothly and naturally in native Vietnamese with accurate tones.'
            : `Read clearly and naturally in native ${langCode} pronunciation.`);

        const response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleanedText,
                  speechMetadata: {
                    style,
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
        if (base64Audio) {
          return {
            buffer: Buffer.from(base64Audio, 'base64'),
            mimeType: 'audio/wav',
            engine: 'gemini_studio',
          };
        }
      } catch (studioErr) {
        const status = getHttpStatus(studioErr);
        // Back off cleanly when Gemini Studio TTS requires paid tier or is unavailable;
        // fallback to native Cloud TTS below handles playback seamlessly without raising runtime errors.
        geminiTtsCooldownUntil = Date.now() + (status === 403 || status === 503 ? 30 * 60_000 : 5 * 60_000);
      }
    }

    // Attempt 2: Guaranteed Native Cloud MP3 TTS (exact Vietnamese, English, Japanese, Korean, etc.)
    const fallbackBuf = await fetchNativeCloudTtsMp3Buffer(cleanedText, langCode);
    if (fallbackBuf) {
      return {
        buffer: fallbackBuf,
        mimeType: 'audio/mpeg',
        engine: 'cloud_native',
      };
    }
    return null;
  };

  // Direct binary audio stream endpoint — ideal for synchronous HTMLAudioElement.play() on iOS Safari & mobile WebView!
  app.get('/api/ai/tts-stream', async (req, res) => {
    try {
      const cleanedText = String(req.query.text || '').trim().slice(0, 600);
      const langCode = String(req.query.lang || 'vi-VN').trim();
      const voiceName = String(req.query.voice || 'Kore').trim();
      const styleHint = String(req.query.style || '').trim();
      if (!cleanedText) {
        return res.status(400).send('Missing text');
      }
      const result = await synthesizeSpeechBuffer(cleanedText, langCode, voiceName, styleHint);
      if (!result) {
        return res.status(502).send('TTS unavailable');
      }
      res.setHeader('Content-Type', result.mimeType);
      res.setHeader('Content-Length', String(result.buffer.length));
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=600');
      res.setHeader('X-TTS-Engine', result.engine);
      return res.status(200).send(result.buffer);
    } catch (error) {
      console.error('AI TTS Stream Error:', error);
      return res.status(500).send('TTS stream failed');
    }
  });

  app.post('/api/ai/tts', async (req, res) => {
    try {
      const { text = '', langCode = 'vi-VN', styleHint = '', voiceName = 'Kore' } = req.body ?? {};
      const cleanedText = String(text).trim().slice(0, 1000);
      if (!cleanedText) {
        return res.status(400).json({ error: 'Nội dung cần đọc đang trống.' });
      }
      const result = await synthesizeSpeechBuffer(
        cleanedText,
        String(langCode),
        String(voiceName),
        String(styleHint || '')
      );
      if (!result) {
        return res.status(502).json({ error: 'Không thể tạo âm thanh đọc lúc này.' });
      }
      return res.json({
        audioBase64: result.buffer.toString('base64'),
        mimeType: result.mimeType,
        engine: result.engine,
      });
    } catch (error) {
      sendAiError(res, 'AI TTS Error', error, 'Text-to-speech generation failed');
    }
  });

  // 13. AI Meeting Minutes & Action Items Extractor (Audio or Transcript -> Word + Excel)
  app.post('/api/ai/meeting-minutes', async (req, res) => {
    try {
      const { audioBase64, mimeType = 'audio/webm', transcript = '', language = 'vi' } = req.body ?? {};
      let workingTranscript = String(transcript || '').trim();

      if (!workingTranscript && audioBase64 && typeof audioBase64 === 'string') {
        const cleanedBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
        const rawMime = String(mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
        const safeMime =
          rawMime === 'video/mp4' || rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a' || rawMime === 'audio/mp4'
            ? 'audio/mp4'
            : rawMime.startsWith('audio/')
            ? rawMime
            : 'audio/webm';
        const trPrompt =
          language === 'en'
            ? 'Transcribe this meeting audio accurately with speaker separation when possible.'
            : 'Chép lại chính xác toàn bộ nội dung cuộc họp này bằng tiếng Việt chuẩn dấu câu, tách đoạn theo ý chính.';
        try {
          const betaAi = getTtsGeminiClient();
          const trResp = await betaAi.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [
                { inlineData: { mimeType: safeMime, data: cleanedBase64 } },
                { text: trPrompt },
              ],
            },
          });
          workingTranscript = (trResp.text || '').trim();
        } catch (err) {
          const st = getHttpStatus(err);
          if (st === 404 || st === 400) {
            const ai = getGeminiClient();
            const fbResp = await ai.models.generateContent({
              model: MODEL,
              contents: {
                parts: [
                  { inlineData: { mimeType: safeMime, data: cleanedBase64 } },
                  { text: trPrompt },
                ],
              },
              config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
            });
            workingTranscript = (fbResp.text || '').trim();
          } else {
            throw err;
          }
        }
      }

      if (!workingTranscript) {
        return res.status(400).json({ error: 'Vui lòng ghi âm hoặc nhập nội dung cuộc họp.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `${
          language === 'en'
            ? 'Analyze this meeting transcript and return structured meeting minutes in English.'
            : 'Phân tích nội dung cuộc họp dưới đây và tạo biên bản họp chuyên nghiệp bằng tiếng Việt kèm danh sách đầu việc (Action Items) có hạn chót rõ ràng (định dạng DD/MM/YYYY nếu có).'
        }\n\nNội dung cuộc họp:\n${workingTranscript.slice(0, 12000)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              decisions: { type: Type.ARRAY, items: { type: Type.STRING } },
              actionItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    task: { type: Type.STRING },
                    owner: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    priority: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        transcript: workingTranscript,
        title: parsed.title || 'Biên bản họp tự động',
        summary: parsed.summary || '',
        decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
        actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
      });
    } catch (error) {
      sendAiError(res, 'AI Meeting Minutes Error', error, 'Không thể tổng hợp biên bản họp lúc này.');
    }
  });

  // 14. AI Batch Invoice OCR (Multiple Receipts/Invoices -> Accounting Ledger Rows)
  app.post('/api/ai/batch-invoice-ocr', async (req, res) => {
    try {
      const { images = [] } = req.body ?? {};
      if (!Array.isArray(images) || images.length === 0) {
        return res.status(400).json({ error: 'Chưa chọn ảnh hóa đơn nào để quét.' });
      }
      const ai = getGeminiClient();
      const batch = images.slice(0, 10);
      const items: {
        fileName: string;
        date: string;
        invoiceNo: string;
        vendor: string;
        taxId: string;
        subtotal: number;
        vat: number;
        total: number;
        category: string;
      }[] = [];

      for (const img of batch) {
        const cleaned = String(img.base64 || '').replace(/^data:[^;]+;base64,/, '').trim();
        if (!cleaned) continue;
        const mimeType = String(img.mimeType || 'image/jpeg').split(';')[0].trim();
        const resp = await ai.models.generateContent({
          model: MODEL,
          contents: {
            parts: [
              { inlineData: { mimeType, data: cleaned } },
              {
                text: 'Trích xuất thông tin hóa đơn/chứng từ Việt Nam này ra JSON chuẩn kế toán: ngày (DD/MM/YYYY), số hóa đơn, tên nhà cung cấp, mã số thuế, tiền trước thuế (số nguyên VNĐ), tiền VAT (số nguyên VNĐ), tổng thanh toán (số nguyên VNĐ), và phân loại chi phí.',
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                date: { type: Type.STRING },
                invoiceNo: { type: Type.STRING },
                vendor: { type: Type.STRING },
                taxId: { type: Type.STRING },
                subtotal: { type: Type.NUMBER },
                vat: { type: Type.NUMBER },
                total: { type: Type.NUMBER },
                category: { type: Type.STRING },
              },
            },
          },
        });
        const row = JSON.parse((resp.text || '{}').trim());
        const total = Number(row.total) || Number(row.subtotal || 0) + Number(row.vat || 0);
        items.push({
          fileName: String(img.name || 'HoaDon.jpg'),
          date: String(row.date || ''),
          invoiceNo: String(row.invoiceNo || ''),
          vendor: String(row.vendor || 'Nhà cung cấp'),
          taxId: String(row.taxId || ''),
          subtotal: Number(row.subtotal) || total,
          vat: Number(row.vat) || 0,
          total,
          category: String(row.category || 'Chi phí vận hành'),
        });
      }

      return res.json({ items });
    } catch (error) {
      sendAiError(res, 'AI Batch Invoice OCR Error', error, 'Quét hóa đơn hàng loạt thất bại.');
    }
  });

  // 15. AI Cross-App Excel -> Executive Word Analysis Narrative
  app.post('/api/ai/excel-to-doc', async (req, res) => {
    try {
      const { docTitle = 'Bảng tính', sheetName = 'Sheet1', headers = [], rows = [], language = 'vi' } = req.body ?? {};
      const ai = getGeminiClient();
      const preview = [
        Array.isArray(headers) ? headers.join(' | ') : '',
        ...(Array.isArray(rows) ? rows.slice(0, 20).map((r: string[]) => (Array.isArray(r) ? r.join(' | ') : '')) : []),
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `${
          language === 'en'
            ? 'Write a concise executive analysis HTML snippet (<h2>, <ul>, <li>, <p>, <strong> only, no markdown fences) analyzing this spreadsheet data and giving 3 actionable recommendations.'
            : 'Viết đoạn phân tích điều hành súc tích bằng tiếng Việt dạng HTML sạch (chỉ dùng <h2>, <ul>, <li>, <p>, <strong>, không bọc markdown) đánh giá bảng số liệu dưới đây và nêu 3 khuyến nghị hành động cụ thể.'
        }\n\nTài liệu: ${docTitle} (Sheet: ${sheetName})\n${preview.slice(0, 6000)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const html = (response.text || '')
        .trim()
        .replace(/^```html?\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      return res.json({ analysisHtml: html });
    } catch (error) {
      sendAiError(res, 'AI Excel-to-Doc Error', error, 'Không thể phân tích dữ liệu bảng tính lúc này.');
    }
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`VinaOffice AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VinaOffice AI server:', err);
  process.exit(1);
});
