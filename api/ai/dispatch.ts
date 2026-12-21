/**
 * Vercel Serverless Function: Unified Dispatcher (Hobby-safe: 1 function covers 28 AI routes + 6 platform routes).
 * Rewrites in vercel.json preserve every exact /api/... URL transparently.
 */
import { dispatchApiRoute } from '../_lib/aiRouteHandlers.ts';

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const queryRoute = url.searchParams.get('route');
  const route = queryRoute || url.pathname.replace(/^\/api\//, '');
  return dispatchApiRoute(request, route);
}

export function OPTIONS(request: Request): Promise<Response> {
  return handle(request);
}

export function GET(request: Request): Promise<Response> {
  return handle(request);
}

export function POST(request: Request): Promise<Response> {
  return handle(request);
}
