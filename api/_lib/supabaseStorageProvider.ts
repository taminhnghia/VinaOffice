import crypto from 'node:crypto';

/**
 * VinaOffice AI V4.8.1 — Supabase Private Object Storage Provider (Server-Only)
 *
 * Security invariants:
 * - SUPABASE_SECRET_KEY is read ONLY on the server; never returned, logged, or sent to browsers.
 * - Supports Supabase modern `sb_secret_*` keys and legacy `service_role` JWTs.
 * - Validates SUPABASE_URL as HTTPS and blocks private/loopback/link-local hosts.
 * - Enforces private bucket usage, server-controlled object paths, 10 MB/file default cap,
 *   MIME/extension allowlist, and short-lived signed upload/download URLs.
 * - Zero extra npm dependencies; native Node 22/24 ESM strip-only compatible.
 */

export const DEFAULT_SUPABASE_BUCKET = 'vinaoffice-files';
export const SUPABASE_MAX_UPLOAD_BYTES_DEFAULT = 10 * 1024 * 1024; // 10 MB/file
export const DEFAULT_SIGNED_DOWNLOAD_TTL_SEC = 120;
export const MAX_SIGNED_DOWNLOAD_TTL_SEC = 900;

export type StorageModuleId =
  | 'vinadrive'
  | 'vinadocs'
  | 'vinasheet'
  | 'vinaslides'
  | 'vinachat'
  | 'vinameet'
  | 'vinabook'
  | 'projecthub'
  | 'cms'
  | 'profile'
  | 'attachments';

export const ALLOWED_STORAGE_MODULES = new Set<StorageModuleId>([
  'vinadrive',
  'vinadocs',
  'vinasheet',
  'vinaslides',
  'vinachat',
  'vinameet',
  'vinabook',
  'projecthub',
  'cms',
  'profile',
  'attachments',
]);

export const SAFE_STORAGE_MIME_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/msword': 'doc',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.ms-powerpoint': 'ppt',
  'text/csv': 'csv',
  'text/plain': 'txt',
  'application/json': 'json',
  'application/zip': 'zip',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'audio/webm': 'weba',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/ogg': 'ogg',
};

const BLOCKED_EXTENSIONS = new Set([
  'exe', 'msi', 'bat', 'cmd', 'sh', 'ps1', 'vbs', 'js', 'mjs', 'cjs', 'php', 'py',
  'rb', 'pl', 'jar', 'html', 'htm', 'svg', 'xhtml', 'dll', 'so', 'dylib',
]);

export interface SupabaseStorageConfig {
  url: string;
  bucket: string;
  secretKey: string;
  maxUploadBytes: number;
}

export interface SupabaseObjectInfo {
  key: string;
  exists: boolean;
  sizeBytes: number;
  contentType: string;
  lastModified?: string;
  etag?: string;
}

export interface SupabaseListEntry {
  name: string;
  key: string;
  isFolder: boolean;
  sizeBytes: number;
  contentType?: string;
  updatedAt?: string;
}

export interface StorageAuditRecord {
  id: string;
  timestamp: number;
  action:
    | 'upload_init'
    | 'upload_complete'
    | 'upload_direct'
    | 'download_url'
    | 'delete'
    | 'list'
    | 'folder_create'
    | 'probe'
    | 'access_denied';
  actorUid: string;
  module?: string;
  key?: string;
  sizeBytes?: number;
  outcome: 'allow' | 'deny' | 'error';
  reason?: string;
}

export type QuotaAlertLevel = 'ok' | 'warn_70' | 'warn_85' | 'critical_95';

const storageAuditBuffer: StorageAuditRecord[] = [];

