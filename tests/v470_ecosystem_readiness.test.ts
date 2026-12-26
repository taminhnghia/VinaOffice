import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  clearFirestoreTokenCacheForTesting,
  createServiceAccountJwtAssertion,
  getFirestoreAccessToken,
  hasFirestoreServerCredentials,
  parseServiceAccountFromEnv,
} from '../api/_lib/firestoreAuthToken.ts';
import {
  clearLastProbeCacheForTesting,
  probePaymentRepositoryHealth,
  resolveRuntimePaymentStore,
} from '../api/_lib/paymentRepositoryFactory.ts';
import {
  authorizeOrgBillingAction,
  defaultDemoOrgDirectory,
  InMemoryOrgDirectoryRepository,
  resolveAuthorizedOrgIdsForUser,
} from '../api/_lib/orgAuthz.ts';
import {
  FirestorePaymentRepository,
  type StoredPaymentOrder,
} from '../api/_lib/paymentRepository.ts';
import { mapReadinessToAdminStatus } from '../api/_lib/readinessState.ts';
import { DemoWorkspaceStore } from '../src/demo/demoEnvironment.ts';
import { findMissingTranslations } from '../src/i18n.ts';
import { canSendDocumentToCloudAi } from '../src/services/aiConsentAndQuotaService.ts';
import { dispatchApiRoute } from '../api/_lib/aiRouteHandlers.ts';

