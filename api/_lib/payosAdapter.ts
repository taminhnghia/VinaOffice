import crypto from 'node:crypto';
import {
  calculateAuthoritativeOrderAmount,
  createPendingPaymentOrder,
  SERVER_AUTHORITATIVE_PLAN_PRICES,
  type BillingCycle,
  type CouponDefinition,
  type PaymentOrderRecord,
  type PaymentOrderStatus,
  type PaymentProviderId,
} from '../../src/services/paymentFoundationService.ts';
import type { SubscriptionPlanId } from '../../src/services/subscriptionService.ts';
import { deriveServiceState, type ServiceReadinessState } from './readinessState.ts';
import {
  defaultPaymentLedgerStore,
  getPaymentPersistenceReadiness,
  type AtomicCommitResult,
  type PaymentLedgerStore,
  type StoredPaymentOrder,
} from './paymentStore.ts';

/**
 * VinaOffice AI V4.5.1 — payOS Real Server-Side Payment Adapter
 *
 * - Never treats PAYMENT_LIVE_ENABLED alone as verified/sandbox_ready.
 * - Uses strict 8-state readiness machine.
 * - Real payOS v2 HTTPS REST API client (POST/GET/cancel payment-requests) with injectable fetchImpl.
 * - Server-authoritative pricing, ASCII-sorted HMAC-SHA256, timingSafeEqual, replay guard,
 *   redirect origin allowlist, and atomic idempotent webhook transaction ledger.
 * - Stripe remains explicitly NOT_CONFIGURED / LIVE_LOCKED until keys & webhook are wired.
 */

export interface PaymentGatewayReadiness {
  provider: PaymentProviderId;
  state: ServiceReadinessState;
  configured: boolean;
  liveEnabled: boolean;
  integrationVerified: boolean;
  mode: 'config_required' | 'live_locked' | 'configured' | 'integration_verified' | 'live_enabled';
  missingEnvKeys: string[];
  stripeState: ServiceReadinessState;
  persistenceBackend: 'memory_ledger' | 'firestore_rest_configured';
  persistenceDurable: boolean;
  noteVi: string;
}

export function getPaymentGatewayReadiness(env: NodeJS.ProcessEnv = process.env): PaymentGatewayReadiness {
  const missing: string[] = [];
  if (!String(env.PAYOS_CLIENT_ID || '').trim()) missing.push('PAYOS_CLIENT_ID');
  if (!String(env.PAYOS_API_KEY || '').trim()) missing.push('PAYOS_API_KEY');
  if (!String(env.PAYOS_CHECKSUM_KEY || '').trim()) missing.push('PAYOS_CHECKSUM_KEY');

  const configured = missing.length === 0;
  const liveEnabled = env.PAYMENT_LIVE_ENABLED === 'true';
  const integrationVerified = env.PAYMENT_INTEGRATION_VERIFIED === 'true';
  const persistence = getPaymentPersistenceReadiness(env);

  const state = deriveServiceState({
    configured,
    liveEnabled,
    integrationVerified,
    requiresLiveKillSwitch: true,
  });

  let mode: PaymentGatewayReadiness['mode'] = 'config_required';
  if (configured) {
    if (!liveEnabled) {
      mode = integrationVerified ? 'integration_verified' : 'live_locked';
    } else {
      mode = integrationVerified ? 'live_enabled' : 'configured';
    }
  }

  const stripeConfigured = Boolean(
    String(env.STRIPE_SECRET_KEY || '').trim() && String(env.STRIPE_WEBHOOK_SECRET || '').trim(),
  );
  const stripeState: ServiceReadinessState = stripeConfigured ? 'LIVE_LOCKED' : 'NOT_CONFIGURED';

  const noteVi = !configured
    ? 'Chưa cấu hình payOS. Đang giữ chế độ an toàn — không mở thu phí thật.'
    : !liveEnabled
      ? integrationVerified
        ? 'payOS đã xác minh tích hợp nhưng đang khóa kích hoạt live (PAYMENT_LIVE_ENABLED=false).'
        : 'Đã đủ khóa payOS nhưng đang khóa live và chưa có bằng chứng kiểm thử giao dịch sandbox.'
      : integrationVerified
        ? 'payOS đã xác minh tích hợp và bật kích hoạt live bởi chủ sở hữu.'
        : 'Đã bật PAYMENT_LIVE_ENABLED=true nhưng CHƯA xác minh tích hợp giao dịch thực (PAYMENT_INTEGRATION_VERIFIED=false).';

  return {
    provider: 'payos',
    state,
    configured,
    liveEnabled,
    integrationVerified,
    mode,
    missingEnvKeys: missing,
    stripeState,
    persistenceBackend: persistence.backend,
    persistenceDurable: persistence.durableAcrossRestarts,
    noteVi,
  };
}

