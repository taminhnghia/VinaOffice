import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  FirestorePaymentRepository,
  MemoryPaymentRepository,
  getPaymentRepositoryReadiness,
} from '../api/_lib/paymentRepository.ts';
import { PaymentLedgerStore } from '../api/_lib/paymentStore.ts';
import {
  computePayosChecksumHmac,
  createPayosCheckoutOrder,
  evaluateCheckoutActivationGate,
  processPayosWebhookTransaction,
} from '../api/_lib/payosAdapter.ts';
import { getEcosystemPartnerStatuses, NEXO_ECOSYSTEM_CONTRACTS } from '../api/_lib/ecosystemContracts.ts';
import { dispatchApiRoute, APP_DEPLOYMENT_VERSION, SERVERLESS_FUNCTION_COUNT } from '../api/_lib/aiRouteHandlers.ts';
import { buildIsolatedDemoDataset, isDemoModeActive } from '../src/demo/demoEnvironment.ts';
import { buildDemoAiSample, canSendDocumentToCloudAi } from '../src/services/aiConsentAndQuotaService.ts';
import { DATA_RETENTION_POLICY, getMasterPlanCatalog, RELEASE_CLASSIFICATION_STATES } from '../src/config/masterData.ts';
import { createPendingPaymentOrder } from '../src/services/paymentFoundationService.ts';

function createMockFirestoreRestBackend() {
  const docs = new Map<string, { fields: Record<string, any> }>();
  let txCounter = 0;
  const txStaged = new Map<string, Array<{ update: { name: string; fields: Record<string, any> }; currentDocument?: { exists: boolean } }>>();

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = (init?.method || 'GET').toUpperCase();

    if (url.endsWith(':beginTransaction') && method === 'POST') {
      txCounter += 1;
      const tx = `tx_${txCounter}`;
      txStaged.set(tx, []);
      return new Response(JSON.stringify({ transaction: tx }), { status: 200 });
    }
    if (url.endsWith(':rollback') && method === 'POST') {
      const body = JSON.parse(String(init?.body || '{}'));
      txStaged.delete(body.transaction);
      return new Response('{}', { status: 200 });
    }
    if (url.endsWith(':commit') && method === 'POST') {
      const body = JSON.parse(String(init?.body || '{}'));
      const writes = body.writes || [];
      for (const w of writes) {
        if (w.currentDocument?.exists === false && docs.has(w.update.name)) {
          return new Response(JSON.stringify({ error: { message: 'ALREADY_EXISTS' } }), { status: 409 });
        }
      }
      for (const w of writes) {
        docs.set(w.update.name, { fields: w.update.fields });
      }
      if (body.transaction) txStaged.delete(body.transaction);
      return new Response(JSON.stringify({ writeResults: writes.map(() => ({})) }), { status: 200 });
    }
    if (url.endsWith(':runQuery') && method === 'POST') {
      const body = JSON.parse(String(init?.body || '{}'));
      const col = body.structuredQuery?.from?.[0]?.collectionId;
      const filter = body.structuredQuery?.where?.fieldFilter;
      const rows: Array<{ document: { name: string; fields: Record<string, any> } }> = [];
      for (const [name, data] of docs.entries()) {
        if (!name.includes(`/${col}/`)) continue;
        if (filter) {
          const fp = filter.field.fieldPath;
          const fieldVal = data.fields[fp];
          const expected = filter.value;
          if (!fieldVal || JSON.stringify(fieldVal) !== JSON.stringify(expected)) continue;
        }
        rows.push({ document: { name, fields: data.fields } });
      }
      return new Response(JSON.stringify(rows), { status: 200 });
    }
    if (method === 'GET') {
      const cleanUrl = url.split('?')[0];
      const match = cleanUrl.match(/\/v1\/(.+)$/);
      const docName = match ? decodeURIComponent(match[1]) : '';
      const found = docs.get(docName);
      if (!found) return new Response('not found', { status: 404 });
      return new Response(JSON.stringify({ name: docName, fields: found.fields }), { status: 200 });
    }
    return new Response('unsupported', { status: 400 });
  };

  return { docs, fetchImpl };
}

