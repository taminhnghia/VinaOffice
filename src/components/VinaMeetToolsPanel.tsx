import React, { useState } from 'react';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  HelpCircle,
  ListChecks,
  Lock,
  Plus,
  Send,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import type { MeetAgendaItem, MeetPoll, MeetQaItem } from '../types/meet';

interface VinaMeetToolsPanelProps {
  mode: 'polls' | 'qa' | 'tools';
  isVi: boolean;
  isHostSelf: boolean;
  selfUserId: string;
  selfClientId: string;
  polls: MeetPoll[];
  qaItems: MeetQaItem[];
  agenda: MeetAgendaItem[];
  timerRemainingSec: number;
  timerLabel: string;
  onCreatePoll: (question: string, options: string[]) => void;
  onVotePoll: (pollId: string, optionId: string) => void;
  onClosePoll: (pollId: string, closed: boolean) => void;
  onAddQa: (question: string) => void;
  onUpvoteQa: (qaId: string) => void;
  onToggleQaAnswered: (qaId: string, answered: boolean) => void;
  onAddAgenda: (text: string, minutes: number) => void;
  onToggleAgenda: (id: string) => void;
  onDeleteAgenda: (id: string) => void;
  onSetTimer: (durationSec: number, label: string) => void;
  onAppendNotes: (line: string) => void;
  onNotify?: (msg: string) => void;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VinaMeetToolsPanel: React.FC<VinaMeetToolsPanelProps> = ({
  mode,
  isVi,
  isHostSelf,
  selfUserId,
  selfClientId,
  polls,
  qaItems,
  agenda,
  timerRemainingSec,
  timerLabel,
  onCreatePoll,
  onVotePoll,
  onClosePoll,
  onAddQa,
  onUpvoteQa,
  onToggleQaAnswered,
  onAddAgenda,
  onToggleAgenda,
  onDeleteAgenda,
  onSetTimer,
  onAppendNotes,
  onNotify,
}) => {
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [showPollForm, setShowPollForm] = useState(polls.length === 0);

  const [qaDraft, setQaDraft] = useState('');
  const [agendaDraft, setAgendaDraft] = useState('');
  const [agendaMins, setAgendaMins] = useState(10);
  const [timerName, setTimerName] = useState(isVi ? 'Thảo luận chính' : 'Main topic');

  const handleSubmitPoll = (e: React.FormEvent) => {
    e.preventDefault();
    const q = pollQuestion.trim();
    const opts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!q || opts.length < 2) {
      onNotify?.(isVi ? 'Cần nhập câu hỏi và tối thiểu 2 phương án.' : 'Enter a question and at least 2 options.');
      return;
    }
    onCreatePoll(q, opts);
    setPollQuestion('');
    setPollOptions(['', '']);
    setShowPollForm(false);
  };

  const handleSubmitQa = (e: React.FormEvent) => {
    e.preventDefault();
    const q = qaDraft.trim();
    if (!q) return;
    onAddQa(q);
    setQaDraft('');
  };

  const handleSubmitAgenda = (e: React.FormEvent) => {
    e.preventDefault();
    const t = agendaDraft.trim();
    if (!t) return;
    onAddAgenda(t, agendaMins);
    setAgendaDraft('');
  };

