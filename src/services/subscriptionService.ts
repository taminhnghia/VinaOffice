export type SubscriptionPlanId = 'free' | 'basic' | 'pro' | 'business' | 'enterprise';

export type SubscriptionStatus = 'trialing' | 'active' | 'grace_period' | 'past_due' | 'canceled';

export interface PlanEntitlement {
  planId: SubscriptionPlanId;
  maxSeats: number;
  storageQuotaGb: number;
  monthlyAiCredits: number;
  features: {
    cloudWorkspace: boolean;
    departmentSpaces: boolean;
    auditLog: boolean;
    erpGateway: boolean;
    marketplacePaidCheckout: false; // Disabled until live payment gateway is activated
  };
}

/**
 * Single entitlement definition preserving approved storage quotas (e.g. Basic = 100 GB).
 * Payment checkout stays explicitly disabled until live payment provider credentials are configured.
 */
export const PLAN_ENTITLEMENTS: Record<SubscriptionPlanId, PlanEntitlement> = {
  free: { planId: 'free', maxSeats: 1, storageQuotaGb: 2, monthlyAiCredits: 30, features: { cloudWorkspace: false, departmentSpaces: false, auditLog: false, erpGateway: false, marketplacePaidCheckout: false } },
  basic: { planId: 'basic', maxSeats: 3, storageQuotaGb: 100, monthlyAiCredits: 300, features: { cloudWorkspace: true, departmentSpaces: false, auditLog: false, erpGateway: false, marketplacePaidCheckout: false } },
  pro: { planId: 'pro', maxSeats: 10, storageQuotaGb: 500, monthlyAiCredits: 1500, features: { cloudWorkspace: true, departmentSpaces: true, auditLog: true, erpGateway: false, marketplacePaidCheckout: false } },
  business: { planId: 'business', maxSeats: 50, storageQuotaGb: 2048, monthlyAiCredits: 5000, features: { cloudWorkspace: true, departmentSpaces: true, auditLog: true, erpGateway: true, marketplacePaidCheckout: false } },
  enterprise: { planId: 'enterprise', maxSeats: 500, storageQuotaGb: 10240, monthlyAiCredits: 25000, features: { cloudWorkspace: true, departmentSpaces: true, auditLog: true, erpGateway: true, marketplacePaidCheckout: false } },
};

export interface SubscriptionRecord {
  userId: string;
  orgId?: string;
  planId: SubscriptionPlanId;
  status: SubscriptionStatus;
  seatsUsed: number;
  aiCreditsUsed: number;
  storageUsedGb: number;
  trialEndsAt?: number;
  graceEndsAt?: number;
}

export function evaluateSubscriptionAccess(
  sub: SubscriptionRecord,
  nowMs = Date.now()
): { canUsePaidFeatures: boolean; effectivePlan: SubscriptionPlanId; reason: string } {
  if (sub.status === 'active') {
    return { canUsePaidFeatures: sub.planId !== 'free', effectivePlan: sub.planId, reason: 'active' };
  }
  if (sub.status === 'trialing') {
    if (!sub.trialEndsAt || nowMs <= sub.trialEndsAt) {
      return { canUsePaidFeatures: sub.planId !== 'free', effectivePlan: sub.planId, reason: 'trial_active' };
    }
    return { canUsePaidFeatures: false, effectivePlan: 'free', reason: 'trial_expired' };
  }
  if (sub.status === 'grace_period') {
    if (!sub.graceEndsAt || nowMs <= sub.graceEndsAt) {
      return { canUsePaidFeatures: sub.planId !== 'free', effectivePlan: sub.planId, reason: 'grace_active' };
    }
    return { canUsePaidFeatures: false, effectivePlan: 'free', reason: 'grace_expired' };
  }
  return { canUsePaidFeatures: false, effectivePlan: 'free', reason: sub.status };
}

export function canConsumeAiCredits(sub: SubscriptionRecord, requested = 1, nowMs = Date.now()): boolean {
  const access = evaluateSubscriptionAccess(sub, nowMs);
  const ent = PLAN_ENTITLEMENTS[access.effectivePlan];
  return requested > 0 && sub.aiCreditsUsed + requested <= ent.monthlyAiCredits;
}

// ---------------------------------------------------------------------------
// Partner / Affiliate Verification & Anti-Self-Referral Guard (No Auto Payout)
// ---------------------------------------------------------------------------

export interface AffiliateConversionEvent {
  eventId: string;
  referrerUid: string;
  referredUid: string;
  referredEmail: string;
  referrerEmail: string;
  amountVnd: number;
  paymentVerifiedByServer: boolean;
  commissionRate: number; // e.g., 0.15 = 15%
}

export function evaluateAffiliateCommission(event: AffiliateConversionEvent): {
  eligible: boolean;
  commissionVnd: number;
  autoPayoutExecuted: false;
  reason: string;
} {
  if (!event.paymentVerifiedByServer) {
    return { eligible: false, commissionVnd: 0, autoPayoutExecuted: false, reason: 'PAYMENT_NOT_VERIFIED_BY_SERVER' };
  }
  if (
    event.referrerUid === event.referredUid ||
    event.referrerEmail.trim().toLowerCase() === event.referredEmail.trim().toLowerCase()
  ) {
    return { eligible: false, commissionVnd: 0, autoPayoutExecuted: false, reason: 'SELF_REFERRAL_BLOCKED' };
  }
  if (!Number.isFinite(event.amountVnd) || event.amountVnd <= 0) {
    return { eligible: false, commissionVnd: 0, autoPayoutExecuted: false, reason: 'INVALID_AMOUNT' };
  }
  const safeRate = Math.max(0, Math.min(0.4, event.commissionRate));
  return {
    eligible: true,
    commissionVnd: Math.round(event.amountVnd * safeRate),
    autoPayoutExecuted: false,
    reason: 'ELIGIBLE_PENDING_MANUAL_REVIEW',
  };
}

export interface MarketplaceTemplateListing {
  listingId: string;
  titleVi: string;
  authorUid: string;
  authorName: string;
  license: 'free' | 'attribution' | 'commercial_pending_gateway';
  priceVnd: number;
  ratingAvg: number;
  reviewCount: number;
  checkoutEnabled: boolean;
}

export function canPurchaseMarketplaceTemplate(listing: MarketplaceTemplateListing): {
  allowed: boolean;
  reason: 'FREE_AVAILABLE' | 'CHECKOUT_DISABLED_PAYMENT_CONFIG_REQUIRED';
} {
  if (listing.priceVnd <= 0 || listing.license === 'free' || listing.license === 'attribution') {
    return { allowed: true, reason: 'FREE_AVAILABLE' };
  }
  return { allowed: false, reason: 'CHECKOUT_DISABLED_PAYMENT_CONFIG_REQUIRED' };
}
