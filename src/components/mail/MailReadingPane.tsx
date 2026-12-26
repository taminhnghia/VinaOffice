import React, { useMemo, useState } from 'react';
import {
  Archive,
  CalendarPlus,
  CheckSquare,
  Download,
  Flag,
  Forward,
  Image as ImageIcon,
  MessageSquare,
  Paperclip,
  Printer,
  Reply,
  ReplyAll,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { buildEmlExport, runDemoMailAiAssist } from '../../mail/mailEngines';
import { getMailText } from '../../mail/mailI18n';
import { sanitizeEmailHtml } from '../../mail/mailSecurity';
import type {
  MailAccount,
  MailAiResult,
  MailInternalComment,
  MailLanguage,
  MailMessage,
  MailUser,
} from '../../mail/types';

interface MailReadingPaneProps {
  message: MailMessage | null;
  threadMessages: MailMessage[];
  account?: MailAccount;
  users: MailUser[];
  comments: MailInternalComment[];
  lang: MailLanguage;
  blockRemoteImagesDefault: boolean;
  aiEnabled: boolean;
  onCloseMobile?: () => void;
  onReply: (mode: 'reply' | 'reply_all' | 'forward', msg: MailMessage) => void;
  onMutateMessage: (id: string, patch: Partial<MailMessage>) => void;
  onCreateTaskFromMail: (msg: MailMessage) => void;
  onCreateEventFromMail: (msg: MailMessage) => void;
  onAddContactFromMail: (msg: MailMessage) => void;
  onAddComment: (threadId: string, text: string) => void;
  onNotify: (text: string) => void;
}

export const MailReadingPane: React.FC<MailReadingPaneProps> = ({
  message,
  threadMessages,
  account,
  users,
  comments,
  lang,
  blockRemoteImagesDefault,
  aiEnabled,
  onCloseMobile,
  onReply,
  onMutateMessage,
  onCreateTaskFromMail,
  onCreateEventFromMail,
  onAddContactFromMail,
  onAddComment,
  onNotify,
}) => {
  const txt = getMailText(lang);
  const [allowRemoteImages, setAllowRemoteImages] = useState(false);
  const [aiResult, setAiResult] = useState<MailAiResult | null>(null);
  const [commentText, setCommentText] = useState('');

  const sanitized = useMemo(() => {
    if (!message) return { html: '', blockedRemoteImages: 0, strippedDangerousTags: 0 };
    return sanitizeEmailHtml(message.bodyHtml || `<p>${message.bodyText}</p>`, {
      blockRemoteImages: blockRemoteImagesDefault && !allowRemoteImages,
    });
  }, [allowRemoteImages, blockRemoteImagesDefault, message]);

  if (!message) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 bg-white dark:bg-slate-900">
        <Sparkles className="w-8 h-8 mb-2 opacity-40" />
        <p className="text-xs max-w-xs">{txt.empty.selectMessage}</p>
      </div>
    );
  }

  const handleExportEml = () => {
    const eml = buildEmlExport(message);
    const blob = new Blob([eml], { type: 'message/rfc822;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${message.id}.eml`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(lang === 'en' ? 'Exported .eml file.' : 'Đã xuất tệp .eml.');
  };

  const handleAi = (
    action: 'summarize' | 'draft_reply' | 'extract_actions' | 'extract_meeting' | 'phishing_check' | 'translate_en' | 'translate_vi',
  ) => {
    setAiResult(runDemoMailAiAssist({ action, message, lang }));
  };

  const threadComments = comments.filter((c) => c.threadId === message.threadId);

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-white dark:bg-slate-900 overflow-hidden">
      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center gap-1 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 shrink-0">
        {onCloseMobile && (
          <button type="button" onClick={onCloseMobile} className="lg:hidden p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 mr-1">
            <X className="w-4 h-4" />
          </button>
        )}
        <button type="button" onClick={() => onReply('reply', message)} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold">
          <Reply className="w-3.5 h-3.5" /> {txt.actions.reply}
        </button>
        <button type="button" onClick={() => onReply('reply_all', message)} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]">
          <ReplyAll className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => onReply('forward', message)} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]">
          <Forward className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => onMutateMessage(message.id, { starred: !message.starred })} className={`p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 ${message.starred ? 'text-amber-500' : 'text-slate-500'}`} title={txt.actions.star}>
          <Star className="w-3.5 h-3.5" fill={message.starred ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={() => onMutateMessage(message.id, { flagged: !message.flagged })} className={`p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 ${message.flagged ? 'text-rose-500' : 'text-slate-500'}`} title={txt.actions.flag}>
          <Flag className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => onMutateMessage(message.id, { folder: 'archive' })} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300" title={txt.actions.archive}>
          <Archive className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => onMutateMessage(message.id, { folder: message.folder === 'trash' ? 'inbox' : 'trash' })} className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500" title={message.folder === 'trash' ? txt.actions.restore : txt.actions.delete}>
          <Trash2 className="w-3.5 h-3.5" />
        </button>

        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => onCreateTaskFromMail(message)} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]" title={txt.actions.createTask}>
            <CheckSquare className="w-3 h-3 text-emerald-600" />
            <span className="hidden xl:inline">{txt.actions.createTask}</span>
          </button>
          <button type="button" onClick={() => onCreateEventFromMail(message)} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]" title={txt.actions.createEvent}>
            <CalendarPlus className="w-3 h-3 text-blue-600" />
          </button>
          <button type="button" onClick={() => onAddContactFromMail(message)} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]" title={txt.actions.addContact}>
            <UserPlus className="w-3 h-3 text-indigo-600" />
          </button>
          <button type="button" onClick={() => window.print()} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500" title={txt.actions.print}>
            <Printer className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={handleExportEml} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500" title={txt.actions.export}>
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {/* Subject & Account badge */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {account && (
              <span
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold text-white"
                style={{ backgroundColor: account.color }}
              >
                {account.displayName}
              </span>
            )}
            {message.labels.map((lbl) => (
              <span key={lbl} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                {lbl}
              </span>
            ))}
            {threadMessages.length > 1 && (
              <span className="text-[10px] text-slate-500">
                ({threadMessages.length} {lang === 'en' ? 'messages in thread' : 'thư trong chuỗi'})
              </span>
            )}
          </div>
          <h2 className="text-base font-bold leading-snug text-slate-900 dark:text-white">{message.subject}</h2>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-200">{message.from.name}</span>{' '}
              <span>&lt;{message.from.email}&gt;</span>
              <div className="text-[11px] text-slate-500">
                To: {message.to.map((t) => t.email).join(', ')}
                {message.cc.length > 0 && ` • CC: ${message.cc.map((t) => t.email).join(', ')}`}
              </div>
            </div>
            <span className="text-[11px]">{new Date(message.receivedAtMs).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}</span>
          </div>
        </div>

        {/* Phishing Warning */}
        {message.phishingScore >= 40 && (
          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">{txt.warnings.phishingHeuristic} ({message.phishingScore}/100)</div>
              <div className="text-[11px] opacity-80">{message.phishingReasons.join(' • ')}</div>
            </div>
          </div>
        )}

        {/* Remote image blocker */}
        {sanitized.blockedRemoteImages > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" /> {txt.warnings.remoteImagesBlocked} ({sanitized.blockedRemoteImages})
            </span>
            <button type="button" onClick={() => setAllowRemoteImages(true)} className="font-bold underline">
              {txt.actions.showRemoteImages}
            </button>
          </div>
        )}

        {/* Sanitized Email Content */}
        <div
          className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-800 rounded-lg p-3.5 bg-white dark:bg-slate-950/40"
          dangerouslySetInnerHTML={{ __html: sanitized.html }}
        />

        {/* Attachments */}
        {message.attachments.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <Paperclip className="w-3.5 h-3.5" /> {lang === 'en' ? 'Attachments' : 'Tệp đính kèm'} ({message.attachments.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {message.attachments.map((att) => (
                <div key={att.id} className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px]">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{att.filename}</div>
                    <div className="text-[10px] text-slate-500">
                      {(att.sizeBytes / 1024).toFixed(0)} KB • {att.safePreview ? 'Safe preview' : 'Blocked preview'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNotify(`${txt.actions.saveToDrive}: ${att.filename} (Demo ref)`)}
                    className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold shrink-0 hover:bg-slate-100"
                  >
                    VinaDrive
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Inline AI Assistant */}
        {aiEnabled && (
          <div className="rounded-lg border border-indigo-200/80 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20 p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 mr-1">
                <Sparkles className="w-3.5 h-3.5" /> AI
              </span>
              {([
                ['summarize', lang === 'en' ? 'Summarize' : 'Tóm tắt'],
                ['draft_reply', lang === 'en' ? 'Draft Reply' : 'Gợi ý trả lời'],
                ['extract_actions', lang === 'en' ? 'Action Items' : 'Đầu việc'],
                ['extract_meeting', lang === 'en' ? 'Meeting' : 'Lịch họp'],
                ['translate_en', '→ EN'],
                ['phishing_check', lang === 'en' ? 'Phishing Check' : 'Kiểm rủi ro'],
              ] as const).map(([act, lbl]) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => handleAi(act)}
                  className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 text-[10px] font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                >
                  {lbl}
                </button>
              ))}
            </div>
            {aiResult && (
              <div className="text-[11px] space-y-1 bg-white dark:bg-slate-900 rounded p-2.5 border border-indigo-100 dark:border-indigo-900/70">
                <div className="whitespace-pre-wrap text-slate-800 dark:text-slate-200">{aiResult.text}</div>
                {aiResult.actionItems && (
                  <ul className="list-disc pl-4 space-y-0.5">
                    {aiResult.actionItems.map((it) => <li key={it}>{it}</li>)}
                  </ul>
                )}
                <div className="text-[10px] text-amber-600 dark:text-amber-400">{aiResult.phishingDisclaimer}</div>
              </div>
            )}
          </div>
        )}

        {/* Shared Inbox & Internal Collaboration */}
        {message.sharedInboxId && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2 bg-slate-50/70 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5 text-teal-600" />
                {lang === 'en' ? 'Shared Inbox Collaboration' : 'Cộng tác Hộp thư chung'}
              </span>
              <select
                value={message.sharedStatus || 'open'}
                onChange={(e) => onMutateMessage(message.id, { sharedStatus: e.target.value as MailMessage['sharedStatus'] })}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-0.5 text-[11px]"
              >
                <option value="open">Open</option>
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
              <select
                value={message.assignedToUserId || ''}
                onChange={(e) => onMutateMessage(message.id, { assignedToUserId: e.target.value || undefined })}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-0.5 text-[11px]"
              >
                <option value="">{lang === 'en' ? 'Unassigned' : 'Chưa giao'}</option>
                {users.slice(0, 15).map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              {threadComments.map((c) => (
                <div key={c.id} className="text-[11px] bg-white dark:bg-slate-900 rounded px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-700">
                  <span className="font-bold">{c.authorName}:</span> {c.text}
                </div>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={lang === 'en' ? 'Internal note (@mention)...' : 'Ghi chú nội bộ (@tên)...'}
                className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-[11px]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!commentText.trim()) return;
                  onAddComment(message.threadId, commentText.trim());
                  setCommentText('');
                }}
                className="px-2.5 py-1 rounded bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold"
              >
                {lang === 'en' ? 'Note' : 'Gửi'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
