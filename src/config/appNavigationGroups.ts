export type AppNavGroupId =
  | 'productivity'
  | 'workspace'
  | 'connect'
  | 'ai_studio'
  | 'utilities'
  | 'business';

export interface AppNavItem {
  id: string;
  groupId: AppNavGroupId;
  labelVi: string;
  labelEn: string;
  descVi: string;
  /** Target section or utility tool deep link */
  targetKind: 'section' | 'tool' | 'modal';
  targetId: string;
  deepLink: string;
  modeTag: 'LOCAL' | 'CONNECTED' | 'COMMERCIAL_LOCK';
}

export interface AppNavGroup {
  id: AppNavGroupId;
  order: number;
  labelVi: string;
  labelEn: string;
  shortLabelVi: string;
  descVi: string;
  accentClass: string;
  items: readonly AppNavItem[];
}

export interface OnboardingChecklistItem {
  id: string;
  labelVi: string;
  targetDeepLink: string;
  actionKind: 'section' | 'tool' | 'modal';
  actionId: string;
}

export type DashboardWidgetId =
  | 'pinned_apps'
  | 'recent_apps'
  | 'onboarding_checklist'
  | 'quick_search_clipboard'
  | 'group_directory';

export const DEFAULT_DASHBOARD_WIDGET_ORDER: readonly DashboardWidgetId[] = [
  'pinned_apps',
  'recent_apps',
  'onboarding_checklist',
  'quick_search_clipboard',
  'group_directory',
];

export interface UnifiedShellPrefs {
  pinnedIds: string[];
  recentIds: string[];
  completedOnboardingIds: string[];
  collapsed: boolean;
  hideOnboardingChecklist: boolean;
  uiMode: 'simple' | 'advanced';
  widgetOrder: DashboardWidgetId[];
  hiddenWidgets: DashboardWidgetId[];
}

export const SHELL_PREFS_STORAGE_KEY = 'vinaoffice_unified_shell_prefs_v42';

export const ONBOARDING_CHECKLIST_ITEMS: readonly OnboardingChecklistItem[] = [
  {
    id: 'create_first_doc',
    labelVi: 'Mở VinaDoc & tạo tài liệu đầu tiên',
    targetDeepLink: '/?section=word',
    actionKind: 'section',
    actionId: 'word',
  },
  {
    id: 'try_vinaslide_classic',
    labelVi: 'Thử VinaSlide (chuyển chế độ Ribbon ↔ Cổ điển)',
    targetDeepLink: '/?section=ppt',
    actionKind: 'section',
    actionId: 'ppt',
  },
  {
    id: 'check_vinadrive_vault',
    labelVi: 'Kiểm tra VinaDrive Vault V3 (lưu trữ cục bộ + sao lưu)',
    targetDeepLink: '/?section=vinadrive',
    actionKind: 'section',
    actionId: 'vinadrive',
  },
  {
    id: 'explore_75_utilities',
    labelVi: 'Khám phá 75 tiện ích & Nét Việt',
    targetDeepLink: '/?section=utilities',
    actionKind: 'tool',
    actionId: 'vn_encoding',
  },
  {
    id: 'browse_templates_12',
    labelVi: 'Xem Kho mẫu 12 lĩnh vực tiếng Việt',
    targetDeepLink: '/?section=templates',
    actionKind: 'section',
    actionId: 'templates',
  },
];

