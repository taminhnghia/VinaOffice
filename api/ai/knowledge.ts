/**
 * Vercel Serverless Function: POST /api/ai/knowledge
 * VinaKnowledge — Grounded Q&A routed through the Unified AI Gateway
 * with strict CORS allowlist, Firebase ID token verification (when enforced),
 * verified citation filtering against authorized chunks, and honest local fallback.
 */
import {
  buildCorsHeaders,
  emitSecurityAudit,
  parseBearerToken,
  verifyFirebaseIdToken,
} from '../_lib/auth.ts';
import {
  buildLocalKnowledgeFallback,
  runStructuredAiInteraction,
  verifyCitationsAgainstCorpus,
  type CorpusChunk,
} from '../_lib/aiGateway.ts';

function jsonResp(body: unknown, origin: string | null, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(origin, 'POST, OPTIONS'),
    },
  });
}

export function OPTIONS(request?: Request): Response {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(request?.headers?.get('origin') || null, 'POST, OPTIONS'),
  });
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin');
  try {
    const body = (await request.json().catch(() => ({}))) as {
      question?: string;
      chunks?: CorpusChunk[];
      lang?: 'vi' | 'en';
    };

    const question = String(body.question || '').trim().slice(0, 1200);
    const chunks = Array.isArray(body.chunks)
      ? body.chunks
          .slice(0, 24)
          .filter((c) => c && typeof c.docId === 'string' && c.docId.trim() && typeof c.snippet === 'string')
          .map((c) => ({
            docId: String(c.docId).trim().slice(0, 128),
            docTitle: String(c.docTitle || 'Tài liệu').slice(0, 160),
            docType: String(c.docType || 'word').slice(0, 32),
            locationLabel: String(c.locationLabel || '').slice(0, 120),
            snippet: String(c.snippet || '').slice(0, 1400),
          }))
      : [];
    const lang = body.lang === 'en' ? 'en' : 'vi';

    if (!question) {
      return jsonResp(
        { error: lang === 'en' ? 'Please enter a question.' : 'Vui lòng nhập câu hỏi cần tra cứu.' },
        origin,
        400
      );
    }
    if (chunks.length === 0) {
      return jsonResp(
        {
          error:
            lang === 'en'
              ? 'No authorized document content found to search.'
              : 'Chưa có nội dung tài liệu nào bạn có quyền truy cập để tra cứu.',
        },
        origin,
        400
      );
    }

    // Server-side Firebase ID Token verification
    let actorUid = 'anonymous';
    const token = parseBearerToken(request.headers.get('authorization'));
    const enforceAuth = String(process.env.REQUIRE_AUTH_FOR_PROTECTED_APIS || '').toLowerCase() === 'true';
    if (token) {
      const verified = await verifyFirebaseIdToken(token);
      if (!verified.ok) {
        emitSecurityAudit({
          action: 'ai.knowledge.auth',
          actorUid: 'invalid_token',
          resource: 'api/ai/knowledge',
          outcome: 'deny',
          reason: verified.reason,
        });
        return jsonResp(
          { error: lang === 'en' ? 'Invalid or expired authentication token.' : 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' },
          origin,
          401
        );
      }
      actorUid = verified.user.uid;
    } else if (enforceAuth) {
      emitSecurityAudit({
        action: 'ai.knowledge.auth',
        actorUid: 'anonymous',
        resource: 'api/ai/knowledge',
        outcome: 'deny',
        reason: 'MISSING_TOKEN',
      });
      return jsonResp(
        { error: lang === 'en' ? 'Authentication required.' : 'Vui lòng đăng nhập để sử dụng VinaKnowledge AI.' },
        origin,
        401
      );
    }

    const serializedCorpus = chunks
      .map(
        (c, idx) =>
          `[REF_${idx + 1}] docId="${c.docId}" | title="${c.docTitle}" | type="${c.docType}" | location="${c.locationLabel}"\n${c.snippet}`
      )
      .join('\n\n---\n\n');

    const prompt = `Bạn là trợ lý VinaKnowledge chuyên tra cứu kho tài liệu nội bộ được cấp quyền.
Chỉ sử dụng thông tin có trong các đoạn tài liệu [REF_1..N] bên dưới để trả lời câu hỏi, KHÔNG bịa đặt dữ kiện hoặc docId ngoài danh sách.
Ngôn ngữ trả lời: ${lang === 'en' ? 'English' : 'Tiếng Việt'}.

CÂU HỎI: ${question}

KHO TÀI LIỆU:
${serializedCorpus}

CHỈ trả về JSON hợp lệ (không thêm markdown) theo cấu trúc:
{"answer":"...","citations":[{"docId":"...","docTitle":"...","locationLabel":"...","excerpt":"...","relevanceNote":"..."}],"followUps":["...","..."]}`;

    const aiResult = await runStructuredAiInteraction<{
      answer?: string;
      citations?: unknown[];
      followUps?: string[];
    }>({
      actorUid,
      tier: 'reasoning',
      prompt,
      resource: 'api/ai/knowledge',
    });

    if (!aiResult.ok) {
      if (aiResult.code === 'CONFIG_REQUIRED') {
        const fallback = buildLocalKnowledgeFallback(question, chunks, lang);
        return jsonResp(
          {
            ...fallback,
            errorCode: 'CONFIG_REQUIRED',
            warning:
              lang === 'en'
                ? 'GEMINI_API_KEY is not configured. Returned local keyword matches.'
                : 'Máy chủ chưa cấu hình GEMINI_API_KEY. Đang hiển thị kết quả khớp cục bộ.',
          },
          origin,
          200
        );
      }
      const status = aiResult.code === 'QUOTA_EXCEEDED' ? 429 : aiResult.code === 'TIMEOUT' ? 504 : 502;
      return jsonResp({ error: aiResult.message, errorCode: aiResult.code }, origin, status);
    }

    const { citations, droppedCount } = verifyCitationsAgainstCorpus(aiResult.data.citations, chunks);
    return jsonResp(
      {
        answer: String(aiResult.data.answer || ''),
        citations,
        droppedUnverifiedCitations: droppedCount,
        followUps: Array.isArray(aiResult.data.followUps)
          ? aiResult.data.followUps.map(String).filter(Boolean).slice(0, 4)
          : [],
        model: aiResult.model,
        fallback: false,
      },
      origin,
      200
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'VinaKnowledge AI failed';
    return jsonResp({ error: msg, errorCode: 'UPSTREAM_ERROR' }, origin, 500);
  }
}
