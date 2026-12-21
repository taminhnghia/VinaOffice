import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export type StorageProviderKind = 'firebase_storage' | 'r2_s3' | 'ephemeral_local' | 'unconfigured';

export interface StorageObjectMetadata {
  key: string;
  bucket: string;
  provider: StorageProviderKind;
  durable: boolean;
  sizeBytes: number;
  contentType: string;
  sha256: string;
  ownerId: string;
  workspaceId?: string;
  visibility: 'private' | 'workspace' | 'public';
  createdAt: number;
  url: string;
  legacySource?: string;
}

export interface StorageReadiness {
  provider: StorageProviderKind;
  durable: boolean;
  configured: boolean;
  resumableSupported: boolean;
  maxUploadBytes: number;
  defaultUserQuotaBytes: number;
  missingEnvVars: string[];
  warning?: string;
}

export interface ResumableSession {
  sessionId: string;
  key: string;
  ownerId: string;
  contentType: string;
  totalBytes: number;
  chunkSizeBytes: number;
  receivedBytes: number;
  expectedSha256?: string;
  createdAt: number;
  expiresAt: number;
}

export interface MigrationManifestEntry {
  legacyPath: string;
  targetKey: string;
  sha256: string;
  sizeBytes: number;
  status: 'planned' | 'migrated' | 'verified' | 'rolled_back' | 'skipped';
  migratedAt?: number;
  rollbackAvailable: boolean;
  error?: string;
}

export interface MigrationManifest {
  version: '1.0';
  createdAt: number;
  dryRun: boolean;
  provider: StorageProviderKind;
  entries: MigrationManifestEntry[];
}

export const ALLOWED_MEDIA_MIME_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/ogg': 'ogg',
  'audio/webm': 'weba',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
};

const MAX_UPLOAD_BYTES_DEFAULT = 28 * 1024 * 1024;
const DEFAULT_USER_QUOTA_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

