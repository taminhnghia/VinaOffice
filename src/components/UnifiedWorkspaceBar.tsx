import React from 'react';
import {
  Activity,
  Bell,
  Briefcase,
  Building2,
  Clock,
  FolderKanban,
  GitPullRequest,
  MessageSquare,
  Search,
  Share2,
  Star,
  User,
  Video,
  CheckSquare,
  FileText,
} from 'lucide-react';
import {
  WORKSPACE_SCOPES,
  type LinkedEntityKind,
  type OrganizationSummary,
  type WorkspaceScope,
} from '../types/workspace';

export interface UnifiedWorkspaceBarProps {
  activeScope: WorkspaceScope;
  onScopeChange: (scope: WorkspaceScope) => void;
  favoritesOnly: boolean;
  onToggleFavorites: () => void;
  recentOnly: boolean;
  onToggleRecent: () => void;
  unreadNotifications?: number;
  organizations?: OrganizationSummary[];
  activeOrgId?: string;
  onOrgChange?: (orgId: string) => void;
  onOpenGlobalSearch: () => void;
  onOpenActivityCenter: () => void;
  onOpenNotificationInbox: () => void;
  onQuickJump: (target: LinkedEntityKind) => void;
  lang?: 'vi' | 'en';
}

const SCOPE_ICONS: Record<WorkspaceScope, React.ComponentType<{ className?: string }>> = {
  personal: User,
  company: Building2,
  department: Briefcase,
  project: FolderKanban,
  shared: Share2,
};

export const UnifiedWorkspaceBar: React.FC<UnifiedWorkspaceBarProps> = ({
  activeScope,
  onScopeChange,
  favoritesOnly,
  onToggleFavorites,
  recentOnly,
  onToggleRecent,
  unreadNotifications = 0,
  organizations,
  activeOrgId,
  onOrgChange,
  onOpenGlobalSearch,
  onOpenActivityCenter,
  onOpenNotificationInbox,
  onQuickJump,
  lang = 'vi',
}) => {
  const isVi = lang === 'vi';

  return (
    <div className="w-full rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-3 py-2.5 shadow-sm flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {organizations && organizations.length > 0 && onOrgChange && (
            <select
              aria-label={isVi ? 'Chọn tổ chức' : 'Select organization'}
              value={activeOrgId || organizations[0].orgId}
              onChange={(e) => onOrgChange(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {organizations.map((org) => (
                <option key={org.orgId} value={org.orgId}>
                  {org.name}
                </option>
              ))}
            </select>
          )}

          {/* 5 Workspace Scopes */}
          <div
            role="tablist"
            aria-label={isVi ? 'Không gian làm việc thống nhất' : 'Unified Workspace Scopes'}
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 p-1"
          >
            {WORKSPACE_SCOPES.map((scope) => {
              const Icon = SCOPE_ICONS[scope.id];
              const active = activeScope === scope.id;
              return (
                <button
                  key={scope.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => onScopeChange(scope.id)}
                  title={isVi ? scope.descriptionVi : scope.descriptionEn}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{isVi ? scope.labelVi : scope.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Favorites, Recent, Global Search, Activity & Notifications */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleFavorites}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              favoritesOnly
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isVi ? 'Yêu thích' : 'Favorites'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleRecent}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              recentOnly
                ? 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isVi ? 'Gần đây' : 'Recent'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenGlobalSearch}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:border-blue-400 transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{isVi ? 'Tìm nhanh' : 'Search'}</span>
            <kbd className="hidden md:inline-block rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1 text-[10px] font-mono">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onOpenActivityCenter}
            title={isVi ? 'Trung tâm hoạt động' : 'Activity Center'}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Activity className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenNotificationInbox}
            title={isVi ? 'Hộp thư thông báo' : 'Notification Inbox'}
            className="relative inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadNotifications > 99 ? '99+' : unreadNotifications}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Cross-Linked Ecosystem Shortcuts */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[11px]">
        <span className="text-slate-400 font-medium mr-1">
          {isVi ? 'Liên kết nhanh:' : 'Linked:'}
        </span>
        {(
          [
            { id: 'doc', icon: FileText, vi: 'Tài liệu', en: 'Docs' },
            { id: 'meeting', icon: Video, vi: 'Cuộc họp VinaMeet', en: 'VinaMeet' },
            { id: 'task', icon: CheckSquare, vi: 'Đầu việc VinaTask', en: 'VinaTask' },
            { id: 'chat', icon: MessageSquare, vi: 'VinaChat', en: 'VinaChat' },
            { id: 'approval', icon: GitPullRequest, vi: 'Trình duyệt hồ sơ', en: 'Approvals' },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onQuickJump(item.id)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
            >
              <Icon className="w-3 h-3" />
              <span>{isVi ? item.vi : item.en}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
