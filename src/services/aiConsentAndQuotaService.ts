/**
 * VinaOffice AI V4.7.0 — AI Privacy Consent, Org Quotas, Cost Guard & Demo Labels
 */

export interface AiProcessingConsentRecord {
  uid: string;
  orgId?: string;
  acceptedCloudAiProcessing: boolean;
  acceptedAtMs: number;
  policyVersion: string;
  retentionDays: number;
}

export interface OrgAiPolicy {
  orgId: string;
  aiEnabled: boolean;
  monthlyBudgetUsd: number;
  usedBudgetUsd: number;
  maxRetentionDays: number;
  allowedRoles: readonly string[];
}

export interface AiAuditRecord {
  auditId: string;
  uid: string;
  orgId?: string;
  route: string;
  mode: 'live' | 'demo_sample' | 'blocked';
  estCostUsd: number;
  reason: string;
  atMs: number;
}

export interface DemoAiSampleResponse {
  ok: true;
  processedByAi: false;
  isDemoSample: true;
  mode: 'demo_sample';
  labelVi: string;
  route: string;
  summary: string;
  noteVi: string;
}

export function buildDemoAiSample(route: string): DemoAiSampleResponse {
  return {
    ok: true,
    processedByAi: false,
    isDemoSample: true,
    mode: 'demo_sample',
    labelVi: '[MẪU DEMO — KHÔNG PHẢI AI TRỰC TIẾP]',
    route,
    summary: `Phản hồi mẫu minh họa luồng giao diện cho tuyến ${route} trong môi trường Demo cô lập.`,
    noteVi: 'Chưa kết nối GEMINI_API_KEY thực; dữ liệu này chỉ dùng để trình diễn và kiểm thử giao diện.',
  };
}

export function canSendDocumentToCloudAi(
  consent: AiProcessingConsentRecord | null | undefined,
  aiGatewayConfigured: boolean,
  orgPolicy?: OrgAiPolicy | null,
  actorRole = 'user',
): {
  allowed: boolean;
  reason: 'OK' | 'CONSENT_REQUIRED' | 'AI_NOT_CONFIGURED' | 'ORG_AI_DISABLED' | 'ORG_BUDGET_EXCEEDED' | 'ROLE_NOT_ALLOWED';
} {
  if (!aiGatewayConfigured) return { allowed: false, reason: 'AI_NOT_CONFIGURED' };
  if (!consent || !consent.acceptedCloudAiProcessing) {
    return { allowed: false, reason: 'CONSENT_REQUIRED' };
  }
  if (orgPolicy) {
    if (!orgPolicy.aiEnabled) return { allowed: false, reason: 'ORG_AI_DISABLED' };
    if (orgPolicy.usedBudgetUsd >= orgPolicy.monthlyBudgetUsd) return { allowed: false, reason: 'ORG_BUDGET_EXCEEDED' };
    if (orgPolicy.allowedRoles.length > 0 && !orgPolicy.allowedRoles.includes(actorRole)) {
      return { allowed: false, reason: 'ROLE_NOT_ALLOWED' };
    }
  }
  return { allowed: true, reason: 'OK' };
}