function makeEphemeralServiceAccount(overrides: Record<string, string> = {}) {
  const { privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  return JSON.stringify({
    client_email: 'vinaoffice-test@example-project.iam.gserviceaccount.com',
    private_key: privateKey,
    project_id: 'example-project',
    token_uri: 'https://oauth2.googleapis.com/token',
    ...overrides,
  });
}

function encodeFsStr(v: string) {
  return { stringValue: v };
}

function encodeFsInt(v: number) {
  return { integerValue: String(v) };
}

function makeOrder(id: string, code: number, uid: string, now: number, status: StoredPaymentOrder['status'] = 'pending'): StoredPaymentOrder {
  return {
    orderId: id,
    orderCode: code,
    ownerUid: uid,
    planId: 'pro',
    billingCycle: 'monthly',
    seats: 1,
    provider: 'payos',
    subtotalVnd: 199000,
    discountVnd: 0,
    totalVnd: 199000,
    currency: 'VND',
    status,
    idempotencyKey: `ik_${id}`,
    idempotencyNamespaceKey: `${uid}:checkout:ik_${id}`,
    createdAtMs: now,
    updatedAtMs: now,
    refundedTotalVnd: 0,
    entitlementVersion: 1,
  };
}

function makeFsOrderResponse(order: StoredPaymentOrder, updateTime: string) {
  return new Response(
    JSON.stringify({
      name: `projects/example-project/databases/(default)/documents/payment_orders/${order.orderId}`,
      updateTime,
      fields: {
        orderId: encodeFsStr(order.orderId),
        orderCode: encodeFsInt(order.orderCode),
        ownerUid: encodeFsStr(order.ownerUid),
        planId: encodeFsStr(order.planId),
        billingCycle: encodeFsStr(order.billingCycle),
        seats: encodeFsInt(order.seats),
        provider: encodeFsStr(order.provider),
        subtotalVnd: encodeFsInt(order.subtotalVnd),
        discountVnd: encodeFsInt(order.discountVnd),
        totalVnd: encodeFsInt(order.totalVnd),
        currency: encodeFsStr(order.currency),
        status: encodeFsStr(order.status),
        idempotencyKey: encodeFsStr(order.idempotencyKey),
        idempotencyNamespaceKey: encodeFsStr(order.idempotencyNamespaceKey),
        createdAtMs: encodeFsInt(order.createdAtMs),
        updatedAtMs: encodeFsInt(order.updatedAtMs),
        refundedTotalVnd: encodeFsInt(order.refundedTotalVnd),
        entitlementVersion: encodeFsInt(order.entitlementVersion),
      },
    }),
    { status: 200 },
  );
}

describe('V4.7.0 — Server-Only Firestore OAuth2 Token Provider', () => {
  it('signs valid RS256 JWT assertions, caches tokens, and refreshes 120s before expiry', async () => {
    clearFirestoreTokenCacheForTesting();
    const saJson = makeEphemeralServiceAccount();
    const saBase64 = Buffer.from(saJson, 'utf8').toString('base64');
    const parsed = parseServiceAccountFromEnv({ FIREBASE_SERVICE_ACCOUNT_KEY: saBase64 });
    assert.ok(parsed);
    assert.equal(parsed?.client_email, 'vinaoffice-test@example-project.iam.gserviceaccount.com');

    const assertion = createServiceAccountJwtAssertion(parsed!, 1_700_000_000);
    assert.equal(assertion.split('.').length, 3);

    let exchangeCalls = 0;
    let fakeNow = 1_700_000_000_000;
    const mockFetch: typeof fetch = async (input) => {
      exchangeCalls += 1;
      assert.equal(String(input), 'https://oauth2.googleapis.com/token');
      return new Response(
        JSON.stringify({ access_token: `tok_${exchangeCalls}`, expires_in: 3600 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const env = { FIREBASE_SERVICE_ACCOUNT_KEY: saJson };
    const t1 = await getFirestoreAccessToken({ env, fetchImpl: mockFetch, nowMs: () => fakeNow });
    assert.equal(t1.ok, true);
    if (t1.ok) assert.equal(t1.accessToken, 'tok_1');
    assert.equal(exchangeCalls, 1);

    // Still fresh -> served from cache
    fakeNow += 3000 * 1000;
    const t2 = await getFirestoreAccessToken({ env, fetchImpl: mockFetch, nowMs: () => fakeNow });
    assert.equal(t2.ok, true);
    if (t2.ok) assert.equal(t2.accessToken, 'tok_1');
    assert.equal(exchangeCalls, 1);

    // Inside 120s expiry window -> auto-refreshes
    fakeNow += 500 * 1000;
    const t3 = await getFirestoreAccessToken({ env, fetchImpl: mockFetch, nowMs: () => fakeNow });
    assert.equal(t3.ok, true);
    if (t3.ok) assert.equal(t3.accessToken, 'tok_2');
    assert.equal(exchangeCalls, 2);
  });

  it('rejects non-HTTPS or untrusted token_uri values (SSRF protection)', () => {
    const httpBad = makeEphemeralServiceAccount({ token_uri: 'http://oauth2.googleapis.com/token' });
    assert.equal(parseServiceAccountFromEnv({ FIREBASE_SERVICE_ACCOUNT_KEY: httpBad }), null);

    const evilHost = makeEphemeralServiceAccount({ token_uri: 'https://evil.example.com/token' });
    assert.equal(parseServiceAccountFromEnv({ FIREBASE_SERVICE_ACCOUNT_KEY: evilHost }), null);

    assert.equal(hasFirestoreServerCredentials({ FIREBASE_PROJECT_ID: 'p', FIREBASE_SERVICE_ACCOUNT_KEY: evilHost }), false);
  });
});

describe('V4.7.0 — Runtime Payment Repository Factory (Fail-Closed)', () => {
  it('NEVER silently falls back to MemoryPaymentRepository in production', () => {
    clearLastProbeCacheForTesting();
    const resNoProject = resolveRuntimePaymentStore({
      env: { NODE_ENV: 'production' },
    });
    assert.equal(resNoProject.ok, false);
    assert.equal(resNoProject.mode, 'unavailable');
    assert.equal(resNoProject.errorCode, 'MISSING_PROJECT_ID');

    const resNoCreds = resolveRuntimePaymentStore({
      env: { NODE_ENV: 'production', FIREBASE_PROJECT_ID: 'vinaoffice-prod' },
    });
    assert.equal(resNoCreds.ok, false);
    assert.equal(resNoCreds.mode, 'unavailable');
    assert.equal(resNoCreds.errorCode, 'MISSING_SERVER_CREDENTIALS');

    const resVercel = resolveRuntimePaymentStore({
      env: { VERCEL: '1', FIREBASE_PROJECT_ID: 'vinaoffice-prod', PAYMENT_DB_VERIFIED: 'true' },
    });
    assert.equal(resVercel.ok, false);
    assert.equal(resVercel.mode, 'unavailable');
  });

  it('isolates MemoryPaymentRepository strictly to DEMO_MODE or isolated test runs', () => {
    const demoRes = resolveRuntimePaymentStore({
      env: { NODE_ENV: 'production', DEMO_MODE: 'true' },
    });
    assert.equal(demoRes.ok, true);
    assert.equal(demoRes.mode, 'demo_isolated_memory');

    const testRes = resolveRuntimePaymentStore({
      env: { NODE_ENV: 'test' },
      allowMemoryForIsolatedTest: true,
    });
    assert.equal(testRes.ok, true);
    assert.equal(testRes.mode, 'test_isolated_memory');
  });

  it('ignores PAYMENT_DB_VERIFIED=true alone and verifies via real read probe', async () => {
    clearLastProbeCacheForTesting();
    const noCredProbe = await probePaymentRepositoryHealth({
      env: { PAYMENT_DB_VERIFIED: 'true' },
    });
    assert.equal(noCredProbe.ok, false);
    assert.equal(noCredProbe.status, 'NOT_CONFIGURED');

    const saJson = makeEphemeralServiceAccount();
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'probe_tok', expires_in: 3600 }), { status: 200 });
      }
      if (url.includes('__health_probe_nonexistent__')) {
        return new Response('{}', { status: 404 });
      }
      return new Response('{}', { status: 500 });
    };

    clearFirestoreTokenCacheForTesting();
    const okProbe = await probePaymentRepositoryHealth({
      env: {
        FIREBASE_PROJECT_ID: 'example-project',
        FIRESTORE_DATABASE_ID: '(default)',
        FIREBASE_SERVICE_ACCOUNT_KEY: saJson,
      },
      fetchImpl: mockFetch,
    });
    assert.equal(okProbe.ok, true);
    assert.equal(okProbe.status, 'VERIFIED');
    assert.equal(okProbe.kind, 'firestore_rest');
  });
});

