import { PLAN_ENTITLEMENTS, type SubscriptionPlanId } from './subscriptionService.ts';

export type PaymentProviderId = 'payos' | 'stripe' | 'manual_bank_transfer';
export type BillingCycle = 'monthly' | 'annual';
export type PaymentOrderStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'canceled';

export interface ServerPlanPriceCatalogEntry {
  planId: SubscriptionPlanId;
  monthlyVnd: number;
  annualVnd: number;
  annualDiscountPct: number;
  maxSeats: number;
  storageQuotaGb: number;
  monthlyAiCredits: number;
  trialDays: number;
}

/**
 * Single server-authoritative pricing catalog (VND).
 * Frontend prices are display-only; actual charges MUST be derived on the server from this catalog.
 * Paid gateway checkout remains LOCKED (`CONFIG_REQUIRED`) until live merchant credentials are verified.
 */
export const SERVER_AUTHORITATIVE_PLAN_PRICES: Record<SubscriptionPlanId, ServerPlanPriceCatalogEntry> = {
  free: { planId: 'free', monthlyVnd: 0, annualVnd: 0, annualDiscountPct: 0, maxSeats: PLAN_ENTITLEMENTS.free.maxSeats, storageQuotaGb: PLAN_ENTITLEMENTS.free.storageQuotaGb, monthlyAiCredits: PLAN_ENTITLEMENTS.free.monthlyAiCredits, trialDays: 0 },
  basic: { planId: 'basic', monthlyVnd: 79_000, annualVnd: 790_000, annualDiscountPct: 17, maxSeats: PLAN_ENTITLEMENTS.basic.maxSeats, storageQuotaGb: PLAN_ENTITLEMENTS.basic.storageQuotaGb, monthlyAiCredits: PLAN_ENTITLEMENTS.basic.monthlyAiCredits, trialDays: 14 },
  pro: { planId: 'pro', monthlyVnd: 199_000, annualVnd: 1_990_000, annualDiscountPct: 17, maxSeats: PLAN_ENTITLEMENTS.pro.maxSeats, storageQuotaGb: PLAN_ENTITLEMENTS.pro.storageQuotaGb, monthlyAiCredits: PLAN_ENTITLEMENTS.pro.monthlyAiCredits, trialDays: 14 },
  business: { planId: 'business', monthlyVnd: 690_000, annualVnd: 6_900_000, annualDiscountPct: 17, maxSeats: PLAN_ENTITLEMENTS.business.maxSeats, storageQuotaGb: PLAN_ENTITLEMENTS.business.storageQuotaGb, monthlyAiCredits: PLAN_ENTITLEMENTS.business.monthlyAiCredits, trialDays: 14 },
  enterprise: { planId: 'enterprise', monthlyVnd: 2_490_000, annualVnd: 24_900_000, annualDiscountPct: 17, maxSeats: PLAN_ENTITLEMENTS.enterprise.maxSeats, storageQuotaGb: PLAN_ENTITLEMENTS.enterprise.storageQuotaGb, monthlyAiCredits: PLAN_ENTITLEMENTS.enterprise.monthlyAiCredits, trialDays: 30 },
};

export interface PaymentProviderStatus {
  provider: PaymentProviderId;
  labelVi: string;
  enabled: false;
  mode: 'config_required';
  requiredEnvVars: string[];
  supportsWebhookHmac: boolean;
  supportsAutoRefund: boolean;
}

