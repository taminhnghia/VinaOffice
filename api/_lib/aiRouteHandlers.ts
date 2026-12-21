import {
  buildCorsHeaders,
  checkDistributedRateLimit,
  emitSecurityAudit,
  getDistributedLimitStatus,
  parseBearerToken,
  verifyFirebaseIdToken,
} from './auth.ts';
import {
  AI_MODEL_REGISTRY,
  getAiGatewayStatus,
  getRecentAiCostSummary,
  runStructuredAiInteraction,
  type AiTaskTier,
} from './aiGateway.ts';
import {
  ALLOWED_MEDIA_MIME_EXT,
  createSignedStorageToken,
  getStorageReadiness,
  putObjectViaAdapter,
} from './storageAdapter.ts';
import {
  enqueueIdempotentErpEvent,
  getNexoErpStatus,
  verifyNexoWebhookSignature,
  type ErpEventType,
} from './nexoErpGateway.ts';

export type RouteAuthPolicy = 'require_auth' | 'optional_auth' | 'public' | 'hmac_webhook';

export interface AiRouteDefinition {
  route: string; // relative path without leading /api/, e.g., 'ai/word'
  method: 'GET' | 'POST';
  authPolicy: RouteAuthPolicy;
  tier: AiTaskTier;
  rateLimitPerMin: number;
  timeoutMs: number;
  requiredField?: string;
  systemGoalVi: string;
  fallbackSummaryVi: string;
  hasDedicatedFile?: boolean;
}

/**
 * Single source of truth for all 35 /api/ai/* routes (28 dispatched + 7 dedicated serverless files).
 */
