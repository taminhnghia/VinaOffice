import { authFetch } from './authApiClient';

export type ClientStorageProvider =
  | 'supabase'
  | 'firebase_storage'
  | 'r2_s3'
  | 'ephemeral_local'
  | 'indexeddb_local'
  | 'unconfigured';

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

export interface ClientStorageStatus {
  provider: ClientStorageProvider;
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

export type StorageVisibility = 'private' | 'workspace_role' | 'shared_acl';

export interface StorageAclGrantView {
  uid: string;
  role: 'viewer' | 'editor' | 'manager';
  grantedBy: string;
  grantedAtMs: number;
  revokedAtMs?: number | null;
}

export interface StorageUploadResult {
  ok: boolean;
  durable: boolean;
  provider: ClientStorageProvider;
  fileId?: string;
  bucket?: string;
  url?: string;
  key?: string;
  sha256?: string;
  sizeBytes?: number;
  contentType?: string;
  etag?: string;
  visibility?: StorageVisibility;
  warning?: string;
  error?: string;
  code?:
    | 'CONFIG_REQUIRED'
    | 'DURABLE_STORAGE_METADATA_REQUIRED'
    | 'QUOTA_EXCEEDED'
    | 'SIZE_EXCEEDED'
    | 'CHECKSUM_MISMATCH'
    | 'INVALID_FILE'
    | 'INTENT_REQUIRED'
    | 'INTENT_NOT_FOUND'
    | 'INTENT_ALREADY_CONSUMED'
    | 'INTENT_EXPIRED'
    | 'MIME_MISMATCH'
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'UPLOAD_FAILED';
}

export interface StorageProbeReport {
  ok: boolean;
  provider: ClientStorageProvider;
  bucket?: string;
  durable: boolean;
  maxUploadBytes?: number;
  defaultQuotaBytes?: number;
  probe?: {
    ok: boolean;
    reachable: boolean;
    bucketExists: boolean;
    isPrivate: boolean | null;
    httpStatus?: number;
    latencyMs: number;
    error?: string;
  };
  usage?: {
    measured: boolean;
    fileCount: number;
    totalBytes: number;
    truncated: boolean;
    error?: string;
  };
  quotaAlert?: {
    pct: number;
    level: 'ok' | 'warn_70' | 'warn_85' | 'critical_95';
    labelVi: string;
  } | null;
  recentAudits?: Array<{
    id: string;
    timestamp: number;
    action: string;
    actorUid: string;
    module?: string;
    key?: string;
    sizeBytes?: number;
    outcome: 'allow' | 'deny' | 'error';
    reason?: string;
  }>;
  missingEnvVars?: string[];
  error?: string;
  checkedAt?: string;
}

export const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB/file
export const DEFAULT_QUOTA_BYTES = 1024 * 1024 * 1024; // 1 GB

export async function computeBlobSha256Hex(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function getStorageProviderLabelVi(provider: ClientStorageProvider): string {
  switch (provider) {
    case 'supabase':
      return 'Supabase Storage (Private Bucket)';
    case 'r2_s3':
      return 'Cloudflare R2 / S3';
    case 'firebase_storage':
      return 'Firebase Storage (Dự phòng)';
    case 'ephemeral_local':
      return 'Bộ nhớ tạm server (Dev)';
    case 'indexeddb_local':
      return 'IndexedDB cục bộ';
    default:
      return 'Chưa cấu hình';
  }
}

export async function fetchStorageStatus(): Promise<ClientStorageStatus> {
  try {
    const resp = await authFetch('/api/storage/status', { timeoutMs: 8_000 });
    if (!resp.ok) {
      return {
        provider: 'unconfigured',
        durable: false,
        configured: false,
        resumableSupported: false,
        directUploadSupported: false,
        privateBucketExpected: true,
        maxUploadBytes: DEFAULT_MAX_UPLOAD_BYTES,
        defaultUserQuotaBytes: DEFAULT_QUOTA_BYTES,
        missingEnvVars: ['SUPABASE_URL', 'SUPABASE_STORAGE_BUCKET', 'SUPABASE_SECRET_KEY'],
        warning: 'Không thể kết nối API trạng thái lưu trữ.',
      };
    }
    return (await resp.json()) as ClientStorageStatus;
  } catch {
    return {
      provider: 'unconfigured',
      durable: false,
      configured: false,
      resumableSupported: false,
      directUploadSupported: false,
      privateBucketExpected: true,
      maxUploadBytes: DEFAULT_MAX_UPLOAD_BYTES,
      defaultUserQuotaBytes: DEFAULT_QUOTA_BYTES,
      missingEnvVars: ['SUPABASE_URL', 'SUPABASE_STORAGE_BUCKET', 'SUPABASE_SECRET_KEY'],
      warning: 'Môi trường hiện tại chưa kết nối kho lưu trữ đám mây bền vững.',
    };
  }
}

export async function requestSignedStorageToken(params: {
  key: string;
  scope: 'download' | 'upload' | 'share';
  ttlSec?: number;
}): Promise<{ ok: true; token?: string; signedUrl?: string; expSec: number } | { ok: false; code: string; error: string }> {
  const resp = await authFetch('/api/storage/sign', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok || (!data.token && !data.signedUrl)) {
    return {
      ok: false,
      code: String(data.code || (resp.status === 503 ? 'CONFIG_REQUIRED' : 'UNAUTHORIZED')),
      error: String(data.error || 'Không thể ký liên kết truy cập tệp riêng tư.'),
    };
  }
  return {
    ok: true,
    token: data.token ? String(data.token) : undefined,
    signedUrl: data.signedUrl ? String(data.signedUrl) : undefined,
    expSec: Number(data.expSec || 0),
  };
}

function uploadBlobWithProgress(
  signedUrl: string,
  file: Blob,
  contentType: string,
  onProgress?: (pct: number) => void
): Promise<{ ok: boolean; status: number }> {
  return new Promise((resolve) => {
    if (typeof XMLHttpRequest === 'undefined') {
      fetch(signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file,
      })
        .then((r) => {
          onProgress?.(r.ok ? 100 : 0);
          resolve({ ok: r.ok, status: r.status });
        })
        .catch(() => resolve({ ok: false, status: 0 }));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl, true);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.timeout = 60_000;
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress?.(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    };
    xhr.onload = () => {
      const ok = xhr.status >= 200 && xhr.status < 300;
      if (ok) onProgress?.(100);
      resolve({ ok, status: xhr.status });
    };
    xhr.onerror = () => resolve({ ok: false, status: 0 });
    xhr.ontimeout = () => resolve({ ok: false, status: 408 });
    xhr.send(file);
  });
}

/**
 * Unified Hybrid Storage direct signed upload (supports up to 10 MB/file, bypassing Vercel 4.5 MB body cap).
 * Flow: /api/storage/upload-init -> direct PUT to Supabase signed URL -> /api/storage/upload-complete verification.
 */
export async function uploadFileToHybridStorage(params: {
  file: File | Blob;
  fileName: string;
  contentType?: string;
  module?: StorageModuleId;
  folder?: string;
  workspaceId?: string;
  visibility?: StorageVisibility;
  minWorkspaceRole?: 'viewer' | 'editor' | 'manager' | 'admin' | 'owner';
  sha256?: string;
  onProgress?: (pct: number) => void;
}): Promise<StorageUploadResult> {
  const mime = (params.contentType || params.file.type || 'application/octet-stream').toLowerCase();
  if (params.file.size <= 0) {
    return {
      ok: false,
      durable: false,
      provider: 'unconfigured',
      code: 'INVALID_FILE',
      error: 'Tệp trống hoặc không hợp lệ.',
    };
  }
  if (params.file.size > DEFAULT_MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      durable: false,
      provider: 'unconfigured',
      code: 'SIZE_EXCEEDED',
      error: 'Tệp vượt quá giới hạn 10 MB mỗi tệp.',
    };
  }

