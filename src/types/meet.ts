export interface MeetParticipant {
  clientId: string;
  userId: string;
  name: string;
  avatar: string;
  color: string;
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  handRaisedAt?: number;
  isHost: boolean;
  joinedAt: number;
}

export interface MeetWaitingMember {
  clientId: string;
  userId: string;
  name: string;
  avatar: string;
  color: string;
  requestedAt: number;
}

export interface MeetChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: number;
  pinned?: boolean;
}

export interface MeetPollOption {
  id: string;
  text: string;
  voterIds: string[];
}

export interface MeetPoll {
  id: string;
  question: string;
  options: MeetPollOption[];
  createdBy: string;
  creatorClientId: string;
  closed: boolean;
  createdAt: number;
}

export interface MeetQaItem {
  id: string;
  question: string;
  authorId: string;
  authorName: string;
  upvoterIds: string[];
  answered: boolean;
  createdAt: number;
}

export interface MeetAgendaItem {
  id: string;
  text: string;
  done: boolean;
  minutes: number;
}

export type MeetWbTool =
  | 'select'
  | 'pen'
  | 'highlighter'
  | 'eraser'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'ellipse'
  | 'sticky'
  | 'text';

export interface MeetWbItem {
  id: string;
  kind: 'pen' | 'highlighter' | 'line' | 'arrow' | 'rect' | 'ellipse' | 'sticky' | 'text';
  color: string;
  strokeWidth: number;
  points?: { x: number; y: number }[];
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  text?: string;
  bg?: string;
  authorName?: string;
  updatedAt: number;
}

export interface MeetRemoteCursor {
  clientId: string;
  name: string;
  color: string;
  x: number;
  y: number;
  lastSeen: number;
}

export interface MeetPinnedDoc {
  id: string;
  title: string;
  type: 'word' | 'excel' | 'ppt';
  sharedBy: string;
}

export interface MeetRoomSnapshot {
  roomId: string;
  title: string;
  hostClientId: string;
  hostUserId: string;
  locked: boolean;
  waitingRoomEnabled: boolean;
  participants: MeetParticipant[];
  waiting: MeetWaitingMember[];
  chat: MeetChatMessage[];
  pinnedChatId: string | null;
  polls: MeetPoll[];
  qa: MeetQaItem[];
  agenda: MeetAgendaItem[];
  timerEndsAt: number | null;
  timerLabel: string;
  whiteboard: MeetWbItem[];
  notes: string;
  pinnedDoc: MeetPinnedDoc | null;
  createdAt: number;
}

export interface MeetReactionEvent {
  id: string;
  senderName: string;
  emoji: string;
  timestamp: number;
}

export interface MeetScheduledItem {
  id: string;
  roomId: string;
  title: string;
  startIso: string;
  attendees?: string[];
  remindMinutesBefore?: number;
  sentToVinaChat?: boolean;
  sentToVinaBook?: boolean;
  createdAt: number;
}

export type MeetVideoEffectMode =
  | 'none'
  | 'blur_light'
  | 'blur_strong'
  | 'bg_preset'
  | 'bg_custom'
  | 'mask_circle'
  | 'mask_card'
  | 'mask_blur_all'
  | 'mask_pixel'
  | 'avatar_robot';

export type MeetRobotVariant = 'nova' | 'cyber' | 'cute' | 'holo';

export interface MeetVideoEffectConfig {
  mode: MeetVideoEffectMode;
  presetId: string;
  customBgDataUrl?: string;
  robotVariant: MeetRobotVariant;
  robotColor: string;
  showNameBadge: boolean;
}