describe('V4.7.0 — Firestore Transaction Contention Retry & Precondition Guard', () => {
  it('retries transient 409 commit conflicts and succeeds atomically on attempt 2', async () => {
    let commitAttempts = 0;
    const now = Date.now();
    const mockOrder = makeOrder('ord_tx_1', 7001, 'u_1', now, 'pending');

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith(':beginTransaction')) {
        return new Response(JSON.stringify({ transaction: `tx_${commitAttempts + 1}` }), { status: 200 });
      }
      if (url.endsWith(':rollback')) {
        return new Response('{}', { status: 200 });
      }
      if (url.includes('/paymentOrders/ord_tx_1')) {
        return makeFsOrderResponse(mockOrder, '2026-12-26T00:00:00.000Z');
      }
      if (url.endsWith(':commit')) {
        commitAttempts += 1;
        const body = JSON.parse(String(init?.body || '{}')) as { writes?: Array<{ currentDocument?: { updateTime?: string } }> };
        assert.ok(
          body.writes?.some((w) => w.currentDocument?.updateTime === '2026-12-26T00:00:00.000Z'),
          'Expected optimistic concurrency updateTime precondition on order write',
        );
        if (commitAttempts === 1) {
          return new Response('ABORTED contention', { status: 409 });
        }
        return new Response(JSON.stringify({ writeResults: [] }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    };

    const repo = new FirestorePaymentRepository({
      projectId: 'example-project',
      databaseId: '(default)',
      getAccessToken: async () => 'tok',
      fetchImpl: mockFetch,
      durableVerified: true,
    });

    const result = await repo.commitPaymentActivationAtomic({
      order: { ...mockOrder, status: 'paid', paidAtMs: now + 5000 },
      event: {
        eventKey: 'payos:7001:TX_REF_7001',
        provider: 'payos',
        orderCode: 7001,
        orderId: mockOrder.orderId,
        providerTxRef: 'TX_REF_7001',
        amountVnd: 199000,
        currency: 'VND',
        status: 'processing',
        attempts: 1,
        receivedAtMs: now + 5000,
      },
      txRef: {
        txRef: 'TX_REF_7001',
        provider: 'payos',
        orderId: mockOrder.orderId,
        orderCode: 7001,
        amountVnd: 199000,
        claimedAtMs: now + 5000,
      },
      entitlement: {
        ownerUid: mockOrder.ownerUid,
        planId: 'pro',
        status: 'active',
        billingCycle: 'monthly',
        seats: 1,
        periodStartMs: now + 5000,
        expiresAtMs: now + 30 * 86_400_000,
        retentionMode: 'full_access',
        lastOrderId: mockOrder.orderId,
        lastEventKey: 'payos:7001:TX_REF_7001',
        updatedAtMs: now + 5000,
      },
      history: {
        historyId: 'hist_1',
        ownerUid: mockOrder.ownerUid,
        orderId: mockOrder.orderId,
        fromStatus: 'trialing',
        toStatus: 'active',
        toPlanId: 'pro',
        reason: 'UNIT_TEST',
        actorUid: 'system',
        occurredAtMs: now + 5000,
      },
      audits: [
        {
          logId: 'aud_1',
          action: 'ENTITLEMENT_ACTIVATED',
          orderId: mockOrder.orderId,
          orderCode: 7001,
          actorUid: 'system',
          reason: 'UNIT_TEST',
          createdAtMs: now + 5000,
        },
      ],
    });
    assert.equal(result.ok, true);
    assert.equal(commitAttempts, 2);
  });

  it('rejects concurrent activation if order is already paid inside transaction', async () => {
    const now = Date.now();
    const mockOrder = makeOrder('ord_tx_paid', 7002, 'u_2', now, 'paid');

    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith(':beginTransaction')) return new Response(JSON.stringify({ transaction: 'tx_dup' }), { status: 200 });
      if (url.endsWith(':rollback')) return new Response('{}', { status: 200 });
      if (url.includes('/paymentOrders/ord_tx_paid')) {
        return makeFsOrderResponse(mockOrder, '2026-12-26T00:01:00.000Z');
      }
      return new Response('{}', { status: 404 });
    };

    const repo = new FirestorePaymentRepository({
      projectId: 'example-project',
      databaseId: '(default)',
      getAccessToken: async () => 'tok',
      fetchImpl: mockFetch,
      durableVerified: true,
    });

    const result = await repo.commitPaymentActivationAtomic({
      order: mockOrder,
      event: {
        eventKey: 'payos:7002:TX_REF_7002',
        provider: 'payos',
        orderCode: 7002,
        orderId: mockOrder.orderId,
        providerTxRef: 'TX_REF_7002',
        amountVnd: 199000,
        currency: 'VND',
        status: 'processing',
        attempts: 1,
        receivedAtMs: now + 5000,
      },
      txRef: {
        txRef: 'TX_REF_7002',
        provider: 'payos',
        orderId: mockOrder.orderId,
        orderCode: 7002,
        amountVnd: 199000,
        claimedAtMs: now + 5000,
      },
      entitlement: {
        ownerUid: mockOrder.ownerUid,
        planId: 'pro',
        status: 'active',
        billingCycle: 'monthly',
        seats: 1,
        periodStartMs: now + 5000,
        expiresAtMs: now + 30 * 86_400_000,
        retentionMode: 'full_access',
        lastOrderId: mockOrder.orderId,
        lastEventKey: 'payos:7002:TX_REF_7002',
        updatedAtMs: now + 5000,
      },
      history: {
        historyId: 'hist_2',
        ownerUid: mockOrder.ownerUid,
        orderId: mockOrder.orderId,
        fromStatus: 'trialing',
        toStatus: 'active',
        toPlanId: 'pro',
        reason: 'CONCURRENT_TEST',
        actorUid: 'system',
        occurredAtMs: now + 5000,
      },
      audits: [
        {
          logId: 'aud_2',
          action: 'ENTITLEMENT_ACTIVATED',
          orderId: mockOrder.orderId,
          orderCode: 7002,
          actorUid: 'system',
          reason: 'CONCURRENT_TEST',
          createdAtMs: now + 5000,
        },
      ],
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, 'ORDER_NOT_PENDING');
  });
});

