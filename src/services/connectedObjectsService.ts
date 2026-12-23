import type { LinkedEntityKind, WorkspaceScope } from '../types/workspace';

export interface WorkObjectRef {
  kind: LinkedEntityKind;
  id: string;
  title: string;
  ownerId: string;
  scope: WorkspaceScope;
  orgId?: string;
  allowedViewerUids?: string[];
  updatedAt?: number;
}

export interface ObjectRelation {
  id: string;
  from: Pick<WorkObjectRef, 'kind' | 'id'>;
  to: Pick<WorkObjectRef, 'kind' | 'id'>;
  relation: 'generated_from' | 'references' | 'assigned_in' | 'approved_by' | 'discusses' | 'attached_to';
  createdBy: string;
  createdAt: number;
}

export interface ConnectedWorkflowStep {
  order: number;
  kind: LinkedEntityKind;
  actionTitleVi: string;
  suggestedModule: string;
}

export interface ConnectedWorkflowPlan {
  id: 'meeting_to_action' | 'sheet_to_report_slide' | 'customer_to_contract' | 'invoice_to_expense';
  titleVi: string;
  steps: ConnectedWorkflowStep[];
  createdLinks: ObjectRelation[];
}

export function canUserSeeObject(obj: WorkObjectRef, actorUid: string, actorOrgId?: string): boolean {
  if (obj.ownerId === actorUid) return true;
  if (obj.scope === 'company' && actorOrgId && obj.orgId === actorOrgId) return true;
  if (obj.allowedViewerUids && obj.allowedViewerUids.includes(actorUid)) return true;
  return false;
}

export function createObjectRelation(params: {
  from: WorkObjectRef;
  to: WorkObjectRef;
  relation: ObjectRelation['relation'];
  createdBy: string;
  nowMs?: number;
}): ObjectRelation {
  const nowMs = params.nowMs ?? Date.now();
  return {
    id: `rel_${params.from.kind}_${params.from.id}_${params.to.kind}_${params.to.id}`,
    from: { kind: params.from.kind, id: params.from.id },
    to: { kind: params.to.kind, id: params.to.id },
    relation: params.relation,
    createdBy: params.createdBy,
    createdAt: nowMs,
  };
}

/**
 * Resolves permission-aware backlinks for a work object so private linked documents
 * are never leaked to users lacking read access.
 */
export function getAuthorizedBacklinks(params: {
  target: Pick<WorkObjectRef, 'kind' | 'id'>;
  relations: readonly ObjectRelation[];
  catalog: readonly WorkObjectRef[];
  actorUid: string;
  actorOrgId?: string;
}): WorkObjectRef[] {
  const byKey = new Map(params.catalog.map((o) => [`${o.kind}:${o.id}`, o]));
  const result = new Map<string, WorkObjectRef>();

  for (const rel of params.relations) {
    const isIncoming = rel.to.kind === params.target.kind && rel.to.id === params.target.id;
    const isOutgoing = rel.from.kind === params.target.kind && rel.from.id === params.target.id;
    if (!isIncoming && !isOutgoing) continue;

    const peerRef = isIncoming ? rel.from : rel.to;
    const key = `${peerRef.kind}:${peerRef.id}`;
    const peer = byKey.get(key);
    if (peer && canUserSeeObject(peer, params.actorUid, params.actorOrgId)) {
      result.set(key, peer);
    }
  }
  return Array.from(result.values());
}

/**
 * Validates that both endpoints of every relation are visible to the requesting actor
 * before surfacing connected workflow graphs across modules.
 */
export function filterAuthorizedRelations(params: {
  relations: readonly ObjectRelation[];
  catalog: readonly WorkObjectRef[];
  actorUid: string;
  actorOrgId?: string;
}): ObjectRelation[] {
  const byKey = new Map(params.catalog.map((o) => [`${o.kind}:${o.id}`, o]));
  return params.relations.filter((rel) => {
    const fromObj = byKey.get(`${rel.from.kind}:${rel.from.id}`);
    const toObj = byKey.get(`${rel.to.kind}:${rel.to.id}`);
    if (!fromObj || !toObj) return false;
    return (
      canUserSeeObject(fromObj, params.actorUid, params.actorOrgId) &&
      canUserSeeObject(toObj, params.actorUid, params.actorOrgId)
    );
  });
}

