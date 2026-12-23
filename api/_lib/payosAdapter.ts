/**
 * VinaOffice AI — Server-Side payOS / Stripe / Manual Bank Transfer Payment Adapter (V4.5)
 *
 * Security invariants:
 * - Zero hardcoded credentials; reads strictly from server-side `process.env`.
 * - Live transactions remain strictly LOCKED unless credentials AND PAYMENT_LIVE_ENABLED === 'true'.
 * - Prices MUST be computed on the server from SERVER_AUTHORITATIVE_PLAN_PRICES.
 * - payOS & webhook signatures verified with HMAC-SHA256 + timingSafeEqual.
 * - Entitlements activate ONLY after verified server webhook or authorized admin reconciliation.
 */
import crypto from 'node:crypto';
import {
  SERVER_AUTHORITATIVE_PLAN_PRICES,
  calculateAuthoritativeOrderAmount,
  type BillingCycle,
  type CouponDefinition,
  type PaymentOrderRecord,
  type PaymentOrderStatus,
  type PaymentProviderId,
} from '../../src/services/paymentFoundationService.ts';
import type { SubscriptionPlanId } from '../../src/services/subscriptionService.ts';

export interface PaymentGatewayReadiness {
  configured: boolean;
  liveEnabled: boolean;
  mode: 'config_required' | 'sandbox_ready' | 'live_locked';
  providers: {
    payos: { configured: boolean; missingEnvVars: string[] };
    stripe: { configured: boolean; missingEnvVars: string[] };
    manual_bank_transfer: { configured: boolean; missingEnvVars: string[] };
  };
}

export function getPaymentGatewayReadiness(env: NodeJS.ProcessEnv = process.env): PaymentGatewayReadiness {
  const payosMissing = ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY'].filter(
    (k) => !String(env[k] || '').trim()
  );
  const stripeMissing = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'].filter(
    (k) => !String(env[k] || '').trim()
  );
  const bankMissing = ['MANUAL_BANK_ACCOUNT_NO', 'MANUAL_BANK_NAME', 'MANUAL_BANK_ACCOUNT_HOLDER'].filter(
    (k) => !String(env[k] || '').trim()
  );

  const anyConfigured = payosMissing.length === 0 || stripeMissing.length === 0 || bankMissing.length === 0;
  const liveEnabled = env.PAYMENT_LIVE_ENABLED === 'true';

  return {
    configured: anyConfigured && liveEnabled,
    liveEnabled,
    mode: !anyConfigured ? 'config_required' : liveEnabled ? 'sandbox_ready' : 'live_locked',
    providers: {
      payos: { configured: payosMissing.length === 0, missingEnvVars: payosMissing },
      stripe: { configured: stripeMissing.length === 0, missingEnvVars: stripeMissing },
      manual_bank_transfer: { configured: bankMissing.length === 0, missingEnvVars: bankMissing },
    },
  };
}

/**
 * Builds canonical payOS ASCII-sorted key=value query string for HMAC-SHA256 signing.
 * Matches payOS webhook/payment-request signature specification.
 */
export function buildCanonicalPayosSignatureData(data: Record<string, unknown>): string {
  return Object.keys(data)
    .sort()
    .map((key) => {
      const val = data[key];
      const serialized =
        val === null || val === undefined || val === 'undefined' || val === 'null'
          ? ''
          : typeof val === 'object'
            ? JSON.stringify(val)
            : String(val);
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

/**
 * Pure server-side entitlement activation guard.
 * Frontend return-URL callbacks are ALWAYS rejected.
 */
export function evaluateSubscriptionEntitlementActivation(params: {
  order: PaymentOrderRecord;
  source: 'verified_webhook' | 'admin_reconciliation' | 'client_callback';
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
  if (Math.round(params.paidAmountVnd) !== Math.round(params.order.totalVnd)) {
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
  nowMs?: number;
}): { ok: true; record: Record<string, unknown> } | { ok: false; error: string } {
  if (!params.bankRef.trim() || !params.reviewerAdminUid.trim()) {
    return { ok: false, error: 'MISSING_RECONCILIATION_PROOF' };
  }
  return {
    ok: true,
    record: {
      orderId: params.orderId.trim(),
      provider: params.provider,
      bankRef: params.bankRef.trim().slice(0, 120),
      receivedAmountVnd: Math.max(0, Math.round(params.receivedAmountVnd)),
      reviewerAdminUid: params.reviewerAdminUid.trim(),
      reconciledAtMs: params.nowMs ?? Date.now(),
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