export function isAllowedRedirectUrl(rawUrl: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const allowlistRaw = String(
      env.PAYMENT_ALLOWED_REDIRECT_ORIGINS || 'https://www.vinaoffice.asia,https://vinaoffice.asia',
    );
    const allowedOrigins = allowlistRaw
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, '').toLowerCase())
      .filter(Boolean);
    return allowedOrigins.includes(parsed.origin.toLowerCase());
  } catch {
    return false;
  }
}

export function buildCanonicalPayosSignatureData(data: Record<string, unknown>): string {
  return Object.keys(data)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .map((key) => {
      const value = data[key];
      const serialized =
        value === null || value === undefined
          ? ''
          : typeof value === 'object'
            ? JSON.stringify(value)
            : String(value);
      return `${key}=${serialized}`;
    })
    .join('&');
}

export function computePayosChecksumHmac(data: Record<string, unknown>, checksumKey: string): string {
  const canonical = buildCanonicalPayosSignatureData(data);
  return crypto.createHmac('sha256', checksumKey).update(canonical, 'utf8').digest('hex');
}

function safeHexEqual(a: string, b: string): boolean {
  const hexA = a.trim().toLowerCase();
  const hexB = b.trim().toLowerCase();
  if (!hexA || hexA.length !== hexB.length || hexA.length % 2 !== 0) return false;
  if (!/^[0-9a-f]+$/.test(hexA) || !/^[0-9a-f]+$/.test(hexB)) return false;
  return crypto.timingSafeEqual(Buffer.from(hexA, 'hex'), Buffer.from(hexB, 'hex'));
}

export function verifyPayosWebhookChecksum(params: {
  data: Record<string, unknown>;
  signature: string;
  checksumKey: string;
  eventId: string;
  processedEventIds: Set<string>;
  timestampSec?: number;
  nowMs?: number;
  maxSkewSec?: number;
}): {
  ok: boolean;
  reason: 'VERIFIED' | 'MISSING_KEY' | 'REPLAY_WINDOW_EXCEEDED' | 'DUPLICATE_EVENT' | 'INVALID_SIGNATURE';
} {
  if (!params.checksumKey || !params.checksumKey.trim()) return { ok: false, reason: 'MISSING_KEY' };
  const maxSkew = params.maxSkewSec ?? 300;
  if (typeof params.timestampSec === 'number') {
    const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
    if (!Number.isFinite(params.timestampSec) || Math.abs(nowSec - params.timestampSec) > maxSkew) {
      return { ok: false, reason: 'REPLAY_WINDOW_EXCEEDED' };
    }
  }
  const eid = String(params.eventId || '').trim();
  if (!eid || params.processedEventIds.has(eid)) return { ok: false, reason: 'DUPLICATE_EVENT' };
  const expected = computePayosChecksumHmac(params.data, params.checksumKey);
  if (!safeHexEqual(expected, String(params.signature || ''))) {
    return { ok: false, reason: 'INVALID_SIGNATURE' };
  }
  params.processedEventIds.add(eid);
  return { ok: true, reason: 'VERIFIED' };
}

export interface PayosPaymentLinkDraft {
  orderCode: number;
  amount: number;
  description: string;
  returnUrl: string;
  cancelUrl: string;
  signature: string;
}

