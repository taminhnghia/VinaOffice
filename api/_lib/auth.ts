import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface VerifiedAuthUser {
  uid: string;
  email?: string;
  emailVerified?: boolean;
  name?: string;
  authTime?: number;
  source: 'firebase_id_token';
}

export type MeetRole = 'host' | 'co_host' | 'participant' | 'guest';

export interface SecurityAuditEvent {
  id: string;
  timestamp: number;
  action: string;
  actorUid: string;
  resource?: string;
  outcome: 'allow' | 'deny' | 'error';
  reason?: string;
}

const GOOGLE_CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
const revokedUsers = new Map<string, number>(); // uid -> revokedAt ms
const auditLogBuffer: SecurityAuditEvent[] = [];
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const dailyQuotaBuckets = new Map<string, { count: number; dayKey: string }>();

export function resolveFirebaseProjectId(env: NodeJS.ProcessEnv = process.env): string {
  const fromEnv = String(env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      const pid = String(cfg?.projectId || '').trim();
      if (pid && !pid.includes('remixed-project-id')) return pid;
    }
  } catch {
    // ignore missing config
  }
  return '';
}

/**
 * Resolves the Firestore Named Database ID consistently with client `src/firebase.ts`.
 * Checks `FIRESTORE_DATABASE_ID` env first, then `firebase-applet-config.json`, before `(default)`.
 */
export function resolveFirestoreDatabaseId(env: NodeJS.ProcessEnv = process.env): string {
  const fromEnv = String(env.FIRESTORE_DATABASE_ID || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      const dbId = String(cfg?.firestoreDatabaseId || '').trim();
      if (dbId) return dbId;
    }
  } catch {
    // ignore missing config
  }
  return '(default)';
}

function base64UrlDecode(segment: string): Buffer {
  const pad = segment.length % 4 === 0 ? '' : '='.repeat(4 - (segment.length % 4));
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/') + pad;
  return Buffer.from(normalized, 'base64');
}

export function parseBearerToken(authHeader?: string | null): string | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.trim().match(/^Bearer\s+([A-Za-z0-9\-_.]+)$/i);
  return match ? match[1] : null;
}

export function decodeJwtParts(token: string): {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signingInput: string;
  signature: Buffer;
} | null {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8'));
    if (!header || typeof header !== 'object' || !payload || typeof payload !== 'object') return null;
    return {
      header,
      payload,
      signingInput: `${parts[0]}.${parts[1]}`,
      signature: base64UrlDecode(parts[2]),
    };
  } catch {
    return null;
  }
}

async function fetchGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCerts.expiresAt) return cachedCerts.certs;

  const resp = await fetch(GOOGLE_CERT_URL, { signal: AbortSignal.timeout(8_000) });
  if (!resp.ok) throw new Error(`Failed to fetch Google public certs (HTTP ${resp.status})`);
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Math.max(60, Math.min(3600, parseInt(maxAgeMatch[1], 10))) * 1000 : 1800_000;
  cachedCerts = { certs, expiresAt: now + ttlMs };
  return certs;
}

/**
 * Pure zero-IAM Firebase ID Token verification (supports Express, Vercel Serverless, and Starter Tier projects).
 * Accepts optional `certsOverride` for deterministic unit testing with local RSA keys.
 */
export async function verifyFirebaseIdToken(
  token: string,
  options: {
    projectId?: string;
    nowSec?: number;
    certsOverride?: Record<string, string>;
  } = {}
): Promise<{ ok: true; user: VerifiedAuthUser } | { ok: false; reason: string }> {
  const projectId = options.projectId || resolveFirebaseProjectId();
  if (!projectId) return { ok: false, reason: 'MISSING_PROJECT_ID' };

  const parsed = decodeJwtParts(token);
  if (!parsed) return { ok: false, reason: 'MALFORMED_TOKEN' };

  const { header, payload, signingInput, signature } = parsed;
  if (header.alg !== 'RS256') return { ok: false, reason: 'UNSUPPORTED_ALG' };
  const kid = String(header.kid || '');
  if (!kid) return { ok: false, reason: 'MISSING_KID' };

  const nowSec = options.nowSec ?? Math.floor(Date.now() / 1000);
  const exp = Number(payload.exp);
  const iat = Number(payload.iat);
  const expectedIss = `https://securetoken.google.com/${projectId}`;
  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';

  if (!Number.isFinite(exp) || exp <= nowSec) return { ok: false, reason: 'TOKEN_EXPIRED' };
  if (!Number.isFinite(iat) || iat > nowSec + 300) return { ok: false, reason: 'INVALID_IAT' };
  if (payload.aud !== projectId) return { ok: false, reason: 'INVALID_AUD' };
  if (payload.iss !== expectedIss) return { ok: false, reason: 'INVALID_ISS' };
  if (!sub || sub.length > 128) return { ok: false, reason: 'INVALID_SUB' };

  try {
    const certs = options.certsOverride || (await fetchGoogleSecureTokenCerts());
    const certPem = certs[kid];
    if (!certPem) return { ok: false, reason: 'UNKNOWN_KID' };

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(signingInput);
    verifier.end();
    const valid = verifier.verify(certPem, signature);
    if (!valid) return { ok: false, reason: 'INVALID_SIGNATURE' };
  } catch {
    return { ok: false, reason: 'CERT_VERIFICATION_FAILED' };
  }

  if (isUserRevoked(sub, Number(payload.auth_time) || iat)) {
    return { ok: false, reason: 'SESSION_REVOKED' };
  }

  return {
    ok: true,
    user: {
      uid: sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      emailVerified: Boolean(payload.email_verified),
      name: typeof payload.name === 'string' ? payload.name : undefined,
      authTime: Number(payload.auth_time) || undefined,
      source: 'firebase_id_token',
    },
  };
}