export const ALL_AI_ROUTE_DEFINITIONS: readonly AiRouteDefinition[] = [
  // 7 dedicated existing Vercel serverless files
  { route: 'ai/bilingual-contract', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Đối chiếu hợp đồng song ngữ Anh–Việt', fallbackSummaryVi: 'Cần GEMINI_API_KEY để đối chiếu song ngữ nâng cao.', hasDedicatedFile: true },
  { route: 'ai/knowledge', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 30, timeoutMs: 22_000, systemGoalVi: 'Hỏi đáp kho tri thức có kiểm chứng trích dẫn', fallbackSummaryVi: 'Trả về trích dẫn khớp từ khóa cục bộ.', hasDedicatedFile: true },
  { route: 'ai/phone-scan', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 25, timeoutMs: 20_000, systemGoalVi: 'Nhận dạng tài liệu chụp từ điện thoại', fallbackSummaryVi: 'Gợi ý dùng OCR cục bộ Tesseract trong trình duyệt.', hasDedicatedFile: true },
  { route: 'ai/status', method: 'GET', authPolicy: 'public', tier: 'fast', rateLimitPerMin: 120, timeoutMs: 5_000, systemGoalVi: 'Kiểm tra trạng thái AI Gateway và route parity', fallbackSummaryVi: 'Luôn sẵn sàng.', hasDedicatedFile: true },
  { route: 'ai/transcribe', method: 'POST', authPolicy: 'optional_auth', tier: 'audio', rateLimitPerMin: 15, timeoutMs: 30_000, systemGoalVi: 'Chuyển giọng nói thành văn bản', fallbackSummaryVi: 'Dùng Web Speech API trình duyệt khi chưa có API key.', hasDedicatedFile: true },
  { route: 'ai/tts', method: 'POST', authPolicy: 'optional_auth', tier: 'tts', rateLimitPerMin: 30, timeoutMs: 20_000, systemGoalVi: 'Đọc văn bản tiếng Việt thành giọng nói', fallbackSummaryVi: 'Dùng SpeechSynthesis cục bộ trên thiết bị.', hasDedicatedFile: true },
  { route: 'ai/tts-stream', method: 'GET', authPolicy: 'optional_auth', tier: 'tts', rateLimitPerMin: 30, timeoutMs: 25_000, systemGoalVi: 'Luồng âm thanh đọc văn bản TTS', fallbackSummaryVi: 'Dùng SpeechSynthesis cục bộ trên thiết bị.', hasDedicatedFile: true },

  // 28 newly unified serverless routes via api/ai/dispatch.ts
  { route: 'ai/word', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 30, timeoutMs: 22_000, requiredField: 'prompt', systemGoalVi: 'Soạn thảo & biên tập văn bản VinaDoc', fallbackSummaryVi: 'Đã tạo dàn ý văn bản mẫu cục bộ để bạn chỉnh sửa ngay.' },
  { route: 'ai/word-copilot', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 40, timeoutMs: 18_000, systemGoalVi: 'Trợ lý ngữ cảnh VinaDoc Copilot', fallbackSummaryVi: 'Đã tạo bản nháp gợi ý cục bộ; kiểm tra lại trước khi áp dụng.' },
  { route: 'ai/word-proofing', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 35, timeoutMs: 18_000, requiredField: 'text', systemGoalVi: 'Rà soát chính tả & văn phong tiếng Việt', fallbackSummaryVi: 'Đã kiểm tra khoảng trắng kép và chuẩn dấu câu cơ bản cục bộ.' },
  { route: 'ai/word-redline', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 22_000, systemGoalVi: 'Đánh dấu sửa đổi & gợi ý điều khoản Redline', fallbackSummaryVi: 'Chưa cấu hình AI — vui lòng bật so sánh phiên bản cục bộ.' },
  { route: 'ai/word-to-slides', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Chuyển tài liệu Word sang dàn ý VinaSlide', fallbackSummaryVi: 'Đã tách cấu trúc tiêu đề/đoạn văn thành slide cục bộ.' },
  { route: 'ai/excel', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 30, timeoutMs: 20_000, systemGoalVi: 'Hỗ trợ phân tích bảng tính VinaSheet', fallbackSummaryVi: 'Đã tạo gợi ý cấu trúc bảng/công thức cơ bản cục bộ.' },
  { route: 'ai/excel-copilot', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 40, timeoutMs: 18_000, systemGoalVi: 'Trợ lý công thức & làm sạch VinaSheet', fallbackSummaryVi: 'Gợi ý sử dụng hàm SUM, AVERAGE, IF, XLOOKUP hoặc bộ kiểm lỗi cục bộ.' },
  { route: 'ai/excel-ocr', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Trích xuất bảng tính từ ảnh chụp', fallbackSummaryVi: 'Sử dụng Tesseract OCR cục bộ trong trình duyệt khi chưa cấu hình AI.' },
  { route: 'ai/excel-to-doc', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 22_000, systemGoalVi: 'Sinh báo cáo văn bản từ dữ liệu VinaSheet', fallbackSummaryVi: 'Đã tạo khung báo cáo tóm tắt số liệu cục bộ.' },
  { route: 'ai/slides', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 25, timeoutMs: 25_000, systemGoalVi: 'Tạo cấu trúc bài thuyết trình VinaSlide', fallbackSummaryVi: 'Đã dựng khung slide chuẩn gồm Mở đầu, Nội dung chính, Kết luận.' },
  { route: 'ai/doc-to-slides', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Chuyển đổi tài liệu bất kỳ sang VinaSlide', fallbackSummaryVi: 'Đã tách nội dung thành các slide ngắn gọn theo đoạn.' },
  { route: 'ai/meeting-minutes', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 25, timeoutMs: 25_000, systemGoalVi: 'Tạo biên bản cuộc họp & đầu việc', fallbackSummaryVi: 'Đã trích xuất khung biên bản và các câu chứa động từ hành động cục bộ.' },
  { route: 'ai/meeting-diarize', method: 'POST', authPolicy: 'optional_auth', tier: 'audio', rateLimitPerMin: 15, timeoutMs: 30_000, systemGoalVi: 'Phân tách người nói trong cuộc họp', fallbackSummaryVi: 'Cần GEMINI_API_KEY để phân tách người nói nâng cao.' },
  { route: 'ai/ocr-extract', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 25, timeoutMs: 25_000, systemGoalVi: 'Trích xuất văn bản OCR đa định dạng', fallbackSummaryVi: 'Khuyến nghị chuyển sang OCR cục bộ Tesseract.' },
  { route: 'ai/batch-invoice-ocr', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 15, timeoutMs: 30_000, systemGoalVi: 'Quét hóa đơn hàng loạt', fallbackSummaryVi: 'Chưa cấu hình AI — trả về trạng thái local_fallback an toàn.' },
  { route: 'ai/vat-invoice-scan', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Bóc tách hóa đơn GTGT/VAT Việt Nam', fallbackSummaryVi: 'Vui lòng nhập hoặc đối chiếu MST/số tiền thủ công khi chưa cấu hình AI.' },
  { route: 'ai/id-extract', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Trích xuất thông tin giấy tờ tùy thân CCCD/CMND', fallbackSummaryVi: 'Chưa cấu hình AI — không lưu trữ ảnh giấy tờ tùy thân lên server.' },
  { route: 'ai/legal-contract-audit', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 15, timeoutMs: 28_000, systemGoalVi: 'Rà soát rủi ro điều khoản hợp đồng', fallbackSummaryVi: 'Đã chạy kiểm tra từ khóa điều khoản bắt buộc (phạt, thanh toán, bảo mật, tranh chấp) — chỉ mang tính tham khảo.' },
  { route: 'ai/email-draft', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 35, timeoutMs: 18_000, systemGoalVi: 'Soạn thảo email công việc chuyên nghiệp', fallbackSummaryVi: 'Đã dựng khung email lịch sự gồm Lời chào, Nội dung chính và Chữ ký.' },
  { route: 'ai/study-assistant', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 30, timeoutMs: 22_000, systemGoalVi: 'Trợ lý học tập, giải thích bài giảng & tạo câu hỏi ôn tập', fallbackSummaryVi: 'Đã tạo dàn ý ôn tập cục bộ theo chủ đề đầu vào.' },
  { route: 'ai/voice-to-form', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 25, timeoutMs: 20_000, systemGoalVi: 'Chuyển lời nói thành dữ liệu biểu mẫu', fallbackSummaryVi: 'Đã tách các cặp trường dữ liệu cơ bản cục bộ.' },
  { route: 'ai/chat-to-action', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 35, timeoutMs: 18_000, systemGoalVi: 'Chuyển hội thoại VinaChat thành đầu việc VinaTask', fallbackSummaryVi: 'Đã trích xuất các dòng có mốc thời gian/từ khóa hành động cục bộ.' },
  { route: 'ai/weekly-to-monthly', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Tổng hợp báo cáo tuần thành báo cáo tháng', fallbackSummaryVi: 'Đã gộp nội dung các tuần theo mục Thành tựu, Vấn đề, Kế hoạch.' },
  { route: 'ai/support', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 40, timeoutMs: 18_000, systemGoalVi: 'Hỗ trợ sử dụng tính năng VinaOffice AI', fallbackSummaryVi: 'Trả về hướng dẫn nhanh cục bộ từ danh mục tính năng.' },
  { route: 'ai/apex/translate', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 35, timeoutMs: 22_000, requiredField: 'text', systemGoalVi: 'Dịch thuật văn bản chuyên ngành đa ngôn ngữ', fallbackSummaryVi: 'Chưa cấu hình GEMINI_API_KEY để dịch tự động chất lượng cao.' },
  { route: 'ai/apex/doc-qa', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 25, timeoutMs: 25_000, systemGoalVi: 'Hỏi đáp sâu trên nội dung tài liệu đang mở', fallbackSummaryVi: 'Đã tìm đoạn văn khớp từ khóa cục bộ trong tài liệu.' },
  { route: 'ai/apex/nl2formula', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 40, timeoutMs: 18_000, systemGoalVi: 'Chuyển mô tả tiếng Việt sang công thức VinaSheet', fallbackSummaryVi: 'Đã khớp mẫu công thức thông dụng (SUM/AVERAGE/IF/COUNTIF) cục bộ.' },
  { route: 'ai/apex/slide-apex', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Thiết kế & tối ưu nội dung VinaSlide Apex', fallbackSummaryVi: 'Đã tạo gợi ý bố cục slide & ghi chú diễn giả cục bộ.' },
];

export const DISPATCHED_AI_ROUTE_MAP = new Map<string, AiRouteDefinition>(
  ALL_AI_ROUTE_DEFINITIONS.filter((r) => !r.hasDedicatedFile).map((r) => [r.route, r])
);

function jsonResponse(body: unknown, status: number, origin: string | null, methods = 'GET, POST, OPTIONS'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(origin, methods),
    },
  });
}

function buildLocalFallbackPayload(def: AiRouteDefinition, body: Record<string, unknown>): Record<string, unknown> {
  const inputText = String(body.prompt || body.text || body.transcript || body.content || body.question || '').trim();
  const base = {
    ok: true,
    fallback: true,
    mode: 'local_fallback',
    route: `/api/${def.route}`,
    message: `${def.fallbackSummaryVi} (Chưa cấu hình GEMINI_API_KEY trên máy chủ.)`,
    model: 'local-heuristic',
  };

  if (def.route === 'ai/apex/nl2formula') {
    const lower = inputText.toLowerCase();
    let formula = '=SUM(A1:A10)';
    if (/trung bình|average|avg/.test(lower)) formula = '=AVERAGE(A1:A10)';
    else if (/đếm|count/.test(lower)) formula = '=COUNTIF(A1:A10, ">0")';
    else if (/nếu|if|lớn hơn/.test(lower)) formula = '=IF(A1>0, "Đạt", "Chưa đạt")';
    else if (/tối đa|lớn nhất|max/.test(lower)) formula = '=MAX(A1:A10)';
    else if (/nhỏ nhất|tối thiểu|min/.test(lower)) formula = '=MIN(A1:A10)';
    return { ...base, formula, explanation: 'Công thức gợi ý cục bộ theo từ khóa tiếng Việt.' };
  }

  if (def.route === 'ai/word-proofing') {
    const issues: Array<{ original: string; suggestion: string; reason: string }> = [];
    if (/  +/.test(inputText)) {
      issues.push({ original: '  ', suggestion: ' ', reason: 'Khoảng trắng thừa liên tiếp.' });
    }
    if (/\s+[.,;:!?]/.test(inputText)) {
      issues.push({ original: ' ,', suggestion: ',', reason: 'Không đặt khoảng trắng trước dấu câu.' });
    }
    return { ...base, issues, correctedText: inputText.replace(/  +/g, ' ').replace(/\s+([.,;:!?])/g, '$1') };
  }

  if (def.route === 'ai/legal-contract-audit') {
    const checks = [
      { clause: 'Thanh toán', found: /thanh toán|chuyển khoản|hạn trả/i.test(inputText) },
      { clause: 'Phạt vi phạm', found: /phạt|bồi thường|vi phạm/i.test(inputText) },
      { clause: 'Bảo mật (NDA)', found: /bảo mật|không tiết lộ|confidential/i.test(inputText) },
      { clause: 'Giải quyết tranh chấp', found: /tranh chấp|tòa án|trọng tài/i.test(inputText) },
      { clause: 'Chấm dứt hợp đồng', found: /chấm dứt|hủy bỏ|bất khả kháng/i.test(inputText) },
    ];
    const missing = checks.filter((c) => !c.found).map((c) => c.clause);
    return {
      ...base,
      riskLevel: missing.length >= 3 ? 'high' : missing.length >= 1 ? 'medium' : 'low',
      checks,
      missingClauses: missing,
      disclaimer: 'Kết quả quét từ khóa tự động chỉ mang tính tham khảo, không thay thế tư vấn pháp lý.',
    };
  }

  if (def.route === 'ai/chat-to-action' || def.route === 'ai/meeting-minutes') {
    const lines = inputText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 4);
    const actionItems = lines
      .filter((l) => /(cần|phải|giao|hoàn thành|gửi|deadline|hạn|todo|action)/i.test(l))
      .slice(0, 8)
      .map((title, idx) => ({ id: `local_${idx + 1}`, title, owner: '', dueDate: '', priority: 'medium' }));
    return { ...base, summary: lines.slice(0, 4).join(' '), actionItems, decisions: [] };
  }

  if (def.route === 'ai/slides' || def.route === 'ai/doc-to-slides' || def.route === 'ai/word-to-slides' || def.route === 'ai/apex/slide-apex') {
    const title = inputText.slice(0, 60) || 'Bài thuyết trình mới';
    return {
      ...base,
      slides: [
        { title, bullets: ['Tổng quan & mục tiêu chính', 'Thời gian thực hiện & người phụ trách'] },
        { title: 'Nội dung trọng tâm', bullets: ['Phân tích hiện trạng', 'Đề xuất giải pháp khả thi'] },
        { title: 'Kết luận & Hành động tiếp theo', bullets: ['Mốc tiến độ', 'Phân công nhân sự'] },
      ],
    };
  }

  if (def.route === 'ai/weekly-to-monthly') {
    return {
      ...base,
      title: 'Báo cáo tổng hợp tháng (Bản nháp cục bộ)',
      sections: [
        { heading: 'Kết quả nổi bật', content: inputText.slice(0, 400) || 'Bổ sung các đầu việc đã hoàn tất trong tháng.' },
        { heading: 'Vấn đề & Rủi ro', content: 'Rà soát các mốc trễ hạn và điểm nghẽn liên phòng ban.' },
        { heading: 'Kế hoạch tháng tới', content: 'Chốt OKR/KPI và phân bổ nguồn lực ưu tiên.' },
      ],
    };
  }

  return {
    ...base,
    text: inputText
      ? `[Bản nháp cục bộ] ${def.systemGoalVi}: ${inputText.slice(0, 320)}`
      : `[Bản nháp cục bộ] ${def.systemGoalVi}.`,
  };
}

export async function dispatchApiRoute(request: Request, rawRoute: string): Promise<Response> {
  const origin = request.headers.get('origin');
  const route = String(rawRoute || '').replace(/^\/+|\/+$/g, '').replace(/^api\//, '');

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(origin, 'GET, POST, OPTIONS') });
  }

  // ---- Non-AI Serverless Endpoints ----
  if (route === 'health') {
    return jsonResponse(
      {
        ok: true,
        runtime: 'vercel-serverless',
        service: 'vinaoffice-ai',
        ai: getAiGatewayStatus(),
        storage: getStorageReadiness(),
        rateLimit: getDistributedLimitStatus(),
        erp: getNexoErpStatus(),
        aiRoutesTotal: ALL_AI_ROUTE_DEFINITIONS.length,
        timestamp: new Date().toISOString(),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'storage/status') {
    return jsonResponse(getStorageReadiness(), 200, origin, 'GET, OPTIONS');
  }

  if (route === 'meet/ice-config') {
    const turnUrls = String(process.env.TURN_URLS || process.env.VITE_TURN_URLS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const iceServers: Array<Record<string, unknown>> = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ];
    if (turnUrls.length > 0 && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
      iceServers.push({
        urls: turnUrls,
        username: process.env.TURN_USERNAME,
        credential: process.env.TURN_CREDENTIAL,
      });
    }
    return jsonResponse(
      {
        ok: true,
        iceServers,
        turnConfigured: turnUrls.length > 0 && Boolean(process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL),
        transportMode: 'firestore_signaling_mesh',
        recommendedMaxMeshParticipants: 6,
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'storage/sign' && request.method === 'POST') {
    const token = parseBearerToken(request.headers.get('authorization'));
    if (!token) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: 'Cần đăng nhập để ký liên kết tệp.' }, 401, origin);
    const verified = await verifyFirebaseIdToken(token);
    if (!verified.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: `Token không hợp lệ: ${verified.reason}` }, 401, origin);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const key = String(body.key || '');
    const scope = body.scope === 'upload' || body.scope === 'share' ? body.scope : 'download';
    const ttlSec = Number(body.ttlSec) || 900;
    const signed = createSignedStorageToken({ key, actorUid: verified.user.uid, scope, ttlSec });
    if (!signed.ok) {
      return jsonResponse({ ok: false, code: signed.code, error: signed.message }, 503, origin);
    }
    return jsonResponse({ ok: true, token: signed.token, expSec: signed.expSec, scope, key }, 200, origin);
  }

  if (route === 'social/upload-media' && request.method === 'POST') {
    const token = parseBearerToken(request.headers.get('authorization'));
    let actorUid = 'anonymous';
    if (token) {
      const verified = await verifyFirebaseIdToken(token);
      if (!verified.ok) {
        return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: `Token không hợp lệ: ${verified.reason}` }, 401, origin);
      }
      actorUid = verified.user.uid;
    } else if (process.env.NODE_ENV === 'production' && process.env.REQUIRE_AUTH_FOR_UPLOAD !== 'false') {
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: 'Vui lòng đăng nhập để tải lên media.' }, 401, origin);
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const dataUrl = String(body.dataUrl || '');
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Định dạng dataUrl không hợp lệ.' }, 400, origin);
    const contentType = match[1].toLowerCase();
    const ext = ALLOWED_MEDIA_MIME_EXT[contentType];
    if (!ext) return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Loại tệp không được hỗ trợ.' }, 400, origin);
    const buffer = Buffer.from(match[2], 'base64');
    const fileKey = `vinabook/media/${actorUid}/${Date.now()}.${ext}`;
    const result = await putObjectViaAdapter({
      key: fileKey,
      buffer,
      contentType,
      ownerId: actorUid,
      visibility: 'public',
      expectedSha256: typeof body.sha256 === 'string' ? body.sha256 : undefined,
    });
    if (!result.ok) {
      const status = result.code === 'CONFIG_REQUIRED' ? 503 : result.code === 'QUOTA_EXCEEDED' ? 429 : 400;
      return jsonResponse(
        { ok: false, code: result.code, error: result.message, missingEnvVars: result.missingEnvVars },
        status,
        origin
      );
    }
    return jsonResponse(
      {
        ok: true,
        url: result.metadata.url,
        key: result.metadata.key,
        sha256: result.metadata.sha256,
        size: result.metadata.sizeBytes,
        storageProvider: result.metadata.provider,
        durable: result.metadata.durable,
      },
      200,
      origin
    );
  }

  if (route === 'webhooks/nexo-erp' && request.method === 'POST') {
    const rawBody = await request.text();
    const secret = String(process.env.NEXO_ERP_WEBHOOK_SECRET || '');
    const check = verifyNexoWebhookSignature({
      rawBody,
      timestampHeader: request.headers.get('x-nexo-timestamp'),
      signatureHeader: request.headers.get('x-nexo-signature'),
      secret,
    });
    if (!check.ok) {
      const status = check.reason === 'MISSING_SECRET' ? 503 : 401;
      emitSecurityAudit({
        action: 'erp.webhook',
        actorUid: 'nexo_erp',
        resource: 'webhooks/nexo-erp',
        outcome: 'deny',
        reason: check.reason,
      });
      return jsonResponse({ ok: false, code: status === 503 ? 'CONFIG_REQUIRED' : 'UNAUTHORIZED', error: check.reason }, status, origin);
    }
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Invalid JSON payload' }, 400, origin);
    }
    const eventId = String(parsed.eventId || '');
    const eventType = String(parsed.eventType || 'org.synced') as ErpEventType;
    const tenantId = String(parsed.tenantId || '');
    if (!eventId || !tenantId) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Missing eventId or tenantId' }, 400, origin);
    }
    const queued = enqueueIdempotentErpEvent({
      eventId,
      eventType,
      tenantId,
      occurredAt: Number(parsed.occurredAt) || Date.now(),
      payload: (parsed.payload as Record<string, unknown>) || {},
    });
    return jsonResponse({ ok: true, accepted: queued.accepted, status: queued.entry.status, eventId }, 200, origin);
  }

  // ---- Dispatched AI Routes (28 Express-parity routes) ----
  const def = DISPATCHED_AI_ROUTE_MAP.get(route);
  if (!def) {
    return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: `Không tìm thấy endpoint /api/${route}.` }, 404, origin);
  }
  if (request.method !== def.method) {
    return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: `Phương thức ${request.method} không được hỗ trợ.` }, 405, origin);
  }

  // Authentication verification
  let actorUid = 'guest';
  const token = parseBearerToken(request.headers.get('authorization'));
  if (token) {
    const verified = await verifyFirebaseIdToken(token);
    if (!verified.ok) {
      emitSecurityAudit({
        action: `ai.${route}`,
        actorUid: 'unknown',
        resource: route,
        outcome: 'deny',
        reason: verified.reason,
      });
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: `Phiên đăng nhập không hợp lệ (${verified.reason}).` }, 401, origin);
    }
    actorUid = verified.user.uid;
  } else if (def.authPolicy === 'require_auth') {
    return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: 'Vui lòng đăng nhập để sử dụng tính năng AI này.' }, 401, origin);
  }

  // Rate limiting (distributed adapter with transparent memory fallback)
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rl = await checkDistributedRateLimit(`ai:${route}:${actorUid !== 'guest' ? actorUid : ip}`, def.rateLimitPerMin, 60);
  if (!rl.allowed) {
    return jsonResponse({ ok: false, code: 'RATE_LIMITED', error: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít giây.' }, 429, origin);
  }

  // Payload validation
  const rawBodyText = await request.text();
  if (rawBodyText.length > 2 * 1024 * 1024) {
    return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Nội dung gửi lên vượt giới hạn 2MB.' }, 413, origin);
  }
  let body: Record<string, unknown> = {};
  if (rawBodyText.trim()) {
    try {
      body = JSON.parse(rawBodyText) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Dữ liệu JSON không hợp lệ.' }, 400, origin);
    }
  }
  if (def.requiredField && !String(body[def.requiredField] || '').trim()) {
    return jsonResponse(
      { ok: false, code: 'VALIDATION_ERROR', error: `Thiếu trường bắt buộc "${def.requiredField}".` },
      400,
      origin
    );
  }

  // Execute via Unified AI Gateway if configured; otherwise return honest deterministic local fallback
  if (!String(process.env.GEMINI_API_KEY || '').trim()) {
    return jsonResponse(buildLocalFallbackPayload(def, body), 200, origin);
  }

  const promptPayload = JSON.stringify(body).slice(0, 12_000);
  const prompt = [
    `Bạn là trợ lý chuyên nghiệp của VinaOffice AI thực hiện tác vụ: ${def.systemGoalVi}.`,
    'Chỉ trả về JSON hợp lệ (không kèm markdown fence). Ngôn ngữ mặc định là Tiếng Việt chuẩn.',
    `Dữ liệu đầu vào: ${promptPayload}`,
  ].join('\n');

  const result = await runStructuredAiInteraction<Record<string, unknown>>({
    actorUid,
    tier: def.tier,
    prompt,
    timeoutMs: def.timeoutMs,
    resource: route,
  });

  if (!result.ok) {
    if (result.code === 'QUOTA_EXCEEDED') {
      return jsonResponse({ ok: false, code: result.code, error: result.message }, 429, origin);
    }
    if (result.code === 'CONFIG_REQUIRED') {
      return jsonResponse(buildLocalFallbackPayload(def, body), 200, origin);
    }
    return jsonResponse(
      {
        ...buildLocalFallbackPayload(def, body),
        aiErrorCode: result.code,
        aiErrorMessage: result.message,
      },
      200,
      origin
    );
  }

  return jsonResponse(
    {
      ok: true,
      fallback: false,
      mode: 'live',
      route: `/api/${def.route}`,
      model: result.model || AI_MODEL_REGISTRY[def.tier],
      costSummary: getRecentAiCostSummary(),
      ...result.data,
    },
    200,
    origin
  );
}
