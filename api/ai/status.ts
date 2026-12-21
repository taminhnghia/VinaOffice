/**
 * Vercel Serverless Function: GET /api/ai/status
 * Reports non-secret AI gateway, storage adapter, rate-limit backend, and full 35/35 AI route parity status.
 */
import { buildCorsHeaders, getDistributedLimitStatus } from '../_lib/auth.ts';
import { getAiGatewayStatus } from '../_lib/aiGateway.ts';
import { ALL_AI_ROUTE_DEFINITIONS } from '../_lib/aiRouteHandlers.ts';
import { getNexoErpStatus } from '../_lib/nexoErpGateway.ts';
import { getStorageReadiness } from '../_lib/storageAdapter.ts';

export const DEPLOYED_VERCEL_AI_ROUTES = ALL_AI_ROUTE_DEFINITIONS.map((r) => `/api/${r.route}`);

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
  const dedicatedCount = ALL_AI_ROUTE_DEFINITIONS.filter((r) => r.hasDedicatedFile).length;
  const dispatchedCount = ALL_AI_ROUTE_DEFINITIONS.length - dedicatedCount;

  return new Response(
    JSON.stringify({
      ok: true,
      runtime: 'vercel-serverless',
      ai,
      storage,
      rateLimit: getDistributedLimitStatus(),
      erp: getNexoErpStatus(),
      deployedAiRoutes: DEPLOYED_VERCEL_AI_ROUTES,
      dedicatedAiRouteFiles: dedicatedCount,
      dispatchedAiRoutes: dispatchedCount,
      expressOnlyRoutesPendingMigration: 0,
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
