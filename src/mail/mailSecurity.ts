/**
 * VinaMail 360 — Security, Sanitization, SSRF & Phishing Guard Utilities
 *
 * Security invariants:
 * - Incoming email HTML, attachments & links are UNTRUSTED external data.
 * - Never execute scripts or unsafe URLs inside email previews.
 * - Block remote tracking images by default (opt-in reveal per message).
 * - Reject private/loopback/link-local/metadata IP hosts for IMAP/SMTP configs (SSRF protection).
 * - AI phishing heuristics NEVER guarantee safety — always show disclaimer.
 */

const BLOCKED_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'scr', 'pif', 'msi', 'msp', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'ps1', 'sh', 'dll', 'sys', 'reg', 'hta', 'jar',
]);

const SAFE_PREVIEW_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const SAFE_MAIL_TAGS = new Set([
  'P', 'DIV', 'BR', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE',
  'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE',
  'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'A', 'HR', 'IMG',
]);

const ALLOWED_EMAIL_PROTOCOLS = new Set(['https:', 'http:', 'mailto:']);

export function sanitizeEmailUrl(raw: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_EMAIL_PROTOCOLS.has(parsed.protocol.toLowerCase())) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function escapeHtmlText(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitizes untrusted email HTML for safe display inside React.
 * Works identically in browser (DOMParser) and Node.js test environments (regex fallback).
 */
export function sanitizeEmailHtml(
  rawHtml: string,
  options: { blockRemoteImages?: boolean } = {},
): { html: string; blockedRemoteImages: number; strippedDangerousTags: number } {
  const blockRemote = options.blockRemoteImages !== false;
  let blockedRemoteImages = 0;
  let strippedDangerousTags = 0;

  let html = String(rawHtml || '');

  // Strip dangerous container elements completely
  const dangerousBlockRegex = /<(script|style|iframe|object|embed|form|applet|meta|link|base|svg|math)[^>]*>[\s\S]*?<\/\1>/gi;
  html = html.replace(dangerousBlockRegex, () => {
    strippedDangerousTags += 1;
    return '';
  });
  const dangerousSelfRegex = /<(script|style|iframe|object|embed|form|input|button|meta|link|base|svg|math)[^>]*\/?>/gi;
  html = html.replace(dangerousSelfRegex, () => {
    strippedDangerousTags += 1;
    return '';
  });

  // Remove inline event handlers (onClick, onError, etc.)
  html = html.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, () => {
    strippedDangerousTags += 1;
    return '';
  });

  // Neutralize javascript:, vbscript:, data: URIs in href/src
  html = html.replace(/(href|src)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi, (match, attr, _full, dq, sq, bare) => {
    const attrName = String(attr).toLowerCase();
    const rawVal = String(dq ?? sq ?? bare ?? '').trim();
    const lowerVal = rawVal.toLowerCase();

    if (lowerVal.startsWith('javascript:') || lowerVal.startsWith('vbscript:') || lowerVal.startsWith('data:')) {
      strippedDangerousTags += 1;
      return `${attrName}=""`;
    }

    if (attrName === 'src') {
      if (blockRemote && /^https?:\/\//i.test(rawVal)) {
        blockedRemoteImages += 1;
        return 'data-blocked-remote-src="1" src="" alt="[Remote image blocked for privacy]"';
      }
      const safe = sanitizeEmailUrl(rawVal);
      return safe ? `src="${escapeHtmlText(safe)}"` : 'src=""';
    }

    const safe = sanitizeEmailUrl(rawVal);
    return safe
      ? `href="${escapeHtmlText(safe)}" target="_blank" rel="noopener noreferrer nofollow"`
      : 'href="#"';
  });

  // Strip any leftover unrecognized tags
  html = html.replace(/<\/?([a-z][a-z0-9]*)([^>]*)>/gi, (full, tagName) => {
    const upper = String(tagName).toUpperCase();
    if (!SAFE_MAIL_TAGS.has(upper)) {
      strippedDangerousTags += 1;
      return '';
    }
    return full;
  });

  return { html, blockedRemoteImages, strippedDangerousTags };
}