  if (mode === 'polls') {
    return (
      <div className="flex-1 min-h-0 flex flex-col p-3 gap-3 overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-blue-400" />
            {isVi ? 'Bình chọn trực tiếp' : 'Live Polls'}
          </div>
          <button
            type="button"
            onClick={() => setShowPollForm((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold inline-flex items-center gap-1"
          >
            {showPollForm ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
            {showPollForm ? (isVi ? 'Đóng' : 'Close') : isVi ? 'Tạo bình chọn' : 'New poll'}
          </button>
        </div>

        {showPollForm && (
          <form onSubmit={handleSubmitPoll} className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2.5">
            <input
              type="text"
              value={pollQuestion}
              maxLength={220}
              onChange={(e) => setPollQuestion(e.target.value)}
              placeholder={isVi ? 'Nhập câu hỏi bình chọn...' : 'Enter poll question...'}
              className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="space-y-1.5">
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="flex gap-1.5">
                  <input
                    type="text"
                    value={opt}
                    maxLength={120}
                    onChange={(e) =>
                      setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    placeholder={`${isVi ? 'Phương án' : 'Option'} ${idx + 1}`}
                    className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded-lg hover:bg-slate-800 text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              {pollOptions.length < 5 ? (
                <button
                  type="button"
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                  className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {isVi ? 'Thêm phương án' : 'Add option'}
                </button>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                {isVi ? 'Phát bình chọn' : 'Launch'}
              </button>
            </div>
          </form>
        )}

        {polls.length === 0 ? (
          <div className="text-center text-xs text-slate-500 py-8">
            {isVi ? 'Chưa có cuộc bình chọn nào trong phòng họp.' : 'No polls yet.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {polls.map((poll) => {
              const totalVotes = poll.options.reduce((sum, o) => sum + o.voterIds.length, 0);
              const canClose = isHostSelf || poll.creatorClientId === selfClientId;
              return (
                <div key={poll.id} className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white leading-snug">{poll.question}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {poll.createdBy} · {totalVotes} {isVi ? 'lượt chọn' : 'votes'}
                        {poll.closed && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 text-amber-400 font-semibold">
                            <Lock className="w-2.5 h-2.5" /> {isVi ? 'Đã chốt' : 'Closed'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {poll.options.map((opt) => {
                      const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
                      const voted = opt.voterIds.includes(selfUserId);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={poll.closed}
                          onClick={() => onVotePoll(poll.id, opt.id)}
                          className={`w-full relative overflow-hidden rounded-lg border text-left px-2.5 py-2 transition-colors ${
                            voted
                              ? 'border-blue-500 bg-blue-950/40'
                              : 'border-slate-700/80 bg-slate-900 hover:border-slate-600'
                          } ${poll.closed ? 'cursor-default' : ''}`}
                        >
                          <div
                            style={{ width: `${pct}%` }}
                            className={`absolute inset-y-0 left-0 transition-all ${
                              voted ? 'bg-blue-500/25' : 'bg-slate-700/35'
                            }`}
                          />
                          <div className="relative flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-slate-100 flex items-center gap-1.5 min-w-0">
                              {voted && <Check className="w-3 h-3 text-blue-400 shrink-0" />}
                              <span className="truncate">{opt.text}</span>
                            </span>
                            <span className="tabular-nums font-bold text-slate-300 shrink-0">
                              {opt.voterIds.length} ({pct}%)
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const summary = poll.options
                          .map((o) => `${o.text}: ${o.voterIds.length}`)
                          .join(', ');
                        onAppendNotes(`Chốt bình chọn "${poll.question}" → ${summary}`);
                        onNotify?.(isVi ? 'Đã chèn kết quả bình chọn vào Biên bản!' : 'Poll summary added to notes!');
                      }}
                      className="text-[10px] font-semibold text-emerald-400 hover:text-emerald-300"
                    >
                      + {isVi ? 'Đưa vào biên bản' : 'Add to minutes'}
                    </button>
                    {canClose && (
                      <button
                        type="button"
                        onClick={() => onClosePoll(poll.id, !poll.closed)}
                        className="text-[10px] font-semibold text-amber-400 hover:text-amber-300"
                      >
                        {poll.closed ? (isVi ? 'Mở lại' : 'Reopen') : isVi ? 'Chốt kết quả' : 'Close poll'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'qa') {
    const sorted = [...qaItems].sort((a, b) => {
      if (a.answered !== b.answered) return a.answered ? 1 : -1;
      return b.upvoterIds.length - a.upvoterIds.length || b.createdAt - a.createdAt;
    });
    return (
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="px-3 pt-3 pb-2 border-b border-slate-800 flex items-center gap-1.5 text-xs font-bold text-slate-200">
          <HelpCircle className="w-4 h-4 text-amber-400" />
          {isVi ? 'Hỏi & Đáp (Q&A)' : 'Live Q&A'}
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
          {sorted.length === 0 ? (
            <div className="text-center text-xs text-slate-500 py-8">
              {isVi ? 'Chưa có câu hỏi nào. Hãy đặt câu hỏi để mọi người bình chọn!' : 'No questions yet.'}
            </div>
          ) : (
            sorted.map((item) => {
              const upvoted = item.upvoterIds.includes(selfUserId);
              const canMark = isHostSelf || item.authorId === selfUserId;
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-2.5 space-y-1.5 ${
                    item.answered
                      ? 'bg-emerald-950/25 border-emerald-800/50'
                      : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <div className="text-xs text-slate-100 leading-snug whitespace-pre-wrap break-words">
                    {item.question}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span className="truncate">{item.authorName}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpvoteQa(item.id)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold transition-colors ${
                          upvoted
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                        }`}
                      >
                        <ThumbsUp className="w-2.5 h-2.5" />
                        <span className="tabular-nums">{item.upvoterIds.length}</span>
                      </button>
                      {canMark && (
                        <button
                          type="button"
                          onClick={() => onToggleQaAnswered(item.id, !item.answered)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold ${
                            item.answered
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 hover:bg-slate-700 text-emerald-300'
                          }`}
                        >
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          {item.answered ? (isVi ? 'Đã trả lời' : 'Answered') : isVi ? 'Đánh dấu xong' : 'Mark'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <form onSubmit={handleSubmitQa} className="p-2.5 border-t border-slate-800 flex gap-2">
          <input
            type="text"
            value={qaDraft}
            maxLength={320}
            onChange={(e) => setQaDraft(e.target.value)}
            placeholder={isVi ? 'Gửi câu hỏi cho chủ trì...' : 'Ask a question...'}
            className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="p-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white"
            title={isVi ? 'Gửi câu hỏi' : 'Submit question'}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    );
  }

  // mode === 'tools' -> Shared Countdown Timer + Meeting Agenda Checklist
  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
      {/* Shared Countdown Timer */}
      <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-cyan-400" />
            {isVi ? 'Đồng hồ đếm ngược chung' : 'Shared timer'}
          </span>
          {timerRemainingSec > 0 && (
            <button
              type="button"
              onClick={() => onSetTimer(0, '')}
              className="text-[10px] font-bold text-rose-400 hover:text-rose-300"
            >
              {isVi ? 'Dừng' : 'Stop'}
            </button>
          )}
        </div>

        {timerRemainingSec > 0 && (
          <div className="rounded-lg bg-cyan-950/50 border border-cyan-500/40 px-3 py-2 text-center">
            <div className="text-[10px] text-cyan-300 font-semibold truncate">{timerLabel || (isVi ? 'Thảo luận' : 'Timer')}</div>
            <div className="text-2xl font-black tabular-nums text-white tracking-wider">
              {formatClock(timerRemainingSec)}
            </div>
          </div>
        )}

        <input
          type="text"
          value={timerName}
          maxLength={60}
          onChange={(e) => setTimerName(e.target.value)}
          placeholder={isVi ? 'Tên phiên (VD: Báo cáo KD)...' : 'Session label...'}
          className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
        />
        <div className="grid grid-cols-4 gap-1.5">
          {[3, 5, 10, 15].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onSetTimer(m * 60, timerName)}
              className="py-1.5 rounded-lg bg-slate-800 hover:bg-cyan-700 text-white text-[11px] font-bold transition-colors"
            >
              {m}p
            </button>
          ))}
        </div>
      </div>

      {/* Shared Agenda Checklist */}
      <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <ListChecks className="w-4 h-4 text-emerald-400" />
            {isVi ? 'Chương trình họp (Agenda)' : 'Meeting agenda'}
          </span>
          <span className="text-[10px] text-slate-400 tabular-nums">
            {agenda.filter((a) => a.done).length}/{agenda.length}
          </span>
        </div>

        <form onSubmit={handleSubmitAgenda} className="flex gap-1.5">
          <input
            type="text"
            value={agendaDraft}
            maxLength={160}
            onChange={(e) => setAgendaDraft(e.target.value)}
            placeholder={isVi ? 'Thêm đầu mục họp...' : 'Add agenda item...'}
            className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <input
            type="number"
            min={1}
            max={120}
            value={agendaMins}
            onChange={(e) => setAgendaMins(Math.max(1, Math.min(120, Number(e.target.value) || 5)))}
            className="w-12 rounded-lg bg-slate-900 border border-slate-700 px-1.5 py-1.5 text-xs text-center text-white"
            title={isVi ? 'Số phút' : 'Minutes'}
          />
          <button
            type="submit"
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>

        {agenda.length === 0 ? (
          <div className="text-[11px] text-slate-500 text-center py-3">
            {isVi ? 'Thêm các mục cần trao đổi để cả phòng bám sát tiến độ.' : 'No agenda items yet.'}
          </div>
        ) : (
          <div className="space-y-1.5">
            {agenda.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800"
              >
                <button
                  type="button"
                  onClick={() => onToggleAgenda(item.id)}
                  className="flex items-center gap-2 text-left min-w-0 flex-1"
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${item.done ? 'text-emerald-400' : 'text-slate-600'}`}
                  />
                  <span
                    className={`text-xs truncate ${
                      item.done ? 'line-through text-slate-500' : 'text-slate-100 font-medium'
                    }`}
                  >
                    {item.text}
                  </span>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSetTimer(item.minutes * 60, item.text)}
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-cyan-700 text-[10px] font-semibold text-cyan-300 tabular-nums"
                    title={isVi ? 'Bấm giờ mục này' : 'Start timer'}
                  >
                    {item.minutes}p
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAgenda(item.id)}
                    className="p-0.5 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
