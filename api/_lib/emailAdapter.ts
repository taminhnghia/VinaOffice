import crypto from 'node:crypto';
import { deriveServiceState, type ServiceReadinessState } from './readinessState.ts';

/**
 * VinaOffice AI V4.5.1 — Transactional Email Adapter (Real Resend HTTPS REST API)
 *
 * Security & operational rules:
 * - Zero unsolicited mail sending; test sends require explicit owner-only route auth.
 * - Strictly escapes HTML variables and forces HTTPS-only CTA URLs.
 * - Verifies sender domain against EMAIL_ALLOWED_FROM_DOMAINS.
 * - Supports idempotency keys, hourly per-recipient rate limits, retry on 429/5xx,
 *   and duplicate-suppression when Firebase Auth already sent verification/reset mail.
 * - Masks recipient addresses in logs/results.
 * - Honestly reports SMTP_TRANSPORT_UNAVAILABLE if SMTP vars are set without a socket transport.
 */

export type EmailProviderId = 'resend' | 'smtp' | 'unconfigured';

export type TransactionalEmailTemplateId =
  | 'verify_email'
  | 'reset_password'
  | 'org_invite'
  | 'payment_receipt'
  | 'renewal_reminder';

export interface EmailReadinessStatus {
  provider: EmailProviderId;
  state: ServiceReadinessState;
  configured: boolean;
  liveEnabled: boolean;
  mode: 'live_enabled' | 'live_locked' | 'config_required';
  transportAvailable: boolean;
  senderDomainAllowed: boolean;
  fromAddressConfigured: boolean;
  missingEnvKeys: string[];
  noteVi: string;
}

export interface RenderedEmailMessage {
  templateId: TransactionalEmailTemplateId;
  subject: string;
  html: string;
  text: string;
}

export interface EmailDispatchResult {
  sent: boolean;
  provider: EmailProviderId;
  state: ServiceReadinessState;
  code:
    | 'CONFIG_REQUIRED'
    | 'LIVE_SENDING_LOCKED'
    | 'VALIDATION_ERROR'
    | 'SENDER_DOMAIN_NOT_ALLOWED'
    | 'RATE_LIMITED'
    | 'DUPLICATE_SUPPRESSED'
    | 'SMTP_TRANSPORT_UNAVAILABLE'
    | 'PROVIDER_ERROR'
    | 'DISPATCHED';
  messageId?: string;
  httpStatus?: number;
  attempts: number;
  maskedRecipient: string;
  noteVi: string;
}

const DEFAULT_ALLOWED_FROM_DOMAINS = ['vinaoffice.asia'];
const emailIdempotencyCache = new Map<string, { messageId?: string; atMs: number }>();
const recipientHourlyWindows = new Map<string, number[]>();

export function resetEmailAdapterGuardsForTesting(): void {
  emailIdempotencyCache.clear();
  recipientHourlyWindows.clear();
}

export function maskEmailForLog(rawEmail: string): string {
  const email = String(rawEmail || '').trim().toLowerCase();
  const at = email.indexOf('@');
  if (at <= 0 || at === email.length - 1) return '[invalid-email]';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const visibleLocal = local.length <= 2 ? `${local[0]}*` : `${local.slice(0, 2)}***`;
  return `${visibleLocal}@${domain}`;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeTrustedActionUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return 'https://www.vinaoffice.asia/';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return 'https://www.vinaoffice.asia/';
}

function extractEmailAddress(rawFrom: string): string {
  const trimmed = String(rawFrom || '').trim();
  const match = trimmed.match(/<([^>]+)>/);
  return (match ? match[1] : trimmed).trim().toLowerCase();
}

