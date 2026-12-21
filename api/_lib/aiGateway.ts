import { GoogleGenAI } from '@google/genai';
import { checkDailyQuota, emitSecurityAudit } from './auth.ts';

export type AiTaskTier = 'fast' | 'reasoning' | 'audio' | 'tts' | 'image';

export const AI_MODEL_REGISTRY: Record<AiTaskTier, string> = {
  fast: 'gemini-helium',
  reasoning: 'gemini-4-hydrogen',
  audio: 'gemini-helium',
  tts: 'gemini-4-neon-tts',
  image: 'gemini-4-neon-image',
};

// Approximate USD per 1M input/output tokens for internal cost telemetry estimation
const ESTIMATED_USD_PER_1M: Record<AiTaskTier, { input: number; output: number }> = {
  fast: { input: 0.15, output: 0.6 },
  reasoning: { input: 1.25, output: 5.0 },
  audio: { input: 0.3, output: 0.8 },
  tts: { input: 0.5, output: 1.0 },
  image: { input: 1.0, output: 2.0 },
};

export interface AiCostRecord {
  timestamp: number;
  actorUid: string;
  tier: AiTaskTier;
  model: string;
  estInputTokens: number;
  estOutputTokens: number;
  estCostUsd: number;
  ok: boolean;
}

const costLedger: AiCostRecord[] = [];

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(String(text || '').length / 4));
}

export function getAiGatewayStatus(env: NodeJS.ProcessEnv = process.env) {
  const configured = Boolean(String(env.GEMINI_API_KEY || '').trim());
  return {
    configured,
    mode: configured ? 'live' : 'local_fallback',
    models: AI_MODEL_REGISTRY,
    defaultTimeoutMs: Number(env.AI_GATEWAY_DEFAULT_TIMEOUT_MS) || 20_000,
    dailyQuotaPerUser: Number(env.AI_DAILY_QUOTA_PER_USER) || 100,
  };
}

export function getRecentAiCostSummary(): { calls: number; estCostUsd: number } {
  const calls = costLedger.length;
  const estCostUsd = costLedger.reduce((sum, r) => sum + r.estCostUsd, 0);
  return { calls, estCostUsd: Number(estCostUsd.toFixed(6)) };
}

export interface CorpusChunk {
  docId: string;
  docTitle: string;
  docType?: string;
  locationLabel: string;
  snippet: string;
}

export interface VerifiedCitation {
  docId: string;
  docTitle: string;
  locationLabel: string;
  excerpt: string;
  relevanceNote: string;
  verified: true;
}

/**
 * Strictly validates that every AI-returned citation maps back to a document ID
 * present in the user's authorized input corpus. Drops fabricated/unauthorized docIds.
 */
export function verifyCitationsAgainstCorpus(
  rawCitations: unknown,
  authorizedChunks: CorpusChunk[]
): { citations: VerifiedCitation[]; droppedCount: number } {
  if (!Array.isArray(rawCitations)) return { citations: [], droppedCount: 0 };

  const chunkByDocId = new Map<string, CorpusChunk[]>();
  for (const ch of authorizedChunks) {
    const id = String(ch.docId || '').trim();
    if (!id) continue;
    const list = chunkByDocId.get(id) || [];
    list.push(ch);
    chunkByDocId.set(id, list);
  }

  const verified: VerifiedCitation[] = [];
  let droppedCount = 0;

  for (const item of rawCitations) {
    if (!item || typeof item !== 'object') {
      droppedCount += 1;
      continue;
    }
    const obj = item as Record<string, unknown>;
    const docId = String(obj.docId || '').trim();
    const matches = chunkByDocId.get(docId);
    if (!docId || !matches || matches.length === 0) {
      droppedCount += 1;
      continue;
    }
    const primary = matches[0];
    verified.push({
      docId,
      docTitle: primary.docTitle,
      locationLabel: String(obj.locationLabel || primary.locationLabel || '').slice(0, 120),
      excerpt: String(obj.excerpt || primary.snippet.slice(0, 180)).slice(0, 220),
      relevanceNote: String(obj.relevanceNote || '').slice(0, 220),
      verified: true,
    });
  }

  return { citations: verified, droppedCount };
}

