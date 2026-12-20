import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Crown,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Hand,
  KanbanSquare,
  LayoutGrid,
  Link2,
  Lock,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  PenTool,
  PhoneOff,
  Pin,
  Presentation,
  Radio,
  Send,
  ShieldCheck,
  Smile,
  Square,
  Trash2,
  Unlock,
  UserCheck,
  UserMinus,
  Users,
  Video,
  VideoOff,
  VolumeX,
  X,
} from 'lucide-react';
import type { AppLanguage, OfficeDocument, PptPayload, WordPayload } from '../types';
import type {
  MeetChatMessage,
  MeetParticipant,
  MeetPinnedDoc,
  MeetReactionEvent,
  MeetRemoteCursor,
  MeetRoomSnapshot,
  MeetScheduledItem,
  MeetWaitingMember,
  MeetWbItem,
} from '../types/meet';
import { VinaMeetWhiteboard } from './VinaMeetWhiteboard';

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
  pinned: boolean;
  isHostSelf: boolean;
  isVi: boolean;
  onPin: () => void;
  onMutePeer: () => void;
  onKickPeer: () => void;
}

const RemoteVideoTile: React.FC<RemoteVideoTileProps> = ({
  participant,
  stream,
  pinned,
  isHostSelf,
  isVi,
  onPin,
  onMutePeer,
  onKickPeer,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
    if (audioRef.current && stream) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);

  const showVideo = Boolean(stream && (!participant.camOff || participant.screenSharing));

  return (
    <div
      className={`relative rounded-2xl overflow-hidden bg-slate-800 border transition-all group ${
        participant.handRaised
          ? 'border-amber-400 ring-2 ring-amber-400/50'
          : pinned
          ? 'border-blue-500 ring-2 ring-blue-500/40'
          : 'border-slate-700/80'
      } flex items-center justify-center min-h-[150px]`}
    >
      <audio ref={audioRef} autoPlay playsInline />
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className={`w-full h-full ${participant.screenSharing ? 'object-contain bg-slate-950' : 'object-cover'} ${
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
  const [copiedKey, setCopiedKey] = useState<string>('');

  // Scheduling state
  const [schedules, setSchedules] = useState<MeetScheduledItem[]>(() => loadSchedules());
  const [schedTitle, setSchedTitle] = useState('');
  const [schedTime, setSchedTime] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    d.setMinutes(0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });

  // Media state
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [hasTurnServer, setHasTurnServer] = useState(false);

  // Room state
  const [selfClientId, setSelfClientId] = useState<string>(() => `mc_${Math.random().toString(36).slice(2, 9)}`);
  const [hostClientId, setHostClientId] = useState<string>('');
  const [roomLocked, setRoomLocked] = useState(false);
  const [waitingEnabled, setWaitingEnabled] = useState(false);
  const [participants, setParticipants] = useState<MeetParticipant[]>([]);
  const [waitingList, setWaitingList] = useState<MeetWaitingMember[]>([]);
  const [chatMessages, setChatMessages] = useState<MeetChatMessage[]>([]);
  const [unreadChat, setUnreadChat] = useState(0);
  const [chatDraft, setChatDraft] = useState('');
  const [wbItems, setWbItems] = useState<MeetWbItem[]>([]);
  const [wbCursors, setWbCursors] = useState<Record<string, MeetRemoteCursor>>({});
  const [reactions, setReactions] = useState<MeetReactionEvent[]>([]);
  const [sharedNotes, setSharedNotes] = useState('');
  const [pinnedDoc, setPinnedDoc] = useState<MeetPinnedDoc | null>(null);
  const [pinnedPeerId, setPinnedPeerId] = useState<string | null>(null);

  // UI view state
  const [stageMode, setStageMode] = useState<'grid' | 'whiteboard' | 'doc_split'>('grid');
  const [sideTab, setSideTab] = useState<'chat' | 'people' | 'notes' | null>(null);
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [showDocPicker, setShowDocPicker] = useState(false);
  const [miniMode, setMiniMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Recording state
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);

  // Peer remote streams
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  // Refs
  const wsRef = useRef<WebSocket | null>(null);
  const iceConfigRef = useRef<RTCConfiguration>(DEFAULT_ICE_CONFIG);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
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
  const aliveRef = useRef(true);
  const phaseRef = useRef(phase);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const myColorRef = useRef(PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)]);
  const autoJoinedRef = useRef(false);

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

  // Acquire local media for pre-join lobby preview
  const ensureLocalMedia = useCallback(async () => {
    if (localStreamRef.current) {
      if (previewVideoRef.current) previewVideoRef.current.srcObject = localStreamRef.current;
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      return localStreamRef.current;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      localStreamRef.current = stream;
      if (previewVideoRef.current) previewVideoRef.current.srcObject = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      return stream;
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        localStreamRef.current = audioOnly;
        setCamOff(true);
        return audioOnly;
      } catch {
        setCamOff(true);
        setMicMuted(true);
        return null;
      }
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
          setAudioLevel(micMutedRef.current ? 0 : Math.min(100, Math.round(avg * 2.2)));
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

  // Attach local stream whenever video element mounts
  useEffect(() => {
    const stream = screenSharing && screenStreamRef.current ? screenStreamRef.current : localStreamRef.current;
    if (previewVideoRef.current && localStreamRef.current) {
      previewVideoRef.current.srcObject = localStreamRef.current;
    }
    if (localVideoRef.current && stream) {
      localVideoRef.current.srcObject = stream;
    }
  }, [phase, stageMode, screenSharing, miniMode, camOff]);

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

  // Send WebSocket message helper
  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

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
    setRemoteStreams((prev) => {
      if (!(clientId in prev)) return prev;
      const next = { ...prev };
      delete next[clientId];
      return next;
    });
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

      // Attach local audio + active video (screen share if active, else cam)
      const audioTrack = localStreamRef.current?.getAudioTracks()[0];
      if (audioTrack && localStreamRef.current) {
        pc.addTrack(audioTrack, localStreamRef.current);
      }
      const videoTrack =
        screenStreamRef.current?.getVideoTracks()[0] || localStreamRef.current?.getVideoTracks()[0];
      if (videoTrack) {
        const streamForTrack = screenStreamRef.current?.getVideoTracks()[0]
          ? screenStreamRef.current!
          : localStreamRef.current!;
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
        const [remoteStream] = e.streams;
        if (!remoteStream) return;
        setRemoteStreams((prev) => ({ ...prev, [targetClientId]: remoteStream }));
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          if (pc.connectionState === 'failed') {
            pc.restartIce?.();
          }
        }
      };

      if (initiator) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            sendWs({
              type: 'meet:signal',
              targetClientId,
              signalKind: 'offer',
              data: offer,
            });
          })
          .catch(() => {
            // ignore offer race
          });
      }

      return pc;
    },
    [sendWs]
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
      if (notifyLeave) {
        sendWs({ type: 'meet:leave' });
      }
      pcsRef.current.forEach((pc) => {
        try {
          pc.close();
        } catch {
          // ignore
        }
      });
      pcsRef.current.clear();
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
    setWbItems(snapshot.whiteboard || []);
    setSharedNotes(snapshot.notes || '');
    setPinnedDoc(snapshot.pinnedDoc || null);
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
      setLobbyError('');
      setRoomCode(normalized);
      await ensureLocalMedia();

      // Apply pre-join mute/cam flags to local tracks
      localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !micMutedRef.current));
      localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = !camOffRef.current));

      cleanupConnection(false);

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const openSocket = () => {
        if (!aliveRef.current) return;
        const ws = new WebSocket(`${proto}//${window.location.host}/ws/collab`);
        wsRef.current = ws;

        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              type: 'meet:join',
              roomId: normalized,
              title: targetTitle.trim() || `Phòng họp ${normalized}`,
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
            if (msg.type === 'meet:state') {
              const snap = msg.snapshot as MeetRoomSnapshot;
              applySnapshot(snap, msg.selfClientId || selfClientIdRef.current);
              // Existing peers wait for us to initiate offers to keep mesh deterministic
              for (const p of snap.participants) {
                if (p.clientId !== (msg.selfClientId || selfClientIdRef.current)) {
                  createPeerConnection(p.clientId, true);
                }
              }
            } else if (msg.type === 'meet:waiting_ack') {
              setPhase('waiting');
              setRoomTitle(msg.title || targetTitle);
            } else if (msg.type === 'meet:locked') {
              setLobbyError(msg.message || (isVi ? 'Phòng họp đang bị khóa.' : 'Meeting room is locked.'));
              setPhase('lobby');
            } else if (msg.type === 'meet:denied') {
              setLobbyError(isVi ? 'Chủ trì đã từ chối yêu cầu tham gia.' : 'Host declined your join request.');
              setPhase('lobby');
            } else if (msg.type === 'meet:kicked') {
              onNotify?.(isVi ? 'Bạn đã được mời rời khỏi phòng họp.' : 'You were removed from the meeting.');
              cleanupConnection(false);
              setPhase('lobby');
            } else if (msg.type === 'meet:error') {
              onNotify?.(msg.message || 'Lỗi phòng họp');
            } else if (msg.type === 'meet:peer_joined') {
              setParticipants(msg.participants || []);
              // Newcomer initiates offer; ensure peer connection placeholder ready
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
              setParticipants(msg.participants || []);
              if (msg.hostClientId) setHostClientId(msg.hostClientId);
            } else if (msg.type === 'meet:waiting_update') {
              setWaitingList(msg.waiting || []);
            } else if (msg.type === 'meet:room_flags') {
              setRoomLocked(Boolean(msg.locked));
              setWaitingEnabled(Boolean(msg.waitingRoomEnabled));
            } else if (msg.type === 'meet:force_mute') {
              localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
              setMicMuted(true);
              onNotify?.(
                isVi
                  ? `${msg.byName || 'Chủ trì'} đã tắt micro của bạn`
                  : `${msg.byName || 'Host'} muted your mic`
              );
            } else if (msg.type === 'meet:signal') {
              const fromId = String(msg.fromClientId || '');
              if (!fromId) return;
              if (msg.signalKind === 'offer') {
                const pc = createPeerConnection(fromId, false);
                if (!pc) return;
                await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                sendWs({
                  type: 'meet:signal',
                  targetClientId: fromId,
                  signalKind: 'answer',
                  data: answer,
                });
              } else if (msg.signalKind === 'answer') {
                const pc = pcsRef.current.get(fromId);
                if (pc && pc.signalingState !== 'stable') {
                  await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
                }
              } else if (msg.signalKind === 'ice') {
                const pc = pcsRef.current.get(fromId);
                if (pc && msg.data) {
                  await pc.addIceCandidate(new RTCIceCandidate(msg.data)).catch(() => {});
                }
              }
            } else if (msg.type === 'meet:chat' && msg.message) {
              const incoming: MeetChatMessage = msg.message;
              setChatMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
              if (sideTabRef.current !== 'chat') {
                setUnreadChat((u) => u + 1);
              }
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
          } catch {
            // ignore malformed frame
          }
        };

        ws.onclose = () => {
          if (aliveRef.current && phaseRef.current === 'in_room') {
            reconnectTimerRef.current = window.setTimeout(() => {
              openSocket();
            }, 2000);
          }
        };
      };

      openSocket();
    },
    [applySnapshot, cleanupConnection, closePeerConnection, createPeerConnection, defaultName, displayName, ensureLocalMedia, isVi, onNotify, sendWs, user]
  );

  // Support instant auto-join (e.g. from ?meet=CODE or VinaChat button)
  useEffect(() => {
    if (autoJoin && initialRoomCode && !autoJoinedRef.current) {
      autoJoinedRef.current = true;
      void connectAndJoinRoom(initialRoomCode, roomTitle);
    }
  }, [autoJoin, connectAndJoinRoom, initialRoomCode, roomTitle]);

  const toggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
    if (phase === 'in_room') sendWs({ type: 'meet:media_state', micMuted: next });
  };

  const toggleCam = () => {
    const next = !camOff;
    setCamOff(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = !next));
    if (phase === 'in_room') sendWs({ type: 'meet:media_state', camOff: next });
  };

  const replaceOutboundVideoTrack = (newTrack: MediaStreamTrack | null) => {
    pcsRef.current.forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && newTrack) {
        sender.replaceTrack(newTrack).catch(() => {});
      }
    });
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenSharing(false);
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
      replaceOutboundVideoTrack(camTrack);
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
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
      replaceOutboundVideoTrack(screenTrack);
      if (localVideoRef.current) localVideoRef.current.srcObject = screen;
      sendWs({ type: 'meet:media_state', screenSharing: true });
      screenTrack.onended = () => {
        screenStreamRef.current = null;
        setScreenSharing(false);
        const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
        replaceOutboundVideoTrack(camTrack);
        if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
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

  const handleAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const title = schedTitle.trim() || (isVi ? 'Họp nhóm nhanh' : 'Quick team sync');
    const item: MeetScheduledItem = {
      id: `sch_${Date.now()}`,
      roomId: generateRoomCode(),
      title,
      startIso: schedTime,
      createdAt: Date.now(),
    };
    setSchedules((prev) => [item, ...prev].slice(0, 20));
    setSchedTitle('');
    onNotify?.(isVi ? `Đã lên lịch "${title}" (${item.roomId})` : `Scheduled "${title}"`);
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
            className={`w-full h-full object-cover ${screenSharing ? '' : 'scale-x-[-1]'} ${
              camOff && !screenSharing ? 'hidden' : 'block'
            }`}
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

      {/* LOBBY / PRE-JOIN */}
      {phase === 'lobby' && (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-8 flex items-center justify-center">
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Camera/Mic Preview */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl flex items-center justify-center">
                <video
                  ref={previewVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover scale-x-[-1] ${camOff ? 'hidden' : 'block'}`}
                />
                {camOff && (
                  <div className="flex flex-col items-center gap-3">
                    <div
                      style={{ backgroundColor: myColorRef.current }}
                      className="w-20 h-20 rounded-full flex items-center justify-center text-3xl font-extrabold text-white shadow-lg"
                    >
                      {(displayName || 'U').charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm text-slate-400">
                      {isVi ? 'Camera đang tắt' : 'Camera is off'}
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
                    {micMuted ? (isVi ? 'Đã tắt mic' : 'Muted') : isVi ? 'Mic hoạt động' : 'Mic ready'}
                  </span>
                </div>

                {/* Controls overlay */}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleMic}
                    className={`p-3 rounded-full shadow-lg transition-colors ${
                      micMuted ? 'bg-rose-600 hover:bg-rose-500' : 'bg-slate-800/90 hover:bg-slate-700 border border-slate-600'
                    }`}
                  >
                    {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleCam}
                    className={`p-3 rounded-full shadow-lg transition-colors ${
                      camOff ? 'bg-rose-600 hover:bg-rose-500' : 'bg-slate-800/90 hover:bg-slate-700 border border-slate-600'
                    }`}
                  >
                    {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  {isVi
                    ? 'Hỗ trợ video nhóm, bảng trắng cộng tác, chia sẻ màn hình, ghi hình & biên bản tự động'
                    : 'Group video, live whiteboard, screen share, recording & auto minutes'}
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
                  onClick={() => void connectAndJoinRoom(roomCode, roomTitle)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-bold shadow-lg flex items-center justify-center gap-2"
                >
                  <Video className="w-4 h-4" />
                  {isVi ? 'Vào phòng họp ngay' : 'Join Meeting Now'}
                </button>
              </div>

              {/* Quick Scheduler */}
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                  <CalendarPlus className="w-4 h-4 text-blue-400" />
                  {isVi ? 'Lên lịch họp nhanh' : 'Quick schedule'}
                </div>
                <form onSubmit={handleAddSchedule} className="grid grid-cols-1 gap-2">
                  <input
                    type="text"
                    value={schedTitle}
                    onChange={(e) => setSchedTitle(e.target.value)}
                    placeholder={isVi ? 'Chủ đề (VD: Họp giao ban thứ Hai)...' : 'Meeting topic...'}
                    className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex gap-2">
                    <input
                      type="datetime-local"
                      value={schedTime}
                      onChange={(e) => setSchedTime(e.target.value)}
                      className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap"
                    >
                      {isVi ? 'Tạo lịch' : 'Schedule'}
                    </button>
                  </div>
                </form>
                {schedules.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pt-1">
                    {schedules.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px]"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-200 truncate">{s.title}</div>
                          <div className="text-[10px] text-slate-400">
                            {s.startIso.replace('T', ' ')} · <span className="font-mono">{s.roomId}</span>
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
                            onClick={() =>
                              copyText(
                                buildInviteLink(s.roomId),
                                s.id,
                                isVi ? 'Đã chép link lịch họp!' : 'Schedule link copied!'
                              )
                            }
                            className="p-1 rounded hover:bg-slate-800 text-slate-300"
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
                        className={`w-full h-full object-cover ${screenSharing ? '' : 'scale-x-[-1]'} ${
                          camOff && !screenSharing ? 'hidden' : 'block'
                        }`}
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
                          pinned={pinnedPeerId === p.clientId}
                          isHostSelf={isHostSelf}
                          isVi={isVi}
                          onPin={() => setPinnedPeerId(pinnedPeerId === p.clientId ? null : p.clientId)}
                          onMutePeer={() => sendWs({ type: 'meet:host_action', action: 'mute_req', targetClientId: p.clientId })}
                          onKickPeer={() => sendWs({ type: 'meet:host_action', action: 'kick', targetClientId: p.clientId })}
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
                        className={`w-full h-full object-cover ${screenSharing ? '' : 'scale-x-[-1]'} ${
                          camOff && !screenSharing ? 'hidden' : 'block'
                        }`}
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
                          pinned={pinnedPeerId === p.clientId}
                          isHostSelf={isHostSelf}
                          isVi={isVi}
                          onPin={() => setPinnedPeerId(pinnedPeerId === p.clientId ? null : p.clientId)}
                          onMutePeer={() => sendWs({ type: 'meet:host_action', action: 'mute_req', targetClientId: p.clientId })}
                          onKickPeer={() => sendWs({ type: 'meet:host_action', action: 'kick', targetClientId: p.clientId })}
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

                  <div className={`flex-1 min-h-0 grid ${gridColsClass} gap-3 auto-rows-fr`}>
                    {/* Self Tile */}
                    <div
                      className={`relative rounded-2xl overflow-hidden bg-slate-800 border flex items-center justify-center min-h-[150px] ${
                        handRaised ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-slate-700/80'
                      }`}
                    >
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className={`w-full h-full ${screenSharing ? 'object-contain bg-slate-950' : 'object-cover scale-x-[-1]'} ${
                          camOff && !screenSharing ? 'hidden' : 'block'
                        }`}
                      />
                      {camOff && !screenSharing && (
                        <div className="flex flex-col items-center gap-2">
                          <div
                            style={{ backgroundColor: myColorRef.current }}
                            className="w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-extrabold"
                          >
                            {(displayName || 'U').charAt(0).toUpperCase()}
                          </div>
                          <span className="text-xs text-slate-300 font-semibold">{displayName}</span>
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
                      <RemoteVideoTile
                        key={p.clientId}
                        participant={p}
                        stream={remoteStreams[p.clientId] || null}
                        pinned={pinnedPeerId === p.clientId}
                        isHostSelf={isHostSelf}
                        isVi={isVi}
                        onPin={() => setPinnedPeerId(pinnedPeerId === p.clientId ? null : p.clientId)}
                        onMutePeer={() => sendWs({ type: 'meet:host_action', action: 'mute_req', targetClientId: p.clientId })}
                        onKickPeer={() => sendWs({ type: 'meet:host_action', action: 'kick', targetClientId: p.clientId })}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Side Drawer: Chat / People & Host Controls / Live Minutes */}
            {sideTab && (
              <div className="w-full sm:w-80 lg:w-96 bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 z-30 absolute sm:static inset-0">
                <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-800">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSideTab('chat')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        sideTab === 'chat' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => setSideTab('people')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        sideTab === 'people' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {isVi ? `Thành viên (${participants.length})` : `People (${participants.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSideTab('notes')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        sideTab === 'notes' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {isVi ? 'Biên bản' : 'Minutes'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSideTab(null)}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {sideTab === 'chat' && (
                  <div className="flex-1 min-h-0 flex flex-col">
                    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
                      {chatMessages.length === 0 ? (
                        <div className="text-center text-xs text-slate-500 pt-10">
                          {isVi ? 'Chưa có tin nhắn nào trong phòng họp.' : 'No messages yet.'}
                        </div>
                      ) : (
                        chatMessages.map((m) => (
                          <div key={m.id} className="space-y-0.5">
                            <div className="flex items-center gap-1.5 text-[10px]">
                              <span style={{ color: m.senderColor }} className="font-bold">
                                {m.senderName}
                              </span>
                              <span className="text-slate-500">
                                {new Date(m.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <div className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs text-slate-100 whitespace-pre-wrap break-words">
                              {m.text}
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={chatEndRef} />
                    </div>
                    <form onSubmit={sendChatMessage} className="p-2.5 border-t border-slate-800 flex gap-2">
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
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'meet:host_action', action: 'mute_all' })}
                          className="w-full py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-200 text-[11px] font-bold flex items-center justify-center gap-1.5"
                        >
                          <VolumeX className="w-3.5 h-3.5" /> {isVi ? 'Tắt mic tất cả thành viên' : 'Mute all'}
                        </button>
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
                {waitingList.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400" />
                )}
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
