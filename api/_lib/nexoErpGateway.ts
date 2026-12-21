import crypto from 'node:crypto';

export type ErpEventType =
  | 'org.synced'
  | 'user.provisioned'
  | 'user.offboarded'
  | 'department.synced'
  | 'invoice.approved'
  | 'employee.updated';

export interface NexoErpMapping {
  vinaOrgId: string;
  nexoTenantId: string;
  departmentMap: Record<string, string>;
  roleMap: Record<string, 'admin' | 'manager' | 'member' | 'viewer'>;
}

export interface NexoWebhookEvent {
  eventId: string;
  eventType: ErpEventType;
  tenantId: string;
  occurredAt: number;
  payload: Record<string, unknown>;
}

export interface ErpSyncQueueEntry {
  eventId: string;
  eventType: ErpEventType;
  status: 'queued' | 'processed' | 'retry_scheduled' | 'dead_letter' | 'duplicate';
  attempts: number;
  maxAttempts: number;
  nextRetryAt?: number;
  lastError?: string;
  receivedAt: number;
}

export interface NexoErpConfigStatus {
  configured: boolean;
  mode: 'live' | 'sandbox_contract' | 'blocked_missing_credentials';
  baseUrl: string;
  missingEnvVars: string[];
  replayWindowSec: number;
  note: string;
}

const processedEventIds = new Set<string>();
const syncQueue: ErpSyncQueueEntry[] = [];
const DEFAULT_REPLAY_WINDOW_SEC = 300;

export function getNexoErpStatus(env: NodeJS.ProcessEnv = process.env): NexoErpConfigStatus {
  const baseUrl = String(env.NEXO_ERP_API_URL || '').trim();
  const apiKey = String(env.NEXO_ERP_API_KEY || '').trim();
  const webhookSecret = String(env.NEXO_ERP_WEBHOOK_SECRET || '').trim();
  const sandboxEnabled = String(env.NEXO_ERP_SANDBOX_MODE || '').toLowerCase() === 'true';

  const missing: string[] = [];
  if (!baseUrl) missing.push('NEXO_ERP_API_URL');
  if (!apiKey) missing.push('NEXO_ERP_API_KEY');
  if (!webhookSecret) missing.push('NEXO_ERP_WEBHOOK_SECRET');

  if (missing.length === 0) {
    return {
      configured: true,
      mode: 'live',
      baseUrl,
      missingEnvVars: [],
      replayWindowSec: DEFAULT_REPLAY_WINDOW_SEC,
      note: 'Đã cấu hình đầy đủ thông số kết nối NexoERP.',
    };
  }

  return {
    configured: false,
    mode: sandboxEnabled ? 'sandbox_contract' : 'blocked_missing_credentials',
    baseUrl: baseUrl || 'https://nexoerp.asia (chưa kích hoạt API)',
    missingEnvVars: missing,
    replayWindowSec: DEFAULT_REPLAY_WINDOW_SEC,
    note: 'Đang chờ thông số API/Webhook chính thức từ NexoERP. Không tự động gửi dữ liệu sản xuất.',
  };
}

export function signNexoWebhookPayload(rawBody: string, timestampSec: number, secret: string): string {
  const signingInput = `${timestampSec}.${rawBody}`;
  return crypto.createHmac('sha256', secret).update(signingInput, 'utf8').digest('hex');
}

export function verifyNexoWebhookSignature(params: {
  rawBody: string;
  timestampHeader: string | number | null | undefined;
  signatureHeader: string | null | undefined;
  secret: string;
  nowSec?: number;
  replayWindowSec?: number;
}): { ok: true } | { ok: false; reason: 'MISSING_SECRET' | 'INVALID_TIMESTAMP' | 'REPLAY_WINDOW_EXCEEDED' | 'INVALID_SIGNATURE' } {
  if (!params.secret || !params.secret.trim()) {
    return { ok: false, reason: 'MISSING_SECRET' };
  }
  const ts = Number(params.timestampHeader);
  if (!Number.isFinite(ts) || ts <= 0) {
    return { ok: false, reason: 'INVALID_TIMESTAMP' };
  }
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const windowSec = params.replayWindowSec ?? DEFAULT_REPLAY_WINDOW_SEC;
  if (Math.abs(nowSec - ts) > windowSec) {
    return { ok: false, reason: 'REPLAY_WINDOW_EXCEEDED' };
  }

  const provided = String(params.signatureHeader || '').replace(/^sha256=/i, '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(provided)) {
    return { ok: false, reason: 'INVALID_SIGNATURE' };
  }
  const expected = signNexoWebhookPayload(params.rawBody, ts, params.secret);
  const a = Buffer.from(provided, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'INVALID_SIGNATURE' };
  }
  return { ok: true };
}

export function enqueueIdempotentErpEvent(
  event: NexoWebhookEvent,
  options: { maxAttempts?: number; seenSet?: Set<string> } = {}
): { accepted: boolean; entry: ErpSyncQueueEntry } {
  const seen = options.seenSet || processedEventIds;
  const maxAttempts = Math.max(1, Math.min(5, options.maxAttempts ?? 3));

  if (!event.eventId || seen.has(event.eventId)) {
    return {
      accepted: false,
      entry: {
        eventId: event.eventId,
        eventType: event.eventType,
        status: 'duplicate',
        attempts: 0,
        maxAttempts,
        receivedAt: Date.now(),
      },
    };
  }

  seen.add(event.eventId);
  const entry: ErpSyncQueueEntry = {
    eventId: event.eventId,
    eventType: event.eventType,
    status: 'queued',
    attempts: 0,
    maxAttempts,
    receivedAt: Date.now(),
  };
  syncQueue.push(entry);
  if (syncQueue.length > 500) syncQueue.shift();
  return { accepted: true, entry };
}

export function computeErpRetryBackoffMs(attempt: number): number {
  const safeAttempt = Math.max(1, Math.min(6, attempt));
  return Math.min(60_000, 1_000 * Math.pow(2, safeAttempt - 1));
}

export function mapNexoRoleToVinaRole(
  nexoRole: string,
  mapping?: NexoErpMapping
): 'admin' | 'manager' | 'member' | 'viewer' {
  const key = String(nexoRole || '').trim().toLowerCase();
  if (mapping?.roleMap[key]) return mapping.roleMap[key];
  if (key === 'owner' || key === 'super_admin' || key === 'erp_admin') return 'admin';
  if (key === 'manager' || key === 'dept_head' || key === 'lead') return 'manager';
  if (key === 'auditor' || key === 'readonly' || key === 'guest') return 'viewer';
  return 'member';
}

export function getErpSyncQueueSnapshot(limit = 50): ErpSyncQueueEntry[] {
  return syncQueue.slice(-Math.max(1, Math.min(200, limit)));
}
