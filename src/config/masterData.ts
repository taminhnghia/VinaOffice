import { SERVER_AUTHORITATIVE_PLAN_PRICES } from '../services/paymentFoundationService.ts';
import { PLAN_ENTITLEMENTS, type SubscriptionPlanId } from '../services/subscriptionService.ts';

/**
 * VinaOffice AI V4.6.0 — Centralized Master Data Registry
 * Single source of truth for plans, roles, permissions, quotas, retention,
 * feature flags, service providers, email templates, statuses & error codes.
 */

export const MASTER_DATA_VERSION = '4.6.0';

export const APPLICATION_REGISTRY_SUMMARY = {
  navigationGroups: 6,
  registeredUtilities: 75,
  aiRoutes: 35,
  aiAgents: 8,
  templateCategories: 12,
  serverlessFunctionsBudget: 12,
  coreOfficeApps: ['VinaDoc', 'VinaSheet', 'VinaSlide', 'VinaPDF', 'VinaDrive', 'Nét Việt'] as const,
  connectApps: ['VinaBook', 'VinaChat', 'VinaCall', 'VinaMeet', 'VinaSnap', 'VinaMood'] as const,
} as const;

export type SystemRoleId = 'guest' | 'user' | 'member' | 'editor' | 'manager' | 'admin' | 'owner';

export const ROLE_PERMISSION_MATRIX: Record<SystemRoleId, readonly string[]> = {
  guest: ['view_public_landing', 'view_demo_preview'],
  user: ['local_office', 'own_documents', 'own_billing_read', 'own_checkout_request'],
  member: ['local_office', 'own_documents', 'org_docs_read', 'org_chat', 'org_meet_join'],
  editor: ['local_office', 'own_documents', 'org_docs_read', 'org_docs_write', 'org_chat', 'org_meet_join'],
  manager: ['local_office', 'own_documents', 'org_docs_read', 'org_docs_write', 'org_member_invite', 'org_meet_host'],
  admin: ['local_office', 'own_documents', 'org_manage', 'admin_diagnostics_read', 'payment_reconcile', 'refund_approve'],
  owner: ['*'],
};

export const DATA_RETENTION_POLICY = {
  gracePeriodDays: 7,
  postExpirationAccess: 'read_only_export_preserved' as const,
  deleteCustomerDocsOnExpiry: false,
  noteVi: 'Tài liệu do khách hàng sở hữu LUÔN được bảo toàn ở chế độ chỉ đọc và cho phép xuất sau khi gói hết hạn; hệ thống KHÔNG tự xóa dữ liệu.',
} as const;

export const FEATURE_FLAGS_DEFAULTS = {
  localOfficeSuite: true,
  netVietWebHelper: true,
  vinaSlideRibbonClassicToggle: true,
  smartPwaOfflineCache: true,
  demoSandboxEnabled: false,
  payosCheckoutLive: false,
  resendOutboundLive: false,
  aiLiveGateway: false,
  turnRelayExternal: false,
  nexoEcosystemWebhooks: false,
} as const;

export const EMAIL_TEMPLATE_IDS = [
  'verify_email',
  'reset_password',
  'org_invite',
  'payment_receipt',
  'renewal_reminder',
] as const;

export const STANDARD_ERROR_CODES = [
  'UNAUTHENTICATED',
  'UNAUTHORIZED_ORG',
  'FORBIDDEN',
  'CONFIG_REQUIRED',
  'INTEGRATION_NOT_VERIFIED',
  'DURABLE_REPOSITORY_REQUIRED',
  'OWNER_APPROVAL_REQUIRED',
  'CHECKOUT_LIVE_DISABLED',
  'INVALID_IDEMPOTENCY_KEY_FORMAT',
  'DISALLOWED_REDIRECT_URL',
  'RECONCILIATION_REQUIRED',
  'INVALID_SIGNATURE',
  'MISSING_PAYMENT_STATUS',
  'MISSING_SIGNED_TX_REF',
  'PAYMENT_LINK_MISMATCH',
  'DUPLICATE_EVENT',
  'TX_REF_ALREADY_USED',
  'AMOUNT_MISMATCH',
  'CURRENCY_MISMATCH',
  'PARTIAL_FAILURE_ROLLED_BACK',
  'SENDER_DOMAIN_NOT_ALLOWED',
  'SMTP_TRANSPORT_UNAVAILABLE',
  'RATE_LIMITED',
  'DUPLICATE_SUPPRESSED',
] as const;

export const SERVICE_PROVIDER_IDS = [
  'vercel',
  'firebase',
  'object_storage',
  'gemini',
  'payos',
  'resend',
  'upstash',
  'sentry',
  'turn_livekit',
  'nexo_erp',
] as const;

export function getMasterPlanCatalog(): Array<{
  planId: SubscriptionPlanId;
  monthlyVnd: number;
  annualVnd: number;
  maxSeats: number;
  storageQuotaGb: number;
  monthlyAiCredits: number;
}> {
  return (Object.keys(SERVER_AUTHORITATIVE_PLAN_PRICES) as SubscriptionPlanId[]).map((planId) => {
    const p = SERVER_AUTHORITATIVE_PLAN_PRICES[planId];
    const e = PLAN_ENTITLEMENTS[planId];
    return {
      planId,
      monthlyVnd: p.monthlyVnd,
      annualVnd: p.annualVnd,
      maxSeats: e.maxSeats,
      storageQuotaGb: e.storageQuotaGb,
      monthlyAiCredits: e.monthlyAiCredits,
    };
  });
}

export const RELEASE_CLASSIFICATION_STATES = [
  'CODE_COMPLETE_CANDIDATE',
  'DEMO_VERIFIED',
  'PRODUCTION_CONFIG_REQUIRED',
  'PRODUCTION_VERIFIED',
  'COMMERCIAL_LIVE',
] as const;

export type ReleaseClassificationState = (typeof RELEASE_CLASSIFICATION_STATES)[number];
