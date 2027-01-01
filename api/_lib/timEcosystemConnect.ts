/**
 * VinaOffice AI V4.9.0 — TIM Ecosystem Connect V1.0 (Core Gateway & Versioned Contracts)
 *
 * Pure Node 22/24 ESM compatible (no extra dependencies, no constructor param properties).
 * Principles:
 *  - CODE FIRST, SERVICES LAST, ONE-TIME SETUP.
 *  - Extends existing ecosystemContracts.ts & readinessState.ts without duplicating them.
 *  - Zero hardcoded secrets; scoped SHA-256 hashed API credentials only (never plaintext stored).
 *  - Zero blanket workspace permissions; explicit per-scope + tenant/workspace checks.
 *  - Honest partner status: CONTRACT_VERIFIED / NOT_CONNECTED / MISSING / DEGRADED / UNVERIFIED
 *    (NEVER reports LIVE without a real verified partner health probe).
 *  - Zero outbound commercial/external dispatches without explicit owner approval & credentials.
 */

import crypto from 'node:crypto';
import {
  NEXO_ECOSYSTEM_CONTRACTS,
  type EcosystemPartnerId,
} from './ecosystemContracts.ts';

export type TimEcosystemAppId = EcosystemPartnerId | 'roar_coffee' | 'custom_tim_app';

export type ConnectionHealthStatus =
  | 'CONNECTED'
  | 'CONTRACT_VERIFIED'
  | 'DEGRADED'
  | 'MISSING'
  | 'UNVERIFIED'
  | 'NOT_CONNECTED';

export type EcosystemPermissionScope =
  | 'sheets:read'
  | 'sheets:write'
  | 'drive:read'
  | 'drive:write'
  | 'docs:read'
  | 'docs:write'
  | 'projects:read'
  | 'projects:write'
  | 'notifications:read'
  | 'notifications:emit'
  | 'automation:dry_run'
  | 'automation:execute'
  | 'webhooks:inbound';

export const ALL_ECOSYSTEM_SCOPES: readonly EcosystemPermissionScope[] = [
  'sheets:read',
  'sheets:write',
  'drive:read',
  'drive:write',
  'docs:read',
  'docs:write',
  'projects:read',
  'projects:write',
  'notifications:read',
  'notifications:emit',
  'automation:dry_run',
  'automation:execute',
  'webhooks:inbound',
];

export interface EcosystemAppDefinition {
  id: TimEcosystemAppId;
  name: string;
  apiVersion: 'v1';
  purposeVi: string;
  purposeEn: string;
  envSecretKey: string;
  envBaseUrlKey: string;
  signatureHeader: string;
  timestampHeader: string;
  maxReplaySkewSec: number;
  supportedScopes: readonly EcosystemPermissionScope[];
  supportedEvents: readonly string[];
  primaryModules: readonly string[];
}

