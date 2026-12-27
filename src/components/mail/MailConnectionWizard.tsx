import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PROVIDER_DISPLAY_NAMES } from '../../mail/mailProviders';
import { isSafeMailServerHost } from '../../mail/mailSecurity';
import type { MailLanguage, MailProviderType } from '../../mail/types';

interface DiscoveryResponse {
  email: string;
  domain: string;
  suggestedProvider: MailProviderType;
  recommendedMethod: 'oauth2_pkce' | 'app_password' | 'imap_smtp_tls';
  confidence: 'high' | 'medium' | 'low';
  mxHints: string[];
  suggestedImapHost?: string;
  suggestedImapPort?: number;
  suggestedSmtpHost?: string;
  suggestedSmtpPort?: number;
  requiresManualConfirmation: boolean;
  noteVi: string;
  noteEn: string;
}

interface MailConnectionWizardProps {
  lang: MailLanguage;
  mode: 'demo' | 'production';
  orgId: string;
  groupId: string;
  onClose: () => void;
  onConnected: (account: {
    displayName: string;
    email: string;
    provider: MailProviderType;
    groupId: string;
    orgId: string;
    color: string;
    imapHost?: string;
    imapPort?: number;
    smtpHost?: string;
    smtpPort?: number;
  }) => void;
}

const STEP_LABELS = {
  vi: ['Email', 'Phát hiện', 'Phương thức', 'Xác thực', 'Kiểm tra', 'Thư mục & Lưu trữ', 'Hoàn tất'],
  en: ['Email', 'Detect', 'Method', 'Authorize', 'Test', 'Folders & Retention', 'Finish'],
};

const ACCOUNT_PALETTE = ['#2563eb', '#0d9488', '#7c3aed', '#e11d48', '#d97706', '#059669'];