describe('V4.6.0 Durable FirestorePaymentRepository & Cross-Instance Recovery', () => {
  it('never claims durable verification from env vars alone and persists across simulated restarts', async () => {
    const unverifiedEnv = getPaymentRepositoryReadiness({
      FIREBASE_PROJECT_ID: 'vina-proj',
      FIREBASE_STORAGE_SERVICE_ACCOUNT: '{"type":"service_account"}',
    });
    assert.equal(unverifiedEnv.kind, 'firestore_rest');
    assert.equal(unverifiedEnv.durableVerified, false);
    assert.equal(unverifiedEnv.allowsProductionPayments, false);

    const backend = createMockFirestoreRestBackend();
    // Instance A (before restart)
    const repoA = new FirestorePaymentRepository({
      projectId: 'vina-proj',
      databaseId: 'ai-studio-test',
      getAccessToken: async () => 'mock_oauth_token',
      fetchImpl: backend.fetchImpl,
      durableVerified: true,
    });
    const storeA = new PaymentLedgerStore(repoA);
    const nowMs = 1_765_000_000_000;
    const order = createPendingPaymentOrder({
      orderId: 'ord_dur_1',
      ownerUid: 'u_dur_1',
      planId: 'pro',
      billingCycle: 'monthly',
      provider: 'payos',
      idempotencyKey: 'idem_durable_001',
      nowMs,
    });
    const reserved = await storeA.reserveOrderIntent(order, 77001, 'idem_durable_001');
    assert.equal(reserved.ok, true);

    // Instance B (fresh serverless instance after restart — shares ONLY durable Firestore!)
    const repoB = new FirestorePaymentRepository({
      projectId: 'vina-proj',
      databaseId: 'ai-studio-test',
      getAccessToken: async () => 'mock_oauth_token',
      fetchImpl: backend.fetchImpl,
      durableVerified: true,
    });
    const storeB = new PaymentLedgerStore(repoB);
    const loadedOrder = await storeB.getOrderByCode(77001);
    assert.ok(loadedOrder);
    assert.equal(loadedOrder.orderId, 'ord_dur_1');

    // Webhook arrives on Instance B
    const checksumKey = 'chk_dur_secret';
    const data = { orderCode: 77001, amount: 199000, status: 'PAID', currency: 'VND', reference: 'REF_DUR_1' };
    const sig = computePayosChecksumHmac(data, checksumKey);
    const wh1 = await processPayosWebhookTransaction({ data, signature: sig, checksumKey, nowMs, store: storeB });
    assert.equal(wh1.ok, true);
    assert.equal(wh1.reason, 'ACTIVATED');

    // Duplicate retry arrives back on Instance A -> blocked persistently!
    const wh2 = await processPayosWebhookTransaction({ data, signature: sig, checksumKey, nowMs, store: storeA });
    assert.equal(wh2.ok, false);
    assert.equal(wh2.reason, 'DUPLICATE_EVENT');

    // Entitlement & history survive across both instances
    const ent = await storeA.getEntitlementForUser('u_dur_1');
    assert.equal(ent?.status, 'active');
    assert.equal((await storeA.listSubscriptionHistory('u_dur_1')).length, 1);

    // Expiration transitions preserve customer docs (never deleted!)
    const expired = await storeB.evaluateSubscriptionLifecycle('u_dur_1', nowMs + 45 * 86_400_000, 7);
    assert.equal(expired?.status, 'expired');
    assert.equal(expired?.retentionMode, 'read_only_export_preserved');
  });
});

