export type ClientStorageProvider = 'firebase_storage' | 'r2_s3' | 'ephemeral_local' | 'unconfigured';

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
  code?: 'CONFIG_REQUIRED' | 'QUOTA_EXCEEDED' | 'SIZE_EXCEEDED' | 'CHECKSUM_MISMATCH' | 'UPLOAD_FAILED';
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
    const resp = await fetch('/api/storage/status');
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

export async function uploadMediaWithIntegrity(
  dataUrl: string,
  fileName: string,
  idToken?: string | null
): Promise<StorageUploadResult> {
  try {
    const res = await fetch('/api/social/upload-media', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({ dataUrl, fileName }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        durable: false,
        provider: data.provider || 'unconfigured',
        error: data.error || `Không thể tải lên media (HTTP ${res.status}).`,
        code: data.code || (res.status === 503 ? 'CONFIG_REQUIRED' : 'UPLOAD_FAILED'),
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
