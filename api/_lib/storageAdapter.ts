import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

import {
  DEFAULT_SUPABASE_BUCKET,
  SAFE_STORAGE_MIME_TO_EXT,
  SUPABASE_MAX_UPLOAD_BYTES_DEFAULT,
  createSupabaseStorageProvider,
  resolveSupabaseStorageConfig,
} from './supabaseStorageProvider.ts';

export type StorageProviderKind = 'supabase' | 'firebase_storage' | 'r2_s3' | 'ephemeral_local' | 'unconfigured';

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
  directUploadSupported?: boolean;
  privateBucketExpected?: boolean;
  bucket?: string;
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

export const ALLOWED_MEDIA_MIME_EXT: Record<string, string> = { ...SAFE_STORAGE_MIME_TO_EXT };

const MAX_UPLOAD_BYTES_DEFAULT = SUPABASE_MAX_UPLOAD_BYTES_DEFAULT; // 10 MB/file
const DEFAULT_USER_QUOTA_BYTES = 1024 * 1024 * 1024; // 1 GB free-tier friendly cap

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

  // Primary V4.8.1 Hybrid Storage: Supabase Private Bucket (zero Blaze requirement)
  const supabaseCheck = resolveSupabaseStorageConfig(env);
  if (requested === 'supabase' || (!requested && supabaseCheck.ok)) {
    if (supabaseCheck.ok) {
      return {
        provider: 'supabase',
        durable: true,
        configured: true,
        resumableSupported: true,
        directUploadSupported: true,
        privateBucketExpected: true,
        bucket: supabaseCheck.config.bucket,
        maxUploadBytes: supabaseCheck.config.maxUploadBytes,
        defaultUserQuotaBytes,
        missingEnvVars: [],
      };
    }
    return {
      provider: 'unconfigured',
      durable: false,
      configured: false,
      resumableSupported: false,
      directUploadSupported: false,
      privateBucketExpected: true,
      bucket: String(env.SUPABASE_STORAGE_BUCKET || DEFAULT_SUPABASE_BUCKET).trim() || DEFAULT_SUPABASE_BUCKET,
      maxUploadBytes,
      defaultUserQuotaBytes,
      missingEnvVars: supabaseCheck.missingEnvVars,
      warning: supabaseCheck.warning,
    };
  }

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
    directUploadSupported: false,
    privateBucketExpected: true,
    maxUploadBytes,
    defaultUserQuotaBytes,
    missingEnvVars: ['SUPABASE_URL', 'SUPABASE_STORAGE_BUCKET', 'SUPABASE_SECRET_KEY'],
    warning:
      'Chưa cấu hình kho lưu trữ bền vững (Supabase Storage private bucket / R2 / S3). Hệ thống không giả lập upload thành công.',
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

  if (readiness.provider === 'supabase') {
    const providerRes = createSupabaseStorageProvider(env);
    if (!providerRes.ok) {
      releaseQuota(params.ownerId, params.buffer.length);
      return {
        ok: false,
        code: 'CONFIG_REQUIRED',
        message: providerRes.warning,
        missingEnvVars: providerRes.missingEnvVars,
      };
    }
    const uploadRes = await providerRes.provider.putObject(safeKey, params.buffer, params.contentType, false);
    if (!uploadRes.ok) {
      releaseQuota(params.ownerId, params.buffer.length);
      return {
        ok: false,
        code: 'UPLOAD_FAILED',
        message: uploadRes.error,
      };
    }
    return {
      ok: true,
      metadata: {
        key: safeKey,
        bucket: providerRes.provider.bucket,
        provider: 'supabase',
        durable: true,
        sizeBytes: params.buffer.length,
        contentType: params.contentType,
        sha256,
        ownerId: params.ownerId,
        workspaceId: params.workspaceId,
        visibility: 'private',
        createdAt: Date.now(),
        url: `/api/storage/download-url?key=${encodeURIComponent(safeKey)}`,
      },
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

// ---------------------------------------------------------------------------
// Signed Private Access Tokens, Expiring Share Links & Resumable Sessions
// ---------------------------------------------------------------------------

export interface SignedAccessClaims {
  key: string;
  actorUid: string;
  scope: 'download' | 'upload' | 'share';
  expSec: number;
  visibility?: 'private' | 'workspace' | 'public';
}

function resolveSigningSecret(env: NodeJS.ProcessEnv = process.env): string {
  const configured = String(env.STORAGE_SIGNING_SECRET || '').trim();
  if (configured) return configured;
  return '';
}

export function createSignedStorageToken(
  claims: Omit<SignedAccessClaims, 'expSec'> & { ttlSec?: number },
  env: NodeJS.ProcessEnv = process.env,
  nowSec = Math.floor(Date.now() / 1000)
): { ok: true; token: string; expSec: number } | { ok: false; code: 'CONFIG_REQUIRED'; message: string } {
  const safeKey = sanitizeStorageKey(claims.key);
  if (!safeKey) {
    return { ok: false, code: 'CONFIG_REQUIRED', message: 'Khóa lưu trữ không hợp lệ.' };
  }
  const secret = resolveSigningSecret(env);
  if (!secret) {
    return {
      ok: false,
      code: 'CONFIG_REQUIRED',
      message: 'Thiếu STORAGE_SIGNING_SECRET phía server để ký URL riêng tư.',
    };
  }
  const ttlSec = Math.max(60, Math.min(7 * 86_400, claims.ttlSec ?? 900));
  const payload: SignedAccessClaims = {
    key: safeKey,
    actorUid: String(claims.actorUid || '').slice(0, 128),
    scope: claims.scope,
    visibility: claims.visibility || 'private',
    expSec: nowSec + ttlSec,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded, 'utf8').digest('base64url');
  return { ok: true, token: `${encoded}.${sig}`, expSec: payload.expSec };
}

export function verifySignedStorageToken(
  token: string,
  env: NodeJS.ProcessEnv = process.env,
  nowSec = Math.floor(Date.now() / 1000)
): { ok: true; claims: SignedAccessClaims } | { ok: false; reason: 'CONFIG_REQUIRED' | 'MALFORMED' | 'INVALID_SIGNATURE' | 'EXPIRED' } {
  const secret = resolveSigningSecret(env);
  if (!secret) return { ok: false, reason: 'CONFIG_REQUIRED' };
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return { ok: false, reason: 'MALFORMED' };
  const [encoded, providedSig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded, 'utf8').digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'INVALID_SIGNATURE' };
  }
  try {
    const claims = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedAccessClaims;
    if (!claims || typeof claims.expSec !== 'number' || claims.expSec <= nowSec) {
      return { ok: false, reason: 'EXPIRED' };
    }
    if (!sanitizeStorageKey(claims.key)) return { ok: false, reason: 'MALFORMED' };
    return { ok: true, claims };
  } catch {
    return { ok: false, reason: 'MALFORMED' };
  }
}