export function buildServerSidePaymentLinkRequest(params: {
  orderCode: number;
  planId: SubscriptionPlanId;
  billingCycle: BillingCycle;
  extraSeats?: number;
  coupon?: CouponDefinition | null;
  returnUrl: string;
  cancelUrl: string;
  checksumKey: string;
  env?: NodeJS.ProcessEnv;
}): { ok: true; draft: PayosPaymentLinkDraft; serverTotalVnd: number } | { ok: false; error: string } {
  if (!Number.isInteger(params.orderCode) || params.orderCode <= 0) {
    return { ok: false, error: 'INVALID_ORDER_CODE' };
  }
  if (!params.checksumKey.trim()) {
    return { ok: false, error: 'CONFIG_REQUIRED' };
  }
  if (!SERVER_AUTHORITATIVE_PLAN_PRICES[params.planId]) {
    return { ok: false, error: 'INVALID_PLAN' };
  }
  if (params.env) {
    if (!isAllowedRedirectUrl(params.returnUrl, params.env) || !isAllowedRedirectUrl(params.cancelUrl, params.env)) {
      return { ok: false, error: 'DISALLOWED_REDIRECT_URL' };
    }
  }
  const pricing = calculateAuthoritativeOrderAmount({
    planId: params.planId,
    billingCycle: params.billingCycle,
    extraSeats: params.extraSeats,
    coupon: params.coupon,
  });
  if (pricing.totalVnd <= 0) {
    return { ok: false, error: 'ZERO_AMOUNT_NO_CHECKOUT' };
  }
  const description = `VO ${params.planId.toUpperCase()} ${params.orderCode}`.slice(0, 25);
  const corePayload = {
    amount: pricing.totalVnd,
    cancelUrl: params.cancelUrl,
    description,
    orderCode: params.orderCode,
    returnUrl: params.returnUrl,
  };
  return {
    ok: true,
    serverTotalVnd: pricing.totalVnd,
    draft: {
      ...corePayload,
      signature: computePayosChecksumHmac(corePayload, params.checksumKey),
    },
  };
}

function getPayosBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = String(env.PAYOS_API_BASE_URL || 'https://api-merchant.payos.vn').trim().replace(/\/+$/, '');
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return raw;
  } catch {
    // Fallback
  }
  return 'https://api-merchant.payos.vn';
}

export interface CreatePayosCheckoutResult {
  ok: boolean;
  code:
    | 'CREATED'
    | 'REUSED'
    | 'CONFIG_REQUIRED'
    | 'DISALLOWED_REDIRECT_URL'
    | 'INVALID_PLAN'
    | 'ZERO_AMOUNT_NO_CHECKOUT'
    | 'PROVIDER_ERROR';
  order?: StoredPaymentOrder;
  checkoutUrl?: string;
  paymentLinkId?: string;
  httpStatus?: number;
  noteVi: string;
}