export const MailConnectionWizard: React.FC<MailConnectionWizardProps> = ({
  lang,
  mode,
  orgId,
  groupId,
  onClose,
  onConnected,
}) => {
  const isVi = lang === 'vi';
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [provider, setProvider] = useState<MailProviderType>('gmail');
  const [method, setMethod] = useState<'oauth2_pkce' | 'app_password' | 'imap_smtp_tls'>('oauth2_pkce');
  const [discovery, setDiscovery] = useState<DiscoveryResponse | null>(null);
  const [includeCalendar, setIncludeCalendar] = useState(false);
  const [includeContacts, setIncludeContacts] = useState(false);
  const [imapHost, setImapHost] = useState('');
  const [imapPort, setImapPort] = useState(993);
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(465);
  const [confirmedCustomServer, setConfirmedCustomServer] = useState(false);
  const [appPassword, setAppPassword] = useState('');
  const [selectedFolders, setSelectedFolders] = useState<string[]>(['inbox', 'sent', 'drafts']);
  const [retention, setRetention] = useState<'metadata_only' | 'recent_30d' | 'recent_90d' | 'full_authorized'>('recent_90d');
  const [syncIntervalMin, setSyncIntervalMin] = useState(5);
  const [color, setColor] = useState(ACCOUNT_PALETTE[0]);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testPassed, setTestPassed] = useState(false);

  const runDetect = async () => {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
      setStatusMsg({ ok: false, text: isVi ? 'Địa chỉ email không hợp lệ.' : 'Invalid email address.' });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/mail/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean }),
      });
      if (res.ok) {
        const json = (await res.json()) as { discovery?: DiscoveryResponse };
        if (json.discovery) {
          setDiscovery(json.discovery);
          setProvider(json.discovery.suggestedProvider);
          setMethod(json.discovery.recommendedMethod);
          setImapHost(json.discovery.suggestedImapHost || '');
          setImapPort(json.discovery.suggestedImapPort || 993);
          setSmtpHost(json.discovery.suggestedSmtpHost || '');
          setSmtpPort(json.discovery.suggestedSmtpPort || 465);
          setConfirmedCustomServer(!json.discovery.requiresManualConfirmation);
          setStep(2);
          return;
        }
      }
    } catch {
      // Offline local detection fallback
    } finally {
      setBusy(false);
    }
    const domain = clean.split('@')[1] || '';
    const fallback: DiscoveryResponse =
      domain === 'gmail.com'
        ? { email: clean, domain, suggestedProvider: 'gmail', recommendedMethod: 'oauth2_pkce', confidence: 'high', mxHints: [], requiresManualConfirmation: false, noteVi: 'Gmail — khuyến nghị OAuth2 PKCE.', noteEn: 'Gmail — OAuth2 PKCE recommended.' }
        : domain === 'outlook.com' || domain === 'hotmail.com'
        ? { email: clean, domain, suggestedProvider: domain === 'hotmail.com' ? 'hotmail' : 'outlook', recommendedMethod: 'oauth2_pkce', confidence: 'high', mxHints: [], requiresManualConfirmation: false, noteVi: 'Microsoft — khuyến nghị Entra ID OAuth2 PKCE.', noteEn: 'Microsoft — Entra ID OAuth2 PKCE recommended.' }
        : { email: clean, domain, suggestedProvider: 'custom_domain', recommendedMethod: 'imap_smtp_tls', confidence: 'low', mxHints: [], suggestedImapHost: `mail.${domain}`, suggestedImapPort: 993, suggestedSmtpHost: `mail.${domain}`, suggestedSmtpPort: 465, requiresManualConfirmation: true, noteVi: 'Vui lòng xác nhận thủ công máy chủ IMAP/SMTP TLS.', noteEn: 'Please manually confirm IMAP/SMTP TLS hosts.' };
    setDiscovery(fallback);
    setProvider(fallback.suggestedProvider);
    setMethod(fallback.recommendedMethod);
    setImapHost(fallback.suggestedImapHost || '');
    setSmtpHost(fallback.suggestedSmtpHost || '');
    setConfirmedCustomServer(!fallback.requiresManualConfirmation);
    setStep(2);
  };

  const runConnectionTest = async () => {
    setBusy(true);
    setStatusMsg(null);
    setTestPassed(false);
    try {
      if (method !== 'oauth2_pkce') {
        const imapCheck = isSafeMailServerHost(imapHost);
        if (!imapCheck.safe) {
          setStatusMsg({ ok: false, text: isVi ? `IMAP host bị chặn bảo mật: ${imapCheck.reason}` : `IMAP host blocked: ${imapCheck.reason}` });
          return;
        }
        const smtpCheck = isSafeMailServerHost(smtpHost);
        if (!smtpCheck.safe) {
          setStatusMsg({ ok: false, text: isVi ? `SMTP host bị chặn bảo mật: ${smtpCheck.reason}` : `SMTP host blocked: ${smtpCheck.reason}` });
          return;
        }
      }
      if (mode === 'demo') {
        setTestPassed(true);
        setStatusMsg({
          ok: true,
          text: isVi
            ? '[DEMO] Đã kiểm tra cấu trúc host & SSRF an toàn (không gửi mật khẩu ra mạng thật).'
            : '[DEMO] Validated host & SSRF safety locally (no credentials transmitted).',
        });
        return;
      }
      setStatusMsg({
        ok: false,
        text: isVi
          ? 'Production yêu cầu xác thực OAuth/Server TLS qua phiên đăng nhập thật (/api/mail/oauth/init hoặc /api/mail/test-connection).'
          : 'Production requires authenticated server-side OAuth or TLS check (/api/mail/oauth/init or /api/mail/test-connection).',
      });
    } finally {
      setBusy(false);
    }
  };

  const finish = () => {
    onConnected({
      displayName: displayName.trim() || email.trim(),
      email: email.trim().toLowerCase(),
      provider,
      groupId,
      orgId,
      color,
      imapHost: method !== 'oauth2_pkce' ? imapHost : undefined,
      imapPort: method !== 'oauth2_pkce' ? imapPort : undefined,
      smtpHost: method !== 'oauth2_pkce' ? smtpHost : undefined,
      smtpPort: method !== 'oauth2_pkce' ? smtpPort : undefined,
    });
    // Never retain plaintext password in client memory after closing
    setAppPassword('');
    onClose();
  };

  const labels = STEP_LABELS[lang];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold">{isVi ? 'Trình kết nối Tài khoản Email Thông minh (7 bước)' : 'Smart Email Account Connection Wizard (7 Steps)'}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"><X className="w-4 h-4" /></button>
        </div>

        {/* Stepper */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex gap-1 overflow-x-auto">
          {labels.map((lbl, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step;
            return (
              <div key={lbl} className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold shrink-0 ${active ? 'bg-blue-600 text-white' : done ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' : 'text-slate-500'}`}>
                <span>{num}.</span><span>{lbl}</span>
              </div>
            );
          })}
        </div>

        <div className="p-4 overflow-y-auto space-y-3 text-xs flex-1">
          {step === 1 && (
            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">{isVi ? 'Địa chỉ email' : 'Email address'}</label>
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.example" className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{isVi ? 'Tên hiển thị (tùy chọn)' : 'Display name (optional)'}</label>
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={isVi ? 'VD: Phòng Kinh doanh' : 'e.g. Sales Mailbox'} className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{isVi ? 'Mật khẩu KHÔNG bao giờ được gửi tới các dịch vụ tự động phát hiện (autodiscovery).' : 'Passwords are never sent to unverified autodiscovery endpoints.'}</span>
              </div>
            </div>
          )}

          {step === 2 && discovery && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 space-y-1">
                <div className="font-bold text-blue-700 dark:text-blue-300">
                  {PROVIDER_DISPLAY_NAMES[provider]} • {isVi ? 'Độ tin cậy' : 'Confidence'}: {discovery.confidence.toUpperCase()}
                </div>
                <div className="text-[11px]">{isVi ? discovery.noteVi : discovery.noteEn}</div>
                {discovery.mxHints.length > 0 && (
                  <div className="text-[10px] font-mono text-slate-500">MX: {discovery.mxHints.join(', ')}</div>
                )}
              </div>
              <div>
                <label className="block font-semibold mb-1">{isVi ? 'Điều chỉnh nhà cung cấp nếu cần' : 'Override provider if needed'}</label>
                <select value={provider} onChange={(e) => setProvider(e.target.value as MailProviderType)} className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                  {Object.entries(PROVIDER_DISPLAY_NAMES).filter(([k]) => k !== 'demo').map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-2">
              {([
                ['oauth2_pkce', isVi ? 'OAuth 2.0 + PKCE (Khuyến nghị)' : 'OAuth 2.0 + PKCE (Recommended)', isVi ? 'Không lưu mật khẩu; hỗ trợ Gmail, Workspace, Outlook, M365, Zoho.' : 'No password stored; supports Gmail, Workspace, Outlook, M365, Zoho.'],
                ['app_password', isVi ? 'Mật khẩu ứng dụng (Yahoo / iCloud)' : 'App Password (Yahoo / iCloud)', isVi ? 'Dùng App-Specific Password kèm mã hóa AES-256-GCM phía server.' : 'Uses App-Specific Password encrypted server-side with AES-256-GCM.'],
                ['imap_smtp_tls', isVi ? 'IMAP / SMTP TLS thủ công' : 'Manual IMAP / SMTP TLS', isVi ? 'Cho tên miền riêng / cPanel / business hosting (chặn SSRF nội bộ).' : 'For custom domains / cPanel / business hosting (SSRF protected).'],
              ] as const).map(([m, title, desc]) => (
                <label key={m} className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer ${method === m ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/20' : 'border-slate-200 dark:border-slate-800'}`}>
                  <input type="radio" checked={method === m} onChange={() => setMethod(m)} className="mt-0.5" />
                  <div>
                    <div className="font-bold">{title}</div>
                    <div className="text-[11px] text-slate-500">{desc}</div>
                  </div>
                </label>
              ))}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              {method === 'oauth2_pkce' ? (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-[11px]">
                    {isVi
                      ? 'Quyền mặc định chỉ xin quyền Email tối thiểu. Lịch và Danh bạ là tùy chọn riêng.'
                      : 'Default request asks for minimum email scopes only. Calendar & Contacts are strictly opt-in.'}
                  </div>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={includeCalendar} onChange={(e) => setIncludeCalendar(e.target.checked)} />
                    <span>{isVi ? 'Cấp thêm quyền đồng bộ Lịch (tùy chọn)' : 'Include Calendar sync permission (optional)'}</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={includeContacts} onChange={(e) => setIncludeContacts(e.target.checked)} />
                    <span>{isVi ? 'Cấp thêm quyền đồng bộ Danh bạ (tùy chọn)' : 'Include Contacts sync permission (optional)'}</span>
                  </label>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold mb-1">IMAP Host</label>
                      <input value={imapHost} onChange={(e) => setImapHost(e.target.value)} placeholder="imap.company.com" className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">IMAP Port (TLS/STARTTLS)</label>
                      <select value={imapPort} onChange={(e) => setImapPort(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                        <option value={993}>993 (TLS)</option>
                        <option value={143}>143 (STARTTLS)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">SMTP Host</label>
                      <input value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} placeholder="smtp.company.com" className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">SMTP Port (TLS/STARTTLS)</label>
                      <select value={smtpPort} onChange={(e) => setSmtpPort(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                        <option value={465}>465 (TLS)</option>
                        <option value={587}>587 (STARTTLS)</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{isVi ? 'Mật khẩu / App Password (không lưu localStorage)' : 'Password / App Password (never saved to localStorage)'}</label>
                    <input type="password" value={appPassword} onChange={(e) => setAppPassword(e.target.value)} placeholder="••••••••••••" className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent" />
                  </div>
                  <label className="flex items-center gap-2 text-[11px]">
                    <input type="checkbox" checked={confirmedCustomServer} onChange={(e) => setConfirmedCustomServer(e.target.checked)} />
                    <span>{isVi ? 'Tôi xác nhận tên miền máy chủ IMAP/SMTP là chính xác và hợp lệ.' : 'I confirm these custom IMAP/SMTP server hostnames are correct.'}</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="font-bold flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-blue-600" /> {isVi ? 'Chẩn đoán kết nối & kiểm tra bảo mật' : 'Connection Diagnostics & Security Check'}</div>
                <div className="text-[11px] text-slate-500">
                  {isVi ? 'Kiểm tra tên miền, chặn IP nội bộ/SSRF, xác thực chứng chỉ TLS (không tắt rejectUnauthorized).' : 'Verifies hostname, blocks private SSRF IPs, and enforces TLS certificate validation.'}
                </div>
              </div>
              <button type="button" onClick={runConnectionTest} disabled={busy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 text-white font-bold">
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                {isVi ? 'Chạy kiểm tra kết nối' : 'Run Connection Test'}
              </button>
              {testPassed && (
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4" /> {isVi ? 'Sẵn sàng chuyển sang bước cấu hình thư mục.' : 'Ready to configure folders & retention.'}
                </div>
              )}
            </div>
          )}

          {step === 6 && (
            <div className="space-y-3">
              <div>
                <div className="font-semibold mb-1">{isVi ? 'Thư mục đồng bộ' : 'Folders to sync'}</div>
                <div className="flex flex-wrap gap-2">
                  {['inbox', 'sent', 'drafts', 'archive', 'spam'].map((f) => (
                    <label key={f} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px]">
                      <input
                        type="checkbox"
                        checked={selectedFolders.includes(f)}
                        onChange={(e) => setSelectedFolders((prev) => e.target.checked ? [...prev, f] : prev.filter((x) => x !== f))}
                      />
                      {f.toUpperCase()}
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{isVi ? 'Chính sách lưu trữ cục bộ' : 'Retention Policy'}</label>
                  <select value={retention} onChange={(e) => setRetention(e.target.value as typeof retention)} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <option value="metadata_only">{isVi ? 'Chỉ siêu dữ liệu (Metadata-only)' : 'Metadata only'}</option>
                    <option value="recent_30d">{isVi ? '30 ngày gần nhất' : 'Last 30 days'}</option>
                    <option value="recent_90d">{isVi ? '90 ngày gần nhất' : 'Last 90 days'}</option>
                    <option value="full_authorized">{isVi ? 'Toàn bộ khi được cấp phép' : 'Full mailbox when authorized'}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{isVi ? 'Chu kỳ đồng bộ (phút)' : 'Sync interval (minutes)'}</label>
                  <input type="number" min={1} max={60} value={syncIntervalMin} onChange={(e) => setSyncIntervalMin(Number(e.target.value) || 5)} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
              </div>
              <div>
                <div className="font-semibold mb-1">{isVi ? 'Màu nhận diện tài khoản' : 'Account color'}</div>
                <div className="flex gap-2">
                  {ACCOUNT_PALETTE.map((c) => (
                    <button key={c} type="button" onClick={() => setColor(c)} className={`w-6 h-6 rounded-full border-2 ${color === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'}`} style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 7 && (
            <div className="space-y-2.5 p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20">
              <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> {isVi ? 'Xem lại & hoàn tất kết nối' : 'Review & Complete Connection'}
              </div>
              <div className="text-[11px] space-y-1">
                <div><strong>Email:</strong> {email}</div>
                <div><strong>{isVi ? 'Nhà cung cấp' : 'Provider'}:</strong> {PROVIDER_DISPLAY_NAMES[provider]} ({method})</div>
                <div><strong>{isVi ? 'Thư mục' : 'Folders'}:</strong> {selectedFolders.join(', ')}</div>
                <div><strong>{isVi ? 'Lưu trữ' : 'Retention'}:</strong> {retention}</div>
                {mode === 'demo' && <div className="text-amber-700 dark:text-amber-300 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> {isVi ? 'Chế độ Demo: không kết nối hộp thư thật.' : 'Demo mode: no real mailbox connected.'}</div>}
              </div>
            </div>
          )}

          {statusMsg && (
            <div className={`p-2.5 rounded border text-[11px] ${statusMsg.ok ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-rose-300 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'}`}>
              {statusMsg.text}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <button type="button" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1} className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40">
            <ArrowLeft className="w-3.5 h-3.5" /> {isVi ? 'Quay lại' : 'Back'}
          </button>
          {step === 1 ? (
            <button type="button" onClick={runDetect} disabled={busy} className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null} {isVi ? 'Phát hiện nhà cung cấp' : 'Detect Provider'} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : step < 7 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              disabled={step === 4 && method !== 'oauth2_pkce' && !confirmedCustomServer}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-40"
            >
              {isVi ? 'Tiếp theo' : 'Next'} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button type="button" onClick={finish} className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" /> {isVi ? 'Hoàn tất kết nối' : 'Finish Setup'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