export const PAYMENT_PROVIDER_ADAPTERS: readonly PaymentProviderStatus[] = [
  { provider: 'payos', labelVi: 'payOS / VietQR (Nội địa Việt Nam)', enabled: false, mode: 'config_required', requiredEnvVars: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY'], supportsWebhookHmac: true, supportsAutoRefund: false },
  { provider: 'stripe', labelVi: 'Stripe (Thẻ quốc tế & Doanh nghiệp)', enabled: false, mode: 'config_required', requiredEnvVars: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'], supportsWebhookHmac: true, supportsAutoRefund: true },
  { provider: 'manual_bank_transfer', labelVi: 'Chuyển khoản ngân hàng xác minh thủ công', enabled: false, mode: 'config_required', requiredEnvVars: ['MANUAL_BANK_ACCOUNT_NO', 'MANUAL_BANK_NAME', 'MANUAL_BANK_ACCOUNT_HOLDER'], supportsWebhookHmac: false, supportsAutoRefund: false },
];

export interface CouponDefinition {
  code: string;
  discountPct: number;
  maxDiscountVnd: number;
  allowedPlans: SubscriptionPlanId[];
  expiresAtMs: number;
  active: boolean;
}

export interface PaymentOrderRecord {
  orderId: string;
  ownerUid: string;
  orgId?: string;
  planId: SubscriptionPlanId;
  billingCycle: BillingCycle;
  seats: number;
  provider: PaymentProviderId;
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  currency: 'VND';
  couponCode?: string;
  status: PaymentOrderStatus;
  idempotencyKey: string;
  createdAtMs: number;
  paidAtMs?: number;
}

export interface RefundRecord {
  refundId: string;
  orderId: string;
  amountVnd: number;
  reason: string;
  approvedByAdminUid: string;
  createdAtMs: number;
}

export interface OrgSeatAllocation {
  orgId: string;
  planId: SubscriptionPlanId;
  maxSeats: number;
  assignedUids: string[];
}

export interface BillingHistoryEntry {
  entryId: string;
  orderId: string;
  kind: 'charge' | 'refund' | 'trial_start' | 'plan_change';
  amountVnd: number;
  status: PaymentOrderStatus;
  occurredAtMs: number;
  noteVi: string;
}

export function getServerAuthoritativePlanPriceVnd(planId: SubscriptionPlanId, billingCycle: BillingCycle): number {
  const entry = SERVER_AUTHORITATIVE_PLAN_PRICES[planId];
  return billingCycle === 'annual' ? entry.annualVnd : entry.monthlyVnd;
}

export function calculateAuthoritativeOrderAmount(params: {
  planId: SubscriptionPlanId;
  billingCycle: BillingCycle;
  extraSeats?: number;
  coupon?: CouponDefinition | null;
  nowMs?: number;
}): { subtotalVnd: number; discountVnd: number; totalVnd: number; appliedCouponCode?: string; couponRejectedReason?: string } {
  const baseVnd = getServerAuthoritativePlanPriceVnd(params.planId, params.billingCycle);
  const safeExtraSeats = Math.max(0, Math.min(490, Math.floor(params.extraSeats || 0)));
  const extraSeatUnitVnd =
    params.planId === 'free' ? 0 : Math.round(getServerAuthoritativePlanPriceVnd('basic', params.billingCycle) * 0.4);
  const subtotalVnd = baseVnd + safeExtraSeats * extraSeatUnitVnd;
  if (!params.coupon) return { subtotalVnd, discountVnd: 0, totalVnd: subtotalVnd };
  const nowMs = params.nowMs ?? Date.now();
  if (!params.coupon.active) return { subtotalVnd, discountVnd: 0, totalVnd: subtotalVnd, couponRejectedReason: 'COUPON_INACTIVE' };
  if (nowMs > params.coupon.expiresAtMs) return { subtotalVnd, discountVnd: 0, totalVnd: subtotalVnd, couponRejectedReason: 'COUPON_EXPIRED' };
  if (!params.coupon.allowedPlans.includes(params.planId)) return { subtotalVnd, discountVnd: 0, totalVnd: subtotalVnd, couponRejectedReason: 'COUPON_PLAN_MISMATCH' };
  const safePct = Math.max(0, Math.min(90, params.coupon.discountPct));
  const discountVnd = Math.min(Math.round((subtotalVnd * safePct) / 100), Math.max(0, params.coupon.maxDiscountVnd), subtotalVnd);
  return { subtotalVnd, discountVnd, totalVnd: Math.max(0, subtotalVnd - discountVnd), appliedCouponCode: params.coupon.code.trim().toUpperCase() };
}

export function canGrantEntitlementFromClientCallback(): false {
  return false;
}

export function createPendingPaymentOrder(params: {
  orderId: string;
  ownerUid: string;
  orgId?: string;
  planId: SubscriptionPlanId;
  billingCycle: BillingCycle;
  provider: PaymentProviderId;
  idempotencyKey: string;
  extraSeats?: number;
  coupon?: CouponDefinition | null;
  nowMs?: number;
}): PaymentOrderRecord {
  const nowMs = params.nowMs ?? Date.now();
  const pricing = calculateAuthoritativeOrderAmount({ planId: params.planId, billingCycle: params.billingCycle, extraSeats: params.extraSeats, coupon: params.coupon, nowMs });
  const ent = PLAN_ENTITLEMENTS[params.planId];
  return {
    orderId: params.orderId.trim(),
    ownerUid: params.ownerUid.trim(),
    orgId: params.orgId?.trim() || undefined,
    planId: params.planId,
    billingCycle: params.billingCycle,
    seats: ent.maxSeats + Math.max(0, Math.floor(params.extraSeats || 0)),
    provider: params.provider,
    subtotalVnd: pricing.subtotalVnd,
    discountVnd: pricing.discountVnd,
    totalVnd: pricing.totalVnd,
    currency: 'VND',
    couponCode: pricing.appliedCouponCode,
    status: 'pending',
    idempotencyKey: params.idempotencyKey.trim(),
    createdAtMs: nowMs,
  };
}

export function createRefundRecord(params: {
  refundId: string;
  order: PaymentOrderRecord;
  amountVnd: number;
  reason: string;
  approvedByAdminUid: string;
  nowMs?: number;
}): { ok: true; record: RefundRecord } | { ok: false; error: string } {
  if (params.order.status !== 'paid') return { ok: false, error: 'ORDER_NOT_PAID' };
  if (!Number.isFinite(params.amountVnd) || params.amountVnd <= 0 || params.amountVnd > params.order.totalVnd) return { ok: false, error: 'INVALID_REFUND_AMOUNT' };
  if (!params.approvedByAdminUid.trim()) return { ok: false, error: 'ADMIN_APPROVAL_REQUIRED' };
  return {
    ok: true,
    record: { refundId: params.refundId.trim(), orderId: params.order.orderId, amountVnd: Math.round(params.amountVnd), reason: params.reason.trim().slice(0, 300), approvedByAdminUid: params.approvedByAdminUid.trim(), createdAtMs: params.nowMs ?? Date.now() },
  };
}

export function validateSeatAllocation(allocation: OrgSeatAllocation): { allowed: boolean; usedSeats: number; maxSeats: number; reason: 'OK' | 'SEAT_LIMIT_EXCEEDED' } {
  const usedSeats = new Set(allocation.assignedUids.map((id) => id.trim()).filter(Boolean)).size;
  return { allowed: usedSeats <= allocation.maxSeats, usedSeats, maxSeats: allocation.maxSeats, reason: usedSeats <= allocation.maxSeats ? 'OK' : 'SEAT_LIMIT_EXCEEDED' };
}

export async function computeHmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sigBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (x.length !== y.length || x.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i += 1) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export const PAYMENT_WEBHOOK_MAX_SKEW_SEC = 300;

export async function verifyPaymentWebhookRequest(params: {
  secret: string;
  rawBody: string;
  timestampSec: number;
  signatureHex: string;
  idempotencyKey: string;
  processedKeys: Set<string>;
  nowMs?: number;
}): Promise<{ ok: boolean; reason: 'VERIFIED' | 'MISSING_SECRET' | 'INVALID_TIMESTAMP' | 'REPLAY_WINDOW_EXCEEDED' | 'DUPLICATE_EVENT' | 'INVALID_SIGNATURE' }> {
  if (!params.secret || !params.secret.trim()) return { ok: false, reason: 'MISSING_SECRET' };
  if (!Number.isFinite(params.timestampSec) || params.timestampSec <= 0) return { ok: false, reason: 'INVALID_TIMESTAMP' };
  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  if (Math.abs(nowSec - params.timestampSec) > PAYMENT_WEBHOOK_MAX_SKEW_SEC) return { ok: false, reason: 'REPLAY_WINDOW_EXCEEDED' };
  const key = params.idempotencyKey.trim();
  if (!key || params.processedKeys.has(key)) return { ok: false, reason: 'DUPLICATE_EVENT' };
  const expected = await computeHmacSha256Hex(params.secret, `${params.timestampSec}.${params.rawBody}`);
  if (!timingSafeHexEqual(expected, params.signatureHex)) return { ok: false, reason: 'INVALID_SIGNATURE' };
  params.processedKeys.add(key);
  return { ok: true, reason: 'VERIFIED' };
}
