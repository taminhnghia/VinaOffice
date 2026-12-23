import { APP_VERSION } from '../version.ts';
import { redactSensitiveFields } from './privacyDiagnostics.ts';

export type MonitorSeverity = 'info' | 'warning' | 'error' | 'fatal';

export interface StructuredMonitorEvent {
  id: string;
  timestamp: string;
  appVersion: string;
  severity: MonitorSeverity;
  category: 'runtime' | 'api' | 'storage' | 'payment' | 'auth' | 'spreadsheet';
  message: string;
  context: Record<string, unknown>;
  forwardedToSentry: false;
}

const MAX_LOCAL_BUFFER = 50;
const localEventBuffer: StructuredMonitorEvent[] = [];

const SECRET_PATTERN = /(AIza[0-9A-Za-z_-]{10,}|sk-[0-9A-Za-z_-]{10,}|ghp_[0-9A-Za-z_-]{10,}|Bearer\s+[A-Za-z0-9\-_.]+)/g;

export function scrubSensitiveText(input: string): string {
  return String(input || '')
    .replace(SECRET_PATTERN, '[REDACTED_SECRET]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]')
    .slice(0, 600);
}

/**
 * Records a privacy-safe structured error/incident event into a bounded in-memory ring buffer.
 * External forwarding (e.g., Sentry DSN) remains strictly disabled until explicitly configured
 * and approved by the owner—no paid SDK is auto-loaded and no document bodies or secrets leave the device.
 */
export function recordSafeMonitorEvent(params: {
  severity: MonitorSeverity;
  category: StructuredMonitorEvent['category'];
  message: string;
  context?: Record<string, unknown>;
}): StructuredMonitorEvent {
  const safeContext = redactSensitiveFields(params.context || {}) as Record<string, unknown>;
  const event: StructuredMonitorEvent = {
    id: `mon_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    appVersion: APP_VERSION,
    severity: params.severity,
    category: params.category,
    message: scrubSensitiveText(params.message),
    context: safeContext,
    forwardedToSentry: false,
  };
  localEventBuffer.push(event);
  if (localEventBuffer.length > MAX_LOCAL_BUFFER) {
    localEventBuffer.splice(0, localEventBuffer.length - MAX_LOCAL_BUFFER);
  }
  return event;
}

export function getRecentMonitorEvents(limit = 20): StructuredMonitorEvent[] {
  const safeLimit = Math.max(1, Math.min(MAX_LOCAL_BUFFER, Math.floor(limit)));
  return localEventBuffer.slice(-safeLimit).reverse();
}

export function clearLocalMonitorEvents(): void {
  localEventBuffer.length = 0;
}

export function getMonitoringConfigStatus(sentryConfigured = false): {
  provider: 'sentry' | 'local_ring_buffer_only';
  externalForwardingEnabled: false;
  sentryDsnConfigured: boolean;
  bufferedCount: number;
  noteVi: string;
} {
  return {
    provider: sentryConfigured ? 'sentry' : 'local_ring_buffer_only',
    externalForwardingEnabled: false,
    sentryDsnConfigured: sentryConfigured,
    bufferedCount: localEventBuffer.length,
    noteVi: sentryConfigured
      ? 'Đã ghi nhận cấu hình SENTRY_DSN trên máy chủ; cần xác minh gửi sự kiện thử trên staging.'
      : 'Chưa cấu hình SENTRY_DSN — lỗi chỉ lưu vòng đệm cục bộ đã ẩn bí mật và email.',
  };
}