export function recordStorageAudit(entry: Omit<StorageAuditRecord, 'id' | 'timestamp'>): StorageAuditRecord {
  const rec: StorageAuditRecord = {
    id: `saud_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    timestamp: Date.now(),
    action: entry.action,
    actorUid: String(entry.actorUid || 'anonymous').slice(0, 128),
    module: entry.module ? String(entry.module).slice(0, 32) : undefined,
    key: entry.key ? String(entry.key).slice(0, 200) : undefined,
    sizeBytes: typeof entry.sizeBytes === 'number' && Number.isFinite(entry.sizeBytes) ? entry.sizeBytes : undefined,
    outcome: entry.outcome,
    reason: entry.reason ? String(entry.reason).slice(0, 120) : undefined,
  };
  storageAuditBuffer.push(rec);
  if (storageAuditBuffer.length > 250) {
    storageAuditBuffer.shift();
  }
  return rec;
}

export function getRecentStorageAudits(limit = 50): StorageAuditRecord[] {
  return storageAuditBuffer.slice(-Math.max(1, Math.min(200, limit))).reverse();
}

export function evaluateQuotaAlertLevel(usedBytes: number, quotaBytes: number): {
  pct: number;
  level: QuotaAlertLevel;
  labelVi: string;
} {
  if (!Number.isFinite(quotaBytes) || quotaBytes <= 0 || !Number.isFinite(usedBytes) || usedBytes <= 0) {
    return { pct: 0, level: 'ok', labelVi: 'An toàn' };
  }
  const pct = Math.min(100, Number(((usedBytes / quotaBytes) * 100).toFixed(1)));
  if (pct >= 95) return { pct, level: 'critical_95', labelVi: 'Nguy cấp (>= 95% hạn mức)' };
  if (pct >= 85) return { pct, level: 'warn_85', labelVi: 'Cảnh báo cao (>= 85% hạn mức)' };
  if (pct >= 70) return { pct, level: 'warn_70', labelVi: 'Cảnh báo sớm (>= 70% hạn mức)' };
  return { pct, level: 'ok', labelVi: 'An toàn' };
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '0.0.0.0') return true;
  if (host.startsWith('169.254.') || host.startsWith('10.') || host.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  if (host.endsWith('.local') || host.endsWith('.internal')) return true;
  return false;
}

export function validateSupabaseBaseUrl(rawUrl: string): string | null {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (isBlockedHostname(parsed.hostname)) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function resolveSupabaseStorageConfig(
  env: NodeJS.ProcessEnv = process.env
): { ok: true; config: SupabaseStorageConfig } | { ok: false; missingEnvVars: string[]; warning: string } {
  const rawUrl = String(env.SUPABASE_URL || '').trim();
  const bucket = String(env.SUPABASE_STORAGE_BUCKET || DEFAULT_SUPABASE_BUCKET).trim();
  const secretKey = String(env.SUPABASE_SECRET_KEY || '').trim();
  const missing: string[] = [];

  if (!rawUrl) missing.push('SUPABASE_URL');
  if (!bucket) missing.push('SUPABASE_STORAGE_BUCKET');
  if (!secretKey) missing.push('SUPABASE_SECRET_KEY');

  if (missing.length > 0) {
    return {
      ok: false,
      missingEnvVars: missing,
      warning: `Supabase Storage chưa đủ biến môi trường phía server: ${missing.join(', ')}.`,
    };
  }

  const validUrl = validateSupabaseBaseUrl(rawUrl);
  if (!validUrl) {
    return {
      ok: false,
      missingEnvVars: ['SUPABASE_URL'],
      warning: 'SUPABASE_URL phải là URL HTTPS hợp lệ (không chấp nhận localhost/IP nội bộ).',
    };
  }

  if (!/^[a-zA-Z0-9._-]{3,63}$/.test(bucket)) {
    return {
      ok: false,
      missingEnvVars: ['SUPABASE_STORAGE_BUCKET'],
      warning: 'SUPABASE_STORAGE_BUCKET không đúng định dạng hợp lệ.',
    };
  }

  const configuredMax = Number(env.STORAGE_MAX_UPLOAD_BYTES);
  const maxUploadBytes =
    Number.isFinite(configuredMax) && configuredMax > 0
      ? Math.min(configuredMax, 50 * 1024 * 1024)
      : SUPABASE_MAX_UPLOAD_BYTES_DEFAULT;

  return {
    ok: true,
    config: {
      url: validUrl,
      bucket,
      secretKey,
      maxUploadBytes,
    },
  };
}

export function sanitizeOriginalFileName(rawName: string): {
  safeBase: string;
  extension: string;
  blocked: boolean;
} {
  const cleaned = String(rawName || '')
    .replace(/\\/g, '/')
    .split('/')
    .pop() || 'file';
  const noCtrl = cleaned.replace(/[\x00-\x1f\x7f]/g, '').trim();
  const dotIdx = noCtrl.lastIndexOf('.');
  const rawExt = dotIdx > 0 ? noCtrl.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  const rawBase = (dotIdx > 0 ? noCtrl.slice(0, dotIdx) : noCtrl)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);

  return {
    safeBase: rawBase || 'file',
    extension: rawExt,
    blocked: Boolean(rawExt && BLOCKED_EXTENSIONS.has(rawExt)),
  };
}

export function validateUploadFileSpec(params: {
  fileName: string;
  contentType: string;
  sizeBytes: number;
  maxUploadBytes?: number;
}): { ok: true; contentType: string; ext: string; safeFileName: string } | { ok: false; code: 'INVALID_FILE' | 'SIZE_EXCEEDED'; message: string } {
  const maxBytes = params.maxUploadBytes ?? SUPABASE_MAX_UPLOAD_BYTES_DEFAULT;
  const size = Number(params.sizeBytes);
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, code: 'INVALID_FILE', message: 'Kích thước tệp không hợp lệ.' };
  }
  if (size > maxBytes) {
    return {
      ok: false,
      code: 'SIZE_EXCEEDED',
      message: `Tệp vượt quá giới hạn ${(maxBytes / (1024 * 1024)).toFixed(0)} MB của hệ thống.`,
    };
  }
  const normalizedMime = String(params.contentType || '').split(';')[0].trim().toLowerCase();
  const allowedExt = SAFE_STORAGE_MIME_TO_EXT[normalizedMime];
  if (!allowedExt) {
    return {
      ok: false,
      code: 'INVALID_FILE',
      message: `Loại tệp "${normalizedMime || 'unknown'}" không được hỗ trợ hoặc bị chặn vì lý do bảo mật.`,
    };
  }
  const parsed = sanitizeOriginalFileName(params.fileName);
  if (parsed.blocked) {
    return {
      ok: false,
      code: 'INVALID_FILE',
      message: `Định dạng ".${parsed.extension}" bị chặn vì lý do bảo mật.`,
    };
  }
  const finalExt = parsed.extension && !BLOCKED_EXTENSIONS.has(parsed.extension) && parsed.extension.length <= 6
    ? parsed.extension
    : allowedExt;
  return {
    ok: true,
    contentType: normalizedMime,
    ext: finalExt,
    safeFileName: `${parsed.safeBase}.${finalExt}`,
  };
}

export function sanitizeFolderSegment(rawFolder?: string): string {
  if (!rawFolder) return '';
  const parts = String(rawFolder)
    .replace(/\\/g, '/')
    .split('/')
    .map((p) =>
      p
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40)
    )
    .filter((p) => p && p !== '.' && p !== '..');
  return parts.slice(0, 4).join('/');
}

/**
 * Builds a strictly server-controlled object key. Never uses raw client paths.
 */
export function buildServerControlledObjectKey(params: {
  actorUid: string;
  workspaceId?: string;
  module: string;
  safeFileName: string;
  folder?: string;
  now?: Date;
  uuid?: string;
}): string {
  const safeUid = String(params.actorUid || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safeWs = params.workspaceId
    ? String(params.workspaceId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    : '';
  const mod = ALLOWED_STORAGE_MODULES.has(params.module as StorageModuleId)
    ? (params.module as StorageModuleId)
    : 'vinadrive';
  const now = params.now || new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const id = (params.uuid || crypto.randomUUID()).replace(/[^a-zA-Z0-9-]/g, '').slice(0, 36);
  const folderSeg = sanitizeFolderSegment(params.folder);
  const basePrefix = safeWs ? `workspaces/${safeWs}/${mod}` : `users/${safeUid}/${mod}`;
  const datedPrefix = folderSeg ? `${basePrefix}/${folderSeg}` : `${basePrefix}/${yyyy}/${mm}`;
  return `${datedPrefix}/${id}_${params.safeFileName}`;
}

function encodeStoragePath(objectKey: string): string {
  return objectKey
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function resolveSupabaseAuthHeaders(secretKey: string, extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
    ...extra,
  };
}

function toAbsoluteSignedUrl(baseUrl: string, rawPathOrUrl: string): string {
  if (/^https:\/\//i.test(rawPathOrUrl)) return rawPathOrUrl;
  const cleaned = rawPathOrUrl.startsWith('/') ? rawPathOrUrl : `/${rawPathOrUrl}`;
  if (cleaned.startsWith('/storage/v1/')) return `${baseUrl}${cleaned}`;
  return `${baseUrl}/storage/v1${cleaned}`;
}

export class SupabaseStorageProvider {
  private readonly config: SupabaseStorageConfig;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SupabaseStorageConfig, fetchImpl: typeof fetch = globalThis.fetch) {
    this.config = config;
    this.fetchImpl = fetchImpl;
  }

  get bucket(): string {
    return this.config.bucket;
  }

  get maxUploadBytes(): number {
    return this.config.maxUploadBytes;
  }

  private async fetchWithRetry(url: string, init: RequestInit, retries = 1): Promise<Response> {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await this.fetchImpl(url, {
          ...init,
          signal: init.signal ?? AbortSignal.timeout(15_000),
        });
        if (attempt < retries && (res.status === 429 || res.status >= 502)) {
          await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
          continue;
        }
        return res;
      } catch (err) {
        lastErr = err;
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
        }
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('SUPABASE_NETWORK_ERROR');
  }

  /**
   * Probes the configured Supabase bucket metadata to confirm live connectivity & private status.
   * Never leaks the secret key or raw internal headers.
   */
  async probeBucket(): Promise<{
    ok: boolean;
    reachable: boolean;
    bucketExists: boolean;
    isPrivate: boolean | null;
    httpStatus?: number;
    latencyMs: number;
    error?: string;
  }> {
    const start = Date.now();
    try {
      const res = await this.fetchWithRetry(
        `${this.config.url}/storage/v1/bucket/${encodeURIComponent(this.config.bucket)}`,
        {
          method: 'GET',
          headers: resolveSupabaseAuthHeaders(this.config.secretKey),
        },
        0
      );
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        return {
          ok: false,
          reachable: true,
          bucketExists: res.status !== 404,
          isPrivate: null,
          httpStatus: res.status,
          latencyMs,
          error: res.status === 404
            ? `Không tìm thấy bucket "${this.config.bucket}" trên Supabase.`
            : `Supabase từ chối truy vấn bucket (HTTP ${res.status}).`,
        };
      }
      const data = (await res.json().catch(() => ({}))) as { public?: boolean; name?: string; id?: string };
      const isPrivate = typeof data.public === 'boolean' ? !data.public : null;
      return {
        ok: true,
        reachable: true,
        bucketExists: true,
        isPrivate,
        httpStatus: res.status,
        latencyMs,
        error: isPrivate === false
          ? 'CẢNH BÁO: Bucket đang đặt Public! Vui lòng chuyển sang Private trong Supabase Dashboard.'
          : undefined,
      };
    } catch (err) {
      return {
        ok: false,
        reachable: false,
        bucketExists: false,
        isPrivate: null,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : 'Không kết nối được Supabase Storage.',
      };
    }
  }

  /**
   * Issues a short-lived direct upload URL so browsers upload up to 10 MB directly
   * to Supabase private storage without hitting Vercel's 4.5 MB serverless body limit.
   */
  async createSignedUploadUrl(
    objectKey: string,
    options: { upsert?: boolean } = {}
  ): Promise<{ ok: true; signedUrl: string; token: string; key: string } | { ok: false; httpStatus?: number; error: string }> {
    const encoded = encodeStoragePath(objectKey);
    const url = `${this.config.url}/storage/v1/object/upload/sign/${encodeURIComponent(this.config.bucket)}/${encoded}`;
    try {
      const res = await this.fetchWithRetry(url, {
        method: 'POST',
        headers: resolveSupabaseAuthHeaders(this.config.secretKey, {
          'Content-Type': 'application/json',
          ...(options.upsert ? { 'x-upsert': 'true' } : {}),
        }),
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        return {
          ok: false,
          httpStatus: res.status,
          error: `Không thể tạo signed upload URL trên Supabase (HTTP ${res.status}).`,
        };
      }
      const data = (await res.json().catch(() => ({}))) as { url?: string; token?: string };
      if (!data.url) {
        return { ok: false, error: 'Phản hồi signed upload URL từ Supabase không hợp lệ.' };
      }
      const signedUrl = toAbsoluteSignedUrl(this.config.url, data.url);
      let token = String(data.token || '');
      if (!token) {
        try {
          token = new URL(signedUrl).searchParams.get('token') || '';
        } catch {
          token = '';
        }
      }
      return { ok: true, signedUrl, token, key: objectKey };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Lỗi kết nối khi tạo signed upload URL.',
      };
    }
  }

  /**
   * Server-side upload for small objects (<= 4 MB) or internal server tasks.
   */
  async putObject(
    objectKey: string,
    buffer: Buffer,
    contentType: string,
    upsert = false
  ): Promise<{ ok: true; key: string; etag?: string } | { ok: false; httpStatus?: number; error: string }> {
    const encoded = encodeStoragePath(objectKey);
    const url = `${this.config.url}/storage/v1/object/${encodeURIComponent(this.config.bucket)}/${encoded}`;
    try {
      const res = await this.fetchWithRetry(url, {
        method: 'POST',
        headers: resolveSupabaseAuthHeaders(this.config.secretKey, {
          'Content-Type': contentType,
          'x-upsert': upsert ? 'true' : 'false',
        }),
        body: new Uint8Array(buffer),
      });
      if (!res.ok) {
        return {
          ok: false,
          httpStatus: res.status,
          error: `Supabase Storage từ chối tải lên (HTTP ${res.status}).`,
        };
      }
      const data = (await res.json().catch(() => ({}))) as { Id?: string; Key?: string };
      return { ok: true, key: objectKey, etag: data.Id };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Lỗi kết nối khi tải lên Supabase Storage.',
      };
    }
  }

  /**
   * Verifies object metadata directly from Supabase private storage after upload.
   */
  async getObjectInfo(objectKey: string): Promise<{ ok: true; info: SupabaseObjectInfo } | { ok: false; httpStatus?: number; error: string }> {
    const encoded = encodeStoragePath(objectKey);
    const infoUrl = `${this.config.url}/storage/v1/object/info/authenticated/${encodeURIComponent(this.config.bucket)}/${encoded}`;
    try {
      const res = await this.fetchWithRetry(infoUrl, {
        method: 'GET',
        headers: resolveSupabaseAuthHeaders(this.config.secretKey),
      }, 0);
      if (res.status === 404) {
        return {
          ok: true,
          info: { key: objectKey, exists: false, sizeBytes: 0, contentType: '' },
        };
      }
      if (!res.ok) {
        return {
          ok: false,
          httpStatus: res.status,
          error: `Không thể xác minh metadata tệp (HTTP ${res.status}).`,
        };
      }
      const data = (await res.json().catch(() => ({}))) as {
        size?: number;
        contentType?: string;
        metadata?: { size?: number; mimetype?: string; eTag?: string };
        lastModified?: string;
        eTag?: string;
      };
      const sizeBytes = Number(data.size ?? data.metadata?.size ?? 0);
      const contentType = String(data.contentType || data.metadata?.mimetype || 'application/octet-stream');
      return {
        ok: true,
        info: {
          key: objectKey,
          exists: true,
          sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : 0,
          contentType,
          lastModified: data.lastModified,
          etag: data.eTag || data.metadata?.eTag,
        },
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Lỗi kết nối khi kiểm tra metadata tệp.',
      };
    }
  }

  /**
   * Generates a short-lived signed download URL for an authorized private object.
   */
  async createSignedDownloadUrl(
    objectKey: string,
    expiresInSec = DEFAULT_SIGNED_DOWNLOAD_TTL_SEC,
    downloadFileName?: string
  ): Promise<{ ok: true; signedUrl: string; expiresInSec: number; expSec: number } | { ok: false; httpStatus?: number; error: string }> {
    const ttl = Math.max(30, Math.min(MAX_SIGNED_DOWNLOAD_TTL_SEC, Math.floor(expiresInSec || DEFAULT_SIGNED_DOWNLOAD_TTL_SEC)));
    const encoded = encodeStoragePath(objectKey);
    const url = `${this.config.url}/storage/v1/object/sign/${encodeURIComponent(this.config.bucket)}/${encoded}`;
    try {
      const payload: Record<string, unknown> = { expiresIn: ttl };
      if (downloadFileName) {
        payload.download = sanitizeOriginalFileName(downloadFileName).safeBase;
      }
      const res = await this.fetchWithRetry(url, {
        method: 'POST',
        headers: resolveSupabaseAuthHeaders(this.config.secretKey, {
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return {
          ok: false,
          httpStatus: res.status,
          error: `Không thể tạo signed download URL (HTTP ${res.status}).`,
        };
      }
      const data = (await res.json().catch(() => ({}))) as { signedURL?: string; signedUrl?: string };
      const rawSigned = data.signedURL || data.signedUrl;
      if (!rawSigned) {
        return { ok: false, error: 'Supabase không trả về signed URL hợp lệ.' };
      }
      return {
        ok: true,
        signedUrl: toAbsoluteSignedUrl(this.config.url, rawSigned),
        expiresInSec: ttl,
        expSec: Math.floor(Date.now() / 1000) + ttl,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Lỗi kết nối khi tạo signed download URL.',
      };
    }
  }

  /**
   * Lists objects/folders strictly under a server-validated prefix.
   */
  async listObjects(
    prefix: string,
    options: { limit?: number; offset?: number; search?: string } = {}
  ): Promise<{ ok: true; entries: SupabaseListEntry[] } | { ok: false; httpStatus?: number; error: string }> {
    const cleanPrefix = String(prefix || '').replace(/^\/+|\/+$/g, '');
    const url = `${this.config.url}/storage/v1/object/list/${encodeURIComponent(this.config.bucket)}`;
    try {
      const res = await this.fetchWithRetry(url, {
        method: 'POST',
        headers: resolveSupabaseAuthHeaders(this.config.secretKey, {
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
          prefix: cleanPrefix,
          limit: Math.max(1, Math.min(200, options.limit ?? 100)),
          offset: Math.max(0, options.offset ?? 0),
          sortBy: { column: 'updated_at', order: 'desc' },
          ...(options.search ? { search: String(options.search).slice(0, 64) } : {}),
        }),
      });
      if (!res.ok) {
        return {
          ok: false,
          httpStatus: res.status,
          error: `Không thể liệt kê tệp từ Supabase (HTTP ${res.status}).`,
        };
      }
      const rows = (await res.json().catch(() => [])) as Array<{
        name?: string;
        id?: string | null;
        updated_at?: string;
        metadata?: { size?: number; mimetype?: string } | null;
      }>;
      const entries: SupabaseListEntry[] = rows
        .filter((r) => typeof r.name === 'string' && r.name.length > 0 && r.name !== '.emptyFolderPlaceholder')
        .map((r) => {
          const name = String(r.name);
          const isFolder = !r.id && !r.metadata;
          return {
            name,
            key: cleanPrefix ? `${cleanPrefix}/${name}` : name,
            isFolder,
            sizeBytes: Number(r.metadata?.size || 0),
            contentType: r.metadata?.mimetype,
            updatedAt: r.updated_at,
          };
        });
      return { ok: true, entries };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Lỗi kết nối khi liệt kê tệp trên Supabase.',
      };
    }
  }

  /**
   * Deletes one or more verified keys from Supabase private storage.
   */
  async deleteObjects(keys: string[]): Promise<{ ok: true; deletedCount: number } | { ok: false; httpStatus?: number; error: string }> {
    const cleanKeys = keys.filter(Boolean);
    if (cleanKeys.length === 0) return { ok: true, deletedCount: 0 };
    const url = `${this.config.url}/storage/v1/object/${encodeURIComponent(this.config.bucket)}`;
    try {
      const res = await this.fetchWithRetry(url, {
        method: 'DELETE',
        headers: resolveSupabaseAuthHeaders(this.config.secretKey, {
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({ prefixes: cleanKeys }),
      });
      if (!res.ok) {
        return {
          ok: false,
          httpStatus: res.status,
          error: `Không thể xóa tệp trên Supabase (HTTP ${res.status}).`,
        };
      }
      return { ok: true, deletedCount: cleanKeys.length };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Lỗi kết nối khi xóa tệp trên Supabase.',
      };
    }
  }

  /**
   * Recursively measures real file count and bytes for a scoped prefix (bounded BFS to protect quotas).
   */
  async measureUsage(prefix = '', maxFolders = 30): Promise<{
    measured: boolean;
    fileCount: number;
    totalBytes: number;
    truncated: boolean;
    error?: string;
  }> {
    let fileCount = 0;
    let totalBytes = 0;
    let truncated = false;
    const queue: string[] = [String(prefix || '').replace(/^\/+|\/+$/g, '')];
    let visited = 0;

    while (queue.length > 0) {
      if (visited >= maxFolders) {
        truncated = true;
        break;
      }
      const current = queue.shift() as string;
      visited++;
      const listed = await this.listObjects(current, { limit: 200, offset: 0 });
      if (!listed.ok) {
        return { measured: false, fileCount: 0, totalBytes: 0, truncated: false, error: listed.error };
      }
      for (const entry of listed.entries) {
        if (entry.isFolder) {
          queue.push(entry.key);
        } else {
          fileCount++;
          totalBytes += Math.max(0, entry.sizeBytes);
        }
      }
      if (listed.entries.length >= 200) truncated = true;
    }

    return { measured: true, fileCount, totalBytes, truncated };
  }
}

export function createSupabaseStorageProvider(
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl?: typeof fetch
): { ok: true; provider: SupabaseStorageProvider } | { ok: false; missingEnvVars: string[]; warning: string } {
  const cfg = resolveSupabaseStorageConfig(env);
  if (!cfg.ok) return cfg;
  return { ok: true, provider: new SupabaseStorageProvider(cfg.config, fetchImpl) };
}
