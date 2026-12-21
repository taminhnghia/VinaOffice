/**
 * Phase 0 TDD Security Rules Test Suite for VinaOffice AI (Admin CMS & Member RBAC)
 * Verifies adversarial payloads return PERMISSION_DENIED.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Document Create',
    operation: 'create',
    path: '/documents/doc_shadow_1',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'user1', isVerified: true, title: 'Ghost' },
  },
  {
    id: 2,
    name: 'Identity Spoofing on Document Create',
    operation: 'create',
    path: '/documents/doc_spoof_2',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'victim_uid', title: 'Spoofed' },
  },
  {
    id: 3,
    name: 'Self-Privilege Escalation on User Profile Create (plan & role)',
    operation: 'create',
    path: '/users/attacker_uid',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', plan: 'enterprise', role: 'admin' },
  },
  {
    id: 4,
    name: 'Member Self-Role/Plan Escalation on User Profile Update',
    operation: 'update',
    path: '/users/member_uid',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin', plan: 'pro', accountStatus: 'active' },
  },
  {
    id: 5,
    name: 'Non-Admin Forgery on /admins Allowlist',
    operation: 'create',
    path: '/admins/attacker_uid',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', email: 'attacker@evil.vn', displayName: 'Evil' },
  },
  {
    id: 6,
    name: 'Non-Admin CMS Pricing Tampering on /cmsConfig/global',
    operation: 'update',
    path: '/cmsConfig/global',
    expected: 'PERMISSION_DENIED',
    payload: { basicPriceMonthly: 0, announcementText: 'Hacked' },
  },
  {
    id: 7,
    name: 'PII Cross-Read on Other User Profile',
    operation: 'get',
    path: '/users/victim_uid',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Collaborator Ownership/ShareMode Hijack',
    operation: 'update',
    path: '/documents/doc_shared_1',
    expected: 'PERMISSION_DENIED',
    payload: { shareMode: 'private', ownerId: 'collaborator_uid' },
  },
  {
    id: 9,
    name: 'Immutable Document Type Tampering',
    operation: 'update',
    path: '/documents/doc_word_1',
    expected: 'PERMISSION_DENIED',
    payload: { type: 'excel' },
  },
  {
    id: 10,
    name: 'Client Backdated Timestamp Forgery',
    operation: 'create',
    path: '/documents/doc_time_7',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 11,
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: '/documents/bad$id!payload',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unbounded collaboratorEmails Array (>20)',
    operation: 'update',
    path: '/documents/doc_arr_9',
    expected: 'PERMISSION_DENIED',
    payload: { collaboratorEmails: Array.from({ length: 25 }, (_, i) => `u${i}@corp.vn`) },
  },
  {
    id: 13,
    name: 'Orphaned Subcollection Comment Creation',
    operation: 'create',
    path: '/documents/nonexistent_doc/comments/c10',
    expected: 'PERMISSION_DENIED',
    payload: { docId: 'nonexistent_doc', text: 'Orphan' },
  },
  {
    id: 14,
    name: 'Terminal Support Ticket Mutation After Resolved',
    operation: 'update',
    path: '/supportTickets/ticket_resolved_11',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'open', message: 'Reopen attempt' },
  },
  {
    id: 15,
    name: 'Unverified Email Spoofing on Collaborator/Admin Gate',
    operation: 'get',
    path: '/documents/doc_team_12',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 16,
    name: 'Non-Admin Trial Leads PII List/Read Scraping',
    operation: 'list',
    path: '/trialLeads',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 17,
    name: 'Trial Lead Status/Note Spoofing or Invalid Email on Create',
    operation: 'create',
    path: '/trialLeads/lead_spoof_17',
    expected: 'PERMISSION_DENIED',
    payload: { email: 'not-an-email', status: 'converted', note: 'fake admin note' },
  },
  {
    id: 18,
    name: 'Two-Account Isolation — Account B Reading Account A Private Document',
    operation: 'get',
    path: '/documents/acct_a_private_doc',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 19,
    name: 'Two-Account Isolation — Account B Updating Account A Private Document',
    operation: 'update',
    path: '/documents/acct_a_private_doc',
    expected: 'PERMISSION_DENIED',
    payload: { title: 'Tampered by Account B' },
  },
  {
    id: 20,
    name: 'VinaMeet Host Hijack — Non-Host Overwriting hostUid',
    operation: 'update',
    path: '/meetRooms/ROOM-2026',
    expected: 'PERMISSION_DENIED',
    payload: { hostUid: 'attacker_uid', locked: true },
  },
  {
    id: 21,
    name: 'VinaMeet Peer Impersonation — Creating Peer Doc Under Another Client UID',
    operation: 'create',
    path: '/meetRooms/ROOM-2026/peers/victim_peer',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'victim_uid', isHost: true, name: 'Impersonator' },
  },
  {
    id: 22,
    name: 'VinaMeet Unauthorized Signal Read — Third Party Reading Another Peer Signal Queue',
    operation: 'list',
    path: '/meetRooms/ROOM-2026/signals',
    expected: 'PERMISSION_DENIED',
  },
];