export function computeSha256Hex(buffer: Buffer | Uint8Array): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function sanitizeStorageKey(rawKey: string): string | null {
  const normalized = String(rawKey || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .trim();
  if (!normalized || normalized.length > 240) return null;
  if (normalized.includes('..') || /[\x00-\x1f]/.test(normalized)) return null;
  if (!/^[a-zA-Z0-9/_.-]+$/.test(normalized)) return null;
  return normalized;
}

export function getStorageReadiness(env: NodeJS.ProcessEnv = process.env): StorageReadiness {
  const requested = String(env.STORAGE_PROVIDER || '').trim().toLowerCase();
  const maxUploadBytes = Number(env.STORAGE_MAX_UPLOAD_BYTES) || MAX_UPLOAD_BYTES_DEFAULT;
  const defaultUserQuotaBytes = Number(env.STORAGE_USER_QUOTA_BYTES) || DEFAULT_USER_QUOTA_BYTES;

  const s3Vars = ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'];
  const missingS3 = s3Vars.filter((k) => !String(env[k] || '').trim());

  if (requested === 'r2_s3' || requested === 's3' || requested === 'r2' || (!requested && missingS3.length === 0)) {
    if (missingS3.length === 0) {
      return {
        provider: 'r2_s3',
        durable: true,
        configured: true,
        resumableSupported: true,
        maxUploadBytes,
        defaultUserQuotaBytes,
        missingEnvVars: [],
      };
    }
    return {
      provider: 'unconfigured',
      durable: false,
      configured: false,
      resumableSupported: false,
      maxUploadBytes,
      defaultUserQuotaBytes,
      missingEnvVars: missingS3,
      warning: `S3/R2 storage chưa đủ biến môi trường: ${missingS3.join(', ')}.`,
    };
  }

  const fbBucket = String(env.FIREBASE_STORAGE_BUCKET || env.VITE_FIREBASE_STORAGE_BUCKET || '').trim();
  if (requested === 'firebase_storage' || (!requested && fbBucket && env.FIREBASE_STORAGE_SERVICE_ACCOUNT)) {
    const missingFb: string[] = [];
    if (!fbBucket) missingFb.push('FIREBASE_STORAGE_BUCKET');
    if (missingFb.length === 0) {
      const hasAdminCreds = Boolean(
        String(env.FIREBASE_STORAGE_SERVICE_ACCOUNT || env.GOOGLE_APPLICATION_CREDENTIALS || '').trim()
      );
      if (hasAdminCreds) {
        return {
          provider: 'firebase_storage',
          durable: true,
          configured: true,
          resumableSupported: true,
          maxUploadBytes,
          defaultUserQuotaBytes,
          missingEnvVars: [],
        };
      }
      return {
        provider: 'unconfigured',
        durable: false,
        configured: false,
        resumableSupported: false,
        maxUploadBytes,
        defaultUserQuotaBytes,
        missingEnvVars: ['FIREBASE_STORAGE_SERVICE_ACCOUNT'],
        warning:
          'Đã khai báo bucket Firebase Storage nhưng chưa cấu hình credential phía server (FIREBASE_STORAGE_SERVICE_ACCOUNT hoặc chuyển sang R2/S3).',
      };
    }
    return {
      provider: 'unconfigured',
      durable: false,
      configured: false,
      resumableSupported: false,
      maxUploadBytes,
      defaultUserQuotaBytes,
      missingEnvVars: missingFb,
      warning: `Thiếu cấu hình Firebase Storage: ${missingFb.join(', ')}.`,
    };
  }

  const allowEphemeral = String(env.STORAGE_ALLOW_EPHEMERAL_FALLBACK || '').toLowerCase() === 'true';
  if (allowEphemeral) {
    return {
      provider: 'ephemeral_local',
      durable: false,
      configured: true,
      resumableSupported: false,
      maxUploadBytes,
      defaultUserQuotaBytes,
      missingEnvVars: [...s3Vars, 'FIREBASE_STORAGE_BUCKET'],
      warning:
        'Đang dùng thư mục tạm ephemeral_local (chỉ phù hợp dev/preview). Dữ liệu media có thể mất khi container khởi động lại.',
    };
  }

  return {
    provider: 'unconfigured',
    durable: false,
    configured: false,
    resumableSupported: false,
    maxUploadBytes,
    defaultUserQuotaBytes,
    missingEnvVars: s3Vars,
    warning:
      'Chưa cấu hình kho lưu trữ bền vững (Firebase Storage / Cloudflare R2 / S3). Hệ thống không giả lập upload thành công.',
  };
}

// In-memory quota tracker (replace with Firestore/DB-backed ledger in production multi-instance deployments)
const userUsageBytes = new Map<string, number>();

export function checkAndReserveQuota(
  ownerId: string,
  incomingBytes: number,
  quotaBytes = DEFAULT_USER_QUOTA_BYTES,
  alreadyUsedBytes?: number
): { allowed: boolean; usedBytes: number; quotaBytes: number; remainingBytes: number } {
  const safeOwner = String(ownerId || 'anonymous').slice(0, 128);
  const current = alreadyUsedBytes ?? userUsageBytes.get(safeOwner) ?? 0;
  if (incomingBytes < 0 || !Number.isFinite(incomingBytes)) {
    return { allowed: false, usedBytes: current, quotaBytes, remainingBytes: Math.max(0, quotaBytes - current) };
  }
  const projected = current + incomingBytes;
  if (projected > quotaBytes) {
    return {
      allowed: false,
      usedBytes: current,
      quotaBytes,
      remainingBytes: Math.max(0, quotaBytes - current),
    };
  }
  userUsageBytes.set(safeOwner, projected);
  return {
    allowed: true,
    usedBytes: projected,
    quotaBytes,
    remainingBytes: Math.max(0, quotaBytes - projected),
  };
}

export function releaseQuota(ownerId: string, bytes: number): void {
  const safeOwner = String(ownerId || 'anonymous').slice(0, 128);
  const current = userUsageBytes.get(safeOwner) ?? 0;
  userUsageBytes.set(safeOwner, Math.max(0, current - Math.max(0, bytes)));
}

/**
 * Minimal AWS SigV4 presigned PUT request builder for S3-compatible / Cloudflare R2 storage (zero extra deps).
 */
export function buildS3SignedPutRequest(params: {
  endpoint: string;
  bucket: string;
  key: string;
  contentType: string;
  payloadSha256: string;
  accessKeyId: string;
  secretAccessKey: string;
  region?: string;
  now?: Date;
}): { url: string; headers: Record<string, string> } {
  const region = params.region || 'auto';
  const service = 's3';
  const now = params.now || new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);

  const base = params.endpoint.replace(/\/+$/, '');
  const parsedUrl = new URL(`${base}/${params.bucket}/${params.key}`);
  const host = parsedUrl.host;

  const canonicalHeaders =
    `content-type:${params.contentType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${params.payloadSha256}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    parsedUrl.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    params.payloadSha256,
  ].join('\n');

  const sha256Hex = (data: string) => crypto.createHash('sha256').update(data, 'utf8').digest('hex');
  const hmac = (key: Buffer | string, data: string) => crypto.createHmac('sha256', key).update(data, 'utf8').digest();

  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmac(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: parsedUrl.toString(),
    headers: {
      'Content-Type': params.contentType,
      'x-amz-content-sha256': params.payloadSha256,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
  };
}

export async function putObjectViaAdapter(params: {
  key: string;
  buffer: Buffer;
  contentType: string;
  ownerId: string;
  workspaceId?: string;
  visibility?: 'private' | 'workspace' | 'public';
  expectedSha256?: string;
  ephemeralDir?: string;
  env?: NodeJS.ProcessEnv;
}): Promise<
  | { ok: true; metadata: StorageObjectMetadata }
  | { ok: false; code: 'CONFIG_REQUIRED' | 'INVALID_KEY' | 'CHECKSUM_MISMATCH' | 'QUOTA_EXCEEDED' | 'SIZE_EXCEEDED' | 'UPLOAD_FAILED'; message: string; missingEnvVars?: string[] }
> {
  const env = params.env || process.env;
  const safeKey = sanitizeStorageKey(params.key);
  if (!safeKey) {
    return { ok: false, code: 'INVALID_KEY', message: 'Đường dẫn lưu trữ không hợp lệ.' };
  }

  const readiness = getStorageReadiness(env);
  if (params.buffer.length > readiness.maxUploadBytes) {
    return {
      ok: false,
      code: 'SIZE_EXCEEDED',
      message: `Tệp vượt quá giới hạn ${(readiness.maxUploadBytes / (1024 * 1024)).toFixed(0)}MB.`,
    };
  }

  const sha256 = computeSha256Hex(params.buffer);
  if (params.expectedSha256 && params.expectedSha256.toLowerCase() !== sha256.toLowerCase()) {
    return {
      ok: false,
      code: 'CHECKSUM_MISMATCH',
      message: 'Mã kiểm tra SHA-256 không khớp. Tệp có thể bị lỗi trong quá trình tải lên.',
    };
  }

  if (readiness.provider === 'unconfigured') {
    return {
      ok: false,
      code: 'CONFIG_REQUIRED',
      message: readiness.warning || 'Chưa cấu hình kho lưu trữ bền vững.',
      missingEnvVars: readiness.missingEnvVars,
    };
  }

  const quota = checkAndReserveQuota(params.ownerId, params.buffer.length, readiness.defaultUserQuotaBytes);
  if (!quota.allowed) {
    return {
      ok: false,
      code: 'QUOTA_EXCEEDED',
      message: 'Đã vượt quá dung lượng lưu trữ cho phép của tài khoản.',
    };
  }

  if (readiness.provider === 'r2_s3') {
    try {
      const bucket = String(env.S3_BUCKET || '').trim();
      const signed = buildS3SignedPutRequest({
        endpoint: String(env.S3_ENDPOINT || ''),
        bucket,
        key: safeKey,
        contentType: params.contentType,
        payloadSha256: sha256,
        accessKeyId: String(env.S3_ACCESS_KEY_ID || ''),
        secretAccessKey: String(env.S3_SECRET_ACCESS_KEY || ''),
        region: String(env.S3_REGION || 'auto'),
      });
      const resp = await fetch(signed.url, {
        method: 'PUT',
        headers: signed.headers,
        body: new Uint8Array(params.buffer),
        signal: AbortSignal.timeout(25_000),
      });
      if (!resp.ok) {
        releaseQuota(params.ownerId, params.buffer.length);
        return {
          ok: false,
          code: 'UPLOAD_FAILED',
          message: `Kho lưu trữ S3/R2 từ chối tải lên (HTTP ${resp.status}).`,
        };
      }
      const publicBase = String(env.STORAGE_PUBLIC_BASE_URL || '').replace(/\/+$/, '');
      const url = publicBase ? `${publicBase}/${safeKey}` : `/api/storage/object?key=${encodeURIComponent(safeKey)}`;
      return {
        ok: true,
        metadata: {
          key: safeKey,
          bucket,
          provider: 'r2_s3',
          durable: true,
          sizeBytes: params.buffer.length,
          contentType: params.contentType,
          sha256,
          ownerId: params.ownerId,
          workspaceId: params.workspaceId,
          visibility: params.visibility || 'private',
          createdAt: Date.now(),
          url,
        },
      };
    } catch (err) {
      releaseQuota(params.ownerId, params.buffer.length);
      return {
        ok: false,
        code: 'UPLOAD_FAILED',
        message: err instanceof Error ? err.message : 'Lỗi kết nối kho lưu trữ S3/R2.',
      };
    }
  }

  if (readiness.provider === 'ephemeral_local') {
    try {
      const baseDir = path.resolve(params.ephemeralDir || path.join(os.tmpdir(), 'vinaoffice-social-media'));
      fs.mkdirSync(baseDir, { recursive: true });
      const flatName = path.basename(safeKey);
      const target = path.resolve(baseDir, flatName);
      if (!target.startsWith(baseDir + path.sep)) {
        releaseQuota(params.ownerId, params.buffer.length);
        return { ok: false, code: 'INVALID_KEY', message: 'Đường dẫn tệp vượt phạm vi cho phép.' };
      }
      fs.writeFileSync(target, params.buffer);
      return {
        ok: true,
        metadata: {
          key: safeKey,
          bucket: 'ephemeral_local',
          provider: 'ephemeral_local',
          durable: false,
          sizeBytes: params.buffer.length,
          contentType: params.contentType,
          sha256,
          ownerId: params.ownerId,
          workspaceId: params.workspaceId,
          visibility: params.visibility || 'public',
          createdAt: Date.now(),
          url: `/api/social/media/${flatName}`,
          legacySource: target,
        },
      };
    } catch {
      releaseQuota(params.ownerId, params.buffer.length);
      return { ok: false, code: 'UPLOAD_FAILED', message: 'Không thể ghi tệp vào thư mục tạm.' };
    }
  }

  releaseQuota(params.ownerId, params.buffer.length);
  return {
    ok: false,
    code: 'CONFIG_REQUIRED',
    message: 'Adapter Firebase Storage cần credential Admin/Signed URL phía server để ghi tệp bền vững.',
    missingEnvVars: ['FIREBASE_STORAGE_SERVICE_ACCOUNT'],
  };
}

/**
 * Generates a dry-run migration manifest for moving legacy VinaBook os.tmpdir() media
 * into durable object storage with checksum verification and rollback tracking.
 */
export function planLegacyMediaMigration(
  legacyDir: string,
  targetPrefix = 'vinabook/media/migrated'
): MigrationManifest {
  const readiness = getStorageReadiness();
  const entries: MigrationManifestEntry[] = [];
  if (fs.existsSync(legacyDir)) {
    const files = fs.readdirSync(legacyDir).sort();
    for (const file of files) {
      if (!/^[a-zA-Z0-9_-]+\.(mp4|webm|mov|ogg|weba|m4a|mp3|png|jpg|jpeg|webp)$/i.test(file)) {
        continue;
      }
      const fullPath = path.join(legacyDir, file);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
      const buf = fs.readFileSync(fullPath);
      entries.push({
        legacyPath: fullPath,
        targetKey: `${targetPrefix}/${file}`,
        sha256: computeSha256Hex(buf),
        sizeBytes: stat.size,
        status: 'planned',
        rollbackAvailable: true,
      });
    }
  }
  return {
    version: '1.0',
    createdAt: Date.now(),
    dryRun: true,
    provider: readiness.provider,
    entries,
  };
}

export function rollbackMigrationManifest(manifest: MigrationManifest): MigrationManifest {
  return {
    ...manifest,
    entries: manifest.entries.map((entry) =>
      entry.status === 'migrated' || entry.status === 'verified'
        ? { ...entry, status: 'rolled_back' }
        : entry
    ),
  };
}
