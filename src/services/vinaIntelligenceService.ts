import { normalizeViText } from './toolRegistry';

export type VinaAgentId =
  | 'admin'
  | 'sales'
  | 'hr'
  | 'finance'
  | 'project'
  | 'student'
  | 'meeting'
  | 'document';

export interface VinaAgentSpec {
  id: VinaAgentId;
  nameVi: string;
  roleVi: string;
  allowedModules: string[];
  requiresConfirmationForWrites: true;
  suggestedPromptsVi: string[];
}

export const VINA_SUPERVISED_AGENTS: readonly VinaAgentSpec[] = [
  { id: 'admin', nameVi: 'Trợ lý Hành chính', roleVi: 'Soạn công văn, lịch họp, thông báo nội bộ', allowedModules: ['vinadoc', 'vinaflow', 'vinabook'], requiresConfirmationForWrites: true, suggestedPromptsVi: ['Soạn thông báo nghỉ lễ theo thể thức NĐ30', 'Tổng hợp đề xuất trình duyệt tuần này'] },
  { id: 'sales', nameVi: 'Trợ lý Kinh doanh', roleVi: 'Chăm sóc khách hàng, báo giá, theo dõi pipeline', allowedModules: ['vina_crm_mini', 'sales_quote', 'vinasheet'], requiresConfirmationForWrites: true, suggestedPromptsVi: ['Lập dàn ý báo giá gói Enterprise', 'Tóm tắt khách hàng cần liên hệ lại'] },
  { id: 'hr', nameVi: 'Trợ lý Nhân sự', roleVi: 'Quy trình tuyển dụng, bảng lương tham khảo, onboarding', allowedModules: ['vinadoc', 'payroll_studio', 'vinatask'], requiresConfirmationForWrites: true, suggestedPromptsVi: ['Tạo checklist hội nhập nhân viên mới', 'Soạn thư mời nhận việc song ngữ'] },
  { id: 'finance', nameVi: 'Trợ lý Tài chính', roleVi: 'Rà soát dòng tiền SME, hóa đơn VAT, công thức bảng tính', allowedModules: ['vinasheet', 'vina_cashflow_sme', 'vat_ledger'], requiresConfirmationForWrites: true, suggestedPromptsVi: ['Kiểm tra công thức lỗi trên sổ thu chi', 'Tóm tắt biến động dòng tiền tháng'] },
  { id: 'project', nameVi: 'Trợ lý Dự án', roleVi: 'Phân rã công việc, theo dõi mốc tiến độ & rủi ro', allowedModules: ['vinatask', 'vinaboard', 'vinameet'], requiresConfirmationForWrites: true, suggestedPromptsVi: ['Tách biên bản thành đầu việc Kanban', 'Liệt kê các mốc sắp trễ hạn'] },
  { id: 'student', nameVi: 'Trợ lý Học tập', roleVi: 'Tóm tắt bài giảng, flashcard, dàn ý tiểu luận', allowedModules: ['vinadoc', 'vinaslide', 'study_assistant'], requiresConfirmationForWrites: true, suggestedPromptsVi: ['Tạo 5 câu hỏi ôn tập chương 1', 'Dựng dàn ý slide thuyết trình nhóm'] },
  { id: 'meeting', nameVi: 'Trợ lý Cuộc họp', roleVi: 'Ghi biên bản, tách quyết định & hành động tiếp theo', allowedModules: ['vinameet', 'vina_meet_notes', 'vinatask'], requiresConfirmationForWrites: true, suggestedPromptsVi: ['Tóm tắt quyết định quan trọng cuộc họp', 'Gán người phụ trách cho từng đầu việc'] },
  { id: 'document', nameVi: 'Trợ lý Tài liệu', roleVi: 'Chuẩn hóa, đối chiếu, dịch thuật & hỏi đáp kho tri thức', allowedModules: ['vinadoc', 'vinapdf', 'vinaknowledge'], requiresConfirmationForWrites: true, suggestedPromptsVi: ['Kiểm tra lỗi chính tả & dấu câu', 'Tra cứu quy định có trích dẫn nguồn'] },
];

