import { authFetch } from './authApiClient';

export type ClientStorageProvider = 'firebase_storage' | 'r2_s3' | 'ephemeral_local' | 'indexeddb_local' | 'unconfigured';

export interface ClientStorageStatus {
  provider: ClientStorageProvider;
  durable: boolean;
  configured: boolean;
  resumableSupported: boolean;
  maxUploadBytes: number;
  defaultUserQuotaBytes: number;
  missingEnvVars: string[];
  warning?: string;
}

export interface StorageUploadResult {
  ok: boolean;
  durable: boolean;
  provider: ClientStorageProvider;
  url?: string;
  key?: string;
  sha256?: string;
  sizeBytes?: number;
  warning?: string;
  error?: string;
  code?: 'CONFIG_REQUIRED' | 'QUOTA_EXCEEDED' | 'SIZE_EXCEEDED' | 'CHECKSUM_MISMATCH' | 'UNAUTHORIZED' | 'UPLOAD_FAILED';
}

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

export async function fetchStorageStatus(): Promise<ClientStorageStatus> {
  try {
    const resp = await authFetch('/api/storage/status', { timeoutMs: 8_000 });
    if (!resp.ok) {
      return {
        provider: 'unconfigured',
        durable: false,
        configured: false,
        resumableSupported: false,
        maxUploadBytes: 28 * 1024 * 1024,
        defaultUserQuotaBytes: 2 * 1024 * 1024 * 1024,
        missingEnvVars: ['STORAGE_PROVIDER'],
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
      maxUploadBytes: 28 * 1024 * 1024,
      defaultUserQuotaBytes: 2 * 1024 * 1024 * 1024,
      missingEnvVars: ['STORAGE_PROVIDER'],
      warning: 'Môi trường hiện tại chưa có kho lưu trữ bền vững trực tuyến.',
    };
  }
}

export async function requestSignedStorageToken(params: {
  key: string;
  scope: 'download' | 'upload' | 'share';
  ttlSec?: number;
}): Promise<{ ok: true; token: string; expSec: number } | { ok: false; code: string; error: string }> {
  const resp = await authFetch('/api/storage/sign', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok || !data.token) {
    return {
      ok: false,
      code: String(data.code || (resp.status === 503 ? 'CONFIG_REQUIRED' : 'UNAUTHORIZED')),
      error: String(data.error || 'Không thể ký liên kết truy cập tệp riêng tư.'),
    };
  }
  return {
    ok: true,
    token: String(data.token),
    expSec: Number(data.expSec || 0),
  };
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
        code: data.code || (res.status === 503 ? 'CONFIG_REQUIRED' : res.status === 401 ? 'UNAUTHORIZED' : 'UPLOAD_FAILED'),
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