export interface FileVersionEntry {
  version: number;
  sha256: string;
  sizeBytes: number;
  storageKey: string;
  createdAt: number;
  createdBy: string;
}

export interface ManagedFileRecord {
  fileId: string;
  name: string;
  ownerId: string;
  workspaceId?: string;
  visibility: 'private' | 'workspace' | 'public';
  currentVersion: number;
  versions: FileVersionEntry[];
  trashedAt?: number | null;
  deletedBy?: string | null;
}

export function appendFileVersion(
  record: ManagedFileRecord,
  entry: Omit<FileVersionEntry, 'version'>
): ManagedFileRecord {
  const nextVersion = record.currentVersion + 1;
  return {
    ...record,
    currentVersion: nextVersion,
    versions: [...record.versions, { ...entry, version: nextVersion }],
  };
}

export function moveFileToTrash(record: ManagedFileRecord, actorUid: string, nowMs = Date.now()): ManagedFileRecord {
  return { ...record, trashedAt: nowMs, deletedBy: actorUid };
}

export function restoreFileFromTrash(record: ManagedFileRecord): ManagedFileRecord {
  return { ...record, trashedAt: null, deletedBy: null };
}

const activeSessions = new Map<string, { meta: ResumableSession; chunks: Map<number, Buffer> }>();