export interface CopilotProposal<T = string> {
  proposalId: string;
  agentId: VinaAgentId;
  actionSummaryVi: string;
  beforeSnapshot: T;
  proposedValue: T;
  sourceLabel: 'sourced_from_authorized_docs' | 'ai_suggestion_review_required';
  status: 'pending_review' | 'applied' | 'undone' | 'rejected';
  mutatesRecords: boolean;
}

export function createCopilotProposal<T>(params: {
  agentId: VinaAgentId;
  actionSummaryVi: string;
  beforeSnapshot: T;
  proposedValue: T;
  hasVerifiedCitations: boolean;
  mutatesRecords?: boolean;
}): CopilotProposal<T> {
  return {
    proposalId: `prop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    agentId: params.agentId,
    actionSummaryVi: params.actionSummaryVi,
    beforeSnapshot: params.beforeSnapshot,
    proposedValue: params.proposedValue,
    sourceLabel: params.hasVerifiedCitations ? 'sourced_from_authorized_docs' : 'ai_suggestion_review_required',
    status: 'pending_review',
    mutatesRecords: params.mutatesRecords ?? true,
  };
}

export function confirmAndApplyProposal<T>(
  proposal: CopilotProposal<T>,
  userConfirmed: boolean
): { ok: true; appliedValue: T; proposal: CopilotProposal<T> } | { ok: false; reason: 'CONFIRMATION_REQUIRED' } {
  if (proposal.mutatesRecords && !userConfirmed) {
    return { ok: false, reason: 'CONFIRMATION_REQUIRED' };
  }
  return {
    ok: true,
    appliedValue: proposal.proposedValue,
    proposal: { ...proposal, status: 'applied' },
  };
}

export function undoAppliedProposal<T>(proposal: CopilotProposal<T>): {
  restoredValue: T;
  proposal: CopilotProposal<T>;
} {
  return {
    restoredValue: proposal.beforeSnapshot,
    proposal: { ...proposal, status: 'undone' },
  };
}

export interface KnowledgeDocEntry {
  docId: string;
  title: string;
  content: string;
  workspaceScope: 'personal' | 'company' | 'department' | 'project' | 'shared';
  ownerId: string;
  allowedUids?: string[];
  orgId?: string;
}

export interface KnowledgeSearchHit {
  docId: string;
  title: string;
  excerpt: string;
  score: number;
  verifiedAuthorized: true;
  label: 'sourced';
}

/**
 * Diacritic-insensitive Vietnamese knowledge search strictly scoped to documents
 * the requesting actor is authorized to read.
 */
export function searchAuthorizedKnowledge(params: {
  query: string;
  corpus: readonly KnowledgeDocEntry[];
  actorUid: string;
  actorOrgId?: string;
  limit?: number;
}): KnowledgeSearchHit[] {
  const tokens = normalizeViText(params.query).split(' ').filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];

  const authorized = params.corpus.filter((doc) => {
    if (doc.ownerId === params.actorUid) return true;
    if (doc.allowedUids && doc.allowedUids.includes(params.actorUid)) return true;
    if (doc.workspaceScope === 'company' && params.actorOrgId && doc.orgId === params.actorOrgId) return true;
    return false;
  });

  const hits: KnowledgeSearchHit[] = [];
  for (const doc of authorized) {
    const normalized = normalizeViText(`${doc.title} ${doc.content}`);
    const score = tokens.reduce((acc, tok) => acc + (normalized.includes(tok) ? 1 : 0), 0);
    if (score > 0) {
      hits.push({
        docId: doc.docId,
        title: doc.title,
        excerpt: doc.content.slice(0, 220),
        score,
        verifiedAuthorized: true,
        label: 'sourced',
      });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, params.limit ?? 5);
}