export const TIM_ECOSYSTEM_APPS: readonly EcosystemAppDefinition[] = [
  {
    id: 'tim_tech_hub',
    name: 'TIM TECH HUB',
    apiVersion: 'v1',
    purposeVi: 'Đồng bộ danh mục dự án, phát hành, trạng thái vận hành và ticket kỹ thuật.',
    purposeEn: 'Syncs project registry, releases, operational health, and technical support tickets.',
    envSecretKey: 'TIM_HUB_WEBHOOK_SECRET',
    envBaseUrlKey: 'TIM_HUB_API_URL',
    signatureHeader: 'x-timhub-signature',
    timestampHeader: 'x-timhub-timestamp',
    maxReplaySkewSec: 300,
    supportedScopes: ['projects:read', 'projects:write', 'sheets:read', 'notifications:emit', 'webhooks:inbound'],
    supportedEvents: NEXO_ECOSYSTEM_CONTRACTS.find((c) => c.id === 'tim_tech_hub')?.supportedEvents ?? ['identity.linked', 'release.notified', 'support.ticket_updated'],
    primaryModules: ['ProjectHub', 'VinaSheet', 'ConnectCenter'],
  },
  {
    id: 'socivi',
    name: 'SOCIVI',
    apiVersion: 'v1',
    purposeVi: 'Đồng bộ bảng nội dung đã duyệt qua VinaSheet/VinaDocs sang lịch truyền thông SOCIVI.',
    purposeEn: 'Connects approved VinaSheet/VinaDocs content plans to SOCIVI media scheduling.',
    envSecretKey: 'SOCIVI_WEBHOOK_SECRET',
    envBaseUrlKey: 'SOCIVI_API_URL',
    signatureHeader: 'x-socivi-signature',
    timestampHeader: 'x-socivi-timestamp',
    maxReplaySkewSec: 300,
    supportedScopes: ['sheets:read', 'sheets:write', 'docs:read', 'drive:read', 'notifications:emit', 'webhooks:inbound'],
    supportedEvents: ['content.approved', 'campaign.linked', 'sheet.batch_synced'],
    primaryModules: ['VinaSheet', 'VinaDocs', 'VinaDrive'],
  },
  {
    id: 'nexo_erp',
    name: 'NEXO ERP',
    apiVersion: 'v1',
    purposeVi: 'Đồng bộ phòng ban, nhân sự, đề nghị thanh toán, hóa đơn và quy trình duyệt.',
    purposeEn: 'Syncs departments, staff, payment requests, invoices, and approvals.',
    envSecretKey: 'NEXO_ERP_WEBHOOK_SECRET',
    envBaseUrlKey: 'NEXO_ERP_API_URL',
    signatureHeader: 'x-nexo-signature',
    timestampHeader: 'x-nexo-timestamp',
    maxReplaySkewSec: 300,
    supportedScopes: ['docs:read', 'docs:write', 'sheets:read', 'drive:read', 'notifications:emit', 'webhooks:inbound'],
    supportedEvents: NEXO_ECOSYSTEM_CONTRACTS.find((c) => c.id === 'nexo_erp')?.supportedEvents ?? ['org.synced', 'member.role_changed', 'invoice.issued', 'voucher.approved'],
    primaryModules: ['VinaDocs', 'VinaSheet', 'VinaDrive'],
  },
  {
    id: 'roar_coffee',
    name: 'ROAR Coffee',
    apiVersion: 'v1',
    purposeVi: 'Chuẩn hóa dữ liệu bán hàng, tồn kho, báo cáo ca và mẫu chứng từ trên VinaSheet/VinaDrive.',
    purposeEn: 'Standardizes sales logs, inventory, shift reports, and receipt docs on VinaSheet/VinaDrive.',
    envSecretKey: 'ROAR_COFFEE_WEBHOOK_SECRET',
    envBaseUrlKey: 'ROAR_COFFEE_API_URL',
    signatureHeader: 'x-roar-signature',
    timestampHeader: 'x-roar-timestamp',
    maxReplaySkewSec: 300,
    supportedScopes: ['sheets:read', 'sheets:write', 'drive:read', 'drive:write', 'notifications:emit', 'webhooks:inbound'],
    supportedEvents: ['shift.closed', 'inventory.updated', 'daily_sales.synced'],
    primaryModules: ['VinaSheet', 'VinaDrive', 'AutomationCenter'],
  },
  {
    id: 'bizbox',
    name: 'BIZBOX',
    apiVersion: 'v1',
    purposeVi: 'Liên kết gói mẫu biểu doanh nghiệp và cấp phép workspace qua SSO/webhook.',
    purposeEn: 'Links business template packs and workspace provisioning via SSO/webhook.',
    envSecretKey: 'BIZBOX_WEBHOOK_SECRET',
    envBaseUrlKey: 'BIZBOX_API_URL',
    signatureHeader: 'x-bizbox-signature',
    timestampHeader: 'x-bizbox-timestamp',
    maxReplaySkewSec: 300,
    supportedScopes: ['docs:read', 'projects:read', 'drive:read', 'notifications:emit', 'webhooks:inbound'],
    supportedEvents: NEXO_ECOSYSTEM_CONTRACTS.find((c) => c.id === 'bizbox')?.supportedEvents ?? ['workspace.provisioned', 'template_pack.assigned'],
    primaryModules: ['VinaDocs', 'ProjectHub', 'VinaDrive'],
  },
];

// ---- SSRF-Safe HTTPS URL Validator for Webhooks & Partner Endpoints ----
export function validateWebhookEndpointUrl(rawUrl: string): { ok: true; url: string } | { ok: false; reason: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { ok: false, reason: 'EMPTY_URL' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'INVALID_URL' };
  }
  if (parsed.protocol !== 'https:') return { ok: false, reason: 'HTTPS_REQUIRED' };
  if (parsed.username || parsed.password) return { ok: false, reason: 'CREDENTIALS_IN_URL_BLOCKED' };

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host === '169.254.169.254' ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^169\.254\./.test(host)
  ) {
    return { ok: false, reason: 'PRIVATE_OR_LOOPBACK_HOST_BLOCKED' };
  }
  return { ok: true, url: parsed.toString() };
}

// ---- Connection Registry (Reuses Existing Env Vars; Never Exposes Secret Values) ----
export interface ConnectionRegistryEntry {
  id: string;
  labelVi: string;
  labelEn: string;
  category: 'core_infra' | 'ai_services' | 'ecosystem_partner';
  status: ConnectionHealthStatus;
  reusedExisting: boolean;
  requiredEnvKeys: string[];
  missingEnvKeys: string[];
  apiVersion: 'v1';
  detailVi: string;
  detailEn: string;
  requiresOwnerAction: boolean;
}