  try {
    params.onProgress?.(5);
    const initResp = await authFetch('/api/storage/upload-init', {
      method: 'POST',
      requireAuth: true,
      timeoutMs: 15_000,
      body: JSON.stringify({
        fileName: params.fileName,
        contentType: mime,
        sizeBytes: params.file.size,
        module: params.module || 'vinadrive',
        folder: params.folder,
        workspaceId: params.workspaceId,
        visibility: params.visibility,
        minWorkspaceRole: params.minWorkspaceRole,
      }),
    });
    const initData = (await initResp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!initResp.ok || !initData.signedUrl || !initData.key) {
      return {
        ok: false,
        durable: false,
        provider: (initData.provider as ClientStorageProvider) || 'unconfigured',
        code:
          (initData.code as StorageUploadResult['code']) ||
          (initResp.status === 503 ? 'CONFIG_REQUIRED' : initResp.status === 401 ? 'UNAUTHORIZED' : initResp.status === 403 ? 'FORBIDDEN' : 'UPLOAD_FAILED'),
        error: String(initData.error || `Không thể khởi tạo phiên tải lên (HTTP ${initResp.status}).`),
      };
    }

    const intentId = String(initData.intentId || '').trim();
    if (!intentId) {
      return {
        ok: false,
        durable: false,
        provider: 'supabase',
        code: 'INTENT_REQUIRED',
        error: 'Máy chủ không trả về mã phiên tải lên (intentId) hợp lệ.',
      };
    }

    const key = String(initData.key);
    const signedUrl = String(initData.signedUrl);
    const contentType = String(initData.contentType || mime);

    let putResult = await uploadBlobWithProgress(signedUrl, params.file, contentType, (p) => {
      params.onProgress?.(Math.max(10, Math.round(10 + p * 0.78)));
    });
    if (!putResult.ok && (putResult.status === 0 || putResult.status === 408 || putResult.status >= 500)) {
      putResult = await uploadBlobWithProgress(signedUrl, params.file, contentType, (p) => {
        params.onProgress?.(Math.max(10, Math.round(10 + p * 0.78)));
      });
    }
    if (!putResult.ok) {
      return {
        ok: false,
        durable: false,
        provider: 'supabase',
        code: 'UPLOAD_FAILED',
        error: `Tải tệp lên kho lưu trữ riêng tư thất bại (HTTP ${putResult.status || 'network'}).`,
      };
    }

    params.onProgress?.(92);
    const completeResp = await authFetch('/api/storage/upload-complete', {
      method: 'POST',
      requireAuth: true,
      timeoutMs: 15_000,
      body: JSON.stringify({
        intentId,
        key,
        ...(params.sha256 ? { sha256: params.sha256 } : {}),
      }),
    });
    const completeData = (await completeResp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!completeResp.ok || !completeData.ok) {
      return {
        ok: false,
        durable: false,
        provider: 'supabase',
        code: (completeData.code as StorageUploadResult['code']) || 'UPLOAD_FAILED',
        error: String(completeData.error || `Không xác minh được tệp sau khi tải lên (HTTP ${completeResp.status}).`),
      };
    }

    params.onProgress?.(100);
    return {
      ok: true,
      durable: true,
      provider: 'supabase',
      fileId: completeData.fileId ? String(completeData.fileId) : undefined,
      bucket: String(completeData.bucket || initData.bucket || ''),
      key: String(completeData.key || key),
      sizeBytes: Number(completeData.sizeBytes || params.file.size),
      contentType: String(completeData.contentType || contentType),
      etag: completeData.etag ? String(completeData.etag) : undefined,
      visibility: (completeData.visibility || initData.visibility) as StorageVisibility | undefined,
      url: `/api/storage/download-url?key=${encodeURIComponent(key)}`,
    };
  } catch (err) {
    return {
      ok: false,
      durable: false,
      provider: 'unconfigured',
      code: 'UPLOAD_FAILED',
      error: err instanceof Error ? err.message : 'Lỗi kết nối khi tải tệp lên đám mây.',
    };
  }
}

