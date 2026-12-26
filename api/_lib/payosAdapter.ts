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
  buildNamespacedIdempotencyKey,
  defaultPaymentLedgerStore,
  getPaymentPersistenceReadiness,
  type AtomicCommitResult,
  type PaymentLedgerStore,
  type StoredPaymentOrder,
} from './paymentStore.ts';

/**
 * VinaOffice AI V4.6.0 — Hardened payOS v2 Server-Side Payment Adapter
 *
 * - 8-condition strict checkout activation gate before calling provider API.
 * - 9-step idempotent checkout order (reserve intent -> call provider -> link response).
 * - Never allows cross-account idempotency hijack (namespaced by ownerUid).
 * - Ambiguous network failures mark order `reconciliation_required` instead of minting duplicates.
 * - Webhooks derive event identity from signed provider payload (never unsigned header alone),
 *   require explicit paid status, verify currency/amount/txRef uniqueness, and support delayed retries.
 * - Webhook settlement operates under a separate policy from checkout live suspension.
 */

export interface PaymentGatewayReadiness {
  provider: PaymentProviderId;
  state: ServiceReadinessState;
  configured: boolean;
  liveEnabled: boolean;
  ownerApproved: boolean;
  integrationVerified: boolean;
  mode: 'config_required' | 'live_locked' | 'configured' | 'integration_verified' | 'live_enabled';
  missingEnvKeys: string[];
  stripeState: ServiceReadinessState;
  persistenceBackend: 'memory_demo_only' | 'firestore_rest';
  persistenceDurable: boolean;
  persistenceVerified: boolean;
  allowsProductionCheckout: boolean;
  noteVi: string;
}

export function getPaymentGatewayReadiness(env: NodeJS.ProcessEnv = process.env): PaymentGatewayReadiness {
  const missing: string[] = [];
  if (!String(env.PAYOS_CLIENT_ID || '').trim()) missing.push('PAYOS_CLIENT_ID');
  if (!String(env.PAYOS_API_KEY || '').trim()) missing.push('PAYOS_API_KEY');
  if (!String(env.PAYOS_CHECKSUM_KEY || '').trim()) missing.push('PAYOS_CHECKSUM_KEY');

  const configured = missing.length === 0;
  const liveEnabled = env.PAYMENT_LIVE_ENABLED === 'true';
  const ownerApproved = env.PAYMENT_OWNER_APPROVED === 'true';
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

  const allowsProductionCheckout = Boolean(
    configured &&
      integrationVerified &&
      persistence.allowsProductionPayments &&
      ownerApproved &&
      liveEnabled,
  );

  const noteVi = !configured
    ? 'Chưa cấu hình payOS. Đang giữ chế độ an toàn — không mở thu phí thật.'
    : !persistence.allowsProductionPayments
      ? 'Chưa xác minh kho lưu trữ thanh toán bền vững (PAYMENT_DB_VERIFIED=false). Đã khóa checkout production.'
      : !integrationVerified
        ? 'Đã đủ khóa payOS nhưng CHƯA xác minh tích hợp giao dịch thực (PAYMENT_INTEGRATION_VERIFIED=false).'
        : !ownerApproved
          ? 'Đã xác minh tích hợp nhưng chưa có xác nhận kích hoạt của chủ sở hữu (PAYMENT_OWNER_APPROVED=false).'
          : !liveEnabled
            ? 'Sẵn sàng kích hoạt nhưng đang tạm khóa (PAYMENT_LIVE_ENABLED=false).'
            : 'payOS đã đạt đủ 8 điều kiện mở checkout production.';

  return {
    provider: 'payos',
    state,
    configured,
    liveEnabled,
    ownerApproved,
    integrationVerified,
    mode,
    missingEnvKeys: missing,
    stripeState,
    persistenceBackend: persistence.backend,
    persistenceDurable: persistence.durableAcrossRestarts,
    persistenceVerified: persistence.durableVerified,
    allowsProductionCheckout,
    noteVi,
  };
}

export interface CheckoutActivationGateResult {
  allowed: boolean;
  code:
    | 'ALLOWED'
    | 'UNAUTHENTICATED'
    | 'UNAUTHORIZED_ORG'
    | 'INVALID_PRICING'
    | 'CONFIG_REQUIRED'
    | 'INTEGRATION_NOT_VERIFIED'
    | 'DURABLE_REPOSITORY_REQUIRED'
    | 'OWNER_APPROVAL_REQUIRED'
    | 'CHECKOUT_LIVE_DISABLED';
  reasons: string[];
}