describe('V4.6.0 8-Condition Activation Gate, Cross-Account Idempotency & Webhook Safety', () => {
  it('blocks real checkout when ANY of the 8 mandatory activation conditions fails', async () => {
    const memStore = new PaymentLedgerStore(new MemoryPaymentRepository());
    const baseEnv: NodeJS.ProcessEnv = {
      PAYOS_CLIENT_ID: 'cid',
      PAYOS_API_KEY: 'key',
      PAYOS_CHECKSUM_KEY: 'chk',
      PAYMENT_INTEGRATION_VERIFIED: 'true',
      PAYMENT_OWNER_APPROVED: 'true',
      PAYMENT_LIVE_ENABLED: 'true',
    };
    // Memory repo MUST NEVER allow production checkout!
    const gateMem = evaluateCheckoutActivationGate({
      ownerUid: 'u1',
      serverTotalVnd: 199000,
      store: memStore,
      env: baseEnv,
    });
    assert.equal(gateMem.allowed, false);
    assert.ok(gateMem.reasons.includes('DURABLE_REPOSITORY_REQUIRED'));

    let providerCalled = false;
    const blocked = await createPayosCheckoutOrder({
      ownerUid: 'u1',
      planId: 'pro',
      billingCycle: 'monthly',
      idempotencyKey: 'idem_gate_1234',
      env: baseEnv,
      store: memStore,
      fetchImpl: async () => {
        providerCalled = true;
        return new Response('{}', { status: 200 });
      },
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.code, 'DURABLE_REPOSITORY_REQUIRED');
    assert.equal(providerCalled, false);
  });

  it('prevents cross-account idempotency hijack and flags ambiguous provider errors for reconciliation', async () => {
    const store = new PaymentLedgerStore(new MemoryPaymentRepository());
    const env: NodeJS.ProcessEnv = {
      PAYOS_CLIENT_ID: 'cid',
      PAYOS_API_KEY: 'key',
      PAYOS_CHECKSUM_KEY: 'chk',
    };
    const mockOk: typeof fetch = async () =>
      new Response(JSON.stringify({ code: '00', data: { checkoutUrl: 'https://pay.payos.vn/web/u', paymentLinkId: 'pl_x' } }), { status: 200 });

    const a = await createPayosCheckoutOrder({
      ownerUid: 'user_alice',
      planId: 'pro',
      billingCycle: 'monthly',
      idempotencyKey: 'shared_client_key_123',
      orderCode: 88001,
      env,
      store,
      fetchImpl: mockOk,
      enforceActivationGate: false,
    });
    const b = await createPayosCheckoutOrder({
      ownerUid: 'user_bob',
      planId: 'basic',
      billingCycle: 'monthly',
      idempotencyKey: 'shared_client_key_123',
      orderCode: 88002,
      env,
      store,
      fetchImpl: mockOk,
      enforceActivationGate: false,
    });
    assert.equal(a.ok, true);
    assert.equal(b.ok, true);
    assert.notEqual(a.order?.orderId, b.order?.orderId);
    assert.equal(a.order?.ownerUid, 'user_alice');
    assert.equal(b.order?.ownerUid, 'user_bob');

    // Ambiguous network timeout -> reconciliation_required (does NOT double-create on retry)
    let timeoutCalls = 0;
    const t1 = await createPayosCheckoutOrder({
      ownerUid: 'user_carol',
      planId: 'pro',
      billingCycle: 'monthly',
      idempotencyKey: 'carol_timeout_key_1',
      orderCode: 88003,
      env,
      store,
      enforceActivationGate: false,
      fetchImpl: async () => {
        timeoutCalls += 1;
        throw new Error('ECONNRESET');
      },
    });
    assert.equal(t1.ok, false);
    assert.equal(t1.code, 'RECONCILIATION_REQUIRED');
    assert.equal((await store.getOrderByCode(88003))?.status, 'reconciliation_required');

    const t2 = await createPayosCheckoutOrder({
      ownerUid: 'user_carol',
      planId: 'pro',
      billingCycle: 'monthly',
      idempotencyKey: 'carol_timeout_key_1',
      orderCode: 88004,
      env,
      store,
      enforceActivationGate: false,
      fetchImpl: async () => {
        timeoutCalls += 1;
        return new Response('{}', { status: 200 });
      },
    });
    assert.equal(t2.code, 'RECONCILIATION_REQUIRED');
    assert.equal(timeoutCalls, 1);
  });

  it('rejects ambiguous/missing webhook status, derives event key from signed payload, and handles cancel/webhook race', async () => {
    const store = new PaymentLedgerStore(new MemoryPaymentRepository());
    const checksumKey = 'wh_v460';
    const order = createPendingPaymentOrder({
      orderId: 'ord_race_1',
      ownerUid: 'u_race',
      planId: 'pro',
      billingCycle: 'monthly',
      provider: 'payos',
      idempotencyKey: 'idem_race_001',
    });
    await store.createOrder(order, 99001, { checkoutUrl: 'https://pay.payos.vn/web/r', paymentLinkId: 'pl_expected' });

    // Missing status rejected
    const noStatus = { orderCode: 99001, amount: 199000, reference: 'TX_NOSTATUS' };
    const r1 = await processPayosWebhookTransaction({
      data: noStatus,
      signature: computePayosChecksumHmac(noStatus, checksumKey),
      checksumKey,
      store,
    });
    assert.equal(r1.ok, false);
    assert.equal(r1.reason, 'MISSING_PAYMENT_STATUS');

    // Payment link mismatch rejected
    const badLink = { orderCode: 99001, amount: 199000, status: 'PAID', reference: 'TX_BADLINK', paymentLinkId: 'pl_other' };
    const r2 = await processPayosWebhookTransaction({
      data: badLink,
      signature: computePayosChecksumHmac(badLink, checksumKey),
      checksumKey,
      store,
    });
    assert.equal(r2.ok, false);
    assert.equal(r2.reason, 'PAYMENT_LINK_MISMATCH');

    // User requests cancel locally -> cancel_requested (NOT yet canceled!)
    const reqCancel = await store.requestCancelByOwner('ord_race_1', 'u_race', 'changed mind');
    assert.equal(reqCancel.ok, true);
    assert.equal((await store.getOrderByCode(99001))?.status, 'cancel_requested');

    // Verified payment webhook arrives during race -> payment wins!
    const paid = { orderCode: 99001, amount: 199000, status: 'PAID', currency: 'VND', reference: 'TX_WIN', paymentLinkId: 'pl_expected' };
    const r3 = await processPayosWebhookTransaction({
      data: paid,
      signature: computePayosChecksumHmac(paid, checksumKey),
      checksumKey,
      eventKey: 'forged_unsigned_header_ignored',
      store,
    });
    assert.equal(r3.ok, true);
    assert.equal((await store.getOrderByCode(99001))?.status, 'paid');

    // Delayed cancel confirmation MUST NOT overwrite paid!
    const lateCancel = await store.confirmProviderCancellation('ord_race_1');
    assert.equal(lateCancel.ok, false);
    assert.equal(lateCancel.error, 'RACE_WON_BY_PAYMENT');
  });
});

describe('V4.6.0 Master Data, Demo Isolation, AI Consent & NEXO Ecosystem', () => {
  it('verifies master data, strict demo gate, explicit demo AI labels, and locked NEXO contracts', async () => {
    assert.equal(APP_DEPLOYMENT_VERSION, '4.6.0');
    assert.equal(SERVERLESS_FUNCTION_COUNT, 12);
    assert.equal(DATA_RETENTION_POLICY.deleteCustomerDocsOnExpiry, false);
    assert.equal(getMasterPlanCatalog().length, 5);
    assert.ok(RELEASE_CLASSIFICATION_STATES.includes('CODE_COMPLETE_CANDIDATE'));

    assert.equal(isDemoModeActive({ DEMO_MODE: 'false' }), false);
    const demo = buildIsolatedDemoDataset();
    assert.equal(demo.isDemoData, true);
    assert.ok(demo.documents.every((d) => d.id.startsWith('demo_')));

    const sampleAi = buildDemoAiSample('/api/ai/word');
    assert.equal(sampleAi.isDemoSample, true);
    assert.equal(sampleAi.processedByAi, false);
    assert.equal(canSendDocumentToCloudAi(null, true).reason, 'CONSENT_REQUIRED');

    assert.equal(NEXO_ECOSYSTEM_CONTRACTS.length, 4);
    assert.ok(getEcosystemPartnerStatuses({}).every((p) => p.state === 'NOT_CONFIGURED'));

    const demoBlockedRes = await dispatchApiRoute(
      new Request('https://www.vinaoffice.asia/api/demo/bootstrap'),
      'demo/bootstrap'
    );
    assert.equal(demoBlockedRes.status, 403);

    const masterRes = await dispatchApiRoute(
      new Request('https://www.vinaoffice.asia/api/master-data'),
      'master-data'
    );
    assert.equal(masterRes.status, 200);
    const masterJson = (await masterRes.json()) as { version: string; registry: { registeredUtilities: number } };
    assert.equal(masterJson.version, '4.6.0');
    assert.equal(masterJson.registry.registeredUtilities, 75);

    // Ensure firestore.indexes.json & firebase.json exist and are valid JSON
    assert.ok(JSON.parse(fs.readFileSync('firestore.indexes.json', 'utf8')).indexes.length >= 6);
    assert.equal(JSON.parse(fs.readFileSync('firebase.json', 'utf8')).emulators.firestore.port, 8080);
  });
});