export function detectExistingConnections(env: NodeJS.ProcessEnv = process.env): ConnectionRegistryEntry[] {
  const has = (k: string) => Boolean(String(env[k] || '').trim());
  const missingOf = (keys: string[]) => keys.filter((k) => !has(k));

  const coreEntries: ConnectionRegistryEntry[] = [
    {
      id: 'firebase_auth',
      labelVi: 'Firebase Authentication',
      labelEn: 'Firebase Authentication',
      category: 'core_infra',
      status: has('FIREBASE_PROJECT_ID') || has('VITE_FIREBASE_PROJECT_ID') ? 'CONNECTED' : 'UNVERIFIED',
      reusedExisting: true,
      requiredEnvKeys: ['FIREBASE_PROJECT_ID'],
      missingEnvKeys: missingOf(['FIREBASE_PROJECT_ID']),
      apiVersion: 'v1',
      detailVi: 'Giữ nguyên Google Auth & xác minh email hiện hữu.',
      detailEn: 'Reuses existing Google Auth & email verification.',
      requiresOwnerAction: false,
    },
    {
      id: 'firestore_named_db',
      labelVi: 'Firestore Named Database',
      labelEn: 'Firestore Named Database',
      category: 'core_infra',
      status: has('FIRESTORE_DATABASE_ID') && (has('FIREBASE_SERVICE_ACCOUNT_KEY') || has('FIRESTORE_REST_ACCESS_TOKEN'))
        ? 'CONNECTED'
        : has('FIRESTORE_DATABASE_ID')
          ? 'UNVERIFIED'
          : 'MISSING',
      reusedExisting: true,
      requiredEnvKeys: ['FIRESTORE_DATABASE_ID', 'FIREBASE_SERVICE_ACCOUNT_KEY'],
      missingEnvKeys: missingOf(['FIRESTORE_DATABASE_ID', 'FIREBASE_SERVICE_ACCOUNT_KEY']),
      apiVersion: 'v1',
      detailVi: 'Tái sử dụng database định danh hiện tại; không tạo DB mới.',
      detailEn: 'Reuses the existing named database; no new DB created.',
      requiresOwnerAction: false,
    },
    {
      id: 'supabase_storage',
      labelVi: 'Supabase Storage (Private Bucket)',
      labelEn: 'Supabase Storage (Private Bucket)',
      category: 'core_infra',
      status: has('SUPABASE_URL') && has('SUPABASE_STORAGE_BUCKET') && has('SUPABASE_SECRET_KEY')
        ? 'UNVERIFIED'
        : has('SUPABASE_URL') || has('SUPABASE_STORAGE_BUCKET')
          ? 'DEGRADED'
          : 'MISSING',
      reusedExisting: true,
      requiredEnvKeys: ['SUPABASE_URL', 'SUPABASE_STORAGE_BUCKET', 'SUPABASE_SECRET_KEY'],
      missingEnvKeys: missingOf(['SUPABASE_URL', 'SUPABASE_STORAGE_BUCKET', 'SUPABASE_SECRET_KEY']),
      apiVersion: 'v1',
      detailVi: 'Bucket riêng tư 10 MB/tệp với ACL theo từng tệp và upload intent bền vững.',
      detailEn: 'Private 10 MB/file bucket with per-file ACL and durable upload intents.',
      requiresOwnerAction: false,
    },
    {
      id: 'resend_email',
      labelVi: 'Email Provider (Resend)',
      labelEn: 'Email Provider (Resend)',
      category: 'ai_services',
      status: has('RESEND_API_KEY') ? (env.EMAIL_LIVE_ENABLED === 'true' ? 'UNVERIFIED' : 'CONTRACT_VERIFIED') : 'NOT_CONNECTED',
      reusedExisting: true,
      requiredEnvKeys: ['RESEND_API_KEY', 'EMAIL_FROM'],
      missingEnvKeys: missingOf(['RESEND_API_KEY', 'EMAIL_FROM']),
      apiVersion: 'v1',
      detailVi: 'Chế độ gửi email thật giữ OFF cho tới khi owner phê duyệt.',
      detailEn: 'Live email sending stays OFF until owner approval.',
      requiresOwnerAction: !has('RESEND_API_KEY'),
    },
    {
      id: 'payos_payment',
      labelVi: 'Thanh toán thương mại (payOS)',
      labelEn: 'Commercial Payments (payOS)',
      category: 'ai_services',
      status: env.PAYMENT_LIVE_ENABLED === 'true' ? 'UNVERIFIED' : 'CONTRACT_VERIFIED',
      reusedExisting: true,
      requiredEnvKeys: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY'],
      missingEnvKeys: missingOf(['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY']),
      apiVersion: 'v1',
      detailVi: 'Thanh toán thương mại đang khóa OFF an toàn.',
      detailEn: 'Commercial payments remain safely locked OFF.',
      requiresOwnerAction: true,
    },
  ];

  const partnerEntries: ConnectionRegistryEntry[] = TIM_ECOSYSTEM_APPS.map((app) => {
    const missing = missingOf([app.envSecretKey, app.envBaseUrlKey]);
    const configured = missing.length === 0;
    return {
      id: app.id,
      labelVi: app.name,
      labelEn: app.name,
      category: 'ecosystem_partner',
      status: configured ? 'CONTRACT_VERIFIED' : 'NOT_CONNECTED',
      reusedExisting: false,
      requiredEnvKeys: [app.envSecretKey, app.envBaseUrlKey],
      missingEnvKeys: missing,
      apiVersion: app.apiVersion,
      detailVi: configured
        ? `${app.purposeVi} (Đã đủ biến môi trường; chưa chạy probe live nên giữ CONTRACT_VERIFIED).`
        : `${app.purposeVi} (Chưa kết nối hệ thống đối tác thật).`,
      detailEn: configured
        ? `${app.purposeEn} (Env vars present; kept at CONTRACT_VERIFIED until live partner probe).`
        : `${app.purposeEn} (Partner system not connected yet).`,
      requiresOwnerAction: true,
    };
  });

  return [...coreEntries, ...partnerEntries];
}

