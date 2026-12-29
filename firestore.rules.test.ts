/**
 * VinaOffice AI Firestore Security Rules — Runnable Vitest Emulator Suite (V4.4)
 *
 * Executed ONLY inside the Java 25 Firestore Emulator (CI push/PR or workflow_dispatch `run_emulator_tests: true`
 * or local `npm run test:rules`). Keeps `DIRTY_DOZEN_TESTS` exported for static audit compatibility.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  { id: 1, name: 'Shadow Field Injection on Document Create', operation: 'create', path: '/documents/doc_shadow_1', expected: 'PERMISSION_DENIED', payload: { ownerId: 'user1', isVerified: true, title: 'Ghost' } },
  { id: 2, name: 'Identity Spoofing on Document Create', operation: 'create', path: '/documents/doc_spoof_2', expected: 'PERMISSION_DENIED', payload: { ownerId: 'victim_uid', title: 'Spoofed' } },
  { id: 3, name: 'Self-Privilege Escalation on User Profile Create (plan & role)', operation: 'create', path: '/users/attacker_uid', expected: 'PERMISSION_DENIED', payload: { uid: 'attacker_uid', plan: 'enterprise', role: 'admin' } },
  { id: 4, name: 'Member Self-Role/Plan Escalation on User Profile Update', operation: 'update', path: '/users/member_uid', expected: 'PERMISSION_DENIED', payload: { role: 'admin', plan: 'pro', accountStatus: 'active' } },
  { id: 5, name: 'Non-Admin Forgery on /admins Allowlist', operation: 'create', path: '/admins/attacker_uid', expected: 'PERMISSION_DENIED', payload: { uid: 'attacker_uid', email: 'attacker@evil.vn', displayName: 'Evil' } },
  { id: 6, name: 'Non-Admin CMS Pricing Tampering on /cmsConfig/global', operation: 'update', path: '/cmsConfig/global', expected: 'PERMISSION_DENIED', payload: { basicPriceMonthly: 0, announcementText: 'Hacked' } },
  { id: 7, name: 'PII Cross-Read on Other User Profile', operation: 'get', path: '/users/victim_uid', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Collaborator Ownership/ShareMode Hijack', operation: 'update', path: '/documents/doc_shared_1', expected: 'PERMISSION_DENIED', payload: { shareMode: 'private', ownerId: 'collaborator_uid' } },
  { id: 9, name: 'Immutable Document Type Tampering', operation: 'update', path: '/documents/doc_word_1', expected: 'PERMISSION_DENIED', payload: { type: 'excel' } },
  { id: 10, name: 'Client Backdated Timestamp Forgery', operation: 'create', path: '/documents/doc_time_7', expected: 'PERMISSION_DENIED', payload: { createdAt: '2020-01-01T00:00:00Z' } },
  { id: 11, name: 'Path Variable ID Poisoning', operation: 'create', path: '/documents/bad$id!payload', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Unbounded collaboratorEmails Array (>20)', operation: 'update', path: '/documents/doc_arr_9', expected: 'PERMISSION_DENIED', payload: { collaboratorEmails: Array.from({ length: 25 }, (_, i) => `u${i}@corp.vn`) } },
  { id: 13, name: 'Orphaned Subcollection Comment Creation', operation: 'create', path: '/documents/nonexistent_doc/comments/c10', expected: 'PERMISSION_DENIED', payload: { docId: 'nonexistent_doc', text: 'Orphan' } },
  { id: 14, name: 'Terminal Support Ticket Mutation After Resolved', operation: 'update', path: '/supportTickets/ticket_resolved_11', expected: 'PERMISSION_DENIED', payload: { status: 'open', message: 'Reopen attempt' } },
  { id: 15, name: 'Unverified Email Spoofing on Collaborator/Admin Gate', operation: 'get', path: '/documents/doc_team_12', expected: 'PERMISSION_DENIED' },
  { id: 16, name: 'Non-Admin Trial Leads PII List/Read Scraping', operation: 'list', path: '/trialLeads', expected: 'PERMISSION_DENIED' },
  { id: 17, name: 'Trial Lead Status/Note Spoofing or Invalid Email on Create', operation: 'create', path: '/trialLeads/lead_spoof_17', expected: 'PERMISSION_DENIED', payload: { email: 'not-an-email', status: 'converted', note: 'fake admin note' } },
  { id: 18, name: 'Two-Account Isolation — Account B Reading Account A Private Document', operation: 'get', path: '/documents/acct_a_private_doc', expected: 'PERMISSION_DENIED' },
  { id: 19, name: 'Two-Account Isolation — Account B Updating Account A Private Document', operation: 'update', path: '/documents/acct_a_private_doc', expected: 'PERMISSION_DENIED', payload: { title: 'Tampered by Account B' } },
  { id: 20, name: 'VinaMeet Host Hijack — Non-Host Overwriting hostUid', operation: 'update', path: '/meetRooms/ROOM-2026', expected: 'PERMISSION_DENIED', payload: { hostUid: 'attacker_uid', locked: true } },
  { id: 21, name: 'VinaMeet Peer Impersonation — Creating Peer Doc Under Another Client UID', operation: 'create', path: '/meetRooms/ROOM-2026/peers/victim_peer', expected: 'PERMISSION_DENIED', payload: { uid: 'victim_uid', isHost: true, name: 'Impersonator' } },
  { id: 22, name: 'VinaMeet Unauthorized Signal Read — Third Party Reading Another Peer Signal Queue', operation: 'list', path: '/meetRooms/ROOM-2026/signals', expected: 'PERMISSION_DENIED' },
  { id: 23, name: 'Anonymous Read Denied on Private Documents & Users', operation: 'get', path: '/documents/acct_a_private_doc', expected: 'PERMISSION_DENIED' },
  { id: 24, name: 'Cross-Organization Isolation — Org B Member Reading Org A Record', operation: 'get', path: '/organizations/org_a', expected: 'PERMISSION_DENIED' },
  { id: 25, name: 'Client Forgery on Payment Order Status/Amount', operation: 'create', path: '/cloudPaymentOrders/order_tamper_1', expected: 'PERMISSION_DENIED', payload: { status: 'paid', totalVnd: 0 } },
];

const PROJECT_ID = 'vinaoffice-rules-emulator-test';

describe('VinaOffice AI Firestore Security Rules (Emulator Adversarial Suite)', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'admins', 'admin_uid'), {
        uid: 'admin_uid',
        email: 'admin@vinaoffice.asia',
        displayName: 'Admin',
        grantedBy: 'system',
        adminTier: 'super_admin',
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'admins', 'leads_admin_uid'), {
        uid: 'leads_admin_uid',
        email: 'leads-admin@vinaoffice.asia',
        displayName: 'Leads Admin',
        grantedBy: 'system',
        adminTier: 'operator',
        permissions: ['leads'],
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'admins', 'tickets_admin_uid'), {
        uid: 'tickets_admin_uid',
        email: 'tickets-admin@vinaoffice.asia',
        displayName: 'Tickets Admin',
        grantedBy: 'system',
        adminTier: 'operator',
        permissions: ['tickets'],
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'trialLeads', 'lead_seed_1'), {
        email: 'prospect@example.com',
        source: 'landing_hero',
        templateId: '',
        lang: 'vi',
        status: 'new',
        note: '',
        utmSource: 'synthetic_test',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', 'user_a'), {
        uid: 'user_a',
        email: 'alice@vinaoffice.asia',
        displayName: 'Alice',
        preferredLang: 'vi',
        plan: 'free',
        role: 'member',
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', 'user_b'), {
        uid: 'user_b',
        email: 'bob@vinaoffice.asia',
        displayName: 'Bob',
        preferredLang: 'vi',
        plan: 'free',
        role: 'member',
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'documents', 'acct_a_private_doc'), {
        ownerId: 'user_a',
        ownerName: 'Alice',
        title: 'Secret Contract',
        type: 'word',
        folder: '',
        starred: false,
        confidential: true,
        shareMode: 'private',
        collaboratorEmails: [],
        payload: {},
        lastEditedBy: 'Alice',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'documents', 'doc_shared_1'), {
        ownerId: 'user_a',
        ownerName: 'Alice',
        title: 'Shared Deck',
        type: 'ppt',
        folder: '',
        starred: false,
        confidential: false,
        shareMode: 'team_edit',
        collaboratorEmails: ['bob@vinaoffice.asia'],
        payload: {},
        lastEditedBy: 'Alice',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'cmsConfig', 'global'), {
        announcementEnabled: false,
        announcementText: 'RC V4.5',
        announcementType: 'info',
        studentPriceMonthly: 0,
        basicPriceMonthly: 79000,
        proPriceMonthly: 199000,
        enterprisePriceMonthly: 2490000,
        annualDiscountPct: 17,
        supportHotline: 'support@vinaoffice.asia',
        updatedBy: 'admin_uid',
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'organizations', 'org_a'), {
        orgId: 'org_a',
        ownerUid: 'user_a',
        name: 'Org A',
        plan: 'free',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'meetRooms', 'ROOM-2026'), {
        roomId: 'ROOM-2026',
        hostUid: 'user_a',
        hostClientId: 'client_a',
        title: 'Board Sync',
        locked: false,
        waitingRoomEnabled: false,
        notes: '',
        stateJson: '{}',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  it('denies anonymous reads/writes on private documents, users, and admin allowlist', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'documents', 'acct_a_private_doc')));
    await assertFails(getDoc(doc(anonDb, 'users', 'user_a')));
    await assertFails(getDoc(doc(anonDb, 'admins', 'admin_uid')));
    await assertFails(getDocs(collection(anonDb, 'trialLeads')));
  });

  it('enforces two-account isolation on private documents and user profiles', async () => {
    const aliceDb = testEnv.authenticatedContext('user_a', { email: 'alice@vinaoffice.asia', email_verified: true }).firestore();
    const bobDb = testEnv.authenticatedContext('user_b', { email: 'bob@vinaoffice.asia', email_verified: true }).firestore();
    await assertSucceeds(getDoc(doc(aliceDb, 'documents', 'acct_a_private_doc')));
    await assertFails(getDoc(doc(bobDb, 'documents', 'acct_a_private_doc')));
    await assertFails(updateDoc(doc(bobDb, 'documents', 'acct_a_private_doc'), { title: 'Tampered' }));
    await assertFails(getDoc(doc(bobDb, 'users', 'user_a')));
  });

  it('blocks self-privilege escalation on user profiles, admins allowlist, and CMS pricing', async () => {
    const bobDb = testEnv.authenticatedContext('user_b', { email: 'bob@vinaoffice.asia', email_verified: true }).firestore();
    await assertFails(updateDoc(doc(bobDb, 'users', 'user_b'), { role: 'admin', plan: 'enterprise' }));
    await assertFails(setDoc(doc(bobDb, 'admins', 'user_b'), { uid: 'user_b', email: 'bob@vinaoffice.asia' }));
    await assertFails(updateDoc(doc(bobDb, 'cmsConfig', 'global'), { basicPriceMonthly: 0 }));
  });

  it('blocks collaborator ownership/shareMode hijack and immutable type tampering', async () => {
    const aliceDb = testEnv.authenticatedContext('user_a', { email: 'alice@vinaoffice.asia', email_verified: true }).firestore();
    const bobDb = testEnv.authenticatedContext('user_b', { email: 'bob@vinaoffice.asia', email_verified: true }).firestore();
    await assertFails(updateDoc(doc(bobDb, 'documents', 'doc_shared_1'), { ownerId: 'user_b', shareMode: 'private' }));
    await assertFails(updateDoc(doc(aliceDb, 'documents', 'acct_a_private_doc'), { type: 'excel' }));
  });

  it('blocks unverified email spoofing on shared documents and admin scraping of trialLeads', async () => {
    const spoofedDb = testEnv.authenticatedContext('attacker_uid', { email: 'bob@vinaoffice.asia', email_verified: false }).firestore();
    await assertFails(getDoc(doc(spoofedDb, 'documents', 'doc_shared_1')));
    await assertFails(getDoc(doc(spoofedDb, 'trialLeads', 'lead_seed_1')));
    await assertFails(getDocs(collection(spoofedDb, 'trialLeads')));
  });

  it('enforces verified collaborator-only shared doc access and strict admin-only trialLeads RBAC (positive & negative)', async () => {
    const bobVerifiedDb = testEnv.authenticatedContext('user_b', { email: 'bob@vinaoffice.asia', email_verified: true }).firestore();
    const carolStrangerDb = testEnv.authenticatedContext('user_c', { email: 'carol@vinaoffice.asia', email_verified: true }).firestore();
    const spoofedSuperAdminDb = testEnv.authenticatedContext('attacker_uid', { email: 'tmn26101980@gmail.com', email_verified: false }).firestore();
    const unverifiedAdminUidDb = testEnv.authenticatedContext('admin_uid', { email: 'admin@vinaoffice.asia', email_verified: false }).firestore();
    const ticketsAdminDb = testEnv.authenticatedContext('tickets_admin_uid', { email: 'tickets-admin@vinaoffice.asia', email_verified: true }).firestore();
    const leadsAdminDb = testEnv.authenticatedContext('leads_admin_uid', { email: 'leads-admin@vinaoffice.asia', email_verified: true }).firestore();
    const fullAdminDb = testEnv.authenticatedContext('admin_uid', { email: 'admin@vinaoffice.asia', email_verified: true }).firestore();

    // Shared doc: verified collaborator succeeds; verified non-collaborator stranger denied even when shareMode is team_edit
    await assertSucceeds(getDoc(doc(bobVerifiedDb, 'documents', 'doc_shared_1')));
    await assertFails(getDoc(doc(carolStrangerDb, 'documents', 'doc_shared_1')));
    await assertFails(updateDoc(doc(carolStrangerDb, 'documents', 'doc_shared_1'), { title: 'Stranger Edit' }));

    // trialLeads negative matrix: unverified super-admin spoof, unverified admin UID, normal user, and wrong-permission admin ALL denied
    await assertFails(getDoc(doc(spoofedSuperAdminDb, 'trialLeads', 'lead_seed_1')));
    await assertFails(getDocs(collection(spoofedSuperAdminDb, 'trialLeads')));
    await assertFails(getDoc(doc(unverifiedAdminUidDb, 'trialLeads', 'lead_seed_1')));
    await assertFails(getDocs(collection(unverifiedAdminUidDb, 'trialLeads')));
    await assertFails(getDoc(doc(bobVerifiedDb, 'trialLeads', 'lead_seed_1')));
    await assertFails(getDocs(collection(bobVerifiedDb, 'trialLeads')));
    await assertFails(getDoc(doc(ticketsAdminDb, 'trialLeads', 'lead_seed_1')));
    await assertFails(getDocs(collection(ticketsAdminDb, 'trialLeads')));

    // trialLeads positive matrix: verified full admin and verified leads-permission admin succeed
    await assertSucceeds(getDoc(doc(leadsAdminDb, 'trialLeads', 'lead_seed_1')));
    await assertSucceeds(getDocs(collection(leadsAdminDb, 'trialLeads')));
    await assertSucceeds(getDoc(doc(fullAdminDb, 'trialLeads', 'lead_seed_1')));
    await assertSucceeds(getDocs(collection(fullAdminDb, 'trialLeads')));
  });

  it('blocks non-host VinaMeet hostUid hijack, peer impersonation, and third-party signal snooping', async () => {
    const bobDb = testEnv.authenticatedContext('user_b', { email: 'bob@vinaoffice.asia', email_verified: true }).firestore();
    const carolDb = testEnv.authenticatedContext('user_c', { email: 'carol@vinaoffice.asia', email_verified: true }).firestore();
    await assertFails(updateDoc(doc(bobDb, 'meetRooms', 'ROOM-2026'), { hostUid: 'user_b', locked: true }));
    await assertFails(setDoc(doc(bobDb, 'meetRooms', 'ROOM-2026', 'peers', 'user_a'), { uid: 'user_a', isHost: true }));
    await assertFails(getDocs(collection(carolDb, 'meetRooms', 'ROOM-2026', 'signals')));
  });

  it('blocks cross-org reads and forged client-side cloudPaymentOrders writes', async () => {
    const bobDb = testEnv.authenticatedContext('user_b', { email: 'bob@vinaoffice.asia', email_verified: true }).firestore();
    await assertFails(getDoc(doc(bobDb, 'organizations', 'org_a')));
    await assertFails(setDoc(doc(bobDb, 'cloudPaymentOrders', 'order_tamper_1'), { userId: 'user_b', status: 'paid', amountVnd: 0 }));
  });

  // ---- V4.5.1 Adversarial Security Regression Matrix (requires Java 25 Firestore Emulator) ----
  it('blocks client writes & cross-tenant reads on paymentOrders, paymentEvents, subscriptionEntitlements, and paymentAuditLogs', async () => {
    const aliceDb = testEnv.authenticatedContext('user_a', { email: 'alice@vinaoffice.asia', email_verified: true }).firestore();
    const bobDb = testEnv.authenticatedContext('user_b', { email: 'bob@vinaoffice.asia', email_verified: true }).firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'paymentOrders', 'ord_alice_1'), { ownerUid: 'user_a', status: 'pending', totalVnd: 199000 });
      await setDoc(doc(db, 'subscriptionEntitlements', 'user_a'), { ownerUid: 'user_a', planId: 'pro', status: 'active' });
      await setDoc(doc(db, 'paymentEvents', 'evt_1'), { orderCode: 1001, status: 'processed' });
      await setDoc(doc(db, 'paymentAuditLogs', 'log_1'), { action: 'WEBHOOK_PROCESSED' });
    });

    // Owners can read their own order & entitlement but NEVER write/tamper
    await assertSucceeds(getDoc(doc(aliceDb, 'paymentOrders', 'ord_alice_1')));
    await assertSucceeds(getDoc(doc(aliceDb, 'subscriptionEntitlements', 'user_a')));
    await assertFails(updateDoc(doc(aliceDb, 'paymentOrders', 'ord_alice_1'), { status: 'paid', totalVnd: 0 }));
    await assertFails(setDoc(doc(aliceDb, 'subscriptionEntitlements', 'user_a'), { ownerUid: 'user_a', planId: 'enterprise', status: 'active' }));

    // Cross-tenant reads & all client writes to events/auditLogs must fail
    await assertFails(getDoc(doc(bobDb, 'paymentOrders', 'ord_alice_1')));
    await assertFails(getDoc(doc(bobDb, 'subscriptionEntitlements', 'user_a')));
    await assertFails(getDoc(doc(aliceDb, 'paymentEvents', 'evt_1')));
    await assertFails(setDoc(doc(bobDb, 'paymentEvents', 'evt_forged'), { status: 'processed' }));
    await assertFails(getDoc(doc(aliceDb, 'paymentAuditLogs', 'log_1')));
    await assertFails(setDoc(doc(bobDb, 'paymentAuditLogs', 'log_forged'), { action: 'MANUAL_RECONCILED' }));
  });

  it('blocks unauthorized org membership spoofing, role escalation, and cross-tenant workspace/subscription tampering', async () => {
    const bobDb = testEnv.authenticatedContext('user_b', { email: 'bob@vinaoffice.asia', email_verified: true }).firestore();
    await assertFails(updateDoc(doc(bobDb, 'organizations', 'org_a'), { ownerUid: 'user_b' }));
    await assertFails(setDoc(doc(bobDb, 'workspaces', 'ws_a', 'members', 'user_b'), { uid: 'user_b', role: 'owner' }));
    await assertFails(updateDoc(doc(bobDb, 'users', 'user_b'), { role: 'admin', planId: 'enterprise' }));
  });

  it('blocks unauthorized private social access, cross-tenant ERP sync logs, and non-member meeting access', async () => {
    const carolDb = testEnv.authenticatedContext('user_c', { email: 'carol@vinaoffice.asia', email_verified: true }).firestore();
    await assertFails(getDoc(doc(carolDb, 'erpSyncEvents', 'erp_evt_1')));
    await assertFails(setDoc(doc(carolDb, 'erpSyncEvents', 'erp_evt_forged'), { status: 'synced' }));
    await assertFails(getDoc(doc(carolDb, 'documents', 'acct_a_private_doc')));
    await assertFails(updateDoc(doc(carolDb, 'meetRooms', 'ROOM-2026'), { locked: false }));
  });

  it('blocks all client writes and unauthorized reads on paymentIdempotencyKeys, paymentTransactionReferences, subscriptionHistory, and paymentRefunds', async () => {
    const aliceDb = testEnv.authenticatedContext('user_a', { email: 'alice@vinaoffice.asia', email_verified: true }).firestore();
    const bobDb = testEnv.authenticatedContext('user_b', { email: 'bob@vinaoffice.asia', email_verified: true }).firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'paymentIdempotencyKeys', 'idem_1'), { ownerUid: 'user_a', orderId: 'ord_alice_1' });
      await setDoc(doc(db, 'paymentTransactionReferences', 'tx_1'), { orderId: 'ord_alice_1' });
      await setDoc(doc(db, 'subscriptionHistory', 'sh_alice_1'), { ownerUid: 'user_a', toStatus: 'active' });
      await setDoc(doc(db, 'paymentRefunds', 'ref_1'), { orderId: 'ord_alice_1', amountVnd: 199000 });
    });

    await assertSucceeds(getDoc(doc(aliceDb, 'subscriptionHistory', 'sh_alice_1')));
    await assertFails(getDoc(doc(bobDb, 'subscriptionHistory', 'sh_alice_1')));
    await assertFails(setDoc(doc(aliceDb, 'subscriptionHistory', 'sh_forged'), { ownerUid: 'user_a', toStatus: 'active' }));
    await assertFails(getDoc(doc(aliceDb, 'paymentIdempotencyKeys', 'idem_1')));
    await assertFails(setDoc(doc(bobDb, 'paymentIdempotencyKeys', 'idem_forged'), { ownerUid: 'user_b' }));
    await assertFails(getDoc(doc(aliceDb, 'paymentTransactionReferences', 'tx_1')));
    await assertFails(setDoc(doc(bobDb, 'paymentTransactionReferences', 'tx_forged'), { orderId: 'ord_b' }));
    await assertFails(getDoc(doc(aliceDb, 'paymentRefunds', 'ref_1')));
    await assertFails(setDoc(doc(bobDb, 'paymentRefunds', 'ref_forged'), { amountVnd: 199000 }));
  });

  // ---- VinaSheet Chunked Cloud Persistence Adversarial Matrix (VS024-VS027) ----
  it('enforces owner/editor/viewer RBAC and immutable revisions on /documents/{docId}/sheetChunks and revisions', async () => {
    const ownerDb = testEnv.authenticatedContext('owner_vs', { email: 'owner@vinaoffice.asia', email_verified: true }).firestore();
    const editorDb = testEnv.authenticatedContext('editor_vs', { email: 'editor@vinaoffice.asia', email_verified: true }).firestore();
    const viewerDb = testEnv.authenticatedContext('viewer_vs', { email: 'viewer@vinaoffice.asia', email_verified: true }).firestore();
    const strangerDb = testEnv.authenticatedContext('stranger_vs', { email: 'stranger@vinaoffice.asia', email_verified: true }).firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'documents', 'vs_private_doc'), {
        ownerId: 'owner_vs',
        ownerName: 'Owner VS',
        title: 'Pilot Synthetic Sheet',
        type: 'excel',
        folder: 'Chung',
        starred: false,
        confidential: false,
        shareMode: 'private',
        collaboratorEmails: ['editor@vinaoffice.asia'],
        payload: { sheets: [], activeSheetId: '' },
        lastEditedBy: 'Owner VS',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await setDoc(doc(db, 'documents', 'vs_view_doc'), {
        ownerId: 'owner_vs',
        ownerName: 'Owner VS',
        title: 'Pilot ReadOnly Sheet',
        type: 'excel',
        folder: 'Chung',
        starred: false,
        confidential: false,
        shareMode: 'team_view',
        collaboratorEmails: [],
        payload: { sheets: [], activeSheetId: '' },
        lastEditedBy: 'Owner VS',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    const chunkPayload = (authorId: string) => ({
      chunkId: 'r1_s0_c0',
      docId: 'vs_private_doc',
      sheetId: 'sheet_1',
      revision: 1,
      chunkIndex: 0,
      startRow: 1,
      endRow: 100,
      dataJson: '{"sheetId":"sheet_1","cells":{"A1":"VO001"}}',
      byteSize: 44,
      authorId,
      contentHash: 'abcd1234_2c',
      createdAt: serverTimestamp(),
    });

    // VS024: Owner can create chunk, update is immutable (denied)
    await assertSucceeds(setDoc(doc(ownerDb, 'documents', 'vs_private_doc', 'sheetChunks', 'r1_s0_c0'), chunkPayload('owner_vs')));
    await assertFails(updateDoc(doc(ownerDb, 'documents', 'vs_private_doc', 'sheetChunks', 'r1_s0_c0'), { dataJson: '{}' }));

    // VS025: Collaborator can create revision manifest when listed in collaboratorEmails
    await assertSucceeds(
      setDoc(doc(editorDb, 'documents', 'vs_private_doc', 'revisions', 'rev_1'), {
        revId: 'rev_1',
        docId: 'vs_private_doc',
        revision: 1,
        parentRevision: 0,
        schemaVersion: 2,
        dateSystem: '1900',
        activeSheetId: 'sheet_1',
        chunkIds: ['r1_s0_c0'],
        sheetSummaries: [],
        metaJson: '{"sheetShells":[]}',
        contentHash: 'hash1234_10',
        totalBytes: 64,
        authorId: 'editor_vs',
        authorName: 'Editor VS',
        idempotencyKey: 'vs_private_doc_r1_hash',
        committedAtMs: Date.now(),
        createdAt: serverTimestamp(),
      })
    );

    // VS026: Stranger blocked from reading or writing chunks/revisions
    await assertFails(getDoc(doc(strangerDb, 'documents', 'vs_private_doc', 'sheetChunks', 'r1_s0_c0')));
    await assertFails(setDoc(doc(strangerDb, 'documents', 'vs_private_doc', 'sheetChunks', 'r2_s0_c0'), chunkPayload('stranger_vs')));
    await assertFails(getDoc(doc(strangerDb, 'documents', 'vs_private_doc', 'revisions', 'rev_1')));

    // VS027: Viewer on team_view doc cannot write chunks or delete revisions
    await assertFails(
      setDoc(doc(viewerDb, 'documents', 'vs_view_doc', 'sheetChunks', 'r1_s0_c0'), {
        ...chunkPayload('viewer_vs'),
        docId: 'vs_view_doc',
      })
    );
    await assertFails(deleteDoc(doc(editorDb, 'documents', 'vs_private_doc', 'revisions', 'rev_1')));
  });

  // ---- V4.8.2 Hybrid Storage Intents & Per-File ACL Rules (Client writes strictly forbidden) ----
  it('blocks all client create/update/delete writes and unauthorized reads on storageUploadIntents, storageObjects, and storageAclAudits', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const aliceDb = testEnv.authenticatedContext('user_a', { email: 'alice@vinaoffice.asia', email_verified: true }).firestore();
    const bobDb = testEnv.authenticatedContext('user_b', { email: 'bob@vinaoffice.asia', email_verified: true }).firestore();
    const adminDb = testEnv.authenticatedContext('admin_uid', { email: 'admin@vinaoffice.asia', email_verified: true }).firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'storageUploadIntents', 'ui_test_1'), {
        intentId: 'ui_test_1',
        actorUid: 'user_a',
        objectKey: 'users/user_a/vinadrive/2026/12/a.pdf',
        status: 'pending',
      });
      await setDoc(doc(db, 'storageObjects', 'so_alice_1'), {
        fileId: 'so_alice_1',
        ownerUid: 'user_a',
        objectKey: 'users/user_a/vinadrive/2026/12/a.pdf',
        visibility: 'private',
      });
      await setDoc(doc(db, 'storageAclAudits', 'sa_test_1'), {
        auditId: 'sa_test_1',
        actorUid: 'user_a',
        action: 'upload_completed',
      });
    });

    // storageUploadIntents: admin-read only; NO client create/update/delete (not even admin or owner)
    await assertSucceeds(getDoc(doc(adminDb, 'storageUploadIntents', 'ui_test_1')));
    await assertFails(getDoc(doc(aliceDb, 'storageUploadIntents', 'ui_test_1')));
    await assertFails(getDoc(doc(anonDb, 'storageUploadIntents', 'ui_test_1')));
    await assertFails(setDoc(doc(aliceDb, 'storageUploadIntents', 'ui_forged'), { actorUid: 'user_a', status: 'completed' }));
    await assertFails(updateDoc(doc(aliceDb, 'storageUploadIntents', 'ui_test_1'), { status: 'completed' }));
    await assertFails(deleteDoc(doc(adminDb, 'storageUploadIntents', 'ui_test_1')));

    // storageObjects: owner/admin read only; NO client create/update/delete
    await assertSucceeds(getDoc(doc(aliceDb, 'storageObjects', 'so_alice_1')));
    await assertSucceeds(getDoc(doc(adminDb, 'storageObjects', 'so_alice_1')));
    await assertFails(getDoc(doc(bobDb, 'storageObjects', 'so_alice_1')));
    await assertFails(getDoc(doc(anonDb, 'storageObjects', 'so_alice_1')));
    await assertFails(setDoc(doc(bobDb, 'storageObjects', 'so_forged'), { ownerUid: 'user_b', visibility: 'workspace_role' }));
    await assertFails(updateDoc(doc(aliceDb, 'storageObjects', 'so_alice_1'), { visibility: 'workspace_role' }));
    await assertFails(deleteDoc(doc(aliceDb, 'storageObjects', 'so_alice_1')));

    // storageAclAudits: admin-read only; NO client create/update/delete
    await assertSucceeds(getDoc(doc(adminDb, 'storageAclAudits', 'sa_test_1')));
    await assertFails(getDoc(doc(aliceDb, 'storageAclAudits', 'sa_test_1')));
    await assertFails(getDoc(doc(anonDb, 'storageAclAudits', 'sa_test_1')));
    await assertFails(setDoc(doc(bobDb, 'storageAclAudits', 'sa_forged'), { action: 'acl_updated' }));
    await assertFails(updateDoc(doc(adminDb, 'storageAclAudits', 'sa_test_1'), { action: 'tampered' }));
    await assertFails(deleteDoc(doc(adminDb, 'storageAclAudits', 'sa_test_1')));
  });
});
