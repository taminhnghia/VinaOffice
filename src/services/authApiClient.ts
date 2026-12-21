import { auth } from '../firebase';

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFIG_REQUIRED'
  | 'QUOTA_EXCEEDED'
  | 'RATE_LIMITED'
  | 'VALIDATION_ERROR'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR';

export interface AuthApiError {
  code: ApiErrorCode;
  status: number;
  message: string;
  details?: unknown;
}

export interface AuthFetchOptions extends Omit<RequestInit, 'signal'> {
  timeoutMs?: number;
  requireAuth?: boolean;
  skipAuthRetry?: boolean;
  idTokenOverride?: string | null;
}

export type AuthTokenProvider = (forceRefresh: boolean) => Promise<string | null>;

let customTokenProvider: AuthTokenProvider | null = null;

/**
 * Allows deterministic unit tests or desktop runtimes to supply an ID token provider
 * without requiring a live browser Firebase session.
 */
export function setAuthTokenProvider(provider: AuthTokenProvider | null): void {
  customTokenProvider = provider;
}

export async function getCurrentIdToken(forceRefresh = false): Promise<string | null> {
  if (customTokenProvider) {
    return customTokenProvider(forceRefresh);
  }
  const user = auth?.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export function mapHttpStatusToErrorCode(status: number, bodyCode?: string): ApiErrorCode {
  const knownCodes: ReadonlySet<string> = new Set([
    'UNAUTHORIZED',
    'FORBIDDEN',
    'CONFIG_REQUIRED',
    'QUOTA_EXCEEDED',
    'RATE_LIMITED',
    'VALIDATION_ERROR',
    'TIMEOUT',
    'NETWORK_ERROR',
    'SERVER_ERROR',
  ]);
  if (bodyCode && knownCodes.has(bodyCode)) {
    return bodyCode as ApiErrorCode;
  }
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 400 || status === 422) return 'VALIDATION_ERROR';
  if (status === 503) return 'CONFIG_REQUIRED';
  if (status === 504 || status === 408) return 'TIMEOUT';
  return 'SERVER_ERROR';
}

export async function authFetch(
  url: string,
  options: AuthFetchOptions = {}
): Promise<Response> {
  const {
    timeoutMs = 25_000,
    requireAuth = false,
    skipAuthRetry = false,
    idTokenOverride,
    headers: rawHeaders,
    ...rest
  } = options;

  const attempt = async (forceRefresh: boolean): Promise<Response> => {
    const token =
      idTokenOverride !== undefined
        ? idTokenOverride
        : await getCurrentIdToken(forceRefresh);

    if (requireAuth && !token) {
      return new Response(
        JSON.stringify({
          ok: false,
          code: 'UNAUTHORIZED',
          error: 'Vui lòng đăng nhập để sử dụng tính năng này.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const headers = new Headers(rawHeaders || {});
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (rest.body && typeof rest.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, {
        ...rest,
        headers,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let response = await attempt(false);
    if (
      response.status === 401 &&
      !skipAuthRetry &&
      idTokenOverride === undefined &&
      (customTokenProvider !== null || Boolean(auth?.currentUser))
    ) {
      response = await attempt(true);
    }
    return response;
  } catch (err) {
    const isAbort = err instanceof Error && (err.name === 'AbortError' || /abort|timeout/i.test(err.message));
    const payload: AuthApiError = {
      code: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
      status: isAbort ? 504 : 0,
      message: isAbort
        ? 'Yêu cầu tới máy chủ quá thời gian chờ.'
        : 'Không thể kết nối máy chủ. Vui lòng kiểm tra đường truyền mạng.',
    };
    return new Response(JSON.stringify({ ok: false, error: payload.message, code: payload.code }), {
      status: isAbort ? 504 : 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export async function authFetchJson<T = Record<string, unknown>>(
  url: string,
  options: AuthFetchOptions = {}
): Promise<{ ok: true; data: T; status: number } | { ok: false; error: AuthApiError }> {
  const response = await authFetch(url, options);
  const parsed = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    return {
      ok: false,
      error: {
        code: mapHttpStatusToErrorCode(response.status, typeof parsed.code === 'string' ? parsed.code : undefined),
        status: response.status,
        message:
          (typeof parsed.error === 'string' && parsed.error) ||
          (typeof parsed.message === 'string' && parsed.message) ||
          `Lỗi yêu cầu (HTTP ${response.status}).`,
        details: parsed,
      },
    };
  }
  return { ok: true, data: parsed as T, status: response.status };
}
