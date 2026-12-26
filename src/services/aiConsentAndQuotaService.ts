/**
 * VinaOffice AI V4.6.0 — AI Privacy Consent, Quotas & Explicit Demo Sample Label
 *
 * Ensures:
 * - Document processing consent is explicitly tracked before sending content to cloud AI.
 * - Demo AI fixtures are ALWAYS clearly marked `isDemoSample: true, processedByAi: false`.
 */

export interface AiProcessingConsentRecord {
  uid: string;
  acceptedCloudAiProcessing: boolean;
  acceptedAtMs: number;
  policyVersion: string;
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
): { allowed: boolean; reason: 'OK' | 'CONSENT_REQUIRED' | 'AI_NOT_CONFIGURED' } {
  if (!aiGatewayConfigured) return { allowed: false, reason: 'AI_NOT_CONFIGURED' };
  if (!consent || !consent.acceptedCloudAiProcessing) {
    return { allowed: false, reason: 'CONSENT_REQUIRED' };
  }
  return { allowed: true, reason: 'OK' };
}
