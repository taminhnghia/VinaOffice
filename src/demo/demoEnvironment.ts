/**
 * VinaOffice AI V4.6.0 — Strictly Isolated Synthetic Demo Environment
 *
 * Safety invariants:
 * - Every record carries `isDemoData: true` and uses `demo_` ID prefixes.
 * - Production builds NEVER auto-seed or write demo records into production collections.
 * - Demo transactions NEVER call real payOS; demo emails NEVER reach real recipients.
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
  generatedVersion: '4.6.0';
  users: Array<{ uid: string; displayName: string; role: string; email: string }>;
  companies: Array<{ orgId: string; name: string; departments: string[] }>;
  documents: Array<{ id: string; type: 'word' | 'excel' | 'ppt' | 'pdf'; title: string; ownerUid: string }>;
  tasks: Array<{ id: string; title: string; status: 'todo' | 'doing' | 'done'; assigneeUid: string }>;
  contacts: Array<{ id: string; name: string; department: string }>;
  meetings: Array<{ id: string; title: string; hostUid: string; participants: string[] }>;
  socialPosts: Array<{ id: string; authorUid: string; content: string }>;
  chatMessages: Array<{ id: string; fromUid: string; toUid: string; text: string }>;
  notifications: Array<{ id: string; title: string; read: boolean }>;
  sampleOrders: Array<{ orderId: string; ownerUid: string; planId: string; totalVnd: number; status: string }>;
  sampleAuditEvents: Array<{ logId: string; action: string; reason: string }>;
}

export function buildIsolatedDemoDataset(): DemoDataset {
  return {
    isDemoData: true,
    generatedVersion: '4.6.0',
    users: [
      { uid: 'demo_user_owner', displayName: 'Nguyễn Minh An (Demo)', role: 'owner', email: 'demo-owner@example.invalid' },
      { uid: 'demo_user_member', displayName: 'Trần Thu Hà (Demo)', role: 'editor', email: 'demo-member@example.invalid' },
    ],
    companies: [
      {
        orgId: 'demo_org_vina',
        name: 'Công ty Cổ phần Công nghệ Demo Việt',
        departments: ['Ban Giám đốc', 'Hành chính - Nhân sự', 'Kế toán - Tài chính', 'Kinh doanh'],
      },
    ],
    documents: [
      { id: 'demo_doc_word_1', type: 'word', title: '[DEMO] Hợp đồng dịch vụ mẫu NĐ30', ownerUid: 'demo_user_owner' },
      { id: 'demo_doc_sheet_1', type: 'excel', title: '[DEMO] Bảng lương & KPI Q4', ownerUid: 'demo_user_owner' },
      { id: 'demo_doc_slide_1', type: 'ppt', title: '[DEMO] Báo cáo kế hoạch 2027', ownerUid: 'demo_user_member' },
      { id: 'demo_doc_pdf_1', type: 'pdf', title: '[DEMO] Quy chế nội bộ mẫu', ownerUid: 'demo_user_owner' },
    ],
    tasks: [
      { id: 'demo_task_1', title: 'Rà soát báo cáo tài chính quý', status: 'doing', assigneeUid: 'demo_user_member' },
      { id: 'demo_task_2', title: 'Hoàn thiện slide trình bày ban giám đốc', status: 'todo', assigneeUid: 'demo_user_owner' },
      { id: 'demo_task_3', title: 'Lưu trữ bản sao lưu dự phòng tháng 12', status: 'done', assigneeUid: 'demo_user_owner' },
    ],
    contacts: [
      { id: 'demo_contact_1', name: 'Lê Hoàng Nam (Demo)', department: 'Kinh doanh' },
      { id: 'demo_contact_2', name: 'Phạm Bảo Ngọc (Demo)', department: 'Kế toán - Tài chính' },
    ],
    meetings: [
      { id: 'demo_meet_1', title: '[DEMO] Họp giao ban tuần 52', hostUid: 'demo_user_owner', participants: ['demo_user_owner', 'demo_user_member'] },
    ],
    socialPosts: [
      { id: 'demo_post_1', authorUid: 'demo_user_owner', content: '[DEMO] Chào mừng đội ngũ đến với không gian làm việc VinaOffice AI V4.6.0.' },
    ],
    chatMessages: [
      { id: 'demo_msg_1', fromUid: 'demo_user_owner', toUid: 'demo_user_member', text: '[DEMO] Hà kiểm tra giúp bảng KPI mẫu nhé.' },
      { id: 'demo_msg_2', fromUid: 'demo_user_member', toUid: 'demo_user_owner', text: '[DEMO] Đã xem ạ, số liệu mẫu khớp công thức SUM.' },
    ],
    notifications: [
      { id: 'demo_notif_1', title: '[DEMO] Đã đồng bộ dữ liệu mẫu cô lập (không ảnh hưởng production)', read: false },
    ],
    sampleOrders: [
      { orderId: 'demo_ord_001', ownerUid: 'demo_user_owner', planId: 'pro', totalVnd: 199000, status: 'pending' },
    ],
    sampleAuditEvents: [
      { logId: 'demo_audit_1', action: 'DEMO_INITIALIZED', reason: 'ISOLATED_SYNTHETIC_FIXTURE' },
    ],
  };
}
