import {
  TOOL_REGISTRY_ITEMS,
  type RegisteredToolItem,
  type ToolCategory,
  type ToolProcessingMode,
} from '../data/toolRegistryData';

export type { RegisteredToolItem, ToolCategory, ToolProcessingMode };

export interface EcosystemProductDef {
  id: string;
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  defaultRoute: string;
  categories: ToolCategory[];
}

export interface SmartToolChainDef {
  id: string;
  titleVi: string;
  descVi: string;
  toolIds: readonly string[];
}

export const ECOSYSTEM_PRODUCTS: readonly EcosystemProductDef[] = [
  {
    id: 'vina_productivity',
    nameVi: 'Vina Productivity',
    nameEn: 'Vina Productivity',
    taglineVi: 'VinaDoc, VinaSheet, VinaSlide & soạn thảo chuyên sâu',
    defaultRoute: '/?section=word',
    categories: ['drafting'],
  },
  {
    id: 'vina_cloud',
    nameVi: 'Vina Cloud',
    nameEn: 'Vina Cloud',
    taglineVi: 'VinaDrive, đồng bộ & kho lưu trữ Offline Vault',
    defaultRoute: '/?section=vinadrive',
    categories: [],
  },
  {
    id: 'vina_social',
    nameVi: 'Vina Social',
    nameEn: 'Vina Social',
    taglineVi: 'VinaBook, VinaSnap & VinaSetlog',
    defaultRoute: '/?section=vinabook',
    categories: [],
  },
  {
    id: 'vina_communication_work',
    nameVi: 'Vina Communication & Team',
    nameEn: 'Vina Communication & Team',
    taglineVi: 'VinaMeet, VinaChat, VinaBoard & điều phối nhóm',
    defaultRoute: '/?section=utilities&tool=vina_meet_room',
    categories: ['team'],
  },
  {
    id: 'vina_business',
    nameVi: 'Vina Business',
    nameEn: 'Vina Business',
    taglineVi: 'Tài chính SME, kế toán, thuế, nhân sự & pháp lý',
    defaultRoute: '/?section=utilities&tool=vina_cashflow_sme',
    categories: ['finance', 'legal'],
  },
  {
    id: 'vina_utilities',
    nameVi: 'Vina Utilities',
    nameEn: 'Vina Utilities',
    taglineVi: 'PDF Studio, OCR, chuyển đổi & làm sạch dữ liệu',
    defaultRoute: '/?section=utilities&tool=word_to_pdf',
    categories: ['pdf_data'],
  },
  {
    id: 'vina_language',
    nameVi: 'Vina Language',
    nameEn: 'Vina Language',
    taglineVi: 'NetViet Engine: bộ gõ, chính tả & chuyển mã tiếng Việt',
    defaultRoute: '/?section=utilities&tool=vn_encoding',
    categories: [],
  },
  {
    id: 'vina_intelligence',
    nameVi: 'Vina Intelligence',
    nameEn: 'Vina Intelligence',
    taglineVi: 'AI Copilot, OCR thông minh, dịch thuật & bóc băng họp',
    defaultRoute: '/?section=hub',
    categories: [],
  },
  {
    id: 'vina_platform',
    nameVi: 'Vina Platform',
    nameEn: 'Vina Platform',
    taglineVi: 'Admin CMS, phân quyền RBAC, Feature Flags & PWA',
    defaultRoute: '/?section=admin',
    categories: [],
  },
] as const;

export const SMART_TOOL_CHAINS: readonly SmartToolChainDef[] = [
  {
    id: 'meeting_to_action',
    titleVi: 'Họp nhóm → Biên bản → Giao việc',
    descVi: 'Từ phòng họp VinaMeet đến ghi chú cuộc họp và bảng theo dõi đầu việc.',
    toolIds: ['vina_meet_room', 'vina_meet_notes', 'vina_task_hub'],
  },
  {
    id: 'doc_to_signed_pdf',
    titleVi: 'Soạn thảo → PDF chuẩn → Đóng dấu ZIP',
    descVi: 'Hoàn thiện văn bản Word sang PDF phân trang chuẩn rồi ký/đóng dấu hàng loạt.',
    toolIds: ['word_to_pdf', 'pdf_toolkit', 'vina_batch_sign_zip'],
  },
  {
    id: 'sales_to_cashflow',
    titleVi: 'Khách hàng → Báo giá → Sổ quỹ SME',
    descVi: 'Quản lý khách hàng, lập báo giá bán hàng và đối soát dòng tiền thu chi.',
    toolIds: ['vina_crm_mini', 'sales_quote', 'vina_cashflow_sme'],
  },
  {
    id: 'ocr_to_ledger',
    titleVi: 'Quét hóa đơn → Làm sạch dữ liệu → Bảng kê VAT',
    descVi: 'Bóc tách chứng từ tự động, chuẩn hóa bảng dữ liệu và tổng hợp thuế.',
    toolIds: ['vina_ocr_table', 'data_cleaner', 'vat_ledger'],
  },
] as const;