export function buildLocalKnowledgeFallback(
  question: string,
  chunks: CorpusChunk[],
  lang: 'vi' | 'en'
): { answer: string; citations: VerifiedCitation[]; followUps: string[]; fallback: true } {
  const qTokens = String(question || '')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const scored = chunks
    .map((c) => {
      const hay = `${c.docTitle} ${c.snippet}`.toLowerCase();
      const score = qTokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
      return { chunk: c, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const citations: VerifiedCitation[] = scored.map(({ chunk }) => ({
    docId: chunk.docId,
    docTitle: chunk.docTitle,
    locationLabel: chunk.locationLabel,
    excerpt: String(chunk.snippet || '').slice(0, 200),
    relevanceNote:
      lang === 'en'
        ? 'Matched locally by keyword relevance (AI gateway not configured).'
        : 'Khớp từ khóa cục bộ (chưa cấu hình dịch vụ AI trên máy chủ).',
    verified: true,
  }));

  const answer =
    lang === 'en'
      ? `AI gateway is not configured on this server. Showing ${citations.length} locally matched excerpt(s) from your accessible documents.`
      : `Dịch vụ AI trên máy chủ chưa được cấu hình (GEMINI_API_KEY). Hệ thống trả về ${citations.length} đoạn trích khớp cục bộ từ các tài liệu bạn có quyền truy cập.`;

  return {
    answer,
    citations,
    followUps:
      lang === 'en'
        ? ['Refine keywords to narrow results', 'Open the cited document directly']
        : ['Thử thu hẹp từ khóa để lọc chính xác hơn', 'Mở trực tiếp tài liệu trích dẫn để xem đầy đủ'],
    fallback: true,
  };
}

export async function runStructuredAiInteraction<T>(params: {
  actorUid: string;
  tier?: AiTaskTier;
  prompt: string;
  timeoutMs?: number;
  maxRetries?: number;
  env?: NodeJS.ProcessEnv;
  resource?: string;
}): Promise<
  | { ok: true; data: T; model: string; estCostUsd: number }
  | { ok: false; code: 'CONFIG_REQUIRED' | 'QUOTA_EXCEEDED' | 'TIMEOUT' | 'UPSTREAM_ERROR' | 'INVALID_OUTPUT'; message: string }
> {
  const env = params.env || process.env;
  const tier: AiTaskTier = params.tier || 'reasoning';
  const model = AI_MODEL_REGISTRY[tier];
  const apiKey = String(env.GEMINI_API_KEY || '').trim();

  if (!apiKey) {
    emitSecurityAudit({
      action: 'ai.gateway.call',
      actorUid: params.actorUid,
      resource: params.resource || tier,
      outcome: 'deny',
      reason: 'CONFIG_REQUIRED',
    });
    return {
      ok: false,
      code: 'CONFIG_REQUIRED',
      message: 'Máy chủ chưa cấu hình GEMINI_API_KEY.',
    };
  }

  const dailyLimit = Number(env.AI_DAILY_QUOTA_PER_USER) || 100;
  const quota = checkDailyQuota(`ai:${params.actorUid}`, dailyLimit);
  if (!quota.allowed) {
    emitSecurityAudit({
      action: 'ai.gateway.call',
      actorUid: params.actorUid,
      resource: params.resource || tier,
      outcome: 'deny',
      reason: 'QUOTA_EXCEEDED',
    });
    return {
      ok: false,
      code: 'QUOTA_EXCEEDED',
      message: `Bạn đã dùng hết hạn mức ${dailyLimit} lượt AI trong ngày.`,
    };
  }

  const timeoutMs = params.timeoutMs || Number(env.AI_GATEWAY_DEFAULT_TIMEOUT_MS) || 20_000;
  const maxRetries = Math.max(0, Math.min(2, params.maxRetries ?? 1));
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let rawText = '';
      try {
        const interaction = await Promise.race([
          ai.interactions.create({
            model,
            input: params.prompt,
          }),
          new Promise<never>((_, reject) =>
            controller.signal.addEventListener('abort', () => reject(new Error('AI_GATEWAY_TIMEOUT')))
          ),
        ]);
        const outputs = (interaction as { outputs?: Array<{ text?: string }> })?.outputs || [];
        rawText = outputs.map((o) => o?.text || '').join('').trim();
      } finally {
        clearTimeout(timer);
      }

      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return {
          ok: false,
          code: 'INVALID_OUTPUT',
          message: 'Phản hồi AI không đúng định dạng JSON.',
        };
      }
      const parsed = JSON.parse(jsonMatch[0]) as T;
      const estIn = estimateTokens(params.prompt);
      const estOut = estimateTokens(rawText);
      const rates = ESTIMATED_USD_PER_1M[tier];
      const estCostUsd = (estIn * rates.input + estOut * rates.output) / 1_000_000;
      costLedger.push({
        timestamp: Date.now(),
        actorUid: params.actorUid,
        tier,
        model,
        estInputTokens: estIn,
        estOutputTokens: estOut,
        estCostUsd,
        ok: true,
      });
      if (costLedger.length > 500) costLedger.shift();
      emitSecurityAudit({
        action: 'ai.gateway.call',
        actorUid: params.actorUid,
        resource: params.resource || tier,
        outcome: 'allow',
      });
      return { ok: true, data: parsed, model, estCostUsd };
    } catch (err) {
      lastErr = err;
      if (err instanceof Error && err.message === 'AI_GATEWAY_TIMEOUT') {
        if (attempt === maxRetries) {
          return { ok: false, code: 'TIMEOUT', message: 'Yêu cầu AI quá thời gian chờ.' };
        }
      }
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }

  return {
    ok: false,
    code: 'UPSTREAM_ERROR',
    message: lastErr instanceof Error ? lastErr.message : 'Lỗi kết nối dịch vụ AI.',
  };
}

export interface MultimodalMediaPart {
  kind: 'image' | 'audio' | 'document';
  base64Data: string; // raw base64 without data: prefix
  mimeType: string;
}

export function extractBase64MediaPart(
  rawInput: unknown,
  fallbackMime: string,
  fallbackKind: 'image' | 'audio' | 'document'
): MultimodalMediaPart | null {
  if (typeof rawInput !== 'string' || !rawInput.trim()) return null;
  const trimmed = rawInput.trim();
  const dataUrlMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/i);
  const mimeType = dataUrlMatch ? dataUrlMatch[1].toLowerCase() : fallbackMime;
  const base64Data = dataUrlMatch ? dataUrlMatch[2].replace(/\s+/g, '') : trimmed.replace(/\s+/g, '');
  if (base64Data.length < 16) return null;
  const kind: MultimodalMediaPart['kind'] = mimeType.startsWith('audio/')
    ? 'audio'
    : mimeType.startsWith('image/')
      ? 'image'
      : fallbackKind;
  return { kind, base64Data, mimeType };
}

