import { APP_VERSION } from '../version.ts';

export interface PrivacyDiagnosticReport {
  schema: 'vinaoffice.diagnostics.v43';
  generatedAt: string;
  appVersion: string;
  online: boolean;
  viewport: { width: number; height: number } | null;
  language: string;
  platform: string;
  swControlled: boolean;
  includesDocumentContent: false;
  includesCredentials: false;
}

const SENSITIVE_KEY_RE = /(token|secret|password|key|cookie|auth|credential|content|body|html|email|phone|ssn)/i;

/**
 * Recursively strips sensitive keys so diagnostic exports never leak credentials,
 * document bodies, or personal contact data by default (V4.3 Phase 22).
 */
export function redactSensitiveFields<T>(input: T): T {
  if (input === null || input === undefined || typeof input !== 'object') {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => redactSensitiveFields(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEY_RE.test(k)) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactSensitiveFields(v);
    }
  }
  return out as T;
}

export function buildPrivacyDiagnosticReport(): PrivacyDiagnosticReport {
  const hasWindow = typeof window !== 'undefined';
  const hasNav = typeof navigator !== 'undefined';
  return {
    schema: 'vinaoffice.diagnostics.v43',
    generatedAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    online: hasNav ? Boolean(navigator.onLine) : true,
    viewport: hasWindow ? { width: window.innerWidth, height: window.innerHeight } : null,
    language: hasNav ? navigator.language || 'vi' : 'vi',
    platform: hasNav ? navigator.platform || 'unknown' : 'node',
    swControlled: Boolean(hasNav && navigator.serviceWorker && navigator.serviceWorker.controller),
    includesDocumentContent: false,
    includesCredentials: false,
  };
}
