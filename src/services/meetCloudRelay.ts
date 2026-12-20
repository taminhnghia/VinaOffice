import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  MeetAgendaItem,
  MeetChatMessage,
  MeetParticipant,
  MeetPinnedDoc,
  MeetPoll,
  MeetQaItem,
  MeetRoomSnapshot,
  MeetWaitingMember,
  MeetWbItem,
} from '../types/meet';

interface CloudPeerDoc {
  roomId: string;
  peerId: string;
  uid: string;
  name: string;
  avatar: string;
  color: string;
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  handRaisedAt: number;
  status: 'active' | 'waiting' | 'kicked';
  lastSeenAt: number;
}

interface CloudStateBlob {
  pinnedChatId?: string | null;
  polls?: MeetPoll[];
  qa?: MeetQaItem[];
  agenda?: MeetAgendaItem[];
  timerEndsAt?: number | null;
  timerLabel?: string;
  whiteboard?: MeetWbItem[];
  pinnedDoc?: MeetPinnedDoc | null;
}

export interface MeetCloudRelayOptions {
  roomId: string;
  title: string;
  user: User;
  clientId: string;
  name: string;
  avatar: string;
  color: string;
  micMuted: boolean;
  camOff: boolean;
  onMessage: (msg: Record<string, unknown>) => void;
  onError?: (message: string) => void;
}

const STALE_PEER_MS = 55_000;
const HEARTBEAT_MS = 15_000;

function safeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function parseStateBlob(raw: unknown): CloudStateBlob {
  if (typeof raw !== 'string' || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CloudStateBlob) : {};
  } catch {
    return {};
  }
}

function encodeStateBlob(state: CloudStateBlob): string {
  const raw = JSON.stringify(state);
  if (raw.length <= 118_000) return raw;
  // Trim oldest whiteboard items if ever exceeding limit
  const trimmed: CloudStateBlob = {
    ...state,
    whiteboard: Array.isArray(state.whiteboard) ? state.whiteboard.slice(-80) : [],
  };
  return JSON.stringify(trimmed).slice(0, 118_000);
}

function toParticipant(p: CloudPeerDoc, hostClientId: string): MeetParticipant {
  return {
    clientId: p.peerId,
    userId: p.uid,
    name: p.name,
    avatar: p.avatar || '',
    color: p.color || '#2563eb',
    isHost: p.peerId === hostClientId,
    micMuted: Boolean(p.micMuted),
    camOff: Boolean(p.camOff),
    screenSharing: Boolean(p.screenSharing),
    handRaised: Boolean(p.handRaised),
    handRaisedAt: p.handRaisedAt || undefined,
    joinedAt: p.lastSeenAt || Date.now(),
  };
}

function toWaiting(p: CloudPeerDoc): MeetWaitingMember {
  return {
    clientId: p.peerId,
    userId: p.uid,
    name: p.name,
    avatar: p.avatar || '',
    color: p.color || '#2563eb',
    requestedAt: p.lastSeenAt || Date.now(),
  };
}

export class MeetCloudRelay {
  private opts: MeetCloudRelayOptions;
  private unsubs: Unsubscribe[] = [];
  private heartbeatTimer: number | null = null;
  private disposed = false;
  private hostUid = '';
  private hostClientId = '';
  private roomTitle = '';
  private locked = false;
  private waitingRoomEnabled = false;
  private notes = '';
  private state: CloudStateBlob = {};
  private peersMap = new Map<string, CloudPeerDoc>();
  private seenMsgIds = new Set<string>();
  private seenSignalIds = new Set<string>();
  private hasEmittedInitialState = false;
  private myStatus: 'active' | 'waiting' | 'kicked' = 'active';
  private micMuted = false;
  private camOff = false;
  private screenSharing = false;
  private handRaised = false;
  private handRaisedAt = 0;

  constructor(opts: MeetCloudRelayOptions) {
    this.opts = opts;
    this.roomTitle = opts.title || `Phòng họp ${opts.roomId}`;
    this.micMuted = opts.micMuted;
    this.camOff = opts.camOff;
  }

