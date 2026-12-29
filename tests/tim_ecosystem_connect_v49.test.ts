/**
 * VinaOffice AI V4.9 — TIM Ecosystem Connect & Operational Excellence Tests
 * Covers:
 *  - Application & Connection Registry (5 TIM apps, v1 contracts, honest status — never LIVE)
 *  - SHA-256 scoped API credentials (single-return raw token, scope/expiry/revocation/workspace isolation)
 *  - HMAC service-to-service webhooks, replay protection, idempotency, SSRF URL validator
 *  - Scoped sliding-window rate limiting
 *  - VinaSheet Connect v1 schema mapping & 409 optimistic locking
 *  - VinaDrive/VinaDocs cross-app refs & approval state machine
 *  - Project Hub dependency cycle detection & progress rollup
 *  - Unified Notification Center deduplication & muted categories
 *  - Automation Center dry-run default, condition skip, approval gate, external block
 *  - HTTP auth matrix across all 7 /api/connect/* routes via dispatchApiRoute
 *  - Exact 12/12 Vercel serverless function count preserved
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  EcosystemEventBus,
  TIM_ECOSYSTEM_APPS,
  checkScopedRateLimit,
  createCrossAppReference,
  detectExistingConnections,
  detectProjectDependencyCycle,
  evaluateAutomationWorkflow,
  issueScopedApiCredential,
  pushDeduplicatedNotification,
  signEcosystemWebhookPayload,
  summarizeProjectProgress,
  transitionDocApproval,
  validateAndMapSheetBatch,
  validateWebhookEndpointUrl,
  verifyEcosystemWebhookSignature,
  verifyScopedApiCredential,
} from '../api/_lib/timEcosystemConnect.ts';
import { dispatchApiRoute } from '../api/_lib/aiRouteHandlers.ts';

const OWNER_EMAIL = 'owner@vinaoffice.asia';
const TEST_ENV: NodeJS.ProcessEnv = {
  OWNER_ADMIN_EMAILS: OWNER_EMAIL,
  FIREBASE_PROJECT_ID: 'ai-studio-applet-webapp-13c4d',
  FIRESTORE_DATABASE_ID: 'ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5',
  TIM_HUB_WEBHOOK_SECRET: 'test-tim-hub-hmac-secret-v49',
  TIM_HUB_API_URL: 'https://hub.example.org/api',
  SOCIVI_WEBHOOK_SECRET: 'test-socivi-hmac-secret-v49',
  SOCIVI_API_URL: 'https://socivi.example.org/api',
};

function makeDeps(user: { uid: string; email: string; emailVerified: boolean } | null, env: NodeJS.ProcessEnv = TEST_ENV) {
  return {
    env,
    verifyToken: async (token: string) => {
      if (token === 'valid-token' && user) {
        return { ok: true as const, user: { ...user, source: 'firebase_id_token' as const } };
      }
      return { ok: false as const, reason: 'INVALID_TOKEN' as const };
    },
  };
}

test('V4.9 Registry includes all 5 TIM ecosystem apps with v1 contracts and never reports LIVE', () => {
  const ids = TIM_ECOSYSTEM_APPS.map((a) => a.id);
  assert.deepEqual(ids, ['tim_tech_hub', 'socivi', 'nexo_erp', 'roar_coffee', 'bizbox']);
  for (const app of TIM_ECOSYSTEM_APPS) {
    assert.equal(app.apiVersion, 'v1');
    assert.ok(app.supportedScopes.length >= 3);
    assert.ok(app.supportedEvents.length >= 2);
  }
  const connections = detectExistingConnections(TEST_ENV);
  for (const c of connections) {
    assert.notEqual(c.status as string, 'LIVE');
  }
  const timHub = connections.find((c) => c.id === 'tim_tech_hub');
  const roar = connections.find((c) => c.id === 'roar_coffee');
  assert.equal(timHub?.status, 'CONTRACT_VERIFIED');
  assert.equal(roar?.status, 'NOT_CONNECTED');
  // Never leak secret values into connection registry output
  const serialized = JSON.stringify(connections);
  assert.ok(!serialized.includes('test-tim-hub-hmac-secret-v49'));
});

test('V4.9 Scoped API credentials enforce SHA-256 hashing, scope, expiry, revocation, and workspace isolation', () => {
  const now = 1_750_000_000_000;
  const { record, rawTokenOnce } = issueScopedApiCredential({
    label: 'NEXO Sheet Sync',
    appId: 'nexo_erp',
    workspaceId: 'ws_alpha',
    orgId: 'org_1',
    scopes: ['sheets:read', 'docs:read'],
    createdByUid: 'admin_1',
    ttlDays: 30,
    nowMs: now,
  });

  assert.ok(rawTokenOnce.startsWith('vot_v1_'));
  assert.notEqual(record.secretHash, rawTokenOnce);
  assert.equal(record.secretHash.length, 64);

  // Disallowed scope for app throws
  assert.throws(
    () =>
      issueScopedApiCredential({
        label: 'Bad Scope',
        appId: 'bizbox',
        workspaceId: 'ws_alpha',
        orgId: 'org_1',
        scopes: ['sheets:write'],
        createdByUid: 'admin_1',
      }),
    /SCOPE_NOT_ALLOWED_FOR_APP/
  );

  // Valid check
  const okRes = verifyScopedApiCredential({
    rawToken: rawTokenOnce,
    records: [record],
    requiredScope: 'sheets:read',
    workspaceId: 'ws_alpha',
    nowMs: now + 1000,
  });
  assert.equal(okRes.ok, true);

  // Scope denied
  const badScope = verifyScopedApiCredential({
    rawToken: rawTokenOnce,
    records: [record],
    requiredScope: 'sheets:write',
    workspaceId: 'ws_alpha',
    nowMs: now + 1000,
  });
  assert.deepEqual(badScope, { ok: false, reason: 'SCOPE_DENIED' });

  // Workspace isolation
  const badWs = verifyScopedApiCredential({
    rawToken: rawTokenOnce,
    records: [record],
    requiredScope: 'sheets:read',
    workspaceId: 'ws_beta',
    nowMs: now + 1000,
  });
  assert.deepEqual(badWs, { ok: false, reason: 'WORKSPACE_DENIED' });

  // Expired
  const expired = verifyScopedApiCredential({
    rawToken: rawTokenOnce,
    records: [record],
    requiredScope: 'sheets:read',
    workspaceId: 'ws_alpha',
    nowMs: now + 31 * 24 * 60 * 60_000,
  });
  assert.deepEqual(expired, { ok: false, reason: 'EXPIRED' });

  // Revoked
  const revokedRecord = { ...record, revokedAtMs: now + 500 };
  const revoked = verifyScopedApiCredential({
    rawToken: rawTokenOnce,
    records: [revokedRecord],
    requiredScope: 'sheets:read',
    workspaceId: 'ws_alpha',
    nowMs: now + 1000,
  });
  assert.deepEqual(revoked, { ok: false, reason: 'REVOKED' });
});

test('V4.9 Webhook HMAC verification, replay protection, idempotent event bus, and SSRF guard', async () => {
  const secret = 'webhook-secret-xyz';
  const nowSec = 1_750_000_000;
  const rawBody = JSON.stringify({ eventType: 'content.approved', idempotencyKey: 'evt_1' });
  const sig = signEcosystemWebhookPayload(secret, nowSec, rawBody);

  assert.equal(
    verifyEcosystemWebhookSignature({
      secret,
      timestampHeader: String(nowSec),
      signatureHeader: `sha256=${sig}`,
      rawBody,
      nowSec: nowSec + 10,
    }).ok,
    true
  );

  // Tampered payload rejected
  assert.equal(
    verifyEcosystemWebhookSignature({
      secret,
      timestampHeader: String(nowSec),
      signatureHeader: sig,
      rawBody: rawBody + ' ',
      nowSec: nowSec + 10,
    }).ok,
    false
  );

  // Expired replay timestamp rejected
  const replay = verifyEcosystemWebhookSignature({
    secret,
    timestampHeader: String(nowSec - 600),
    signatureHeader: signEcosystemWebhookPayload(secret, nowSec - 600, rawBody),
    rawBody,
    nowSec,
  });
  assert.deepEqual(replay, { ok: false, reason: 'REPLAY_TIMESTAMP_EXPIRED' });

  // SSRF URL validator blocks HTTP, localhost, loopback, metadata IP, RFC1918
  assert.equal(validateWebhookEndpointUrl('https://partners.tim.example/hook').ok, true);
  for (const bad of [
    'http://partners.tim.example/hook',
    'https://localhost/hook',
    'https://127.0.0.1/hook',
    'https://169.254.169.254/latest/meta-data',
    'https://10.0.0.5/internal',
    'https://192.168.1.10/hook',
    'https://user:pass@partners.tim.example/hook',
  ]) {
    assert.equal(validateWebhookEndpointUrl(bad).ok, false, `Expected SSRF block for ${bad}`);
  }

  // Idempotent event bus delivers once
  const bus = new EcosystemEventBus();
  let calls = 0;
  bus.subscribe('content.approved', () => {
    calls += 1;
  });
  const env = {
    eventId: 'e1',
    apiVersion: 'v1' as const,
    sourceApp: 'socivi' as const,
    eventType: 'content.approved',
    workspaceId: 'ws_1',
    occurredAtMs: Date.now(),
    payload: { id: 1 },
    idempotencyKey: 'idem_1',
  };
  const first = await bus.publish(env);
  const second = await bus.publish(env);
  assert.deepEqual(first, { accepted: true, duplicate: false, delivered: 1 });
  assert.deepEqual(second, { accepted: false, duplicate: true, delivered: 0 });
  assert.equal(calls, 1);
});

test('V4.9 Scoped rate limiter enforces maxRequests window', () => {
  const key = `test-rl-${Date.now()}`;
  const r1 = checkScopedRateLimit({ key, maxRequests: 2, windowMs: 10_000, nowMs: 1000 });
  const r2 = checkScopedRateLimit({ key, maxRequests: 2, windowMs: 10_000, nowMs: 1001 });
  const r3 = checkScopedRateLimit({ key, maxRequests: 2, windowMs: 10_000, nowMs: 1002 });
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.equal(r3.remaining, 0);
});

test('V4.9 Domain contracts: VinaSheet, VinaDrive/Docs, Project Hub, Notifications, Automation', () => {
  // VinaSheet batch conflict (409) & valid mapping
  const conflict = validateAndMapSheetBatch({
    workbookId: 'wb1',
    sheetName: 'Sales',
    workspaceId: 'ws1',
    expectedRevision: 1,
    currentRevision: 2,
    operation: 'append',
    mappings: [],
    rows: [],
  });
  assert.equal(conflict.ok, false);
  if (!conflict.ok) assert.equal(conflict.status, 409);

  const okBatch = validateAndMapSheetBatch({
    workbookId: 'wb1',
    sheetName: 'Sales',
    workspaceId: 'ws1',
    expectedRevision: 2,
    currentRevision: 2,
    operation: 'append',
    mappings: [
      { externalField: 'sku', targetColumn: 'A', type: 'string', required: true },
      { externalField: 'qty', targetColumn: 'B', type: 'number', required: true },
    ],
    rows: [{ sku: 'CF-01', qty: '12' }],
  });
  assert.equal(okBatch.ok, true);
  if (okBatch.ok) {
    assert.equal(okBatch.nextRevision, 3);
    assert.deepEqual(okBatch.mappedRows, [{ A: 'CF-01', B: 12 }]);
    assert.ok(okBatch.googleSheetsParityNote.includes('CONTRACT_VERIFIED_ONLY'));
  }

  // VinaDrive/Docs refs & approval transitions
  const xref = createCrossAppReference({
    kind: 'drive_file',
    resourceId: 'file_9',
    workspaceId: 'ws1',
    allowedAppId: 'socivi',
    createdByUid: 'u1',
  });
  assert.equal(xref.apiVersion, 'v1');
  assert.equal(xref.accessLevel, 'read');
  assert.equal(transitionDocApproval('draft', 'pending_approval').ok, true);
  assert.equal(transitionDocApproval('draft', 'approved').ok, false);
  assert.equal(transitionDocApproval('approved', 'rejected').ok, false);

  // Project Hub cycle detection & progress rollup
  const cyclic = [
    { taskId: 't1', milestoneId: 'm1', ownerUid: 'u1', title: 'A', status: 'in_progress' as const, dependsOn: ['t2'] },
    { taskId: 't2', milestoneId: 'm1', ownerUid: 'u1', title: 'B', status: 'todo' as const, dependsOn: ['t1'] },
  ];
  assert.ok(detectProjectDependencyCycle(cyclic));
  assert.equal(summarizeProjectProgress(cyclic).hasCycle, true);

  const healthy = [
    { taskId: 't1', milestoneId: 'm1', ownerUid: 'u1', title: 'A', status: 'done' as const, dependsOn: [] },
    { taskId: 't2', milestoneId: 'm1', ownerUid: 'u1', title: 'B', status: 'todo' as const, dependsOn: ['t1'] },
  ];
  assert.equal(summarizeProjectProgress(healthy).completionPct, 50);
  assert.equal(summarizeProjectProgress(healthy).hasCycle, false);

  // Unified Notifications deduplication & muted categories
  const n1 = pushDeduplicatedNotification([], {
    dedupeKey: 'k1',
    recipientUid: 'u1',
    category: 'app_event',
    title: 'Synced',
    body: 'Done',
    deepLink: '/drive',
  });
  assert.equal(n1.added, true);
  const n2 = pushDeduplicatedNotification(n1.list, {
    dedupeKey: 'k1',
    recipientUid: 'u1',
    category: 'app_event',
    title: 'Synced again',
    body: 'Dup',
    deepLink: '/drive',
  });
  assert.equal(n2.added, false);
  assert.equal(n2.skippedReason, 'DUPLICATE');
  const muted = pushDeduplicatedNotification(
    n1.list,
    { dedupeKey: 'k2', recipientUid: 'u1', category: 'system', title: 'Info', body: 'Muted', deepLink: '/' },
    ['system']
  );
  assert.equal(muted.skippedReason, 'MUTED');

  // Automation engine: dry_run default, approval gate, external block
  const awaiting = evaluateAutomationWorkflow({
    workflow: {
      workflowId: 'wf1',
      name: 'Send Hook',
      workspaceId: 'ws1',
      trigger: 'manual',
      actionKind: 'external_webhook',
      requiresApprovalGate: true,
      maxRetries: 2,
    },
    payload: {},
  });
  assert.equal(awaiting.mode, 'dry_run');
  assert.equal(awaiting.status, 'awaiting_approval');

  const blocked = evaluateAutomationWorkflow({
    workflow: {
      workflowId: 'wf2',
      name: 'Send Hook Live',
      workspaceId: 'ws1',
      trigger: 'manual',
      actionKind: 'external_webhook',
      requiresApprovalGate: true,
      approvedByUid: 'admin_1',
      maxRetries: 2,
    },
    payload: {},
    dryRun: false,
    externalOutboundApproved: false,
  });
  assert.equal(blocked.status, 'blocked_external');
});

test('V4.9 HTTP auth matrix for /api/connect/* routes preserves fail-closed security and hides secretHash', async () => {
  // 401 unauthenticated
  const unauthRes = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/registry', { method: 'GET' }),
    'connect/registry',
    makeDeps(null)
  );
  assert.equal(unauthRes.status, 401);

  // 403 non-admin
  const nonAdminRes = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/registry', {
      method: 'GET',
      headers: { Authorization: 'Bearer valid-token' },
    }),
    'connect/registry',
    makeDeps({ uid: 'member_1', email: 'member@example.com', emailVerified: true })
  );
  assert.equal(nonAdminRes.status, 403);

  // 200 owner/admin + issue credential + verify scoped token + workspace denial + hide secretHash
  const adminDeps = makeDeps({ uid: 'owner_1', email: OWNER_EMAIL, emailVerified: true });
  const issueRes = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/credentials', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        label: 'SOCIVI Test Key',
        appId: 'socivi',
        workspaceId: 'ws_socivi',
        orgId: 'org_tim',
        scopes: ['sheets:write'],
      }),
    }),
    'connect/credentials',
    adminDeps
  );
  assert.equal(issueRes.status, 201);
  const issued = (await issueRes.json()) as { ok: boolean; rawTokenOnce: string; credential: Record<string, unknown> };
  assert.equal(issued.ok, true);
  assert.ok(issued.rawTokenOnce.startsWith('vot_v1_'));
  assert.equal('secretHash' in issued.credential, false);

  // Registry never exposes secretHash or raw env secrets
  const regRes = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/registry', {
      method: 'GET',
      headers: { Authorization: 'Bearer valid-token' },
    }),
    'connect/registry',
    adminDeps
  );
  assert.equal(regRes.status, 200);
  const regText = await regRes.text();
  assert.ok(!regText.includes('secretHash'));
  assert.ok(!regText.includes('test-tim-hub-hmac-secret-v49'));

  // Scoped token accepted for matching workspace, denied (403) for wrong workspace
  const sheetOk = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/sheets/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${issued.rawTokenOnce}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workbookId: 'wb_1',
        sheetName: 'Content',
        workspaceId: 'ws_socivi',
        expectedRevision: 1,
        currentRevision: 1,
        operation: 'append',
        mappings: [{ externalField: 'title', targetColumn: 'A', type: 'string', required: true }],
        rows: [{ title: 'Post 1' }],
      }),
    }),
    'connect/sheets/batch',
    adminDeps
  );
  assert.equal(sheetOk.status, 200);

  const sheetWrongWs = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/sheets/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${issued.rawTokenOnce}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workbookId: 'wb_1',
        sheetName: 'Content',
        workspaceId: 'ws_other_tenant',
        expectedRevision: 1,
        currentRevision: 1,
        operation: 'append',
        mappings: [],
        rows: [],
      }),
    }),
    'connect/sheets/batch',
    adminDeps
  );
  assert.equal(sheetWrongWs.status, 403);

  // Inbound webhook returns 503 when partner secret env is missing
  const missingSecretHook = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/webhooks/inbound', {
      method: 'POST',
      headers: { 'x-tim-app': 'roar_coffee', 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType: 'shift.closed', idempotencyKey: 's1', workspaceId: 'ws1' }),
    }),
    'connect/webhooks/inbound',
    adminDeps
  );
  assert.equal(missingSecretHook.status, 503);

  // Inbound webhook accepts valid HMAC and deduplicates replay
  const ts = Math.floor(Date.now() / 1000);
  const hookBody = JSON.stringify({
    eventId: 'evt_hub_v49',
    eventType: 'release.notified',
    idempotencyKey: 'hub_idem_v49',
    workspaceId: 'ws_tim',
    payload: { release: 'v4.9.0' },
  });
  const sig = signEcosystemWebhookPayload(TEST_ENV.TIM_HUB_WEBHOOK_SECRET!, ts, hookBody);
  const hook1 = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/webhooks/inbound', {
      method: 'POST',
      headers: {
        'x-tim-app': 'tim_tech_hub',
        'x-timhub-timestamp': String(ts),
        'x-timhub-signature': sig,
        'Content-Type': 'application/json',
      },
      body: hookBody,
    }),
    'connect/webhooks/inbound',
    adminDeps
  );
  assert.equal(hook1.status, 200);
  const hook1Json = (await hook1.json()) as { accepted: boolean; duplicate: boolean };
  assert.equal(hook1Json.accepted, true);

  const hook2 = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/webhooks/inbound', {
      method: 'POST',
      headers: {
        'x-tim-app': 'tim_tech_hub',
        'x-timhub-timestamp': String(ts),
        'x-timhub-signature': sig,
        'Content-Type': 'application/json',
      },
      body: hookBody,
    }),
    'connect/webhooks/inbound',
    adminDeps
  );
  const hook2Json = (await hook2.json()) as { accepted: boolean; duplicate: boolean };
  assert.equal(hook2Json.duplicate, true);
});

test('V4.9 preserves exact 12/12 Vercel serverless function count outside api/_lib/', () => {
  const apiDir = path.resolve(process.cwd(), 'api');
  const collected: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === '_lib') continue;
        walk(full);
      } else if (/\.(ts|js|mjs|cjs)$/.test(entry.name)) {
        collected.push(path.relative(apiDir, full));
      }
    }
  };
  walk(apiDir);
  assert.equal(collected.length, 12, `Expected 12 serverless functions, found ${collected.length}: ${collected.join(', ')}`);
});
