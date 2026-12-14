import React, { useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Briefcase,
  Camera,
  Check,
  Clock,
  Edit3,
  Globe,
  Home,
  Image as ImageIcon,
  Layers,
  Link2,
  MapPin,
  MessageCircle,
  Palette,
  Plus,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityTemplateItem,
  SocialPostItem,
} from '../types';
import {
  type LightboxPhotoPayload,
  parseVinaBookContent,
  VinaBookRichText,
} from './VinaBookRichHelpers';

export interface MemberPersonalProfileMeta {
  bio: string;
  work: string;
  location: string;
  hometown: string;
  website: string;
  coverGradient: string;
  coverImageUrl: string;
}

const COVER_PRESETS: { id: string; label: string; cls: string }[] = [
  { id: 'ocean', label: 'Đại dương', cls: 'bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500' },
  { id: 'sunset', label: 'Hoàng hôn', cls: 'bg-gradient-to-r from-rose-500 via-orange-500 to-amber-400' },
  { id: 'emerald', label: 'Ngọc lục bảo', cls: 'bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-500' },
  { id: 'royal', label: 'Tím Hoàng gia', cls: 'bg-gradient-to-r from-violet-700 via-purple-600 to-fuchsia-500' },
  { id: 'obsidian', label: 'Đêm thành phố', cls: 'bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-900' },
  { id: 'sakura', label: 'Anh đào', cls: 'bg-gradient-to-r from-pink-500 via-rose-400 to-orange-300' },
];

const PROFILE_STORAGE_PREFIX = 'vinaoffice_member_profile_v1_';