export function revokeUserSessions(uid: string, atMs = Date.now()): void {
  const safeUid = String(uid || '').trim();
  if (safeUid) revokedUsers.set(safeUid, atMs);
}

export function clearUserRevocation(uid: string): void {
  revokedUsers.delete(String(uid || '').trim());
}

export function isUserRevoked(uid: string, authTimeSec?: number): boolean {
  const revokedAtMs = revokedUsers.get(String(uid || '').trim());
  if (!revokedAtMs) return false;
  if (!authTimeSec) return true;
  return authTimeSec * 1000 <= revokedAtMs;
}

export function canModerateMeet(role: MeetRole): boolean {
  return role === 'host' || role === 'co_host';
}

export function canManageMeetRoles(role: MeetRole): boolean {
  return role === 'host';
}

export function checkSlidingRateLimit(key: string, maxPerWindow: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    if (rateBuckets.size > 4000) {
      for (const [k, v] of rateBuckets) {
        if (now > v.resetAt) rateBuckets.delete(k);
      }
    }
    return true;
  }
  if (bucket.count >= maxPerWindow) return false;
  bucket.count += 1;
  return true;
}

export function checkDailyQuota(
  key: string,
  maxPerDay: number,
  now = new Date()
): { allowed: boolean; used: number; limit: number; remaining: number } {
  const dayKey = now.toISOString().slice(0, 10);
  const bucket = dailyQuotaBuckets.get(key);
  if (!bucket || bucket.dayKey !== dayKey) {
    dailyQuotaBuckets.set(key, { count: 1, dayKey });
    return { allowed: true, used: 1, limit: maxPerDay, remaining: Math.max(0, maxPerDay - 1) };
  }
  if (bucket.count >= maxPerDay) {
    return { allowed: false, used: bucket.count, limit: maxPerDay, remaining: 0 };
  }
  bucket.count += 1;
  return {
    allowed: true,
    used: bucket.count,
    limit: maxPerDay,
    remaining: Math.max(0, maxPerDay - bucket.count),
  };
}

export function resolveAllowedOrigin(
  requestOrigin?: string | null,
  env: NodeJS.ProcessEnv = process.env
): string {
  const defaults = ['https://vinaoffice.asia', 'https://www.vinaoffice.asia'];
  const configured = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowList = new Set([...defaults, ...configured]);

  if (!requestOrigin) return defaults[0];
  if (allowList.has(requestOrigin)) return requestOrigin;
  try {
    const parsed = new URL(requestOrigin);
    if (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname.endsWith('.run.app')
    ) {
      return requestOrigin;
    }
  } catch {
    // ignore malformed origin
  }
  return defaults[0];
}

export function buildCorsHeaders(requestOrigin?: string | null, methods = 'POST, OPTIONS'): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': resolveAllowedOrigin(requestOrigin),
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

export function emitSecurityAudit(event: Omit<SecurityAuditEvent, 'id' | 'timestamp'>): SecurityAuditEvent {
  const entry: SecurityAuditEvent = {
    id: `aud_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    timestamp: Date.now(),
    action: String(event.action).slice(0, 64),
    actorUid: String(event.actorUid || 'anonymous').slice(0, 128),
    resource: event.resource ? String(event.resource).slice(0, 160) : undefined,
    outcome: event.outcome,
    reason: event.reason ? String(event.reason).slice(0, 120) : undefined,
  };
  auditLogBuffer.push(entry);
  if (auditLogBuffer.length > 500) {
    auditLogBuffer.shift();
  }
  return entry;
}

export function getRecentSecurityAudits(limit = 50): SecurityAuditEvent[] {
  return auditLogBuffer.slice(-Math.max(1, Math.min(200, limit)));
}

export interface DistributedLimitStatus {
  backend: 'upstash_redis' | 'memory_fallback';
  configured: boolean;
  note: string;
}

export function getDistributedLimitStatus(env: NodeJS.ProcessEnv = process.env): DistributedLimitStatus {
  const url = String(env.UPSTASH_REDIS_REST_URL || '').trim();
  const token = String(env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (url && token) {
    return {
      backend: 'upstash_redis',
      configured: true,
      note: 'Sử dụng bộ đếm phân tán Upstash Redis REST cho hạn mức/rate limit.',
    };
  }
  return {
    backend: 'memory_fallback',
    configured: false,
    note: 'Đang dùng bộ nhớ tạm từng instance (khuyến nghị cấu hình UPSTASH_REDIS_REST_URL/TOKEN cho production đa instance).',
  };
}

/**
 * Checks sliding rate limit against Upstash Redis REST when configured,
 * falling back transparently to local per-instance bucket if unavailable.
 */
export async function checkDistributedRateLimit(
  key: string,
  maxPerWindow: number,
  windowSec = 60,
  env: NodeJS.ProcessEnv = process.env
): Promise<{ allowed: boolean; backend: 'upstash_redis' | 'memory_fallback' }> {
  const url = String(env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = String(env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (url && token) {
    try {
      const safeKey = `vo:rl:${key.replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 120)}`;
      const resp = await fetch(`${url}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', safeKey],
          ['EXPIRE', safeKey, windowSec, 'NX'],
        ]),
        signal: AbortSignal.timeout(2_500),
      });
      if (resp.ok) {
        const data = (await resp.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result || 0);
        return { allowed: count <= maxPerWindow, backend: 'upstash_redis' };
      }
    } catch {
      // fall through to local memory bucket
    }
  }
  return {
    allowed: checkSlidingRateLimit(key, maxPerWindow, windowSec * 1000),
    backend: 'memory_fallback',
  };
}

