import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  BellRing,
  Bot,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FlipHorizontal,
  Hand,
  HelpCircle,
  KanbanSquare,
  LayoutGrid,
  Link2,
  Lock,
  Mail,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  PenTool,
  PhoneOff,
  PictureInPicture2,
  Pin,
  Presentation,
  Radio,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Unlock,
  UserCheck,
  UserMinus,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AppLanguage, OfficeDocument, PptPayload, WordPayload } from '../types';
import type {
  MeetAgendaItem,
  MeetChatMessage,
  MeetParticipant,
  MeetPinnedDoc,
  MeetPoll,
  MeetQaItem,
  MeetReactionEvent,
  MeetRemoteCursor,
  MeetRoomSnapshot,
  MeetScheduledItem,
  MeetVideoEffectConfig,
  MeetWaitingMember,
  MeetWbItem,
} from '../types/meet';
import { MeetCloudRelay } from '../services/meetCloudRelay';
import {
  MeetVideoEffectsProcessor,
  loadSavedVideoEffect,
  saveVideoEffect,
} from '../services/meetVideoEffects';
import { VinaMeetWhiteboard } from './VinaMeetWhiteboard';
import { VinaMeetToolsPanel } from './VinaMeetToolsPanel';
import { VinaMeetEffectsPanel } from './VinaMeetEffectsPanel';
import { appendExternalReminder } from './ScheduleReminderNotesModal';

interface VinaMeetRoomModalProps {
  lang: AppLanguage;
  user: User | null;
  officeDocs: OfficeDocument[];
  initialRoomCode?: string;
  initialRoomTitle?: string;
  autoJoin?: boolean;
  onOpenDoc?: (docId: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
  onCreatePptDoc?: (title: string, payload: PptPayload, folder?: string) => void;
  onOpenVinaTask?: () => void;
  onShareToVinaChat?: (roomCode: string, roomTitle: string, note?: string) => Promise<void> | void;
  onShareToVinaBook?: (roomCode: string, roomTitle: string, summaryText: string) => Promise<void> | void;
  onOpenVinaChat?: () => void;
  onOpenVinaBook?: () => void;
  onRequestSignIn?: () => void;
  onNotify?: (msg: string) => void;
  onClose: () => void;
}

const SCHEDULE_KEY = 'vinaoffice_meet_schedule_v1';
const VINATASK_KEY = 'vinaoffice_vinatask_sprint_v1';
const PEER_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#dc2626'];
const REACTIONS = ['👍', '👏', '❤️', '😂', '🎉', '💡'];

const DEFAULT_ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = (n: number) =>
    Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `VM-${pick(3)}-${pick(3)}`;
}

