import React, { useMemo, useState } from 'react';
import {
  Bold,
  CalendarClock,
  Italic,
  List,
  Maximize2,
  Minimize2,
  Paperclip,
  Send,
  Sparkles,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import { getMailText } from '../../mail/mailI18n';
import { runDemoMailAiAssist } from '../../mail/mailEngines';
import {
  renderSafeTemplate,
  splitAndValidateRecipients,
  validateAttachmentSafety,
} from '../../mail/mailSecurity';
import type {
  MailAccount,
  MailAiTone,
  MailContact,
  MailDraft,
  MailLanguage,
  MailSignature,
  MailTemplate,
} from '../../mail/types';

interface MailComposerModalProps {
  open: boolean;
  mode: 'demo' | 'production';
  lang: MailLanguage;
  accounts: MailAccount[];
  contacts: MailContact[];
  signatures: MailSignature[];
  templates: MailTemplate[];
  initialDraft: MailDraft;
  undoDelaySec: number;
  warnExternal: boolean;
  onClose: () => void;
  onSaveDraft: (draft: MailDraft) => void;
  onSend: (payload: {
    accountId: string;
    to: string;
    cc: string;
    bcc: string;
    subject: string;
    bodyText: string;
    threadId?: string;
    scheduledAtMs?: number;
    attachmentNames: string[];
  }) => { ok: boolean; error?: string };
}

export const MailComposerModal: React.FC<MailComposerModalProps> = ({
  open,
  mode,
  lang,
  accounts,
  contacts,
  signatures,
  templates,
  initialDraft,
  undoDelaySec,
  warnExternal,
  onClose,
  onSaveDraft,
  onSend,
}) => {
  const txt = getMailText(lang);
  const [draft, setDraft] = useState<MailDraft>(initialDraft);
  const [showCcBcc, setShowCcBcc] = useState(Boolean(initialDraft.cc || initialDraft.bcc));
  const [fullscreen, setFullscreen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [scheduleVal, setScheduleVal] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [warningConfirmed, setWarningConfirmed] = useState(false);
  const [aiTone, setAiTone] = useState<MailAiTone>('professional');

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === draft.accountId) || accounts[0],
    [accounts, draft.accountId],
  );

  const contactSuggestions = useMemo(() => {
    const token = draft.to.split(',').pop()?.trim().toLowerCase() || '';
    if (!token) return [];
    return contacts
      .filter((c) => `${c.name} ${c.emails[0] || ''}`.toLowerCase().includes(token))
      .slice(0, 5);
  }, [contacts, draft.to]);

  const hasExternalRecipient = useMemo(() => {
    if (!warnExternal || !selectedAccount) return false;
    const ownDomain = selectedAccount.email.split('@')[1]?.toLowerCase() || '';
    const all = [...splitAndValidateRecipients(draft.to).valid, ...splitAndValidateRecipients(draft.cc).valid];
    return all.some((e) => e.split('@')[1]?.toLowerCase() !== ownDomain);
  }, [draft.cc, draft.to, selectedAccount, warnExternal]);

  if (!open) return null;

  const update = (patch: Partial<MailDraft>) => {
    setErrorMsg('');
    setWarningConfirmed(false);
    setDraft((prev) => ({ ...prev, ...patch, updatedAtMs: Date.now() }));
  };

  const applyTemplate = (tpl: MailTemplate) => {
    const rendered = renderSafeTemplate(tpl.bodyText, {
      recipientName: draft.to.split('@')[0] || 'Anh/Chị',
      company: selectedAccount?.workspaceName || 'VinaOffice',
      topic: draft.subject || tpl.name,
      senderName: selectedAccount?.displayName || 'VinaOffice Team',
    });
    update({
      subject: draft.subject || renderSafeTemplate(tpl.subject, { company: selectedAccount?.workspaceName || 'VinaOffice', topic: tpl.name }),
      bodyText: draft.bodyText ? `${draft.bodyText}\n\n${rendered}` : rendered,
    });
  };

  const applySignature = (sig: MailSignature) => {
    const block = `\n\n--\n${sig.fullName}\n${sig.position} | ${sig.company}\n${sig.phone} • ${sig.website}\n${sig.disclaimer}`;
    update({ signatureId: sig.id, bodyText: `${draft.bodyText.trimEnd()}${block}` });
  };

  const handleAttachFiles = (files: FileList | null) => {
    if (!files) return;
    const added: string[] = [];
    for (const file of Array.from(files)) {
      const check = validateAttachmentSafety({ filename: file.name, mimeType: file.type, sizeBytes: file.size });
      if (!check.safe) {
        setErrorMsg(
          lang === 'en'
            ? `Blocked attachment "${file.name}": ${check.reason}`
            : `Đã chặn tệp "${file.name}": ${check.reason}`,
        );
        continue;
      }
      added.push(file.name);
    }
    if (added.length) update({ attachmentNames: [...draft.attachmentNames, ...added] });
  };

  const handleSubmit = (scheduled = false) => {
    const toCheck = splitAndValidateRecipients(draft.to);
    if (!toCheck.valid.length || toCheck.invalid.length > 0) {
      setErrorMsg(lang === 'en' ? 'Please enter valid recipient email addresses.' : 'Vui lòng nhập địa chỉ email người nhận hợp lệ.');
      return;
    }
    if (!draft.subject.trim()) {
      setErrorMsg(lang === 'en' ? 'Subject is required.' : 'Vui lòng nhập tiêu đề thư.');
      return;
    }
    const mentionsAttachment = /(đính kèm|file kèm|attached|attachment)/i.test(`${draft.subject} ${draft.bodyText}`);
    if (mentionsAttachment && draft.attachmentNames.length === 0 && !warningConfirmed) {
      setErrorMsg(txt.warnings.missingAttachment);
      setWarningConfirmed(true);
      return;
    }
    const scheduledAtMs = scheduled && scheduleVal ? Date.parse(scheduleVal) : undefined;
    const res = onSend({
      accountId: selectedAccount?.id || draft.accountId,
      to: draft.to,
      cc: draft.cc,
      bcc: draft.bcc,
      subject: draft.subject,
      bodyText: draft.bodyText,
      threadId: draft.threadId,
      scheduledAtMs,
      attachmentNames: draft.attachmentNames,
    });
    if (!res.ok) {
      setErrorMsg(res.error || 'SEND_FAILED');
      return;
    }
    onClose();
  };

  const runAiWrite = () => {
    const result = runDemoMailAiAssist({
      action: draft.bodyText.trim() ? 'rewrite' : 'draft_reply',
      message: {
        subject: draft.subject || 'Trao đổi công việc',
        bodyText: draft.bodyText || draft.subject || 'Cảm ơn anh/chị đã liên hệ.',
        from: { name: draft.to.split('@')[0] || 'Khách hàng', email: draft.to || 'partner@example.com' },
        attachments: [],
      },
      tone: aiTone,
      lang,
    });
    update({ bodyText: result.text });
  };

  if (minimized) {
    return (
      <div className="fixed bottom-4 right-4 z-[120] w-72 rounded-xl bg-slate-900 text-white border border-slate-700 shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
        <button type="button" onClick={() => setMinimized(false)} className="text-xs font-semibold truncate text-left flex-1">
          {draft.subject || txt.compose}
        </button>
        <button type="button" onClick={() => setMinimized(false)} className="p-1 hover:bg-slate-800 rounded"><Maximize2 className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={onClose} className="p-1 hover:bg-slate-800 rounded"><X className="w-3.5 h-3.5" /></button>
      </div>
    );
  }

  return (
    <div className={`fixed z-[120] ${fullscreen ? 'inset-0 sm:inset-4' : 'inset-0 sm:inset-auto sm:bottom-3 sm:right-4 sm:w-[660px] sm:max-h-[88vh]'} bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 sm:rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden`}>
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900 text-white shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold truncate">{txt.compose}</span>
          {mode === 'demo' && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30 shrink-0">
              DEMO
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={() => setMinimized(true)} className="p-1 rounded hover:bg-slate-800" title="Minimize">
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setFullscreen((v) => !v)} className="p-1 rounded hover:bg-slate-800" title="Fullscreen">
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => { onSaveDraft(draft); onClose(); }} className="p-1 rounded hover:bg-slate-800" title="Close & Save">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sender & Recipients */}
      <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 space-y-1.5 text-xs shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-12 text-slate-500 shrink-0">From</span>
          <select
            value={selectedAccount?.id || ''}
            onChange={(e) => update({ accountId: e.target.value })}
            className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.displayName} &lt;{a.email}&gt;
              </option>
            ))}
          </select>
          <button type="button" onClick={() => setShowCcBcc((v) => !v)} className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
            CC/BCC
          </button>
        </div>

        <div className="relative flex items-center gap-2">
          <span className="w-12 text-slate-500 shrink-0">To</span>
          <input
            type="text"
            value={draft.to}
            onChange={(e) => update({ to: e.target.value })}
            placeholder="name@example.com, team@example.com"
            className="flex-1 bg-transparent border-b border-slate-200 dark:border-slate-700 py-1 text-xs focus:outline-none focus:border-blue-500"
          />
          {contactSuggestions.length > 0 && (
            <div className="absolute left-12 top-full mt-0.5 w-72 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-10 overflow-hidden">
              {contactSuggestions.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    const parts = draft.to.split(',').slice(0, -1).map((s) => s.trim()).filter(Boolean);
                    parts.push(c.emails[0]);
                    update({ to: parts.join(', ') + ', ' });
                  }}
                  className="w-full text-left px-2.5 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-700 text-[11px]"
                >
                  <div className="font-semibold">{c.name}</div>
                  <div className="text-slate-500">{c.emails[0]}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {showCcBcc && (
          <>
            <div className="flex items-center gap-2">
              <span className="w-12 text-slate-500 shrink-0">CC</span>
              <input
                type="text"
                value={draft.cc}
                onChange={(e) => update({ cc: e.target.value })}
                className="flex-1 bg-transparent border-b border-slate-200 dark:border-slate-700 py-1 text-xs focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="w-12 text-slate-500 shrink-0">BCC</span>
              <input
                type="text"
                value={draft.bcc}
                onChange={(e) => update({ bcc: e.target.value })}
                className="flex-1 bg-transparent border-b border-slate-200 dark:border-slate-700 py-1 text-xs focus:outline-none"
              />
            </div>
          </>
        )}

        <div className="flex items-center gap-2">
          <span className="w-12 text-slate-500 shrink-0">Subject</span>
          <input
            type="text"
            value={draft.subject}
            onChange={(e) => update({ subject: e.target.value })}
            placeholder={lang === 'en' ? 'Email subject' : 'Tiêu đề email'}
            className="flex-1 bg-transparent border-b border-slate-200 dark:border-slate-700 py-1 text-xs font-semibold focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* Formatting / Template / Signature / AI Toolbar */}
      <div className="flex flex-wrap items-center gap-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] shrink-0">
        <button type="button" onClick={() => update({ bodyText: `${draft.bodyText}**bold**` })} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700" title="Bold"><Bold className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => update({ bodyText: `${draft.bodyText}_italic_` })} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700" title="Italic"><Italic className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => update({ bodyText: `${draft.bodyText}<u>text</u>` })} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700" title="Underline"><Underline className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => update({ bodyText: `${draft.bodyText}\n- Item 1\n- Item 2` })} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700" title="List"><List className="w-3.5 h-3.5" /></button>

        <select
          defaultValue=""
          onChange={(e) => {
            const tpl = templates.find((t) => t.id === e.target.value);
            if (tpl) applyTemplate(tpl);
            e.target.value = '';
          }}
          className="ml-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 text-[11px] max-w-[140px]"
        >
          <option value="">{lang === 'en' ? 'Template...' : 'Chèn mẫu...'}</option>
          {templates.slice(0, 12).map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>

        <select
          defaultValue=""
          onChange={(e) => {
            const sig = signatures.find((s) => s.id === e.target.value);
            if (sig) applySignature(sig);
            e.target.value = '';
          }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 text-[11px] max-w-[130px]"
        >
          <option value="">{lang === 'en' ? 'Signature...' : 'Chữ ký...'}</option>
          {signatures.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>

        <div className="ml-auto flex items-center gap-1">
          <select
            value={aiTone}
            onChange={(e) => setAiTone(e.target.value as MailAiTone)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 text-[10px]"
          >
            <option value="professional">Professional</option>
            <option value="friendly">Friendly</option>
            <option value="formal">Formal</option>
            <option value="concise">Concise</option>
            <option value="sales">Sales</option>
            <option value="support">Support</option>
            <option value="executive">Executive</option>
          </select>
          <button
            type="button"
            onClick={runAiWrite}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold"
          >
            <Sparkles className="w-3 h-3" /> {txt.actions.aiAssist}
          </button>
        </div>
      </div>

      {/* Warnings */}
      {(hasExternalRecipient || errorMsg || mode === 'demo') && (
        <div className="px-3.5 py-1.5 space-y-1 text-[11px] bg-amber-50/80 dark:bg-amber-950/30 border-b border-amber-200/70 dark:border-amber-800/50 shrink-0">
          {mode === 'demo' && <div className="text-amber-800 dark:text-amber-300 font-medium">{txt.warnings.demoNoDelivery}</div>}
          {hasExternalRecipient && <div className="text-amber-700 dark:text-amber-300">{txt.warnings.externalRecipient}</div>}
          {errorMsg && <div className="text-rose-700 dark:text-rose-300 font-semibold">{errorMsg}</div>}
        </div>
      )}

      {/* Body */}
      <textarea
        value={draft.bodyText}
        onChange={(e) => update({ bodyText: e.target.value })}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleAttachFiles(e.dataTransfer.files);
        }}
        placeholder={lang === 'en' ? 'Write your message or drop files here...' : 'Nhập nội dung email hoặc kéo thả tệp đính kèm vào đây...'}
        className="flex-1 min-h-[180px] p-3.5 bg-white dark:bg-slate-900 text-xs leading-relaxed resize-none focus:outline-none"
      />

      {/* Attachments strip */}
      {draft.attachmentNames.length > 0 && (
        <div className="px-3.5 py-1.5 flex flex-wrap gap-1.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 shrink-0">
          {draft.attachmentNames.map((name, i) => (
            <span key={`${name}_${i}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[11px]">
              <Paperclip className="w-3 h-3" /> {name}
              <button
                type="button"
                onClick={() => update({ attachmentNames: draft.attachmentNames.filter((_, idx) => idx !== i) })}
                className="hover:text-rose-500"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Footer Actions */}
      <div className="px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => handleSubmit(false)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
        >
          <Send className="w-3.5 h-3.5" /> {txt.actions.send}
        </button>

        <div className="inline-flex items-center gap-1">
          <input
            type="datetime-local"
            value={scheduleVal}
            onChange={(e) => setScheduleVal(e.target.value)}
            className="text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-1"
          />
          <button
            type="button"
            disabled={!scheduleVal}
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-40 text-[11px] font-semibold"
          >
            <CalendarClock className="w-3.5 h-3.5" /> {txt.actions.scheduleSend}
          </button>
        </div>

        <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] cursor-pointer">
          <Paperclip className="w-3.5 h-3.5" />
          <input type="file" multiple className="hidden" onChange={(e) => handleAttachFiles(e.target.files)} />
        </label>

        <span className="text-[10px] text-slate-500 hidden sm:inline">
          {undoDelaySec > 0 ? `${txt.actions.undoSend}: ${undoDelaySec}s` : ''}
        </span>

        <button
          type="button"
          onClick={() => onSaveDraft(draft)}
          className="ml-auto text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline"
        >
          {txt.actions.saveDraft}
        </button>
        <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500" title="Discard">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
