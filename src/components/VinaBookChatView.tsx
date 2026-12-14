import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlignCenter,
  AlignLeft,
  Bold,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CloudDownload,
  CloudUpload,
  Code,
  CornerDownRight,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Globe,
  HardDrive,
  Heading2,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Layers,
  Link2,
  List,
  Lock,
  MessageCircle,
  MessageSquare,
  Music,
  Palette,
  Quote,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Smile,
  Trash2,
  Underline,
  Upload,
  User as UserIcon,
  UserCheck,
  UserPlus,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  AppLanguage,
  CommunityTemplateItem,
  FriendRequestItem,
  OfficeDocument,
  PersonalBackupItem,
  SocialCommentItem,
  SocialPostItem,
  SocialReactionItem,
  SocialReactionType,
  UserAccountProfile,
  VinaChatMessage,
} from '../types';
import {
  addSocialComment,
  buildDmRoomId,
  createSocialPost,
  deletePersonalAccountBackup,
  deleteSocialPost,
  listPersonalAccountBackups,
  removeFriendRequest,
  removeSocialReaction,
  respondFriendRequest,
  savePersonalAccountBackup,
  sendFriendRequest,
  sendVinaChatMessage,
  setSocialReaction,
  subscribeCommunityChatMessages,
  subscribeCommunityTemplates,
  subscribeDirectChatMessages,
  subscribeFriendRequests,
  subscribePostReactions,
  subscribeSocialComments,
  subscribeSocialPosts,
  toggleLikeSocialPost,
  updateSocialPostContent,
} from '../services/officeStore';
import { formatFriendlyCloudError } from '../firebase';
import { buildToolShareUrl, copyToolShareUrl } from '../utils/licenseTrialEngine';
import { downloadBlob } from '../utils/officeIO';
import {
  AUDIENCE_OPTIONS,
  DEFAULT_VINABOOK_META,
  encodeCommentReply,
  encodeVinaBookContent,
  FacebookReactionButton,
  normalizeCompactLines,
  parseCommentReply,
  parseVinaBookContent,
  ReactionSummaryBadges,
  STATUS_CARD_BACKGROUNDS,
  VinaBookEmojiButton,
  VinaBookPhotoLightbox,
  VinaBookRichText,
  type LightboxPhotoPayload,
  type VinaBookAlign,
  type VinaBookAudience,
  type VinaBookFont,
} from './VinaBookRichHelpers';
import { VinaBookTemplatesTab } from './VinaBookTemplatesTab';
import { VinaBookProfilePage, type ProfileTargetMember } from './VinaBookProfilePage';

interface OnlinePresenceUser {
  clientId: string;
  userId: string;
  name: string;
  avatar?: string;
  color: string;
  lastSeen: number;
}

interface VinaBookChatViewProps {
  user: User | null;
  userProfile: UserAccountProfile | null;
  lang: AppLanguage;
  officeDocs: OfficeDocument[];
  initialTab?: 'feed' | 'chat' | 'templates' | 'backup';
  initialPostId?: string;
  onRestoreDocs: (docs: OfficeDocument[]) => void;
  onCloneCommunityTemplate?: (tpl: CommunityTemplateItem) => void;
  onSignIn: () => void;
  onClose?: () => void;
  onShareLink?: () => void;
}

const COMMUNITY_CHANNELS = [
  { id: 'community_general', labelVi: 'Cộng đồng VinaOffice', descVi: 'Trao đổi, chia sẻ mẹo & hỏi đáp chung' },
  { id: 'community_office', labelVi: 'Văn phòng & Kế toán', descVi: 'Công văn NĐ 30, Excel, Hóa đơn, Thuế' },
  { id: 'community_student', labelVi: 'Góc Học sinh – Sinh viên', descVi: 'Luận văn, Slide thuyết trình, học tập' },
];

const POST_CATEGORIES: { id: SocialPostItem['category']; labelVi: string }[] = [
  { id: 'general', labelVi: 'Chia sẻ' },
  { id: 'template_share', labelVi: 'Biểu mẫu hay' },
  { id: 'qa_office', labelVi: 'Hỏi đáp Văn phòng' },
  { id: 'student_corner', labelVi: 'Góc HS – SV' },
  { id: 'announcement', labelVi: 'Thông báo' },
];

const PRIVATE_POSTS_STORAGE_PREFIX = 'vinaoffice_private_posts_';

function loadPrivatePosts(uid: string): SocialPostItem[] {
  try {
    const raw = localStorage.getItem(`${PRIVATE_POSTS_STORAGE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SocialPostItem[]) : [];
  } catch {
    return [];
  }
}

function savePrivatePosts(uid: string, list: SocialPostItem[]): void {
  try {
    localStorage.setItem(`${PRIVATE_POSTS_STORAGE_PREFIX}${uid}`, JSON.stringify(list.slice(0, 60)));
  } catch {
    // ignore storage quota errors
  }
}

async function compressUploadImage(file: File, maxBytes = 280_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ.'));
      img.onload = () => {
        const maxDim = 1280;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const r = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * r);
          h = Math.round(h * r);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || '').slice(0, maxBytes));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let q = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', q);
        while (dataUrl.length > maxBytes && q > 0.35) {
          q -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', q);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function getYoutubeEmbedUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtube.com') && u.searchParams.get('v')) {
      return `https://www.youtube.com/embed/${u.searchParams.get('v')}`;
    }
    if (u.hostname === 'youtu.be' && u.pathname.length > 1) {
      return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    }
  } catch {
    // ignore
  }
  return null;
}

/* ============================================================================
 * Post Comments Box: Threaded Replies + Facebook 6 Reactions on Every Comment
 * ========================================================================== */

