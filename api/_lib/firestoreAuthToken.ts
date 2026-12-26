import crypto from 'node:crypto';

/**
 * VinaOffice AI V4.7.0 — Server-Only Google OAuth2 Service Account Token Provider
 *
 * - Zero extra npm dependencies (uses Node.js built-in `crypto` RS256 signing).
 * - Supports JSON or base64-encoded service account key from server-only env:
 *   FIREBASE_STORAGE_SERVICE_ACCOUNT or FIREBASE_SERVICE_ACCOUNT_KEY.
 * - Automatically caches & refreshes OAuth2 access tokens 120s before expiry.
 * - Strictly validates HTTPS token endpoint (SSRF protection).
 * - NEVER logs private keys, JWT assertions, or raw access tokens.
 */

export interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
  project_id?: string;
  token_uri?: string;
}

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
  clientEmail: string;
}

const DEFAULT_TOKEN_URI = 'https://oauth2.googleapis.com/token';
const ALLOWED_TOKEN_HOSTS = new Set(['oauth2.googleapis.com', 'www.googleapis.com']);
const FIRESTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';

let cachedToken: CachedToken | null = null;

export function clearFirestoreTokenCacheForTesting(): void {
  cachedToken = null;
}

export function parseServiceAccountFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): ServiceAccountCredentials | null {
  const raw = String(
    env.FIREBASE_SERVICE_ACCOUNT_KEY || env.FIREBASE_STORAGE_SERVICE_ACCOUNT || '',
  ).trim();
  if (!raw) return null;

  let jsonStr = raw;
  if (!raw.startsWith('{')) {
    try {
      jsonStr = Buffer.from(raw, 'base64').toString('utf8');
    } catch {
      return null;
    }
  }

  try {
    const parsed = JSON.parse(jsonStr) as Partial<ServiceAccountCredentials>;
    if (
      typeof parsed.client_email !== 'string' ||
      !parsed.client_email.includes('@') ||
      typeof parsed.private_key !== 'string' ||
      !parsed.private_key.includes('BEGIN')
    ) {
      return null;
    }
    const tokenUri = typeof parsed.token_uri === 'string' && parsed.token_uri.trim()
      ? parsed.token_uri.trim()
      : DEFAULT_TOKEN_URI;
    const u = new URL(tokenUri);
    if (u.protocol !== 'https:' || !ALLOWED_TOKEN_HOSTS.has(u.hostname.toLowerCase())) {
      return null;
    }
    return {
      client_email: parsed.client_email.trim(),
      private_key: parsed.private_key.replace(/\\n/g, '\n'),
      project_id: typeof parsed.project_id === 'string' ? parsed.project_id.trim() : undefined,
      token_uri: tokenUri,
    };
  } catch {
    return null;
  }
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function createServiceAccountJwtAssertion(
  creds: ServiceAccountCredentials,
  nowSec = Math.floor(Date.now() / 1000),
  scope = FIRESTORE_SCOPE,
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: creds.client_email,
      sub: creds.client_email,
      scope,
      aud: creds.token_uri || DEFAULT_TOKEN_URI,
      iat: nowSec,
      exp: nowSec + 3600,
    }),
  );
  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(creds.private_key));
  return `${signingInput}.${signature}`;
}

export interface TokenProviderOptions {
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  nowMs?: () => number;
  forceRefresh?: boolean;
}

/**
 * Returns a valid OAuth2 access token with automatic refresh 120s before expiry.
 * Supports either service-account JWT exchange OR static dev-only FIRESTORE_REST_ACCESS_TOKEN.
 */
export async function getFirestoreAccessToken(
  options: TokenProviderOptions = {},
): Promise<{ ok: true; accessToken: string; source: 'service_account_jwt' | 'env_token'; expiresAtMs: number } | { ok: false; error: string }> {
  const env = options.env ?? process.env;
  const nowMs = (options.nowMs ?? Date.now)();
  const creds = parseServiceAccountFromEnv(env);

  if (creds) {
    if (
      !options.forceRefresh &&
      cachedToken &&
      cachedToken.clientEmail === creds.client_email &&
      cachedToken.expiresAtMs - 120_000 > nowMs
    ) {
      return {
        ok: true,
        accessToken: cachedToken.accessToken,
        source: 'service_account_jwt',
        expiresAtMs: cachedToken.expiresAtMs,
      };
    }

    const fetchFn = options.fetchImpl ?? globalThis.fetch;
    try {
      const assertion = createServiceAccountJwtAssertion(creds, Math.floor(nowMs / 1000));
      const tokenUri = creds.token_uri || DEFAULT_TOKEN_URI;
      const body = new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      });
      const res = await fetchFn(tokenUri, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        return { ok: false, error: `TOKEN_EXCHANGE_HTTP_${res.status}` };
      }
      const json = (await res.json()) as { access_token?: string; expires_in?: number };
      if (!json.access_token || typeof json.access_token !== 'string') {
        return { ok: false, error: 'TOKEN_EXCHANGE_MISSING_ACCESS_TOKEN' };
      }
      const ttlMs = Math.max(60, Number(json.expires_in || 3600)) * 1000;
      cachedToken = {
        accessToken: json.access_token,
        expiresAtMs: nowMs + ttlMs,
        clientEmail: creds.client_email,
      };
      return {
        ok: true,
        accessToken: cachedToken.accessToken,
        source: 'service_account_jwt',
        expiresAtMs: cachedToken.expiresAtMs,
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.name || 'TOKEN_EXCHANGE_FAILED' : 'TOKEN_EXCHANGE_FAILED' };
    }
  }

  const staticToken = String(env.FIRESTORE_REST_ACCESS_TOKEN || '').trim();
  if (staticToken) {
    return {
      ok: true,
      accessToken: staticToken,
      source: 'env_token',
      expiresAtMs: nowMs + 300_000,
    };
  }

  return { ok: false, error: 'MISSING_FIRESTORE_SERVER_CREDENTIALS' };
}

export function hasFirestoreServerCredentials(env: NodeJS.ProcessEnv = process.env): boolean {
  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  if (!projectId) return false;
  return Boolean(parseServiceAccountFromEnv(env) || String(env.FIRESTORE_REST_ACCESS_TOKEN || '').trim());
}