export const APP_NAVIGATION_GROUPS: readonly AppNavGroup[] = [
  {
    id: 'productivity',
    order: 1,
    labelVi: 'VinaOffice Productivity',
    labelEn: 'VinaOffice Productivity',
    shortLabelVi: 'Văn phòng',
    descVi: 'VinaDoc, VinaSheet, VinaSlide, VinaPDF & Kho mẫu 12 nhóm.',
    accentClass: 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800',
    items: [
      { id: 'vinadoc', groupId: 'productivity', labelVi: 'VinaDoc', labelEn: 'VinaDoc', descVi: 'Soạn thảo DOCX, NĐ30 & PDF chuẩn trang', targetKind: 'section', targetId: 'word', deepLink: '/?section=word', modeTag: 'LOCAL' },
      { id: 'vinasheet', groupId: 'productivity', labelVi: 'VinaSheet', labelEn: 'VinaSheet', descVi: 'Bảng tính công thức, Kanban & thuế TNCN', targetKind: 'section', targetId: 'excel', deepLink: '/?section=excel', modeTag: 'LOCAL' },
      { id: 'vinaslide', groupId: 'productivity', labelVi: 'VinaSlide', labelEn: 'VinaSlide', descVi: 'Trình chiếu Ribbon ↔ Cổ điển & Diễn giả', targetKind: 'section', targetId: 'ppt', deepLink: '/?section=ppt', modeTag: 'LOCAL' },
      { id: 'vinapdf', groupId: 'productivity', labelVi: 'VinaPDF', labelEn: 'VinaPDF', descVi: 'Ghép/tách, ký, giáp lai & so sánh PDF', targetKind: 'section', targetId: 'vinapdf', deepLink: '/?section=vinapdf', modeTag: 'LOCAL' },
      { id: 'templates', groupId: 'productivity', labelVi: 'Kho mẫu 12 nhóm', labelEn: 'Template Hub', descVi: 'Mẫu tham khảo có thể chỉnh sửa toàn phần', targetKind: 'section', targetId: 'templates', deepLink: '/?section=templates', modeTag: 'LOCAL' },
    ],
  },
  {
    id: 'workspace',
    order: 2,
    labelVi: 'VinaOffice Workspace',
    labelEn: 'VinaOffice Workspace',
    shortLabelVi: 'Không gian',
    descVi: 'VinaDrive Vault V3, VinaVault, VinaTask, VinaBoard & VinaFlow.',
    accentClass: 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800',
    items: [
      { id: 'vinadrive', groupId: 'workspace', labelVi: 'VinaDrive Vault V3', labelEn: 'VinaDrive Vault V3', descVi: 'IndexedDB byte-for-byte, tags, trùng SHA-256 & sao lưu', targetKind: 'section', targetId: 'vinadrive', deepLink: '/?section=vinadrive', modeTag: 'LOCAL' },
      { id: 'vinavault', groupId: 'workspace', labelVi: 'VinaVault Search', labelEn: 'VinaVault Search', descVi: 'Tìm kiếm toàn văn tiếng Việt không dấu', targetKind: 'modal', targetId: 'vault_search', deepLink: '/?section=hub&modal=vault', modeTag: 'LOCAL' },
      { id: 'vinatask', groupId: 'workspace', labelVi: 'VinaTask', labelEn: 'VinaTask', descVi: 'Kanban, hạn việc & liên kết biên bản họp', targetKind: 'tool', targetId: 'vina_task_hub', deepLink: '/?section=utilities&tool=vina_task_hub', modeTag: 'LOCAL' },
      { id: 'vinaboard', groupId: 'workspace', labelVi: 'VinaBoard', labelEn: 'VinaBoard', descVi: 'Bảng trắng tư duy & Mindmap kéo-thả', targetKind: 'tool', targetId: 'vina_board', deepLink: '/?section=utilities&tool=vina_board', modeTag: 'LOCAL' },
      { id: 'vinaflow', groupId: 'workspace', labelVi: 'VinaFlow', labelEn: 'VinaFlow', descVi: 'Quy trình trình ký & phê duyệt nội bộ', targetKind: 'tool', targetId: 'approval', deepLink: '/?section=utilities&tool=approval', modeTag: 'CONNECTED' },
    ],
  },
  {
    id: 'connect',
    order: 3,
    labelVi: 'VinaOffice Connect',
    labelEn: 'VinaOffice Connect',
    shortLabelVi: 'Kết nối',
    descVi: 'VinaBook, VinaChat, VinaCall, VinaMeet, VinaSnap & VinaMood.',
    accentClass: 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800',
    items: [
      { id: 'vinabook', groupId: 'connect', labelVi: 'VinaBook', labelEn: 'VinaBook', descVi: 'Bảng tin nội bộ, tìm kiếm & chia sẻ nhanh', targetKind: 'section', targetId: 'vinabook', deepLink: '/?section=vinabook', modeTag: 'CONNECTED' },
      { id: 'vinachat', groupId: 'connect', labelVi: 'VinaChat & Call', labelEn: 'VinaChat & Call', descVi: 'Nhắn tin nội bộ, phản hồi nhanh & trạng thái', targetKind: 'section', targetId: 'vinabook', deepLink: '/?section=vinabook&tab=chat', modeTag: 'CONNECTED' },
      { id: 'vinameet', groupId: 'connect', labelVi: 'VinaMeet', labelEn: 'VinaMeet', descVi: 'Họp video STUN mesh, phòng chờ & bảng trắng', targetKind: 'tool', targetId: 'vina_meet_room', deepLink: '/?section=utilities&tool=vina_meet_room', modeTag: 'CONNECTED' },
      { id: 'vinasnap', groupId: 'connect', labelVi: 'VinaSnap', labelEn: 'VinaSnap', descVi: 'Khoảnh khắc 1:1 kèm thẻ cảm xúc & trả lời chat', targetKind: 'section', targetId: 'vinabook', deepLink: '/?section=vinabook&tab=snap', modeTag: 'CONNECTED' },
      { id: 'vinamood', groupId: 'connect', labelVi: 'VinaMood', labelEn: 'VinaMood', descVi: 'Check-in trạng thái đồng bộ sang danh bạ', targetKind: 'section', targetId: 'vinabook', deepLink: '/?section=vinabook&tab=mood', modeTag: 'CONNECTED' },
    ],
  },
  {
    id: 'ai_studio',
    order: 4,
    labelVi: 'VinaOffice AI Studio',
    labelEn: 'VinaOffice AI Studio',
    shortLabelVi: 'AI Studio',
    descVi: '8 trợ lý giám sát, VinaKnowledge & tác vụ đa phương thức (cần GEMINI_API_KEY).',
    accentClass: 'text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800',
    items: [
      { id: 'ai_copilot', groupId: 'ai_studio', labelVi: 'Command Palette / AI', labelEn: 'AI Command Palette', descVi: 'Điều lệnh nhanh & 8 trợ lý AI giám sát', targetKind: 'modal', targetId: 'command_palette', deepLink: '/?section=hub&modal=command', modeTag: 'CONNECTED' },
      { id: 'meet_notes', groupId: 'ai_studio', labelVi: 'VinaMeet Notes', labelEn: 'VinaMeet Notes', descVi: 'Ghi chú họp & trích đầu việc sang VinaTask', targetKind: 'tool', targetId: 'vina_meet_notes', deepLink: '/?section=utilities&tool=vina_meet_notes', modeTag: 'CONNECTED' },
      { id: 'ocr_table', groupId: 'ai_studio', labelVi: 'VinaOCR Bảng biểu', labelEn: 'VinaOCR Table', descVi: 'Bóc tách bảng ảnh/scan (Tesseract 0đ / AI)', targetKind: 'tool', targetId: 'vina_ocr_table', deepLink: '/?section=utilities&tool=vina_ocr_table', modeTag: 'LOCAL' },
      { id: 'study_assistant', groupId: 'ai_studio', labelVi: 'Trợ lý Học tập', labelEn: 'Study Assistant', descVi: 'Ôn tập, flashcard & dàn ý thuyết trình', targetKind: 'tool', targetId: 'study_assistant', deepLink: '/?section=utilities&tool=study_assistant', modeTag: 'CONNECTED' },
    ],
  },
  {
    id: 'utilities',
    order: 5,
    labelVi: 'VinaOffice Utilities',
    labelEn: 'VinaOffice Utilities',
    shortLabelVi: '75 Tiện ích',
    descVi: 'Đầy đủ 75 tiện ích đăng ký chuẩn, Nét Việt & chuyển đổi cục bộ 0đ.',
    accentClass: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
    items: [
      { id: 'net_viet', groupId: 'utilities', labelVi: 'Nét Việt Engine', labelEn: 'NetViet Engine', descVi: 'Chuyển mã TCVN3/VNI ↔ Unicode & chính tả', targetKind: 'tool', targetId: 'vn_encoding', deepLink: '/?section=utilities&tool=vn_encoding', modeTag: 'LOCAL' },
      { id: 'converters', groupId: 'utilities', labelVi: 'Chuyển đổi & FX', labelEn: 'Converters & FX', descVi: 'Đơn vị, lịch Âm–Dương, tỷ giá & công cụ nhanh', targetKind: 'section', targetId: 'converters', deepLink: '/?section=converters', modeTag: 'LOCAL' },
      { id: 'batch_sign', groupId: 'utilities', labelVi: 'VinaSign ZIP', labelEn: 'Batch Sign ZIP', descVi: 'Đóng dấu hàng loạt, QR xác thực & xuất ZIP', targetKind: 'tool', targetId: 'vina_batch_sign_zip', deepLink: '/?section=utilities&tool=vina_batch_sign_zip', modeTag: 'LOCAL' },
      { id: 'data_cleaner', groupId: 'utilities', labelVi: 'Làm sạch Dữ liệu', labelEn: 'Data Cleaner', descVi: 'Chuẩn hóa bảng tính & loại trùng lặp', targetKind: 'tool', targetId: 'data_cleaner', deepLink: '/?section=utilities&tool=data_cleaner', modeTag: 'LOCAL' },
      { id: 'word_to_pdf', groupId: 'utilities', labelVi: 'Word → PDF', labelEn: 'Word to PDF', descVi: 'Xuất PDF phân trang chuẩn in trực tiếp', targetKind: 'tool', targetId: 'word_to_pdf', deepLink: '/?section=utilities&tool=word_to_pdf', modeTag: 'LOCAL' },
    ],
  },
  {
    id: 'business',
    order: 6,
    labelVi: 'VinaOffice Business',
    labelEn: 'VinaOffice Business',
    shortLabelVi: 'Doanh nghiệp',
    descVi: 'VinaCRM, Sổ quỹ SME, Lương Net/Gross, Thuế VAT & hợp đồng NexoERP.',
    accentClass: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
    items: [
      { id: 'vinacrm', groupId: 'business', labelVi: 'VinaCRM Mini', labelEn: 'VinaCRM Mini', descVi: 'Khách hàng 360°, Pipeline Kanban & MST', targetKind: 'tool', targetId: 'vina_crm_mini', deepLink: '/?section=utilities&tool=vina_crm_mini', modeTag: 'LOCAL' },
      { id: 'cashflow_sme', groupId: 'business', labelVi: 'Sổ Quỹ SME', labelEn: 'SME Cashflow', descVi: 'Thu – chi dòng tiền xuất VinaSheet công thức', targetKind: 'tool', targetId: 'vina_cashflow_sme', deepLink: '/?section=utilities&tool=vina_cashflow_sme', modeTag: 'LOCAL' },
      { id: 'payroll_studio', groupId: 'business', labelVi: 'Lương Net/Gross', labelEn: 'Payroll Studio', descVi: 'BHXH 4 vùng, thuế TNCN & phiếu lương ZIP', targetKind: 'tool', targetId: 'vina_payroll_studio', deepLink: '/?section=utilities&tool=vina_payroll_studio', modeTag: 'LOCAL' },
      { id: 'vat_ledger', groupId: 'business', labelVi: 'Bảng kê VAT', labelEn: 'VAT Ledger', descVi: 'Tổng hợp hóa đơn GTGT đầu vào – đầu ra', targetKind: 'tool', targetId: 'vat_ledger', deepLink: '/?section=utilities&tool=vat_ledger', modeTag: 'LOCAL' },
      { id: 'nexo_erp', groupId: 'business', labelVi: 'NexoERP Gateway', labelEn: 'NexoERP Gateway', descVi: 'Adapter HMAC Webhook (chờ kích hoạt API)', targetKind: 'modal', targetId: 'activation_center', deepLink: '/?section=admin', modeTag: 'COMMERCIAL_LOCK' },
    ],
  },
];