const PostCommentsBox: React.FC<{
  post: SocialPostItem;
  user: User | null;
  reactions: SocialReactionItem[];
  onReactComment: (commentId: string, type: SocialReactionType | null) => Promise<void>;
  onSignIn: () => void;
}> = ({ post, user, reactions, onReactComment, onSignIn }) => {
  const [comments, setComments] = useState<SocialCommentItem[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTarget, setReplyTarget] = useState<{ rootId: string; authorName: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = subscribeSocialComments(post.id, setComments);
    return () => unsub();
  }, [post.id]);

  // Group comments into roots + nested replies
  const { rootComments, repliesByRoot } = useMemo(() => {
    const parsedList = comments.map((c) => ({
      item: c,
      parsed: parseCommentReply(c.text),
    }));
    const idSet = new Set(comments.map((c) => c.id));
    const roots: typeof parsedList = [];
    const repliesMap = new Map<string, typeof parsedList>();

    for (const entry of parsedList) {
      const pid = entry.parsed.parentId;
      if (pid && idSet.has(pid)) {
        const arr = repliesMap.get(pid) || [];
        arr.push(entry);
        repliesMap.set(pid, arr);
      } else {
        roots.push(entry);
      }
    }
    return { rootComments: roots, repliesByRoot: repliesMap };
  }, [comments]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !draft.trim()) return;
    setSending(true);
    try {
      const payload = replyTarget
        ? encodeCommentReply(replyTarget.rootId, replyTarget.authorName, draft.trim())
        : draft.trim();
      await addSocialComment(user, post, payload);
      setDraft('');
      setReplyTarget(null);
    } finally {
      setSending(false);
    }
  };

  const renderSingleComment = (
    c: SocialCommentItem,
    parsedText: string,
    replyAuthorTag: string | null,
    rootIdForReply: string,
    isReply: boolean
  ) => {
    const cReactions = reactions.filter((r) => r.targetId === c.id);
    const myReaction = user
      ? cReactions.find((r) => r.userId === user.uid)?.reactionType || null
      : null;

    return (
      <div key={c.id} className="flex items-start gap-2 text-xs">
        {c.authorPhoto ? (
          <img
            src={c.authorPhoto}
            alt={c.authorName}
            className={`${isReply ? 'w-5 h-5' : 'w-6 h-6'} rounded-full object-cover shrink-0 mt-0.5`}
          />
        ) : (
          <div
            className={`${
              isReply ? 'w-5 h-5 text-[9px]' : 'w-6 h-6 text-[10px]'
            } rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center shrink-0 mt-0.5`}
          >
            {c.authorName.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="relative inline-block max-w-full rounded-2xl bg-slate-100 dark:bg-slate-800/85 px-3 py-1.5">
            <div className="font-bold text-slate-900 dark:text-slate-100 text-[11px] leading-snug">
              {c.authorName}
            </div>
            <p className="text-slate-700 dark:text-slate-200 leading-[1.38] whitespace-pre-wrap break-words mt-0.5">
              {replyAuthorTag && (
                <span className="inline-block mr-1 px-1.5 py-0 rounded bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 font-semibold text-[11px]">
                  @{replyAuthorTag}
                </span>
              )}
              {parsedText}
            </p>
            {cReactions.length > 0 && (
              <div className="absolute -bottom-2.5 right-2">
                <ReactionSummaryBadges reactions={cReactions} compact />
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 mt-1 pl-2 text-[11px] text-slate-500 dark:text-slate-400">
            <FacebookReactionButton
              size="xs"
              currentReaction={myReaction}
              onSelect={(type) => {
                if (!user) {
                  onSignIn();
                  return;
                }
                void onReactComment(c.id, type);
              }}
            />
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onSignIn();
                  return;
                }
                setReplyTarget({ rootId: rootIdForReply, authorName: c.authorName });
                window.setTimeout(() => inputRef.current?.focus(), 40);
              }}
              className="font-bold hover:underline hover:text-blue-600 dark:hover:text-blue-400"
            >
              Trả lời
            </button>
            <span className="text-[10px] text-slate-400">
              {new Date(c.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="pt-3 mt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
      {rootComments.length === 0 ? (
        <div className="text-[11px] text-slate-400">Chưa có bình luận nào. Hãy là người đầu tiên trao đổi!</div>
      ) : (
        <div className="space-y-3 max-h-72 overflow-y-auto pr-1 pt-1">
          {rootComments.map(({ item, parsed }) => {
            const replies = repliesByRoot.get(item.id) || [];
            return (
              <div key={item.id} className="space-y-2">
                {renderSingleComment(item, parsed.text, parsed.parentAuthor, item.id, false)}
                {replies.length > 0 && (
                  <div className="ml-6 pl-3 border-l-2 border-slate-200 dark:border-slate-700 space-y-2">
                    {replies.map((rep) =>
                      renderSingleComment(
                        rep.item,
                        rep.parsed.text,
                        rep.parsed.parentAuthor,
                        item.id,
                        true
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {user ? (
        <div className="space-y-1.5 pt-1">
          {replyTarget && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900 text-[11px] text-blue-700 dark:text-blue-300">
              <span className="inline-flex items-center gap-1 truncate">
                <CornerDownRight className="w-3 h-3 shrink-0" />
                <span>
                  Đang trả lời <strong>@{replyTarget.authorName}</strong>
                </span>
              </span>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="p-0.5 rounded hover:bg-blue-100 dark:hover:bg-blue-900"
                title="Hủy trả lời"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
          <form onSubmit={(e) => void handleSend(e)} className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={1400}
              placeholder={
                replyTarget
                  ? `Trả lời @${replyTarget.authorName}...`
                  : 'Viết bình luận...'
              }
              className="flex-1 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <VinaBookEmojiButton
              size="xs"
              position="top"
              align="right"
              title="Chèn Emoji bình luận"
              onSelect={(em) => setDraft((prev) => `${prev}${em}`)}
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Send className="w-3 h-3" />
              <span>Gửi</span>
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={onSignIn}
          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
        >
          Đăng nhập Google để thả cảm xúc & bình luận →
        </button>
      )}
    </div>
  );
};

/* ============================================================================
 * Single Post Card (Subscribes to Reactions for Post + All Its Comments)
 * ========================================================================== */

type FriendRelStatus = 'friends' | 'pending_out' | 'pending_in' | 'none';

const POST_EDIT_WINDOW_MS = 30 * 60 * 1000; // 30 phút kể từ lúc đăng & chỉ khi chưa có bình luận

const VinaBookPostCard: React.FC<{
  post: SocialPostItem;
  isPrivateLocal: boolean;
  user: User | null;
  highlighted: boolean;
  commentsOpen: boolean;
  friendStatus: FriendRelStatus;
  friendReqId?: string;
  onToggleComments: () => void;
  onOpenLightbox: (payload: LightboxPhotoPayload) => void;
  onOpenProfile: (member: ProfileTargetMember) => void;
  onStartDm: (target: { uid: string; name: string; avatar?: string }) => void;
  onSendFriendReq: (target: { uid: string; name: string; photo?: string }) => void;
  onRespondFriendReq: (reqId: string, status: 'accepted' | 'rejected') => void;
  onCancelFriendReq: (reqId: string) => void;
  onChangeAudience: (post: SocialPostItem, isPrivateLocal: boolean, nextAudience: VinaBookAudience) => void;
  onEditPost: (post: SocialPostItem, isPrivateLocal: boolean, nextBody: string) => Promise<boolean>;
  onDeletePost: (post: SocialPostItem, isPrivateLocal: boolean) => void;
  onSharePost: (postId: string) => void;
  onSignIn: () => void;
  onNotify: (msg: string) => void;
}> = ({
  post,
  isPrivateLocal,
  user,
  highlighted,
  commentsOpen,
  friendStatus,
  friendReqId,
  onToggleComments,
  onOpenLightbox,
  onOpenProfile,
  onStartDm,
  onSendFriendReq,
  onRespondFriendReq,
  onCancelFriendReq,
  onChangeAudience,
  onEditPost,
  onDeletePost,
  onSharePost,
  onSignIn,
  onNotify,
}) => {
  const { meta, body } = useMemo(() => parseVinaBookContent(post.content), [post.content]);
  const [reactions, setReactions] = useState<SocialReactionItem[]>([]);
  const [localPrivateReaction, setLocalPrivateReaction] = useState<SocialReactionType | null>(null);
  const [isEditingPost, setIsEditingPost] = useState(false);
  const [editDraft, setEditDraft] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    if (isPrivateLocal) return;
    const unsub = subscribePostReactions(post.id, setReactions);
    return () => unsub();
  }, [post.id, isPrivateLocal]);

  const postReactions = useMemo(
    () => reactions.filter((r) => r.targetId === 'post'),
    [reactions]
  );

  const myPostReaction: SocialReactionType | null = useMemo(() => {
    if (isPrivateLocal) return localPrivateReaction;
    if (!user) return null;
    const found = postReactions.find((r) => r.userId === user.uid);
    if (found) return found.reactionType;
    return post.likedByUids.includes(user.uid) ? 'like' : null;
  }, [isPrivateLocal, localPrivateReaction, user, postReactions, post.likedByUids]);

  const handleReactTarget = async (targetId: string, nextType: SocialReactionType | null) => {
    if (!user) {
      onSignIn();
      return;
    }
    if (isPrivateLocal) {
      if (targetId === 'post') setLocalPrivateReaction(nextType);
      return;
    }
    try {
      if (nextType) {
        await setSocialReaction(user, post.id, targetId, nextType);
        if (targetId === 'post' && !post.likedByUids.includes(user.uid)) {
          await toggleLikeSocialPost(user, post).catch(() => {});
        }
      } else {
        await removeSocialReaction(user, post.id, targetId);
        if (targetId === 'post' && post.likedByUids.includes(user.uid)) {
          await toggleLikeSocialPost(user, post).catch(() => {});
        }
      }
    } catch (err) {
      onNotify(formatFriendlyCloudError(err, 'vi'));
    }
  };

  const isMine = user?.uid === post.authorId || isPrivateLocal;
  const ageMs = Date.now() - post.createdAt;
  const editLockedByComments = !isPrivateLocal && post.commentsCount > 0;
  const editLockedByTime = !isPrivateLocal && ageMs >= POST_EDIT_WINDOW_MS;
  const canEditPost = isMine && (isPrivateLocal || (!editLockedByComments && !editLockedByTime));
  const remainingEditMins = Math.max(1, Math.ceil((POST_EDIT_WINDOW_MS - ageMs) / 60_000));
  const isEdited = !isPrivateLocal && post.updatedAt - post.createdAt > 10_000 && post.commentsCount === 0;

  const handleSaveEdit = async () => {
    setSavingEdit(true);
    try {
      const ok = await onEditPost(post, isPrivateLocal, editDraft);
      if (ok) setIsEditingPost(false);
    } finally {
      setSavingEdit(false);
    }
  };

  const ytEmbed = post.mediaType === 'video_link' && post.mediaUrl ? getYoutubeEmbedUrl(post.mediaUrl) : null;
  const imgSrc = post.mediaDataUrl || post.mediaUrl;
  const effectiveAudience: VinaBookAudience = isPrivateLocal ? 'private' : meta.audience;
  const AudienceMeta = AUDIENCE_OPTIONS.find((a) => a.id === effectiveAudience) || AUDIENCE_OPTIONS[0];
  const AudienceIcon = AudienceMeta.Icon;

  const syntheticPrivateReactions: SocialReactionItem[] =
    isPrivateLocal && localPrivateReaction
      ? [
          {
            id: 'local_me',
            postId: post.id,
            targetId: 'post',
            userId: user?.uid || 'me',
            userName: user?.displayName || 'Bạn',
            reactionType: localPrivateReaction,
            updatedAt: Date.now(),
          },
        ]
      : postReactions;

  const openAuthorProfile = () =>
    onOpenProfile({
      uid: post.authorId,
      name: post.authorName,
      photo: post.authorPhoto || '',
    });

  return (
    <article
      className={`rounded-2xl bg-white dark:bg-slate-900 border p-4 space-y-2.5 ${
        highlighted
          ? 'border-blue-400 ring-2 ring-blue-500/20'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Author + Audience + Friend/DM/Edit Controls */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={openAuthorProfile}
            className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500"
            title={`Xem trang cá nhân của ${post.authorName}`}
          >
            {post.authorPhoto ? (
              <img
                src={post.authorPhoto}
                alt={post.authorName}
                className="w-9 h-9 rounded-full object-cover"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center justify-center">
                {post.authorName.slice(0, 1).toUpperCase()}
              </div>
            )}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={openAuthorProfile}
                className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate hover:underline text-left"
              >
                {post.authorName}
              </button>
              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                {POST_CATEGORIES.find((c) => c.id === post.category)?.labelVi || 'Chia sẻ'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5 flex-wrap">
              <span>{new Date(post.createdAt).toLocaleString('vi-VN')}</span>
              {isEdited && (
                <>
                  <span>·</span>
                  <span className="text-slate-400 italic">Đã chỉnh sửa</span>
                </>
              )}
              <span>·</span>
              {isMine ? (
                <select
                  value={effectiveAudience}
                  onChange={(e) =>
                    onChangeAudience(post, isPrivateLocal, e.target.value as VinaBookAudience)
                  }
                  className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded px-1.5 py-0.5 text-[10px] font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                  title="Đổi quyền riêng tư bài viết"
                >
                  <option value="public">🌐 Công khai</option>
                  <option value="friends">👥 Bạn bè</option>
                  <option value="private">🔒 Chỉ mình tôi</option>
                </select>
              ) : (
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium">
                  <AudienceIcon className="w-3 h-3" />
                  <span>{AudienceMeta.label}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
          {!isMine && (
            <>
              {friendStatus === 'none' && (
                <button
                  type="button"
                  onClick={() =>
                    onSendFriendReq({
                      uid: post.authorId,
                      name: post.authorName,
                      photo: post.authorPhoto,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-semibold hover:bg-blue-100"
                  title="Gửi lời mời kết bạn để nhắn tin kể cả khi offline"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>Kết bạn</span>
                </button>
              )}
              {friendStatus === 'pending_out' && friendReqId && (
                <button
                  type="button"
                  onClick={() => onCancelFriendReq(friendReqId)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[11px] font-semibold hover:bg-amber-100"
                  title="Nhấn để hủy lời mời kết bạn"
                >
                  <Clock className="w-3 h-3" />
                  <span>Đã gửi</span>
                </button>
              )}
              {friendStatus === 'pending_in' && friendReqId && (
                <button
                  type="button"
                  onClick={() => onRespondFriendReq(friendReqId, 'accepted')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                >
                  <Check className="w-3 h-3" />
                  <span>Đồng ý KB</span>
                </button>
              )}
              {friendStatus === 'friends' && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                  <UserCheck className="w-3 h-3" />
                  <span>Bạn bè</span>
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  onStartDm({
                    uid: post.authorId,
                    name: post.authorName,
                    avatar: post.authorPhoto,
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-700"
              >
                <MessageCircle className="w-3 h-3" />
                <span>Nhắn tin</span>
              </button>
            </>
          )}
          {isMine && (
            <>
              {canEditPost ? (
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingPost) {
                      setIsEditingPost(false);
                    } else {
                      setEditDraft(body);
                      setIsEditingPost(true);
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    isEditingPost
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                  }`}
                  title={
                    isPrivateLocal
                      ? 'Chỉnh sửa bài viết riêng tư'
                      : `Chỉnh sửa bài viết (còn ~${remainingEditMins} phút · tự khóa khi có bình luận)`
                  }
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isEditingPost ? 'Đóng sửa' : 'Sửa'}</span>
                </button>
              ) : (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-[10px] font-medium text-slate-400 cursor-not-allowed"
                  title={
                    editLockedByComments
                      ? 'Bài viết đã có bình luận nên đã khóa chỉnh sửa — chỉ có thể xóa bài'
                      : 'Đã quá thời hạn 30 phút chỉnh sửa — chỉ có thể xóa bài'
                  }
                >
                  <Lock className="w-3 h-3" />
                  <span className="hidden sm:inline">Khóa sửa</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => onDeletePost(post, isPrivateLocal)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                title="Xóa bài đăng"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline Facebook-Style Edit Mode OR Rich Post Content */}
      {isEditingPost ? (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 p-3 space-y-2">
          <textarea
            value={editDraft}
            onChange={(e) => setEditDraft(e.target.value)}
            rows={4}
            placeholder="Nhập nội dung mới cho bài đăng..."
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13.5px] leading-[1.42] focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <VinaBookEmojiButton
                size="sm"
                position="top"
                align="left"
                onSelect={(emoji) => setEditDraft((prev) => `${prev}${emoji}`)}
              />
              {!isPrivateLocal && (
                <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                  Còn ~{remainingEditMins} phút · Tự khóa ngay khi có bình luận
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsEditingPost(false)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void handleSaveEdit()}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{savingEdit ? 'Đang lưu...' : 'Lưu chỉnh sửa'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        body && <VinaBookRichText body={body} meta={meta} />
      )}

      {/* Clickable Facebook-Style Photo Viewer */}
      {post.mediaType === 'image' && imgSrc && (
        <button
          type="button"
          onClick={() =>
            onOpenLightbox({
              src: imgSrc,
              caption: post.mediaCaption || body.slice(0, 180),
              authorName: post.authorName,
              authorPhoto: post.authorPhoto,
              createdAt: post.createdAt,
            })
          }
          className="group relative block w-full rounded-xl overflow-hidden border border-slate-100 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 text-left focus:outline-none focus:ring-2 focus:ring-blue-500"
          title="Nhấn để xem ảnh phóng to"
        >
          <img
            src={imgSrc}
            alt={post.mediaCaption || 'Ảnh VinaBook'}
            className="max-h-[420px] w-full object-contain transition-transform duration-200 group-hover:scale-[1.01]"
          />
          <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-semibold">
            <ZoomIn className="w-3.5 h-3.5" />
            <span>Xem ảnh lớn</span>
          </span>
        </button>
      )}

      {post.mediaType === 'video_link' && post.mediaUrl && (
        ytEmbed ? (
          <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <iframe
              src={ytEmbed}
              title={post.mediaCaption || 'Video VinaBook'}
              className="w-full h-full"
              allowFullScreen
            />
          </div>
        ) : (
          <video
            controls
            src={post.mediaUrl}
            className="w-full max-h-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-black"
          />
        )
      )}

      {post.mediaType === 'audio_link' && post.mediaUrl && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
          {post.mediaCaption && (
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">{post.mediaCaption}</div>
          )}
          <audio controls src={post.mediaUrl} className="w-full" />
        </div>
      )}

      {post.mediaType === 'doc_link' && post.mediaUrl && (
        <a
          href={post.mediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100/70"
        >
          <span className="flex items-center gap-2 truncate">
            <FileText className="w-4 h-4 shrink-0" />
            <span className="truncate">{post.mediaCaption || post.mediaUrl}</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      )}

      {/* Reaction Summary Strip */}
      {(syntheticPrivateReactions.length > 0 || post.likesCount > 0 || post.commentsCount > 0) && (
        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
          <div>
            <ReactionSummaryBadges
              reactions={syntheticPrivateReactions}
              legacyLikeCount={isPrivateLocal ? 0 : post.likesCount}
            />
          </div>
          {!isPrivateLocal && post.commentsCount > 0 && (
            <button
              type="button"
              onClick={onToggleComments}
              className="hover:underline"
            >
              {post.commentsCount} bình luận
            </button>
          )}
        </div>
      )}

      {/* Actions Row */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
        <div className="flex items-center gap-1.5">
          <FacebookReactionButton
            currentReaction={myPostReaction}
            onSelect={(type) => void handleReactTarget('post', type)}
          />
          {!isPrivateLocal && (
            <button
              type="button"
              onClick={onToggleComments}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Bình luận</span>
            </button>
          )}
        </div>
        {!isPrivateLocal ? (
          <button
            type="button"
            onClick={() => onSharePost(post.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Chia sẻ</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium">
            <Lock className="w-3 h-3" />
            <span>Chỉ mình tôi</span>
          </span>
        )}
      </div>

      {!isPrivateLocal && commentsOpen && (
        <PostCommentsBox
          post={post}
          user={user}
          reactions={reactions}
          onReactComment={(cid, type) => handleReactTarget(cid, type)}
          onSignIn={onSignIn}
        />
      )}
    </article>
  );
};

/* ============================================================================
 * Main VinaBook & VinaChat View
 * ========================================================================== */

export const VinaBookChatView: React.FC<VinaBookChatViewProps> = ({
  user,
  userProfile,
  lang,
  officeDocs,
  initialTab = 'feed',
  initialPostId = '',
  onRestoreDocs,
  onCloneCommunityTemplate,
  onSignIn,
  onClose,
  onShareLink,
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<'feed' | 'profile' | 'chat' | 'templates' | 'backup'>(initialTab);
  const [profileTarget, setProfileTarget] = useState<ProfileTargetMember | null>(null);
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [communityTemplatesForProfile, setCommunityTemplatesForProfile] = useState<CommunityTemplateItem[]>([]);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [toast, setToast] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxPhotoPayload | null>(null);

  // ---- TAB 1: VINABOOK SOCIAL FEED + RICH COMPOSER ----
  const [posts, setPosts] = useState<SocialPostItem[]>([]);
  const [privatePosts, setPrivatePosts] = useState<SocialPostItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | SocialPostItem['category']>('all');
  const [audienceFilter, setAudienceFilter] = useState<'all' | VinaBookAudience>('all');

  const [postContent, setPostContent] = useState('');
  const [postCategory, setPostCategory] = useState<SocialPostItem['category']>('general');
  const [postAudience, setPostAudience] = useState<VinaBookAudience>('public');
  const [postBg, setPostBg] = useState<string>('none');
  const [postFont, setPostFont] = useState<VinaBookFont>('sans');
  const [postAlign, setPostAlign] = useState<VinaBookAlign>('left');
  const [showPreview, setShowPreview] = useState(false);

  const [mediaType, setMediaType] = useState<SocialPostItem['mediaType']>('none');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaDataUrl, setMediaDataUrl] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [posting, setPosting] = useState(false);
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>(() =>
    initialPostId ? { [initialPostId]: true } : {}
  );
  const postImageInputRef = useRef<HTMLInputElement | null>(null);
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // ---- MUTUAL FRIEND REQUESTS (/friendRequests) ----
  const [friendRequests, setFriendRequests] = useState<FriendRequestItem[]>([]);

  // ---- TAB 2: VINACHAT REALTIME + OFFLINE FRIEND DM ----
  const [chatRoomMode, setChatRoomMode] = useState<'community' | 'dm'>('community');
  const [communityRoomId, setCommunityRoomId] = useState<string>('community_general');
  const [dmTarget, setDmTarget] = useState<{ uid: string; name: string; avatar?: string } | null>(null);
  const [chatMessages, setChatMessages] = useState<VinaChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatMediaUrl, setChatMediaUrl] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<OnlinePresenceUser[]>([]);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatImgInputRef = useRef<HTMLInputElement | null>(null);

  // ---- TAB 3: PERSONAL GOOGLE ACCOUNT BACKUP ----
  const [backups, setBackups] = useState<PersonalBackupItem[]>([]);
  const [backupLabel, setBackupLabel] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const restoreFileInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3400);
  };

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Load owner-isolated private local posts
  useEffect(() => {
    if (!user) {
      setPrivatePosts([]);
      return;
    }
    setPrivatePosts(loadPrivatePosts(user.uid));
  }, [user]);

  // Subscribe to VinaBook posts in real time
  useEffect(() => {
    const unsub = subscribeSocialPosts(
      (list) => setPosts(list),
      (err) => notify(formatFriendlyCloudError(err, lang))
    );
    return () => unsub();
  }, [lang]);

  // Subscribe to Mutual Friend Requests in real time
  useEffect(() => {
    if (!user) {
      setFriendRequests([]);
      return;
    }
    const unsub = subscribeFriendRequests(
      user.uid,
      (items) => setFriendRequests(items),
      (err) => notify(formatFriendlyCloudError(err, lang))
    );
    return () => unsub();
  }, [user, lang]);

  // Real-time WebSocket online presence for VinaChat (/ws/collab room: vinachat:global)
  useEffect(() => {
    const clientId = `vc_${Math.random().toString(36).slice(2, 9)}`;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${proto}//${window.location.host}/ws/collab`);
      ws.onopen = () => {
        ws?.send(
          JSON.stringify({
            type: 'room:join',
            docId: 'vinachat:global',
            clientId,
            userId: user?.uid || `guest_${clientId}`,
            name: user?.displayName || user?.email?.split('@')[0] || 'Khách VinaOffice',
            avatar: user?.photoURL || '',
            color: '#2563EB',
            locationLabel: 'VinaChat',
          })
        );
      };
      ws.onmessage = (evt) => {
        try {
          const payload = JSON.parse(String(evt.data));
          if (payload.type === 'presence:update' && Array.isArray(payload.users)) {
            const dedup = new Map<string, OnlinePresenceUser>();
            for (const u of payload.users as OnlinePresenceUser[]) {
              if (u.userId && !dedup.has(u.userId)) {
                dedup.set(u.userId, u);
              }
            }
            setOnlineUsers(Array.from(dedup.values()));
          }
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore offline WS
    }
    return () => {
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [user]);

  // Subscribe to active VinaChat room (Community OR Direct 1-1 DM — works offline too!)
  useEffect(() => {
    if (chatRoomMode === 'dm') {
      if (!user || !dmTarget) {
        setChatMessages([]);
        return;
      }
      const dmRoomId = buildDmRoomId(user.uid, dmTarget.uid);
      const unsub = subscribeDirectChatMessages(
        user.uid,
        (msgs) => setChatMessages(msgs.filter((m) => m.roomId === dmRoomId)),
        (err) => notify(formatFriendlyCloudError(err, lang))
      );
      return () => unsub();
    }
    const unsub = subscribeCommunityChatMessages(
      communityRoomId,
      (msgs) => setChatMessages(msgs),
      (err) => notify(formatFriendlyCloudError(err, lang))
    );
    return () => unsub();
  }, [chatRoomMode, communityRoomId, dmTarget, user, lang]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages.length, chatRoomMode, communityRoomId, dmTarget]);

  // Load personal backups when entering Backup tab
  const loadBackups = async () => {
    if (!user) {
      setBackups([]);
      return;
    }
    setBackupBusy(true);
    try {
      const list = await listPersonalAccountBackups(user);
      setBackups(list);
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setBackupBusy(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'backup' && user) {
      void loadBackups();
    }
  }, [activeTab, user]);

  // Subscribe to Community Templates only while viewing a member's Profile Page
  useEffect(() => {
    if (activeTab !== 'profile') return;
    const unsub = subscribeCommunityTemplates(
      (list) => setCommunityTemplatesForProfile(list),
      () => {}
    );
    return () => unsub();
  }, [activeTab]);

  // ---- FRIEND RELATIONSHIP COMPUTATIONS ----
  const onlineUidSet = useMemo(() => new Set(onlineUsers.map((u) => u.userId)), [onlineUsers]);

  const incomingFriendRequests = useMemo(() => {
    if (!user) return [];
    return friendRequests.filter((r) => r.status === 'pending' && r.toUid === user.uid);
  }, [friendRequests, user]);

  const acceptedFriends = useMemo(() => {
    if (!user) return [];
    return friendRequests
      .filter((r) => r.status === 'accepted')
      .map((r) => {
        const isSender = r.fromUid === user.uid;
        const uid = isSender ? r.toUid : r.fromUid;
        const name = isSender ? r.toName : r.fromName;
        const avatar = isSender ? r.toPhoto : r.fromPhoto;
        return {
          reqId: r.id,
          uid,
          name,
          avatar,
          online: onlineUidSet.has(uid),
        };
      });
  }, [friendRequests, user, onlineUidSet]);

  const acceptedFriendUidSet = useMemo(
    () => new Set(acceptedFriends.map((f) => f.uid)),
    [acceptedFriends]
  );

  const getFriendRelation = (
    targetUid: string
  ): { status: FriendRelStatus; reqId?: string } => {
    if (!user || !targetUid || targetUid === user.uid) return { status: 'none' };
    const found = friendRequests.find(
      (r) =>
        (r.fromUid === user.uid && r.toUid === targetUid) ||
        (r.toUid === user.uid && r.fromUid === targetUid)
    );
    if (!found || found.status === 'rejected') return { status: 'none' };
    if (found.status === 'accepted') return { status: 'friends', reqId: found.id };
    if (found.fromUid === user.uid) return { status: 'pending_out', reqId: found.id };
    return { status: 'pending_in', reqId: found.id };
  };

  // Known directory of real users (excluding already-accepted friends so lists stay crisp)
  const knownMembers = useMemo(() => {
    const map = new Map<string, { uid: string; name: string; avatar?: string; online: boolean }>();
    onlineUsers.forEach((u) => {
      if (!u.userId.startsWith('guest_') && u.userId !== user?.uid) {
        map.set(u.userId, { uid: u.userId, name: u.name, avatar: u.avatar, online: true });
      }
    });
    posts.forEach((p) => {
      if (p.authorId && p.authorId !== user?.uid && !map.has(p.authorId)) {
        map.set(p.authorId, { uid: p.authorId, name: p.authorName, avatar: p.authorPhoto, online: false });
      }
    });
    return Array.from(map.values());
  }, [onlineUsers, posts, user]);

  // All posts accessible to the current viewer (used by both Feed and Personal Profile Page)
  const allAccessibleEntries = useMemo(() => {
    const cloudEntries = posts
      .map((p) => ({ post: p, isPrivateLocal: false, meta: parseVinaBookContent(p.content).meta }))
      .filter(({ post, meta }) => {
        if (meta.audience === 'public') return true;
        if (meta.audience === 'friends') {
          if (!user) return false;
          return post.authorId === user.uid || acceptedFriendUidSet.has(post.authorId);
        }
        return user?.uid === post.authorId;
      });

    const localEntries = privatePosts.map((p) => ({
      post: p,
      isPrivateLocal: true,
      meta: { ...parseVinaBookContent(p.content).meta, audience: 'private' as VinaBookAudience },
    }));

    return [...localEntries, ...cloudEntries].sort(
      (a, b) => b.post.createdAt - a.post.createdAt
    );
  }, [posts, privatePosts, user, acceptedFriendUidSet]);

  // Combined visible posts with audience & category filters
  const visibleFeedEntries = useMemo(() => {
    let merged = [...allAccessibleEntries];

    if (audienceFilter !== 'all') {
      merged = merged.filter((e) => e.meta.audience === audienceFilter);
    }
    if (categoryFilter !== 'all') {
      merged = merged.filter((e) => e.post.category === categoryFilter);
    }
    if (initialPostId) {
      const idx = merged.findIndex((e) => e.post.id === initialPostId);
      if (idx > 0) {
        const [hl] = merged.splice(idx, 1);
        merged.unshift(hl);
      }
    }
    return merged;
  }, [allAccessibleEntries, audienceFilter, categoryFilter, initialPostId]);

  // ---- COMPOSER FORMATTING HELPERS ----
  const applyTextFormat = (prefix: string, suffix = '', linePrefix = false) => {
    const ta = composerTextareaRef.current;
    if (!ta) {
      setPostContent((prev) => `${prev}${prefix}${suffix}`);
      return;
    }
    const start = ta.selectionStart ?? postContent.length;
    const end = ta.selectionEnd ?? postContent.length;
    const selected = postContent.slice(start, end);
    let nextValue = '';
    let nextCursor = start;

    if (linePrefix) {
      const target = selected || 'Nội dung';
      const formatted = target
        .split('\n')
        .map((ln) => (ln.startsWith(prefix) ? ln : `${prefix}${ln}`))
        .join('\n');
      nextValue = postContent.slice(0, start) + formatted + postContent.slice(end);
      nextCursor = start + formatted.length;
    } else {
      const inner = selected || 'chữ nổi bật';
      nextValue = postContent.slice(0, start) + prefix + inner + suffix + postContent.slice(end);
      nextCursor = start + prefix.length + inner.length;
    }

    setPostContent(nextValue);
    window.setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(nextCursor, nextCursor);
    }, 10);
  };

  const insertComposerEmoji = (emoji: string) => {
    const ta = composerTextareaRef.current;
    if (!ta) {
      setPostContent((prev) => `${prev}${emoji}`);
      return;
    }
    const start = ta.selectionStart ?? postContent.length;
    const end = ta.selectionEnd ?? postContent.length;
    const nextValue = postContent.slice(0, start) + emoji + postContent.slice(end);
    setPostContent(nextValue);
    window.setTimeout(() => {
      ta.focus();
      const pos = start + emoji.length;
      ta.setSelectionRange(pos, pos);
    }, 10);
  };

  // ---- HANDLERS ----
  const handlePostImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressUploadImage(file, 280_000);
      setMediaType('image');
      setMediaDataUrl(compressed);
      setMediaUrl('');
      setMediaCaption(file.name);
      setPostBg('none');
      setComposerExpanded(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể nén ảnh.');
    }
    e.target.value = '';
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    const hasMedia = mediaType === 'image' ? Boolean(mediaDataUrl) : Boolean(mediaUrl.trim());
    const cleanText = normalizeCompactLines(postContent);
    if (!cleanText && !hasMedia) {
      notify('Vui lòng nhập nội dung hoặc đính kèm ảnh/media.');
      return;
    }

    const encodedContent = encodeVinaBookContent(
      {
        audience: postAudience,
        bg: hasMedia ? 'none' : postBg,
        font: postFont,
        align: postAlign,
      },
      cleanText
    );

    setPosting(true);
    try {
      if (postAudience === 'private') {
        const localItem: SocialPostItem = {
          id: `priv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          authorId: user.uid,
          authorName: user.displayName || user.email || 'Bạn',
          authorPhoto: user.photoURL || '',
          category: postCategory,
          content: encodedContent,
          mediaType: hasMedia ? mediaType : 'none',
          mediaUrl: mediaType !== 'image' ? mediaUrl.trim() : '',
          mediaDataUrl: mediaType === 'image' ? mediaDataUrl : '',
          mediaCaption: mediaCaption.trim(),
          likesCount: 0,
          likedByUids: [],
          commentsCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        const nextList = [localItem, ...privatePosts];
        setPrivatePosts(nextList);
        savePrivatePosts(user.uid, nextList);
        notify('Đã lưu bài viết ở chế độ riêng tư (Chỉ mình tôi)!');
      } else {
        await createSocialPost(user, {
          content: encodedContent,
          category: postCategory,
          mediaType: hasMedia ? mediaType : 'none',
          mediaUrl: mediaType !== 'image' ? mediaUrl.trim() : '',
          mediaDataUrl: mediaType === 'image' ? mediaDataUrl : '',
          mediaCaption: mediaCaption.trim(),
        });
        notify(
          postAudience === 'friends'
            ? 'Đã đăng bài viết dành riêng cho Bạn bè trên VinaBook!'
            : 'Đã đăng bài Công khai lên cộng đồng VinaBook!'
        );
      }

      setPostContent('');
      setMediaType('none');
      setMediaUrl('');
      setMediaDataUrl('');
      setMediaCaption('');
      setPostBg('none');
      setShowPreview(false);
      setComposerExpanded(false);
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setPosting(false);
    }
  };

  const handleEditPostContent = async (
    post: SocialPostItem,
    isPrivateLocal: boolean,
    nextBody: string
  ): Promise<boolean> => {
    if (!user) {
      onSignIn();
      return false;
    }
    const cleanText = normalizeCompactLines(nextBody);
    if (!cleanText && post.mediaType === 'none') {
      notify('Nội dung bài viết không được để trống.');
      return false;
    }
    const { meta } = parseVinaBookContent(post.content);
    const updatedContent = encodeVinaBookContent(meta, cleanText);

    if (isPrivateLocal) {
      const nextList = privatePosts.map((p) =>
        p.id === post.id ? { ...p, content: updatedContent, updatedAt: Date.now() } : p
      );
      setPrivatePosts(nextList);
      savePrivatePosts(user.uid, nextList);
      notify('Đã lưu chỉnh sửa bài viết riêng tư!');
      return true;
    }

    if (post.commentsCount > 0) {
      notify('Bài viết đã có bình luận nên đã khóa chỉnh sửa — bạn chỉ có thể xóa bài viết.');
      return false;
    }
    if (Date.now() - post.createdAt >= POST_EDIT_WINDOW_MS) {
      notify('Đã quá thời hạn 30 phút kể từ lúc đăng — bạn chỉ có thể xóa bài viết.');
      return false;
    }

    try {
      await updateSocialPostContent(post.id, updatedContent);
      notify('Đã lưu chỉnh sửa bài viết VinaBook!');
      return true;
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
      return false;
    }
  };

  const openMemberProfile = (target: ProfileTargetMember) => {
    setProfileTarget(target);
    setActiveTab('profile');
  };

  const openMyProfile = () => {
    if (!user) {
      onSignIn();
      return;
    }
    openMemberProfile({
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'Thành viên VinaOffice',
      photo: user.photoURL || '',
      email: user.email || undefined,
      planLabel: userProfile?.plan ? `Gói ${userProfile.plan.toUpperCase()}` : undefined,
    });
  };

  const handleChangePostAudience = async (
    post: SocialPostItem,
    isPrivateLocal: boolean,
    nextAudience: VinaBookAudience
  ) => {
    if (!user) return;
    const { meta, body } = parseVinaBookContent(post.content);
    const updatedContent = encodeVinaBookContent({ ...meta, audience: nextAudience }, body);

    try {
      if (isPrivateLocal && nextAudience !== 'private') {
        await createSocialPost(user, {
          content: updatedContent,
          category: post.category,
          mediaType: post.mediaType,
          mediaUrl: post.mediaUrl,
          mediaDataUrl: post.mediaDataUrl,
          mediaCaption: post.mediaCaption,
        });
        const remaining = privatePosts.filter((p) => p.id !== post.id);
        setPrivatePosts(remaining);
        savePrivatePosts(user.uid, remaining);
        notify(`Đã chuyển bài viết sang chế độ ${nextAudience === 'friends' ? 'Bạn bè' : 'Công khai'}!`);
      } else if (!isPrivateLocal && nextAudience === 'private') {
        const localCopy: SocialPostItem = {
          ...post,
          id: `priv_${Date.now()}`,
          content: updatedContent,
          updatedAt: Date.now(),
        };
        const nextPrivate = [localCopy, ...privatePosts];
        setPrivatePosts(nextPrivate);
        savePrivatePosts(user.uid, nextPrivate);
        await deleteSocialPost(post.id);
        notify('Đã chuyển bài viết sang chế độ riêng tư (Chỉ mình tôi)!');
      } else if (!isPrivateLocal) {
        await updateSocialPostContent(post.id, updatedContent);
        notify(`Đã cập nhật quyền riêng tư: ${nextAudience === 'friends' ? 'Bạn bè' : 'Công khai'}!`);
      }
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleDeletePost = async (post: SocialPostItem, isPrivateLocal: boolean) => {
    if (isPrivateLocal && user) {
      const remaining = privatePosts.filter((p) => p.id !== post.id);
      setPrivatePosts(remaining);
      savePrivatePosts(user.uid, remaining);
      notify('Đã xóa bài viết riêng tư.');
      return;
    }
    try {
      await deleteSocialPost(post.id);
      notify('Đã xóa bài đăng.');
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleSharePost = async (postId: string) => {
    await copyToolShareUrl({ section: 'vinabook', tab: 'feed', post: postId });
    notify('Đã sao chép đường dẫn bài viết VinaBook!');
  };

  const handleSendFriendRequest = async (target: { uid: string; name: string; photo?: string }) => {
    if (!user) {
      onSignIn();
      return;
    }
    try {
      const res = await sendFriendRequest(user, target);
      if (res?.status === 'accepted') {
        notify(`Bạn và ${target.name} đã trở thành bạn bè! Có thể nhắn tin kể cả khi offline.`);
      } else {
        notify(`Đã gửi lời mời kết bạn tới ${target.name}!`);
      }
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleRespondFriendRequest = async (reqId: string, status: 'accepted' | 'rejected') => {
    try {
      await respondFriendRequest(reqId, status);
      notify(
        status === 'accepted'
          ? 'Đã đồng ý kết bạn! Giờ 2 bạn có thể nhắn tin offline bất cứ lúc nào.'
          : 'Đã từ chối lời mời kết bạn.'
      );
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleCancelFriendRequest = async (reqId: string) => {
    try {
      await removeFriendRequest(reqId);
      notify('Đã hủy lời mời kết bạn.');
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleStartDm = (target: { uid: string; name: string; avatar?: string }) => {
    if (!user) {
      onSignIn();
      return;
    }
    if (target.uid === user.uid) return;
    setDmTarget(target);
    setChatRoomMode('dm');
    setActiveTab('chat');
  };

  const handleChatImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressUploadImage(file, 240_000);
      setChatMediaUrl(compressed);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể nén ảnh.');
    }
    e.target.value = '';
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (!chatDraft.trim() && !chatMediaUrl) return;
    setChatSending(true);
    try {
      if (chatRoomMode === 'dm' && dmTarget) {
        await sendVinaChatMessage(user, {
          roomId: buildDmRoomId(user.uid, dmTarget.uid),
          roomType: 'dm',
          recipientId: dmTarget.uid,
          recipientName: dmTarget.name,
          text: chatDraft.trim(),
          mediaDataUrl: chatMediaUrl,
        });
      } else {
        await sendVinaChatMessage(user, {
          roomId: communityRoomId,
          roomType: 'community',
          text: chatDraft.trim(),
          mediaDataUrl: chatMediaUrl,
        });
      }
      setChatDraft('');
      setChatMediaUrl('');
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setChatSending(false);
    }
  };

  const handleCreateCloudBackup = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    setBackupBusy(true);
    try {
      const label =
        backupLabel.trim() ||
        `Sao lưu ${new Date().toLocaleDateString('vi-VN')} ${new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })}`;
      const payload = JSON.stringify({
        version: 'vinaoffice-backup-v1',
        exportedAt: Date.now(),
        accountEmail: user.email || '',
        docs: officeDocs,
      });
      await savePersonalAccountBackup(user, {
        label,
        docCount: officeDocs.length,
        snapshotJson: payload,
      });
      setBackupLabel('');
      await loadBackups();
      notify(`Đã sao lưu riêng ${officeDocs.length} tài liệu lên tài khoản Google (${user.email})!`);
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setBackupBusy(false);
    }
  };

  const handleDownloadBackupFile = (docsToExport: OfficeDocument[], filenamePrefix = 'vinaoffice-backup') => {
    const payload = JSON.stringify(
      {
        version: 'vinaoffice-backup-v1',
        exportedAt: Date.now(),
        accountEmail: user?.email || 'local',
        docs: docsToExport,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    downloadBlob(blob, `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.vinaoffice-backup.json`);
    notify('Đã tải tệp .vinaoffice-backup.json — bạn có thể lưu vào Google Drive cá nhân!');
  };

  const handleRestoreSnapshot = (item: PersonalBackupItem) => {
    try {
      const parsed = JSON.parse(item.snapshotJson);
      const docs = Array.isArray(parsed?.docs) ? (parsed.docs as OfficeDocument[]) : [];
      if (docs.length === 0) {
        notify('Bản sao lưu không có tài liệu hợp lệ.');
        return;
      }
      onRestoreDocs(docs);
      notify(`Đã khôi phục ${docs.length} tài liệu từ bản sao lưu "${item.label}"!`);
    } catch {
      notify('Không thể đọc dữ liệu bản sao lưu này.');
    }
  };

  const handleRestoreFromLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const docs = Array.isArray(parsed?.docs) ? (parsed.docs as OfficeDocument[]) : [];
      if (docs.length === 0) {
        notify('Tệp không đúng định dạng bản sao lưu VinaOffice.');
      } else {
        onRestoreDocs(docs);
        notify(`Đã khôi phục thành công ${docs.length} tài liệu từ tệp backup!`);
      }
    } catch {
      notify('Lỗi đọc tệp sao lưu JSON.');
    }
    e.target.value = '';
  };

  const handleDeleteSnapshot = async (id: string) => {
    if (!user) return;
    setBackupBusy(true);
    try {
      await deletePersonalAccountBackup(user, id);
      setBackups((prev) => prev.filter((b) => b.id !== id));
      notify('Đã xóa bản sao lưu cá nhân.');
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setBackupBusy(false);
    }
  };

  const composerHasMedia = mediaType === 'image' ? Boolean(mediaDataUrl) : Boolean(mediaUrl.trim());
  const activeDmIsFriend = dmTarget ? acceptedFriendUidSet.has(dmTarget.uid) : false;
  const activeDmIsOnline = dmTarget ? onlineUidSet.has(dmTarget.uid) : false;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <span>
              {isVi
                ? 'VinaBook & VinaChat — Mạng xã hội, Kết bạn & Nhắn tin Offline'
                : 'VinaBook & VinaChat — Social Feed, Friends & Offline Chat'}
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Soạn bài đa định dạng + Emoji, chọn quyền riêng tư, thả 6 cảm xúc cho bài viết & bình luận, kết bạn để nhắn tin kể cả khi offline.'
              : 'Rich-text & emoji posts, audience privacy, 6 reactions on posts & replies, mutual friends, and offline 1-on-1 chat.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('feed')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 ${
                activeTab === 'feed'
                  ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>VinaBook</span>
              {incomingFriendRequests.length > 0 && (
                <span className="px-1.5 py-0 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                  {incomingFriendRequests.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={openMyProfile}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 ${
                activeTab === 'profile'
                  ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
              title="Mở trang cá nhân VinaBook của bạn"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Trang cá nhân</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 ${
                activeTab === 'chat'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>VinaChat ({acceptedFriends.length > 0 ? `${acceptedFriends.length} bạn` : onlineUsers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('templates')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 ${
                activeTab === 'templates'
                  ? 'bg-white dark:bg-slate-700 text-violet-700 dark:text-violet-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Kho Mẫu 1 chạm</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('backup')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 ${
                activeTab === 'backup'
                  ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Sao lưu Google</span>
            </button>
          </div>

          {onShareLink && (
            <button
              type="button"
              onClick={onShareLink}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
            >
              <Link2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Chia sẻ</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
            >
              <X className="w-3.5 h-3.5" />
              <span>Đóng</span>
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* ===================== TAB 1: VINABOOK MEDIA FEED ===================== */}
      {activeTab === 'feed' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Feed Column */}
          <div className="lg:col-span-8 space-y-4">
            {/* Hidden Image Input shared between Compact Trigger Bar & Expanded Composer */}
            <input
              ref={postImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handlePostImageUpload(e)}
            />

            {/* Compact Collapsible Facebook-Style Composer */}
            {!composerExpanded ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={openMyProfile}
                    className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500"
                    title="Mở trang cá nhân của bạn"
                  >
                    {user?.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || ''}
                        className="w-9 h-9 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-sm flex items-center justify-center">
                        {(user?.displayName || 'V').slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setComposerExpanded(true);
                      window.setTimeout(() => composerTextareaRef.current?.focus(), 60);
                    }}
                    className="flex-1 text-left px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 transition-colors truncate"
                  >
                    {user
                      ? `${user.displayName || 'Bạn'} ơi, bạn đang nghĩ gì thế?`
                      : 'Đăng nhập để chia sẻ bài viết lên VinaBook...'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setComposerExpanded(true);
                      postImageInputRef.current?.click();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors"
                  >
                    <ImageIcon className="w-4 h-4 text-emerald-600" />
                    <span>Ảnh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPostBg(postBg === 'none' ? 'ocean' : postBg);
                      setComposerExpanded(true);
                      window.setTimeout(() => composerTextareaRef.current?.focus(), 60);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors"
                  >
                    <Palette className="w-4 h-4 text-violet-600" />
                    <span>Nền màu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setComposerExpanded(true);
                      window.setTimeout(() => composerTextareaRef.current?.focus(), 60);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors"
                  >
                    <Smile className="w-4 h-4 text-amber-500" />
                    <span>Soạn bài</span>
                  </button>
                </div>
              </div>
            ) : (
            <form
              onSubmit={(e) => void handlePublishPost(e)}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900/70 p-4 space-y-3 shadow-xs"
            >
              {/* Top Row: User + Audience Selector + Collapse */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || ''}
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-sm flex items-center justify-center shrink-0">
                      {(user?.displayName || 'V').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {user?.displayName || user?.email?.split('@')[0] || 'Thành viên VinaBook'}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      {AUDIENCE_OPTIONS.map((opt) => {
                        const Icon = opt.Icon;
                        const active = postAudience === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPostAudience(opt.id)}
                            title={opt.desc}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                              active
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            <Icon className="w-2.5 h-2.5" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      showPreview
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showPreview ? 'Đang xem trước' : 'Xem trước'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerExpanded(false)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Thu gọn khung soạn bài"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Thu gọn</span>
                  </button>
                </div>
              </div>

              {/* Rich Formatting Toolbar */}
              <div className="flex flex-wrap items-center gap-1 p-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                <button
                  type="button"
                  onClick={() => applyTextFormat('**', '**')}
                  title="Chữ đậm (**text**)"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyTextFormat('*', '*')}
                  title="Chữ nghiêng (*text*)"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyTextFormat('__', '__')}
                  title="Gạch chân (__text__)"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Underline className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyTextFormat('==', '==')}
                  title="Tô sáng (==text==)"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-amber-600 dark:text-amber-400"
                >
                  <Highlighter className="w-3.5 h-3.5" />
                </button>
                <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
                <button
                  type="button"
                  onClick={() => applyTextFormat('## ', '', true)}
                  title="Tiêu đề (## )"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Heading2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyTextFormat('- ', '', true)}
                  title="Danh sách gạch đầu dòng"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyTextFormat('> ', '', true)}
                  title="Trích dẫn"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Quote className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyTextFormat('`', '`')}
                  title="Đoạn mã / công thức (`code`)"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Code className="w-3.5 h-3.5" />
                </button>
                <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
                <select
                  value={postFont}
                  onChange={(e) => setPostFont(e.target.value as VinaBookFont)}
                  className="px-1.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                  title="Kiểu chữ bài đăng"
                >
                  <option value="sans">Chữ Hiện đại</option>
                  <option value="serif">Chữ Báo chí</option>
                  <option value="mono">Chữ Kỹ thuật</option>
                </select>
                <button
                  type="button"
                  onClick={() => setPostAlign((a) => (a === 'left' ? 'center' : 'left'))}
                  title={postAlign === 'left' ? 'Đang căn trái — bấm để căn giữa' : 'Đang căn giữa — bấm để căn trái'}
                  className={`p-1.5 rounded-lg ${
                    postAlign === 'center'
                      ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                      : 'hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {postAlign === 'center' ? <AlignCenter className="w-3.5 h-3.5" /> : <AlignLeft className="w-3.5 h-3.5" />}
                </button>
                <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
                <VinaBookEmojiButton
                  size="sm"
                  position="bottom"
                  align="left"
                  onSelect={insertComposerEmoji}
                />
              </div>

              {/* Textarea OR Live Rich Preview */}
              {showPreview ? (
                <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 min-h-[88px]">
                  {postContent.trim() ? (
                    <VinaBookRichText
                      body={postContent}
                      meta={{
                        audience: postAudience,
                        bg: composerHasMedia ? 'none' : postBg,
                        font: postFont,
                        align: postAlign,
                      }}
                    />
                  ) : (
                    <div className="text-xs text-slate-400">Nhập nội dung để xem trước kiểu hiển thị...</div>
                  )}
                </div>
              ) : (
                <textarea
                  ref={composerTextareaRef}
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  rows={4}
                  placeholder={
                    user
                      ? `${user.displayName || 'Bạn'} ơi, viết bài chia sẻ không giới hạn độ dài, mẫu văn bản, mẹo bảng tính hoặc hình ảnh cùng VinaBook... (hỗ trợ **đậm**, *nghiêng*, ## tiêu đề, Emoji)`
                      : 'Đăng nhập Google để đăng bài chia sẻ ảnh, video, tài liệu lên VinaBook...'
                  }
                  className={`w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[13.5px] leading-[1.42] focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y ${
                    postFont === 'serif' ? 'font-serif' : postFont === 'mono' ? 'font-mono' : 'font-sans'
                  } ${postAlign === 'center' ? 'text-center' : 'text-left'}`}
                />
              )}

              {/* Colored Status Card Background Picker (when no media attached) */}
              {!composerHasMedia && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                    Nền bài viết:
                  </span>
                  {STATUS_CARD_BACKGROUNDS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setPostBg(bg.id)}
                      title={bg.label}
                      className={`w-6 h-6 rounded-lg transition-transform ${bg.previewClass} ${
                        postBg === bg.id
                          ? 'ring-2 ring-blue-600 ring-offset-1 scale-110'
                          : 'hover:scale-105 opacity-85'
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Media Attachment Preview / Link Input */}
              {mediaType === 'image' && mediaDataUrl && (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                  <img src={mediaDataUrl} alt="Ảnh đính kèm" className="max-h-72 w-full object-contain" />
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType('none');
                      setMediaDataUrl('');
                      setMediaCaption('');
                    }}
                    className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/75 text-white hover:bg-slate-900"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {(mediaType === 'video_link' || mediaType === 'audio_link' || mediaType === 'doc_link') && (
                <div className="flex flex-col sm:flex-row gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <input
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder={
                      mediaType === 'video_link'
                        ? 'Dán link YouTube hoặc MP4...'
                        : mediaType === 'audio_link'
                        ? 'Dán link file Audio MP3/WAV...'
                        : 'Dán link tài liệu VinaOffice hoặc công cụ...'
                    }
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <input
                    value={mediaCaption}
                    onChange={(e) => setMediaCaption(e.target.value)}
                    placeholder="Tên hiển thị (tùy chọn)"
                    className="sm:w-44 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType('none');
                      setMediaUrl('');
                      setMediaCaption('');
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Bottom Media & Publish Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => postImageInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Ảnh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType('video_link');
                      setPostBg('none');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Film className="w-3.5 h-3.5 text-rose-600" />
                    <span>Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType('audio_link');
                      setPostBg('none');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Music className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType('doc_link');
                      setPostBg('none');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-600" />
                    <span>Link Tài liệu</span>
                  </button>
                  <select
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value as SocialPostItem['category'])}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                  >
                    {POST_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.labelVi}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={posting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{user ? (posting ? 'Đang đăng...' : 'Đăng bài') : 'Đăng nhập để đăng'}</span>
                </button>
              </div>
            </form>
            )}

            {/* Audience + Category Filter Strip */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Mọi quyền xem' },
                    { id: 'public', label: '🌐 Công khai' },
                    { id: 'friends', label: '👥 Bạn bè' },
                    { id: 'private', label: `🔒 Riêng tư (${privatePosts.length})` },
                  ] as const
                ).map((af) => (
                  <button
                    key={af.id}
                    type="button"
                    onClick={() => setAudienceFilter(af.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      audienceFilter === af.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {af.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                    categoryFilter === 'all'
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Tất cả ({visibleFeedEntries.length})
                </button>
                {POST_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                      categoryFilter === cat.id
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cat.labelVi}
                  </button>
                ))}
              </div>
            </div>

            {/* Posts Stream */}
            {visibleFeedEntries.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
                <Globe className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Chưa có bài đăng nào trong mục này
                </div>
                <p className="text-xs text-slate-500">
                  Hãy đăng bài chia sẻ hình ảnh, biểu mẫu, mẹo văn phòng hoặc chuyển bộ lọc để xem thêm!
                </p>
              </div>
            ) : (
              visibleFeedEntries.map(({ post, isPrivateLocal }) => {
                const rel = getFriendRelation(post.authorId);
                return (
                  <VinaBookPostCard
                    key={post.id}
                    post={post}
                    isPrivateLocal={isPrivateLocal}
                    user={user}
                    highlighted={initialPostId === post.id}
                    commentsOpen={Boolean(expandedComments[post.id])}
                    friendStatus={rel.status}
                    friendReqId={rel.reqId}
                    onToggleComments={() =>
                      setExpandedComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                    }
                    onOpenLightbox={setLightboxPhoto}
                    onOpenProfile={openMemberProfile}
                    onStartDm={handleStartDm}
                    onSendFriendReq={(t) => void handleSendFriendRequest(t)}
                    onRespondFriendReq={(id, st) => void handleRespondFriendRequest(id, st)}
                    onCancelFriendReq={(id) => void handleCancelFriendRequest(id)}
                    onChangeAudience={(p, priv, next) => void handleChangePostAudience(p, priv, next)}
                    onEditPost={(p, priv, nextBody) => handleEditPostContent(p, priv, nextBody)}
                    onDeletePost={(p, priv) => void handleDeletePost(p, priv)}
                    onSharePost={(id) => void handleSharePost(id)}
                    onSignIn={onSignIn}
                    onNotify={notify}
                  />
                );
              })
            )}
          </div>

          {/* Right Sidebar: Incoming Friend Requests, Friends (Offline Chat), Members & Backup */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Incoming Friend Requests */}
            {incomingFriendRequests.length > 0 && (
              <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900 p-4 space-y-2.5">
                <h2 className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-amber-600" />
                  <span>Lời mời kết bạn ({incomingFriendRequests.length})</span>
                </h2>
                <div className="space-y-2">
                  {incomingFriendRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/70 dark:border-amber-900/60"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {req.fromPhoto ? (
                          <img src={req.fromPhoto} alt={req.fromName} className="w-7 h-7 rounded-full object-cover shrink-0" />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {req.fromName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {req.fromName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleRespondFriendRequest(req.id, 'accepted')}
                          className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                        >
                          Đồng ý
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRespondFriendRequest(req.id, 'rejected')}
                          className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold hover:bg-slate-200"
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Accepted Friends List (Persistent Offline Chat) */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  <span>Bạn bè VinaBook ({acceptedFriends.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Mở VinaChat →
                </button>
              </div>
              {acceptedFriends.length === 0 ? (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Kết bạn với đồng nghiệp trên VinaBook để nhắn tin riêng tư 1-1 kể cả khi đối phương đang offline.
                </p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {acceptedFriends.map((f) => (
                    <div key={f.uid} className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openMemberProfile({ uid: f.uid, name: f.name, photo: f.avatar || '' })}
                        className="flex items-center gap-2 min-w-0 text-left hover:opacity-85"
                        title={`Xem trang cá nhân của ${f.name}`}
                      >
                        <div className="relative shrink-0">
                          {f.avatar ? (
                            <img src={f.avatar} alt={f.name} className="w-7 h-7 rounded-full object-cover" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] flex items-center justify-center">
                              {f.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <span
                            className={`w-2 h-2 rounded-full ring-2 ring-white dark:ring-slate-900 absolute -bottom-0.5 -right-0.5 ${
                              f.online ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate hover:underline">
                            {f.name}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {f.online ? 'Đang trực tuyến' : 'Offline · Nhận tin lưu trữ'}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartDm({ uid: f.uid, name: f.name, avatar: f.avatar })}
                        className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-100 shrink-0"
                      >
                        Chat
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Community Members Directory */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Thành viên cộng đồng ({knownMembers.length})</span>
                </h2>
              </div>
              {knownMembers.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Mời đồng nghiệp hoặc bạn bè truy cập VinaOffice để kết bạn và nhắn tin ngay tại đây.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {knownMembers.slice(0, 10).map((m) => {
                    const rel = getFriendRelation(m.uid);
                    return (
                      <div key={m.uid} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openMemberProfile({ uid: m.uid, name: m.name, photo: m.avatar || '' })}
                          className="flex items-center gap-2 min-w-0 text-left hover:opacity-85"
                          title={`Xem trang cá nhân của ${m.name}`}
                        >
                          <div className="relative shrink-0">
                            {m.avatar ? (
                              <img src={m.avatar} alt={m.name} className="w-7 h-7 rounded-full object-cover" />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-[10px] flex items-center justify-center">
                                {m.name.slice(0, 1).toUpperCase()}
                              </div>
                            )}
                            {m.online && (
                              <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 absolute -bottom-0.5 -right-0.5" />
                            )}
                          </div>
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate hover:underline">
                            {m.name}
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          {rel.status === 'none' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleSendFriendRequest({ uid: m.uid, name: m.name, photo: m.avatar })
                              }
                              className="px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-semibold hover:bg-blue-100"
                            >
                              Kết bạn
                            </button>
                          )}
                          {rel.status === 'pending_out' && rel.reqId && (
                            <button
                              type="button"
                              onClick={() => void handleCancelFriendRequest(rel.reqId!)}
                              className="px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold"
                            >
                              Đã gửi
                            </button>
                          )}
                          {rel.status === 'pending_in' && rel.reqId && (
                            <button
                              type="button"
                              onClick={() => void handleRespondFriendRequest(rel.reqId!, 'accepted')}
                              className="px-2 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-bold"
                            >
                              Đồng ý
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleStartDm(m)}
                            className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            Chat
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 p-4 space-y-2.5">
              <div className="text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>Sao lưu Tài khoản Google Riêng biệt</span>
              </div>
              <p className="text-[11px] text-indigo-800/80 dark:text-indigo-300/90 leading-relaxed">
                Mỗi tài khoản Google có kho sao lưu riêng tư tuyệt đối (chỉ chủ tài khoản đọc/khôi phục) và hỗ trợ tải tệp <code>.vinaoffice-backup.json</code> về Google Drive cá nhân.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('backup')}
                className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                Mở Kho Sao lưu Cá nhân →
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ===================== TAB 1.5: FACEBOOK-STYLE PERSONAL PROFILE PAGE ===================== */}
      {activeTab === 'profile' && profileTarget && (
        <VinaBookProfilePage
          member={profileTarget}
          currentUser={user}
          posts={allAccessibleEntries.map(({ post, isPrivateLocal }) => ({ post, isPrivateLocal }))}
          friends={acceptedFriends.map((f) => ({
            uid: f.uid,
            name: f.name,
            photo: f.avatar || '',
          }))}
          templates={communityTemplatesForProfile}
          friendStatus={getFriendRelation(profileTarget.uid).status}
          friendReqId={getFriendRelation(profileTarget.uid).reqId}
          onBackToFeed={() => setActiveTab('feed')}
          onOpenComposerOnFeed={() => {
            setActiveTab('feed');
            setComposerExpanded(true);
            window.setTimeout(() => composerTextareaRef.current?.focus(), 80);
          }}
          onSendFriendReq={(t) => void handleSendFriendRequest(t)}
          onCancelFriendReq={(id) => void handleCancelFriendRequest(id)}
          onRespondFriendReq={(id, st) => void handleRespondFriendRequest(id, st)}
          onStartDm={handleStartDm}
          onSelectProfile={openMemberProfile}
          onOpenLightbox={setLightboxPhoto}
          onCloneTemplate={onCloneCommunityTemplate}
          renderPostCard={({ post, isPrivateLocal }) => {
            const rel = getFriendRelation(post.authorId);
            return (
              <VinaBookPostCard
                key={post.id}
                post={post}
                isPrivateLocal={isPrivateLocal}
                user={user}
                highlighted={initialPostId === post.id}
                commentsOpen={Boolean(expandedComments[post.id])}
                friendStatus={rel.status}
                friendReqId={rel.reqId}
                onToggleComments={() =>
                  setExpandedComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                }
                onOpenLightbox={setLightboxPhoto}
                onOpenProfile={openMemberProfile}
                onStartDm={handleStartDm}
                onSendFriendReq={(t) => void handleSendFriendRequest(t)}
                onRespondFriendReq={(id, st) => void handleRespondFriendRequest(id, st)}
                onCancelFriendReq={(id) => void handleCancelFriendRequest(id)}
                onChangeAudience={(p, priv, next) => void handleChangePostAudience(p, priv, next)}
                onEditPost={(p, priv, nextBody) => handleEditPostContent(p, priv, nextBody)}
                onDeletePost={(p, priv) => void handleDeletePost(p, priv)}
                onSharePost={(id) => void handleSharePost(id)}
                onSignIn={onSignIn}
                onNotify={notify}
              />
            );
          }}
          onNotify={notify}
        />
      )}

      {/* ===================== TAB 2: VINACHAT REALTIME & OFFLINE DM ===================== */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[560px]">
          {/* Left Rooms, Friends (Offline DM) & Requests */}
          <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-4 overflow-y-auto max-h-[600px]">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2">
                Phòng Chat Cộng đồng
              </div>
              {COMMUNITY_CHANNELS.map((ch) => {
                const active = chatRoomMode === 'community' && communityRoomId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setChatRoomMode('community');
                      setCommunityRoomId(ch.id);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl transition-colors ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold"># {ch.labelVi}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{ch.descVi}</div>
                  </button>
                );
              })}
            </div>

            {/* Incoming Friend Requests in VinaChat */}
            {incomingFriendRequests.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600 px-2">
                  Lời mời kết bạn ({incomingFriendRequests.length})
                </div>
                {incomingFriendRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900"
                  >
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {req.fromName}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleRespondFriendRequest(req.id, 'accepted')}
                        className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold"
                      >
                        Đồng ý
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRespondFriendRequest(req.id, 'rejected')}
                        className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-semibold"
                      >
                        Bỏ qua
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Accepted Friends — Persistent Offline 1-on-1 Chat */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2 flex items-center justify-between">
                <span>Bạn bè · Chat 1-1 & Offline ({acceptedFriends.length})</span>
                <span className="text-emerald-600">
                  {acceptedFriends.filter((f) => f.online).length} online
                </span>
              </div>
              {acceptedFriends.length === 0 ? (
                <div className="px-2 py-2 text-[11px] text-slate-400">
                  Khi đồng ý kết bạn, danh sách bạn bè sẽ lưu vĩnh viễn tại đây để bạn nhắn tin bất cứ lúc nào (kể cả khi đối phương offline).
                </div>
              ) : (
                <div className="space-y-1">
                  {acceptedFriends.map((f) => {
                    const active = chatRoomMode === 'dm' && dmTarget?.uid === f.uid;
                    return (
                      <button
                        key={f.uid}
                        type="button"
                        onClick={() => handleStartDm({ uid: f.uid, name: f.name, avatar: f.avatar })}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                          active
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="relative shrink-0">
                          {f.avatar ? (
                            <img src={f.avatar} alt={f.name} className="w-7 h-7 rounded-full object-cover" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] flex items-center justify-center">
                              {f.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <span
                            className={`w-2 h-2 rounded-full ring-2 ring-white dark:ring-slate-900 absolute -bottom-0.5 -right-0.5 ${
                              f.online ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {f.name}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {f.online ? 'Đang hoạt động' : 'Đang offline · Nhắn tin lưu trữ'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Other Members */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2 flex items-center justify-between">
                <span>Thành viên khác ({knownMembers.filter((m) => !acceptedFriendUidSet.has(m.uid)).length})</span>
              </div>
              {knownMembers.filter((m) => !acceptedFriendUidSet.has(m.uid)).length === 0 ? (
                <div className="px-2 py-2 text-[11px] text-slate-400">
                  Khi có thành viên khác online hoặc đăng bài trên VinaBook, bạn có thể gửi kết bạn hoặc nhắn tin ngay.
                </div>
              ) : (
                <div className="space-y-1">
                  {knownMembers
                    .filter((m) => !acceptedFriendUidSet.has(m.uid))
                    .map((m) => {
                      const active = chatRoomMode === 'dm' && dmTarget?.uid === m.uid;
                      const rel = getFriendRelation(m.uid);
                      return (
                        <div
                          key={m.uid}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors ${
                            active
                              ? 'bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleStartDm(m)}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left"
                          >
                            <div className="relative shrink-0">
                              {m.avatar ? (
                                <img src={m.avatar} alt={m.name} className="w-7 h-7 rounded-full object-cover" />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[10px] flex items-center justify-center">
                                  {m.name.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              {m.online && (
                                <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 absolute -bottom-0.5 -right-0.5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {m.name}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {m.online ? 'Đang hoạt động' : 'Thành viên VinaBook'}
                              </div>
                            </div>
                          </button>
                          {rel.status === 'none' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleSendFriendRequest({ uid: m.uid, name: m.name, photo: m.avatar })
                              }
                              className="px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[10px] font-bold shrink-0"
                            >
                              + KB
                            </button>
                          )}
                          {rel.status === 'pending_out' && (
                            <span className="text-[10px] text-amber-600 font-semibold shrink-0">Chờ duyệt</span>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          {/* Right Message Stream */}
          <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden h-[580px]">
            {/* Chat Header */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate flex items-center gap-2">
                  <span>
                    {chatRoomMode === 'dm' && dmTarget
                      ? dmTarget.name
                      : `# ${COMMUNITY_CHANNELS.find((c) => c.id === communityRoomId)?.labelVi || 'Cộng đồng'}`}
                  </span>
                  {chatRoomMode === 'dm' && dmTarget && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        activeDmIsOnline
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {activeDmIsOnline ? 'Đang online' : 'Offline · Nhận tin lưu trữ'}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500">
                  {chatRoomMode === 'dm' && dmTarget
                    ? activeDmIsFriend
                      ? 'Bạn bè VinaBook · Tin nhắn được lưu an toàn kể cả khi đối phương ngoại tuyến'
                      : 'Hội thoại riêng tư 2 chiều (kết bạn để giữ danh bạ chat offline lâu dài)'
                    : 'Tin nhắn đồng bộ thời gian thực cho toàn bộ thành viên VinaOffice'}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {chatRoomMode === 'dm' && dmTarget && !activeDmIsFriend && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleSendFriendRequest({
                        uid: dmTarget.uid,
                        name: dmTarget.name,
                        photo: dmTarget.avatar,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>Kết bạn</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const url = buildToolShareUrl({ section: 'vinabook', tab: 'chat' });
                    await navigator.clipboard?.writeText(url).catch(() => {});
                    notify('Đã sao chép link mời vào VinaChat!');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Share2 className="w-3 h-3" />
                  <span>Mời chat</span>
                </button>
              </div>
            </div>

            {/* Messages */}
            <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40 dark:bg-slate-950/30">
              {chatMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-1.5">
                  <MessageSquare className="w-7 h-7 opacity-40" />
                  <p>
                    {chatRoomMode === 'dm' && dmTarget
                      ? `Hãy gửi tin nhắn đầu tiên tới ${dmTarget.name} (lưu lại kể cả khi đang offline)!`
                      : 'Chưa có tin nhắn nào trong phòng này. Hãy gửi lời chào đầu tiên!'}
                  </p>
                </div>
              ) : (
                chatMessages.map((msg) => {
                  const isMe = user?.uid === msg.senderId;
                  return (
                    <div key={msg.id} className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                      {!isMe &&
                        (msg.senderPhoto ? (
                          <img
                            src={msg.senderPhoto}
                            alt={msg.senderName}
                            className="w-7 h-7 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {msg.senderName.slice(0, 1).toUpperCase()}
                          </div>
                        ))}
                      <div className={`max-w-[78%] space-y-1 ${isMe ? 'items-end flex flex-col' : ''}`}>
                        {!isMe && (
                          <div className="text-[10px] font-semibold text-slate-500 px-1">{msg.senderName}</div>
                        )}
                        <div
                          className={`rounded-2xl px-3.5 py-2 text-xs leading-[1.42] shadow-2xs ${
                            isMe
                              ? 'bg-blue-600 text-white rounded-br-sm'
                              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                          }`}
                        >
                          {msg.mediaDataUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxPhoto({
                                  src: msg.mediaDataUrl,
                                  caption: msg.text || 'Ảnh VinaChat',
                                  authorName: msg.senderName,
                                  authorPhoto: msg.senderPhoto,
                                  createdAt: msg.createdAt,
                                })
                              }
                              className="block mb-1.5 rounded-lg overflow-hidden focus:outline-none"
                              title="Nhấn để phóng to ảnh"
                            >
                              <img
                                src={msg.mediaDataUrl}
                                alt="Ảnh chat"
                                className="max-h-56 rounded-lg object-contain bg-black/5 hover:opacity-95 transition-opacity"
                              />
                            </button>
                          )}
                          {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}
                        </div>
                        <div className="text-[10px] text-slate-400 px-1">
                          {new Date(msg.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Chat Input with Image + Emoji */}
            <form
              onSubmit={(e) => void handleSendChat(e)}
              className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
            >
              {chatMediaUrl && (
                <div className="relative inline-block">
                  <img
                    src={chatMediaUrl}
                    alt="Ảnh gửi"
                    className="h-16 rounded-lg border border-slate-200 dark:border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => setChatMediaUrl('')}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {!user ? (
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Đăng nhập tài khoản Google để tham gia nhắn tin VinaChat.</span>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    Đăng nhập Google
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    ref={chatImgInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleChatImageUpload(e)}
                  />
                  <button
                    type="button"
                    onClick={() => chatImgInputRef.current?.click()}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    title="Gửi ảnh"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>
                  <VinaBookEmojiButton
                    size="sm"
                    position="top"
                    align="left"
                    title="Chèn Emoji vào tin nhắn"
                    onSelect={(em) => setChatDraft((prev) => `${prev}${em}`)}
                  />
                  <input
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    maxLength={2000}
                    placeholder={
                      chatRoomMode === 'dm' && dmTarget
                        ? `Nhắn tin tới ${dmTarget.name}...`
                        : 'Nhập tin nhắn VinaChat...'
                    }
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={chatSending || (!chatDraft.trim() && !chatMediaUrl)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Gửi</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* ===================== TAB 3: PERSONAL GOOGLE ACCOUNT BACKUP ===================== */}
      {activeTab === 'backup' && (
        <div className="space-y-5">
          {/* Account Ownership Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Kho Sao lưu Tài khoản Google Riêng biệt
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {user ? (
                      <>
                        Đang gắn bảo mật riêng cho tài khoản:{' '}
                        <strong className="text-slate-800 dark:text-slate-200">{user.email}</strong> (UID riêng, cô lập hoàn toàn khỏi người dùng khác).
                      </>
                    ) : (
                      'Đăng nhập tài khoản Google để tạo bản sao lưu Cloud riêng tư & đồng bộ mọi thiết bị.'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadBackupFile(officeDocs, 'vinaoffice-personal')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Tải tệp .json lưu Google Drive</span>
                </button>
                <input
                  ref={restoreFileInputRef}
                  type="file"
                  accept=".json,.vinaoffice-backup.json"
                  className="hidden"
                  onChange={(e) => void handleRestoreFromLocalFile(e)}
                />
                <button
                  type="button"
                  onClick={() => restoreFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  <span>Khôi phục từ tệp</span>
                </button>
              </div>
            </div>

            {!user ? (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-amber-900 dark:text-amber-200">
                  <strong>Đang ở chế độ Máy cục bộ (Local):</strong> Bạn vẫn có thể tải tệp{' '}
                  <code>.vinaoffice-backup.json</code> ở trên, hoặc đăng nhập Google để lưu trực tiếp các bản chụp Cloud riêng theo tài khoản.
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0"
                >
                  Đăng nhập Google ngay
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <input
                  value={backupLabel}
                  onChange={(e) => setBackupLabel(e.target.value)}
                  placeholder={`Tên bản sao lưu (VD: Hồ sơ Q4 - ${officeDocs.length} tài liệu)...`}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={() => void handleCreateCloudBackup()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>
                    {backupBusy
                      ? 'Đang sao lưu...'
                      : `Tạo bản sao lưu Cloud riêng (${officeDocs.length} tệp)`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={() => void loadBackups()}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${backupBusy ? 'animate-spin' : ''}`} />
                </button>
              </div>
            )}
          </div>

          {/* Saved Cloud Snapshots List */}
          {user && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100">
                <span className="flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4 text-indigo-600" />
                  <span>Lịch sử Bản sao lưu Riêng ({backups.length})</span>
                </span>
                <span className="text-[11px] font-normal text-slate-500">
                  {userProfile?.email || user.email}
                </span>
              </div>

              {backups.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Chưa có bản sao lưu Cloud riêng nào. Nhấn <strong>"Tạo bản sao lưu Cloud riêng"</strong> để chụp nhanh toàn bộ tài liệu VinaDoc, VinaSheet, VinaSlide của bạn!
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {backups.map((b) => (
                    <div
                      key={b.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {b.label}
                        </div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                          <span>{b.docCount} tài liệu</span>
                          <span>{(b.sizeBytes / 1024).toFixed(1)} KB</span>
                          <span>{new Date(b.createdAt).toLocaleString('vi-VN')}</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-0.5">
                            <Check className="w-3 h-3" /> Riêng tư ({b.ownerEmail})
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRestoreSnapshot(b)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <CloudDownload className="w-3.5 h-3.5" />
                          <span>Khôi phục</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const blob = new Blob([b.snapshotJson], { type: 'application/json;charset=utf-8' });
                            downloadBlob(blob, `${b.label.replace(/[^a-zA-Z0-9_-]+/g, '_')}.vinaoffice-backup.json`);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Tải về máy / Google Drive"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSnapshot(b.id)}
                          className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Xóa bản sao lưu"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB: KHO MẪU CỘNG ĐỒNG 1 CHẠM ===================== */}
      {activeTab === 'templates' && (
        <VinaBookTemplatesTab
          user={user}
          lang={lang}
          officeDocs={officeDocs}
          onSignIn={onSignIn}
          onCloneTemplate={(tpl) => {
            if (onCloneCommunityTemplate) {
              onCloneCommunityTemplate(tpl);
            } else {
              notify(`Đã chọn mẫu "${tpl.title}"!`);
            }
          }}
          onNotify={notify}
        />
      )}

      {/* Facebook-Style Full-Screen Photo Lightbox */}
      <VinaBookPhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </div>
  );
};