// ---- Scoped API Credentials (SHA-256 hashed at rest; never stores plaintext) ----
export interface ScopedApiCredentialRecord {
  credentialId: string;
  label: string;
  appId: TimEcosystemAppId;
  workspaceId: string;
  orgId: string;
  allowedWorkbookIds?: string[];
  tokenPrefix: string;
  secretHash: string;
  scopes: EcosystemPermissionScope[];
  createdByUid: string;
  createdAtMs: number;
  expiresAtMs: number;
  revokedAtMs: number | null;
}

export function hashCredentialSecret(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function issueScopedApiCredential(params: {
  label: string;
  appId: TimEcosystemAppId;
  workspaceId: string;
  orgId: string;
  allowedWorkbookIds?: string[];
  scopes: EcosystemPermissionScope[];
  createdByUid: string;
  ttlDays?: number;
  nowMs?: number;
}): { record: ScopedApiCredentialRecord; rawTokenOnce: string } {
  const nowMs = params.nowMs ?? Date.now();
  const safeScopes = Array.from(
    new Set(params.scopes.filter((s) => ALL_ECOSYSTEM_SCOPES.includes(s)))
  );
  if (safeScopes.length === 0) {
    throw new Error('SCOPES_REQUIRED');
  }
  const appDef = TIM_ECOSYSTEM_APPS.find((a) => a.id === params.appId);
  if (appDef) {
    for (const s of safeScopes) {
      if (!appDef.supportedScopes.includes(s)) {
        throw new Error(`SCOPE_NOT_ALLOWED_FOR_APP:${s}`);
      }
    }
  }
  const allowedWorkbookIds = Array.isArray(params.allowedWorkbookIds)
    ? Array.from(new Set(params.allowedWorkbookIds.map((w) => String(w).trim()).filter(Boolean)))
    : undefined;
  const prefix = crypto.randomBytes(4).toString('hex');
  const secretBody = crypto.randomBytes(24).toString('base64url');
  const rawTokenOnce = `vot_v1_${prefix}_${secretBody}`;
  const ttlMs = Math.min(365, Math.max(1, params.ttlDays ?? 90)) * 24 * 60 * 60_000;

  return {
    rawTokenOnce,
    record: {
      credentialId: `cred_${crypto.randomBytes(8).toString('hex')}`,
      label: String(params.label || params.appId).trim().slice(0, 80),
      appId: params.appId,
      workspaceId: params.workspaceId,
      orgId: params.orgId,
      ...(allowedWorkbookIds && allowedWorkbookIds.length > 0 ? { allowedWorkbookIds } : {}),
      tokenPrefix: `vot_v1_${prefix}`,
      secretHash: hashCredentialSecret(rawTokenOnce),
      scopes: safeScopes,
      createdByUid: params.createdByUid,
      createdAtMs: nowMs,
      expiresAtMs: nowMs + ttlMs,
      revokedAtMs: null,
    },
  };
}

export function verifyScopedApiCredential(params: {
  rawToken: string;
  records: readonly ScopedApiCredentialRecord[];
  requiredScope: EcosystemPermissionScope;
  workspaceId?: string;
  workbookId?: string;
  nowMs?: number;
}):
  | { ok: true; record: ScopedApiCredentialRecord }
  | { ok: false; reason: 'INVALID_TOKEN' | 'REVOKED' | 'EXPIRED' | 'SCOPE_DENIED' | 'WORKSPACE_DENIED' | 'WORKBOOK_DENIED' } {
  const raw = String(params.rawToken || '').trim();
  if (!raw.startsWith('vot_v1_')) return { ok: false, reason: 'INVALID_TOKEN' };
  const candidateHash = hashCredentialSecret(raw);
  const matched = params.records.find((r) => timingSafeHexEqual(r.secretHash, candidateHash));
  if (!matched) return { ok: false, reason: 'INVALID_TOKEN' };
  if (matched.revokedAtMs !== null) return { ok: false, reason: 'REVOKED' };
  const nowMs = params.nowMs ?? Date.now();
  if (nowMs > matched.expiresAtMs) return { ok: false, reason: 'EXPIRED' };
  if (!matched.scopes.includes(params.requiredScope)) return { ok: false, reason: 'SCOPE_DENIED' };
  if (params.workspaceId && matched.workspaceId !== params.workspaceId) {
    return { ok: false, reason: 'WORKSPACE_DENIED' };
  }
  if (
    params.workbookId &&
    Array.isArray(matched.allowedWorkbookIds) &&
    matched.allowedWorkbookIds.length > 0 &&
    !matched.allowedWorkbookIds.includes(params.workbookId)
  ) {
    return { ok: false, reason: 'WORKBOOK_DENIED' };
  }
  return { ok: true, record: matched };
}

// ---- Service-to-Service HMAC Webhook Verification & Replay Protection ----
export function signEcosystemWebhookPayload(secret: string, timestampSec: number, rawBody: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestampSec}.${rawBody}`, 'utf8')
    .digest('hex');
}

export function verifyEcosystemWebhookSignature(params: {
  secret: string;
  timestampHeader: string | null;
  signatureHeader: string | null;
  rawBody: string;
  maxReplaySkewSec?: number;
  nowSec?: number;
}): { ok: true; timestampSec: number } | { ok: false; reason: string } {
  if (!params.secret) return { ok: false, reason: 'SECRET_NOT_CONFIGURED' };
  const ts = Number(params.timestampHeader || '');
  if (!Number.isFinite(ts) || ts <= 0) return { ok: false, reason: 'INVALID_TIMESTAMP' };
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const skew = params.maxReplaySkewSec ?? 300;
  if (Math.abs(nowSec - ts) > skew) return { ok: false, reason: 'REPLAY_TIMESTAMP_EXPIRED' };

  const sig = String(params.signatureHeader || '').replace(/^sha256=/i, '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sig)) return { ok: false, reason: 'INVALID_SIGNATURE_FORMAT' };
  const expected = signEcosystemWebhookPayload(params.secret, ts, params.rawBody);
  if (!timingSafeHexEqual(sig, expected)) return { ok: false, reason: 'SIGNATURE_MISMATCH' };
  return { ok: true, timestampSec: ts };
}

// ---- Sliding-Window Scoped Rate Limiter ----
const rateLimitBuckets = new Map<string, number[]>();

export function checkScopedRateLimit(params: {
  key: string;
  maxRequests: number;
  windowMs: number;
  nowMs?: number;
}): { allowed: boolean; remaining: number; resetInMs: number } {
  const nowMs = params.nowMs ?? Date.now();
  const cutoff = nowMs - params.windowMs;
  const list = (rateLimitBuckets.get(params.key) || []).filter((t) => t > cutoff);
  if (list.length >= params.maxRequests) {
    const oldest = list[0] ?? nowMs;
    rateLimitBuckets.set(params.key, list);
    return { allowed: false, remaining: 0, resetInMs: Math.max(1, oldest + params.windowMs - nowMs) };
  }
  list.push(nowMs);
  rateLimitBuckets.set(params.key, list);
  return { allowed: true, remaining: params.maxRequests - list.length, resetInMs: params.windowMs };
}

// ---- Idempotent Event Bus & Audit Log ----
export interface EcosystemEventEnvelope<T = Record<string, unknown>> {
  eventId: string;
  apiVersion: 'v1';
  sourceApp: TimEcosystemAppId | 'vinaoffice';
  eventType: string;
  workspaceId: string;
  orgId?: string;
  occurredAtMs: number;
  payload: T;
  idempotencyKey: string;
}

export interface EcosystemAuditEntry {
  auditId: string;
  timestampMs: number;
  action: string;
  actor: string;
  appId?: TimEcosystemAppId;
  workspaceId?: string;
  outcome: 'allow' | 'deny' | 'error' | 'dry_run';
  reason: string;
}

export class EcosystemEventBus {
  private readonly processedKeys = new Map<string, number>();
  private readonly subscribers = new Map<string, Array<(evt: EcosystemEventEnvelope) => void | Promise<void>>>();
  private readonly audits: EcosystemAuditEntry[] = [];
  private readonly maxAudits = 200;

  recordAudit(entry: Omit<EcosystemAuditEntry, 'auditId' | 'timestampMs'> & { timestampMs?: number }): EcosystemAuditEntry {
    const full: EcosystemAuditEntry = {
      auditId: `eco_${crypto.randomBytes(6).toString('hex')}`,
      timestampMs: entry.timestampMs ?? Date.now(),
      action: entry.action,
      actor: entry.actor,
      appId: entry.appId,
      workspaceId: entry.workspaceId,
      outcome: entry.outcome,
      reason: entry.reason,
    };
    this.audits.unshift(full);
    if (this.audits.length > this.maxAudits) this.audits.length = this.maxAudits;
    return full;
  }

  getRecentAudits(limit = 30): EcosystemAuditEntry[] {
    return this.audits.slice(0, Math.min(200, Math.max(1, limit)));
  }

  subscribe(eventType: string, handler: (evt: EcosystemEventEnvelope) => void | Promise<void>): () => void {
    const arr = this.subscribers.get(eventType) || [];
    arr.push(handler);
    this.subscribers.set(eventType, arr);
    return () => {
      const cur = this.subscribers.get(eventType) || [];
      this.subscribers.set(eventType, cur.filter((h) => h !== handler));
    };
  }

  async publish(event: EcosystemEventEnvelope): Promise<{ accepted: boolean; duplicate: boolean; delivered: number }> {
    const dedupeKey = `${event.sourceApp}:${event.idempotencyKey}`;
    if (this.processedKeys.has(dedupeKey)) {
      return { accepted: false, duplicate: true, delivered: 0 };
    }
    this.processedKeys.set(dedupeKey, Date.now());
    const handlers = [...(this.subscribers.get(event.eventType) || []), ...(this.subscribers.get('*') || [])];
    let delivered = 0;
    for (const h of handlers) {
      await h(event);
      delivered += 1;
    }
    this.recordAudit({
      action: `event.${event.eventType}`,
      actor: event.sourceApp,
      appId: event.sourceApp === 'vinaoffice' ? undefined : event.sourceApp,
      workspaceId: event.workspaceId,
      outcome: 'allow',
      reason: `DELIVERED:${delivered}`,
    });
    return { accepted: true, duplicate: false, delivered };
  }
}

// ---- VinaSheet Connect V1.0 Contracts (Optimistic Concurrency & Schema Mapping) ----
export interface SheetSchemaFieldMapping {
  externalField: string;
  targetColumn: string;
  type: 'string' | 'number' | 'boolean' | 'date_iso';
  required?: boolean;
}

export interface SheetBatchRequest {
  workbookId: string;
  sheetName: string;
  workspaceId: string;
  expectedRevision: number;
  currentRevision: number;
  operation: 'read' | 'append' | 'update';
  mappings: SheetSchemaFieldMapping[];
  rows: Record<string, unknown>[];
}

export function validateAndMapSheetBatch(req: SheetBatchRequest):
  | { ok: true; nextRevision: number; mappedRows: Record<string, string | number | boolean>[]; googleSheetsParityNote: string }
  | { ok: false; status: number; code: string; errors: string[] } {
  if (req.operation !== 'read' && req.expectedRevision !== req.currentRevision) {
    return {
      ok: false,
      status: 409,
      code: 'REVISION_CONFLICT',
      errors: [`Expected revision ${req.expectedRevision}, actual revision is ${req.currentRevision}. Reload before retrying.`],
    };
  }
  if (req.rows.length > 500) {
    return { ok: false, status: 400, code: 'BATCH_TOO_LARGE', errors: ['Maximum 500 rows per batch request.'] };
  }
  const errors: string[] = [];
  const mappedRows: Record<string, string | number | boolean>[] = [];

  for (let i = 0; i < req.rows.length; i++) {
    const raw = req.rows[i];
    const mapped: Record<string, string | number | boolean> = {};
    for (const m of req.mappings) {
      const val = raw[m.externalField];
      if (val === undefined || val === null || val === '') {
        if (m.required) errors.push(`Row ${i + 1}: missing required field '${m.externalField}'.`);
        continue;
      }
      if (m.type === 'number') {
        const num = Number(val);
        if (!Number.isFinite(num)) errors.push(`Row ${i + 1}: field '${m.externalField}' must be a valid number.`);
        else mapped[m.targetColumn] = num;
      } else if (m.type === 'boolean') {
        mapped[m.targetColumn] = val === true || val === 'true' || val === 1;
      } else {
        mapped[m.targetColumn] = String(val).slice(0, 2000);
      }
    }
    mappedRows.push(mapped);
  }
  if (errors.length > 0) {
    return { ok: false, status: 400, code: 'SCHEMA_VALIDATION_FAILED', errors };
  }
  return {
    ok: true,
    nextRevision: req.operation === 'read' ? req.currentRevision : req.currentRevision + 1,
    mappedRows,
    googleSheetsParityNote: 'CONTRACT_VERIFIED_ONLY: Full Google Sheets formula/UI parity requires dedicated live verification.',
  };
}

// ---- VinaDrive & VinaDocs Cross-Application Secure Reference Contracts ----
export interface CrossAppReference {
  refId: string;
  apiVersion: 'v1';
  kind: 'drive_file' | 'vinadoc';
  resourceId: string;
  workspaceId: string;
  allowedAppId: TimEcosystemAppId;
  accessLevel: 'read' | 'comment';
  createdByUid: string;
  expiresAtMs: number;
}

export function createCrossAppReference(params: {
  kind: 'drive_file' | 'vinadoc';
  resourceId: string;
  workspaceId: string;
  allowedAppId: TimEcosystemAppId;
  accessLevel?: 'read' | 'comment';
  createdByUid: string;
  ttlHours?: number;
  nowMs?: number;
}): CrossAppReference {
  const nowMs = params.nowMs ?? Date.now();
  const ttlMs = Math.min(24 * 30, Math.max(1, params.ttlHours ?? 24)) * 60 * 60_000;
  return {
    refId: `xref_${crypto.randomBytes(8).toString('hex')}`,
    apiVersion: 'v1',
    kind: params.kind,
    resourceId: params.resourceId,
    workspaceId: params.workspaceId,
    allowedAppId: params.allowedAppId,
    accessLevel: params.accessLevel ?? 'read',
    createdByUid: params.createdByUid,
    expiresAtMs: nowMs + ttlMs,
  };
}

export type DocApprovalStatus = 'draft' | 'pending_approval' | 'approved' | 'rejected';

export function transitionDocApproval(current: DocApprovalStatus, next: DocApprovalStatus): { ok: true; status: DocApprovalStatus } | { ok: false; reason: string } {
  const allowed: Record<DocApprovalStatus, readonly DocApprovalStatus[]> = {
    draft: ['pending_approval'],
    pending_approval: ['approved', 'rejected'],
    rejected: ['draft', 'pending_approval'],
    approved: [],
  };
  if (!allowed[current].includes(next)) {
    return { ok: false, reason: `INVALID_TRANSITION:${current}->${next}` };
  }
  return { ok: true, status: next };
}

// ---- Project Hub Connect V1.0 Contracts (Dependency Cycle Detection & Rollup) ----
export interface ProjectTaskContract {
  taskId: string;
  milestoneId: string;
  ownerUid: string;
  title: string;
  status: 'todo' | 'in_progress' | 'blocked' | 'done';
  dependsOn: string[];
}

export function detectProjectDependencyCycle(tasks: readonly ProjectTaskContract[]): string[] | null {
  const byId = new Map(tasks.map((t) => [t.taskId, t]));
  const visiting = new Set<string>();
  const visited = new Set<string>();

  function dfs(id: string, path: string[]): string[] | null {
    if (visiting.has(id)) return [...path, id];
    if (visited.has(id)) return null;
    visiting.add(id);
    const task = byId.get(id);
    if (task) {
      for (const dep of task.dependsOn) {
        const cycle = dfs(dep, [...path, id]);
        if (cycle) return cycle;
      }
    }
    visiting.delete(id);
    visited.add(id);
    return null;
  }

  for (const t of tasks) {
    const cycle = dfs(t.taskId, []);
    if (cycle) return cycle;
  }
  return null;
}

export function summarizeProjectProgress(tasks: readonly ProjectTaskContract[]) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'done').length;
  const blocked = tasks.filter((t) => t.status === 'blocked').length;
  const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
  return {
    total,
    done,
    blocked,
    inProgress,
    completionPct: total === 0 ? 0 : Math.round((done / total) * 100),
    hasCycle: detectProjectDependencyCycle(tasks) !== null,
  };
}

// ---- Unified Notification Center V1.0 (Deduplicated, Internal-Only) ----
export interface UnifiedNotificationRecord {
  notificationId: string;
  dedupeKey: string;
  recipientUid: string;
  category: 'app_event' | 'task_reminder' | 'approval_request' | 'system';
  title: string;
  body: string;
  deepLink: string;
  read: boolean;
  createdAtMs: number;
}

export function pushDeduplicatedNotification(
  existing: readonly UnifiedNotificationRecord[],
  incoming: Omit<UnifiedNotificationRecord, 'notificationId' | 'read' | 'createdAtMs'> & { createdAtMs?: number },
  mutedCategories: readonly UnifiedNotificationRecord['category'][] = []
): { list: UnifiedNotificationRecord[]; added: boolean; skippedReason?: 'DUPLICATE' | 'MUTED' } {
  if (mutedCategories.includes(incoming.category)) {
    return { list: [...existing], added: false, skippedReason: 'MUTED' };
  }
  if (existing.some((n) => n.recipientUid === incoming.recipientUid && n.dedupeKey === incoming.dedupeKey)) {
    return { list: [...existing], added: false, skippedReason: 'DUPLICATE' };
  }
  const rec: UnifiedNotificationRecord = {
    notificationId: `ntf_${crypto.randomBytes(6).toString('hex')}`,
    dedupeKey: incoming.dedupeKey,
    recipientUid: incoming.recipientUid,
    category: incoming.category,
    title: incoming.title.slice(0, 140),
    body: incoming.body.slice(0, 400),
    deepLink: incoming.deepLink.startsWith('/') ? incoming.deepLink : '/',
    read: false,
    createdAtMs: incoming.createdAtMs ?? Date.now(),
  };
  return { list: [rec, ...existing], added: true };
}

// ---- Automation Center V1.0 Engine (Trigger -> Condition -> Action -> Result) ----
export type AutomationTriggerType = 'schedule' | 'webhook' | 'data_change' | 'manual';

export interface AutomationWorkflowDef {
  workflowId: string;
  name: string;
  workspaceId: string;
  trigger: AutomationTriggerType;
  conditionField?: string;
  conditionEquals?: string | number | boolean;
  actionKind: 'internal_notification' | 'sheet_append_contract' | 'external_webhook';
  requiresApprovalGate: boolean;
  approvedByUid?: string;
  maxRetries: number;
}

export interface AutomationExecutionResult {
  executionId: string;
  workflowId: string;
  mode: 'dry_run' | 'execute';
  status: 'completed' | 'skipped_condition' | 'awaiting_approval' | 'blocked_external';
  attempts: number;
  summaryVi: string;
  executedAtMs: number;
}

export function evaluateAutomationWorkflow(params: {
  workflow: AutomationWorkflowDef;
  payload: Record<string, unknown>;
  dryRun?: boolean;
  externalOutboundApproved?: boolean;
  nowMs?: number;
}): AutomationExecutionResult {
  const nowMs = params.nowMs ?? Date.now();
  const mode: 'dry_run' | 'execute' = params.dryRun === false ? 'execute' : 'dry_run';
  const executionId = `run_${crypto.randomBytes(6).toString('hex')}`;

  if (params.workflow.conditionField) {
    const actual = params.payload[params.workflow.conditionField];
    if (actual !== params.workflow.conditionEquals) {
      return {
        executionId,
        workflowId: params.workflow.workflowId,
        mode,
        status: 'skipped_condition',
        attempts: 1,
        summaryVi: `Bỏ qua vì điều kiện '${params.workflow.conditionField}' không khớp.`,
        executedAtMs: nowMs,
      };
    }
  }

  if (params.workflow.requiresApprovalGate && !params.workflow.approvedByUid) {
    return {
      executionId,
      workflowId: params.workflow.workflowId,
      mode,
      status: 'awaiting_approval',
      attempts: 1,
      summaryVi: 'Đang chờ người có thẩm quyền phê duyệt tại Approval Gate.',
      executedAtMs: nowMs,
    };
  }

  if (params.workflow.actionKind === 'external_webhook' && !params.externalOutboundApproved && mode === 'execute') {
    return {
      executionId,
      workflowId: params.workflow.workflowId,
      mode,
      status: 'blocked_external',
      attempts: 1,
      summaryVi: 'Chặn gửi dữ liệu ra ngoài khi chưa có kết nối được chủ sở hữu phê duyệt.',
      executedAtMs: nowMs,
    };
  }

  return {
    executionId,
    workflowId: params.workflow.workflowId,
    mode,
    status: 'completed',
    attempts: 1,
    summaryVi:
      mode === 'dry_run'
        ? `Chạy thử (Dry Run) thành công cho '${params.workflow.name}'. Không tác động dữ liệu thật.`
        : `Thực thi nội bộ thành công cho '${params.workflow.name}'.`,
    executedAtMs: nowMs,
  };
}

// ---- Runtime Singleton Store (Isolated In-Memory Until Approved Firestore Cutover) ----
export const runtimeEcosystemEventBus = new EcosystemEventBus();
const runtimeCredentials: ScopedApiCredentialRecord[] = [];

export function getRuntimeCredentials(): ScopedApiCredentialRecord[] {
  return runtimeCredentials;
}

export function addRuntimeCredential(rec: ScopedApiCredentialRecord): void {
  runtimeCredentials.push(rec);
}

export function revokeRuntimeCredential(credentialId: string, nowMs = Date.now()): boolean {
  const target = runtimeCredentials.find((c) => c.credentialId === credentialId);
  if (!target || target.revokedAtMs !== null) return false;
  target.revokedAtMs = nowMs;
  return true;
}