describe('V4.7.0 — Multi-Tenant Organization Billing RBAC', () => {
  it('enforces strict role separation across owner, finance_manager, editor, suspended, and outsider', async () => {
    const dir = new InMemoryOrgDirectoryRepository();
    dir.seed({ orgId: 'org_a', uid: 'u_owner', role: 'owner', status: 'active', updatedAtMs: 1 });
    dir.seed({ orgId: 'org_a', uid: 'u_fin', role: 'finance_manager', status: 'active', updatedAtMs: 1 });
    dir.seed({ orgId: 'org_a', uid: 'u_edit', role: 'editor', status: 'active', updatedAtMs: 1 });
    dir.seed({ orgId: 'org_a', uid: 'u_susp', role: 'admin', status: 'suspended', updatedAtMs: 1 });

    assert.equal((await authorizeOrgBillingAction({ orgId: 'org_a', actorUid: 'u_owner', action: 'org_checkout', directory: dir })).allowed, true);
    assert.equal((await authorizeOrgBillingAction({ orgId: 'org_a', actorUid: 'u_fin', action: 'org_refund', directory: dir })).allowed, true);
    assert.equal((await authorizeOrgBillingAction({ orgId: 'org_a', actorUid: 'u_fin', action: 'org_manage', directory: dir })).allowed, false);

    const editRes = await authorizeOrgBillingAction({ orgId: 'org_a', actorUid: 'u_edit', action: 'org_checkout', directory: dir });
    assert.equal(editRes.allowed, false);
    assert.equal(editRes.reason, 'INSUFFICIENT_ROLE');

    const suspRes = await authorizeOrgBillingAction({ orgId: 'org_a', actorUid: 'u_susp', action: 'org_checkout', directory: dir });
    assert.equal(suspRes.allowed, false);
    assert.equal(suspRes.reason, 'MEMBER_SUSPENDED');

    const outsiderRes = await authorizeOrgBillingAction({ orgId: 'org_a', actorUid: 'u_stranger', action: 'org_checkout', directory: dir });
    assert.equal(outsiderRes.allowed, false);
    assert.equal(outsiderRes.reason, 'NOT_A_MEMBER');

    const resolved = await resolveAuthorizedOrgIdsForUser('demo_user_owner', defaultDemoOrgDirectory);
    assert.deepEqual(resolved, ['demo_org_vina']);
  });
});