/** Normalize Vietnamese text for diacritic-insensitive search (handles đ/Đ properly). */
export function normalizeViText(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function getAllRegisteredTools(disabledToolIds: readonly string[] = []): RegisteredToolItem[] {
  if (!disabledToolIds || disabledToolIds.length === 0) {
    return [...TOOL_REGISTRY_ITEMS];
  }
  const blocked = new Set(disabledToolIds);
  return TOOL_REGISTRY_ITEMS.filter((item) => !blocked.has(item.id));
}

export function getToolById(toolId: string): RegisteredToolItem | undefined {
  return TOOL_REGISTRY_ITEMS.find((item) => item.id === toolId);
}

export function getToolDeepLink(toolId: string): string {
  return `/?section=utilities&tool=${encodeURIComponent(toolId)}`;
}

export interface SearchToolsOptions {
  category?: ToolCategory | 'featured' | 'all';
  processingMode?: ToolProcessingMode | 'all';
  disabledToolIds?: readonly string[];
}

export function searchRegisteredTools(
  query: string,
  options: SearchToolsOptions = {}
): RegisteredToolItem[] {
  const { category = 'all', processingMode = 'all', disabledToolIds = [] } = options;
  let list = getAllRegisteredTools(disabledToolIds);

  if (category === 'featured') {
    list = list.filter((item) => item.featured);
  } else if (category !== 'all') {
    list = list.filter((item) => item.category === category);
  }

  if (processingMode !== 'all') {
    list = list.filter((item) => item.processingMode === processingMode);
  }

  const normalizedQ = normalizeViText(query);
  if (!normalizedQ) return list;
  const tokens = normalizedQ.split(' ').filter(Boolean);
  return list.filter((item) => {
    const haystack = normalizeViText(
      `${item.id} ${item.titleVi} ${item.titleEn} ${item.descVi} ${item.category} ${item.pricing}`
    );
    return tokens.every((tok) => haystack.includes(tok));
  });
}

export interface RegistryStats {
  total: number;
  featured: number;
  byCategory: Record<ToolCategory, number>;
  byProcessingMode: Record<ToolProcessingMode, number>;
  productsCount: number;
  smartChainsCount: number;
}

export function getRegistryStats(disabledToolIds: readonly string[] = []): RegistryStats {
  const list = getAllRegisteredTools(disabledToolIds);
  const byCategory: Record<ToolCategory, number> = {
    drafting: 0,
    finance: 0,
    legal: 0,
    pdf_data: 0,
    team: 0,
  };
  const byProcessingMode: Record<ToolProcessingMode, number> = {
    local: 0,
    cloud: 0,
    hybrid: 0,
  };
  let featured = 0;
  for (const item of list) {
    if (item.featured) featured += 1;
    byCategory[item.category] += 1;
    byProcessingMode[item.processingMode] += 1;
  }
  return {
    total: list.length,
    featured,
    byCategory,
    byProcessingMode,
    productsCount: ECOSYSTEM_PRODUCTS.length,
    smartChainsCount: SMART_TOOL_CHAINS.length,
  };
}

export function getSmartChainsForTool(toolId: string): SmartToolChainDef[] {
  return SMART_TOOL_CHAINS.filter((chain) => chain.toolIds.includes(toolId));
}

export function getRelatedTools(toolId: string, limit = 4): RegisteredToolItem[] {
  const current = getToolById(toolId);
  if (!current) return [];
  const prioritized = new Set<string>();
  for (const chain of getSmartChainsForTool(toolId)) {
    for (const id of chain.toolIds) {
      if (id !== toolId) prioritized.add(id);
    }
  }
  const results: RegisteredToolItem[] = [];
  for (const id of prioritized) {
    const found = getToolById(id);
    if (found) results.push(found);
  }
  for (const item of TOOL_REGISTRY_ITEMS) {
    if (results.length >= limit) break;
    if (item.id === toolId || prioritized.has(item.id)) continue;
    if (item.category === current.category) {
      results.push(item);
    }
  }
  return results.slice(0, limit);
}