function formatTimer(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function loadSchedules(): MeetScheduledItem[] {
  try {
    const raw = localStorage.getItem(SCHEDULE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

function parseMinutesFromNotes(text: string): { decisions: string[]; actions: { task: string; owner: string }[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const decisions: string[] = [];
  const actions: { task: string; owner: string }[] = [];

  for (const line of lines) {
    const clean = line.replace(/^[-*•\d.)]+\s*/, '');
    if (/quyết định|chốt|thống nhất|phê duyệt|đồng ý|decision|agreed/i.test(clean)) {
      decisions.push(clean);
    }
    const ownerMatch = clean.match(/^([^:]{2,28}):\s*(.+)$/);
    if (
      /sẽ|cần|phụ trách|gửi|hoàn thành|kiểm thử|bàn giao|deadline|hạn|todo|action/i.test(clean) ||
      ownerMatch
    ) {
      actions.push({
        owner: ownerMatch ? ownerMatch[1].trim() : 'Nhóm họp',
        task: (ownerMatch ? ownerMatch[2].trim() : clean).slice(0, 180),
      });
    }
  }
  return { decisions, actions };
}

interface RemoteVideoTileProps {
  participant: MeetParticipant;
  stream: MediaStream | null;
  connState?: string;
  pinned: boolean;
  isHostSelf: boolean;
  isVi: boolean;
  onPin: () => void;
  onMutePeer: () => void;
  onLowerHandPeer: () => void;
  onKickPeer: () => void;
  onAudioBlocked?: () => void;
}

const RemoteVideoTile: React.FC<RemoteVideoTileProps> = ({
  participant,
  stream,
  connState,
  pinned,
  isHostSelf,
  isVi,
  onPin,
  onMutePeer,
  onLowerHandPeer,
  onKickPeer,
  onAudioBlocked,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [hasLiveVideo, setHasLiveVideo] = useState(false);

  useEffect(() => {
    const vEl = videoRef.current;
    const aEl = audioRef.current;
    if (!stream) {
      setHasLiveVideo(false);
      if (vEl) vEl.srcObject = null;
      if (aEl) aEl.srcObject = null;
      return;
    }

    const vTracks = stream.getVideoTracks().filter((t) => t.readyState !== 'ended');
    setHasLiveVideo(vTracks.length > 0 && vTracks.some((t) => !t.muted));

    const handleTrackState = () => {
      const active = stream.getVideoTracks().filter((t) => t.readyState === 'live' && !t.muted);
      setHasLiveVideo(active.length > 0);
      if (vEl && active.length > 0) {
        vEl.play().catch(() => {});
      }
    };
    vTracks.forEach((t) => {
      t.addEventListener('unmute', handleTrackState);
      t.addEventListener('mute', handleTrackState);
      t.addEventListener('ended', handleTrackState);
    });

    if (vEl) {
      if (vEl.srcObject !== stream) vEl.srcObject = stream;
      vEl.play().catch(() => {});
    }
    if (aEl) {
      if (aEl.srcObject !== stream) aEl.srcObject = stream;
      aEl.play().catch(() => {
        onAudioBlocked?.();
      });
    }

    return () => {
      vTracks.forEach((t) => {
        t.removeEventListener('unmute', handleTrackState);
        t.removeEventListener('mute', handleTrackState);
        t.removeEventListener('ended', handleTrackState);
      });
    };
  }, [stream, onAudioBlocked]);

  const showVideo = Boolean(stream && hasLiveVideo && (!participant.camOff || participant.screenSharing));

  return (
    <div
      className={`relative w-full h-full rounded-2xl overflow-hidden bg-slate-800 border transition-all group ${
        participant.handRaised
          ? 'border-amber-400 ring-2 ring-amber-400/50'
          : pinned
          ? 'border-blue-500 ring-2 ring-blue-500/40'
          : 'border-slate-700/80'
      } flex items-center justify-center min-h-[180px]`}
    >
      <audio ref={audioRef} autoPlay playsInline />
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        onLoadedMetadata={(e) => {
          e.currentTarget.play().catch(() => {});
        }}
        className={`w-full h-full ${participant.screenSharing ? 'object-contain object-center bg-slate-950' : 'object-cover object-center'} ${
          showVideo ? 'block' : 'hidden'
        }`}
      />
      {!showVideo && (
        <div className="flex flex-col items-center gap-2 p-4">
          {participant.avatar ? (
            <img
              src={participant.avatar}
              alt={participant.name}
              className="w-16 h-16 rounded-full object-cover ring-2 ring-white/20"
            />
          ) : (
            <div
              style={{ backgroundColor: participant.color }}
              className="w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-extrabold shadow-inner"
            >
              {participant.name.charAt(0).toUpperCase()}
            </div>
          )}
          <span className="text-xs font-semibold text-slate-300">{participant.name}</span>
        </div>
      )}

      {/* Top badges */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5">
          {participant.handRaised && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold shadow">
              <Hand className="w-3 h-3" /> {isVi ? 'Giơ tay' : 'Raised'}
            </span>
          )}
          {participant.screenSharing && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold shadow">
              <MonitorUp className="w-3 h-3" /> {isVi ? 'Màn hình' : 'Screen'}
            </span>
          )}
          {connState === 'connecting' || connState === 'new' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/80 text-slate-300 text-[10px] font-semibold">
              {isVi ? 'Đang kết nối...' : 'Connecting...'}
            </span>
          ) : connState === 'failed' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[10px] font-bold">
              {isVi ? 'Mạng yếu/Lỗi video' : 'Connection lost'}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto">
          <button
            type="button"
            onClick={onPin}
            className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-blue-600 text-white"
            title={isVi ? 'Ghim lên màn hình chính' : 'Pin tile'}
          >
            <Pin className="w-3.5 h-3.5" />
          </button>
          {isHostSelf && participant.handRaised && (
            <button
              type="button"
              onClick={onLowerHandPeer}
              className="p-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white"
              title={isVi ? 'Hạ tay thành viên' : 'Lower hand'}
            >
              <Hand className="w-3.5 h-3.5" />
            </button>
          )}
          {isHostSelf && !participant.isHost && (
            <>
              <button
                type="button"
                onClick={onMutePeer}
                className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-amber-600 text-white"
                title={isVi ? 'Tắt mic thành viên' : 'Mute participant'}
              >
                <VolumeX className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onKickPeer}
                className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-rose-600 text-white"
                title={isVi ? 'Mời rời phòng' : 'Remove participant'}
              >
                <UserMinus className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bottom name pill */}
      <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/75 backdrop-blur-sm text-white text-[11px] font-semibold max-w-[88%]">
        {participant.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
        {participant.micMuted ? (
          <MicOff className="w-3 h-3 text-rose-400 shrink-0" />
        ) : (
          <Mic className="w-3 h-3 text-emerald-400 shrink-0" />
        )}
        <span className="truncate">{participant.name}</span>
      </div>
    </div>
  );
};

export const VinaMeetRoomModal: React.FC<VinaMeetRoomModalProps> = ({
  lang,
  user,
  officeDocs,
  initialRoomCode,
  initialRoomTitle,
  autoJoin = false,
  onOpenDoc,
  onCreateWordDoc,
  onCreatePptDoc,
  onOpenVinaTask,
  onShareToVinaChat,
  onShareToVinaBook,
  onOpenVinaChat,
  onOpenVinaBook,
  onRequestSignIn,
  onNotify,
  onClose,
}) => {
  const isVi = lang !== 'en';
  const defaultName = user?.displayName || user?.email?.split('@')[0] || (isVi ? 'Thành viên' : 'Member');

  const [phase, setPhase] = useState<'lobby' | 'waiting' | 'in_room'>('lobby');
  const [roomCode, setRoomCode] = useState<string>(() => (initialRoomCode || generateRoomCode()).toUpperCase());
  const [roomTitle, setRoomTitle] = useState<string>(
    () => initialRoomTitle || (isVi ? 'Họp nhóm trực tuyến' : 'Team Meeting')
  );
  const [displayName, setDisplayName] = useState<string>(defaultName);
  const [lobbyError, setLobbyError] = useState<string>('');
  const [mediaError, setMediaError] = useState<string>('');
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [sharingBusy, setSharingBusy] = useState<'chat' | 'book' | null>(null);
  const [joining, setJoining] = useState(false);
  const [transportMode, setTransportMode] = useState<'ws' | 'cloud' | 'local'>('ws');
  const [shareFeedback, setShareFeedback] = useState<{
    kind: 'success' | 'error' | 'warn';
    text: string;
    action?: 'open_chat' | 'open_book' | 'sign_in';
  } | null>(null);

  // Scheduling state
  const [schedules, setSchedules] = useState<MeetScheduledItem[]>(() => loadSchedules());
  const [schedTitle, setSchedTitle] = useState('');
  const [schedTime, setSchedTime] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    d.setMinutes(0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [schedAttendees, setSchedAttendees] = useState('');
  const [schedRemindMin, setSchedRemindMin] = useState<number>(10);
  const [schedAddReminder, setSchedAddReminder] = useState<boolean>(true);
  const [schedAutoChat, setSchedAutoChat] = useState<boolean>(true);
  const [schedAutoBook, setSchedAutoBook] = useState<boolean>(false);
  const [schedBusy, setSchedBusy] = useState<boolean>(false);

  // Media state
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [hasVideoTrack, setHasVideoTrack] = useState(false);
  const [hasAudioTrack, setHasAudioTrack] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [hasTurnServer, setHasTurnServer] = useState(false);
  const [mirrorCam, setMirrorCam] = useState(true);
  const [camFilter, setCamFilter] = useState<'normal' | 'soft' | 'studio'>('normal');
  const [videoEffect, setVideoEffect] = useState<MeetVideoEffectConfig>(() => loadSavedVideoEffect());
  const [effectAiStatus, setEffectAiStatus] = useState<'idle' | 'loading_ai' | 'ai_ready' | 'fallback'>('idle');
  const [showEffectsPanel, setShowEffectsPanel] = useState(false);

  // Room state
  const [selfClientId, setSelfClientId] = useState<string>(() => `mc_${Math.random().toString(36).slice(2, 9)}`);
  const [hostClientId, setHostClientId] = useState<string>('');
  const [roomLocked, setRoomLocked] = useState(false);
  const [waitingEnabled, setWaitingEnabled] = useState(false);
  const [participants, setParticipants] = useState<MeetParticipant[]>([]);
  const [waitingList, setWaitingList] = useState<MeetWaitingMember[]>([]);
  const [chatMessages, setChatMessages] = useState<MeetChatMessage[]>([]);
  const [pinnedChatId, setPinnedChatId] = useState<string | null>(null);
  const [polls, setPolls] = useState<MeetPoll[]>([]);
  const [qaItems, setQaItems] = useState<MeetQaItem[]>([]);
  const [agenda, setAgenda] = useState<MeetAgendaItem[]>([]);
  const [timerEndsAt, setTimerEndsAt] = useState<number | null>(null);
  const [timerLabel, setTimerLabel] = useState('');
  const [timerRemainingSec, setTimerRemainingSec] = useState(0);
  const [unreadChat, setUnreadChat] = useState(0);
  const [chatDraft, setChatDraft] = useState('');
  const [wbItems, setWbItems] = useState<MeetWbItem[]>([]);
  const [wbCursors, setWbCursors] = useState<Record<string, MeetRemoteCursor>>({});
  const [reactions, setReactions] = useState<MeetReactionEvent[]>([]);
  const [sharedNotes, setSharedNotes] = useState('');
  const [pinnedDoc, setPinnedDoc] = useState<MeetPinnedDoc | null>(null);
  const [pinnedPeerId, setPinnedPeerId] = useState<string | null>(null);
  const [videoLayout, setVideoLayout] = useState<'grid' | 'spotlight'>('grid');

  // UI view state
  const [stageMode, setStageMode] = useState<'grid' | 'whiteboard' | 'doc_split'>('grid');
  const [sideTab, setSideTab] = useState<'chat' | 'people' | 'polls' | 'qa' | 'tools' | 'notes' | null>(null);
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [showDocPicker, setShowDocPicker] = useState(false);
  const [miniMode, setMiniMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Recording state
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);

  // Peer remote streams & connection states
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [peerConnStates, setPeerConnStates] = useState<Record<string, string>>({});

  // Refs
  const wsRef = useRef<WebSocket | null>(null);
  const iceConfigRef = useRef<RTCConfiguration>(DEFAULT_ICE_CONFIG);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteTracksRef = useRef<Map<string, MediaStreamTrack[]>>(new Map());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());
  const prevRaisedCountRef = useRef<number>(0);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const processedStreamRef = useRef<MediaStream | null>(null);
  const effectsProcessorRef = useRef<MeetVideoEffectsProcessor | null>(null);
  const videoEffectRef = useRef<MeetVideoEffectConfig>(videoEffect);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStreamsRef = useRef<MediaStream[]>([]);
  const selfClientIdRef = useRef<string>(selfClientId);
  const micMutedRef = useRef<boolean>(micMuted);
  const camOffRef = useRef<boolean>(camOff);
  const sideTabRef = useRef(sideTab);
  const notesTimerRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const wsOpenTimeoutRef = useRef<number | null>(null);
  const cloudRelayRef = useRef<MeetCloudRelay | null>(null);
  const transportModeRef = useRef<'ws' | 'cloud' | 'local'>('ws');
  const aliveRef = useRef(true);
  const phaseRef = useRef(phase);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const myColorRef = useRef(PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)]);
  const autoJoinedRef = useRef(false);

  useEffect(() => {
    videoEffectRef.current = videoEffect;
  }, [videoEffect]);

  useEffect(() => {
    selfClientIdRef.current = selfClientId;
  }, [selfClientId]);
  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);
  useEffect(() => {
    camOffRef.current = camOff;
  }, [camOff]);
  useEffect(() => {
    sideTabRef.current = sideTab;
    if (sideTab === 'chat') setUnreadChat(0);
  }, [sideTab]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Fetch ICE/TURN server configuration once from backend
  useEffect(() => {
    fetch('/api/meet/ice-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.iceServers && Array.isArray(data.iceServers)) {
          iceConfigRef.current = { iceServers: data.iceServers };
          setHasTurnServer(Boolean(data.hasTurn));
        }
      })
      .catch(() => {
        // Fallback silently to default public STUN
      });
  }, []);

  const isEmbeddedFrame = useMemo(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }, []);

  const describeMediaError = useCallback(
    (err: unknown): string => {
      const name = (err as { name?: string })?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        if (isEmbeddedFrame) {
          return isVi
            ? 'Khung xem trước hiện tại đang chặn quyền Camera/Micro. Nhấn "Mở tab mới" để cấp quyền trực tiếp rồi thử lại.'
            : 'The embedded preview frame is blocking Camera/Mic. Click "Open in new tab" to grant permission.';
        }
        return isVi
          ? 'Trình duyệt chưa cấp quyền Camera/Micro. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ → Cho phép Camera rồi nhấn Thử lại.'
          : 'Camera/Microphone permission denied. Allow access in browser settings and retry.';
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return isVi
          ? 'Không tìm thấy thiết bị Camera hoặc Micro trên máy này.'
          : 'No camera or microphone device found.';
      }
      if (name === 'NotReadableError' || name === 'TrackStartError') {
        return isVi
          ? 'Camera đang được dùng bởi ứng dụng khác. Hãy đóng ứng dụng đó rồi nhấn Thử lại.'
          : 'Camera is busy in another application.';
      }
      if (name === 'OverconstrainedError') {
        return isVi
          ? 'Camera không hỗ trợ độ phân giải yêu cầu. Đang thử cấu hình mặc định — hãy nhấn Thử lại.'
          : 'Camera does not support requested resolution. Please retry.';
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        return isVi
          ? 'Trình duyệt/khung hiện tại không cho phép truy cập Camera. Hãy mở ứng dụng ở tab trình duyệt riêng (HTTPS).'
          : 'Camera API unavailable in this frame. Open in a standalone HTTPS tab.';
      }
      return isVi ? 'Không thể khởi động Camera. Vui lòng kiểm tra thiết bị và quyền truy cập.' : 'Unable to start camera.';
    },
    [isEmbeddedFrame, isVi]
  );

  const attachVideoElement = useCallback((el: HTMLVideoElement | null, stream: MediaStream | null) => {
    if (!el) return;
    if (!stream) {
      el.srcObject = null;
      return;
    }
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = true;
    el.play().catch(() => {});
  }, []);

  const requestVideoWithFallback = useCallback(async (withAudio: boolean): Promise<MediaStream> => {
    const audioConstraint = withAudio
      ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      : false;
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: audioConstraint,
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      });
    } catch (firstErr) {
      const n = (firstErr as { name?: string })?.name || '';
      if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError' || n === 'NotFoundError') {
        throw firstErr;
      }
      // Retry with unconstrained default camera settings for maximum hardware compatibility
      return await navigator.mediaDevices.getUserMedia({
        audio: withAudio ? true : false,
        video: true,
      });
    }
  }, []);

  // Acquire local media for pre-join lobby preview with full diagnostics
  const ensureLocalMedia = useCallback(
    async (forceRetryVideo = false) => {
      if (localStreamRef.current && !forceRetryVideo) {
        effectsProcessorRef.current?.setRawStream(localStreamRef.current);
        const displayStream =
          videoEffectRef.current.mode !== 'none' && processedStreamRef.current
            ? processedStreamRef.current
            : localStreamRef.current;
        attachVideoElement(previewVideoRef.current, displayStream);
        attachVideoElement(localVideoRef.current, displayStream);
        setHasVideoTrack(localStreamRef.current.getVideoTracks().some((t) => t.readyState === 'live'));
        setHasAudioTrack(localStreamRef.current.getAudioTracks().some((t) => t.readyState === 'live'));
        return localStreamRef.current;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError(describeMediaError(new Error('unavailable')));
        setCamOff(videoEffectRef.current.mode === 'avatar_robot' ? false : true);
        setMicMuted(true);
        setHasVideoTrack(false);
        setHasAudioTrack(false);
        return null;
      }
      setMediaError('');
      try {
        const stream = await requestVideoWithFallback(true);
        if (localStreamRef.current && forceRetryVideo) {
          localStreamRef.current.getTracks().forEach((t) => t.stop());
        }
        localStreamRef.current = stream;
        effectsProcessorRef.current?.setRawStream(stream);
        setHasVideoTrack(stream.getVideoTracks().some((t) => t.readyState === 'live'));
        setHasAudioTrack(stream.getAudioTracks().some((t) => t.readyState === 'live'));
        setCamOff(false);
        setMicMuted(false);
        const displayStream =
          videoEffectRef.current.mode !== 'none' && processedStreamRef.current
            ? processedStreamRef.current
            : stream;
        attachVideoElement(previewVideoRef.current, displayStream);
        attachVideoElement(localVideoRef.current, displayStream);
        return stream;
      } catch (err) {
        setMediaError(describeMediaError(err));
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
            video: false,
          });
          localStreamRef.current = audioOnly;
          setHasVideoTrack(false);
          setHasAudioTrack(audioOnly.getAudioTracks().length > 0);
          setCamOff(videoEffectRef.current.mode === 'avatar_robot' ? false : true);
          return audioOnly;
        } catch {
          setHasVideoTrack(false);
          setHasAudioTrack(false);
          setCamOff(true);
          setMicMuted(true);
          return null;
        }
      }
    },
    [attachVideoElement, describeMediaError, requestVideoWithFallback]
  );

  // Subtle Web Audio chime when someone raises a hand
  const playHandChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
      window.setTimeout(() => ctx.close().catch(() => {}), 380);
    } catch {
      // Ignore audio restriction errors
    }
  }, []);

  useEffect(() => {
    let audioCtx: AudioContext | null = null;
    let rafId = 0;
    let active = true;

    void ensureLocalMedia().then((stream) => {
      if (!active || !stream || stream.getAudioTracks().length === 0) return;
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        audioCtx = new AudioCtx();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        const src = audioCtx.createMediaStreamSource(stream);
        src.connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!active) return;
          analyser.getByteFrequencyData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i];
          const avg = sum / buf.length;
          const lvl = micMutedRef.current ? 0 : Math.min(100, Math.round(avg * 2.2));
          setAudioLevel(lvl);
          effectsProcessorRef.current?.setAudioLevel(lvl);
          rafId = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        // Ignore AudioContext restriction errors
      }
    });

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      audioCtx?.close().catch(() => {});
    };
  }, [ensureLocalMedia]);

  // Helper returning current non-screen local stream (processed effect stream if active, else raw camera)
  const getEffectiveLocalVideoStream = useCallback((): MediaStream | null => {
    if (videoEffectRef.current.mode !== 'none' && processedStreamRef.current) {
      return processedStreamRef.current;
    }
    return localStreamRef.current;
  }, []);

  // Attach local stream whenever video element mounts or layout switches
  useEffect(() => {
    const camOrEffect = getEffectiveLocalVideoStream();
    const stream = screenSharing && screenStreamRef.current ? screenStreamRef.current : camOrEffect;
    if (camOrEffect) {
      attachVideoElement(previewVideoRef.current, camOrEffect);
    }
    if (stream) {
      attachVideoElement(localVideoRef.current, stream);
    }
  }, [
    phase,
    stageMode,
    screenSharing,
    miniMode,
    camOff,
    hasVideoTrack,
    videoLayout,
    videoEffect.mode,
    attachVideoElement,
    getEffectiveLocalVideoStream,
  ]);

  // Synced countdown timer ticker
  useEffect(() => {
    if (!timerEndsAt) {
      setTimerRemainingSec(0);
      return;
    }
    const update = () => {
      const left = Math.max(0, Math.ceil((timerEndsAt - Date.now()) / 1000));
      setTimerRemainingSec(left);
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [timerEndsAt]);

  // Play chime when count of raised hands increases
  useEffect(() => {
    const count = participants.filter((p) => p.handRaised).length;
    if (phase === 'in_room' && count > prevRaisedCountRef.current) {
      playHandChime();
    }
    prevRaisedCountRef.current = count;
  }, [participants, phase, playHandChime]);

  // Meeting elapsed timer
  useEffect(() => {
    if (phase !== 'in_room') return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  // Recording elapsed timer
  useEffect(() => {
    if (!recording) {
      setRecordSec(0);
      return;
    }
    const t = window.setInterval(() => setRecordSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [recording]);

  // Auto scroll chat
  useEffect(() => {
    if (sideTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, sideTab]);

  // Persist schedules
  useEffect(() => {
    try {
      localStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedules));
    } catch {
      // ignore storage errors
    }
  }, [schedules]);

  // Unified message sender: WebSocket -> Firestore Cloud Relay -> Local In-Memory
  const sendWs = useCallback(
    (payload: Record<string, unknown>) => {
      const mode = transportModeRef.current;
      if (mode === 'ws') {
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(payload));
          return;
        }
      }
      if (mode === 'cloud' && cloudRelayRef.current) {
        cloudRelayRef.current.send(payload);
        return;
      }
      // Local studio fallback (so every meeting tool works seamlessly even offline or without WS)
      const type = String(payload.type || '');
      if (type === 'meet:media_state') {
        setParticipants((prev) =>
          prev.map((p) =>
            p.clientId === selfClientIdRef.current
              ? {
                  ...p,
                  micMuted: typeof payload.micMuted === 'boolean' ? payload.micMuted : p.micMuted,
                  camOff: typeof payload.camOff === 'boolean' ? payload.camOff : p.camOff,
                  screenSharing:
                    typeof payload.screenSharing === 'boolean' ? payload.screenSharing : p.screenSharing,
                  handRaised: typeof payload.handRaised === 'boolean' ? payload.handRaised : p.handRaised,
                  handRaisedAt:
                    typeof payload.handRaised === 'boolean'
                      ? payload.handRaised
                        ? Date.now()
                        : undefined
                      : p.handRaisedAt,
                }
              : p
          )
        );
      } else if (type === 'meet:chat') {
        const text = String(payload.text || '').trim().slice(0, 2000);
        if (!text) return;
        const msg: MeetChatMessage = {
          id: `lm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: selfClientIdRef.current,
          senderName: displayName.trim() || defaultName,
          senderColor: myColorRef.current,
          text,
          timestamp: Date.now(),
        };
        setChatMessages((prev) => [...prev, msg]);
      } else if (type === 'meet:chat_pin') {
        setPinnedChatId(payload.messageId ? String(payload.messageId) : null);
      } else if (type === 'meet:reaction') {
        const rx: MeetReactionEvent = {
          id: `rx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          senderName: displayName.trim() || defaultName,
          emoji: String(payload.emoji || '👍'),
          timestamp: Date.now(),
        };
        setReactions((prev) => [...prev.slice(-14), rx]);
        window.setTimeout(() => setReactions((prev) => prev.filter((item) => item.id !== rx.id)), 2600);
      } else if (type === 'meet:wb_add' && payload.item) {
        const item = payload.item as MeetWbItem;
        setWbItems((prev) => (prev.some((x) => x.id === item.id) ? prev : [...prev, item]));
      } else if (type === 'meet:wb_update' && payload.item) {
        const item = payload.item as MeetWbItem;
        setWbItems((prev) => [...prev.filter((x) => x.id !== item.id), item]);
      } else if (type === 'meet:wb_delete' && payload.id) {
        setWbItems((prev) => prev.filter((x) => x.id !== payload.id));
      } else if (type === 'meet:wb_clear') {
        setWbItems([]);
      } else if (type === 'meet:pin_doc') {
        setPinnedDoc((payload.doc as MeetPinnedDoc | null) || null);
      } else if (type === 'meet:poll_create') {
        const question = String(payload.question || '').trim().slice(0, 200);
        const options = (Array.isArray(payload.options) ? payload.options : [])
          .map((t, i) => ({ id: `opt_${i}_${Date.now()}`, text: String(t || '').trim(), voterIds: [] as string[] }))
          .filter((o) => o.text.length > 0)
          .slice(0, 5);
        if (question && options.length >= 2) {
          const poll: MeetPoll = {
            id: `poll_${Date.now()}`,
            question,
            createdBy: displayName.trim() || defaultName,
            creatorClientId: selfClientIdRef.current,
            createdAt: Date.now(),
            closed: false,
            options,
          };
          setPolls((prev) => [poll, ...prev]);
        }
      } else if (type === 'meet:poll_vote') {
        setPolls((prev) =>
          prev.map((poll) =>
            poll.id !== payload.pollId || poll.closed
              ? poll
              : {
                  ...poll,
                  options: poll.options.map((opt) => {
                    const cleaned = opt.voterIds.filter((id) => id !== selfClientIdRef.current);
                    return opt.id === payload.optionId
                      ? { ...opt, voterIds: [...cleaned, selfClientIdRef.current] }
                      : { ...opt, voterIds: cleaned };
                  }),
                }
          )
        );
      } else if (type === 'meet:poll_close') {
        setPolls((prev) =>
          prev.map((poll) => (poll.id === payload.pollId ? { ...poll, closed: Boolean(payload.closed) } : poll))
        );
      } else if (type === 'meet:qa_add') {
        const question = String(payload.question || payload.text || '').trim().slice(0, 400);
        if (!question) return;
        setQaItems((prev) => [
          {
            id: `qa_${Date.now()}`,
            question,
            authorId: selfClientIdRef.current,
            authorName: displayName.trim() || defaultName,
            createdAt: Date.now(),
            upvoterIds: [selfClientIdRef.current],
            answered: false,
          },
          ...prev,
        ]);
      } else if (type === 'meet:qa_upvote') {
        setQaItems((prev) =>
          prev.map((it) => {
            if (it.id !== payload.qaId) return it;
            const has = it.upvoterIds.includes(selfClientIdRef.current);
            return {
              ...it,
              upvoterIds: has
                ? it.upvoterIds.filter((id) => id !== selfClientIdRef.current)
                : [...it.upvoterIds, selfClientIdRef.current],
            };
          })
        );
      } else if (type === 'meet:qa_answer') {
        setQaItems((prev) =>
          prev.map((it) => (it.id === payload.qaId ? { ...it, answered: Boolean(payload.answered) } : it))
        );
      } else if (type === 'meet:agenda_add') {
        const text = String(payload.text || payload.title || '').trim().slice(0, 140);
        if (!text) return;
        setAgenda((prev) => [
          ...prev,
          { id: `ag_${Date.now()}`, text, minutes: Math.max(1, Number(payload.minutes) || 5), done: false },
        ]);
      } else if (type === 'meet:agenda_toggle') {
        setAgenda((prev) => prev.map((a) => (a.id === payload.id ? { ...a, done: !a.done } : a)));
      } else if (type === 'meet:agenda_delete') {
        setAgenda((prev) => prev.filter((a) => a.id !== payload.id));
      } else if (type === 'meet:timer_set') {
        const sec = Number(payload.durationSec) || 0;
        setTimerEndsAt(sec > 0 ? Date.now() + sec * 1000 : null);
        setTimerLabel(sec > 0 ? String(payload.label || 'Đếm ngược') : '');
      }
    },
    [defaultName, displayName]
  );

  const closePeerConnection = useCallback((clientId: string) => {
    const pc = pcsRef.current.get(clientId);
    if (pc) {
      try {
        pc.close();
      } catch {
        // ignore
      }
      pcsRef.current.delete(clientId);
    }
    remoteTracksRef.current.delete(clientId);
    pendingCandidatesRef.current.delete(clientId);
    makingOfferRef.current.delete(clientId);
    setPeerConnStates((prev) => {
      if (!(clientId in prev)) return prev;
      const next = { ...prev };
      delete next[clientId];
      return next;
    });
    setRemoteStreams((prev) => {
      if (!(clientId in prev)) return prev;
      const next = { ...prev };
      delete next[clientId];
      return next;
    });
  }, []);

  const renegotiatePeer = useCallback(
    async (targetClientId: string, pc: RTCPeerConnection) => {
      if (pc.signalingState === 'closed' || makingOfferRef.current.get(targetClientId)) return;
      try {
        makingOfferRef.current.set(targetClientId, true);
        const offer = await pc.createOffer();
        if (pc.signalingState !== 'stable') return;
        await pc.setLocalDescription(offer);
        sendWs({
          type: 'meet:signal',
          targetClientId,
          signalKind: 'offer',
          data: pc.localDescription,
        });
      } catch {
        // ignore offer race
      } finally {
        makingOfferRef.current.set(targetClientId, false);
      }
    },
    [sendWs]
  );

  const flushPendingIce = useCallback(async (targetClientId: string, pc: RTCPeerConnection) => {
    const queue = pendingCandidatesRef.current.get(targetClientId);
    if (!queue || queue.length === 0) return;
    pendingCandidatesRef.current.delete(targetClientId);
    for (const cand of queue) {
      await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
    }
  }, []);

  const createPeerConnection = useCallback(
    (targetClientId: string, initiator: boolean) => {
      if (targetClientId === selfClientIdRef.current) return null;
      const existing = pcsRef.current.get(targetClientId);
      if (existing && existing.connectionState !== 'closed' && existing.connectionState !== 'failed') {
        return existing;
      }
      if (existing) {
        try {
          existing.close();
        } catch {
          // ignore
        }
      }

      const pc = new RTCPeerConnection(iceConfigRef.current);
      pcsRef.current.set(targetClientId, pc);
      setPeerConnStates((prev) => ({ ...prev, [targetClientId]: 'connecting' }));

      // Attach local audio + active video (screen share if active, else processed effect / robot / cam)
      const audioTrack = localStreamRef.current?.getAudioTracks()[0];
      if (audioTrack && localStreamRef.current) {
        pc.addTrack(audioTrack, localStreamRef.current);
      }
      const effStream =
        videoEffectRef.current.mode !== 'none' && processedStreamRef.current
          ? processedStreamRef.current
          : localStreamRef.current;
      const effVideoTrack = effStream?.getVideoTracks().find((t) => t.readyState === 'live') || null;
      const screenTrack = screenStreamRef.current?.getVideoTracks()[0] || null;
      const videoTrack = screenTrack || effVideoTrack;
      if (videoTrack) {
        const streamForTrack = screenTrack ? screenStreamRef.current! : effStream!;
        pc.addTrack(videoTrack, streamForTrack);
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendWs({
            type: 'meet:signal',
            targetClientId,
            signalKind: 'ice',
            data: e.candidate,
          });
        }
      };

      pc.ontrack = (e) => {
        // Always assemble a brand-new MediaStream from accumulated tracks so video appearing after audio re-renders immediately
        const prevTracks = (remoteTracksRef.current.get(targetClientId) || []).filter(
          (t) => t.readyState !== 'ended' && t.id !== e.track.id
        );
        const nextTracks = [...prevTracks, e.track];
        remoteTracksRef.current.set(targetClientId, nextTracks);
        const freshStream = new MediaStream(nextTracks);
        setRemoteStreams((prev) => ({ ...prev, [targetClientId]: freshStream }));

        e.track.onended = () => {
          const alive = (remoteTracksRef.current.get(targetClientId) || []).filter(
            (t) => t.id !== e.track.id && t.readyState !== 'ended'
          );
          remoteTracksRef.current.set(targetClientId, alive);
          setRemoteStreams((prev) => ({ ...prev, [targetClientId]: new MediaStream(alive) }));
        };
      };

      pc.onconnectionstatechange = () => {
        const st = pc.connectionState;
        setPeerConnStates((prev) => ({ ...prev, [targetClientId]: st }));
        if (st === 'failed') {
          pc.restartIce?.();
        }
      };

      if (initiator) {
        void renegotiatePeer(targetClientId, pc);
      }

      return pc;
    },
    [renegotiatePeer, sendWs]
  );

  const stopRecording = useCallback(() => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      mr.stop();
    }
    mediaRecorderRef.current = null;
    recStreamsRef.current.forEach((s) => {
      if (s !== localStreamRef.current && s !== screenStreamRef.current) {
        s.getTracks().forEach((t) => t.stop());
      }
    });
    recStreamsRef.current = [];
    setRecording(false);
  }, []);

  const cleanupConnection = useCallback(
    (notifyLeave: boolean) => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsOpenTimeoutRef.current) {
        window.clearTimeout(wsOpenTimeoutRef.current);
        wsOpenTimeoutRef.current = null;
      }
      if (notifyLeave) {
        sendWs({ type: 'meet:leave' });
      }
      if (cloudRelayRef.current) {
        cloudRelayRef.current.dispose(notifyLeave);
        cloudRelayRef.current = null;
      }
      pcsRef.current.forEach((pc) => {
        try {
          pc.close();
        } catch {
          // ignore
        }
      });
      pcsRef.current.clear();
      remoteTracksRef.current.clear();
      pendingCandidatesRef.current.clear();
      makingOfferRef.current.clear();
      setPeerConnStates({});
      setRemoteStreams({});
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    },
    [sendWs]
  );

  // Full cleanup on unmount
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      stopRecording();
      cleanupConnection(true);
      effectsProcessorRef.current?.destroy();
      effectsProcessorRef.current = null;
      processedStreamRef.current = null;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    };
  }, [cleanupConnection, stopRecording]);

  // Apply room snapshot idempotently
  const applySnapshot = useCallback((snapshot: MeetRoomSnapshot, assignedSelfId: string) => {
    setSelfClientId(assignedSelfId);
    selfClientIdRef.current = assignedSelfId;
    setRoomTitle(snapshot.title);
    setHostClientId(snapshot.hostClientId);
    setRoomLocked(snapshot.locked);
    setWaitingEnabled(snapshot.waitingRoomEnabled);
    setParticipants(snapshot.participants);
    setWaitingList(snapshot.waiting || []);
    setChatMessages(snapshot.chat || []);
    setPinnedChatId(snapshot.pinnedChatId || null);
    setPolls(snapshot.polls || []);
    setQaItems(snapshot.qa || []);
    setAgenda(snapshot.agenda || []);
    setTimerEndsAt(snapshot.timerEndsAt || null);
    setTimerLabel(snapshot.timerLabel || '');
    setWbItems(snapshot.whiteboard || []);
    setSharedNotes(snapshot.notes || '');
    setPinnedDoc(snapshot.pinnedDoc || null);
    const me = snapshot.participants.find((p) => p.clientId === assignedSelfId);
    if (me) setHandRaised(me.handRaised);
    setPhase('in_room');
    setLobbyError('');
  }, []);

  const connectAndJoinRoom = useCallback(
    async (targetCode: string, targetTitle: string) => {
      const normalized = targetCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
      if (normalized.length < 3) {
        setLobbyError(isVi ? 'Mã phòng tối thiểu 3 ký tự (VD: VM-ABC-123).' : 'Room code must be at least 3 characters.');
        return;
      }
      const cleanTitle = targetTitle.trim() || `Phòng họp ${normalized}`;
      setLobbyError('');
      setJoining(true);
      setRoomCode(normalized);
      cleanupConnection(false);

      // Acquire camera/mic in parallel so permission dialogs never freeze room entry
      void ensureLocalMedia().then(() => {
        localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !micMutedRef.current));
        localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = !camOffRef.current));
      });

      const handleIncomingMeetMessage = async (msg: Record<string, any>) => {
        if (msg.type === 'meet:state') {
          const snap = msg.snapshot as MeetRoomSnapshot;
          applySnapshot(snap, msg.selfClientId || selfClientIdRef.current);
          setJoining(false);
          for (const p of snap.participants) {
            if (p.clientId !== (msg.selfClientId || selfClientIdRef.current)) {
              createPeerConnection(p.clientId, true);
            }
          }
        } else if (msg.type === 'meet:waiting_ack') {
          setPhase('waiting');
          setJoining(false);
          setRoomTitle(msg.title || cleanTitle);
        } else if (msg.type === 'meet:locked') {
          setLobbyError(msg.message || (isVi ? 'Phòng họp đang bị khóa.' : 'Meeting room is locked.'));
          setJoining(false);
          setPhase('lobby');
        } else if (msg.type === 'meet:denied') {
          setLobbyError(isVi ? 'Chủ trì đã từ chối yêu cầu tham gia.' : 'Host declined your join request.');
          setJoining(false);
          setPhase('lobby');
        } else if (msg.type === 'meet:kicked') {
          onNotify?.(isVi ? 'Bạn đã được mời rời khỏi phòng họp.' : 'You were removed from the meeting.');
          cleanupConnection(false);
          setJoining(false);
          setPhase('lobby');
        } else if (msg.type === 'meet:error') {
          onNotify?.(msg.message || 'Lỗi phòng họp');
        } else if (msg.type === 'meet:peer_joined') {
          setParticipants(msg.participants || []);
          if (msg.participant?.clientId && msg.participant.clientId !== selfClientIdRef.current) {
            onNotify?.(
              isVi ? `${msg.participant.name} đã vào phòng họp` : `${msg.participant.name} joined`
            );
          }
        } else if (msg.type === 'meet:peer_left') {
          if (msg.clientId) closePeerConnection(msg.clientId);
          setParticipants(msg.participants || []);
          if (msg.hostClientId) setHostClientId(msg.hostClientId);
        } else if (msg.type === 'meet:participants_update') {
          const updatedList: MeetParticipant[] = msg.participants || [];
          setParticipants(updatedList);
          if (msg.hostClientId) setHostClientId(msg.hostClientId);
          const selfEntry = updatedList.find((p) => p.clientId === selfClientIdRef.current);
          if (selfEntry) setHandRaised(selfEntry.handRaised);
        } else if (msg.type === 'meet:waiting_update') {
          setWaitingList(msg.waiting || []);
        } else if (msg.type === 'meet:room_flags') {
          setRoomLocked(Boolean(msg.locked));
          setWaitingEnabled(Boolean(msg.waitingRoomEnabled));
        } else if (msg.type === 'meet:force_mute') {
          localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
          setMicMuted(true);
          onNotify?.(
            isVi ? `${msg.byName || 'Chủ trì'} đã tắt micro của bạn` : `${msg.byName || 'Host'} muted your mic`
          );
        } else if (msg.type === 'meet:signal') {
          const fromId = String(msg.fromClientId || '');
          if (!fromId) return;
          if (msg.signalKind === 'offer') {
            const pc = createPeerConnection(fromId, false);
            if (!pc) return;
            const offerCollision = makingOfferRef.current.get(fromId) || pc.signalingState !== 'stable';
            const polite = selfClientIdRef.current < fromId;
            if (offerCollision && !polite) return;
            if (offerCollision && polite) {
              await pc.setLocalDescription({ type: 'rollback' } as RTCSessionDescriptionInit).catch(() => {});
            }
            await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
            await flushPendingIce(fromId, pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendWs({
              type: 'meet:signal',
              targetClientId: fromId,
              signalKind: 'answer',
              data: pc.localDescription || answer,
            });
          } else if (msg.signalKind === 'answer') {
            const pc = pcsRef.current.get(fromId);
            if (pc && pc.signalingState !== 'stable') {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
              await flushPendingIce(fromId, pc);
            }
          } else if (msg.signalKind === 'ice' && msg.data) {
            const pc = pcsRef.current.get(fromId);
            if (pc && pc.remoteDescription && pc.remoteDescription.type) {
              await pc.addIceCandidate(new RTCIceCandidate(msg.data)).catch(() => {});
            } else {
              const queue = pendingCandidatesRef.current.get(fromId) || [];
              queue.push(msg.data as RTCIceCandidateInit);
              pendingCandidatesRef.current.set(fromId, queue.slice(-40));
            }
          }
        } else if (msg.type === 'meet:chat' && msg.message) {
          const incoming: MeetChatMessage = msg.message;
          setChatMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
          if (sideTabRef.current !== 'chat') {
            setUnreadChat((u) => u + 1);
          }
        } else if (msg.type === 'meet:chat_pin') {
          setPinnedChatId(msg.pinnedChatId || null);
        } else if (msg.type === 'meet:polls_update' && Array.isArray(msg.polls)) {
          setPolls(msg.polls as MeetPoll[]);
        } else if (msg.type === 'meet:qa_update' && Array.isArray(msg.qa)) {
          setQaItems(msg.qa as MeetQaItem[]);
        } else if (msg.type === 'meet:agenda_update' && Array.isArray(msg.agenda)) {
          setAgenda(msg.agenda as MeetAgendaItem[]);
        } else if (msg.type === 'meet:timer_update') {
          setTimerEndsAt(msg.timerEndsAt || null);
          setTimerLabel(String(msg.timerLabel || ''));
        } else if (msg.type === 'meet:reaction') {
          const rx: MeetReactionEvent = {
            id: msg.id || `rx_${Date.now()}`,
            senderName: msg.senderName || '',
            emoji: msg.emoji || '👍',
            timestamp: msg.timestamp || Date.now(),
          };
          setReactions((prev) => [...prev.slice(-14), rx]);
          window.setTimeout(() => {
            setReactions((prev) => prev.filter((item) => item.id !== rx.id));
          }, 2600);
        } else if (msg.type === 'meet:notes_update' && msg.senderId !== selfClientIdRef.current) {
          setSharedNotes(String(msg.notes || ''));
        } else if (msg.type === 'meet:pin_doc') {
          setPinnedDoc(msg.pinnedDoc || null);
          if (msg.pinnedDoc) {
            onNotify?.(
              isVi
                ? `${msg.pinnedDoc.sharedBy} đã ghim tài liệu "${msg.pinnedDoc.title}"`
                : `${msg.pinnedDoc.sharedBy} pinned "${msg.pinnedDoc.title}"`
            );
          }
        } else if (msg.type === 'meet:wb_add' && msg.item) {
          const item: MeetWbItem = msg.item;
          setWbItems((prev) => (prev.some((x) => x.id === item.id) ? prev : [...prev, item]));
        } else if (msg.type === 'meet:wb_update' && msg.item) {
          const item: MeetWbItem = msg.item;
          setWbItems((prev) => {
            const idx = prev.findIndex((x) => x.id === item.id);
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = item;
              return next;
            }
            return [...prev, item];
          });
        } else if (msg.type === 'meet:wb_delete' && msg.id) {
          setWbItems((prev) => prev.filter((x) => x.id !== msg.id));
        } else if (msg.type === 'meet:wb_clear') {
          setWbItems([]);
        } else if (msg.type === 'meet:wb_cursor' && msg.clientId) {
          setWbCursors((prev) => ({
            ...prev,
            [msg.clientId]: {
              clientId: msg.clientId,
              name: msg.name || 'Peer',
              color: msg.color || '#2563eb',
              x: msg.x,
              y: msg.y,
              lastSeen: Date.now(),
            },
          }));
        }
      };

      const enterLocalFallback = (notice?: string) => {
        if (!aliveRef.current) return;
        transportModeRef.current = 'local';
        setTransportMode('local');
        const selfId = selfClientIdRef.current;
        const snapshot: MeetRoomSnapshot = {
          roomId: normalized,
          title: cleanTitle,
          hostClientId: selfId,
          hostUserId: user?.uid || selfId,
          locked: false,
          waitingRoomEnabled: false,
          participants: [
            {
              clientId: selfId,
              userId: user?.uid || selfId,
              name: displayName.trim() || defaultName,
              avatar: user?.photoURL || '',
              color: myColorRef.current,
              isHost: true,
              micMuted: micMutedRef.current,
              camOff: camOffRef.current,
              screenSharing: false,
              handRaised: false,
              joinedAt: Date.now(),
            },
          ],
          waiting: [],
          chat: [],
          pinnedChatId: null,
          polls: [],
          qa: [],
          agenda: [],
          timerEndsAt: null,
          timerLabel: '',
          whiteboard: [],
          notes: '',
          pinnedDoc: null,
          createdAt: Date.now(),
        };
        applySnapshot(snapshot, selfId);
        setJoining(false);
        if (notice) onNotify?.(notice);
      };

      const enterCloudFallback = async () => {
        if (!aliveRef.current) return;
        if (!user) {
          enterLocalFallback(
            isVi
              ? 'Đã vào phòng họp cục bộ. Đăng nhập Google để họp trực tuyến nhiều người trên vinaoffice.asia.'
              : 'Joined local room. Sign in with Google for multi-user meetings.'
          );
          return;
        }
        transportModeRef.current = 'cloud';
        setTransportMode('cloud');
        const relay = new MeetCloudRelay({
          roomId: normalized,
          title: cleanTitle,
          user,
          clientId: selfClientIdRef.current,
          name: displayName.trim() || defaultName,
          avatar: user.photoURL || '',
          color: myColorRef.current,
          micMuted: micMutedRef.current,
          camOff: camOffRef.current,
          onMessage: (m) => {
            void handleIncomingMeetMessage(m);
          },
          onError: () => {
            enterLocalFallback(
              isVi
                ? 'Không kết nối được phòng họp Cloud — đã tự chuyển sang phòng họp cục bộ để bạn dùng ngay.'
                : 'Cloud relay unavailable — entered local studio mode.'
            );
          },
        });
        cloudRelayRef.current = relay;
        const ok = await relay.connect();
        if (ok) {
          onNotify?.(isVi ? 'Đã vào phòng họp qua Cloud Realtime!' : 'Joined via Cloud Realtime!');
        } else if (phaseRef.current === 'lobby') {
          setJoining(false);
        }
      };

      let settled = false;
      const fallbackOnce = () => {
        if (settled || !aliveRef.current) return;
        settled = true;
        if (wsOpenTimeoutRef.current) {
          window.clearTimeout(wsOpenTimeoutRef.current);
          wsOpenTimeoutRef.current = null;
        }
        try {
          wsRef.current?.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
        void enterCloudFallback();
      };

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const openSocket = (isReconnect = false) => {
        if (!aliveRef.current) return;
        let ws: WebSocket;
        try {
          ws = new WebSocket(`${proto}//${window.location.host}/ws/collab`);
        } catch {
          if (!isReconnect) fallbackOnce();
          return;
        }
        wsRef.current = ws;

        if (!isReconnect) {
          wsOpenTimeoutRef.current = window.setTimeout(() => {
            if (ws.readyState !== WebSocket.OPEN) {
              fallbackOnce();
            }
          }, 2200);
        }

        ws.onopen = () => {
          if (!isReconnect) {
            settled = true;
            if (wsOpenTimeoutRef.current) {
              window.clearTimeout(wsOpenTimeoutRef.current);
              wsOpenTimeoutRef.current = null;
            }
            transportModeRef.current = 'ws';
            setTransportMode('ws');
          }
          ws.send(
            JSON.stringify({
              type: 'meet:join',
              roomId: normalized,
              title: cleanTitle,
              clientId: selfClientIdRef.current,
              userId: user?.uid || selfClientIdRef.current,
              name: displayName.trim() || defaultName,
              avatar: user?.photoURL || '',
              color: myColorRef.current,
              micMuted: micMutedRef.current,
              camOff: camOffRef.current,
            })
          );
        };

        ws.onmessage = async (evt) => {
          try {
            const msg = JSON.parse(String(evt.data));
            await handleIncomingMeetMessage(msg);
          } catch {
            // ignore malformed frame
          }
        };

        ws.onerror = () => {
          if (!isReconnect && !settled) fallbackOnce();
        };

        ws.onclose = () => {
          if (!isReconnect && !settled) {
            fallbackOnce();
            return;
          }
          if (aliveRef.current && transportModeRef.current === 'ws' && phaseRef.current === 'in_room') {
            reconnectTimerRef.current = window.setTimeout(() => {
              openSocket(true);
            }, 2000);
          }
        };
      };

      openSocket(false);
    },
    [
      applySnapshot,
      cleanupConnection,
      closePeerConnection,
      createPeerConnection,
      defaultName,
      displayName,
      ensureLocalMedia,
      flushPendingIce,
      isVi,
      onNotify,
      sendWs,
      user,
    ]
  );

  // Support instant auto-join (e.g. from ?meet=CODE or VinaChat button)
  useEffect(() => {
    if (autoJoin && initialRoomCode && !autoJoinedRef.current) {
      autoJoinedRef.current = true;
      void connectAndJoinRoom(initialRoomCode, roomTitle);
    }
  }, [autoJoin, connectAndJoinRoom, initialRoomCode, roomTitle]);

  const toggleMic = async () => {
    const next = !micMuted;
    if (!next && !localStreamRef.current?.getAudioTracks().some((t) => t.readyState === 'live')) {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const newAudio = audioStream.getAudioTracks()[0];
        if (!localStreamRef.current) localStreamRef.current = new MediaStream();
        localStreamRef.current.addTrack(newAudio);
        setHasAudioTrack(true);
        pcsRef.current.forEach((pc, peerId) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
          if (sender) {
            sender.replaceTrack(newAudio).catch(() => {});
          } else {
            pc.addTrack(newAudio, localStreamRef.current!);
            void renegotiatePeer(peerId, pc);
          }
        });
      } catch (err) {
        setMediaError(describeMediaError(err));
        onNotify?.(describeMediaError(err));
        return;
      }
    }
    setMicMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
    if (phase === 'in_room') sendWs({ type: 'meet:media_state', micMuted: next });
  };

  const replaceOrAddOutboundVideoTrack = useCallback(
    (newTrack: MediaStreamTrack | null, ownerStream: MediaStream | null) => {
      pcsRef.current.forEach((pc, peerId) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          sender.replaceTrack(newTrack).catch(() => {});
        } else if (newTrack && ownerStream) {
          pc.addTrack(newTrack, ownerStream);
          void renegotiatePeer(peerId, pc);
        }
      });
    },
    [renegotiatePeer]
  );

  // Sync live video effects / virtual backgrounds / crop / robot avatar onto outbound WebRTC stream
  useEffect(() => {
    saveVideoEffect(videoEffect);
    if (videoEffect.mode === 'none') {
      effectsProcessorRef.current?.stop();
      setEffectAiStatus('idle');
      if (!screenSharing) {
        const rawTrack = !camOffRef.current
          ? localStreamRef.current?.getVideoTracks().find((t) => t.readyState === 'live') || null
          : null;
        replaceOrAddOutboundVideoTrack(rawTrack, localStreamRef.current);
        attachVideoElement(previewVideoRef.current, localStreamRef.current);
        attachVideoElement(localVideoRef.current, localStreamRef.current);
      }
      return;
    }

    if (!effectsProcessorRef.current) {
      effectsProcessorRef.current = new MeetVideoEffectsProcessor((st) => setEffectAiStatus(st));
    }
    const proc = effectsProcessorRef.current;
    proc.setDisplayName(displayName);
    proc.setConfig(videoEffect);
    proc.setRawStream(localStreamRef.current);
    const outStream = proc.start();
    processedStreamRef.current = outStream;

    if (videoEffect.mode === 'avatar_robot' && camOffRef.current) {
      // Allow robot avatar to broadcast even when raw camera is turned off or unavailable
      setCamOff(false);
      camOffRef.current = false;
      if (phaseRef.current === 'in_room') {
        sendWs({ type: 'meet:media_state', camOff: false });
      }
    }

    if (!screenSharing) {
      const outTrack = outStream.getVideoTracks().find((t) => t.readyState === 'live') || null;
      if (!camOffRef.current || videoEffect.mode === 'avatar_robot') {
        replaceOrAddOutboundVideoTrack(outTrack, outStream);
      }
      attachVideoElement(previewVideoRef.current, outStream);
      attachVideoElement(localVideoRef.current, outStream);
    }
  }, [videoEffect, displayName, screenSharing, attachVideoElement, replaceOrAddOutboundVideoTrack, sendWs]);

  const toggleCam = async () => {
    const next = !camOff;
    if (videoEffectRef.current.mode === 'avatar_robot') {
      setCamOff(next);
      if (!next && processedStreamRef.current) {
        const outTrack = processedStreamRef.current.getVideoTracks().find((t) => t.readyState === 'live') || null;
        if (!screenSharing) {
          replaceOrAddOutboundVideoTrack(outTrack, processedStreamRef.current);
          attachVideoElement(localVideoRef.current, processedStreamRef.current);
          attachVideoElement(previewVideoRef.current, processedStreamRef.current);
        }
      } else if (!screenSharing) {
        replaceOrAddOutboundVideoTrack(null, null);
      }
      if (phase === 'in_room') sendWs({ type: 'meet:media_state', camOff: next });
      return;
    }

    if (!next) {
      const existingLive = localStreamRef.current?.getVideoTracks().find((t) => t.readyState === 'live');
      if (!existingLive) {
        try {
          const camStream = await requestVideoWithFallback(false);
          const newTrack = camStream.getVideoTracks()[0];
          if (!localStreamRef.current) localStreamRef.current = new MediaStream();
          localStreamRef.current.getVideoTracks().forEach((old) => {
            if (old.readyState !== 'live') {
              localStreamRef.current?.removeTrack(old);
            }
          });
          localStreamRef.current.addTrack(newTrack);
          effectsProcessorRef.current?.setRawStream(localStreamRef.current);
          setHasVideoTrack(true);
          setMediaError('');
          if (!screenSharing) {
            const effStream = getEffectiveLocalVideoStream() || localStreamRef.current;
            const effTrack = effStream.getVideoTracks().find((t) => t.readyState === 'live') || newTrack;
            replaceOrAddOutboundVideoTrack(effTrack, effStream);
            attachVideoElement(localVideoRef.current, effStream);
            attachVideoElement(previewVideoRef.current, effStream);
          }
        } catch (err) {
          const msg = describeMediaError(err);
          setMediaError(msg);
          onNotify?.(msg);
          return;
        }
      } else {
        existingLive.enabled = true;
        effectsProcessorRef.current?.setRawStream(localStreamRef.current);
        setHasVideoTrack(true);
        if (!screenSharing) {
          const effStream = getEffectiveLocalVideoStream() || localStreamRef.current;
          const effTrack = effStream?.getVideoTracks().find((t) => t.readyState === 'live') || existingLive;
          replaceOrAddOutboundVideoTrack(effTrack, effStream);
          attachVideoElement(localVideoRef.current, effStream);
          attachVideoElement(previewVideoRef.current, effStream);
        }
      }
    } else {
      localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = false));
      if (!screenSharing) {
        replaceOrAddOutboundVideoTrack(null, null);
      }
    }
    setCamOff(next);
    if (phase === 'in_room') sendWs({ type: 'meet:media_state', camOff: next });
  };

  const retryMediaAndSyncPeers = async () => {
    const stream = await ensureLocalMedia(true);
    if (!stream) return;
    effectsProcessorRef.current?.setRawStream(stream);
    const effStream = getEffectiveLocalVideoStream() || stream;
    const vTrack = effStream.getVideoTracks().find((t) => t.readyState === 'live') || null;
    const aTrack = stream.getAudioTracks().find((t) => t.readyState === 'live') || null;
    if (!screenSharing && vTrack) {
      replaceOrAddOutboundVideoTrack(vTrack, effStream);
    }
    if (aTrack) {
      pcsRef.current.forEach((pc, peerId) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
        if (sender) {
          sender.replaceTrack(aTrack).catch(() => {});
        } else {
          pc.addTrack(aTrack, stream);
          void renegotiatePeer(peerId, pc);
        }
      });
    }
    if (phase === 'in_room') {
      sendWs({ type: 'meet:media_state', camOff: !vTrack, micMuted: !aTrack });
    }
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenSharing(false);
      const effStream = getEffectiveLocalVideoStream();
      const camTrack = !camOffRef.current ? effStream?.getVideoTracks()[0] || null : null;
      replaceOrAddOutboundVideoTrack(camTrack, effStream);
      attachVideoElement(localVideoRef.current, effStream);
      sendWs({ type: 'meet:media_state', screenSharing: false });
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      onNotify?.(isVi ? 'Trình duyệt hiện tại không hỗ trợ chia sẻ màn hình.' : 'Screen sharing is not supported.');
      return;
    }
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const screenTrack = screen.getVideoTracks()[0];
      screenStreamRef.current = screen;
      setScreenSharing(true);
      replaceOrAddOutboundVideoTrack(screenTrack, screen);
      attachVideoElement(localVideoRef.current, screen);
      sendWs({ type: 'meet:media_state', screenSharing: true });
      screenTrack.onended = () => {
        screenStreamRef.current = null;
        setScreenSharing(false);
        const effStream = getEffectiveLocalVideoStream();
        const camTrack = !camOffRef.current ? effStream?.getVideoTracks()[0] || null : null;
        replaceOrAddOutboundVideoTrack(camTrack, effStream);
        attachVideoElement(localVideoRef.current, effStream);
        sendWs({ type: 'meet:media_state', screenSharing: false });
      };
    } catch {
      // User cancelled share prompt
    }
  };

  const toggleHandRaise = () => {
    const next = !handRaised;
    setHandRaised(next);
    sendWs({ type: 'meet:media_state', handRaised: next });
  };

  const sendReaction = (emoji: string) => {
    sendWs({ type: 'meet:reaction', emoji });
    setShowEmojiMenu(false);
  };

  const sendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    sendWs({
      type: 'meet:chat',
      id: `mc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text,
    });
    setChatDraft('');
  };

  const handleNotesChange = (val: string) => {
    setSharedNotes(val);
    if (notesTimerRef.current) window.clearTimeout(notesTimerRef.current);
    notesTimerRef.current = window.setTimeout(() => {
      sendWs({ type: 'meet:notes_update', notes: val });
    }, 220);
  };

  // Start / Stop meeting recording (.webm)
  const toggleRecording = async () => {
    if (recording) {
      stopRecording();
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      onNotify?.(isVi ? 'Trình duyệt không hỗ trợ ghi hình cuộc họp.' : 'Recording is unavailable.');
      return;
    }
    try {
      let videoStream: MediaStream | null = screenStreamRef.current;
      let ownsVideoStream = false;
      if (!videoStream && navigator.mediaDevices?.getDisplayMedia) {
        try {
          videoStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
          ownsVideoStream = true;
        } catch {
          // Fallback to audio-only recording if user cancels screen capture
        }
      }
      const tracks: MediaStreamTrack[] = [];
      if (videoStream) tracks.push(...videoStream.getTracks());
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((t) => tracks.push(t.clone()));
      }
      if (tracks.length === 0) {
        onNotify?.(isVi ? 'Không tìm thấy nguồn âm thanh/màn hình để ghi.' : 'No media track available to record.');
        return;
      }
      const combined = new MediaStream(tracks);
      recStreamsRef.current = ownsVideoStream && videoStream ? [videoStream, combined] : [combined];
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : 'audio/webm';
      const mr = new MediaRecorder(combined, { mimeType: mime });
      recChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(recChunksRef.current, { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `VinaMeet_${roomCode}_${new Date().toISOString().slice(0, 10)}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        onNotify?.(isVi ? 'Đã lưu tệp ghi hình cuộc họp (.webm) về máy!' : 'Saved meeting recording (.webm)!');
      };
      mr.start(1000);
      mediaRecorderRef.current = mr;
      setRecording(true);
      onNotify?.(isVi ? 'Đang ghi hình & ghi âm cuộc họp...' : 'Recording meeting...');
    } catch {
      onNotify?.(isVi ? 'Không thể bắt đầu ghi hình.' : 'Could not start recording.');
    }
  };

  // Export shared meeting minutes straight into VinaDoc
  const handleExportMinutesToVinaDoc = () => {
    if (!onCreateWordDoc) return;
    const { decisions, actions } = parseMinutesFromNotes(sharedNotes);
    const dateStr = new Date().toLocaleDateString('vi-VN');
    const attendees = participants.map((p) => p.name).join(', ') || displayName;
    const html = `
      <h1 style="text-align:center;">BIÊN BẢN CUỘC HỌP</h1>
      <p style="text-align:center;"><em>${escapeHtml(roomTitle)} · Mã phòng: ${escapeHtml(roomCode)}</em></p>
      <p><strong>Ngày họp:</strong> ${dateStr} · <strong>Thời lượng:</strong> ${formatTimer(elapsedSec)}</p>
      <p><strong>Thành phần tham dự (${participants.length || 1}):</strong> ${escapeHtml(attendees)}</p>
      <h2>1. Nội dung trao đổi &amp; Ghi chú</h2>
      ${(sharedNotes || 'Chưa có ghi chú chi tiết.')
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => `<p>${escapeHtml(line)}</p>`)
        .join('')}
      <h2>2. Quyết định thống nhất</h2>
      <ul>${(decisions.length ? decisions : ['Tiếp tục theo dõi tiến độ theo kế hoạch đã đề ra.'])
        .map((d) => `<li>${escapeHtml(d)}</li>`)
        .join('')}</ul>
      <h2>3. Đầu việc phân công (Action Items)</h2>
      <table>
        <thead><tr><th>STT</th><th>Đầu việc</th><th>Phụ trách</th><th>Trạng thái</th></tr></thead>
        <tbody>
          ${(actions.length ? actions : [{ owner: attendees.split(',')[0] || 'Điều phối', task: 'Hoàn thiện và gửi xác nhận biên bản cuộc họp' }])
            .map((a, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(a.task)}</td><td>${escapeHtml(a.owner)}</td><td>Mới giao</td></tr>`)
            .join('')}
        </tbody>
      </table>
    `;
    onCreateWordDoc(
      `Biên bản họp - ${roomTitle}`,
      {
        html,
        fontFamily: 'times',
        pageSize: 'A4',
        orientation: 'portrait',
        margins: 'vn_official',
        zoom: 100,
      },
      'VinaMeet · Biên bản'
    );
    onNotify?.(isVi ? 'Đã tạo Biên bản họp trong VinaDoc!' : 'Created meeting minutes in VinaDoc!');
  };

  const handlePushActionsToVinaTask = () => {
    const { actions } = parseMinutesFromNotes(sharedNotes);
    const list = actions.length
      ? actions
      : [{ owner: displayName, task: `Follow-up sau cuộc họp: ${roomTitle}` }];
    try {
      const raw = localStorage.getItem(VINATASK_KEY);
      const prev = raw ? JSON.parse(raw) : [];
      const arr = Array.isArray(prev) ? prev : [];
      const deadline = new Date(Date.now() + 4 * 86400_000).toISOString().slice(0, 10);
      const added = list.map((a, idx) => ({
        id: `vt_meet_${Date.now()}_${idx}`,
        title: a.task,
        owner: a.owner,
        dueDate: deadline,
        status: 'todo',
        priority: 'high',
        source: `VinaMeet · ${roomCode}`,
      }));
      localStorage.setItem(VINATASK_KEY, JSON.stringify([...added, ...arr]));
      onNotify?.(
        isVi
          ? `Đã đẩy ${added.length} đầu việc sang bảng Kanban VinaTask!`
          : `Pushed ${added.length} action items to VinaTask!`
      );
      onOpenVinaTask?.();
    } catch {
      onNotify?.(isVi ? 'Không thể lưu sang VinaTask.' : 'Could not save to VinaTask.');
    }
  };

  // Invite link helpers
  const buildInviteLink = (code: string) => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('meet', code);
      return url.toString();
    } catch {
      return `${window.location.origin}/?meet=${code}`;
    }
  };

  const copyText = (text: string, key: string, msg: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    onNotify?.(msg);
    window.setTimeout(() => setCopiedKey(''), 1800);
  };

  const downloadMeetingIcs = (s: MeetScheduledItem) => {
    const startMs = new Date(s.startIso).getTime();
    if (Number.isNaN(startMs)) return;
    const endMs = startMs + 60 * 60_000;
    const toIcsDate = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const link = buildInviteLink(s.roomId);
    const attendeesLines = (s.attendees || [])
      .filter((a) => a.includes('@'))
      .map((em) => `ATTENDEE;RSVP=TRUE:mailto:${em}`)
      .join('\r\n');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//VinaOffice//VinaMeet//VI',
      'BEGIN:VEVENT',
      `UID:${s.id}@vinaoffice.asia`,
      `DTSTAMP:${toIcsDate(Date.now())}`,
      `DTSTART:${toIcsDate(startMs)}`,
      `DTEND:${toIcsDate(endMs)}`,
      `SUMMARY:${s.title.replace(/\r?\n/g, ' ')}`,
      `DESCRIPTION:Tham gia phòng họp VinaMeet (${s.roomId}): ${link}`,
      `URL:${link}`,
      attendeesLines,
      'END:VEVENT',
      'END:VCALENDAR',
    ]
      .filter(Boolean)
      .join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VinaMeet-${s.roomId}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = schedTitle.trim() || (isVi ? 'Họp nhóm nhanh' : 'Quick team sync');
    const code = generateRoomCode();
    const attendees = schedAttendees
      .split(/[,;\n]+/)
      .map((x) => x.trim())
      .filter((x) => x.length > 0)
      .slice(0, 30);
    const timeLabel = schedTime.replace('T', ' ');
    const inviteLink = buildInviteLink(code);

    setSchedBusy(true);
    let sentChat = false;
    let sentBook = false;
    const deployedNotes: string[] = [];

    // 1. Auto-add to VinaOffice Reminder System (fires live alert + gentle chime)
    if (schedAddReminder) {
      const startDateObj = new Date(schedTime);
      const alertMs = Number.isNaN(startDateObj.getTime())
        ? Date.now()
        : startDateObj.getTime() - schedRemindMin * 60_000;
      const alertDt = new Date(alertMs > Date.now() ? alertMs : Math.max(Date.now() + 10_000, startDateObj.getTime()));
      const rDate = `${alertDt.getFullYear()}-${String(alertDt.getMonth() + 1).padStart(2, '0')}-${String(
        alertDt.getDate()
      ).padStart(2, '0')}`;
      const rTime = `${String(alertDt.getHours()).padStart(2, '0')}:${String(alertDt.getMinutes()).padStart(2, '0')}`;
      const attendeesText = attendees.length > 0 ? `\nThành viên: ${attendees.join(', ')}` : '';
      appendExternalReminder({
        title: `Họp VinaMeet: ${title} (${timeLabel})`,
        date: rDate,
        time: rTime,
        note: `Mã phòng: ${code} · Link: ${inviteLink}${attendeesText}`,
        priority: schedRemindMin <= 5 ? 'urgent' : 'high',
        repeat: 'none',
      });
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
      deployedNotes.push(isVi ? `Nhắc lịch trước ${schedRemindMin}p` : `Reminder -${schedRemindMin}m`);
    }

    // 2. Auto-deploy invite card to VinaChat
    if (schedAutoChat && onShareToVinaChat) {
      if (user) {
        try {
          const chatTitle = `${title} · ${timeLabel}`.replace(/[|\]]/g, ' ').slice(0, 80);
          await onShareToVinaChat(code, chatTitle);
          sentChat = true;
          deployedNotes.push('VinaChat');
        } catch {
          // Reported below
        }
      }
    }

    // 3. Auto-deploy schedule announcement to VinaBook
    if (schedAutoBook && onShareToVinaBook) {
      if (user) {
        try {
          const attLine = attendees.length > 0 ? `\nThành viên mời: ${attendees.join(', ')}` : '';
          await onShareToVinaBook(
            code,
            `${title} (${timeLabel})`,
            `📅 Lịch họp mới: ${title}\n⏰ Thời gian: ${timeLabel}\n🔑 Mã phòng: ${code}${attLine}\n\nNhấn thẻ bên dưới để tham gia đúng giờ!`
          );
          sentBook = true;
          deployedNotes.push('VinaBook');
        } catch {
          // Reported below
        }
      }
    }

    const item: MeetScheduledItem = {
      id: `sch_${Date.now()}`,
      roomId: code,
      title,
      startIso: schedTime,
      attendees,
      remindMinutesBefore: schedAddReminder ? schedRemindMin : 0,
      sentToVinaChat: sentChat,
      sentToVinaBook: sentBook,
      createdAt: Date.now(),
    };
    setSchedules((prev) => [item, ...prev].slice(0, 20));
    setSchedTitle('');
    setSchedAttendees('');
    setSchedBusy(false);

    const needsLogin = (schedAutoChat || schedAutoBook) && !user;
    const msg =
      deployedNotes.length > 0
        ? isVi
          ? `Đã tạo lịch "${title}" (${code}) · Tự đồng bộ: ${deployedNotes.join(', ')}${
              needsLogin ? ' (đăng nhập Google để tự gửi VinaChat/VinaBook)' : ''
            }.`
          : `Scheduled "${title}" (${code}) · Synced: ${deployedNotes.join(', ')}.`
        : isVi
        ? `Đã tạo lịch họp "${title}" (${code}).`
        : `Scheduled "${title}" (${code}).`;
    setShareFeedback({
      kind: needsLogin ? 'warn' : 'success',
      text: msg,
      action: needsLogin ? 'sign_in' : sentChat ? 'open_chat' : sentBook ? 'open_book' : undefined,
    });
    onNotify?.(msg);
  };

  const handleLeaveRoom = () => {
    stopRecording();
    cleanupConnection(true);
    setPhase('lobby');
    setElapsedSec(0);
    setMiniMode(false);
    setSideTab(null);
    setPinnedPeerId(null);
    setHandRaised(false);
    setScreenSharing(false);
  };

  const isHostSelf = Boolean(hostClientId && hostClientId === selfClientId);
  const remotePeers = participants.filter((p) => p.clientId !== selfClientId);
  const totalTiles = remotePeers.length + 1;

  const gridColsClass = useMemo(() => {
    if (totalTiles <= 1) return 'grid-cols-1';
    if (totalTiles === 2) return 'grid-cols-1 md:grid-cols-2';
    if (totalTiles <= 4) return 'grid-cols-1 sm:grid-cols-2';
    return 'grid-cols-2 lg:grid-cols-3';
  }, [totalTiles]);

  const parsedMinutes = useMemo(() => parseMinutesFromNotes(sharedNotes), [sharedNotes]);

  const raisedHandPeers = useMemo(
    () =>
      participants
        .filter((p) => p.handRaised)
        .sort((a, b) => (a.handRaisedAt || a.joinedAt) - (b.handRaisedAt || b.joinedAt)),
    [participants]
  );

  const pinnedChatMsg = useMemo(
    () => (pinnedChatId ? chatMessages.find((m) => m.id === pinnedChatId) || null : null),
    [chatMessages, pinnedChatId]
  );

  const camFilterClass =
    camFilter === 'soft'
      ? 'brightness-105 contrast-95 saturate-105'
      : camFilter === 'studio'
      ? 'contrast-105 saturate-115 sepia-[0.08] brightness-105'
      : '';

  const handleTogglePiP = async () => {
    const vEl = localVideoRef.current;
    if (!vEl || typeof document === 'undefined' || !('pictureInPictureEnabled' in document)) {
      onNotify?.(isVi ? 'Trình duyệt không hỗ trợ Hình-trong-Hình (PiP).' : 'Picture-in-Picture not supported.');
      return;
    }
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await vEl.requestPictureInPicture();
      }
    } catch {
      onNotify?.(isVi ? 'Cần bật Camera trước khi dùng chế độ PiP.' : 'Enable camera before using PiP.');
    }
  };

  const handleQuickShareVinaChat = async () => {
    const inviteUrl = buildInviteLink(roomCode);
    await navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    if (!onShareToVinaChat) {
      setShareFeedback({
        kind: 'success',
        text: isVi ? `Đã chép link mời họp (${roomCode}) — dán vào VinaChat để mời!` : 'Invite link copied!',
      });
      onNotify?.(isVi ? 'Đã chép link mời họp để gửi vào VinaChat!' : 'Invite link copied!');
      return;
    }
    if (!user) {
      const msg = isVi
        ? `Cần đăng nhập Google để gửi trực tiếp vào VinaChat (đã chép sẵn link mời ${roomCode}).`
        : 'Sign in with Google to send to VinaChat (invite link copied).';
      setShareFeedback({ kind: 'warn', text: msg, action: 'sign_in' });
      onNotify?.(msg);
      return;
    }
    setSharingBusy('chat');
    try {
      await onShareToVinaChat(roomCode, roomTitle);
      const okMsg = isVi
        ? `Đã gửi thẻ mời họp (${roomCode}) vào phòng #Cộng đồng VinaChat!`
        : `Meeting invite (${roomCode}) sent to VinaChat!`;
      setShareFeedback({ kind: 'success', text: okMsg, action: 'open_chat' });
      onNotify?.(okMsg);
    } catch (err) {
      const errDetail = err instanceof Error ? err.message : '';
      const msg = isVi
        ? `Không gửi được vào VinaChat${errDetail ? `: ${errDetail.slice(0, 100)}` : ''}. Đã chép sẵn link mời ${roomCode}!`
        : 'Failed to send to VinaChat. Invite link copied!';
      setShareFeedback({ kind: 'error', text: msg });
      onNotify?.(msg);
    } finally {
      setSharingBusy(null);
    }
  };

  const handleQuickShareVinaBook = async (includeMinutes = false) => {
    const inviteUrl = buildInviteLink(roomCode);
    await navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    if (!onShareToVinaBook) {
      setShareFeedback({
        kind: 'success',
        text: isVi ? `Đã chép link mời họp (${roomCode}) để đăng VinaBook!` : 'Invite link copied!',
      });
      onNotify?.(isVi ? 'Đã chép link mời họp để đăng VinaBook!' : 'Invite link copied!');
      return;
    }
    if (!user) {
      const msg = isVi
        ? `Cần đăng nhập Google để đăng lên VinaBook (đã chép sẵn link mời ${roomCode}).`
        : 'Sign in with Google to post to VinaBook (invite link copied).';
      setShareFeedback({ kind: 'warn', text: msg, action: 'sign_in' });
      onNotify?.(msg);
      return;
    }
    setSharingBusy('book');
    try {
      const recap =
        includeMinutes && sharedNotes.trim()
          ? `📝 Biên bản họp: ${roomTitle} (${roomCode})\n\n${sharedNotes.trim().slice(0, 1200)}`
          : `🎥 Phòng họp trực tuyến VinaMeet đang mở: ${roomTitle}\nMã phòng: ${roomCode} · Nhấn thẻ bên dưới để tham gia ngay (có Video, Bảng trắng, Bình chọn & Hỏi đáp)!`;
      await onShareToVinaBook(roomCode, roomTitle, recap);
      const okMsg = isVi
        ? `Đã đăng thẻ phòng họp (${roomCode}) lên bảng tin VinaBook!`
        : `Meeting posted (${roomCode}) to VinaBook feed!`;
      setShareFeedback({ kind: 'success', text: okMsg, action: 'open_book' });
      onNotify?.(okMsg);
    } catch (err) {
      const errDetail = err instanceof Error ? err.message : '';
      const msg = isVi
        ? `Không đăng được lên VinaBook${errDetail ? `: ${errDetail.slice(0, 100)}` : ''}. Đã chép sẵn link mời ${roomCode}!`
        : 'Failed to post to VinaBook. Invite link copied!';
      setShareFeedback({ kind: 'error', text: msg });
      onNotify?.(msg);
    } finally {
      setSharingBusy(null);
    }
  };

  const pinnedFullDoc = useMemo(
    () => (pinnedDoc ? officeDocs.find((d) => d.id === pinnedDoc.id) || null : null),
    [officeDocs, pinnedDoc]
  );

  // Floating Mini Dock when editing a VinaDoc/VinaSheet/VinaSlide side-by-side
  if (phase === 'in_room' && miniMode) {
    return (
      <div className="fixed bottom-4 right-4 z-[90] w-[320px] rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 bg-slate-800/90 border-b border-slate-700">
          <div className="min-w-0 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold truncate">{roomTitle}</div>
              <div className="text-[10px] text-slate-400 tabular-nums">
                {roomCode} · {formatTimer(elapsedSec)} · {participants.length} {isVi ? 'người' : 'in call'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMiniMode(false)}
            className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-200"
            title={isVi ? 'Mở rộng phòng họp' : 'Expand room'}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="relative h-28 bg-slate-950 flex items-center justify-center">
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className={`w-full h-full object-cover ${
              !screenSharing && videoEffect.mode === 'none' && mirrorCam ? 'scale-x-[-1]' : ''
            } ${camOff && !screenSharing ? 'hidden' : 'block'}`}
          />
          {camOff && !screenSharing && (
            <div className="text-xs text-slate-400 font-semibold">
              {isVi ? 'Camera đang tắt' : 'Camera off'}
            </div>
          )}
          {recording && (
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-[10px] font-bold">
              <Radio className="w-3 h-3 animate-pulse" /> REC {formatTimer(recordSec)}
            </span>
          )}
        </div>

        <div className="flex items-center justify-around px-2 py-2 bg-slate-900">
          <button
            type="button"
            onClick={toggleMic}
            className={`p-2 rounded-full ${micMuted ? 'bg-rose-600' : 'bg-slate-700 hover:bg-slate-600'}`}
          >
            {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={toggleCam}
            className={`p-2 rounded-full ${camOff ? 'bg-rose-600' : 'bg-slate-700 hover:bg-slate-600'}`}
          >
            {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setStageMode('whiteboard');
              setMiniMode(false);
            }}
            className="p-2 rounded-full bg-indigo-600 hover:bg-indigo-500"
            title={isVi ? 'Mở bảng trắng' : 'Whiteboard'}
          >
            <PenTool className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleLeaveRoom}
            className="p-2 rounded-full bg-rose-600 hover:bg-rose-500"
            title={isVi ? 'Rời phòng' : 'Leave'}
          >
            <PhoneOff className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[85] bg-slate-950/92 backdrop-blur-sm flex flex-col text-white overflow-hidden">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-900 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shrink-0 shadow">
            <Video className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold truncate">
                {phase === 'lobby' ? (isVi ? 'VinaMeet · Phòng họp trực tuyến' : 'VinaMeet Studio') : roomTitle}
              </h2>
              {phase === 'in_room' && isHostSelf && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                  <Crown className="w-3 h-3" /> {isVi ? 'Chủ trì' : 'Host'}
                </span>
              )}
              {phase === 'in_room' && roomLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                  <Lock className="w-3 h-3" /> {isVi ? 'Đã khóa' : 'Locked'}
                </span>
              )}
              {recording && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold animate-pulse">
                  <Radio className="w-3 h-3" /> REC {formatTimer(recordSec)}
                </span>
              )}
              {phase === 'in_room' && timerRemainingSec > 0 && (
                <button
                  type="button"
                  onClick={() => setSideTab('tools')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-600/90 text-white text-[10px] font-bold tabular-nums"
                  title={timerLabel}
                >
                  <Clock className="w-3 h-3" /> {formatTimer(timerRemainingSec)}
                </button>
              )}
              {phase === 'in_room' && (
                <span
                  className={`hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    transportMode === 'ws'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : transportMode === 'cloud'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {transportMode === 'ws'
                    ? isVi
                      ? 'WS Trực tiếp'
                      : 'Live WS'
                    : transportMode === 'cloud'
                    ? 'Cloud Realtime'
                    : isVi
                    ? 'Phòng cục bộ'
                    : 'Local'}
                </span>
              )}
            </div>
            {phase === 'in_room' && (
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="font-mono text-slate-300">{roomCode}</span>
                <span>·</span>
                <span className="tabular-nums">{formatTimer(elapsedSec)}</span>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      buildInviteLink(roomCode),
                      'link',
                      isVi ? 'Đã sao chép đường dẫn mời họp!' : 'Invite link copied!'
                    )
                  }
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-blue-300 font-semibold"
                >
                  {copiedKey === 'link' ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
                  {isVi ? 'Mời' : 'Invite'}
                </button>
                <button
                  type="button"
                  disabled={sharingBusy === 'chat'}
                  onClick={() => void handleQuickShareVinaChat()}
                  className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-900/70 hover:bg-indigo-800 text-indigo-200 font-semibold disabled:opacity-50"
                  title={isVi ? 'Gửi thẻ mời họp vào VinaChat' : 'Share to VinaChat'}
                >
                  <MessageCircle className="w-3 h-3" /> VinaChat
                </button>
                <button
                  type="button"
                  disabled={sharingBusy === 'book'}
                  onClick={() => void handleQuickShareVinaBook(false)}
                  className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-900/70 hover:bg-sky-800 text-sky-200 font-semibold disabled:opacity-50"
                  title={isVi ? 'Đăng lời mời họp lên VinaBook' : 'Post to VinaBook'}
                >
                  <Share2 className="w-3 h-3" /> VinaBook
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mode Switcher when in room */}
        {phase === 'in_room' && (
          <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-slate-800 border border-slate-700">
            <button
              type="button"
              onClick={() => setStageMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                stageMode === 'grid' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> {isVi ? 'Video' : 'Grid'}
            </button>
            <button
              type="button"
              onClick={() => setStageMode('whiteboard')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                stageMode === 'whiteboard' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" /> {isVi ? 'Bảng trắng' : 'Whiteboard'}
            </button>
            <button
              type="button"
              onClick={() => setStageMode('doc_split')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                stageMode === 'doc_split' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> {isVi ? 'Họp + Tài liệu' : 'Docs'}
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {phase === 'in_room' && (
            <button
              type="button"
              onClick={() => setMiniMode(true)}
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-300"
              title={isVi ? 'Thu nhỏ nổi để làm việc song song' : 'Minimize floating call'}
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (phase === 'in_room') handleLeaveRoom();
              onClose();
            }}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-300"
            title={isVi ? 'Đóng' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inline Share / Schedule Feedback Banner (always visible above modal content) */}
      {shareFeedback && (
        <div
          className={`px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 ${
            shareFeedback.kind === 'success'
              ? 'bg-emerald-950/90 border-emerald-600/50 text-emerald-100'
              : shareFeedback.kind === 'warn'
              ? 'bg-amber-950/90 border-amber-600/50 text-amber-100'
              : 'bg-rose-950/90 border-rose-600/50 text-rose-100'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0 flex-1">
            {shareFeedback.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span className="break-words">{shareFeedback.text}</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {shareFeedback.action === 'open_chat' && onOpenVinaChat && (
              <button
                type="button"
                onClick={() => {
                  if (phase === 'in_room') setMiniMode(true);
                  else onClose();
                  onOpenVinaChat();
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer"
              >
                {isVi ? 'Mở VinaChat →' : 'Open VinaChat →'}
              </button>
            )}
            {shareFeedback.action === 'open_book' && onOpenVinaBook && (
              <button
                type="button"
                onClick={() => {
                  if (phase === 'in_room') setMiniMode(true);
                  else onClose();
                  onOpenVinaBook();
                }}
                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer"
              >
                {isVi ? 'Xem VinaBook →' : 'View VinaBook →'}
              </button>
            )}
            {shareFeedback.action === 'sign_in' && onRequestSignIn && (
              <button
                type="button"
                onClick={() => onRequestSignIn()}
                className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold cursor-pointer"
              >
                {isVi ? 'Đăng nhập Google' : 'Sign in Google'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShareFeedback(null)}
              className="p-0.5 rounded hover:bg-white/10"
              aria-label="Đóng thông báo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* LOBBY / PRE-JOIN */}
      {phase === 'lobby' && (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-8 flex flex-col items-center">
          <div className="w-full max-w-5xl my-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left: Camera/Mic Preview */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl flex items-center justify-center">
                <video
                  ref={previewVideoRef}
                  autoPlay
                  muted
                  playsInline
                  onLoadedMetadata={(e) => {
                    e.currentTarget.play().catch(() => {});
                  }}
                  className={`w-full h-full object-cover object-center ${
                    mirrorCam && videoEffect.mode === 'none' ? 'scale-x-[-1]' : ''
                  } ${videoEffect.mode === 'none' ? camFilterClass : ''} ${
                    camOff || (!hasVideoTrack && videoEffect.mode !== 'avatar_robot') ? 'hidden' : 'block'
                  }`}
                />
                {(camOff || (!hasVideoTrack && videoEffect.mode !== 'avatar_robot')) && (
                  <div className="flex flex-col items-center gap-3 px-4 text-center">
                    <div
                      style={{ backgroundColor: myColorRef.current }}
                      className="w-20 h-20 rounded-full flex items-center justify-center text-3xl font-extrabold text-white shadow-lg"
                    >
                      {(displayName || 'U').charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm text-slate-300 font-semibold">
                      {!hasVideoTrack && mediaError
                        ? isVi
                          ? 'Chưa kết nối được Camera'
                          : 'Camera unavailable'
                        : isVi
                        ? 'Camera đang tắt'
                        : 'Camera is off'}
                    </span>
                  </div>
                )}

                {/* Audio level bar */}
                <div className="absolute top-3 left-3 flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-950/70 backdrop-blur text-[11px] font-semibold">
                  <div className="w-16 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                    <div
                      style={{ width: `${audioLevel}%` }}
                      className="h-full bg-emerald-400 transition-all duration-75"
                    />
                  </div>
                  <span className="text-slate-300">
                    {!hasAudioTrack
                      ? isVi
                        ? 'Chưa có Mic'
                        : 'No Mic'
                      : micMuted
                      ? isVi
                        ? 'Đã tắt mic'
                        : 'Muted'
                      : isVi
                      ? 'Mic hoạt động'
                      : 'Mic ready'}
                  </span>
                </div>

                {/* Camera Effect Pills in Lobby */}
                <div className="absolute top-3 right-3 flex items-center gap-1 bg-slate-950/70 backdrop-blur px-1.5 py-1 rounded-full">
                  <button
                    type="button"
                    onClick={() => setMirrorCam((m) => !m)}
                    className={`p-1 rounded-full ${mirrorCam ? 'text-blue-400' : 'text-slate-400'}`}
                    title={isVi ? 'Lật gương camera' : 'Mirror camera'}
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCamFilter((f) => (f === 'normal' ? 'soft' : f === 'soft' ? 'studio' : 'normal'))}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                      camFilter !== 'normal' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                    title={isVi ? 'Bộ lọc ánh sáng Camera' : 'Camera light filter'}
                  >
                    <Sparkles className="w-3 h-3" />
                    {camFilter === 'normal' ? (isVi ? 'Gốc' : 'Raw') : camFilter === 'soft' ? (isVi ? 'Mịn' : 'Soft') : 'Studio'}
                  </button>
                </div>

                {/* Controls overlay */}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void toggleMic()}
                    className={`p-3 rounded-full shadow-lg transition-colors ${
                      micMuted ? 'bg-rose-600 hover:bg-rose-500' : 'bg-slate-800/90 hover:bg-slate-700 border border-slate-600'
                    }`}
                  >
                    {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleCam()}
                    className={`p-3 rounded-full shadow-lg transition-colors ${
                      camOff || (!hasVideoTrack && videoEffect.mode !== 'avatar_robot')
                        ? 'bg-rose-600 hover:bg-rose-500'
                        : 'bg-slate-800/90 hover:bg-slate-700 border border-slate-600'
                    }`}
                  >
                    {camOff || (!hasVideoTrack && videoEffect.mode !== 'avatar_robot') ? (
                      <VideoOff className="w-5 h-5" />
                    ) : (
                      <Video className="w-5 h-5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEffectsPanel((v) => !v)}
                    className={`p-3 rounded-full shadow-lg transition-colors ${
                      showEffectsPanel || videoEffect.mode !== 'none'
                        ? 'bg-indigo-600 hover:bg-indigo-500 border border-indigo-400'
                        : 'bg-slate-800/90 hover:bg-slate-700 border border-slate-600'
                    }`}
                    title={isVi ? 'Phông nền, Che cắt & Robot ảo' : 'Background, Mask & Robot'}
                  >
                    {videoEffect.mode === 'avatar_robot' ? (
                      <Bot className="w-5 h-5" />
                    ) : (
                      <Sparkles className="w-5 h-5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void ensureLocalMedia(true)}
                    className="p-3 rounded-full shadow-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600"
                    title={isVi ? 'Thử kết nối lại Camera / Micro' : 'Retry camera & mic'}
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Quick 1-click Privacy / Background / Robot Bar in Lobby */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setVideoEffect((prev) => ({
                      ...prev,
                      mode: prev.mode === 'blur_strong' ? 'none' : 'blur_strong',
                    }))
                  }
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                    videoEffect.mode === 'blur_light' || videoEffect.mode === 'blur_strong'
                      ? 'bg-sky-600/25 border-sky-400 text-sky-100'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {isVi ? 'Làm mờ nền' : 'Blur BG'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setVideoEffect((prev) => ({
                      ...prev,
                      mode: prev.mode === 'bg_preset' ? 'none' : 'bg_preset',
                    }))
                  }
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                    videoEffect.mode === 'bg_preset' || videoEffect.mode === 'bg_custom'
                      ? 'bg-indigo-600/25 border-indigo-400 text-indigo-100'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {isVi ? 'Đổi phông nền' : 'Virtual BG'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setVideoEffect((prev) => ({
                      ...prev,
                      mode: prev.mode === 'mask_circle' ? 'none' : 'mask_circle',
                    }))
                  }
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                    videoEffect.mode === 'mask_circle' ||
                    videoEffect.mode === 'mask_card' ||
                    videoEffect.mode === 'mask_blur_all' ||
                    videoEffect.mode === 'mask_pixel'
                      ? 'bg-amber-600/25 border-amber-400 text-amber-100'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {isVi ? 'Che cắt' : 'Mask / Crop'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setVideoEffect((prev) => ({
                      ...prev,
                      mode: prev.mode === 'avatar_robot' ? 'none' : 'avatar_robot',
                    }))
                  }
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1 transition-colors ${
                    videoEffect.mode === 'avatar_robot'
                      ? 'bg-emerald-600/25 border-emerald-400 text-emerald-100'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  {isVi ? 'Đổi thành Robot' : 'Robot Avatar'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowEffectsPanel((v) => !v)}
                  className="ml-auto px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  {showEffectsPanel
                    ? isVi
                      ? 'Ẩn tùy chỉnh'
                      : 'Hide panel'
                    : isVi
                    ? 'Tùy chỉnh hiệu ứng'
                    : 'More effects'}
                </button>
              </div>

              {showEffectsPanel && (
                <VinaMeetEffectsPanel
                  isVi={isVi}
                  config={videoEffect}
                  aiStatus={effectAiStatus}
                  onChange={setVideoEffect}
                  onClose={() => setShowEffectsPanel(false)}
                  compact
                />
              )}

              {mediaError && (
                <div className="rounded-xl bg-amber-950/60 border border-amber-500/40 px-3.5 py-2.5 flex flex-wrap items-start justify-between gap-3 text-xs text-amber-100">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{mediaError}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isEmbeddedFrame && (
                      <a
                        href={`${window.location.origin}${window.location.pathname}${roomCode ? `?meet=${encodeURIComponent(roomCode)}` : ''}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shrink-0"
                      >
                        {isVi ? 'Mở tab mới' : 'Open tab'}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void ensureLocalMedia(true)}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold shrink-0"
                    >
                      {isVi ? 'Thử lại' : 'Retry'}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  {isVi
                    ? 'Hỗ trợ video nhóm, giơ tay, bình chọn, hỏi đáp, bảng trắng, chia sẻ màn hình & ghi hình'
                    : 'Group video, raise hand, polls, Q&A, whiteboard, screen share & recording'}
                </span>
                <span className={hasTurnServer ? 'text-emerald-400' : 'text-slate-400'}>
                  {hasTurnServer ? 'STUN + TURN' : 'STUN Ready'}
                </span>
              </div>
            </div>

            {/* Right: Create / Join / Schedule */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4 shadow-xl">
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    {isVi ? 'Bắt đầu hoặc tham gia cuộc họp' : 'Start or join a meeting'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isVi
                      ? 'Nhập mã phòng có sẵn hoặc tạo phòng mới chia sẻ link cho đồng đội.'
                      : 'Enter an existing code or create a new room.'}
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      {isVi ? 'Tên hiển thị của bạn' : 'Your display name'}
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      maxLength={60}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      {isVi ? 'Tiêu đề cuộc họp' : 'Meeting title'}
                    </label>
                    <input
                      type="text"
                      value={roomTitle}
                      maxLength={100}
                      onChange={(e) => setRoomTitle(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      {isVi ? 'Mã phòng họp' : 'Room code'}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={roomCode}
                        maxLength={24}
                        onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                        className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono uppercase tracking-wider text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setRoomCode(generateRoomCode())}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold border border-slate-700 whitespace-nowrap"
                      >
                        {isVi ? 'Tạo mã' : 'New'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            buildInviteLink(roomCode),
                            'lobby_link',
                            isVi ? 'Đã chép link mời họp!' : 'Link copied!'
                          )
                        }
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700"
                        title={isVi ? 'Sao chép link mời' : 'Copy invite link'}
                      >
                        {copiedKey === 'lobby_link' ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4 text-slate-300" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {lobbyError && (
                  <div className="px-3 py-2 rounded-lg bg-rose-950/70 border border-rose-700 text-xs text-rose-200">
                    {lobbyError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={joining}
                  onClick={() => void connectAndJoinRoom(roomCode, roomTitle)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-70 text-white text-sm font-bold shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                >
                  {joining ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
                  {joining
                    ? isVi
                      ? 'Đang kết nối phòng họp...'
                      : 'Connecting...'
                    : isVi
                    ? 'Vào phòng họp ngay'
                    : 'Join Meeting Now'}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={sharingBusy === 'chat'}
                    onClick={() => void handleQuickShareVinaChat()}
                    className="py-2 rounded-xl bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-700/60 text-indigo-200 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    {isVi ? 'Mời qua VinaChat' : 'Invite VinaChat'}
                  </button>
                  <button
                    type="button"
                    disabled={sharingBusy === 'book'}
                    onClick={() => void handleQuickShareVinaBook(false)}
                    className="py-2 rounded-xl bg-sky-950/70 hover:bg-sky-900 border border-sky-700/60 text-sky-200 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    {isVi ? 'Đăng lên VinaBook' : 'Post VinaBook'}
                  </button>
                </div>
              </div>

              {/* Quick Scheduler + Auto Reminder & Attendee Deploy */}
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                    <CalendarPlus className="w-4 h-4 text-blue-400" />
                    {isVi ? 'Lên lịch họp nhanh & tự nhắc lịch' : 'Quick schedule & auto-notify'}
                  </div>
                  <span className="text-[10px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                    <BellRing className="w-3 h-3" /> {isVi ? 'Đồng bộ Nhắc lịch' : 'Synced'}
                  </span>
                </div>
                <form onSubmit={(e) => void handleAddSchedule(e)} className="grid grid-cols-1 gap-2">
                  <input
                    type="text"
                    value={schedTitle}
                    onChange={(e) => setSchedTitle(e.target.value)}
                    placeholder={isVi ? 'Chủ đề (VD: Họp giao ban thứ Hai)...' : 'Meeting topic...'}
                    className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    value={schedAttendees}
                    onChange={(e) => setSchedAttendees(e.target.value)}
                    placeholder={isVi ? 'Email / tên thành viên mời (ngăn cách dấu phẩy)...' : 'Attendee emails/names (comma-separated)...'}
                    className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="datetime-local"
                      value={schedTime}
                      onChange={(e) => setSchedTime(e.target.value)}
                      className="flex-1 min-w-[160px] rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                    />
                    <select
                      value={schedRemindMin}
                      onChange={(e) => setSchedRemindMin(Number(e.target.value))}
                      className="rounded-lg bg-slate-950 border border-slate-700 px-2 py-1.5 text-xs text-slate-200"
                      title={isVi ? 'Thời điểm báo nhắc trước giờ họp' : 'Reminder lead time'}
                    >
                      <option value={5}>{isVi ? 'Nhắc -5p' : '-5 min'}</option>
                      <option value={10}>{isVi ? 'Nhắc -10p' : '-10 min'}</option>
                      <option value={15}>{isVi ? 'Nhắc -15p' : '-15 min'}</option>
                      <option value={30}>{isVi ? 'Nhắc -30p' : '-30 min'}</option>
                    </select>
                    <button
                      type="submit"
                      disabled={schedBusy}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      {schedBusy ? (isVi ? 'Đang tạo...' : 'Saving...') : isVi ? 'Tạo lịch' : 'Schedule'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-slate-300">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={schedAddReminder}
                        onChange={(e) => setSchedAddReminder(e.target.checked)}
                        className="accent-emerald-500"
                      />
                      <span>{isVi ? 'Gắn Nhắc lịch' : 'Add reminder'}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={schedAutoChat}
                        onChange={(e) => setSchedAutoChat(e.target.checked)}
                        className="accent-indigo-500"
                      />
                      <span>{isVi ? 'Tự gửi VinaChat' : 'Auto VinaChat'}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={schedAutoBook}
                        onChange={(e) => setSchedAutoBook(e.target.checked)}
                        className="accent-sky-500"
                      />
                      <span>{isVi ? 'Đăng VinaBook' : 'Auto VinaBook'}</span>
                    </label>
                  </div>
                </form>
                {schedules.length > 0 && (
                  <div className="max-h-44 overflow-y-auto space-y-1.5 pt-1">
                    {schedules.map((s) => {
                      const emails = (s.attendees || []).filter((x) => x.includes('@'));
                      const inviteUrl = buildInviteLink(s.roomId);
                      const mailtoHref = `mailto:${encodeURIComponent(emails.join(','))}?subject=${encodeURIComponent(
                        `[Mời họp VinaMeet] ${s.title}`
                      )}&body=${encodeURIComponent(
                        `Kính mời anh/chị tham gia cuộc họp: ${s.title}\nThời gian: ${s.startIso.replace('T', ' ')}\nMã phòng: ${s.roomId}\nLink tham gia: ${inviteUrl}`
                      )}`;
                      return (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-slate-200 truncate">{s.title}</div>
                            <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              <span>{s.startIso.replace('T', ' ')}</span>
                              <span className="font-mono text-slate-300">{s.roomId}</span>
                              {s.remindMinutesBefore ? (
                                <span className="text-emerald-400">· 🔔 -{s.remindMinutesBefore}p</span>
                              ) : null}
                              {(s.attendees?.length || 0) > 0 && (
                                <span className="text-blue-300">· {s.attendees!.length} TV</span>
                              )}
                              {s.sentToVinaChat && <span className="text-indigo-300">· Chat ✓</span>}
                              {s.sentToVinaBook && <span className="text-sky-300">· Feed ✓</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void connectAndJoinRoom(s.roomId, s.title)}
                              className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px]"
                            >
                              {isVi ? 'Vào' : 'Join'}
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadMeetingIcs(s)}
                              className="p-1 rounded hover:bg-slate-800 text-emerald-400"
                              title={isVi ? 'Tải tệp lịch (.ics) để thêm vào Lịch điện thoại/máy tính' : 'Download .ics'}
                            >
                              <Download className="w-3 h-3" />
                            </button>
                            {emails.length > 0 && (
                              <a
                                href={mailtoHref}
                                className="p-1 rounded hover:bg-slate-800 text-amber-300"
                                title={isVi ? `Gửi email mời tới ${emails.length} thành viên` : 'Email attendees'}
                              >
                                <Mail className="w-3 h-3" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                copyText(
                                  inviteUrl,
                                  s.id,
                                  isVi ? 'Đã chép link lịch họp!' : 'Schedule link copied!'
                                )
                              }
                              className="p-1 rounded hover:bg-slate-800 text-slate-300"
                              title={isVi ? 'Chép link mời họp' : 'Copy invite link'}
                            >
                              {copiedKey === s.id ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSchedules((prev) => prev.filter((x) => x.id !== s.id))}
                              className="p-1 rounded hover:bg-slate-800 text-rose-400"
                              title={isVi ? 'Xóa lịch' : 'Delete schedule'}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WAITING ROOM */}
      {phase === 'waiting' && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-blue-600/20 text-blue-400 flex items-center justify-center animate-pulse">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-extrabold">
              {isVi ? 'Đang chờ chủ trì duyệt vào phòng' : 'Waiting for host approval'}
            </h3>
            <p className="text-xs text-slate-400">
              {isVi
                ? `Bạn đã yêu cầu vào "${roomTitle}" (${roomCode}). Hệ thống sẽ tự đưa bạn vào ngay khi chủ trì nhấn Duyệt.`
                : `Requested access to "${roomTitle}" (${roomCode}).`}
            </p>
            <button
              type="button"
              onClick={handleLeaveRoom}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold"
            >
              {isVi ? 'Hủy yêu cầu' : 'Cancel'}
            </button>
          </div>
        </div>
      )}

      {/* IN-ROOM */}
      {phase === 'in_room' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Audio autoplay unlock banner */}
          {audioBlocked && (
            <div className="px-4 py-2 bg-blue-600/20 border-b border-blue-500/40 flex items-center justify-between gap-2 text-xs shrink-0">
              <span className="inline-flex items-center gap-2 text-blue-100 font-semibold">
                <Volume2 className="w-4 h-4 text-blue-300" />
                {isVi
                  ? 'Trình duyệt tạm chặn âm thanh tự động. Nhấn để nghe tiếng đồng đội.'
                  : 'Browser paused autoplay audio. Click to unmute call audio.'}
              </span>
              <button
                type="button"
                onClick={() => {
                  document.querySelectorAll('audio').forEach((a) => {
                    a.play().catch(() => {});
                  });
                  setAudioBlocked(false);
                }}
                className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px]"
              >
                {isVi ? 'Bật âm thanh' : 'Enable audio'}
              </button>
            </div>
          )}

          {/* Raised hand live queue banner */}
          {raisedHandPeers.length > 0 && (
            <div className="px-4 py-1.5 bg-amber-500/15 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
              <span className="font-semibold text-amber-200 inline-flex items-center gap-1.5">
                <Hand className="w-4 h-4 text-amber-400 animate-bounce" />
                {isVi
                  ? `${raisedHandPeers.length} người đang giơ tay: ${raisedHandPeers.map((p) => p.name).join(', ')}`
                  : `${raisedHandPeers.length} hand(s) raised: ${raisedHandPeers.map((p) => p.name).join(', ')}`}
              </span>
              {isHostSelf && (
                <button
                  type="button"
                  onClick={() => sendWs({ type: 'meet:host_action', action: 'lower_all_hands' })}
                  className="px-2.5 py-0.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold"
                >
                  {isVi ? 'Hạ tay tất cả' : 'Lower all'}
                </button>
              )}
            </div>
          )}

          {/* In-room camera error banner */}
          {mediaError && (
            <div className="px-4 py-1.5 bg-rose-950/70 border-b border-rose-700/50 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-100 shrink-0">
              <span className="inline-flex items-center gap-2 min-w-0 flex-1">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="truncate">{mediaError}</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {isEmbeddedFrame && (
                  <a
                    href={`${window.location.origin}${window.location.pathname}${roomCode ? `?meet=${encodeURIComponent(roomCode)}` : ''}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold"
                  >
                    {isVi ? 'Mở tab mới' : 'Open tab'}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void retryMediaAndSyncPeers()}
                  className="px-2.5 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold"
                >
                  {isVi ? 'Thử lại' : 'Retry'}
                </button>
                <button type="button" onClick={() => setMediaError('')} className="p-0.5 hover:bg-rose-900 rounded">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Host waiting-room approval toast */}
          {isHostSelf && waitingList.length > 0 && (
            <div className="px-4 py-2 bg-amber-500/15 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
              <span className="font-semibold text-amber-200 inline-flex items-center gap-1.5">
                <UserCheck className="w-4 h-4" />
                {isVi
                  ? `${waitingList.length} người đang ở phòng chờ: ${waitingList.map((w) => w.name).join(', ')}`
                  : `${waitingList.length} waiting to join`}
              </span>
              <div className="flex items-center gap-1.5">
                {waitingList.map((w) => (
                  <div key={w.clientId} className="inline-flex items-center gap-1 bg-slate-900/90 px-2 py-1 rounded-lg">
                    <span className="text-[11px] font-semibold">{w.name}</span>
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'meet:host_action', action: 'admit', targetClientId: w.clientId })}
                      className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold"
                    >
                      {isVi ? 'Duyệt' : 'Admit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'meet:host_action', action: 'deny', targetClientId: w.clientId })}
                      className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold"
                    >
                      {isVi ? 'Từ chối' : 'Deny'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Main stage + optional right drawer */}
          <div className="flex-1 min-h-0 flex overflow-hidden relative">
            {/* Floating Emoji Reactions */}
            <div className="pointer-events-none fixed bottom-24 left-8 z-40 flex flex-col gap-1.5">
              {reactions.map((rx) => (
                <div
                  key={rx.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700 text-sm shadow-lg animate-bounce"
                >
                  <span>{rx.emoji}</span>
                  <span className="text-[10px] font-semibold text-slate-300">{rx.senderName}</span>
                </div>
              ))}
            </div>

            {/* Center Stage */}
            <div className="flex-1 min-w-0 min-h-0 p-3 flex flex-col gap-2.5 overflow-hidden">
              {/* Mobile mode pills */}
              <div className="flex md:hidden items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setStageMode('grid')}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold ${
                    stageMode === 'grid' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  Video
                </button>
                <button
                  type="button"
                  onClick={() => setStageMode('whiteboard')}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold ${
                    stageMode === 'whiteboard' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  {isVi ? 'Bảng trắng' : 'Board'}
                </button>
                <button
                  type="button"
                  onClick={() => setStageMode('doc_split')}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold ${
                    stageMode === 'doc_split' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  {isVi ? 'Tài liệu' : 'Docs'}
                </button>
              </div>

              {stageMode === 'whiteboard' ? (
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2.5 overflow-hidden">
                  <div className="flex-1 min-h-0">
                    <VinaMeetWhiteboard
                      items={wbItems}
                      cursors={wbCursors}
                      selfName={displayName || defaultName}
                      roomTitle={roomTitle}
                      isVi={isVi}
                      onAddItem={(item) => {
                        setWbItems((prev) => (prev.some((x) => x.id === item.id) ? prev : [...prev, item]));
                        sendWs({ type: 'meet:wb_add', item });
                      }}
                      onUpdateItem={(item) => {
                        setWbItems((prev) => prev.map((x) => (x.id === item.id ? item : x)));
                        sendWs({ type: 'meet:wb_update', item });
                      }}
                      onDeleteItem={(id) => {
                        setWbItems((prev) => prev.filter((x) => x.id !== id));
                        sendWs({ type: 'meet:wb_delete', id });
                      }}
                      onClearBoard={() => {
                        setWbItems([]);
                        sendWs({ type: 'meet:wb_clear' });
                      }}
                      onCursorMove={(x, y) => sendWs({ type: 'meet:wb_cursor', x, y })}
                      onCreatePptDoc={onCreatePptDoc}
                      onNotify={onNotify}
                    />
                  </div>
                  {/* Compact vertical participant strip beside whiteboard */}
                  <div className="hidden lg:flex flex-col gap-2 w-48 shrink-0 overflow-y-auto">
                    <div className="relative h-28 rounded-xl overflow-hidden bg-slate-800 border border-slate-700 shrink-0 flex items-center justify-center">
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className={`w-full h-full object-cover ${
                          !screenSharing && videoEffect.mode === 'none' && mirrorCam ? 'scale-x-[-1]' : ''
                        } ${camOff && !screenSharing ? 'hidden' : 'block'}`}
                      />
                      {camOff && !screenSharing && (
                        <span className="text-[11px] font-bold text-slate-300">{displayName}</span>
                      )}
                      <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-[10px] font-semibold">
                        {isVi ? 'Bạn' : 'You'}
                      </span>
                    </div>
                    {remotePeers.map((p) => (
                      <div key={p.clientId} className="h-28 shrink-0">
                        <RemoteVideoTile
                          participant={p}
                          stream={remoteStreams[p.clientId] || null}
                          connState={peerConnStates[p.clientId]}
                          pinned={pinnedPeerId === p.clientId}
                          isHostSelf={isHostSelf}
                          isVi={isVi}
                          onPin={() => setPinnedPeerId(pinnedPeerId === p.clientId ? null : p.clientId)}
                          onMutePeer={() => sendWs({ type: 'meet:host_action', action: 'mute_req', targetClientId: p.clientId })}
                          onLowerHandPeer={() => sendWs({ type: 'meet:host_action', action: 'lower_hand', targetClientId: p.clientId })}
                          onKickPeer={() => sendWs({ type: 'meet:host_action', action: 'kick', targetClientId: p.clientId })}
                          onAudioBlocked={() => setAudioBlocked(true)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : stageMode === 'doc_split' ? (
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 overflow-hidden">
                  <div className="flex-1 min-h-0 rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col gap-3 overflow-y-auto">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold">
                          {isVi ? 'Tài liệu cộng tác trong phòng họp' : 'Shared Meeting Document'}
                        </h3>
                        <p className="text-xs text-slate-400">
                          {isVi
                            ? 'Ghim VinaDoc / VinaSheet / VinaSlide cho cả phòng hoặc thu nhỏ cuộc họp để cùng chỉnh sửa trực tiếp.'
                            : 'Pin a workspace document for everyone or minimize call to co-edit directly.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowDocPicker((v) => !v)}
                        className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold"
                      >
                        {isVi ? 'Chọn tài liệu ghim' : 'Pin document'}
                      </button>
                    </div>

                    {pinnedDoc ? (
                      <div className="rounded-xl bg-slate-950 border border-blue-500/40 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center shrink-0">
                              {pinnedDoc.type === 'excel' ? (
                                <FileSpreadsheet className="w-5 h-5" />
                              ) : pinnedDoc.type === 'ppt' ? (
                                <Presentation className="w-5 h-5" />
                              ) : (
                                <FileText className="w-5 h-5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-sm truncate">{pinnedDoc.title}</div>
                              <div className="text-[11px] text-slate-400">
                                {isVi ? `Chia sẻ bởi ${pinnedDoc.sharedBy}` : `Shared by ${pinnedDoc.sharedBy}`}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {onOpenDoc && pinnedFullDoc && (
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenDoc(pinnedDoc.id);
                                  setMiniMode(true);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                {isVi ? 'Mở sửa song song' : 'Co-edit live'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => sendWs({ type: 'meet:pin_doc', doc: null })}
                              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400"
                              title={isVi ? 'Bỏ ghim' : 'Unpin'}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {pinnedFullDoc && pinnedFullDoc.type === 'word' && (
                          <div className="rounded-lg bg-white text-slate-800 p-4 text-xs leading-relaxed max-h-72 overflow-y-auto whitespace-pre-wrap">
                            {String((pinnedFullDoc.payload as WordPayload)?.html || '')
                              .replace(/<[^>]+>/g, ' ')
                              .replace(/\s+/g, ' ')
                              .trim()
                              .slice(0, 2200) || (isVi ? 'Tài liệu trống' : 'Empty document')}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
                        <FileText className="w-9 h-9 mb-2 opacity-60" />
                        <div className="text-sm font-semibold">
                          {isVi ? 'Chưa có tài liệu nào được ghim' : 'No pinned document yet'}
                        </div>
                      </div>
                    )}

                    {(showDocPicker || !pinnedDoc) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pt-1">
                        {officeDocs.slice(0, 18).map((doc) => (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => {
                              sendWs({
                                type: 'meet:pin_doc',
                                doc: { id: doc.id, title: doc.title, type: doc.type },
                              });
                              setShowDocPicker(false);
                            }}
                            className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-left"
                          >
                            {doc.type === 'excel' ? (
                              <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : doc.type === 'ppt' ? (
                              <Presentation className="w-4 h-4 text-amber-400 shrink-0" />
                            ) : (
                              <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                            )}
                            <span className="text-xs font-semibold truncate">{doc.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Compact video column */}
                  <div className="lg:w-64 flex lg:flex-col gap-2 overflow-auto shrink-0">
                    <div className="relative h-36 rounded-xl overflow-hidden bg-slate-800 border border-slate-700 shrink-0 flex items-center justify-center">
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className={`w-full h-full object-cover ${
                          !screenSharing && videoEffect.mode === 'none' && mirrorCam ? 'scale-x-[-1]' : ''
                        } ${camOff && !screenSharing ? 'hidden' : 'block'}`}
                      />
                      {camOff && !screenSharing && (
                        <span className="text-xs font-bold text-slate-300">{displayName}</span>
                      )}
                      <span className="absolute bottom-1.5 left-2 px-2 py-0.5 rounded bg-slate-900/75 text-[10px] font-semibold">
                        {isVi ? 'Bạn' : 'You'}
                      </span>
                    </div>
                    {remotePeers.map((p) => (
                      <div key={p.clientId} className="h-36 shrink-0 min-w-[160px]">
                        <RemoteVideoTile
                          participant={p}
                          stream={remoteStreams[p.clientId] || null}
                          connState={peerConnStates[p.clientId]}
                          pinned={pinnedPeerId === p.clientId}
                          isHostSelf={isHostSelf}
                          isVi={isVi}
                          onPin={() => setPinnedPeerId(pinnedPeerId === p.clientId ? null : p.clientId)}
                          onMutePeer={() => sendWs({ type: 'meet:host_action', action: 'mute_req', targetClientId: p.clientId })}
                          onLowerHandPeer={() => sendWs({ type: 'meet:host_action', action: 'lower_hand', targetClientId: p.clientId })}
                          onKickPeer={() => sendWs({ type: 'meet:host_action', action: 'kick', targetClientId: p.clientId })}
                          onAudioBlocked={() => setAudioBlocked(true)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                /* Video Grid */
                <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
                  {pinnedDoc && (
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-blue-600/15 border border-blue-500/40 text-xs shrink-0">
                      <span className="inline-flex items-center gap-2 font-semibold truncate">
                        <Pin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <span className="truncate">{pinnedDoc.title}</span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onOpenDoc && pinnedFullDoc && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenDoc(pinnedDoc.id);
                              setMiniMode(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold"
                          >
                            {isVi ? 'Mở sửa' : 'Open'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setStageMode('doc_split')}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold"
                        >
                          {isVi ? 'Xem' : 'View'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setVideoLayout((l) => (l === 'grid' ? 'spotlight' : 'grid'))}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-slate-300"
                    >
                      {videoLayout === 'grid' ? (isVi ? 'Chế độ Tập trung' : 'Spotlight') : isVi ? 'Chế độ Lưới' : 'Grid'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMirrorCam((m) => !m)}
                      className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                      title={isVi ? 'Lật gương' : 'Mirror'}
                    >
                      <FlipHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleTogglePiP()}
                      className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                      title={isVi ? 'Hình trong Hình (PiP)' : 'PiP'}
                    >
                      <PictureInPicture2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div
                    className={`flex-1 min-h-0 grid content-center items-stretch justify-items-stretch ${
                      videoLayout === 'spotlight' && remotePeers.length > 0
                        ? 'grid-cols-1 lg:grid-cols-4'
                        : gridColsClass
                    } gap-3 auto-rows-fr`}
                  >
                    {/* Self Tile */}
                    <div
                      className={`relative w-full h-full rounded-2xl overflow-hidden bg-slate-800 border flex items-center justify-center min-h-[180px] ${
                        handRaised ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-slate-700/80'
                      } ${
                        videoLayout === 'spotlight' && remotePeers.length > 0 && !pinnedPeerId
                          ? 'lg:col-span-3'
                          : ''
                      }`}
                    >
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        onLoadedMetadata={(e) => {
                          e.currentTarget.play().catch(() => {});
                        }}
                        className={`w-full h-full ${
                          screenSharing
                            ? 'object-contain object-center bg-slate-950'
                            : `object-cover object-center ${mirrorCam && videoEffect.mode === 'none' ? 'scale-x-[-1]' : ''} ${
                                videoEffect.mode === 'none' ? camFilterClass : ''
                              }`
                        } ${
                          (!hasVideoTrack && videoEffect.mode !== 'avatar_robot') || camOff
                            ? !screenSharing
                              ? 'hidden'
                              : 'block'
                            : 'block'
                        }`}
                      />
                      {(((!hasVideoTrack && videoEffect.mode !== 'avatar_robot') || camOff) && !screenSharing) && (
                        <div className="flex flex-col items-center gap-2">
                          <div
                            style={{ backgroundColor: myColorRef.current }}
                            className="w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-extrabold"
                          >
                            {(displayName || 'U').charAt(0).toUpperCase()}
                          </div>
                          <span className="text-xs text-slate-300 font-semibold">{displayName}</span>
                          {!hasVideoTrack && (
                            <button
                              type="button"
                              onClick={() => void toggleCam()}
                              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold"
                            >
                              {isVi ? 'Bật lại Camera' : 'Retry Camera'}
                            </button>
                          )}
                        </div>
                      )}
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        {handRaised && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                            <Hand className="w-3 h-3" /> {isVi ? 'Giơ tay' : 'Raised'}
                          </span>
                        )}
                        {screenSharing && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                            <MonitorUp className="w-3 h-3" /> {isVi ? 'Đang chia sẻ màn hình' : 'Sharing'}
                          </span>
                        )}
                      </div>
                      <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-semibold">
                        {isHostSelf && <Crown className="w-3 h-3 text-amber-400" />}
                        {micMuted ? <MicOff className="w-3 h-3 text-rose-400" /> : <Mic className="w-3 h-3 text-emerald-400" />}
                        <span>{displayName} ({isVi ? 'Bạn' : 'You'})</span>
                      </div>
                    </div>

                    {/* Remote Tiles */}
                    {remotePeers.map((p) => (
                      <div
                        key={p.clientId}
                        className={`w-full h-full min-h-0 flex ${
                          videoLayout === 'spotlight' && pinnedPeerId === p.clientId
                            ? 'lg:col-span-3'
                            : ''
                        }`}
                      >
                        <RemoteVideoTile
                          participant={p}
                          stream={remoteStreams[p.clientId] || null}
                          connState={peerConnStates[p.clientId]}
                          pinned={pinnedPeerId === p.clientId}
                          isHostSelf={isHostSelf}
                          isVi={isVi}
                          onPin={() => setPinnedPeerId(pinnedPeerId === p.clientId ? null : p.clientId)}
                          onMutePeer={() => sendWs({ type: 'meet:host_action', action: 'mute_req', targetClientId: p.clientId })}
                          onLowerHandPeer={() => sendWs({ type: 'meet:host_action', action: 'lower_hand', targetClientId: p.clientId })}
                          onKickPeer={() => sendWs({ type: 'meet:host_action', action: 'kick', targetClientId: p.clientId })}
                          onAudioBlocked={() => setAudioBlocked(true)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Side Drawer: Chat / People / Polls / Q&A / Tools / Minutes */}
            {sideTab && (
              <div className="w-full sm:w-80 lg:w-[400px] bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 z-30 absolute sm:static inset-0">
                <div className="flex items-center justify-between px-2.5 py-2 border-b border-slate-800 gap-1">
                  <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
                    {(
                      [
                        { id: 'chat', label: 'Chat' },
                        { id: 'people', label: `${isVi ? 'Người' : 'People'} (${participants.length})` },
                        { id: 'polls', label: isVi ? 'Chọn' : 'Polls' },
                        { id: 'qa', label: 'Q&A' },
                        { id: 'tools', label: isVi ? 'Công cụ' : 'Tools' },
                        { id: 'notes', label: isVi ? 'Biên bản' : 'Notes' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSideTab(t.id)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                          sideTab === t.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSideTab(null)}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {sideTab === 'chat' && (
                  <div className="flex-1 min-h-0 flex flex-col">
                    {pinnedChatMsg && (
                      <div className="px-3 py-1.5 bg-blue-950/60 border-b border-blue-500/30 flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Pin className="w-3 h-3 text-blue-400 shrink-0" />
                          <span className="truncate text-blue-100">
                            <strong>{pinnedChatMsg.senderName}:</strong> {pinnedChatMsg.text}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'meet:chat_pin', messageId: null })}
                          className="text-slate-400 hover:text-white shrink-0"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
                      {chatMessages.length === 0 ? (
                        <div className="text-center text-xs text-slate-500 pt-10">
                          {isVi ? 'Chưa có tin nhắn nào trong phòng họp.' : 'No messages yet.'}
                        </div>
                      ) : (
                        chatMessages.map((m) => (
                          <div key={m.id} className="space-y-0.5 group">
                            <div className="flex items-center justify-between gap-1.5 text-[10px]">
                              <div className="flex items-center gap-1.5">
                                <span style={{ color: m.senderColor }} className="font-bold">
                                  {m.senderName}
                                </span>
                                <span className="text-slate-500">
                                  {new Date(m.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => sendWs({ type: 'meet:chat_pin', messageId: m.id })}
                                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-blue-400"
                                title={isVi ? 'Ghim tin nhắn' : 'Pin message'}
                              >
                                <Pin className="w-3 h-3" />
                              </button>
                            </div>
                            <div
                              className={`rounded-xl px-3 py-1.5 text-xs text-slate-100 whitespace-pre-wrap break-words ${
                                pinnedChatId === m.id ? 'bg-blue-900/50 border border-blue-500/40' : 'bg-slate-800'
                              }`}
                            >
                              {m.text}
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={chatEndRef} />
                    </div>
                    <div className="px-2.5 pt-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {['Đồng ý 👍', 'Nghe rõ rồi', 'Xin phát biểu 🙋', 'Đang ghi nhận'].map((quick) => (
                        <button
                          key={quick}
                          type="button"
                          onClick={() =>
                            sendWs({
                              type: 'meet:chat',
                              id: `mc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                              text: quick,
                            })
                          }
                          className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-slate-300 whitespace-nowrap"
                        >
                          {quick}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={sendChatMessage} className="p-2.5 border-t border-slate-800 flex gap-2 mt-1.5">
                      <input
                        type="text"
                        value={chatDraft}
                        maxLength={1000}
                        onChange={(e) => setChatDraft(e.target.value)}
                        placeholder={isVi ? 'Nhắn tin trong phòng họp...' : 'Send a message...'}
                        className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="submit"
                        className="p-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                )}

                {(sideTab === 'polls' || sideTab === 'qa' || sideTab === 'tools') && (
                  <VinaMeetToolsPanel
                    mode={sideTab}
                    isVi={isVi}
                    isHostSelf={isHostSelf}
                    selfUserId={user?.uid || selfClientId}
                    selfClientId={selfClientId}
                    polls={polls}
                    qaItems={qaItems}
                    agenda={agenda}
                    timerRemainingSec={timerRemainingSec}
                    timerLabel={timerLabel}
                    onCreatePoll={(question, options) =>
                      sendWs({ type: 'meet:poll_create', id: `poll_${Date.now()}`, question, options })
                    }
                    onVotePoll={(pollId, optionId) => sendWs({ type: 'meet:poll_vote', pollId, optionId })}
                    onClosePoll={(pollId, closed) => sendWs({ type: 'meet:poll_close', pollId, closed })}
                    onAddQa={(question) => sendWs({ type: 'meet:qa_add', id: `qa_${Date.now()}`, question })}
                    onUpvoteQa={(qaId) => sendWs({ type: 'meet:qa_upvote', qaId })}
                    onToggleQaAnswered={(qaId, answered) => sendWs({ type: 'meet:qa_answer', qaId, answered })}
                    onAddAgenda={(text, minutes) =>
                      sendWs({ type: 'meet:agenda_add', id: `ag_${Date.now()}`, text, minutes })
                    }
                    onToggleAgenda={(id) => sendWs({ type: 'meet:agenda_toggle', id })}
                    onDeleteAgenda={(id) => sendWs({ type: 'meet:agenda_delete', id })}
                    onSetTimer={(durationSec, label) => sendWs({ type: 'meet:timer_set', durationSec, label })}
                    onAppendNotes={(line) => {
                      const next = sharedNotes.trim() ? `${sharedNotes.trim()}\n- ${line}` : `- ${line}`;
                      handleNotesChange(next);
                    }}
                    onNotify={onNotify}
                  />
                )}

                {sideTab === 'people' && (
                  <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
                    {isHostSelf && (
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                        <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                          <Crown className="w-3.5 h-3.5" /> {isVi ? 'Quyền điều hành chủ trì' : 'Host controls'}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => sendWs({ type: 'meet:host_action', action: 'lock', value: !roomLocked })}
                            className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold ${
                              roomLocked ? 'bg-rose-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                            }`}
                          >
                            {roomLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                            {roomLocked ? (isVi ? 'Mở khóa' : 'Unlock') : isVi ? 'Khóa phòng' : 'Lock'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              sendWs({ type: 'meet:host_action', action: 'waiting_room', value: !waitingEnabled })
                            }
                            className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold ${
                              waitingEnabled ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                            }`}
                          >
                            <ShieldCheck className="w-3 h-3" />
                            {waitingEnabled ? (isVi ? 'Bật chờ' : 'Lobby On') : isVi ? 'Phòng chờ' : 'Lobby Off'}
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => sendWs({ type: 'meet:host_action', action: 'mute_all' })}
                            className="py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-200 text-[11px] font-bold flex items-center justify-center gap-1"
                          >
                            <VolumeX className="w-3.5 h-3.5" /> {isVi ? 'Tắt mic hết' : 'Mute all'}
                          </button>
                          <button
                            type="button"
                            onClick={() => sendWs({ type: 'meet:host_action', action: 'lower_all_hands' })}
                            className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1"
                          >
                            <Hand className="w-3.5 h-3.5 text-amber-400" /> {isVi ? 'Hạ tay hết' : 'Lower all'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      {participants.map((p) => (
                        <div
                          key={p.clientId}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-800/70 border border-slate-700/60"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              style={{ backgroundColor: p.color }}
                              className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                            >
                              {p.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate flex items-center gap-1">
                                {p.name}
                                {p.clientId === selfClientId && <span className="text-[10px] text-slate-400">({isVi ? 'Bạn' : 'You'})</span>}
                                {p.isHost && <Crown className="w-3 h-3 text-amber-400" />}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {p.handRaised && <Hand className="w-3.5 h-3.5 text-amber-400" />}
                            {p.micMuted ? <MicOff className="w-3.5 h-3.5 text-rose-400" /> : <Mic className="w-3.5 h-3.5 text-emerald-400" />}
                            {isHostSelf && p.clientId !== selfClientId && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    sendWs({ type: 'meet:host_action', action: 'mute_req', targetClientId: p.clientId })
                                  }
                                  className="p-1 rounded hover:bg-slate-700 text-amber-300"
                                  title={isVi ? 'Tắt mic' : 'Mute'}
                                >
                                  <VolumeX className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    sendWs({ type: 'meet:host_action', action: 'kick', targetClientId: p.clientId })
                                  }
                                  className="p-1 rounded hover:bg-slate-700 text-rose-400"
                                  title={isVi ? 'Mời rời phòng' : 'Kick'}
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {sideTab === 'notes' && (
                  <div className="flex-1 min-h-0 flex flex-col p-3 gap-2.5 overflow-y-auto">
                    <div className="text-[11px] text-slate-400">
                      {isVi
                        ? 'Ghi chú đồng bộ trực tiếp cho cả phòng. Gõ dòng bắt đầu bằng "Tên: nội dung sẽ..." hoặc "Chốt: ..." để tự tách đầu việc.'
                        : 'Live shared notes. Start lines with "Name: will..." or "Agreed: ..." to auto-extract actions.'}
                    </div>
                    <textarea
                      value={sharedNotes}
                      onChange={(e) => handleNotesChange(e.target.value)}
                      rows={10}
                      placeholder={
                        isVi
                          ? 'VD:\nChốt: Phát hành bản cập nhật trước 30/12.\nMinh: Sẽ hoàn thiện báo cáo tài chính Quý IV.\nHà: Phụ trách kiểm thử trên điện thoại.'
                          : 'Shared meeting minutes...'
                      }
                      className="flex-1 min-h-[180px] rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    />
                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1 text-[11px]">
                      <div className="flex items-center justify-between text-slate-300 font-semibold">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          {isVi ? 'Tự phát hiện:' : 'Detected:'}
                        </span>
                        <span>
                          {parsedMinutes.decisions.length} {isVi ? 'quyết định' : 'decisions'} · {parsedMinutes.actions.length}{' '}
                          {isVi ? 'đầu việc' : 'actions'}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {onCreateWordDoc && (
                        <button
                          type="button"
                          onClick={handleExportMinutesToVinaDoc}
                          className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          {isVi ? 'Xuất Biên bản VinaDoc' : 'Export VinaDoc Minutes'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handlePushActionsToVinaTask}
                        className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <KanbanSquare className="w-3.5 h-3.5" />
                        {isVi ? 'Đẩy đầu việc sang VinaTask' : 'Push to VinaTask'}
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={sharingBusy === 'chat'}
                          onClick={() => void handleQuickShareVinaChat()}
                          className="py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          VinaChat
                        </button>
                        <button
                          type="button"
                          disabled={sharingBusy === 'book'}
                          onClick={() => void handleQuickShareVinaBook(true)}
                          className="py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          {isVi ? 'Đăng VinaBook' : 'VinaBook'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Control Bar */}
          <div className="relative px-3 py-2.5 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-2 shrink-0 flex-wrap">
            <div className="hidden xl:flex items-center gap-2 text-[11px] text-slate-400 min-w-[160px]">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="font-mono text-slate-300">{roomCode}</span>
              <span>·</span>
              <span>{participants.length} {isVi ? 'thành viên' : 'people'}</span>
            </div>

            <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-1 flex-wrap">
              <button
                type="button"
                onClick={toggleMic}
                title={isVi ? 'Bật / Tắt Micro' : 'Toggle Mic'}
                className={`p-2.5 rounded-full transition-colors ${
                  micMuted ? 'bg-rose-600 hover:bg-rose-500' : 'bg-slate-800 hover:bg-slate-700'
                }`}
              >
                {micMuted ? <MicOff className="w-4 h-4 sm:w-5 sm:h-5" /> : <Mic className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>

              <button
                type="button"
                onClick={toggleCam}
                title={isVi ? 'Bật / Tắt Camera' : 'Toggle Camera'}
                className={`p-2.5 rounded-full transition-colors ${
                  camOff ? 'bg-rose-600 hover:bg-rose-500' : 'bg-slate-800 hover:bg-slate-700'
                }`}
              >
                {camOff ? <VideoOff className="w-4 h-4 sm:w-5 sm:h-5" /> : <Video className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowEffectsPanel((v) => !v)}
                  title={isVi ? 'Phông nền, Che cắt & Robot ảo' : 'Background, Mask & Robot'}
                  className={`p-2.5 rounded-full transition-colors ${
                    showEffectsPanel || videoEffect.mode !== 'none'
                      ? videoEffect.mode === 'avatar_robot'
                        ? 'bg-emerald-600 hover:bg-emerald-500'
                        : 'bg-indigo-600 hover:bg-indigo-500'
                      : 'bg-slate-800 hover:bg-slate-700'
                  }`}
                >
                  {videoEffect.mode === 'avatar_robot' ? (
                    <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
                  ) : (
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                </button>
                {showEffectsPanel && (
                  <div className="fixed sm:absolute bottom-16 sm:bottom-14 left-2 right-2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[460px] z-[95]">
                    <VinaMeetEffectsPanel
                      isVi={isVi}
                      config={videoEffect}
                      aiStatus={effectAiStatus}
                      onChange={setVideoEffect}
                      onClose={() => setShowEffectsPanel(false)}
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void toggleScreenShare()}
                title={isVi ? 'Chia sẻ màn hình' : 'Share Screen'}
                className={`p-2.5 rounded-full transition-colors ${
                  screenSharing ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-slate-800 hover:bg-slate-700'
                }`}
              >
                <MonitorUp className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                onClick={() => setStageMode((m) => (m === 'whiteboard' ? 'grid' : 'whiteboard'))}
                title={isVi ? 'Bảng trắng cộng tác' : 'Collaborative Whiteboard'}
                className={`p-2.5 rounded-full transition-colors ${
                  stageMode === 'whiteboard' ? 'bg-indigo-600 hover:bg-indigo-500' : 'bg-slate-800 hover:bg-slate-700'
                }`}
              >
                <PenTool className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                onClick={() => void toggleRecording()}
                title={recording ? (isVi ? 'Dừng ghi hình' : 'Stop recording') : isVi ? 'Ghi hình cuộc họp' : 'Record meeting'}
                className={`p-2.5 rounded-full transition-colors ${
                  recording ? 'bg-rose-600 animate-pulse' : 'bg-slate-800 hover:bg-slate-700'
                }`}
              >
                {recording ? <Square className="w-4 h-4 sm:w-5 sm:h-5" /> : <Radio className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>

              <button
                type="button"
                onClick={toggleHandRaise}
                title={isVi ? 'Giơ tay phát biểu' : 'Raise hand'}
                className={`p-2.5 rounded-full transition-colors ${
                  handRaised ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700'
                }`}
              >
                <Hand className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowEmojiMenu((v) => !v)}
                  title={isVi ? 'Thả cảm xúc' : 'Reactions'}
                  className="p-2.5 rounded-full bg-slate-800 hover:bg-slate-700"
                >
                  <Smile className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                {showEmojiMenu && (
                  <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1.5 rounded-2xl bg-slate-800 border border-slate-700 shadow-2xl z-40">
                    {REACTIONS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => sendReaction(em)}
                        className="w-8 h-8 rounded-xl hover:bg-slate-700 text-lg flex items-center justify-center"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleLeaveRoom}
                title={isVi ? 'Rời phòng họp' : 'Leave meeting'}
                className="px-4 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs inline-flex items-center gap-1.5 ml-1"
              >
                <PhoneOff className="w-4 h-4" />
                <span className="hidden sm:inline">{isVi ? 'Rời phòng' : 'Leave'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1 justify-end">
              <button
                type="button"
                onClick={() => setSideTab((t) => (t === 'chat' ? null : 'chat'))}
                className={`relative p-2 rounded-xl transition-colors ${
                  sideTab === 'chat' ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
                title="Chat"
              >
                <MessageSquare className="w-4 h-4" />
                {unreadChat > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadChat > 9 ? '9+' : unreadChat}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSideTab((t) => (t === 'people' ? null : 'people'))}
                className={`relative p-2 rounded-xl transition-colors ${
                  sideTab === 'people' ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
                title={isVi ? 'Thành viên & Chủ trì' : 'Participants'}
              >
                <Users className="w-4 h-4" />
                {(waitingList.length > 0 || raisedHandPeers.length > 0) && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSideTab((t) => (t === 'polls' ? null : 'polls'))}
                className={`relative p-2 rounded-xl transition-colors ${
                  sideTab === 'polls' ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
                title={isVi ? 'Bình chọn trực tiếp' : 'Live Polls'}
              >
                <BarChart3 className="w-4 h-4" />
                {polls.filter((p) => !p.closed).length > 0 && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSideTab((t) => (t === 'qa' ? null : 'qa'))}
                className={`relative p-2 rounded-xl transition-colors ${
                  sideTab === 'qa' ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
                title={isVi ? 'Hỏi & Đáp (Q&A)' : 'Q&A'}
              >
                <HelpCircle className="w-4 h-4" />
                {qaItems.filter((q) => !q.answered).length > 0 && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSideTab((t) => (t === 'tools' ? null : 'tools'))}
                className={`p-2 rounded-xl transition-colors ${
                  sideTab === 'tools' ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
                title={isVi ? 'Đồng hồ & Chương trình họp' : 'Timer & Agenda'}
              >
                <Clock className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSideTab((t) => (t === 'notes' ? null : 'notes'))}
                className={`p-2 rounded-xl transition-colors ${
                  sideTab === 'notes' ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
                title={isVi ? 'Biên bản & Đầu việc' : 'Minutes'}
              >
                <ClipboardList className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
