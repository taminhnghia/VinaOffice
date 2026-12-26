import crypto from 'node:crypto';
import { isSafeMailServerHost } from '../../src/mail/mailSecurity.ts';
import type { MailIntegrationItem } from '../../src/mail/types.ts';

/**
 * VinaMail 360 — Server-Only OAuth2 PKCE, Token Encryption, Bounded Sync Engine
 * & Integration Readiness Registry (0 extra Vercel serverless functions!).
 */

export interface OAuthPkcePair {
  state: string;
  codeVerifier: string;
  codeChallenge: string;
  expiresAtMs: number;
}

export function generateOAuthPkcePair(): OAuthPkcePair {
  const state = crypto.randomBytes(24).toString('base64url');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return {
    state,
    codeVerifier,
    codeChallenge,
    expiresAtMs: Date.now() + 10 * 60_000,
  };
}

export function verifyOAuthState(expectedState: string, receivedState: string, expiresAtMs: number): boolean {
  if (!expectedState || !receivedState || Date.now() > expiresAtMs) return false;
  const a = Buffer.from(expectedState, 'utf8');
  const b = Buffer.from(receivedState, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * AES-256-GCM encryption at rest for provider OAuth tokens & per-account IMAP passwords.
 * Key derived from server-only MAIL_TOKEN_ENCRYPTION_KEY (never exposed to client).
 */
export function encryptMailSecret(plain: string, rawKey = process.env.MAIL_TOKEN_ENCRYPTION_KEY || ''): { ok: true; ciphertext: string } | { ok: false; error: string } {
  if (!rawKey || rawKey.trim().length < 16) {
    return { ok: false, error: 'MISSING_MAIL_TOKEN_ENCRYPTION_KEY' };
  }
  const key = crypto.createHash('sha256').update(rawKey.trim()).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { ok: true, ciphertext: `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${enc.toString('base64url')}` };
}

export function decryptMailSecret(ciphertext: string, rawKey = process.env.MAIL_TOKEN_ENCRYPTION_KEY || ''): { ok: true; plain: string } | { ok: false; error: string } {
  if (!rawKey || rawKey.trim().length < 16) {
    return { ok: false, error: 'MISSING_MAIL_TOKEN_ENCRYPTION_KEY' };
  }
  const parts = String(ciphertext || '').split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    return { ok: false, error: 'INVALID_CIPHERTEXT_FORMAT' };
  }
  try {
    const key = crypto.createHash('sha256').update(rawKey.trim()).digest();
    const iv = Buffer.from(parts[1], 'base64url');
    const tag = Buffer.from(parts[2], 'base64url');
    const data = Buffer.from(parts[3], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    return { ok: true, plain };
  } catch {
    return { ok: false, error: 'DECRYPT_FAILED' };
  }
}

export function validateImapSmtpServerConfig(config: { imapHost: string; imapPort: number; smtpHost: string; smtpPort: number }) {
  const imapCheck = isSafeMailServerHost(config.imapHost);
  if (!imapCheck.safe) return { ok: false as const, error: `IMAP_HOST_BLOCKED:${imapCheck.reason}` };
  const smtpCheck = isSafeMailServerHost(config.smtpHost);
  if (!smtpCheck.safe) return { ok: false as const, error: `SMTP_HOST_BLOCKED:${smtpCheck.reason}` };
  if (![143, 993].includes(Number(config.imapPort))) {
    return { ok: false as const, error: 'INVALID_IMAP_PORT' };
  }
  if (![465, 587].includes(Number(config.smtpPort))) {
    return { ok: false as const, error: 'INVALID_SMTP_PORT' };
  }
  return { ok: true as const };
}

/**
 * Bounded, idempotent synchronization lock registry (zero permanent IMAP IDLE in serverless).
 */
const activeSyncLocks = new Map<string, number>();

export function runBoundedSyncJob(params: {
  accountId: string;
  idempotencyKey: string;
  mode: 'demo' | 'production';
}): { ok: boolean; status: 'completed' | 'locked' | 'requires_config'; fetchedCount: number; dedupedCount: number; cursor?: string; note: string } {
  const now = Date.now();
  const existingLock = activeSyncLocks.get(params.idempotencyKey);
  if (existingLock && now - existingLock < 30_000) {
    return { ok: false, status: 'locked', fetchedCount: 0, dedupedCount: 0, note: 'Duplicate sync job prevented by lock.' };
  }
  activeSyncLocks.set(params.idempotencyKey, now);

  if (params.mode === 'production') {
    return {
      ok: false,
      status: 'requires_config',
      fetchedCount: 0,
      dedupedCount: 0,
      note: 'Production provider sync requires OAuth/IMAP credentials & external scheduled worker.',
    };
  }

  return {
    ok: true,
    status: 'completed',
    fetchedCount: 0,
    dedupedCount: 1,
    cursor: `demo_cursor_${params.accountId}_${now}`,
    note: 'Isolated demo sync completed (bounded job, no external network call).',
  };
}

export function getMailIntegrationsRegistry(env: NodeJS.ProcessEnv = process.env): MailIntegrationItem[] {
  const isDemo = env.DEMO_MODE === 'true' || env.MAIL_DEMO_ENABLED === 'true';
  const has = (k: string) => Boolean(String(env[k] || '').trim());
  const st = (configured: boolean): MailIntegrationItem['status'] =>
    configured ? 'CONFIGURED' : isDemo ? 'DEMO_SIMULATED' : 'NOT_CONFIGURED';

  return [
    { id: 'google_oauth', category: 'google_oauth', name: 'Google OAuth 2.0', status: st(has('GOOGLE_CLIENT_ID') && has('GOOGLE_CLIENT_SECRET')), requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'], setupSummaryVi: 'Tạo OAuth Web Client trên Google Cloud Console và thêm redirect URI hợp lệ.', setupSummaryEn: 'Create an OAuth Web Client in Google Cloud Console with authorized redirect URI.', enabled: has('GOOGLE_CLIENT_ID'), freeTierNoteVi: 'Cần xác minh quota OAuth & app verification khi public.', freeTierNoteEn: 'Requires Google OAuth verification for sensitive scopes.' },
    { id: 'gmail_api', category: 'gmail_api', name: 'Gmail API', status: st(has('GOOGLE_CLIENT_ID') && has('GOOGLE_CLIENT_SECRET')), requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], setupSummaryVi: 'Bật Gmail API, dùng History ID cho incremental sync và push Pub/Sub tùy chọn.', setupSummaryEn: 'Enable Gmail API; uses History ID incremental sync & optional Pub/Sub push.', enabled: has('GOOGLE_CLIENT_ID'), freeTierNoteVi: 'Quota API chuẩn phụ thuộc chính sách Google Cloud.', freeTierNoteEn: 'API quotas subject to Google Cloud policy.' },
    { id: 'google_calendar', category: 'google_calendar', name: 'Google Calendar API', status: st(has('GOOGLE_CLIENT_ID')), requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], setupSummaryVi: 'Đồng bộ lịch 2 chiều khi người dùng cấp quyền.', setupSummaryEn: 'Two-way calendar sync once authorized.', enabled: false, freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
    { id: 'google_contacts', category: 'google_contacts', name: 'Google Contacts API', status: st(has('GOOGLE_CLIENT_ID')), requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], setupSummaryVi: 'Bật People API để nhập danh bạ được cấp phép.', setupSummaryEn: 'Enable People API for authorized contact sync.', enabled: false, freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
    { id: 'microsoft_entra', category: 'microsoft_entra', name: 'Microsoft Entra ID', status: st(has('MICROSOFT_CLIENT_ID') && has('MICROSOFT_CLIENT_SECRET')), requiredEnvVars: ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET', 'MICROSOFT_TENANT_ID', 'MICROSOFT_REDIRECT_URI'], setupSummaryVi: 'Đăng ký App Registration trong Entra ID với PKCE & redirect URI.', setupSummaryEn: 'Register app in Microsoft Entra ID with PKCE & redirect URI.', enabled: has('MICROSOFT_CLIENT_ID'), freeTierNoteVi: 'Tùy gói Microsoft 365 / Entra.', freeTierNoteEn: 'Depends on Microsoft 365 / Entra tier.' },
    { id: 'microsoft_graph', category: 'microsoft_graph', name: 'Microsoft Graph Mail', status: st(has('MICROSOFT_CLIENT_ID') && has('MICROSOFT_CLIENT_SECRET')), requiredEnvVars: ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET'], setupSummaryVi: 'Dùng Delta Query & Shared Mailboxes theo quyền ủy quyền.', setupSummaryEn: 'Uses Delta Queries & delegated Shared Mailboxes.', enabled: has('MICROSOFT_CLIENT_ID'), freeTierNoteVi: 'Không tự kích hoạt trả phí.', freeTierNoteEn: 'No automatic billing activation.' },
    { id: 'generic_imap', category: 'generic_imap', name: 'Generic IMAP (TLS)', status: st(has('MAIL_TOKEN_ENCRYPTION_KEY')), requiredEnvVars: ['MAIL_TOKEN_ENCRYPTION_KEY'], setupSummaryVi: 'Mỗi tài khoản cấu hình riêng; chặn SSRF IP nội bộ; không chạy IDLE trên serverless.', setupSummaryEn: 'Per-account config; SSRF private host blocking; no IDLE in serverless.', enabled: has('MAIL_TOKEN_ENCRYPTION_KEY'), freeTierNoteVi: 'Cần worker đồng bộ nền riêng khi production.', freeTierNoteEn: 'Requires external worker for continuous sync in production.' },
    { id: 'generic_smtp', category: 'generic_smtp', name: 'Generic SMTP (TLS)', status: st(has('MAIL_TOKEN_ENCRYPTION_KEY')), requiredEnvVars: ['MAIL_TOKEN_ENCRYPTION_KEY'], setupSummaryVi: 'Gửi qua cổng 465/587 TLS với mật khẩu ứng dụng mã hóa AES-256-GCM.', setupSummaryEn: 'TLS ports 465/587 with AES-256-GCM encrypted app passwords.', enabled: has('MAIL_TOKEN_ENCRYPTION_KEY'), freeTierNoteVi: 'Tùy nhà cung cấp hosting.', freeTierNoteEn: 'Depends on mail host.' },
    { id: 'zoho_mail', category: 'zoho_mail', name: 'Zoho Mail API', status: st(has('ZOHO_CLIENT_ID') && has('ZOHO_CLIENT_SECRET')), requiredEnvVars: ['ZOHO_CLIENT_ID', 'ZOHO_CLIENT_SECRET', 'ZOHO_REDIRECT_URI'], setupSummaryVi: 'Cấu hình Zoho OAuth client theo vùng dữ liệu.', setupSummaryEn: 'Configure Zoho OAuth client for target region.', enabled: has('ZOHO_CLIENT_ID'), freeTierNoteVi: 'Tùy gói Zoho Mail.', freeTierNoteEn: 'Depends on Zoho plan.' },
    { id: 'object_storage', category: 'object_storage', name: 'Object Storage (Attachments)', status: st(has('FIREBASE_STORAGE_BUCKET') || has('R2_BUCKET_NAME')), requiredEnvVars: ['FIREBASE_STORAGE_BUCKET', 'R2_BUCKET_NAME'], setupSummaryVi: 'Lưu tệp đính kèm lớn ngoài Firestore để tránh vượt giới hạn tài liệu 1MB.', setupSummaryEn: 'Stores large attachments outside Firestore 1MB doc limit.', enabled: has('FIREBASE_STORAGE_BUCKET') || has('R2_BUCKET_NAME'), freeTierNoteVi: 'Có mức miễn phí giới hạn tùy nhà cung cấp.', freeTierNoteEn: 'Limited free tier varies by provider.' },
    { id: 'background_worker', category: 'background_worker', name: 'Background Sync Worker', status: st(has('MAIL_WORKER_SECRET')), requiredEnvVars: ['MAIL_WORKER_SECRET'], setupSummaryVi: 'Dịch vụ worker rời (Cloud Run/Queue) cho IMAP/delta sync liên tục.', setupSummaryEn: 'External worker service (Cloud Run/Queue) for continuous sync.', enabled: has('MAIL_WORKER_SECRET'), freeTierNoteVi: 'Vercel serverless không phù hợp chạy tiến trình nền vĩnh viễn.', freeTierNoteEn: 'Vercel serverless is unsuitable for permanent background processes.' },
    { id: 'scheduler', category: 'scheduler', name: 'Sync Scheduler (Cron)', status: st(has('CRON_SECRET')), requiredEnvVars: ['CRON_SECRET'], setupSummaryVi: 'Kích hoạt tác vụ đồng bộ giới hạn theo lịch (Bearer CRON_SECRET).', setupSummaryEn: 'Triggers bounded scheduled sync jobs via CRON_SECRET.', enabled: has('CRON_SECRET'), freeTierNoteVi: 'Tần suất phụ thuộc gói hosting.', freeTierNoteEn: 'Frequency depends on hosting plan.' },
    { id: 'webhooks', category: 'webhooks', name: 'Provider Push Webhooks', status: st(has('MAIL_WEBHOOK_SECRET')), requiredEnvVars: ['MAIL_WEBHOOK_SECRET'], setupSummaryVi: 'Xác thực chữ ký webhook trước khi tạo job đồng bộ gia tăng.', setupSummaryEn: 'Verifies webhook signatures before enqueueing incremental sync.', enabled: has('MAIL_WEBHOOK_SECRET'), freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
    { id: 'ai_provider', category: 'ai_provider', name: 'AI Mail Assistant', status: st(has('GEMINI_API_KEY')), requiredEnvVars: ['GEMINI_API_KEY'], setupSummaryVi: 'Dùng chung khóa server-side GEMINI_API_KEY với cổng AI VinaOffice.', setupSummaryEn: 'Reuses server-side GEMINI_API_KEY via VinaOffice AI gateway.', enabled: has('GEMINI_API_KEY'), freeTierNoteVi: 'Chịu giới hạn & chi phí theo API key của chủ sở hữu.', freeTierNoteEn: 'Usage & billing controlled by owner API key.' },
    { id: 'monitoring', category: 'monitoring', name: 'Health Monitoring', status: has('SENTRY_DSN') ? 'CONFIGURED' : 'NOT_CONFIGURED', requiredEnvVars: ['SENTRY_DSN'], setupSummaryVi: 'Theo dõi độ trễ sync và tỷ lệ lỗi API (che mờ email/token).', setupSummaryEn: 'Tracks sync latency & API failures (redacts email/tokens).', enabled: has('SENTRY_DSN'), freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
    { id: 'error_tracking', category: 'error_tracking', name: 'Error Tracking & Alerts', status: has('SENTRY_DSN') ? 'CONFIGURED' : 'NOT_CONFIGURED', requiredEnvVars: ['SENTRY_DSN'], setupSummaryVi: 'Cảnh báo khi token hết hạn hoặc đồng bộ lỗi liên tiếp.', setupSummaryEn: 'Alerts on expired tokens or repeated sync failures.', enabled: has('SENTRY_DSN'), freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
  ];
}
