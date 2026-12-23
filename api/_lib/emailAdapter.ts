/**
 * VinaOffice AI — Provider-Independent Transactional Email Adapter (V4.5)
 *
 * Strictly CONFIG_REQUIRED until RESEND_API_KEY (or SMTP credentials) and MAIL_FROM_ADDRESS
 * are explicitly configured by the owner. Never fabricates sent emails or exposes secrets.
 */

export type EmailProviderId = 'resend' | 'smtp' | 'unconfigured';

export type TransactionalEmailTemplateId =
  | 'verify_email'
  | 'reset_password'
  | 'org_invite'
  | 'payment_receipt'
  | 'renewal_reminder';

export interface EmailReadinessStatus {
  configured: boolean;
  provider: EmailProviderId;
  mode: 'live_enabled' | 'config_required';
  missingEnvVars: string[];
  fromAddressConfigured: boolean;
}

export interface RenderedEmailMessage {
  templateId: TransactionalEmailTemplateId;
  subject: string;
  html: string;
  text: string;
}

export interface EmailDispatchResult {
  ok: boolean;
  sent: false | true;
  code: 'CONFIG_REQUIRED' | 'LIVE_SENDING_LOCKED' | 'VALIDATION_ERROR' | 'DISPATCHED';
  provider: EmailProviderId;
  messageVi: string;
  missingEnvVars?: string[];
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHttpsUrl(rawUrl: string): string {
  try {
    const parsed = new URL(String(rawUrl || ''));
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore malformed URL
  }
  return 'https://www.vinaoffice.asia/';
}

export function getEmailReadiness(env: NodeJS.ProcessEnv = process.env): EmailReadinessStatus {
  const resendKey = String(env.RESEND_API_KEY || env.SMTP_OR_RESEND_API_KEY || '').trim();
  const smtpHost = String(env.SMTP_HOST || '').trim();
  const smtpUser = String(env.SMTP_USER || '').trim();
  const smtpPass = String(env.SMTP_PASS || '').trim();
  const fromAddr = String(env.MAIL_FROM_ADDRESS || '').trim();

  if (resendKey && fromAddr) {
    return {
      configured: true,
      provider: 'resend',
      mode: env.EMAIL_LIVE_ENABLED === 'true' ? 'live_enabled' : 'config_required',
      missingEnvVars: [],
      fromAddressConfigured: true,
    };
  }
  if (smtpHost && smtpUser && smtpPass && fromAddr) {
    return {
      configured: true,
      provider: 'smtp',
      mode: env.EMAIL_LIVE_ENABLED === 'true' ? 'live_enabled' : 'config_required',
      missingEnvVars: [],
      fromAddressConfigured: true,
    };
  }

  const missing: string[] = [];
  if (!resendKey && !(smtpHost && smtpUser && smtpPass)) missing.push('RESEND_API_KEY');
  if (!fromAddr) missing.push('MAIL_FROM_ADDRESS');
  return {
    configured: false,
    provider: 'unconfigured',
    mode: 'config_required',
    missingEnvVars: missing,
    fromAddressConfigured: Boolean(fromAddr),
  };
}

function wrapBrandedHtml(title: string, bodyHtml: string, ctaLabel: string, ctaUrl: string): string {
  const safeTitle = escapeHtml(title);
  const safeCta = escapeHtml(ctaLabel);
  const safeUrl = escapeHtml(sanitizeHttpsUrl(ctaUrl));
  return [
    '<!doctype html><html lang="vi"><head><meta charset="utf-8" /></head>',
    '<body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,sans-serif;color:#0f172a;">',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">',
    '<div style="background:#1d4ed8;color:#ffffff;padding:18px 24px;font-weight:700;font-size:16px;">VinaOffice AI</div>',
    `<div style="padding:24px;"><h1 style="margin:0 0 12px;font-size:18px;color:#0f172a;">${safeTitle}</h1>`,
    bodyHtml,
    `<p style="margin:20px 0;"><a href="${safeUrl}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:14px;">${safeCta}</a></p>`,
    '<p style="margin:18px 0 0;font-size:12px;color:#64748b;">Email tự động từ hệ thống VinaOffice AI (vinaoffice.asia). Nếu bạn không yêu cầu thao tác này, hãy bỏ qua thư.</p>',
    '</div></div></body></html>',
  ].join('');
}

export function renderTransactionalEmailTemplate(
  templateId: TransactionalEmailTemplateId,
  vars: Record<string, string | number>
): RenderedEmailMessage {
  const displayName = escapeHtml(String(vars.displayName || 'Bạn'));
  const rawName = String(vars.displayName || 'Bạn');
  const actionUrl = sanitizeHttpsUrl(String(vars.actionUrl || 'https://www.vinaoffice.asia/'));

  switch (templateId) {
    case 'verify_email':
      return {
        templateId,
        subject: 'Xác minh email tài khoản VinaOffice AI',
        text: `Xin chào ${rawName},\nVui lòng mở liên kết để xác minh email: ${actionUrl}\n\nVinaOffice AI`,
        html: wrapBrandedHtml(
          'Xác minh địa chỉ email của bạn',
          `<p style="font-size:14px;line-height:1.6;">Xin chào <strong>${displayName}</strong>, hãy nhấn nút bên dưới để hoàn tất xác minh email và bảo vệ tài khoản VinaOffice AI.</p>`,
          'Xác minh email',
          actionUrl
        ),
      };
    case 'reset_password':
      return {
        templateId,
        subject: 'Đặt lại mật khẩu VinaOffice AI',
        text: `Xin chào ${rawName},\nLiên kết đặt lại mật khẩu: ${actionUrl}\n\nVinaOffice AI`,
        html: wrapBrandedHtml(
          'Yêu cầu đặt lại mật khẩu',
          `<p style="font-size:14px;line-height:1.6;">Xin chào <strong>${displayName}</strong>, chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.</p>`,
          'Đặt lại mật khẩu',
          actionUrl
        ),
      };
    case 'org_invite': {
      const rawOrg = String(vars.orgName || 'Tổ chức');
      const safeOrg = escapeHtml(rawOrg);
      const safeRole = escapeHtml(String(vars.roleLabel || 'Thành viên'));
      return {
        templateId,
        subject: `Lời mời tham gia ${rawOrg} trên VinaOffice AI`,
        text: `Xin chào ${rawName},\nBạn được mời tham gia ${rawOrg} (${String(vars.roleLabel || 'Thành viên')}): ${actionUrl}`,
        html: wrapBrandedHtml(
          `Lời mời tham gia ${rawOrg}`,
          `<p style="font-size:14px;line-height:1.6;">Xin chào <strong>${displayName}</strong>, bạn được mời tham gia không gian làm việc <strong>${safeOrg}</strong> với vai trò <strong>${safeRole}</strong>.</p>`,
          'Chấp nhận lời mời',
          actionUrl
        ),
      };
    }
    case 'payment_receipt': {
      const rawOrder = String(vars.orderId || '');
      const safeOrder = escapeHtml(rawOrder);
      const safePlan = escapeHtml(String(vars.planLabel || ''));
      const amount = Number(vars.amountVnd || 0).toLocaleString('vi-VN');
      return {
        templateId,
        subject: `Biên nhận thanh toán đơn #${rawOrder} — VinaOffice AI`,
        text: `Xin chào ${rawName},\nĐơn hàng #${rawOrder} (${String(vars.planLabel || '')}) đã xác nhận thanh toán ${amount} đ.\nXem chi tiết: ${actionUrl}`,
        html: wrapBrandedHtml(
          `Xác nhận thanh toán #${rawOrder}`,
          `<p style="font-size:14px;line-height:1.6;">Cảm ơn <strong>${displayName}</strong>. Đơn hàng <strong>#${safeOrder}</strong> cho gói <strong>${safePlan}</strong> đã được ghi nhận với số tiền <strong>${amount} đ</strong>.</p>`,
          'Xem lịch sử thanh toán',
          actionUrl
        ),
      };
    }
    case 'renewal_reminder': {
      const rawDays = String(vars.daysLeft ?? 7);
      const safePlan = escapeHtml(String(vars.planLabel || ''));
      return {
        templateId,
        subject: `Nhắc gia hạn gói ${String(vars.planLabel || '')} (còn ${rawDays} ngày)`,
        text: `Xin chào ${rawName},\nGói ${String(vars.planLabel || '')} của bạn còn ${rawDays} ngày hiệu lực. Gia hạn tại: ${actionUrl}`,
        html: wrapBrandedHtml(
          `Gói ${String(vars.planLabel || '')} sắp đến hạn gia hạn`,
          `<p style="font-size:14px;line-height:1.6;">Xin chào <strong>${displayName}</strong>, gói <strong>${safePlan}</strong> sẽ hết hạn sau <strong>${escapeHtml(rawDays)} ngày</strong>. Dữ liệu tài liệu của bạn luôn được giữ an toàn.</p>`,
          'Quản lý gói cước',
          actionUrl
        ),
      };
    }
  }
}

/**
 * Guarded email dispatcher. Never sends real emails unless provider credentials AND
 * EMAIL_LIVE_ENABLED=true are explicitly configured by the owner.
 */
export async function sendTransactionalEmailSafely(params: {
  to: string;
  templateId: TransactionalEmailTemplateId;
  vars: Record<string, string | number>;
  env?: NodeJS.ProcessEnv;
}): Promise<EmailDispatchResult> {
  const env = params.env || process.env;
  const to = String(params.to || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return {
      ok: false,
      sent: false,
      code: 'VALIDATION_ERROR',
      provider: 'unconfigured',
      messageVi: 'Địa chỉ email người nhận không hợp lệ.',
    };
  }
  const readiness = getEmailReadiness(env);
  if (!readiness.configured) {
    return {
      ok: false,
      sent: false,
      code: 'CONFIG_REQUIRED',
      provider: 'unconfigured',
      missingEnvVars: readiness.missingEnvVars,
      messageVi: 'Chưa cấu hình dịch vụ email giao dịch (RESEND_API_KEY / MAIL_FROM_ADDRESS). Không gửi email giả.',
    };
  }
  if (readiness.mode !== 'live_enabled') {
    return {
      ok: false,
      sent: false,
      code: 'LIVE_SENDING_LOCKED',
      provider: readiness.provider,
      messageVi: 'Gửi email thực tế đang bị khóa an toàn (cần EMAIL_LIVE_ENABLED=true sau khi chủ sở hữu phê duyệt).',
    };
  }
  // Intentionally no unapproved outbound SMTP/Resend HTTP call during Release Candidate phase.
  return {
    ok: false,
    sent: false,
    code: 'CONFIG_REQUIRED',
    provider: readiness.provider,
    messageVi: 'Kênh gửi email đã nhận cấu hình nhưng cần xác minh DNS SPF/DKIM/DMARC trên staging trước khi mở gửi thật.',
  };
}
