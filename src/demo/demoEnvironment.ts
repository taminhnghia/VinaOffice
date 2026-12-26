/**
 * VinaOffice AI V4.7.0 — Strictly Isolated Synthetic Demo Environment & CRUD Store
 *
 * Safety invariants:
 * - Every record carries `isDemoData: true` and uses `demo_` ID prefixes.
 * - Production builds NEVER auto-seed or write demo records into production collections.
 * - Demo transactions NEVER call real payOS; demo emails NEVER reach real recipients.
 * - Authorized reset cleanly restores baseline synthetic records.
 */

export const DEMO_ENVIRONMENT_BANNER_VI =
  'MÔI TRƯỜNG DEMO CÔ LẬP — Dữ liệu mẫu tổng hợp, không phát sinh giao dịch thật và không gửi email thật.';

export function isDemoModeActive(env?: { DEMO_MODE?: string; VITE_DEMO_MODE?: string }): boolean {
  if (env) {
    return env.DEMO_MODE === 'true' || env.VITE_DEMO_MODE === 'true';
  }
  if (typeof window !== 'undefined') {
    const qs = new URLSearchParams(window.location.search);
    if (qs.get('demo') === '1') return true;
  }
  return false;
}

export interface DemoDataset {
  isDemoData: true;
  generatedVersion: '4.7.0';
  users: Array<{ uid: string; displayName: string; role: string; email: string }>;
  companies: Array<{ orgId: string; name: string; departments: string[] }>;
  documents: Array<{ id: string; type: 'word' | 'excel' | 'ppt' | 'pdf'; title: string; folder: string; ownerUid: string; orgId: string }>;
  tasks: Array<{ id: string; title: string; project: string; status: 'todo' | 'doing' | 'done'; assigneeUid: string }>;
  contacts: Array<{ id: string; name: string; department: string; role: string }>;
  meetings: Array<{ id: string; title: string; hostUid: string; participants: string[]; startsAtIso: string }>;
  socialPosts: Array<{ id: string; authorUid: string; content: string; kind: 'post' | 'announcement' }>;
  chatMessages: Array<{ id: string; fromUid: string; toUid: string; text: string }>;
  notifications: Array<{ id: string; title: string; read: boolean }>;
  aiSamples: Array<{ id: string; route: string; summary: string; isDemoSample: true }>;
  sampleOrders: Array<{ orderId: string; ownerUid: string; planId: string; totalVnd: number; status: string }>;
  sampleAuditEvents: Array<{ logId: string; action: string; reason: string }>;
}

export function buildIsolatedDemoDataset(): DemoDataset {
  return {
    isDemoData: true,
    generatedVersion: '4.7.0',
    users: [
      { uid: 'demo_user_owner', displayName: 'Nguyễn Minh An (Demo)', role: 'owner', email: 'demo-owner@example.invalid' },
      { uid: 'demo_user_finance', displayName: 'Lê Quốc Bảo (Demo)', role: 'finance_manager', email: 'demo-finance@example.invalid' },
      { uid: 'demo_user_member', displayName: 'Trần Thu Hà (Demo)', role: 'editor', email: 'demo-member@example.invalid' },
    ],
    companies: [
      {
        orgId: 'demo_org_vina',
        name: 'Công ty Cổ phần Công nghệ Demo Việt',
        departments: ['Ban Giám đốc', 'Hành chính - Nhân sự', 'Kế toán - Tài chính', 'Kinh doanh'],
      },
      {
        orgId: 'demo_org_nexo',
        name: 'Chi nhánh Đối tác Demo Miền Nam',
        departments: ['Vận hành', 'Chăm sóc Khách hàng'],
      },
    ],
    documents: [
      { id: 'demo_doc_word_1', type: 'word', title: '[DEMO] Hợp đồng dịch vụ mẫu NĐ30', folder: 'Pháp chế', ownerUid: 'demo_user_owner', orgId: 'demo_org_vina' },
      { id: 'demo_doc_sheet_1', type: 'excel', title: '[DEMO] Bảng lương & KPI Q4', folder: 'Tài chính', ownerUid: 'demo_user_finance', orgId: 'demo_org_vina' },
      { id: 'demo_doc_slide_1', type: 'ppt', title: '[DEMO] Báo cáo kế hoạch 2027', folder: 'Ban Giám đốc', ownerUid: 'demo_user_member', orgId: 'demo_org_vina' },
      { id: 'demo_doc_pdf_1', type: 'pdf', title: '[DEMO] Quy chế nội bộ mẫu', folder: 'Nhân sự', ownerUid: 'demo_user_owner', orgId: 'demo_org_nexo' },
    ],
    tasks: [
      { id: 'demo_task_1', title: 'Rà soát báo cáo tài chính quý', project: 'Kế toán Q4', status: 'doing', assigneeUid: 'demo_user_finance' },
      { id: 'demo_task_2', title: 'Hoàn thiện slide trình bày ban giám đốc', project: 'Kế hoạch 2027', status: 'todo', assigneeUid: 'demo_user_owner' },
      { id: 'demo_task_3', title: 'Lưu trữ bản sao lưu dự phòng tháng 12', project: 'Vận hành IT', status: 'done', assigneeUid: 'demo_user_owner' },
    ],
    contacts: [
      { id: 'demo_contact_1', name: 'Lê Hoàng Nam (Demo)', department: 'Kinh doanh', role: 'Trưởng nhóm' },
      { id: 'demo_contact_2', name: 'Phạm Bảo Ngọc (Demo)', department: 'Kế toán - Tài chính', role: 'Kế toán tổng hợp' },
    ],
    meetings: [
      { id: 'demo_meet_1', title: '[DEMO] Họp giao ban tuần 52', hostUid: 'demo_user_owner', participants: ['demo_user_owner', 'demo_user_finance', 'demo_user_member'], startsAtIso: '2026-12-28T09:00:00+07:00' },
    ],
    socialPosts: [
      { id: 'demo_post_1', authorUid: 'demo_user_owner', content: '[DEMO] Thông báo nội bộ: Lịch họp tổng kết cuối năm mẫu.', kind: 'announcement' },
      { id: 'demo_post_2', authorUid: 'demo_user_member', content: '[DEMO] Chia sẻ bộ mẫu Slide kế hoạch 2027 mới cập nhật.', kind: 'post' },
    ],
    chatMessages: [
      { id: 'demo_msg_1', fromUid: 'demo_user_owner', toUid: 'demo_user_member', text: '[DEMO] Hà kiểm tra giúp bảng KPI mẫu nhé.' },
      { id: 'demo_msg_2', fromUid: 'demo_user_member', toUid: 'demo_user_owner', text: '[DEMO] Đã xem ạ, số liệu mẫu khớp công thức SUM.' },
    ],
    notifications: [
      { id: 'demo_notif_1', title: '[DEMO] Đã khởi tạo dữ liệu mẫu cô lập (không chạm dữ liệu thật)', read: false },
    ],
    aiSamples: [
      { id: 'demo_ai_1', route: '/api/ai/meeting-minutes', summary: '[MẪU DEMO] Biên bản họp mẫu: thống nhất 3 đầu việc ưu tiên quý I.', isDemoSample: true },
    ],
    sampleOrders: [
      { orderId: 'demo_ord_001', ownerUid: 'demo_user_owner', planId: 'pro', totalVnd: 199000, status: 'pending' },
    ],
    sampleAuditEvents: [
      { logId: 'demo_audit_1', action: 'DEMO_INITIALIZED', reason: 'ISOLATED_SYNTHETIC_FIXTURE' },
    ],
  };
}