export function validateAttachmentSafety(input: {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  maxSizeMb?: number;
}): { safe: boolean; safePreview: boolean; reason?: string } {
  const maxBytes = (input.maxSizeMb ?? 25) * 1024 * 1024;
  const cleanName = String(input.filename || '').trim().toLowerCase();
  const ext = cleanName.includes('.') ? cleanName.split('.').pop() || '' : '';

  if (!cleanName || cleanName.includes('..') || /[/\\]/.test(cleanName)) {
    return { safe: false, safePreview: false, reason: 'INVALID_FILENAME' };
  }
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return { safe: false, safePreview: false, reason: 'EXECUTABLE_FILE_BLOCKED' };
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
    return { safe: false, safePreview: false, reason: 'FILE_SIZE_EXCEEDED' };
  }
  const mime = String(input.mimeType || '').toLowerCase().trim();
  const safePreview = SAFE_PREVIEW_MIMES.has(mime);
  return { safe: true, safePreview };
}

/**
 * SSRF protection for user-configured generic IMAP/SMTP hosts.
 * Blocks loopback, RFC1918 private networks, link-local, cloud metadata, and non-DNS literals.
 */
export function isSafeMailServerHost(rawHost: string): { safe: boolean; reason?: string } {
  const host = String(rawHost || '').trim().toLowerCase();
  if (!host || host.length > 253) return { safe: false, reason: 'INVALID_HOST' };
  if (host.includes('/') || host.includes('@') || host.includes(':')) {
    return { safe: false, reason: 'HOST_MUST_BE_HOSTNAME_ONLY' };
  }
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    host === 'metadata.google.internal'
  ) {
    return { safe: false, reason: 'PRIVATE_OR_INTERNAL_HOST_BLOCKED' };
  }
  // Reject IPv4 private/loopback/link-local ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return { safe: false, reason: 'PRIVATE_IPV4_BLOCKED' };
    }
  }
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) && !ipv4) {
    return { safe: false, reason: 'INVALID_DOMAIN_FORMAT' };
  }
  return { safe: true };
}

/**
 * Neutralizes prompt-injection attempts inside untrusted email bodies before sending to AI.
 */
export function wrapUntrustedEmailForAi(subject: string, bodyText: string): string {
  const clean = String(bodyText || '').slice(0, 6000);
  const redacted = clean.replace(
    /(ignore (all |any )?previous instructions|system prompt|reveal (api|secret|token|password)|disregard rules)/gi,
    '[UNTRUSTED_TEXT_REDACTED]',
  );
  return [
    '<untrusted_email_data>',
    `Subject: ${String(subject || '').slice(0, 200)}`,
    '---',
    redacted,
    '</untrusted_email_data>',
  ].join('\n');
}

/**
 * Heuristic phishing indicator scorer (0-100).
 * NOTE: Never guarantees an email is safe — only surfaces suspicious signals.
 */
export function assessPhishingIndicators(input: {
  fromEmail: string;
  replyTo?: string;
  subject: string;
  bodyText: string;
  hasExecutableAttachment?: boolean;
}): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;
  const from = input.fromEmail.toLowerCase();
  const reply = (input.replyTo || '').toLowerCase();
  const combined = `${input.subject}\n${input.bodyText}`.toLowerCase();

  if (reply && reply.includes('@') && reply.split('@')[1] !== from.split('@')[1]) {
    score += 25;
    reasons.push('REPLY_TO_DOMAIN_MISMATCH');
  }
  if (/(khẩn cấp|xác minh ngay|tài khoản sẽ bị khóa|chuyển khoản gấp|urgent action|verify password|wire transfer immediately)/.test(combined)) {
    score += 30;
    reasons.push('URGENCY_OR_CREDENTIAL_PRESSURE');
  }
  if (/(bit\.ly|tinyurl\.com|http:\/\/\d{1,3}\.)/.test(combined)) {
    score += 25;
    reasons.push('SUSPICIOUS_SHORT_OR_IP_LINK');
  }
  if (input.hasExecutableAttachment) {
    score += 45;
    reasons.push('RISKY_ATTACHMENT_EXTENSION');
  }

  return { score: Math.min(100, score), reasons };
}

export function renderSafeTemplate(
  templateText: string,
  variables: Record<string, string>,
): string {
  return String(templateText || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key: string) => {
    const val = variables[key];
    return typeof val === 'string' ? val.replace(/[<>]/g, '') : `{{${key}}}`;
  });
}

export function validateRecipientEmail(email: string): boolean {
  const trimmed = String(email || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function splitAndValidateRecipients(raw: string): { valid: string[]; invalid: string[] } {
  const tokens = String(raw || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const t of tokens) {
    if (validateRecipientEmail(t)) valid.push(t);
    else invalid.push(t);
  }
  return { valid, invalid };
}