export async function createPayosCheckoutOrder(params: {
  ownerUid: string;
  orgId?: string;
  planId: SubscriptionPlanId;
  billingCycle: BillingCycle;
  extraSeats?: number;
  coupon?: CouponDefinition | null;
  idempotencyKey: string;
  returnUrl?: string;
  cancelUrl?: string;
  orderCode?: number;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  store?: PaymentLedgerStore;
  nowMs?: number;
}): Promise<CreatePayosCheckoutResult> {
  const env = params.env ?? process.env;
  const readiness = getPaymentGatewayReadiness(env);
  if (!readiness.configured) {
    return { ok: false, code: 'CONFIG_REQUIRED', noteVi: readiness.noteVi };
  }
  const returnUrl = String(params.returnUrl || env.PAYOS_RETURN_URL || 'https://www.vinaoffice.asia/billing/return');
  const cancelUrl = String(params.cancelUrl || env.PAYOS_CANCEL_URL || 'https://www.vinaoffice.asia/billing/cancel');
  if (!isAllowedRedirectUrl(returnUrl, env) || !isAllowedRedirectUrl(cancelUrl, env)) {
    return {
      ok: false,
      code: 'DISALLOWED_REDIRECT_URL',
      noteVi: 'URL chuyển hướng return/cancel không nằm trong danh sách tên miền HTTPS được phê duyệt.',
    };
  }
  const nowMs = params.nowMs ?? Date.now();
  const orderCode =
    params.orderCode ?? Math.floor((nowMs % 1_000_000_000) * 10 + Math.floor(Math.random() * 10));
  const checksumKey = String(env.PAYOS_CHECKSUM_KEY || '').trim();
  const built = buildServerSidePaymentLinkRequest({
    orderCode,
    planId: params.planId,
    billingCycle: params.billingCycle,
    extraSeats: params.extraSeats,
    coupon: params.coupon,
    returnUrl,
    cancelUrl,
    checksumKey,
    env,
  });
  if (!built.ok) {
    return {
      ok: false,
      code:
        built.error === 'INVALID_PLAN'
          ? 'INVALID_PLAN'
          : built.error === 'ZERO_AMOUNT_NO_CHECKOUT'
            ? 'ZERO_AMOUNT_NO_CHECKOUT'
            : 'CONFIG_REQUIRED',
      noteVi: `Không thể tạo liên kết thanh toán: ${built.error}`,
    };
  }

  const fetchFn = params.fetchImpl ?? globalThis.fetch;
  const baseUrl = getPayosBaseUrl(env);
  try {
    const response = await fetchFn(`${baseUrl}/v2/payment-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': String(env.PAYOS_CLIENT_ID || '').trim(),
        'x-api-key': String(env.PAYOS_API_KEY || '').trim(),
      },
      body: JSON.stringify(built.draft),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        httpStatus: response.status,
        noteVi: `payOS trả về mã HTTP ${response.status}.`,
      };
    }
    const payload = (await response.json()) as {
      code?: string;
      desc?: string;
      data?: { checkoutUrl?: string; paymentLinkId?: string; orderCode?: number };
    };
    if (payload?.code !== '00' || !payload.data?.checkoutUrl) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        httpStatus: response.status,
        noteVi: `payOS từ chối tạo đơn (${payload?.code || 'ERR'}).`,
      };
    }

    const store = params.store ?? defaultPaymentLedgerStore;
    const pendingOrder = createPendingPaymentOrder({
      orderId: `ord_${orderCode}`,
      ownerUid: params.ownerUid,
      orgId: params.orgId,
      planId: params.planId,
      billingCycle: params.billingCycle,
      provider: 'payos',
      idempotencyKey: params.idempotencyKey,
      extraSeats: params.extraSeats,
      coupon: params.coupon,
      nowMs,
    });
    const saved = await store.createOrder(pendingOrder, orderCode, {
      checkoutUrl: payload.data.checkoutUrl,
      paymentLinkId: payload.data.paymentLinkId,
    });
    if (!saved.ok) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        noteVi: `Không lưu được đơn hàng nội bộ: ${saved.error}`,
      };
    }
    return {
      ok: true,
      code: saved.reused ? 'REUSED' : 'CREATED',
      order: saved.order,
      checkoutUrl: saved.order.checkoutUrl,
      paymentLinkId: saved.order.paymentLinkId,
      httpStatus: response.status,
      noteVi: saved.reused ? 'Trả lại đơn hàng đã tạo trước đó (idempotent).' : 'Đã tạo liên kết thanh toán payOS.',
    };
  } catch (err) {
    return {
      ok: false,
      code: 'PROVIDER_ERROR',
      noteVi: `Lỗi kết nối payOS: ${err instanceof Error ? err.name : 'NETWORK_ERROR'}.`,
    };
  }
}

export async function queryPayosPaymentStatus(params: {
  orderCode: number;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; status?: string; amountVnd?: number; httpStatus?: number; error?: string }> {
  const env = params.env ?? process.env;
  const readiness = getPaymentGatewayReadiness(env);
  if (!readiness.configured) return { ok: false, error: 'CONFIG_REQUIRED' };
  const fetchFn = params.fetchImpl ?? globalThis.fetch;
  try {
    const response = await fetchFn(`${getPayosBaseUrl(env)}/v2/payment-requests/${params.orderCode}`, {
      method: 'GET',
      headers: {
        'x-client-id': String(env.PAYOS_CLIENT_ID || '').trim(),
        'x-api-key': String(env.PAYOS_API_KEY || '').trim(),
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { ok: false, httpStatus: response.status, error: `HTTP_${response.status}` };
    const body = (await response.json()) as {
      code?: string;
      data?: { status?: string; amount?: number };
    };
    if (body?.code !== '00' || !body.data) return { ok: false, httpStatus: response.status, error: body?.code || 'ERR' };
    return {
      ok: true,
      httpStatus: response.status,
      status: String(body.data.status || '').toUpperCase(),
      amountVnd: typeof body.data.amount === 'number' ? body.data.amount : undefined,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.name : 'NETWORK_ERROR' };
  }
}

export async function cancelPayosPaymentLink(params: {
  orderCode: number;
  cancellationReason?: string;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; httpStatus?: number; error?: string }> {
  const env = params.env ?? process.env;
  const readiness = getPaymentGatewayReadiness(env);
  if (!readiness.configured) return { ok: false, error: 'CONFIG_REQUIRED' };
  const fetchFn = params.fetchImpl ?? globalThis.fetch;
  try {
    const response = await fetchFn(`${getPayosBaseUrl(env)}/v2/payment-requests/${params.orderCode}/cancel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': String(env.PAYOS_CLIENT_ID || '').trim(),
        'x-api-key': String(env.PAYOS_API_KEY || '').trim(),
      },
      body: JSON.stringify({
        cancellationReason: String(params.cancellationReason || 'Khách hàng hủy đơn').slice(0, 120),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { ok: false, httpStatus: response.status, error: `HTTP_${response.status}` };
    const body = (await response.json()) as { code?: string };
    return body?.code === '00'
      ? { ok: true, httpStatus: response.status }
      : { ok: false, httpStatus: response.status, error: body?.code || 'ERR' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.name : 'NETWORK_ERROR' };
  }
}

/**
 * Full server-side webhook processing pipeline:
 * 1. Verifies HMAC-SHA256 checksum & optional replay timestamp window.
 * 2. Commits atomically into PaymentLedgerStore (order + txRef + entitlement + event).
 * 3. Rolls back cleanly on partial failure so retries succeed without double-activation.
 */
export async function processPayosWebhookTransaction(params: {
  data: Record<string, unknown>;
  signature: string;
  checksumKey: string;
  eventKey: string;
  timestampSec?: number;
  nowMs?: number;
  maxSkewSec?: number;
  store?: PaymentLedgerStore;
  simulateEntitlementFailure?: boolean;
}): Promise<{
  ok: boolean;
  reason: string;
  commit?: AtomicCommitResult;
}> {
  if (!params.checksumKey || !params.checksumKey.trim()) {
    return { ok: false, reason: 'MISSING_KEY' };
  }
  const nowMs = params.nowMs ?? Date.now();
  const maxSkew = params.maxSkewSec ?? 300;
  if (typeof params.timestampSec === 'number') {
    const nowSec = Math.floor(nowMs / 1000);
    if (!Number.isFinite(params.timestampSec) || Math.abs(nowSec - params.timestampSec) > maxSkew) {
      return { ok: false, reason: 'REPLAY_WINDOW_EXCEEDED' };
    }
  }
  const expected = computePayosChecksumHmac(params.data, params.checksumKey);
  if (!safeHexEqual(expected, String(params.signature || ''))) {
    return { ok: false, reason: 'INVALID_SIGNATURE' };
  }
  const orderCode = Number(params.data.orderCode);
  const amountVnd = Number(params.data.amount);
  const status = String(params.data.status || params.data.code || '').toUpperCase();
  const providerTxRef = String(params.data.reference || params.data.paymentLinkId || params.eventKey || '').trim();
  if (status && status !== 'PAID' && status !== '00') {
    return { ok: false, reason: 'PAYMENT_NOT_PAID_STATUS' };
  }
  const store = params.store ?? defaultPaymentLedgerStore;
  const commit = await store.commitVerifiedPaymentTransaction({
    eventKey: params.eventKey,
    provider: 'payos',
    orderCode,
    paidAmountVnd: amountVnd,
    providerTxRef,
    nowMs,
    simulateEntitlementFailure: params.simulateEntitlementFailure,
  });
  return { ok: commit.ok, reason: commit.code, commit };
}

export interface EntitlementActivationDecision {
  allowActivation: boolean;
  nextStatus: PaymentOrderStatus;
  reason:
    | 'ACTIVATED_BY_VERIFIED_WEBHOOK'
    | 'ACTIVATED_BY_ADMIN_RECONCILIATION'
    | 'CLIENT_CALLBACK_FORBIDDEN'
    | 'ORDER_NOT_PENDING'
    | 'AMOUNT_MISMATCH'
    | 'MISSING_VERIFICATION_PROOF';
}

export function evaluateSubscriptionEntitlementActivation(params: {
  order: PaymentOrderRecord;
  source: 'client_callback' | 'verified_webhook' | 'admin_manual_reconciliation';
  paidAmountVnd: number;
  verifiedByRef: string;
}): EntitlementActivationDecision {
  if (params.source === 'client_callback') {
    return { allowActivation: false, nextStatus: params.order.status, reason: 'CLIENT_CALLBACK_FORBIDDEN' };
  }
  if (params.order.status !== 'pending') {
    return { allowActivation: false, nextStatus: params.order.status, reason: 'ORDER_NOT_PENDING' };
  }
  if (!params.verifiedByRef || !params.verifiedByRef.trim()) {
    return { allowActivation: false, nextStatus: 'pending', reason: 'MISSING_VERIFICATION_PROOF' };
  }
  if (!Number.isFinite(params.paidAmountVnd) || Math.round(params.paidAmountVnd) !== params.order.totalVnd) {
    return { allowActivation: false, nextStatus: 'failed', reason: 'AMOUNT_MISMATCH' };
  }
  return {
    allowActivation: true,
    nextStatus: 'paid',
    reason:
      params.source === 'verified_webhook'
        ? 'ACTIVATED_BY_VERIFIED_WEBHOOK'
        : 'ACTIVATED_BY_ADMIN_RECONCILIATION',
  };
}

export function buildManualTransferReconciliationNote(params: {
  orderId: string;
  provider: PaymentProviderId;
  bankRef: string;
  receivedAmountVnd: number;
  reviewerAdminUid: string;
}): { ok: true; record: Record<string, string | number> } | { ok: false; error: string } {
  if (!params.bankRef.trim() || !params.reviewerAdminUid.trim() || params.receivedAmountVnd <= 0) {
    return { ok: false, error: 'MISSING_RECONCILIATION_PROOF' };
  }
  return {
    ok: true,
    record: {
      orderId: params.orderId.trim(),
      provider: params.provider,
      bankRef: params.bankRef.trim().slice(0, 80),
      receivedAmountVnd: Math.round(params.receivedAmountVnd),
      reviewerAdminUid: params.reviewerAdminUid.trim(),
      reconciledAtIso: new Date().toISOString(),
    },
  };
}

export function evaluateRenewalReminderWindow(params: {
  expiresAtMs: number;
  nowMs?: number;
}): { shouldRemind: boolean; daysRemaining: number; stage: 'none' | 'd7' | 'd3' | 'd1' | 'expired' } {
  const nowMs = params.nowMs ?? Date.now();
  const daysRemaining = Math.ceil((params.expiresAtMs - nowMs) / 86_400_000);
  if (daysRemaining <= 0) return { shouldRemind: true, daysRemaining: 0, stage: 'expired' };
  if (daysRemaining <= 1) return { shouldRemind: true, daysRemaining, stage: 'd1' };
  if (daysRemaining <= 3) return { shouldRemind: true, daysRemaining, stage: 'd3' };
  if (daysRemaining <= 7) return { shouldRemind: true, daysRemaining, stage: 'd7' };
  return { shouldRemind: false, daysRemaining, stage: 'none' };
}