/**
 * Interactive CRUD + Search + Filter + Authorized Reset store for Demo Sandbox.
 */
export class DemoWorkspaceStore {
  private dataset: DemoDataset;

  constructor() {
    this.dataset = buildIsolatedDemoDataset();
  }

  snapshot(): DemoDataset {
    return JSON.parse(JSON.stringify(this.dataset)) as DemoDataset;
  }

  createDocument(input: { type: 'word' | 'excel' | 'ppt' | 'pdf'; title: string; folder?: string; ownerUid: string; orgId?: string }) {
    const id = `demo_doc_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const record = {
      id,
      type: input.type,
      title: input.title.trim().slice(0, 120) || '[DEMO] Tài liệu mới',
      folder: (input.folder || 'Chung').trim().slice(0, 60),
      ownerUid: input.ownerUid.startsWith('demo_') ? input.ownerUid : 'demo_user_owner',
      orgId: input.orgId?.startsWith('demo_') ? input.orgId : 'demo_org_vina',
    };
    this.dataset.documents.unshift(record);
    this.dataset.sampleAuditEvents.unshift({ logId: `demo_audit_${Date.now()}`, action: 'DEMO_DOC_CREATED', reason: id });
    return { ...record };
  }

  updateDocument(id: string, patch: { title?: string; folder?: string }) {
    const found = this.dataset.documents.find((d) => d.id === id);
    if (!found) return null;
    if (patch.title) found.title = patch.title.trim().slice(0, 120);
    if (patch.folder) found.folder = patch.folder.trim().slice(0, 60);
    return { ...found };
  }

  deleteDocument(id: string): boolean {
    const idx = this.dataset.documents.findIndex((d) => d.id === id);
    if (idx < 0) return false;
    this.dataset.documents.splice(idx, 1);
    return true;
  }

  searchDocuments(query: string, typeFilter?: 'word' | 'excel' | 'ppt' | 'pdf') {
    const q = query.trim().toLowerCase();
    return this.dataset.documents
      .filter((d) => (!typeFilter || d.type === typeFilter))
      .filter((d) => !q || d.title.toLowerCase().includes(q) || d.folder.toLowerCase().includes(q))
      .sort((a, b) => a.title.localeCompare(b.title, 'vi'));
  }

  reset(actorUid: string): DemoDataset {
    this.dataset = buildIsolatedDemoDataset();
    this.dataset.sampleAuditEvents.unshift({
      logId: `demo_audit_reset_${Date.now()}`,
      action: 'DEMO_RESET',
      reason: `Reset by ${actorUid || 'authorized_demo_admin'}`,
    });
    return this.snapshot();
  }
}

export const defaultDemoWorkspaceStore = new DemoWorkspaceStore();