describe('V4.7.0 — Demo Workspace CRUD, i18n Parity, Org AI Policy & 6-State Status', () => {
  it('supports full DemoWorkspaceStore CRUD, Vietnamese search, and authorized reset', () => {
    const store = new DemoWorkspaceStore();
    const initialCount = store.snapshot().documents.length;

    const created = store.createDocument({
      type: 'word',
      title: '[DEMO] Kế hoạch quý IV',
      folder: 'Điều hành',
      ownerUid: 'demo_user_owner',
    });
    assert.equal(store.snapshot().documents.length, initialCount + 1);

    const updated = store.updateDocument(created.id, { title: '[DEMO] Kế hoạch quý IV (Cập nhật)' });
    assert.equal(updated?.title, '[DEMO] Kế hoạch quý IV (Cập nhật)');

    const found = store.searchDocuments('quý iv', 'word');
    assert.equal(found.some((d) => d.id === created.id), true);

    assert.equal(store.deleteDocument(created.id), true);
    assert.equal(store.snapshot().documents.length, initialCount);

    store.createDocument({ type: 'pdf', title: '[DEMO] Tạm thời', ownerUid: 'demo_user_owner' });
    const afterReset = store.reset('demo_user_owner');
    assert.equal(afterReset.documents.length, initialCount);
    assert.equal(afterReset.sampleAuditEvents[0].action, 'DEMO_RESET');
  });

  it('maintains 100% VI/EN translation parity with zero empty values', () => {
    const report = findMissingTranslations();
    assert.deepEqual(report.missingInEn, []);
    assert.deepEqual(report.missingInVi, []);
    assert.deepEqual(report.emptyValues, []);
  });

  it('enforces organization AI policy (disabled, budget exceeded, role restriction, consent)', () => {
    const consent = {
      uid: 'u1',
      orgId: 'org_a',
      acceptedCloudAiProcessing: true,
      acceptedAtMs: Date.now(),
      policyVersion: 'v4.7',
      retentionDays: 30,
    };

    assert.equal(
      canSendDocumentToCloudAi(consent, true, {
        orgId: 'org_a',
        aiEnabled: false,
        monthlyBudgetUsd: 50,
        usedBudgetUsd: 0,
        maxRetentionDays: 30,
        allowedRoles: ['owner'],
      }, 'owner').reason,
      'ORG_AI_DISABLED',
    );

    assert.equal(
      canSendDocumentToCloudAi(consent, true, {
        orgId: 'org_a',
        aiEnabled: true,
        monthlyBudgetUsd: 10,
        usedBudgetUsd: 10,
        maxRetentionDays: 30,
        allowedRoles: ['owner'],
      }, 'owner').reason,
      'ORG_BUDGET_EXCEEDED',
    );

    assert.equal(
      canSendDocumentToCloudAi(consent, true, {
        orgId: 'org_a',
        aiEnabled: true,
        monthlyBudgetUsd: 50,
        usedBudgetUsd: 5,
        maxRetentionDays: 30,
        allowedRoles: ['owner', 'admin'],
      }, 'editor').reason,
      'ROLE_NOT_ALLOWED',
    );

    assert.equal(
      canSendDocumentToCloudAi({ ...consent, acceptedCloudAiProcessing: false }, true).reason,
      'CONSENT_REQUIRED',
    );
  });

  it('never maps env configuration alone to VERIFIED in 6-state AdminServiceStatus', () => {
    assert.equal(mapReadinessToAdminStatus('NOT_CONFIGURED'), 'NOT_CONFIGURED');
    assert.equal(mapReadinessToAdminStatus('CONFIGURED'), 'CONFIGURED');
    assert.equal(mapReadinessToAdminStatus('CONNECTION_VERIFIED', { runtimeProbeVerified: false }), 'CONFIGURED');
    assert.equal(mapReadinessToAdminStatus('CONNECTION_VERIFIED', { runtimeProbeVerified: true }), 'VERIFIED');
    assert.equal(mapReadinessToAdminStatus('INTEGRATION_VERIFIED', { runtimeProbeVerified: true }), 'VERIFIED');
    assert.equal(mapReadinessToAdminStatus('LIVE_ENABLED', { runtimeProbeVerified: true }), 'ACTIVE');
    assert.equal(mapReadinessToAdminStatus('LIVE_LOCKED'), 'DISABLED');
    assert.equal(mapReadinessToAdminStatus('DEGRADED'), 'UNAVAILABLE');
    assert.equal(mapReadinessToAdminStatus('ERROR'), 'UNAVAILABLE');
  });
});