export function createResumableSession(params: {
  key: string;
  ownerId: string;
  contentType: string;
  totalBytes: number;
  chunkSizeBytes?: number;
  expectedSha256?: string;
  ttlMs?: number;
}): { ok: true; session: ResumableSession } | { ok: false; code: 'INVALID_KEY' | 'SIZE_EXCEEDED'; message: string } {
  const safeKey = sanitizeStorageKey(params.key);
  if (!safeKey) return { ok: false, code: 'INVALID_KEY', message: 'Đường dẫn lưu trữ không hợp lệ.' };
  const maxBytes = Number(process.env.STORAGE_MAX_UPLOAD_BYTES) || MAX_UPLOAD_BYTES_DEFAULT;
  if (params.totalBytes <= 0 || params.totalBytes > maxBytes) {
    return { ok: false, code: 'SIZE_EXCEEDED', message: `Dung lượng phiên tải lên phải nằm trong khoảng 1..${maxBytes} bytes.` };
  }
  const now = Date.now();
  const session: ResumableSession = {
    sessionId: `rs_${now}_${crypto.randomBytes(6).toString('hex')}`,
    key: safeKey,
    ownerId: params.ownerId,
    contentType: params.contentType,
    totalBytes: params.totalBytes,
    chunkSizeBytes: Math.max(64 * 1024, Math.min(5 * 1024 * 1024, params.chunkSizeBytes ?? 512 * 1024)),
    receivedBytes: 0,
    expectedSha256: params.expectedSha256,
    createdAt: now,
    expiresAt: now + (params.ttlMs ?? 30 * 60_000),
  };
  activeSessions.set(session.sessionId, { meta: session, chunks: new Map() });
  return { ok: true, session };
}

export function appendResumableChunk(
  sessionId: string,
  actorUid: string,
  chunkIndex: number,
  chunk: Buffer
): { ok: true; receivedBytes: number; totalBytes: number } | { ok: false; code: 'NOT_FOUND' | 'FORBIDDEN' | 'EXPIRED' | 'INVALID_CHUNK'; message: string } {
  const state = activeSessions.get(sessionId);
  if (!state) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy phiên tải lên.' };
  if (state.meta.ownerId !== actorUid) return { ok: false, code: 'FORBIDDEN', message: 'Không có quyền ghi vào phiên tải lên này.' };
  if (Date.now() > state.meta.expiresAt) {
    activeSessions.delete(sessionId);
    return { ok: false, code: 'EXPIRED', message: 'Phiên tải lên đã hết hạn.' };
  }
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunk.length === 0) {
    return { ok: false, code: 'INVALID_CHUNK', message: 'Mảnh dữ liệu không hợp lệ.' };
  }
  const prev = state.chunks.get(chunkIndex);
  state.chunks.set(chunkIndex, chunk);
  state.meta.receivedBytes += chunk.length - (prev ? prev.length : 0);
  return { ok: true, receivedBytes: state.meta.receivedBytes, totalBytes: state.meta.totalBytes };
}

export function finalizeResumableSession(
  sessionId: string,
  actorUid: string
): { ok: true; buffer: Buffer; sha256: string; meta: ResumableSession } | { ok: false; code: 'NOT_FOUND' | 'FORBIDDEN' | 'CHECKSUM_MISMATCH' | 'INCOMPLETE'; message: string } {
  const state = activeSessions.get(sessionId);
  if (!state) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy phiên tải lên.' };
  if (state.meta.ownerId !== actorUid) return { ok: false, code: 'FORBIDDEN', message: 'Không có quyền hoàn tất phiên tải lên này.' };
  const ordered = Array.from(state.chunks.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, buf]) => buf);
  const combined = Buffer.concat(ordered);
  if (combined.length !== state.meta.totalBytes) {
    return { ok: false, code: 'INCOMPLETE', message: `Chưa đủ dữ liệu (${combined.length}/${state.meta.totalBytes} bytes).` };
  }
  const sha256 = computeSha256Hex(combined);
  if (state.meta.expectedSha256 && state.meta.expectedSha256.toLowerCase() !== sha256.toLowerCase()) {
    activeSessions.delete(sessionId);
    return { ok: false, code: 'CHECKSUM_MISMATCH', message: 'Mã kiểm tra SHA-256 không khớp sau khi ghép mảnh.' };
  }
  activeSessions.delete(sessionId);
  return { ok: true, buffer: combined, sha256, meta: state.meta };
}

export function abortResumableSession(sessionId: string, actorUid: string): boolean {
  const state = activeSessions.get(sessionId);
  if (!state || state.meta.ownerId !== actorUid) return false;
  return activeSessions.delete(sessionId);
}