export function buildMeetingToActionWorkflow(params: {
  meeting: WorkObjectRef;
  minutesDoc: WorkObjectRef;
  tasks: WorkObjectRef[];
  approval?: WorkObjectRef;
  actorUid: string;
}): ConnectedWorkflowPlan {
  const links: ObjectRelation[] = [
    createObjectRelation({ from: params.minutesDoc, to: params.meeting, relation: 'generated_from', createdBy: params.actorUid }),
    ...params.tasks.map((task) =>
      createObjectRelation({ from: task, to: params.minutesDoc, relation: 'assigned_in', createdBy: params.actorUid })
    ),
  ];
  if (params.approval) {
    links.push(createObjectRelation({ from: params.minutesDoc, to: params.approval, relation: 'approved_by', createdBy: params.actorUid }));
  }
  return {
    id: 'meeting_to_action',
    titleVi: 'VinaMeet → Biên bản → VinaTask → Trình duyệt',
    steps: [
      { order: 1, kind: 'meeting', actionTitleVi: 'Hoàn tất cuộc họp VinaMeet', suggestedModule: 'vina_meet_room' },
      { order: 2, kind: 'doc', actionTitleVi: 'Sinh biên bản họp có cấu trúc', suggestedModule: 'vina_meet_notes' },
      { order: 3, kind: 'task', actionTitleVi: `Đẩy ${params.tasks.length} đầu việc sang VinaTask`, suggestedModule: 'vina_task_hub' },
      { order: 4, kind: 'approval', actionTitleVi: 'Gửi trình duyệt kết luận cuộc họp', suggestedModule: 'vinaflow' },
    ],
    createdLinks: links,
  };
}

export function buildCustomerToContractWorkflow(params: {
  customer: WorkObjectRef;
  quotation: WorkObjectRef;
  contract: WorkObjectRef;
  approval: WorkObjectRef;
  actorUid: string;
}): ConnectedWorkflowPlan {
  return {
    id: 'customer_to_contract',
    titleVi: 'Khách hàng → Báo giá → Hợp đồng → Phê duyệt',
    steps: [
      { order: 1, kind: 'customer', actionTitleVi: 'Chọn khách hàng từ VinaCRM Mini', suggestedModule: 'vina_crm_mini' },
      { order: 2, kind: 'sheet', actionTitleVi: 'Tạo báo giá & chiết khấu', suggestedModule: 'sales_quote' },
      { order: 3, kind: 'doc', actionTitleVi: 'Sinh dự thảo hợp đồng', suggestedModule: 'vinadoc' },
      { order: 4, kind: 'approval', actionTitleVi: 'Trình ký & theo dõi trạng thái', suggestedModule: 'vinaflow' },
    ],
    createdLinks: [
      createObjectRelation({ from: params.quotation, to: params.customer, relation: 'references', createdBy: params.actorUid }),
      createObjectRelation({ from: params.contract, to: params.quotation, relation: 'generated_from', createdBy: params.actorUid }),
      createObjectRelation({ from: params.contract, to: params.approval, relation: 'approved_by', createdBy: params.actorUid }),
    ],
  };
}

// ============================================================
// V4.3 Phase 11 — Workflow Execution History, Retry & Signature Honesty
// ============================================================

export type WorkflowExecutionStatus = 'pending_approval' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface WorkflowExecutionRecord {
  executionId: string;
  workflowId: ConnectedWorkflowPlan['id'] | 'doc_to_signed_pdf' | 'ocr_to_ledger' | 'task_to_doc' | 'doc_to_approval';
  actorUid: string;
  status: WorkflowExecutionStatus;
  currentStepOrder: number;
  totalSteps: number;
  requiresUserApproval: boolean;
  attempts: number;
  lastError?: string;
  history: Array<{ at: number; event: string }>;
}

