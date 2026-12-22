import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Layers,
  Lock,
  Pin,
  Sparkles,
} from 'lucide-react';
import {
  APP_NAVIGATION_GROUPS,
  ONBOARDING_CHECKLIST_ITEMS,
  getAllShellNavItems,
  loadUnifiedShellPrefs,
  recordRecentAppId,
  saveUnifiedShellPrefs,
  toggleOnboardingItem,
  togglePinnedAppId,
  type AppNavGroupId,
  type AppNavItem,
  type UnifiedShellPrefs,
} from '../config/appNavigationGroups';

export interface UnifiedAppShellNavProps {
  lang?: 'vi' | 'en';
  onOpenSection: (sectionId: string) => void;
  onLaunchTool: (toolId: string) => void;
  onOpenModal: (modalId: 'vault_search' | 'command_palette' | 'activation_center') => void;
}

export const UnifiedAppShellNav: React.FC<UnifiedAppShellNavProps> = ({
  lang = 'vi',
  onOpenSection,
  onLaunchTool,
  onOpenModal,
}) => {
  const isVi = lang === 'vi';
  const [prefs, setPrefs] = useState<UnifiedShellPrefs>(() => loadUnifiedShellPrefs());
  const [activeGroup, setActiveGroup] = useState<AppNavGroupId>('productivity');
  const [showChecklist, setShowChecklist] = useState(false);

  const updatePrefs = (next: UnifiedShellPrefs) => {
    setPrefs(next);
    saveUnifiedShellPrefs(next);
  };

  const allItemsById = useMemo(() => {
    const map = new Map<string, AppNavItem>();
    for (const item of getAllShellNavItems()) map.set(item.id, item);
    return map;
  }, []);

  const pinnedItems = useMemo(
    () => prefs.pinnedIds.map((id) => allItemsById.get(id)).filter((x): x is AppNavItem => Boolean(x)),
    [prefs.pinnedIds, allItemsById]
  );

  const recentItems = useMemo(
    () => prefs.recentIds.map((id) => allItemsById.get(id)).filter((x): x is AppNavItem => Boolean(x)),
    [prefs.recentIds, allItemsById]
  );

  const currentGroup = APP_NAVIGATION_GROUPS.find((g) => g.id === activeGroup) || APP_NAVIGATION_GROUPS[0];
  const completedCount = prefs.completedOnboardingIds.length;
  const totalChecklist = ONBOARDING_CHECKLIST_ITEMS.length;

  const triggerItem = (item: AppNavItem) => {
    updatePrefs(recordRecentAppId(prefs, item.id));
    if (item.targetKind === 'section') onOpenSection(item.targetId);
    else if (item.targetKind === 'tool') onLaunchTool(item.targetId);
    else onOpenModal(item.targetId as 'vault_search' | 'command_palette' | 'activation_center');
  };

  return (
    <section
      aria-label={isVi ? 'Điều hướng 6 nhóm sản phẩm VinaOffice' : 'VinaOffice 6-Group Navigation Shell'}
      className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Compact Top Row: Group Pills + Pinned Count + Onboarding Progress */}
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/80 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
            {isVi ? 'Hệ sinh thái 6 nhóm' : '6-Group Shell'}
          </span>
          <span className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            V4.2
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!prefs.hideOnboardingChecklist && (
            <button
              type="button"
              onClick={() => setShowChecklist((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/40 px-2 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              <span>
                {isVi ? `Khởi đầu ${completedCount}/${totalChecklist}` : `Start ${completedCount}/${totalChecklist}`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => updatePrefs({ ...prefs, collapsed: !prefs.collapsed })}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <span>{prefs.collapsed ? (isVi ? 'Mở rộng' : 'Expand') : isVi ? 'Thu gọn' : 'Collapse'}</span>
            {prefs.collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Pinned Favorites Strip (always visible & single-line scrollable on mobile) */}
      <div className="px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-100 dark:border-slate-800/70">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
          <Pin className="w-3 h-3" />
          {isVi ? 'Ghim' : 'Pinned'}
        </span>
        {pinnedItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => triggerItem(item)}
            className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-300 dark:hover:border-blue-700 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            {isVi ? item.labelVi : item.labelEn}
          </button>
        ))}
        {recentItems.length > 0 && (
          <>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0 ml-2 mr-1">
              <Clock className="w-3 h-3" />
              {isVi ? 'Gần đây' : 'Recent'}
            </span>
            {recentItems.slice(0, 3).map((item) => (
              <button
                key={`recent_${item.id}`}
                type="button"
                onClick={() => triggerItem(item)}
                className="shrink-0 rounded-lg border border-dashed border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {isVi ? item.labelVi : item.labelEn}
              </button>
            ))}
          </>
        )}
      </div>

      {/* Expandable Beginner Onboarding Checklist */}
      {showChecklist && !prefs.hideOnboardingChecklist && (
        <div className="px-3 py-2.5 bg-blue-50/40 dark:bg-blue-950/20 border-b border-blue-100 dark:border-blue-900/60 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-blue-900 dark:text-blue-200">
              {isVi ? 'Checklist làm quen VinaOffice AI (lưu cục bộ trên thiết bị)' : 'Getting Started Checklist (local)'}
            </p>
            <button
              type="button"
              onClick={() => updatePrefs({ ...prefs, hideOnboardingChecklist: true })}
              className="text-[10px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline"
            >
              {isVi ? 'Ẩn gợi ý' : 'Dismiss'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-1.5">
            {ONBOARDING_CHECKLIST_ITEMS.map((step) => {
              const done = prefs.completedOnboardingIds.includes(step.id);
              return (
                <div
                  key={step.id}
                  className={`rounded-lg border px-2 py-1.5 flex items-start gap-1.5 text-[11px] ${
                    done
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'
                      : 'bg-white border-slate-200 text-slate-700 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    aria-label={isVi ? 'Đánh dấu hoàn thành' : 'Toggle complete'}
                    onClick={() => updatePrefs(toggleOnboardingItem(prefs, step.id))}
                    className="mt-0.5 shrink-0"
                  >
                    {done ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Circle className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!done) updatePrefs(toggleOnboardingItem(prefs, step.id));
                      if (step.actionKind === 'section') onOpenSection(step.actionId);
                      else if (step.actionKind === 'tool') onLaunchTool(step.actionId);
                    }}
                    className="text-left leading-snug hover:underline"
                  >
                    {step.labelVi}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Full 6-Group Directory Drawer */}
      {!prefs.collapsed && (
        <div className="p-3 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
            {APP_NAVIGATION_GROUPS.map((group) => {
              const selected = group.id === currentGroup.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setActiveGroup(group.id)}
                  className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                    selected
                      ? group.accentClass
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="text-[11px] font-bold truncate">
                    {isVi ? group.shortLabelVi : group.labelEn.replace('VinaOffice ', '')}
                  </div>
                  <div className="text-[10px] opacity-75 truncate">{group.items.length} mục</div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              <strong className="text-slate-800 dark:text-slate-200">{currentGroup.labelVi}:</strong>{' '}
              {currentGroup.descVi}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
              {currentGroup.items.map((item) => {
                const isPinned = prefs.pinnedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-2.5 flex flex-col justify-between gap-2 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => triggerItem(item)}
                          className="text-left text-xs font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          {isVi ? item.labelVi : item.labelEn}
                        </button>
                        <button
                          type="button"
                          onClick={() => updatePrefs(togglePinnedAppId(prefs, item.id))}
                          title={isPinned ? (isVi ? 'Bỏ ghim' : 'Unpin') : isVi ? 'Ghim lên đầu' : 'Pin'}
                          className={`p-1 rounded ${isPinned ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
                        >
                          <Pin className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{item.descVi}</p>
                    </div>
                    <div className="flex items-center justify-between text-[10px]">
                      <span
                        className={`font-mono px-1.5 py-0.5 rounded ${
                          item.modeTag === 'LOCAL'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : item.modeTag === 'COMMERCIAL_LOCK'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 inline-flex items-center gap-0.5'
                              : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                        }`}
                      >
                        {item.modeTag === 'COMMERCIAL_LOCK' && <Lock className="w-2.5 h-2.5" />}
                        {item.modeTag}
                      </span>
                      <button
                        type="button"
                        onClick={() => triggerItem(item)}
                        className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {isVi ? 'Mở →' : 'Open →'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