export function evaluateCheckoutActivationGate(params: {
  ownerUid?: string | null;
  orgId?: string;
  authorizedOrgIds?: string[];
  serverTotalVnd: number;
  store: PaymentLedgerStore;
  env?: NodeJS.ProcessEnv;
}): CheckoutActivationGateResult {
  const env = params.env ?? process.env;
  const reasons: string[] = [];

  if (!params.ownerUid || !params.ownerUid.trim()) {
    return { allowed: false, code: 'UNAUTHENTICATED', reasons: ['AUTHENTICATION_REQUIRED'] };
  }
  if (params.orgId && params.authorizedOrgIds && !params.authorizedOrgIds.includes(params.orgId)) {
    return { allowed: false, code: 'UNAUTHORIZED_ORG', reasons: ['ORG_MEMBERSHIP_NOT_VERIFIED'] };
  }
  if (!Number.isFinite(params.serverTotalVnd) || params.serverTotalVnd <= 0) {
    return { allowed: false, code: 'INVALID_PRICING', reasons: ['SERVER_PRICE_INVALID'] };
  }

  const readiness = getPaymentGatewayReadiness(env);
  if (!readiness.configured) reasons.push('PROVIDER_NOT_CONFIGURED');
  if (!readiness.integrationVerified) reasons.push('INTEGRATION_NOT_VERIFIED');
  if (!params.store.readiness().allowsProductionPayments) reasons.push('DURABLE_REPOSITORY_REQUIRED');
  if (!readiness.ownerApproved) reasons.push('OWNER_APPROVAL_REQUIRED');
  if (!readiness.liveEnabled) reasons.push('CHECKOUT_LIVE_DISABLED');

  if (reasons.length > 0) {
    const first = reasons[0];
    const codeMap: Record<string, CheckoutActivationGateResult['code']> = {
      PROVIDER_NOT_CONFIGURED: 'CONFIG_REQUIRED',
      INTEGRATION_NOT_VERIFIED: 'INTEGRATION_NOT_VERIFIED',
      DURABLE_REPOSITORY_REQUIRED: 'DURABLE_REPOSITORY_REQUIRED',
      OWNER_APPROVAL_REQUIRED: 'OWNER_APPROVAL_REQUIRED',
      CHECKOUT_LIVE_DISABLED: 'CHECKOUT_LIVE_DISABLED',
    };
    return { allowed: false, code: codeMap[first] || 'CHECKOUT_LIVE_DISABLED', reasons };
  }

  return { allowed: true, code: 'ALLOWED', reasons: [] };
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
    | 'UNAUTHENTICATED'
    | 'UNAUTHORIZED_ORG'
    | 'INVALID_IDEMPOTENCY_KEY_FORMAT'
    | 'INTEGRATION_NOT_VERIFIED'
    | 'DURABLE_REPOSITORY_REQUIRED'
    | 'OWNER_APPROVAL_REQUIRED'
    | 'CHECKOUT_LIVE_DISABLED'
    | 'DISALLOWED_REDIRECT_URL'
    | 'INVALID_PLAN'
    | 'ZERO_AMOUNT_NO_CHECKOUT'
    | 'RECONCILIATION_REQUIRED'
    | 'PROVIDER_ERROR';
  order?: StoredPaymentOrder;
  checkoutUrl?: string;
  paymentLinkId?: string;
  httpStatus?: number;
  gateReasons?: string[];
  noteVi: string;
}

/**
 * 9-step durable checkout execution order:
 * 1. Authenticate caller
 * 2. Validate plan, cycle, org, coupon, seats & server pricing
 * 3. Validate idempotency key length/format
 * 4. Namespace idempotency key by ownerUid + operation
 * 5. Enforce 8-condition production activation gate (unless isolated unit test override)
 * 6. Reserve persistent unique orderCode & pending order intent FIRST
 * 7. Call approved payOS v2 endpoint
 * 8. Persist provider response (or mark reconciliation_required on ambiguous network failure)
 * 9. Return authenticated checkout details
 */