export function loadMemberProfileMeta(uid: string): MemberPersonalProfileMeta {
  const defaults: MemberPersonalProfileMeta = {
    bio: 'Thành viên cộng đồng VinaOffice AI · Chia sẻ biểu mẫu, mẹo văn phòng & kết nối công việc.',
    work: 'Văn phòng số · VinaOffice AI',
    location: 'Việt Nam',
    hometown: '',
    website: 'https://www.vinaoffice.asia/',
    coverGradient: 'ocean',
    coverImageUrl: '',
  };
  try {
    const raw = localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${uid}`);
    if (!raw) return defaults;
    return { ...defaults, ...(JSON.parse(raw) as Partial<MemberPersonalProfileMeta>) };
  } catch {
    return defaults;
  }
}

export function saveMemberProfileMeta(uid: string, meta: MemberPersonalProfileMeta): void {
  try {
    localStorage.setItem(`${PROFILE_STORAGE_PREFIX}${uid}`, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

export interface ProfileTargetMember {
  uid: string;
  name: string;
  photo: string;
  email?: string;
  planLabel?: string;
}

interface VinaBookProfilePageProps {
  member: ProfileTargetMember;
  currentUser: User | null;
  posts: { post: SocialPostItem; isPrivateLocal: boolean }[];
  friends: { uid: string; name: string; photo: string }[];
  templates: CommunityTemplateItem[];
  friendStatus: 'none' | 'pending_out' | 'pending_in' | 'friends';
  friendReqId?: string;
  onBackToFeed: () => void;
  onOpenComposerOnFeed: () => void;
  onSendFriendReq: (target: { uid: string; name: string; photo: string }) => void;
  onCancelFriendReq: (reqId: string) => void;
  onRespondFriendReq: (reqId: string, decision: 'accepted' | 'rejected') => void;
  onStartDm: (target: { uid: string; name: string; avatar?: string }) => void;
  onSelectProfile: (target: ProfileTargetMember) => void;
  onOpenLightbox: (photo: LightboxPhotoPayload) => void;
  onCloneTemplate?: (tpl: CommunityTemplateItem) => void;
  renderPostCard: (entry: { post: SocialPostItem; isPrivateLocal: boolean }) => React.ReactNode;
  onNotify: (msg: string) => void;
}

export const VinaBookProfilePage: React.FC<VinaBookProfilePageProps> = ({
  member,
  currentUser,
  posts,
  friends,
  templates,
  friendStatus,
  friendReqId,
  onBackToFeed,
  onOpenComposerOnFeed,
  onSendFriendReq,
  onCancelFriendReq,
  onRespondFriendReq,
  onStartDm,
  onSelectProfile,
  onOpenLightbox,
  onCloneTemplate,
  renderPostCard,
  onNotify,
}) => {
  const isMe = Boolean(currentUser && currentUser.uid === member.uid);
  const [subTab, setSubTab] = useState<'posts' | 'about' | 'friends' | 'photos' | 'templates'>('posts');
  const [meta, setMeta] = useState<MemberPersonalProfileMeta>(() => loadMemberProfileMeta(member.uid));
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [draftMeta, setDraftMeta] = useState<MemberPersonalProfileMeta>(meta);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  // Sync loaded meta when switching to another member's profile
  React.useEffect(() => {
    const loaded = loadMemberProfileMeta(member.uid);
    setMeta(loaded);
    setDraftMeta(loaded);
    setSubTab('posts');
  }, [member.uid]);

  const memberPosts = useMemo(
    () => posts.filter((e) => e.post.authorId === member.uid),
    [posts, member.uid]
  );

  const memberPhotos = useMemo(() => {
    const list: LightboxPhotoPayload[] = [];
    memberPosts.forEach(({ post }) => {
      const src = post.mediaDataUrl || (post.mediaType === 'image' ? post.mediaUrl : '');
      if (post.mediaType === 'image' && src) {
        const parsed = parseVinaBookContent(post.content);
        list.push({
          src,
          caption: post.mediaCaption || parsed.body.slice(0, 120),
          authorName: post.authorName,
          authorPhoto: post.authorPhoto,
          createdAt: post.createdAt,
        });
      }
    });
    return list;
  }, [memberPosts]);

  const memberTemplates = useMemo(
    () => templates.filter((t) => t.authorId === member.uid),
    [templates, member.uid]
  );

  const coverPreset = COVER_PRESETS.find((c) => c.id === meta.coverGradient) || COVER_PRESETS[0];

  const handleSaveProfile = () => {
    setMeta(draftMeta);
    saveMemberProfileMeta(member.uid, draftMeta);
    setShowEditModal(false);
    onNotify('Đã cập nhật Trang cá nhân của bạn!');
  };

  const handleUploadCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1280;
        let w = img.width;
        let h = img.height;
        if (w > maxW) {
          h = Math.round((h * maxW) / w);
          w = maxW;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        const next = { ...meta, coverImageUrl: dataUrl };
        setMeta(next);
        setDraftMeta(next);
        saveMemberProfileMeta(member.uid, next);
        setShowCoverPicker(false);
        onNotify('Đã cập nhật ảnh bìa mới cho Trang cá nhân!');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToFeed}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Quay lại Bảng tin VinaBook</span>
        </button>
        <span className="text-[11px] font-semibold text-slate-400 hidden sm:inline">
          Trang cá nhân thành viên · VinaBook
        </span>
      </div>

      {/* Facebook-Style Hero Cover + Avatar + Actions Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        {/* Cover Photo */}
        <div
          className={`relative h-40 sm:h-56 w-full ${meta.coverImageUrl ? 'bg-slate-900' : coverPreset.cls}`}
        >
          {meta.coverImageUrl && (
            <img
              src={meta.coverImageUrl}
              alt="Ảnh bìa"
              className="w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/50 via-transparent to-transparent" />

          {isMe && (
            <div className="absolute right-3 bottom-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowCoverPicker((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 hover:bg-white text-slate-900 text-xs font-bold shadow-md backdrop-blur-xs transition"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Đổi ảnh bìa</span>
              </button>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadCover}
                className="hidden"
              />
            </div>
          )}

          {isMe && showCoverPicker && (
            <div className="absolute right-3 bottom-14 z-20 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl w-64 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
                <span className="flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-blue-600" />
                  Chọn ảnh bìa
                </span>
                <button type="button" onClick={() => setShowCoverPicker(false)} className="text-slate-400">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {COVER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      const next = { ...meta, coverGradient: p.id, coverImageUrl: '' };
                      setMeta(next);
                      setDraftMeta(next);
                      saveMemberProfileMeta(member.uid, next);
                      setShowCoverPicker(false);
                    }}
                    className={`h-9 rounded-lg ${p.cls} ${
                      !meta.coverImageUrl && meta.coverGradient === p.id
                        ? 'ring-2 ring-blue-600 ring-offset-1'
                        : 'opacity-85 hover:opacity-100'
                    }`}
                    title={p.label}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="w-full py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center justify-center gap-1.5"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Tải ảnh bìa từ máy</span>
              </button>
            </div>
          )}
        </div>

        {/* Profile Identity Row */}
        <div className="px-4 sm:px-6 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 -mt-12 sm:-mt-14 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3.5">
              <div className="relative w-24 h-24 sm:w-32 sm:h-32 rounded-full ring-4 ring-white dark:ring-slate-900 bg-blue-100 dark:bg-blue-950 overflow-hidden shadow-lg shrink-0 flex items-center justify-center">
                {member.photo ? (
                  <img
                    src={member.photo}
                    alt={member.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-3xl sm:text-4xl font-extrabold text-blue-700 dark:text-blue-300">
                    {member.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="pb-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">
                    {member.name}
                  </h2>
                  {member.planLabel && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                      <Sparkles className="w-2.5 h-2.5" />
                      {member.planLabel}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 max-w-xl leading-snug">
                  {meta.bio}
                </p>
                <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 pt-0.5 flex-wrap">
                  <span>{memberPosts.length} bài viết</span>
                  <span>·</span>
                  <span>{isMe ? friends.length : Math.max(friends.length, 1)} bạn bè</span>
                  <span>·</span>
                  <span>{memberPhotos.length} ảnh</span>
                  {memberTemplates.length > 0 && (
                    <>
                      <span>·</span>
                      <span>{memberTemplates.length} mẫu chia sẻ</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap pb-1">
              {isMe ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenComposerOnFeed}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Đăng bài mới</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftMeta(meta);
                      setShowEditModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Chỉnh sửa trang cá nhân</span>
                  </button>
                </>
              ) : (
                <>
                  {friendStatus === 'none' && (
                    <button
                      type="button"
                      onClick={() => onSendFriendReq({ uid: member.uid, name: member.name, photo: member.photo })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Thêm bạn bè</span>
                    </button>
                  )}
                  {friendStatus === 'pending_out' && friendReqId && (
                    <button
                      type="button"
                      onClick={() => onCancelFriendReq(friendReqId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Đã gửi lời mời</span>
                    </button>
                  )}
                  {friendStatus === 'pending_in' && friendReqId && (
                    <button
                      type="button"
                      onClick={() => onRespondFriendReq(friendReqId, 'accepted')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Đồng ý kết bạn</span>
                    </button>
                  )}
                  {friendStatus === 'friends' && (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-800">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Bạn bè</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onStartDm({ uid: member.uid, name: member.name, avatar: member.photo })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-800 dark:text-slate-100 hover:text-blue-700 text-xs font-bold transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Nhắn tin VinaChat</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Facebook Profile Navigation Tabs */}
          <div className="mt-4 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {([
              ['posts', `Bài viết (${memberPosts.length})`],
              ['about', 'Giới thiệu'],
              ['friends', `Bạn bè (${isMe ? friends.length : Math.max(friends.length, 0)})`],
              ['photos', `Ảnh (${memberPhotos.length})`],
              ['templates', `Kho Mẫu (${memberTemplates.length})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSubTab(key)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition relative ${
                  subTab === key
                    ? 'text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/40'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {label}
                {subTab === key && (
                  <span className="absolute left-2 right-2 bottom-0 h-0.5 rounded-full bg-blue-600" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* PROFILE TAB CONTENT */}
      {subTab === 'posts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Sticky Intro / Photos / Friends Column */}
          <div className="lg:col-span-5 space-y-4">
            {/* Giới thiệu */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Giới thiệu</h3>
                {isMe && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftMeta(meta);
                      setShowEditModal(true);
                    }}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Chỉnh sửa
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{meta.bio}</p>
              <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300 pt-1">
                {meta.work && (
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Làm việc tại <strong>{meta.work}</strong></span>
                  </div>
                )}
                {meta.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Sống tại <strong>{meta.location}</strong></span>
                  </div>
                )}
                {meta.hometown && (
                  <div className="flex items-center gap-2">
                    <Home className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Đến từ <strong>{meta.hometown}</strong></span>
                  </div>
                )}
                {meta.website && (
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="text-blue-600 dark:text-blue-400 truncate">{meta.website}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Thành viên VinaBook · VinaOffice AI</span>
                </div>
              </div>
            </div>

            {/* Ảnh nổi bật */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Ảnh</h3>
                {memberPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSubTab('photos')}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Xem tất cả ảnh
                  </button>
                )}
              </div>
              {memberPhotos.length === 0 ? (
                <p className="text-xs text-slate-400">Chưa có ảnh nào được đăng.</p>
              ) : (
                <div className="grid grid-cols-3 gap-1.5 rounded-xl overflow-hidden">
                  {memberPhotos.slice(0, 9).map((ph, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onOpenLightbox(ph)}
                      className="aspect-square overflow-hidden bg-slate-100 dark:bg-slate-800 group"
                    >
                      <img
                        src={ph.src}
                        alt={ph.caption || 'Ảnh'}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Bạn bè */}
            {isMe && (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Bạn bè</h3>
                    <p className="text-[11px] text-slate-400">{friends.length} người bạn</p>
                  </div>
                  {friends.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSubTab('friends')}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Xem tất cả
                    </button>
                  )}
                </div>
                {friends.length === 0 ? (
                  <p className="text-xs text-slate-400">Chưa có bạn bè nào. Hãy bấm Kết bạn trên bảng tin VinaBook!</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {friends.slice(0, 6).map((f) => (
                      <button
                        key={f.uid}
                        type="button"
                        onClick={() => onSelectProfile({ uid: f.uid, name: f.name, photo: f.photo })}
                        className="text-left group space-y-1"
                      >
                        <div className="aspect-square rounded-xl overflow-hidden bg-blue-50 dark:bg-blue-950 flex items-center justify-center">
                          {f.photo ? (
                            <img src={f.photo} alt={f.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                          ) : (
                            <span className="text-lg font-extrabold text-blue-600">{f.name.slice(0, 1).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                          {f.name}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Timeline Feed Column */}
          <div className="lg:col-span-7 space-y-4">
            {isMe && (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex items-center gap-2.5">
                {member.photo ? (
                  <img src={member.photo} alt={member.name} className="w-9 h-9 rounded-full object-cover shrink-0" />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                    {member.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <button
                  type="button"
                  onClick={onOpenComposerOnFeed}
                  className="flex-1 text-left px-3.5 py-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-xs text-slate-500 dark:text-slate-300 transition"
                >
                  {member.name} ơi, bạn đang nghĩ gì thế?
                </button>
              </div>
            )}

            {memberPosts.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-xs text-slate-400">
                {isMe
                  ? 'Trang cá nhân của bạn chưa có bài viết nào. Bấm "Đăng bài mới" để bắt đầu chia sẻ!'
                  : `${member.name} chưa đăng bài viết công khai nào trên VinaBook.`}
              </div>
            ) : (
              memberPosts.map((entry) => (
                <React.Fragment key={entry.post.id}>{renderPostCard(entry)}</React.Fragment>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'about' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Thông tin giới thiệu</h3>
            {isMe && (
              <button
                type="button"
                onClick={() => {
                  setDraftMeta(meta);
                  setShowEditModal(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-bold"
              >
                Chỉnh sửa thông tin
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-400">Tiểu sử (Bio)</div>
              <div className="text-slate-800 dark:text-slate-200 leading-relaxed">{meta.bio || 'Chưa cập nhật'}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-400">Công việc & Đơn vị</div>
              <div className="text-slate-800 dark:text-slate-200 font-semibold">{meta.work || 'Chưa cập nhật'}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-400">Nơi sống hiện tại</div>
              <div className="text-slate-800 dark:text-slate-200 font-semibold">{meta.location || 'Chưa cập nhật'}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-400">Quê quán & Liên kết</div>
              <div className="text-slate-800 dark:text-slate-200">
                {meta.hometown ? `${meta.hometown} · ` : ''}
                {meta.website || 'vinaoffice.asia'}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'friends' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Danh sách bạn bè ({friends.length})
            </h3>
          </div>
          {friends.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Chưa có bạn bè nào được kết nối.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {friends.map((f) => (
                <div
                  key={f.uid}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2.5 hover:border-blue-400 transition"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProfile({ uid: f.uid, name: f.name, photo: f.photo })}
                    className="flex items-center gap-2.5 min-w-0 text-left"
                  >
                    {f.photo ? (
                      <img src={f.photo} alt={f.name} className="w-11 h-11 rounded-xl object-cover shrink-0" />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0">
                        {f.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{f.name}</div>
                      <div className="text-[10px] text-emerald-600 font-semibold">Bạn bè · Xem trang</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartDm({ uid: f.uid, name: f.name, avatar: f.photo })}
                    className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-100 text-slate-600 hover:text-blue-700 shrink-0"
                    title="Nhắn tin VinaChat"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'photos' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Kho ảnh của {member.name} ({memberPhotos.length})
          </h3>
          {memberPhotos.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">Chưa có hình ảnh nào được chia sẻ.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {memberPhotos.map((ph, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onOpenLightbox(ph)}
                  className="aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 group relative"
                >
                  <img
                    src={ph.src}
                    alt={ph.caption || 'Ảnh'}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'templates' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-violet-600" />
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Mẫu tài liệu đã chia sẻ ({memberTemplates.length})
            </h3>
          </div>
          {memberTemplates.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Thành viên này chưa đăng mẫu nào lên Kho Mẫu Cộng đồng.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {memberTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 flex flex-col justify-between"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{tpl.title}</div>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{tpl.description}</p>
                  </div>
                  {onCloneTemplate && (
                    <button
                      type="button"
                      onClick={() => onCloneTemplate(tpl)}
                      className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                    >
                      Dùng mẫu này (1 chạm)
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Profile Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                Chỉnh sửa Trang cá nhân
              </span>
              <button type="button" onClick={() => setShowEditModal(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Tiểu sử ngắn (Bio)</label>
                <textarea
                  rows={3}
                  value={draftMeta.bio}
                  onChange={(e) => setDraftMeta({ ...draftMeta, bio: e.target.value })}
                  maxLength={240}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 resize-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Công việc / Công ty</label>
                <input
                  value={draftMeta.work}
                  onChange={(e) => setDraftMeta({ ...draftMeta, work: e.target.value })}
                  placeholder="VD: Trưởng phòng Hành chính · Công ty ABC"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Nơi sống</label>
                  <input
                    value={draftMeta.location}
                    onChange={(e) => setDraftMeta({ ...draftMeta, location: e.target.value })}
                    placeholder="TP. Hồ Chí Minh"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Quê quán</label>
                  <input
                    value={draftMeta.hometown}
                    onChange={(e) => setDraftMeta({ ...draftMeta, hometown: e.target.value })}
                    placeholder="Hà Nội"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Website / Liên hệ</label>
                <input
                  value={draftMeta.website}
                  onChange={(e) => setDraftMeta({ ...draftMeta, website: e.target.value })}
                  placeholder="https://www.vinaoffice.asia/"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
                >
                  Lưu thay đổi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