function getAllowedFromDomains(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = String(env.EMAIL_ALLOWED_FROM_DOMAINS || '').trim();
  if (!raw) return DEFAULT_ALLOWED_FROM_DOMAINS;
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

export function isSenderAddressAllowed(fromAddress: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const addr = extractEmailAddress(fromAddress);
  const at = addr.indexOf('@');
  if (at <= 0 || at === addr.length - 1) return false;
  const domain = addr.slice(at + 1);
  const allowed = getAllowedFromDomains(env);
  return allowed.some((d) => domain === d || domain.endsWith(`.${d}`));
}

export function getEmailReadiness(env: NodeJS.ProcessEnv = process.env): EmailReadinessStatus {
  const resendKey = String(env.RESEND_API_KEY || '').trim();
  const fromAddr = String(env.MAIL_FROM_ADDRESS || '').trim();
  const smtpHost = String(env.SMTP_HOST || '').trim();
  const smtpUser = String(env.SMTP_USER || '').trim();
  const smtpPass = String(env.SMTP_PASS || '').trim();
  const liveEnabled = env.EMAIL_LIVE_ENABLED === 'true';

  if (resendKey) {
    const missing: string[] = [];
    if (!fromAddr) missing.push('MAIL_FROM_ADDRESS');
    const configured = missing.length === 0;
    const senderDomainAllowed = configured ? isSenderAddressAllowed(fromAddr, env) : false;
    const state = deriveServiceState({
      configured: configured && senderDomainAllowed,
      liveEnabled,
      hasError: configured && !senderDomainAllowed,
      requiresLiveKillSwitch: true,
    });
    return {
      provider: 'resend',
      state,
      configured: configured && senderDomainAllowed,
      liveEnabled,
      mode: !configured || !senderDomainAllowed ? 'config_required' : liveEnabled ? 'live_enabled' : 'live_locked',
      transportAvailable: true,
      senderDomainAllowed,
      fromAddressConfigured: Boolean(fromAddr),
      missingEnvKeys: missing,
      noteVi: !configured
        ? 'Thiếu MAIL_FROM_ADDRESS để gửi qua Resend.'
        : !senderDomainAllowed
          ? 'Tên miền MAIL_FROM_ADDRESS chưa nằm trong EMAIL_ALLOWED_FROM_DOMAINS.'
          : liveEnabled
            ? 'Resend HTTPS API đã sẵn sàng gửi email giao dịch.'
            : 'Đã cấu hình Resend nhưng đang khóa gửi thực tế (EMAIL_LIVE_ENABLED=false).',
    };
  }

  if (smtpHost || smtpUser || smtpPass) {
    const missing: string[] = [];
    if (!smtpHost) missing.push('SMTP_HOST');
    if (!smtpUser) missing.push('SMTP_USER');
    if (!smtpPass) missing.push('SMTP_PASS');
    if (!fromAddr) missing.push('MAIL_FROM_ADDRESS');
    return {
      provider: 'smtp',
      state: 'DEGRADED',
      configured: false,
      liveEnabled,
      mode: 'config_required',
      transportAvailable: false,
      senderDomainAllowed: fromAddr ? isSenderAddressAllowed(fromAddr, env) : false,
      fromAddressConfigured: Boolean(fromAddr),
      missingEnvKeys: missing,
      noteVi: 'Phát hiện biến SMTP nhưng môi trường serverless không đóng gói socket SMTP; khuyến nghị dùng RESEND_API_KEY (HTTPS REST API).',
    };
  }

  return {
    provider: 'unconfigured',
    state: 'NOT_CONFIGURED',
    configured: false,
    liveEnabled: false,
    mode: 'config_required',
    transportAvailable: false,
    senderDomainAllowed: false,
    fromAddressConfigured: false,
    missingEnvKeys: ['RESEND_API_KEY', 'MAIL_FROM_ADDRESS'],
    noteVi: 'Chưa cấu hình Resend HTTPS API (RESEND_API_KEY + MAIL_FROM_ADDRESS). Email xác minh/đặt lại mật khẩu vẫn dùng Firebase Auth mặc định.',
  };
}

function wrapBrandedHtml(title: string, bodyHtml: string, ctaLabel: string, ctaUrl: string): string {
  const safeTitle = escapeHtml(title);
  const safeLabel = escapeHtml(ctaLabel);
  const safeUrl = sanitizeTrustedActionUrl(ctaUrl);
  return [
    '<!doctype html><html lang="vi"><head><meta charset="utf-8" /></head>',
    '<body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#0f172a;">',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;">',
    `<div style="font-size:12px;font-weight:700;color:#2563eb;letter-spacing:0.06em;text-transform:uppercase;">VinaOffice AI</div>`,
    `<h1 style="font-size:20px;line-height:1.35;margin:10px 0 14px;color:#0f172a;">${safeTitle}</h1>`,
    `<div style="font-size:14px;line-height:1.65;color:#334155;">${bodyHtml}</div>`,
    `<p style="margin:22px 0 8px;"><a href="${escapeHtml(safeUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:10px;">${safeLabel}</a></p>`,
    '<hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 12px;" />',
    '<p style="font-size:11px;color:#64748b;margin:0;">Email tự động từ hệ thống VinaOffice AI (https://www.vinaoffice.asia). Vui lòng không trả lời trực tiếp thư này.</p>',
    '</div></body></html>',
  ].join('');
}

export function renderTransactionalEmailTemplate(
  templateId: TransactionalEmailTemplateId,
  vars: Record<string, string | number>,
): RenderedEmailMessage {
  const name = escapeHtml(String(vars.displayName || 'Quý khách'));
  const actionUrl = sanitizeTrustedActionUrl(String(vars.actionUrl || 'https://www.vinaoffice.asia/'));

  switch (templateId) {
    case 'verify_email':
      return {
        templateId,
        subject: 'Xác minh email tài khoản VinaOffice AI',
        text: `Xin chào ${String(vars.displayName || 'Quý khách')}, vui lòng xác minh email tại: ${actionUrl}`,
        html: wrapBrandedHtml(
          'Xác minh địa chỉ email của bạn',
          `<p>Xin chào <strong>${name}</strong>,</p><p>Nhấn nút bên dưới để hoàn tất xác minh email và kích hoạt đầy đủ tính năng đồng bộ đám mây trên VinaOffice AI.</p>`,
          'Xác minh email',
          actionUrl,
        ),
      };
    case 'reset_password':
      return {
        templateId,
        subject: 'Đặt lại mật khẩu VinaOffice AI',
        text: `Xin chào ${String(vars.displayName || 'Quý khách')}, đặt lại mật khẩu tại: ${actionUrl}`,
        html: wrapBrandedHtml(
          'Yêu cầu đặt lại mật khẩu',
          `<p>Xin chào <strong>${name}</strong>,</p><p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản VinaOffice AI của bạn. Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này.</p>`,
          'Đặt lại mật khẩu',
          actionUrl,
        ),
      };
    case 'org_invite': {
      const rawOrg = String(vars.orgName || 'Doanh nghiệp');
      const orgName = escapeHtml(rawOrg);
      const roleLabel = escapeHtml(String(vars.roleLabel || 'Thành viên'));
      return {
        templateId,
        subject: `Lời mời tham gia ${rawOrg} trên VinaOffice AI`,
        text: `${String(vars.displayName || 'Bạn')} được mời tham gia ${rawOrg} với vai trò ${String(vars.roleLabel || 'Thành viên')}: ${actionUrl}`,
        html: wrapBrandedHtml(
          `Lời mời tham gia ${rawOrg}`,
          `<p>Xin chào <strong>${name}</strong>,</p><p>Bạn được mời tham gia không gian làm việc <strong>${orgName}</strong> với vai trò <strong>${roleLabel}</strong>.</p>`,
          'Chấp nhận lời mời',
          actionUrl,
        ),
      };
    }
    case 'payment_receipt': {
      const rawOrder = String(vars.orderId || 'N/A');
      const orderId = escapeHtml(rawOrder);
      const planLabel = escapeHtml(String(vars.planLabel || 'Pro'));
      const amount = escapeHtml(String(vars.amountVndFormatted || '0 ₫'));
      return {
        templateId,
        subject: `Biên nhận thanh toán đơn #${rawOrder} — VinaOffice AI`,
        text: `Thanh toán thành công đơn #${rawOrder} (${String(vars.planLabel || 'Pro')}) — ${String(vars.amountVndFormatted || '0 ₫')}. Chi tiết: ${actionUrl}`,
        html: wrapBrandedHtml(
          'Biên nhận thanh toán thành công',
          `<p>Xin chào <strong>${name}</strong>,</p><p>Đơn hàng <strong>#${orderId}</strong> cho gói <strong>${planLabel}</strong> (${amount}) đã được xác nhận hợp lệ từ hệ thống thanh toán.</p>`,
          'Xem lịch sử thanh toán',
          actionUrl,
        ),
      };
    }
    case 'renewal_reminder': {
      const rawDays = Number(vars.daysRemaining ?? 0);
      const planLabel = escapeHtml(String(vars.planLabel || 'Pro'));
      return {
        templateId,
        subject: `Nhắc gia hạn gói ${String(vars.planLabel || '')} (còn ${rawDays} ngày)`,
        text: `Gói ${String(vars.planLabel || 'Pro')} của bạn còn ${rawDays} ngày sử dụng. Gia hạn tại: ${actionUrl}`,
        html: wrapBrandedHtml(
          'Nhắc nhở gia hạn gói dịch vụ',
          `<p>Xin chào <strong>${name}</strong>,</p><p>Gói <strong>${planLabel}</strong> của bạn còn <strong>${escapeHtml(String(rawDays))} ngày</strong> hiệu lực. Gia hạn đúng hạn để tránh gián đoạn quyền truy cập công cụ nâng cao và dung lượng đám mây.</p>`,
          'Gia hạn ngay',
          actionUrl,
        ),
      };
    }
  }
}

function checkRecipientHourlyLimit(recipient: string, env: NodeJS.ProcessEnv, nowMs: number): boolean {
  const maxPerHour = Math.max(1, Math.min(100, Number(env.EMAIL_RATE_LIMIT_PER_HOUR || 10)));
  const key = recipient.trim().toLowerCase();
  const cutoff = nowMs - 3_600_000;
  const timestamps = (recipientHourlyWindows.get(key) || []).filter((t) => t > cutoff);
  if (timestamps.length >= maxPerHour) {
    recipientHourlyWindows.set(key, timestamps);
    return false;
  }
  timestamps.push(nowMs);
  recipientHourlyWindows.set(key, timestamps);
  return true;
}

export async function sendTransactionalEmailSafely(params: {
  to: string;
  templateId: TransactionalEmailTemplateId;
  vars: Record<string, string | number>;
  idempotencyKey?: string;
  firebaseAlreadySent?: boolean;
  isOwnerConnectionTest?: boolean;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  maxRetries?: number;
  nowMs?: number;
}): Promise<EmailDispatchResult> {
  const env = params.env ?? process.env;
  const readiness = getEmailReadiness(env);
  const toClean = String(params.to || '').trim();
  const maskedRecipient = maskEmailForLog(toClean);
  const nowMs = params.nowMs ?? Date.now();

  if (!toClean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toClean)) {
    return {
      sent: false,
      provider: readiness.provider,
      state: readiness.state,
      code: 'VALIDATION_ERROR',
      attempts: 0,
      maskedRecipient,
      noteVi: 'Địa chỉ email người nhận không hợp lệ.',
    };
  }

  // Prevent double verify_email/reset_password when Firebase Auth already sent the message
  if (
    params.firebaseAlreadySent &&
    (params.templateId === 'verify_email' || params.templateId === 'reset_password')
  ) {
    return {
      sent: false,
      provider: readiness.provider,
      state: readiness.state,
      code: 'DUPLICATE_SUPPRESSED',
      attempts: 0,
      maskedRecipient,
      noteVi: 'Firebase Auth đã gửi email này; hệ thống chặn gửi trùng qua Resend.',
    };
  }

  if (readiness.provider === 'smtp') {
    return {
      sent: false,
      provider: 'smtp',
      state: readiness.state,
      code: 'SMTP_TRANSPORT_UNAVAILABLE',
      attempts: 0,
      maskedRecipient,
      noteVi: readiness.noteVi,
    };
  }

  if (readiness.provider === 'unconfigured' || !readiness.fromAddressConfigured) {
    return {
      sent: false,
      provider: readiness.provider,
      state: readiness.state,
      code: 'CONFIG_REQUIRED',
      attempts: 0,
      maskedRecipient,
      noteVi: readiness.noteVi,
    };
  }

  if (!readiness.senderDomainAllowed) {
    return {
      sent: false,
      provider: readiness.provider,
      state: readiness.state,
      code: 'SENDER_DOMAIN_NOT_ALLOWED',
      attempts: 0,
      maskedRecipient,
      noteVi: readiness.noteVi,
    };
  }

  if (!readiness.liveEnabled && !params.isOwnerConnectionTest) {
    return {
      sent: false,
      provider: readiness.provider,
      state: readiness.state,
      code: 'LIVE_SENDING_LOCKED',
      attempts: 0,
      maskedRecipient,
      noteVi: 'Đang khóa gửi email tự động (EMAIL_LIVE_ENABLED=false). Chủ sở hữu vẫn có thể kiểm tra kết nối qua nút Test được bảo vệ.',
    };
  }

  const idempotencyKey = String(
    params.idempotencyKey || `${params.templateId}:${toClean.toLowerCase()}:${Math.floor(nowMs / 60_000)}`,
  ).trim();
  const cached = emailIdempotencyCache.get(idempotencyKey);
  if (cached && nowMs - cached.atMs < 86_400_000) {
    return {
      sent: false,
      provider: readiness.provider,
      state: readiness.state,
      code: 'DUPLICATE_SUPPRESSED',
      messageId: cached.messageId,
      attempts: 0,
      maskedRecipient,
      noteVi: 'Yêu cầu gửi email trùng khóa idempotency; đã bỏ qua để không gửi lặp.',
    };
  }

  if (!checkRecipientHourlyLimit(toClean, env, nowMs)) {
    return {
      sent: false,
      provider: readiness.provider,
      state: readiness.state,
      code: 'RATE_LIMITED',
      attempts: 0,
      maskedRecipient,
      noteVi: 'Người nhận đã đạt giới hạn email mỗi giờ (EMAIL_RATE_LIMIT_PER_HOUR).',
    };
  }

  const rendered = renderTransactionalEmailTemplate(params.templateId, params.vars);
  const fetchFn = params.fetchImpl ?? globalThis.fetch;
  const maxRetries = Math.max(0, Math.min(3, params.maxRetries ?? 2));
  const resendKey = String(env.RESEND_API_KEY || '').trim();
  const fromAddr = String(env.MAIL_FROM_ADDRESS || '').trim();
  const safeIdemKey = crypto.createHash('sha256').update(idempotencyKey).digest('hex').slice(0, 32);

  let lastStatus = 0;
  let lastErrorText = '';
  for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
    try {
      const response = await fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': safeIdemKey,
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [toClean],
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      lastStatus = response.status;
      if (response.ok) {
        let messageId: string | undefined;
        try {
          const json = (await response.json()) as { id?: unknown };
          if (typeof json?.id === 'string') messageId = json.id;
        } catch {
          // Optional response body
        }
        emailIdempotencyCache.set(idempotencyKey, { messageId, atMs: nowMs });
        return {
          sent: true,
          provider: 'resend',
          state: readiness.liveEnabled ? 'LIVE_ENABLED' : 'CONNECTION_VERIFIED',
          code: 'DISPATCHED',
          messageId,
          httpStatus: response.status,
          attempts: attempt,
          maskedRecipient,
          noteVi: `Đã gửi email qua Resend tới ${maskedRecipient}.`,
        };
      }
      lastErrorText = `HTTP_${response.status}`;
      // Retry only on transient rate-limit (429) or server errors (5xx)
      if ((response.status === 429 || response.status >= 500) && attempt <= maxRetries) {
        continue;
      }
      break;
    } catch (err) {
      lastErrorText = err instanceof Error ? err.name || 'NETWORK_ERROR' : 'NETWORK_ERROR';
      if (attempt <= maxRetries) {
        continue;
      }
      break;
    }
  }

  return {
    sent: false,
    provider: 'resend',
    state: 'ERROR',
    code: 'PROVIDER_ERROR',
    httpStatus: lastStatus || undefined,
    attempts: Math.min(maxRetries + 1, Math.max(1, maxRetries + 1)),
    maskedRecipient,
    noteVi: `Gửi email qua Resend thất bại (${lastErrorText || 'UNKNOWN_ERROR'}).`,
  };
}
