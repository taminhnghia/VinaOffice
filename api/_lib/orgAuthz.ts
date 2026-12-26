/**
 * VinaOffice AI V4.7.0 — Server-Side Multi-Tenant Organization & Billing RBAC
 *
 * Security invariants:
 * - NEVER trust client-supplied organization IDs or role claims.
 * - Resolve membership & permissions strictly on the server via OrgDirectoryRepository.
 * - Separate billing permissions for owner, admin, finance_manager, manager, editor, member.
 */

export type TenantRole = 'owner' | 'admin' | 'finance_manager' | 'manager' | 'editor' | 'member';

export interface OrgMembershipRecord {
  orgId: string;
  uid: string;
  role: TenantRole;
  status: 'active' | 'invited' | 'suspended';
  updatedAtMs: number;
}

export interface OrgDirectoryRepository {
  getMembership(orgId: string, uid: string): Promise<OrgMembershipRecord | null>;
  listMembershipsForUser(uid: string): Promise<OrgMembershipRecord[]>;
}

const BILLING_CHECKOUT_ROLES = new Set<TenantRole>(['owner', 'admin', 'finance_manager']);
const BILLING_REFUND_ROLES = new Set<TenantRole>(['owner', 'admin', 'finance_manager']);
const BILLING_RECONCILE_ROLES = new Set<TenantRole>(['owner', 'admin', 'finance_manager']);
const ORG_ADMIN_ROLES = new Set<TenantRole>(['owner', 'admin']);

export class InMemoryOrgDirectoryRepository implements OrgDirectoryRepository {
  private members = new Map<string, OrgMembershipRecord>();

  seed(record: OrgMembershipRecord): void {
    this.members.set(`${record.orgId}:${record.uid}`, { ...record });
  }

  async getMembership(orgId: string, uid: string): Promise<OrgMembershipRecord | null> {
    const found = this.members.get(`${orgId}:${uid}`);
    return found ? { ...found } : null;
  }

  async listMembershipsForUser(uid: string): Promise<OrgMembershipRecord[]> {
    return Array.from(this.members.values())
      .filter((m) => m.uid === uid && m.status === 'active')
      .map((m) => ({ ...m }));
  }
}

export const defaultDemoOrgDirectory = new InMemoryOrgDirectoryRepository();
defaultDemoOrgDirectory.seed({
  orgId: 'demo_org_vina',
  uid: 'demo_user_owner',
  role: 'owner',
  status: 'active',
  updatedAtMs: Date.now(),
});
defaultDemoOrgDirectory.seed({
  orgId: 'demo_org_vina',
  uid: 'demo_user_member',
  role: 'editor',
  status: 'active',
  updatedAtMs: Date.now(),
});

export type BillingPermissionAction =
  | 'org_checkout'
  | 'org_refund'
  | 'org_reconcile'
  | 'org_manage'
  | 'org_read_billing';

export async function authorizeOrgBillingAction(params: {
  orgId: string;
  actorUid: string;
  action: BillingPermissionAction;
  directory: OrgDirectoryRepository;
}): Promise<{ allowed: boolean; role?: TenantRole; reason: 'OK' | 'NOT_A_MEMBER' | 'MEMBER_SUSPENDED' | 'INSUFFICIENT_ROLE' }> {
  const orgId = String(params.orgId || '').trim();
  const uid = String(params.actorUid || '').trim();
  if (!orgId || !uid) return { allowed: false, reason: 'NOT_A_MEMBER' };

  const member = await params.directory.getMembership(orgId, uid);
  if (!member) return { allowed: false, reason: 'NOT_A_MEMBER' };
  if (member.status !== 'active') return { allowed: false, reason: 'MEMBER_SUSPENDED' };

  switch (params.action) {
    case 'org_checkout':
    case 'org_read_billing':
      return BILLING_CHECKOUT_ROLES.has(member.role)
        ? { allowed: true, role: member.role, reason: 'OK' }
        : { allowed: false, role: member.role, reason: 'INSUFFICIENT_ROLE' };
    case 'org_refund':
      return BILLING_REFUND_ROLES.has(member.role)
        ? { allowed: true, role: member.role, reason: 'OK' }
        : { allowed: false, role: member.role, reason: 'INSUFFICIENT_ROLE' };
    case 'org_reconcile':
      return BILLING_RECONCILE_ROLES.has(member.role)
        ? { allowed: true, role: member.role, reason: 'OK' }
        : { allowed: false, role: member.role, reason: 'INSUFFICIENT_ROLE' };
    case 'org_manage':
      return ORG_ADMIN_ROLES.has(member.role)
        ? { allowed: true, role: member.role, reason: 'OK' }
        : { allowed: false, role: member.role, reason: 'INSUFFICIENT_ROLE' };
  }
}

export async function resolveAuthorizedOrgIdsForUser(
  uid: string,
  directory: OrgDirectoryRepository,
): Promise<string[]> {
  const memberships = await directory.listMembershipsForUser(uid);
  return memberships
    .filter((m) => m.status === 'active' && BILLING_CHECKOUT_ROLES.has(m.role))
    .map((m) => m.orgId);
}
