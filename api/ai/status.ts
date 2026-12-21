/**
 * Vercel Serverless Function: GET /api/ai/status
 * Reports non-secret AI gateway and storage adapter readiness metadata plus deployed route parity.
 */
import { buildCorsHeaders } from '../_lib/auth.ts';
import { getAiGatewayStatus } from '../_lib/aiGateway.ts';
import { getStorageReadiness } from '../_lib/storageAdapter.ts';

export const DEPLOYED_VERCEL_AI_ROUTES = [
  '/api/ai/bilingual-contract',
  '/api/ai/knowledge',
  '/api/ai/phone-scan',
  '/api/ai/status',
  '/api/ai/transcribe',
  '/api/ai/tts',
  '/api/ai/tts-stream',
];

export function OPTIONS(request?: Request): Response {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(request?.headers?.get('origin') || null, 'GET, OPTIONS'),
  });
}

export function GET(request?: Request): Response {
  const origin = request?.headers?.get('origin') || null;
  const ai = getAiGatewayStatus();
  const storage = getStorageReadiness();

  return new Response(
    JSON.stringify({
      ok: true,
      runtime: 'vercel-serverless',
      ai,
      storage,
      deployedAiRoutes: DEPLOYED_VERCEL_AI_ROUTES,
      expressOnlyRoutesPendingMigration: 28,
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...buildCorsHeaders(origin, 'GET, OPTIONS'),
      },
    }
  );
}
