import {
  resolveWorkspaceScopeForDoc,
  type WorkspaceRole,
  type WorkspaceScope,
} from '../types/workspace';

export interface WorkspaceMemberRecord {
  workspaceId: string;
  uid: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  orgId: string;
  departmentId?: string;
  joinedAt: number;
}

export interface WorkspaceInviteToken {
  inviteId: string;
  workspaceId: string;
  orgId: string;
  role: Exclude<WorkspaceRole, 'owner'>;
  email?: string;
  createdBy: string;
  createdAt: number;
  expiresAt: number;
  used: boolean;
}

export interface ScopedDocumentItem {
  id: string;
  title: string;
  ownerId?: string;
  orgId?: string;
  workspaceId?: string;
  shareMode?: string;
  folder?: string;
  department?: string;
  projectId?: string;
  collaboratorEmails?: string[];
  favorite?: boolean;
  updatedAt?: number;
}

export interface AccessRequestItem {
  requestId: string;
  resourceId: string;
  resourceKind: 'doc' | 'workspace' | 'file' | 'meeting' | 'project';
  requesterUid: string;
  ownerUid: string;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
  updatedAt: number;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  kind: 'invite' | 'approval' | 'mention' | 'meeting' | 'task' | 'system';
  title: string;
  body: string;
  read: boolean;
  link?: string;
  createdAt: number;
}

const ROLE_LEVEL: Record<WorkspaceRole, number> = {
  viewer: 1,
  editor: 2,
  admin: 3,
  owner: 4,
};

export function hasWorkspacePermission(
  member: WorkspaceMemberRecord | null | undefined,
  requiredRole: WorkspaceRole
): boolean {
  if (!member) return false;
  return ROLE_LEVEL[member.role] >= ROLE_LEVEL[requiredRole];
}

export function canAccessOrgResource(
  actorOrgId: string | undefined,
  resourceOrgId: string | undefined,
  isPersonalFallback = false
): boolean {
  if (!resourceOrgId && isPersonalFallback) return true;
  if (!actorOrgId || !resourceOrgId) return false;
  return actorOrgId === resourceOrgId;
}

export function filterByWorkspaceScope<T extends ScopedDocumentItem>(
  items: readonly T[],
  options: {
    scope: WorkspaceScope | 'all';
    currentUserId: string;
    activeOrgId?: string;
    favoritesOnly?: boolean;
    recentWindowMs?: number;
    nowMs?: number;
  }
): T[] {
  const nowMs = options.nowMs ?? Date.now();
  const recentCutoff = options.recentWindowMs ? nowMs - options.recentWindowMs : 0;

  return items.filter((item) => {
    // Enforce org isolation when both orgIds are specified
    if (options.activeOrgId && item.orgId && item.orgId !== options.activeOrgId) {
      return false;
    }
    if (options.favoritesOnly && !item.favorite) return false;
    if (recentCutoff && (!item.updatedAt || item.updatedAt < recentCutoff)) return false;

    if (options.scope === 'all') return true;
    const resolved = resolveWorkspaceScopeForDoc(item, options.currentUserId);
    return resolved === options.scope;
  });
}

export function createShortLivedInvite(params: {
  workspaceId: string;
  orgId: string;
  role: Exclude<WorkspaceRole, 'owner'>;
  createdBy: string;
  email?: string;
  ttlHours?: number;
  nowMs?: number;
}): WorkspaceInviteToken {
  const nowMs = params.nowMs ?? Date.now();
  const ttlMs = Math.max(1, Math.min(168, params.ttlHours ?? 24)) * 3_600_000;
  const rand = Math.random().toString(36).slice(2, 10);
  return {
    inviteId: `inv_${nowMs}_${rand}`,
    workspaceId: params.workspaceId,
    orgId: params.orgId,
    role: params.role,
    email: params.email?.trim().toLowerCase(),
    createdBy: params.createdBy,
    createdAt: nowMs,
    expiresAt: nowMs + ttlMs,
    used: false,
  };
}

export function validateInviteRedemption(
  invite: WorkspaceInviteToken,
  redeemerEmail?: string,
  nowMs = Date.now()
): { ok: true } | { ok: false; reason: 'ALREADY_USED' | 'EXPIRED' | 'EMAIL_MISMATCH' } {
  if (invite.used) return { ok: false, reason: 'ALREADY_USED' };
  if (nowMs > invite.expiresAt) return { ok: false, reason: 'EXPIRED' };
  if (invite.email && redeemerEmail && invite.email !== redeemerEmail.trim().toLowerCase()) {
    return { ok: false, reason: 'EMAIL_MISMATCH' };
  }
  return { ok: true };
}

export function decideAccessRequest(
  req: AccessRequestItem,
  actorUid: string,
  decision: 'approved' | 'rejected',
  nowMs = Date.now()
): { ok: true; updated: AccessRequestItem } | { ok: false; reason: 'FORBIDDEN' | 'ALREADY_DECIDED' } {
  if (req.ownerUid !== actorUid) return { ok: false, reason: 'FORBIDDEN' };
  if (req.status !== 'pending') return { ok: false, reason: 'ALREADY_DECIDED' };
  return {
    ok: true,
    updated: {
      ...req,
      status: decision,
      updatedAt: nowMs,
    },
  };
}

export function countUnreadNotifications(items: readonly NotificationItem[], recipientUid: string): number {
  return items.filter((n) => n.recipientUid === recipientUid && !n.read).length;
}
