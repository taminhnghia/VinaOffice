export type ServiceReadinessState =
  | 'NOT_CONFIGURED'
  | 'CONFIGURED'
  | 'CONNECTION_VERIFIED'
  | 'INTEGRATION_VERIFIED'
  | 'LIVE_LOCKED'
  | 'LIVE_ENABLED'
  | 'DEGRADED'
  | 'ERROR';

export interface ServiceReadinessSnapshot {
  id: string;
  label: string;
  requiredForOfficeCommercial: boolean;
  state: ServiceReadinessState;
  configured: boolean;
  connectionVerified: boolean;
  integrationVerified: boolean;
  liveEnabled: boolean;
  lastVerifiedAtIso?: string;
  detailVi: string;
  missingEnvKeys: string[];
}

export interface CommercialReadinessEvaluation {
  coreOfficeReady: boolean;
  turnOptionalReady: boolean;
  erpOptionalReady: boolean;
  paymentReady: boolean;
  emailReady: boolean;
  storageReady: boolean;
  rateLimitReady: boolean;
  aiReady: boolean;
  monitoringReady: boolean;
  commercialReady: boolean;
  blockers: string[];
}

export function deriveServiceState(params: {
  configured: boolean;
  liveEnabled?: boolean;
  connectionVerified?: boolean;
  integrationVerified?: boolean;
  degraded?: boolean;
  hasError?: boolean;
  requiresLiveKillSwitch?: boolean;
}): ServiceReadinessState {
  if (params.hasError) return 'ERROR';
  if (!params.configured) return 'NOT_CONFIGURED';
  if (params.degraded) return 'DEGRADED';

  const requiresKillSwitch = params.requiresLiveKillSwitch ?? false;
  if (requiresKillSwitch) {
    if (!params.liveEnabled) {
      return params.integrationVerified
        ? 'INTEGRATION_VERIFIED'
        : params.connectionVerified
          ? 'CONNECTION_VERIFIED'
          : 'LIVE_LOCKED';
    }
    if (params.integrationVerified) return 'LIVE_ENABLED';
    if (params.connectionVerified) return 'CONNECTION_VERIFIED';
    return 'CONFIGURED';
  }

  if (params.liveEnabled) return 'LIVE_ENABLED';
  if (params.integrationVerified) return 'INTEGRATION_VERIFIED';
  if (params.connectionVerified) return 'CONNECTION_VERIFIED';
  return 'CONFIGURED';
}

export function isStateSatisfiedForCommercial(state: ServiceReadinessState): boolean {
  return state === 'LIVE_ENABLED' || state === 'INTEGRATION_VERIFIED';
}

/**
 * Evaluates commercial readiness for standard VinaOffice AI subscriptions.
 * Optional enterprise add-ons (TURN/LiveKit relay and NEXO ERP webhook) are
 * intentionally NOT mandatory blockers for standard Office plan checkout.
 */
export function evaluateCommercialReadiness(params: {
  storageDurable: boolean;
  rateLimitConfigured: boolean;
  aiConfigured: boolean;
  paymentState: ServiceReadinessState;
  emailState: ServiceReadinessState;
  monitoringState?: ServiceReadinessState;
  turnConfigured: boolean;
  erpConfigured: boolean;
}): CommercialReadinessEvaluation {
  const storageReady = params.storageDurable;
  const rateLimitReady = params.rateLimitConfigured;
  const aiReady = params.aiConfigured;
  const paymentReady = isStateSatisfiedForCommercial(params.paymentState);
  const emailReady = isStateSatisfiedForCommercial(params.emailState);
  const monitoringReady =
    params.monitoringState === 'CONFIGURED' ||
    params.monitoringState === 'CONNECTION_VERIFIED' ||
    params.monitoringState === 'INTEGRATION_VERIFIED' ||
    params.monitoringState === 'LIVE_ENABLED';

  const blockers: string[] = [];
  if (!storageReady) blockers.push('DURABLE_STORAGE_REQUIRED');
  if (!rateLimitReady) blockers.push('DISTRIBUTED_RATE_LIMIT_REQUIRED');
  if (!aiReady) blockers.push('AI_PROVIDER_KEY_REQUIRED');
  if (!paymentReady) blockers.push('PAYMENT_GATEWAY_NOT_VERIFIED');
  if (!emailReady) blockers.push('TRANSACTIONAL_EMAIL_NOT_VERIFIED');

  const coreOfficeReady = storageReady && rateLimitReady && aiReady;
  const commercialReady = coreOfficeReady && paymentReady && emailReady;

  return {
    coreOfficeReady,
    turnOptionalReady: params.turnConfigured,
    erpOptionalReady: params.erpConfigured,
    paymentReady,
    emailReady,
    storageReady,
    rateLimitReady,
    aiReady,
    monitoringReady,
    commercialReady,
    blockers,
  };
}

export function getOwnerAdminEmailAllowlist(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = String(env.OWNER_ADMIN_EMAILS || '').trim();
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((item) => item.trim().toLowerCase())
        .filter((item) => item.includes('@') && item.length <= 254),
    ),
  );
}

export function isAuthorizedOwnerAdmin(
  user: { email?: string | null; emailVerified?: boolean; role?: string | null } | null | undefined,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (!user) return false;
  if (user.role === 'owner' || user.role === 'super_admin' || user.role === 'admin') {
    return true;
  }
  const allowlist = getOwnerAdminEmailAllowlist(env);
  if (allowlist.length === 0) return false;
  const email = String(user.email || '').trim().toLowerCase();
  if (!email || user.emailVerified === false) return false;
  return allowlist.includes(email);
}

/**
 * V4.7.0 Unified 6-State Administration Status (never reports VERIFIED from env vars alone).
 */
export type AdminServiceStatus =
  | 'NOT_CONFIGURED'
  | 'CONFIGURED'
  | 'VERIFIED'
  | 'UNAVAILABLE'
  | 'DISABLED'
  | 'ACTIVE';

export function mapReadinessToAdminStatus(
  state: ServiceReadinessState,
  opts?: { runtimeProbeVerified?: boolean; explicitlyActive?: boolean },
): AdminServiceStatus {
  if (state === 'NOT_CONFIGURED') return 'NOT_CONFIGURED';
  if (state === 'ERROR' || state === 'DEGRADED') return 'UNAVAILABLE';
  if (state === 'LIVE_LOCKED') return 'DISABLED';
  if (opts?.runtimeProbeVerified && (opts.explicitlyActive || state === 'LIVE_ENABLED')) return 'ACTIVE';
  if (opts?.runtimeProbeVerified) return 'VERIFIED';
  return 'CONFIGURED';
}