export async function requestSignedDownloadUrl(params: {
  key: string;
  fileName?: string;
  ttlSec?: number;
}): Promise<{ ok: true; signedUrl: string; expiresInSec: number; expSec: number } | { ok: false; error: string }> {
  try {
    const resp = await authFetch('/api/storage/download-url', {
      method: 'POST',
      requireAuth: true,
      timeoutMs: 12_000,
      body: JSON.stringify(params),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || !data.signedUrl) {
      return { ok: false, error: String(data.error || `Không thể tạo liên kết tải xuống (HTTP ${resp.status}).`) };
    }
    return {
      ok: true,
      signedUrl: String(data.signedUrl),
      expiresInSec: Number(data.expiresInSec || 120),
      expSec: Number(data.expSec || 0),
    };
  } catch {
    return { ok: false, error: 'Lỗi kết nối khi lấy liên kết tải xuống.' };
  }
}

export async function deleteStoredObjects(keys: string[]): Promise<{ ok: boolean; deletedCount?: number; error?: string }> {
  try {
    const resp = await authFetch('/api/storage/delete', {
      method: 'POST',
      requireAuth: true,
      timeoutMs: 12_000,
      body: JSON.stringify({ keys }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || !data.ok) {
      return { ok: false, error: String(data.error || `Không thể xóa tệp (HTTP ${resp.status}).`) };
    }
    return { ok: true, deletedCount: Number(data.deletedCount || 0) };
  } catch {
    return { ok: false, error: 'Lỗi kết nối khi xóa tệp.' };
  }
}

export async function updateStorageFileAcl(params: {
  key: string;
  action?: 'grant' | 'revoke';
  targetUid?: string;
  role?: 'viewer' | 'editor' | 'manager';
  visibility?: StorageVisibility;
  minWorkspaceRole?: 'viewer' | 'editor' | 'manager' | 'admin' | 'owner';
}): Promise<
  | { ok: true; fileId: string; key: string; visibility: StorageVisibility; acl: StorageAclGrantView[] }
  | { ok: false; code?: string; error: string }
> {
  try {
    const resp = await authFetch('/api/storage/acl', {
      method: 'POST',
      requireAuth: true,
      timeoutMs: 12_000,
      body: JSON.stringify(params),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || !data.ok) {
      return {
        ok: false,
        code: data.code ? String(data.code) : undefined,
        error: String(data.error || `Không thể cập nhật phân quyền tệp (HTTP ${resp.status}).`),
      };
    }
    return {
      ok: true,
      fileId: String(data.fileId || ''),
      key: String(data.key || params.key),
      visibility: (data.visibility as StorageVisibility) || 'private',
      acl: Array.isArray(data.acl) ? (data.acl as StorageAclGrantView[]) : [],
    };
  } catch {
    return { ok: false, error: 'Lỗi kết nối khi cập nhật phân quyền tệp.' };
  }
}

export async function listStoredObjects(params?: {
  workspaceId?: string;
  limit?: number;
}): Promise<
  | {
      ok: true;
      scope: 'personal' | 'workspace';
      entries: Array<{
        fileId: string;
        key: string;
        name: string;
        ownerUid: string;
        module: string;
        sizeBytes: number;
        contentType: string;
        visibility: StorageVisibility;
        updatedAtMs: number;
      }>;
    }
  | { ok: false; code?: string; error: string }
> {
  try {
    const qs = new URLSearchParams();
    if (params?.workspaceId) qs.set('workspaceId', params.workspaceId);
    if (params?.limit) qs.set('limit', String(params.limit));
    const url = `/api/storage/list${qs.toString() ? `?${qs.toString()}` : ''}`;
    const resp = await authFetch(url, {
      method: 'GET',
      requireAuth: true,
      timeoutMs: 12_000,
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || !data.ok) {
      return {
        ok: false,
        code: data.code ? String(data.code) : undefined,
        error: String(data.error || `Không thể tải danh sách tệp đám mây (HTTP ${resp.status}).`),
      };
    }
    return {
      ok: true,
      scope: data.scope === 'workspace' ? 'workspace' : 'personal',
      entries: Array.isArray(data.entries)
        ? (data.entries as Array<{
            fileId: string;
            key: string;
            name: string;
            ownerUid: string;
            module: string;
            sizeBytes: number;
            contentType: string;
            visibility: StorageVisibility;
            updatedAtMs: number;
          }>)
        : [],
    };
  } catch {
    return { ok: false, error: 'Lỗi kết nối khi tải danh sách tệp đám mây.' };
  }
}

export async function cleanupOrphanedUploads(): Promise<
  | { ok: true; scannedExpired: number; deletedOrphanObjects: number }
  | { ok: false; code?: string; error: string }
> {
  try {
    const resp = await authFetch('/api/storage/cleanup-orphans', {
      method: 'POST',
      requireAuth: true,
      timeoutMs: 25_000,
      body: '{}',
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || !data.ok) {
      return {
        ok: false,
        code: data.code ? String(data.code) : undefined,
        error: String(data.error || `Không thể dọn tệp mồ côi (HTTP ${resp.status}).`),
      };
    }
    return {
      ok: true,
      scannedExpired: Number(data.scannedExpired || 0),
      deletedOrphanObjects: Number(data.deletedOrphanObjects || 0),
    };
  } catch {
    return { ok: false, error: 'Lỗi kết nối khi dọn tệp mồ côi.' };
  }
}

export async function probeStorageBackend(): Promise<StorageProbeReport> {
  try {
    const resp = await authFetch('/api/storage/probe', {
      method: 'GET',
      requireAuth: true,
      timeoutMs: 18_000,
    });
    const data = (await resp.json().catch(() => ({}))) as StorageProbeReport;
    if (!resp.ok && !data.provider) {
      return {
        ok: false,
        provider: 'unconfigured',
        durable: false,
        error: data.error || `Kiểm tra lưu trữ thất bại (HTTP ${resp.status}).`,
      };
    }
    return data;
  } catch {
    return {
      ok: false,
      provider: 'unconfigured',
      durable: false,
      error: 'Không kết nối được API kiểm tra kho lưu trữ.',
    };
  }
}

export async function uploadMediaWithIntegrity(
  dataUrl: string,
  fileName: string,
  idToken?: string | null,
  sha256?: string
): Promise<StorageUploadResult> {
  try {
    const res = await authFetch('/api/social/upload-media', {
      method: 'POST',
      idTokenOverride: idToken !== undefined ? idToken : undefined,
      body: JSON.stringify({ dataUrl, fileName, sha256 }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        durable: false,
        provider: data.provider || 'unconfigured',
        error: data.error || `Không thể tải lên media (HTTP ${res.status}).`,
        code:
          data.code ||
          (res.status === 503 ? 'CONFIG_REQUIRED' : res.status === 401 ? 'UNAUTHORIZED' : 'UPLOAD_FAILED'),
      };
    }
    return {
      ok: true,
      durable: Boolean(data.durable),
      provider: data.storageProvider || 'ephemeral_local',
      url: data.url,
      key: data.key,
      sha256: data.sha256,
      sizeBytes: data.size,
      warning: data.warning,
    };
  } catch {
    return {
      ok: false,
      durable: false,
      provider: 'unconfigured',
      error: 'Không kết nối được dịch vụ tải lên media.',
      code: 'UPLOAD_FAILED',
    };
  }
}