export const DEFAULT_SHELL_PREFS: UnifiedShellPrefs = {
  pinnedIds: ['vinadoc', 'vinasheet', 'vinaslide', 'vinadrive', 'vinameet'],
  recentIds: [],
  completedOnboardingIds: [],
  collapsed: true,
  hideOnboardingChecklist: false,
  uiMode: 'simple',
  widgetOrder: [...DEFAULT_DASHBOARD_WIDGET_ORDER],
  hiddenWidgets: [],
};

export function getAllShellNavItems(): AppNavItem[] {
  return APP_NAVIGATION_GROUPS.flatMap((g) => g.items);
}

export function getShellNavGroupById(id: AppNavGroupId): AppNavGroup | undefined {
  return APP_NAVIGATION_GROUPS.find((g) => g.id === id);
}

export function getShellNavItemById(id: string): AppNavItem | undefined {
  return getAllShellNavItems().find((item) => item.id === id);
}

export function loadUnifiedShellPrefs(): UnifiedShellPrefs {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_SHELL_PREFS, pinnedIds: [...DEFAULT_SHELL_PREFS.pinnedIds], recentIds: [], completedOnboardingIds: [] };
  }
  try {
    const raw = window.localStorage.getItem(SHELL_PREFS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SHELL_PREFS, pinnedIds: [...DEFAULT_SHELL_PREFS.pinnedIds], recentIds: [], completedOnboardingIds: [] };
    }
    const parsed = JSON.parse(raw) as Partial<UnifiedShellPrefs>;
    const validIds = new Set(getAllShellNavItems().map((i) => i.id));
    const validOnboarding = new Set(ONBOARDING_CHECKLIST_ITEMS.map((i) => i.id));
    return {
      pinnedIds: Array.isArray(parsed.pinnedIds)
        ? parsed.pinnedIds.filter((id) => validIds.has(id)).slice(0, 8)
        : [...DEFAULT_SHELL_PREFS.pinnedIds],
      recentIds: Array.isArray(parsed.recentIds)
        ? parsed.recentIds.filter((id) => validIds.has(id)).slice(0, 6)
        : [],
      completedOnboardingIds: Array.isArray(parsed.completedOnboardingIds)
        ? parsed.completedOnboardingIds.filter((id) => validOnboarding.has(id))
        : [],
      collapsed: typeof parsed.collapsed === 'boolean' ? parsed.collapsed : true,
      hideOnboardingChecklist: Boolean(parsed.hideOnboardingChecklist),
      uiMode: parsed.uiMode === 'advanced' ? 'advanced' : 'simple',
      widgetOrder: Array.isArray(parsed.widgetOrder) && parsed.widgetOrder.length > 0
        ? Array.from(new Set([
            ...parsed.widgetOrder.filter((id): id is DashboardWidgetId => DEFAULT_DASHBOARD_WIDGET_ORDER.includes(id as DashboardWidgetId)),
            ...DEFAULT_DASHBOARD_WIDGET_ORDER,
          ]))
        : [...DEFAULT_DASHBOARD_WIDGET_ORDER],
      hiddenWidgets: Array.isArray(parsed.hiddenWidgets)
        ? parsed.hiddenWidgets.filter((id): id is DashboardWidgetId => DEFAULT_DASHBOARD_WIDGET_ORDER.includes(id as DashboardWidgetId))
        : [],
    };
  } catch {
    return { ...DEFAULT_SHELL_PREFS, pinnedIds: [...DEFAULT_SHELL_PREFS.pinnedIds], recentIds: [], completedOnboardingIds: [] };
  }
}