  private roomRef() {
    return doc(db, 'meetRooms', this.opts.roomId);
  }

  private peerRef(peerId = this.opts.clientId) {
    return doc(db, 'meetRooms', this.opts.roomId, 'peers', peerId);
  }

  private isHost(): boolean {
    return this.hostUid === this.opts.user.uid;
  }

  private buildSnapshot(): MeetRoomSnapshot {
    const now = Date.now();
    const activePeers: MeetParticipant[] = [];
    const waitingPeers: MeetWaitingMember[] = [];
    this.peersMap.forEach((p) => {
      if (p.peerId !== this.opts.clientId && now - (p.lastSeenAt || 0) > STALE_PEER_MS) {
        return;
      }
      if (p.status === 'active') activePeers.push(toParticipant(p, this.hostClientId));
      else if (p.status === 'waiting') waitingPeers.push(toWaiting(p));
    });
    return {
      roomId: this.opts.roomId,
      title: this.roomTitle,
      hostClientId: this.hostClientId,
      hostUserId: this.hostUid,
      locked: this.locked,
      waitingRoomEnabled: this.waitingRoomEnabled,
      participants: activePeers,
      waiting: waitingPeers,
      chat: [],
      pinnedChatId: this.state.pinnedChatId || null,
      polls: this.state.polls || [],
      qa: this.state.qa || [],
      agenda: this.state.agenda || [],
      timerEndsAt: this.state.timerEndsAt || null,
      timerLabel: this.state.timerLabel || '',
      whiteboard: this.state.whiteboard || [],
      notes: this.notes,
      pinnedDoc: this.state.pinnedDoc || null,
      createdAt: Date.now(),
    };
  }

