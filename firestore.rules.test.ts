/**
 * Phase 0 TDD Security Rules Test Suite for VinaOffice AI
 * Verifies the "Dirty Dozen" adversarial payloads return PERMISSION_DENIED.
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
    name: 'Self-Privilege Escalation on User Profile Create',
    operation: 'create',
    path: '/users/attacker_uid',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', plan: 'enterprise' },
  },
  {
    id: 4,
    name: 'PII Cross-Read on Other User Profile',
    operation: 'get',
    path: '/users/victim_uid',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Collaborator Ownership/ShareMode Hijack',
    operation: 'update',
    path: '/documents/doc_shared_1',
    expected: 'PERMISSION_DENIED',
    payload: { shareMode: 'private', ownerId: 'collaborator_uid' },
  },
  {
    id: 6,
    name: 'Immutable Document Type Tampering',
    operation: 'update',
    path: '/documents/doc_word_1',
    expected: 'PERMISSION_DENIED',
    payload: { type: 'excel' },
  },
  {
    id: 7,
    name: 'Client Backdated Timestamp Forgery',
    operation: 'create',
    path: '/documents/doc_time_7',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 8,
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: '/documents/bad$id!payload',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unbounded collaboratorEmails Array (>20)',
    operation: 'update',
    path: '/documents/doc_arr_9',
    expected: 'PERMISSION_DENIED',
    payload: { collaboratorEmails: Array.from({ length: 25 }, (_, i) => `u${i}@corp.vn`) },
  },
  {
    id: 10,
    name: 'Orphaned Subcollection Comment Creation',
    operation: 'create',
    path: '/documents/nonexistent_doc/comments/c10',
    expected: 'PERMISSION_DENIED',
    payload: { docId: 'nonexistent_doc', text: 'Orphan' },
  },
  {
    id: 11,
    name: 'Terminal Support Ticket Mutation After Resolved',
    operation: 'update',
    path: '/supportTickets/ticket_resolved_11',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'open', message: 'Reopen attempt' },
  },
  {
    id: 12,
    name: 'Unverified Email Spoofing on Collaborator/Admin Gate',
    operation: 'get',
    path: '/documents/doc_team_12',
    expected: 'PERMISSION_DENIED',
  },
];