describe('V4.7.0 — Dispatched Routes Security, Serverless Budget & Secret Hygiene', () => {
  it('protects /api/payments/refund and /api/admin/health-probe with 401 when unauthenticated', async () => {
    const refundRes = await dispatchApiRoute(
      new Request('http://localhost:3000/api/payments/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: 'ord_1', reason: 'test' }),
      }),
      'payments/refund',
    );
    assert.equal(refundRes.status, 401);

    const probeRes = await dispatchApiRoute(
      new Request('http://localhost:3000/api/admin/health-probe', { method: 'GET' }),
      'admin/health-probe',
    );
    assert.equal(probeRes.status, 401);
  });

  it('blocks /api/demo/reset outside DEMO_MODE', async () => {
    const prevDemo = process.env.DEMO_MODE;
    const prevViteDemo = process.env.VITE_DEMO_MODE;
    delete process.env.DEMO_MODE;
    delete process.env.VITE_DEMO_MODE;
    try {
      const res = await dispatchApiRoute(
        new Request('http://localhost:3000/api/demo/reset', { method: 'POST' }),
        'demo/reset',
      );
      assert.equal(res.status, 403);
    } finally {
      if (prevDemo !== undefined) process.env.DEMO_MODE = prevDemo;
      if (prevViteDemo !== undefined) process.env.VITE_DEMO_MODE = prevViteDemo;
    }
  });

  it('preserves exact 12/12 Vercel serverless function budget and zero VITE_ secret references', () => {
    const apiRoot = path.resolve(process.cwd(), 'api');
    const files: string[] = [];
    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === '_lib') continue;
          walk(full);
        } else if (entry.name.endsWith('.ts')) {
          files.push(path.relative(apiRoot, full));
        }
      }
    }
    walk(apiRoot);
    assert.equal(files.length, 12, `Expected 12 serverless functions, found ${files.length}: ${files.join(', ')}`);

    const badViteMatches: string[] = [];
    function scanCode(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanCode(full);
        } else if (/\.(ts|tsx|mjs)$/.test(entry.name)) {
          const text = fs.readFileSync(full, 'utf8');
          if (/(?:process\.env\.|import\.meta\.env\.)VITE_(?:GEMINI_API_KEY|SERVICE_ACCOUNT|PAYOS_|RESEND_API_KEY|SECRET)/.test(text)) {
            badViteMatches.push(path.relative(process.cwd(), full));
          }
        }
      }
    }
    scanCode(path.resolve(process.cwd(), 'api'));
    scanCode(path.resolve(process.cwd(), 'src'));
    assert.deepEqual(badViteMatches, []);
  });
});
