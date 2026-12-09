import React, { useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  Loader2,
  Lock,
  Send,
  Shield,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import type { AppLanguage, AuditEvent, OfficeDocument, SupportTicketItem } from '../types';
import { t } from '../i18n';

interface SecurityCenterViewProps {
  docs: OfficeDocument[];
  auditEvents: AuditEvent[];
  lang: AppLanguage;
  onToggleConfidential: (docId: string) => void;
  onOpenDoc: (docId: string) => void;
}

export const SecurityCenterView: React.FC<SecurityCenterViewProps> = ({
  docs,
  auditEvents,
  lang,
  onToggleConfidential,
  onOpenDoc,
}) => {
  const confidentialCount = docs.filter((d) => d.confidential).length;
  const sharedCount = docs.filter((d) => d.shareMode !== 'private' || d.collaboratorEmails.length > 0).length;

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'securityTitle')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          {t(lang, 'securitySubtitle')}
        </p>
      </div>

      {/* Security Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'vi' ? 'Tài liệu được bảo vệ mật' : 'Confidential Documents'}
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {confidentialCount} / {docs.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {lang === 'vi' ? 'Watermark nội bộ & khóa phân quyền' : 'Internal watermark & access lock'}
          </div>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'vi' ? 'Tài liệu đang chia sẻ nhóm' : 'Team Shared Documents'}
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {sharedCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {lang === 'vi' ? 'Kiểm soát quyền theo Firestore RBAC' : 'Enforced via Firestore RBAC rules'}
          </div>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'vi' ? 'Tiêu chuẩn tuân thủ' : 'Compliance Framework'}
          </div>
          <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-2">
            ISO 27001 · NĐ 13/2023/NĐ-CP
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {lang === 'vi' ? 'Mã hóa TLS 1.3 & cô lập PII người dùng' : 'TLS 1.3 encryption & strict PII isolation'}
          </div>
        </div>
      </div>

      {/* Document Classification & Access Control Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'vi' ? 'Quản trị phân loại & bảo mật tài liệu' : 'Document Classification & Access Governance'}
            </h2>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left">
              <tr>
                <th className="px-5 py-3 font-medium">{lang === 'vi' ? 'Tên tài liệu' : 'Document'}</th>
                <th className="px-5 py-3 font-medium">{lang === 'vi' ? 'Loại' : 'Type'}</th>
                <th className="px-5 py-3 font-medium">{lang === 'vi' ? 'Chính sách chia sẻ' : 'Share Policy'}</th>
                <th className="px-5 py-3 font-medium">{lang === 'vi' ? 'Dấu mật nội bộ' : 'Confidential Lock'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {docs.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                    <button type="button" onClick={() => onOpenDoc(d.id)} className="hover:text-blue-600 text-left">
                      {d.title}
                    </button>
                  </td>
                  <td className="px-5 py-3 uppercase text-slate-500 font-mono">{d.type}</td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                    {d.shareMode === 'private'
                      ? lang === 'vi'
                        ? 'Riêng tư'
                        : 'Private'
                      : d.shareMode === 'team_view'
                      ? lang === 'vi'
                        ? 'Nhóm chỉ xem'
                        : 'Team View'
                      : lang === 'vi'
                      ? 'Nhóm chỉnh sửa'
                      : 'Team Edit'}
                  </td>
                  <td className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => onToggleConfidential(d.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border transition-colors ${
                        d.confidential
                          ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Lock className="w-3 h-3" />
                      <span>{d.confidential ? (lang === 'vi' ? 'Đang bật mật' : 'Confidential') : lang === 'vi' ? 'Tiêu chuẩn' : 'Standard'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Real Activity Audit Log */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'vi' ? 'Nhật ký hoạt động bảo mật (Audit Log)' : 'Security Activity Audit Log'}
          </h2>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {auditEvents.length === 0 ? (
            <div className="px-5 py-6 text-xs text-slate-500">
              {lang === 'vi'
                ? 'Mọi thao tác tạo, chỉnh sửa, chia sẻ và khôi phục tài liệu sẽ được ghi nhận tự động tại đây.'
                : 'Document creations, edits, sharing updates, and version restores are recorded here.'}
            </div>
          ) : (
            auditEvents.slice(0, 12).map((ev) => (
              <div key={ev.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{ev.actor}</span>
                  <span className="text-slate-500 mx-1.5">·</span>
                  <span className="text-slate-700 dark:text-slate-300">{ev.action}</span>
                  <span className="text-slate-500 mx-1.5">·</span>
                  <span className="font-medium text-blue-600 dark:text-blue-400 truncate">{ev.docTitle}</span>
                </div>
                <span className="text-slate-400 font-mono tabular-nums shrink-0">
                  {new Date(ev.timestamp).toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-US')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface PlansAndSupportViewProps {
  lang: AppLanguage;
  tickets: SupportTicketItem[];
  onSubmitTicket: (subject: string, message: string, priority: 'normal' | 'high' | 'urgent') => Promise<void>;
}

export const PlansAndSupportView: React.FC<PlansAndSupportViewProps> = ({
  lang,
  tickets,
  onSubmitTicket,
}) => {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('annual');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text:
        lang === 'vi'
          ? 'Xin chào! Tôi là chuyên viên hỗ trợ kỹ thuật 24/7 của VinaOffice AI. Bạn cần hướng dẫn công thức Excel, tính năng Word/PowerPoint, đồng bộ ngoại tuyến hay tư vấn gói doanh nghiệp?'
          : 'Hello! I am the VinaOffice AI 24/7 Technical Specialist. How can I assist you with Word, Excel formulas, PowerPoint AI, offline sync, or enterprise plans?',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<'normal' | 'high' | 'urgent'>('normal');
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketSaved, setTicketSaved] = useState(false);

  const sendSupportMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    const nextHistory = [...chatHistory, { role: 'user' as const, text: userMsg }];
    setChatHistory(nextHistory);
    setChatInput('');
    setChatLoading(true);
    try {
      const res = await fetch('/api/ai/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, history: nextHistory, language: lang }),
      });
      const data = await res.json();
      setChatHistory((prev) => [
        ...prev,
        { role: 'assistant', text: data.reply || data.error || 'Xin vui lòng thử lại sau.' },
      ]);
    } catch {
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            lang === 'vi'
              ? 'Hiện thiết bị đang ngoại tuyến. Bạn vẫn có thể soạn thảo tài liệu và gửi yêu cầu khi kết nối lại.'
              : 'Currently offline. You can keep editing locally and reconnect anytime.',
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setTicketSubmitting(true);
    try {
      await onSubmitTicket(subject.trim(), message.trim(), priority);
      setSubject('');
      setMessage('');
      setTicketSaved(true);
      setTimeout(() => setTicketSaved(false), 3500);
    } finally {
      setTicketSubmitting(false);
    }
  };

  const plans = [
    {
      name: lang === 'vi' ? 'Cá nhân & Sinh viên' : 'Personal',
      audience: lang === 'vi' ? 'Dành cho người dùng cá nhân' : 'For individual productivity',
      price: '0 ₫',
      cadence: lang === 'vi' ? '/ tháng trọn đời' : '/ month forever',
      storage: '15 GB Cloud',
      aiQuota: lang === 'vi' ? '50 lượt AI / ngày' : '50 AI actions / day',
      collab: lang === 'vi' ? 'Tối đa 5 người / tài liệu' : 'Up to 5 editors / doc',
      support: lang === 'vi' ? 'Trợ lý kỹ thuật AI 24/7' : '24/7 AI Technical Help',
      highlight: false,
    },
    {
      name: lang === 'vi' ? 'Doanh nghiệp SME' : 'Business SME',
      audience: lang === 'vi' ? 'Tối ưu cho đội ngũ 5–200 nhân sự' : 'For scaling teams of 5–200',
      price: billing === 'annual' ? '79.000 ₫' : '99.000 ₫',
      cadence: lang === 'vi' ? '/ người dùng / tháng' : '/ user / month',
      storage: '1 TB / người dùng',
      aiQuota: lang === 'vi' ? 'Không giới hạn AI song ngữ' : 'Unlimited bilingual AI',
      collab: lang === 'vi' ? '20 cộng tác viên + Lịch sử 180 ngày' : '20 editors + 180-day history',
      support: lang === 'vi' ? 'Kỹ sư Việt Nam 24/7 (SLA 15 phút)' : '24/7 VN Engineers (15-min SLA)',
      highlight: true,
    },
    {
      name: lang === 'vi' ? 'Tập đoàn Enterprise' : 'Enterprise',
      audience: lang === 'vi' ? 'Bảo mật & tuân thủ quy mô lớn' : 'For regulated organizations',
      price: billing === 'annual' ? '169.000 ₫' : '199.000 ₫',
      cadence: lang === 'vi' ? '/ người dùng / tháng' : '/ user / month',
      storage: lang === 'vi' ? '5 TB + Máy chủ dữ liệu tại VN' : '5 TB + Vietnam Data Residency',
      aiQuota: lang === 'vi' ? 'AI doanh nghiệp không dùng huấn luyện' : 'Zero-retention Enterprise AI',
      collab: lang === 'vi' ? 'SSO, DLP, Watermark & Audit Log' : 'SSO, DLP, Watermark & Audit',
      support: lang === 'vi' ? 'Hotline 24/7 & Quản lý tài khoản riêng' : '24/7 Hotline & Dedicated TAM',
      highlight: false,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-10">
      {/* Header + Billing Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {t(lang, 'plansTitle')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t(lang, 'plansSubtitle')}
          </p>
        </div>
        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setBilling('annual')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              billing === 'annual'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'vi' ? 'Thanh toán năm (Tiết kiệm 20%)' : 'Annual Billing (Save 20%)'}
          </button>
          <button
            type="button"
            onClick={() => setBilling('monthly')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              billing === 'monthly'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'vi' ? 'Theo tháng' : 'Monthly'}
          </button>
        </div>
      </div>

      {/* Pricing Cards with Concrete Quantitative Specs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((p) => (
          <div
            key={p.name}
            className={`p-6 rounded-xl bg-white dark:bg-slate-900 border flex flex-col justify-between ${
              p.highlight
                ? 'border-blue-600 ring-1 ring-blue-600'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{p.audience}</div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">{p.name}</h3>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{p.price}</span>
                <span className="text-xs text-slate-500">{p.cadence}</span>
              </div>

              <dl className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{lang === 'vi' ? 'Lưu trữ đám mây' : 'Cloud Storage'}</dt>
                  <dd className="font-semibold text-slate-800 dark:text-slate-200 text-right">{p.storage}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{lang === 'vi' ? 'Trợ lý AI' : 'AI Suite'}</dt>
                  <dd className="font-semibold text-slate-800 dark:text-slate-200 text-right">{p.aiQuota}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{lang === 'vi' ? 'Cộng tác & Bảo mật' : 'Collab & Security'}</dt>
                  <dd className="font-semibold text-slate-800 dark:text-slate-200 text-right">{p.collab}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{lang === 'vi' ? 'Hỗ trợ' : 'Support'}</dt>
                  <dd className="font-semibold text-slate-800 dark:text-slate-200 text-right">{p.support}</dd>
                </div>
              </dl>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              {lang === 'vi'
                ? 'Xuất hóa đơn VAT điện tử · Thanh toán VietQR / Thẻ doanh nghiệp'
                : 'Vietnamese e-VAT invoice · VietQR & Corporate Cards'}
            </div>
          </div>
        ))}
      </div>

      {/* 24/7 Support Split: Live AI Technical Support + Priority Ticket Submission */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Live 24/7 Technical Chat */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col min-h-[420px]">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Headphones className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t(lang, 'supportChatTitle')}
              </h2>
            </div>
            <span className="text-xs text-slate-500">Việt / English</span>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-3 max-h-[300px]">
            {chatHistory.map((m, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white ml-8'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 mr-8 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {m.text}
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-400 px-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{lang === 'vi' ? 'Chuyên viên đang phản hồi...' : 'Specialist is typing...'}</span>
              </div>
            )}
          </div>

          <form onSubmit={sendSupportMessage} className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={t(lang, 'supportPlaceholder')}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={chatLoading}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {/* Priority Ticket Form & Ticket History */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Ticket className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t(lang, 'supportTicketTitle')}
              </h2>
            </div>

            <form onSubmit={handleTicketSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'vi' ? 'Tiêu đề yêu cầu' : 'Subject'}
                </label>
                <input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={lang === 'vi' ? 'Vd: Tư vấn triển khai SSO cho 120 nhân sự' : 'e.g. Enterprise SSO onboarding for 120 seats'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'vi' ? 'Mức độ ưu tiên' : 'Priority'}
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'normal' | 'high' | 'urgent')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="normal">{lang === 'vi' ? 'Tiêu chuẩn' : 'Normal'}</option>
                  <option value="high">{lang === 'vi' ? 'Cao (Doanh nghiệp)' : 'High (Business)'}</option>
                  <option value="urgent">{lang === 'vi' ? 'Khẩn cấp (24/7 SLA)' : 'Urgent (24/7 SLA)'}</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'vi' ? 'Nội dung chi tiết' : 'Details'}
                </label>
                <textarea
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={lang === 'vi' ? 'Mô tả vấn đề hoặc yêu cầu hỗ trợ của bạn...' : 'Describe your question or technical request...'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="submit"
                  disabled={ticketSubmitting}
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {ticketSubmitting ? '...' : t(lang, 'submitTicket')}
                </button>
                {ticketSaved && (
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {lang === 'vi' ? 'Đã tiếp nhận phiếu!' : 'Ticket recorded!'}
                  </span>
                )}
              </div>
            </form>
          </div>

          {tickets.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {lang === 'vi' ? 'Yêu cầu đã gửi gần đây' : 'Recent Submitted Tickets'}
              </div>
              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                {tickets.slice(0, 4).map((tk) => (
                  <div key={tk.id} className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">{tk.subject}</span>
                    <span className="text-slate-500 shrink-0 ml-2">
                      {tk.status === 'resolved'
                        ? lang === 'vi'
                          ? 'Đã xử lý'
                          : 'Resolved'
                        : lang === 'vi'
                        ? 'Đang tiếp nhận'
                        : 'Open'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