export function saveUnifiedShellPrefs(prefs: UnifiedShellPrefs): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SHELL_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function togglePinnedAppId(prefs: UnifiedShellPrefs, itemId: string): UnifiedShellPrefs {
  if (!getShellNavItemById(itemId)) return prefs;
  const exists = prefs.pinnedIds.includes(itemId);
  const pinnedIds = exists
    ? prefs.pinnedIds.filter((id) => id !== itemId)
    : [...prefs.pinnedIds, itemId].slice(-8);
  return { ...prefs, pinnedIds };
}

export function recordRecentAppId(prefs: UnifiedShellPrefs, itemId: string): UnifiedShellPrefs {
  if (!getShellNavItemById(itemId)) return prefs;
  const recentIds = [itemId, ...prefs.recentIds.filter((id) => id !== itemId)].slice(0, 6);
  return { ...prefs, recentIds };
}

export function toggleOnboardingItem(prefs: UnifiedShellPrefs, stepId: string): UnifiedShellPrefs {
  const exists = prefs.completedOnboardingIds.includes(stepId);
  const completedOnboardingIds = exists
    ? prefs.completedOnboardingIds.filter((id) => id !== stepId)
    : [...prefs.completedOnboardingIds, stepId];
  return { ...prefs, completedOnboardingIds };
}

export function moveDashboardWidget(
  prefs: UnifiedShellPrefs,
  widgetId: DashboardWidgetId,
  direction: 'up' | 'down'
): UnifiedShellPrefs {
  const list = [...prefs.widgetOrder];
  const idx = list.indexOf(widgetId);
  if (idx === -1) return prefs;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= list.length) return prefs;
  [list[idx], list[swapIdx]] = [list[swapIdx], list[idx]];
  return { ...prefs, widgetOrder: list };
}

export function toggleDashboardWidgetVisibility(
  prefs: UnifiedShellPrefs,
  widgetId: DashboardWidgetId
): UnifiedShellPrefs {
  const isHidden = prefs.hiddenWidgets.includes(widgetId);
  return {
    ...prefs,
    hiddenWidgets: isHidden
      ? prefs.hiddenWidgets.filter((id) => id !== widgetId)
      : [...prefs.hiddenWidgets, widgetId],
  };
}

export function restoreDefaultDashboardWidgets(prefs: UnifiedShellPrefs): UnifiedShellPrefs {
  return {
    ...prefs,
    widgetOrder: [...DEFAULT_DASHBOARD_WIDGET_ORDER],
    hiddenWidgets: [],
  };
}