/**
 * Strips bulky base64 media payloads before logging or building text prompts so binary media
 * is never truncated into text context.
 */
export function stripBase64FromPayload(body: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  const binaryKeys = new Set(['imageBase64', 'fileBase64', 'audioBase64', 'dataUrl', 'image', 'audio', 'fileData']);
  for (const [k, v] of Object.entries(body)) {
    if (binaryKeys.has(k) && typeof v === 'string' && v.length > 64) {
      sanitized[k] = `[binary:${v.length}chars_attached_multimodally]`;
    } else {
      sanitized[k] = v;
    }
  }
  return sanitized;
}

export async function runMultimodalAiInteraction<T>(params: {
  actorUid: string;
  tier?: AiTaskTier;
  prompt: string;
  mediaParts: MultimodalMediaPart[];
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
  resource?: string;
}): Promise<
  | { ok: true; data: T; model: string; estCostUsd: number }
  | { ok: false; code: 'CONFIG_REQUIRED' | 'QUOTA_EXCEEDED' | 'TIMEOUT' | 'UPSTREAM_ERROR' | 'INVALID_OUTPUT'; message: string }
> {
  const env = params.env || process.env;
  const tier: AiTaskTier = params.tier || 'fast';
  const model = AI_MODEL_REGISTRY[tier];
  const apiKey = String(env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return { ok: false, code: 'CONFIG_REQUIRED', message: 'Máy chủ chưa cấu hình GEMINI_API_KEY.' };
  }

  const dailyLimit = Number(env.AI_DAILY_QUOTA_PER_USER) || 100;
  const quota = checkDailyQuota(`ai:${params.actorUid}`, dailyLimit);
  if (!quota.allowed) {
    return { ok: false, code: 'QUOTA_EXCEEDED', message: `Bạn đã dùng hết hạn mức ${dailyLimit} lượt AI trong ngày.` };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  const timeoutMs = params.timeoutMs || 28_000;
  const inputParts: Array<Record<string, unknown>> = [
    ...params.mediaParts.map((m) => ({
      type: m.kind === 'audio' ? 'audio' : m.kind === 'image' ? 'image' : 'document',
      data: m.base64Data,
      mime_type: m.mimeType,
    })),
    { type: 'text', text: params.prompt },
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const interaction = await Promise.race([
      ai.interactions.create({
        model,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        input: inputParts as any,
      }),
      new Promise<never>((_, reject) =>
        controller.signal.addEventListener('abort', () => reject(new Error('AI_GATEWAY_TIMEOUT')))
      ),
    ]);
    const outputs = (interaction as { outputs?: Array<{ text?: string }> })?.outputs || [];
    const rawText = outputs.map((o) => o?.text || '').join('').trim();
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { ok: false, code: 'INVALID_OUTPUT', message: 'Phản hồi AI đa phương thức không đúng định dạng JSON.' };
    }
    const parsed = JSON.parse(jsonMatch[0]) as T;
    const estCostUsd = 0.0005;
    emitSecurityAudit({
      action: 'ai.gateway.multimodal',
      actorUid: params.actorUid,
      resource: params.resource || tier,
      outcome: 'allow',
    });
    return { ok: true, data: parsed, model, estCostUsd };
  } catch (err) {
    if (err instanceof Error && err.message === 'AI_GATEWAY_TIMEOUT') {
      return { ok: false, code: 'TIMEOUT', message: 'Yêu cầu xử lý tệp/âm thanh quá thời gian chờ.' };
    }
    return {
      ok: false,
      code: 'UPSTREAM_ERROR',
      message: err instanceof Error ? err.message : 'Lỗi kết nối dịch vụ AI đa phương thức.',
    };
  } finally {
    clearTimeout(timer);
  }
}