export async function createPayosCheckoutOrder(params: {
  ownerUid: string;
  orgId?: string;
  authorizedOrgIds?: string[];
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
  /** Strictly for isolated unit tests using mocked fetchImpl; NEVER passed by HTTP handlers. */
  enforceActivationGate?: boolean;
}): Promise<CreatePayosCheckoutResult> {
  const env = params.env ?? process.env;
  const store = params.store ?? defaultPaymentLedgerStore;

  if (!params.ownerUid || !params.ownerUid.trim()) {
    return { ok: false, code: 'UNAUTHENTICATED', noteVi: 'Yêu cầu đăng nhập trước khi tạo đơn hàng.' };
  }
  if (!SERVER_AUTHORITATIVE_PLAN_PRICES[params.planId]) {
    return { ok: false, code: 'INVALID_PLAN', noteVi: 'Gói dịch vụ không hợp lệ.' };
  }
  const nsCheck = buildNamespacedIdempotencyKey(params.ownerUid, 'checkout', params.idempotencyKey);
  if (!nsCheck.ok) {
    return { ok: false, code: 'INVALID_IDEMPOTENCY_KEY_FORMAT', noteVi: 'Khóa idempotency không hợp lệ (cần 8-128 ký tự an toàn).' };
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

  const pricing = calculateAuthoritativeOrderAmount({
    planId: params.planId,
    billingCycle: params.billingCycle,
    extraSeats: params.extraSeats,
    coupon: params.coupon,
  });
  if (pricing.totalVnd <= 0) {
    return { ok: false, code: 'ZERO_AMOUNT_NO_CHECKOUT', noteVi: 'Gói miễn phí hoặc đơn 0đ không tạo liên kết thanh toán.' };
  }

  // Enforce full 8-condition production gate (default: true!)
  if (params.enforceActivationGate !== false) {
    const gate = evaluateCheckoutActivationGate({
      ownerUid: params.ownerUid,
      orgId: params.orgId,
      authorizedOrgIds: params.authorizedOrgIds,
      serverTotalVnd: pricing.totalVnd,
      store,
      env,
    });
    if (!gate.allowed) {
      return {
        ok: false,
        code: gate.code as CreatePayosCheckoutResult['code'],
        gateReasons: gate.reasons,
        noteVi: `Đã khóa tạo thanh toán thực (${gate.reasons.join(', ')}).`,
      };
    }
  } else {
    const readiness = getPaymentGatewayReadiness(env);
    if (!readiness.configured) {
      return { ok: false, code: 'CONFIG_REQUIRED', noteVi: readiness.noteVi };
    }
  }

  const nowMs = params.nowMs ?? Date.now();
  const orderCode =
    params.orderCode ?? Math.floor((nowMs % 1_000_000_000) * 10 + Math.floor(Math.random() * 10));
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

  // Step 6: Reserve persistent pending order intent BEFORE calling payOS!
  const reserved = await store.reserveOrderIntent(pendingOrder, orderCode, params.idempotencyKey);
  if (!reserved.ok) {
    return { ok: false, code: 'PROVIDER_ERROR', noteVi: `Không giữ được mã đơn hàng nội bộ: ${reserved.error}` };
  }
  if (reserved.reused) {
    return {
      ok: reserved.order.status !== 'reconciliation_required',
      code: reserved.order.status === 'reconciliation_required' ? 'RECONCILIATION_REQUIRED' : 'REUSED',
      order: reserved.order,
      checkoutUrl: reserved.order.checkoutUrl,
      paymentLinkId: reserved.order.paymentLinkId,
      noteVi:
        reserved.order.status === 'reconciliation_required'
          ? 'Đơn trước gặp lỗi mạng chưa rõ kết quả; vui lòng đối soát trước khi tạo đơn mới.'
          : 'Tái sử dụng đơn hàng đã tạo trước đó (idempotent).',
    };
  }

  const checksumKey = String(env.PAYOS_CHECKSUM_KEY || '').trim();
  const built = buildServerSidePaymentLinkRequest({
    orderCode: reserved.order.orderCode,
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
    return { ok: false, code: 'CONFIG_REQUIRED', noteVi: `Không ký được yêu cầu payOS: ${built.error}` };
  }

  // Step 7: Call approved payOS v2 endpoint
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
      if (response.status >= 500 || response.status === 408) {
        const flagged = await store.markOrderReconciliationRequired(
          reserved.order.orderId,
          `PAYOS_HTTP_${response.status}`,
          nowMs,
        );
        return {
          ok: false,
          code: 'RECONCILIATION_REQUIRED',
          order: flagged ?? reserved.order,
          httpStatus: response.status,
          noteVi: `payOS trả HTTP ${response.status} (kết quả chưa rõ); đơn đã chuyển sang chờ đối soát để tránh tạo trùng.`,
        };
      }
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        order: reserved.order,
        httpStatus: response.status,
        noteVi: `payOS trả về mã HTTP ${response.status}.`,
      };
    }
    const payload = (await response.json()) as {
      code?: string;
      data?: { checkoutUrl?: string; paymentLinkId?: string };
    };
    if (payload?.code !== '00' || !payload.data?.checkoutUrl) {
      return {
        ok: false,
        code: 'PROVIDER_ERROR',
        order: reserved.order,
        httpStatus: response.status,
        noteVi: `payOS từ chối tạo đơn (${payload?.code || 'ERR'}).`,
      };
    }

    // Step 8: Persist provider response atomically
    const linked = await store.attachProviderCheckout(
      reserved.order.orderId,
      payload.data.checkoutUrl,
      payload.data.paymentLinkId,
      nowMs,
    );
    return {
      ok: true,
      code: 'CREATED',
      order: linked ?? reserved.order,
      checkoutUrl: payload.data.checkoutUrl,
      paymentLinkId: payload.data.paymentLinkId,
      httpStatus: response.status,
      noteVi: 'Đã tạo liên kết thanh toán payOS.',
    };
  } catch (err) {
    // Ambiguous network error/timeout -> mark reconciliation_required so retries never double-create!
    const flagged = await store.markOrderReconciliationRequired(
      reserved.order.orderId,
      err instanceof Error ? err.name || 'NETWORK_TIMEOUT' : 'NETWORK_ERROR',
      nowMs,
    );
    return {
      ok: false,
      code: 'RECONCILIATION_REQUIRED',
      order: flagged ?? reserved.order,
      noteVi: 'Lỗi kết nối payOS chưa rõ trạng thái; đơn đã khóa chờ đối soát trước khi thử tạo đơn khác.',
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
 * Hardened webhook pipeline (separate policy: runs even if new checkout is paused so legitimate
 * delayed provider retries still settle existing orders safely).
 * - Requires explicit PAID/00 status (rejects missing/ambiguous status).
 * - Derives event identity strictly from signed payload fields (orderCode + txRef), never unsigned header alone.
 * - Verifies paymentLinkId ownership if stored on the order.
 */
export async function processPayosWebhookTransaction(params: {
  data: Record<string, unknown>;
  signature: string;
  checksumKey: string;
  eventKey?: string;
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

  // Strictly reject missing or ambiguous payment status!
  const rawStatus = String(params.data.status || params.data.code || '').trim().toUpperCase();
  if (rawStatus !== 'PAID' && rawStatus !== '00') {
    return { ok: false, reason: rawStatus ? 'PAYMENT_NOT_PAID_STATUS' : 'MISSING_PAYMENT_STATUS' };
  }

  const orderCode = Number(params.data.orderCode);
  const amountVnd = Number(params.data.amount);
  const currency = String(params.data.currency || 'VND').trim().toUpperCase();
  if (!Number.isInteger(orderCode) || orderCode <= 0) {
    return { ok: false, reason: 'INVALID_ORDER_CODE' };
  }
  const signedTxRef = String(params.data.reference || params.data.paymentLinkId || '').trim();
  if (!signedTxRef) {
    return { ok: false, reason: 'MISSING_SIGNED_TX_REF' };
  }

  // Derive persistent event identity strictly from signed payload data
  const canonicalEventKey = `payos:${orderCode}:${signedTxRef}`;
  const store = params.store ?? defaultPaymentLedgerStore;

  // Verify paymentLinkId ownership if already recorded on order
  const existingOrder = await store.getOrderByCode(orderCode);
  if (
    existingOrder &&
    existingOrder.paymentLinkId &&
    typeof params.data.paymentLinkId === 'string' &&
    params.data.paymentLinkId.trim() &&
    params.data.paymentLinkId.trim() !== existingOrder.paymentLinkId
  ) {
    return { ok: false, reason: 'PAYMENT_LINK_MISMATCH' };
  }

  const commit = await store.commitVerifiedPaymentTransaction({
    eventKey: canonicalEventKey,
    provider: 'payos',
    orderCode,
    paidAmountVnd: amountVnd,
    currency,
    providerTxRef: signedTxRef,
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
