import type { DocType } from '../types';

export interface WorkspaceTemplateFeaturedMeta {
  id: string;
  docType: DocType;
  categoryLabel: string;
  title: string;
  imageKey: 'executiveReport' | 'techRoadmap';
}

/**
 * Pure zero-asset startup metadata mirror of `src/data/workspaceTemplates.ts`.
 * Keeps the template catalog payload out of the eager Hub imports and remains
 * Node/tsx test-safe (no static .jpg imports inside this module).
 */
export const WORKSPACE_TEMPLATE_COUNTS = {
  total: 38,
  word: 21,
  excel: 8,
  ppt: 9,
} as const;

export const WORKSPACE_TEMPLATE_FEATURED: WorkspaceTemplateFeaturedMeta[] = [
  {
    id: 'ws_word_exec_quarterly',
    docType: 'word',
    categoryLabel: 'Báo cáo · Ảnh + Biểu đồ',
    title: 'Báo cáo Kết quả Kinh doanh & Tài chính Quý',
    imageKey: 'executiveReport',
  },
  {
    id: 'ws_word_tech_proposal',
    docType: 'word',
    categoryLabel: 'Dự án · Sơ đồ + Gantt',
    title: 'Đề xuất Dự án Chuyển đổi số & Lộ trình Gantt',
    imageKey: 'techRoadmap',
  },
  {
    id: 'ws_excel_cashflow',
    docType: 'excel',
    categoryLabel: 'Tài chính · P&L',
    title: 'Quản lý Dòng tiền & P&L 4 Quý',
    imageKey: 'executiveReport',
  },
  {
    id: 'ws_ppt_pitch',
    docType: 'ppt',
    categoryLabel: 'Startup · 8 Slide Pro',
    title: 'Pitch Deck Startup Gọi vốn Cao cấp (8 Slide Full Hiệu ứng)',
    imageKey: 'techRoadmap',
  },
];