export function createWorkflowExecution(params: {
  workflowId: WorkflowExecutionRecord['workflowId'];
  actorUid: string;
  totalSteps: number;
  requiresUserApproval?: boolean;
  nowMs?: number;
}): WorkflowExecutionRecord {
  const nowMs = params.nowMs ?? Date.now();
  const requiresApproval = Boolean(params.requiresUserApproval);
  return {
    executionId: `wfx_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    workflowId: params.workflowId,
    actorUid: params.actorUid,
    status: requiresApproval ? 'pending_approval' : 'running',
    currentStepOrder: requiresApproval ? 0 : 1,
    totalSteps: Math.max(1, params.totalSteps),
    requiresUserApproval: requiresApproval,
    attempts: 1,
    history: [{ at: nowMs, event: requiresApproval ? 'awaiting_user_approval' : 'started' }],
  };
}

export function approveAndStartWorkflow(
  exec: WorkflowExecutionRecord,
  userApproved: boolean,
  nowMs = Date.now()
): { ok: true; record: WorkflowExecutionRecord } | { ok: false; reason: 'APPROVAL_REQUIRED' } {
  if (exec.requiresUserApproval && !userApproved) {
    return { ok: false, reason: 'APPROVAL_REQUIRED' };
  }
  return {
    ok: true,
    record: {
      ...exec,
      status: 'running',
      currentStepOrder: Math.max(1, exec.currentStepOrder),
      history: [...exec.history, { at: nowMs, event: 'approved_and_started' }],
    },
  };
}

export function advanceWorkflowStep(
  exec: WorkflowExecutionRecord,
  nowMs = Date.now()
): WorkflowExecutionRecord {
  if (exec.status !== 'running') return exec;
  const nextStep = exec.currentStepOrder + 1;
  if (nextStep > exec.totalSteps) {
    return {
      ...exec,
      status: 'completed',
      currentStepOrder: exec.totalSteps,
      history: [...exec.history, { at: nowMs, event: 'completed' }],
    };
  }
  return {
    ...exec,
    currentStepOrder: nextStep,
    history: [...exec.history, { at: nowMs, event: `step_${nextStep}_started` }],
  };
}

export function retryWorkflowExecution(
  exec: WorkflowExecutionRecord,
  nowMs = Date.now()
): WorkflowExecutionRecord {
  if (exec.status !== 'failed') return exec;
  return {
    ...exec,
    status: 'running',
    attempts: exec.attempts + 1,
    lastError: undefined,
    history: [...exec.history, { at: nowMs, event: `retry_attempt_${exec.attempts + 1}` }],
  };
}

export function cancelWorkflowExecution(
  exec: WorkflowExecutionRecord,
  nowMs = Date.now()
): WorkflowExecutionRecord {
  if (exec.status === 'completed' || exec.status === 'cancelled') return exec;
  return {
    ...exec,
    status: 'cancelled',
    history: [...exec.history, { at: nowMs, event: 'cancelled_by_user' }],
  };
}

/**
 * Clearly distinguishes real cryptographic digital signatures (PKCS#7/X.509/USB Token)
 * from visual image/stamp overlays so legal validity is never overstated.
 */
export function classifySignatureKind(meta: {
  hasX509Certificate?: boolean;
  verifiedCryptographically?: boolean;
}): {
  kind: 'cryptographic_digital_signature' | 'visual_stamp_only';
  labelVi: string;
} {
  if (meta.hasX509Certificate && meta.verifiedCryptographically) {
    return {
      kind: 'cryptographic_digital_signature',
      labelVi: 'Chữ ký số mật mã học (đã kiểm chứng chứng thư số)',
    };
  }
  return {
    kind: 'visual_stamp_only',
    labelVi: 'Con dấu / chữ ký hình ảnh minh họa (chưa có chứng thư số CA)',
  };
}