  async connect(): Promise<boolean> {
    const { roomId, user, clientId, name, avatar, color } = this.opts;
    try {
      const snap = await getDoc(this.roomRef());
      if (this.disposed) return false;

      if (!snap.exists()) {
        this.hostUid = user.uid;
        this.hostClientId = clientId;
        this.roomTitle = (this.opts.title || `Phòng họp ${roomId}`).slice(0, 120);
        this.locked = false;
        this.waitingRoomEnabled = false;
        this.notes = '';
        this.state = { whiteboard: [], polls: [], qa: [], agenda: [], pinnedChatId: null, pinnedDoc: null, timerEndsAt: null, timerLabel: '' };
        await setDoc(this.roomRef(), {
          roomId,
          title: this.roomTitle,
          hostUid: user.uid,
          hostClientId: clientId,
          locked: false,
          waitingRoomEnabled: false,
          notes: '',
          stateJson: encodeStateBlob(this.state),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const data = snap.data();
        this.hostUid = String(data.hostUid || '');
        this.hostClientId = String(data.hostClientId || '');
        this.roomTitle = String(data.title || this.roomTitle);
        this.locked = Boolean(data.locked);
        this.waitingRoomEnabled = Boolean(data.waitingRoomEnabled);
        this.notes = String(data.notes || '');
        this.state = parseStateBlob(data.stateJson);

        if (this.locked && !this.isHost()) {
          this.opts.onMessage({ type: 'meet:locked', message: 'Phòng họp đang bị khóa bởi chủ trì.' });
          return false;
        }
      }

      if (this.disposed) return false;

      this.myStatus = this.waitingRoomEnabled && !this.isHost() ? 'waiting' : 'active';
      const now = Date.now();
      const myPeer: CloudPeerDoc = {
        roomId,
        peerId: clientId,
        uid: user.uid,
        name: name.trim().slice(0, 100) || 'Thành viên',
        avatar: (avatar || '').slice(0, 500),
        color: (color || '#2563eb').slice(0, 24),
        micMuted: this.micMuted,
        camOff: this.camOff,
        screenSharing: this.screenSharing,
        handRaised: this.handRaised,
        handRaisedAt: this.handRaisedAt,
        status: this.myStatus,
        lastSeenAt: now,
      };
      this.peersMap.set(clientId, myPeer);
      await setDoc(this.peerRef(clientId), { ...myPeer, updatedAt: serverTimestamp() });

      // Load initial peer list so snapshot has everyone present immediately
      try {
        const peerSnaps = await getDocs(collection(db, 'meetRooms', roomId, 'peers'));
        peerSnaps.forEach((d) => {
          const pd = d.data() as CloudPeerDoc;
          if (pd?.peerId) this.peersMap.set(pd.peerId, pd);
        });
      } catch {
        // Live listener below will fill peers
      }

      if (this.disposed) return false;

      if (this.myStatus === 'waiting') {
        this.opts.onMessage({ type: 'meet:waiting_ack', title: this.roomTitle });
      } else {
        this.hasEmittedInitialState = true;
        this.opts.onMessage({
          type: 'meet:state',
          selfClientId: clientId,
          snapshot: this.buildSnapshot(),
        });
      }

      this.attachListeners();
      this.heartbeatTimer = window.setInterval(() => {
        if (this.disposed) return;
        void updateDoc(this.peerRef(this.opts.clientId), {
          lastSeenAt: Date.now(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }, HEARTBEAT_MS);

      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối phòng họp Cloud.';
      this.opts.onError?.(msg);
      return false;
    }
  }

  private attachListeners() {
    const { roomId, user, clientId } = this.opts;

    // 1. Room state doc
    this.unsubs.push(
      onSnapshot(
        this.roomRef(),
        (snap) => {
          if (!snap.exists() || this.disposed) return;
          const d = snap.data();
          this.roomTitle = String(d.title || this.roomTitle);
          this.hostUid = String(d.hostUid || this.hostUid);
          this.hostClientId = String(d.hostClientId || this.hostClientId);
          this.locked = Boolean(d.locked);
          this.waitingRoomEnabled = Boolean(d.waitingRoomEnabled);
          this.notes = String(d.notes || '');
          const nextState = parseStateBlob(d.stateJson);
          this.state = nextState;

          this.opts.onMessage({
            type: 'meet:room_flags',
            locked: this.locked,
            waitingRoomEnabled: this.waitingRoomEnabled,
          });
          this.opts.onMessage({
            type: 'meet:notes_update',
            senderId: 'cloud_sync',
            notes: this.notes,
          });
          this.opts.onMessage({ type: 'meet:chat_pin', pinnedChatId: nextState.pinnedChatId || null });
          this.opts.onMessage({ type: 'meet:polls_update', polls: nextState.polls || [] });
          this.opts.onMessage({ type: 'meet:qa_update', qa: nextState.qa || [] });
          this.opts.onMessage({ type: 'meet:agenda_update', agenda: nextState.agenda || [] });
          this.opts.onMessage({
            type: 'meet:timer_update',
            timerEndsAt: nextState.timerEndsAt || null,
            timerLabel: nextState.timerLabel || '',
          });
          if (Array.isArray(nextState.whiteboard)) {
            if (nextState.whiteboard.length === 0) {
              this.opts.onMessage({ type: 'meet:wb_clear' });
            } else {
              nextState.whiteboard.forEach((item) => {
                this.opts.onMessage({ type: 'meet:wb_update', item });
              });
            }
          }
          if (nextState.pinnedDoc !== undefined) {
            this.opts.onMessage({ type: 'meet:pin_doc', pinnedDoc: nextState.pinnedDoc || null });
          }
        },
        () => {}
      )
    );

    // 2. Peers collection
    this.unsubs.push(
      onSnapshot(
        collection(db, 'meetRooms', roomId, 'peers'),
        (snap) => {
          if (this.disposed) return;
          const prevIds = new Set(this.peersMap.keys());
          const nextMap = new Map<string, CloudPeerDoc>();
          snap.forEach((d) => {
            const p = d.data() as CloudPeerDoc;
            if (p?.peerId) nextMap.set(p.peerId, p);
          });
          this.peersMap = nextMap;

          const me = nextMap.get(clientId);
          if (me) {
            if (me.status === 'kicked') {
              this.opts.onMessage({ type: 'meet:kicked' });
              this.dispose(false);
              return;
            }
            if (this.myStatus === 'waiting' && me.status === 'active') {
              this.myStatus = 'active';
              if (!this.hasEmittedInitialState) {
                this.hasEmittedInitialState = true;
                this.opts.onMessage({
                  type: 'meet:state',
                  selfClientId: clientId,
                  snapshot: this.buildSnapshot(),
                });
              }
            }
            if (this.handRaised && !me.handRaised) {
              this.handRaised = false;
              this.handRaisedAt = 0;
            }
            if (!this.micMuted && me.micMuted) {
              this.micMuted = true;
              this.opts.onMessage({ type: 'meet:force_mute', byName: 'Chủ trì' });
            }
          }

          const fullSnap = this.buildSnapshot();
          this.opts.onMessage({
            type: 'meet:participants_update',
            participants: fullSnap.participants,
            hostClientId: this.hostClientId,
          });
          this.opts.onMessage({ type: 'meet:waiting_update', waiting: fullSnap.waiting });

          // Notify removals so RTCPeerConnection closes cleanly
          prevIds.forEach((oldId) => {
            if (oldId !== clientId && !nextMap.has(oldId)) {
              this.opts.onMessage({
                type: 'meet:peer_left',
                clientId: oldId,
                participants: fullSnap.participants,
                hostClientId: this.hostClientId,
              });
            }
          });
        },
        () => {}
      )
    );

    // 3. Messages collection
    this.unsubs.push(
      onSnapshot(
        query(collection(db, 'meetRooms', roomId, 'messages'), orderBy('createdAt', 'asc')),
        (snap) => {
          if (this.disposed) return;
          snap.docChanges().forEach((ch) => {
            if (ch.type !== 'added' || this.seenMsgIds.has(ch.doc.id)) return;
            this.seenMsgIds.add(ch.doc.id);
            const d = ch.doc.data();
            const message: MeetChatMessage = {
              id: ch.doc.id,
              senderId: String(d.senderClientId || ''),
              senderName: String(d.senderName || 'Thành viên'),
              senderColor: String(d.senderColor || '#2563eb'),
              text: String(d.text || ''),
              timestamp: d.createdAt?.toMillis?.() || Date.now(),
            };
            this.opts.onMessage({ type: 'meet:chat', message });
          });
        },
        () => {}
      )
    );

    // 4. Addressed WebRTC signals & reactions
    this.unsubs.push(
      onSnapshot(
        query(collection(db, 'meetRooms', roomId, 'signals'), where('targetUid', '==', user.uid)),
        (snap) => {
          if (this.disposed) return;
          snap.docChanges().forEach((ch) => {
            if (ch.type !== 'added' || this.seenSignalIds.has(ch.doc.id)) return;
            const d = ch.doc.data();
            if (d.targetClientId && d.targetClientId !== clientId) return;
            this.seenSignalIds.add(ch.doc.id);

            let parsed: Record<string, unknown> = {};
            try {
              parsed = JSON.parse(String(d.payloadJson || '{}'));
            } catch {
              parsed = {};
            }
            const kind = String(d.signalKind || '');
            if (kind === 'offer' || kind === 'answer' || kind === 'ice') {
              this.opts.onMessage({
                type: 'meet:signal',
                fromClientId: String(d.fromClientId || ''),
                signalKind: kind,
                data: parsed,
              });
            } else if (kind === 'reaction') {
              this.opts.onMessage({
                type: 'meet:reaction',
                id: ch.doc.id,
                senderName: String(parsed.senderName || ''),
                emoji: String(parsed.emoji || '👍'),
                timestamp: Date.now(),
              });
            } else if (kind === 'force_mute') {
              this.opts.onMessage({ type: 'meet:force_mute', byName: String(parsed.byName || 'Chủ trì') });
            }
            // Clean up processed ephemeral signal
            void deleteDoc(ch.doc.ref).catch(() => {});
          });
        },
        () => {}
      )
    );
  }

  private async persistState(patch: Partial<CloudStateBlob>) {
    this.state = { ...this.state, ...patch };
    await updateDoc(this.roomRef(), {
      stateJson: encodeStateBlob(this.state),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  private async sendSignalTo(
    targetClientId: string,
    targetUid: string,
    signalKind: 'offer' | 'answer' | 'ice' | 'reaction' | 'force_mute' | 'lower_hand',
    payload: unknown
  ) {
    const raw = JSON.stringify(payload ?? {});
    if (raw.length > 31_500) return;
    await setDoc(doc(db, 'meetRooms', this.opts.roomId, 'signals', safeId('sig')), {
      roomId: this.opts.roomId,
      fromUid: this.opts.user.uid,
      fromClientId: this.opts.clientId,
      targetUid,
      targetClientId,
      signalKind,
      payloadJson: raw,
      createdAt: serverTimestamp(),
    }).catch(() => {});
  }

  send(payload: Record<string, unknown>) {
    if (this.disposed) return;
    const type = String(payload.type || '');

    if (type === 'meet:leave') {
      this.dispose(true);
      return;
    }

    if (type === 'meet:media_state') {
      const patch: Record<string, unknown> = { lastSeenAt: Date.now(), updatedAt: serverTimestamp() };
      if (typeof payload.micMuted === 'boolean') {
        this.micMuted = payload.micMuted;
        patch.micMuted = payload.micMuted;
      }
      if (typeof payload.camOff === 'boolean') {
        this.camOff = payload.camOff;
        patch.camOff = payload.camOff;
      }
      if (typeof payload.screenSharing === 'boolean') {
        this.screenSharing = payload.screenSharing;
        patch.screenSharing = payload.screenSharing;
      }
      if (typeof payload.handRaised === 'boolean') {
        this.handRaised = payload.handRaised;
        this.handRaisedAt = payload.handRaised ? Date.now() : 0;
        patch.handRaised = this.handRaised;
        patch.handRaisedAt = this.handRaisedAt;
      }
      void updateDoc(this.peerRef(this.opts.clientId), patch).catch(() => {});
      return;
    }

    if (type === 'meet:signal') {
      const targetClientId = String(payload.targetClientId || '');
      const target = this.peersMap.get(targetClientId);
      const kind = String(payload.signalKind || '') as 'offer' | 'answer' | 'ice';
      if (target && (kind === 'offer' || kind === 'answer' || kind === 'ice')) {
        void this.sendSignalTo(target.peerId, target.uid, kind, payload.data);
      }
      return;
    }

    if (type === 'meet:chat') {
      const text = String(payload.text || '').trim().slice(0, 2000);
      if (!text) return;
      void setDoc(doc(db, 'meetRooms', this.opts.roomId, 'messages', safeId('msg')), {
        roomId: this.opts.roomId,
        senderUid: this.opts.user.uid,
        senderClientId: this.opts.clientId,
        senderName: this.opts.name.trim().slice(0, 100) || 'Thành viên',
        senderColor: (this.opts.color || '#2563eb').slice(0, 24),
        text,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      return;
    }

    if (type === 'meet:chat_pin') {
      const nextPin = payload.messageId ? String(payload.messageId) : null;
      void this.persistState({ pinnedChatId: nextPin });
      return;
    }

    if (type === 'meet:reaction') {
      const emoji = String(payload.emoji || '👍').slice(0, 12);
      // Show locally immediately
      this.opts.onMessage({
        type: 'meet:reaction',
        id: safeId('rx'),
        senderName: this.opts.name,
        emoji,
        timestamp: Date.now(),
      });
      this.peersMap.forEach((p) => {
        if (p.peerId !== this.opts.clientId && p.status === 'active') {
          void this.sendSignalTo(p.peerId, p.uid, 'reaction', { senderName: this.opts.name, emoji });
        }
      });
      return;
    }

    if (type === 'meet:notes_update') {
      const nextNotes = String(payload.notes || '').slice(0, 20_000);
      this.notes = nextNotes;
      void updateDoc(this.roomRef(), { notes: nextNotes, updatedAt: serverTimestamp() }).catch(() => {});
      return;
    }

    if (type === 'meet:pin_doc') {
      const docInfo = (payload.doc as MeetPinnedDoc | null) || null;
      void this.persistState({ pinnedDoc: docInfo });
      return;
    }

    if (type === 'meet:wb_add' && payload.item) {
      const item = payload.item as MeetWbItem;
      const list = [...(this.state.whiteboard || []).filter((x) => x.id !== item.id), item];
      void this.persistState({ whiteboard: list });
      return;
    }

    if (type === 'meet:wb_update' && payload.item) {
      const item = payload.item as MeetWbItem;
      const list = [...(this.state.whiteboard || []).filter((x) => x.id !== item.id), item];
      void this.persistState({ whiteboard: list });
      return;
    }

    if (type === 'meet:wb_delete' && payload.id) {
      const list = (this.state.whiteboard || []).filter((x) => x.id !== payload.id);
      void this.persistState({ whiteboard: list });
      return;
    }

    if (type === 'meet:wb_clear') {
      void this.persistState({ whiteboard: [] });
      return;
    }

    if (type === 'meet:poll_create') {
      const question = String(payload.question || '').trim().slice(0, 200);
      const rawOpts = Array.isArray(payload.options) ? payload.options : [];
      const options = rawOpts
        .map((t, idx) => ({ id: `opt_${idx}_${Date.now()}`, text: String(t || '').trim().slice(0, 120), voterIds: [] as string[] }))
        .filter((o) => o.text.length > 0)
        .slice(0, 5);
      if (!question || options.length < 2) return;
      const poll: MeetPoll = {
        id: safeId('poll'),
        question,
        createdBy: this.opts.name,
        creatorClientId: this.opts.clientId,
        createdAt: Date.now(),
        closed: false,
        options,
      };
      void this.persistState({ polls: [poll, ...(this.state.polls || [])].slice(0, 15) });
      return;
    }

    if (type === 'meet:poll_vote') {
      const pollId = String(payload.pollId || '');
      const optionId = String(payload.optionId || '');
      const nextPolls = (this.state.polls || []).map((poll) => {
        if (poll.id !== pollId || poll.closed) return poll;
        return {
          ...poll,
          options: poll.options.map((opt) => {
            const cleaned = opt.voterIds.filter((id) => id !== this.opts.clientId);
            return opt.id === optionId ? { ...opt, voterIds: [...cleaned, this.opts.clientId] } : { ...opt, voterIds: cleaned };
          }),
        };
      });
      void this.persistState({ polls: nextPolls });
      return;
    }

    if (type === 'meet:poll_close') {
      const pollId = String(payload.pollId || '');
      const nextPolls = (this.state.polls || []).map((poll) =>
        poll.id === pollId ? { ...poll, closed: Boolean(payload.closed) } : poll
      );
      void this.persistState({ polls: nextPolls });
      return;
    }

    if (type === 'meet:qa_add') {
      const question = String(payload.question || payload.text || '').trim().slice(0, 400);
      if (!question) return;
      const qa: MeetQaItem = {
        id: safeId('qa'),
        question,
        authorId: this.opts.clientId,
        authorName: this.opts.name,
        createdAt: Date.now(),
        upvoterIds: [this.opts.clientId],
        answered: false,
      };
      void this.persistState({ qa: [qa, ...(this.state.qa || [])].slice(0, 40) });
      return;
    }

    if (type === 'meet:qa_upvote') {
      const qaId = String(payload.qaId || '');
      const nextQa = (this.state.qa || []).map((item) => {
        if (item.id !== qaId) return item;
        const has = item.upvoterIds.includes(this.opts.clientId);
        return {
          ...item,
          upvoterIds: has ? item.upvoterIds.filter((id) => id !== this.opts.clientId) : [...item.upvoterIds, this.opts.clientId],
        };
      });
      void this.persistState({ qa: nextQa });
      return;
    }

    if (type === 'meet:qa_answer') {
      const qaId = String(payload.qaId || '');
      const nextQa = (this.state.qa || []).map((item) =>
        item.id === qaId ? { ...item, answered: Boolean(payload.answered) } : item
      );
      void this.persistState({ qa: nextQa });
      return;
    }

    if (type === 'meet:agenda_add') {
      const text = String(payload.text || payload.title || '').trim().slice(0, 140);
      if (!text) return;
      const item: MeetAgendaItem = {
        id: safeId('ag'),
        text,
        minutes: Math.max(1, Math.min(180, Number(payload.minutes) || 5)),
        done: false,
      };
      void this.persistState({ agenda: [...(this.state.agenda || []), item].slice(0, 30) });
      return;
    }

    if (type === 'meet:agenda_toggle') {
      const id = String(payload.id || '');
      const nextAgenda = (this.state.agenda || []).map((a) => (a.id === id ? { ...a, done: !a.done } : a));
      void this.persistState({ agenda: nextAgenda });
      return;
    }

    if (type === 'meet:agenda_delete') {
      const id = String(payload.id || '');
      void this.persistState({ agenda: (this.state.agenda || []).filter((a) => a.id !== id) });
      return;
    }

    if (type === 'meet:timer_set') {
      const durationSec = Number(payload.durationSec) || 0;
      const timerEndsAt = durationSec > 0 ? Date.now() + durationSec * 1000 : null;
      const timerLabel = durationSec > 0 ? String(payload.label || 'Đếm ngược').slice(0, 80) : '';
      void this.persistState({ timerEndsAt, timerLabel });
      return;
    }

    if (type === 'meet:host_action' && this.isHost()) {
      const action = String(payload.action || '');
      const targetId = String(payload.targetClientId || '');
      if (action === 'lock') {
        void updateDoc(this.roomRef(), { locked: Boolean(payload.value), updatedAt: serverTimestamp() }).catch(() => {});
      } else if (action === 'waiting_room') {
        void updateDoc(this.roomRef(), { waitingRoomEnabled: Boolean(payload.value), updatedAt: serverTimestamp() }).catch(() => {});
      } else if (action === 'admit' && targetId) {
        void updateDoc(this.peerRef(targetId), { status: 'active', updatedAt: serverTimestamp() }).catch(() => {});
      } else if ((action === 'deny' || action === 'kick') && targetId) {
        void updateDoc(this.peerRef(targetId), { status: 'kicked', updatedAt: serverTimestamp() }).catch(() => {});
      } else if (action === 'mute_all') {
        this.peersMap.forEach((p) => {
          if (p.peerId !== this.opts.clientId && p.status === 'active') {
            void updateDoc(this.peerRef(p.peerId), { micMuted: true, updatedAt: serverTimestamp() }).catch(() => {});
          }
        });
      } else if (action === 'lower_hand' && targetId) {
        void updateDoc(this.peerRef(targetId), { handRaised: false, handRaisedAt: 0, updatedAt: serverTimestamp() }).catch(() => {});
      } else if (action === 'lower_all_hands') {
        this.peersMap.forEach((p) => {
          if (p.handRaised) {
            void updateDoc(this.peerRef(p.peerId), { handRaised: false, handRaisedAt: 0, updatedAt: serverTimestamp() }).catch(() => {});
          }
        });
      }
    }
  }

  dispose(removePeerDoc = true) {
    if (this.disposed) return;
    this.disposed = true;
    if (this.heartbeatTimer) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.unsubs.forEach((u) => {
      try {
        u();
      } catch {
        // ignore
      }
    });
    this.unsubs = [];
    if (removePeerDoc) {
      void deleteDoc(this.peerRef(this.opts.clientId)).catch(() => {});
    }
  }
}
