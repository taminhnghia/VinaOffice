import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  ALL_AI_ROUTE_DEFINITIONS,
  DISPATCHED_AI_ROUTE_MAP,
  dispatchApiRoute,
} from '../api/_lib/aiRouteHandlers.ts';
import {
  computeErpRetryBackoffMs,
  enqueueIdempotentErpEvent,
  getNexoErpStatus,
  mapNexoRoleToVinaRole,
  signNexoWebhookPayload,
  verifyNexoWebhookSignature,
} from '../api/_lib/nexoErpGateway.ts';
import {
  abortResumableSession,
  appendFileVersion,
  appendResumableChunk,
  computeSha256Hex,
  createResumableSession,
  createSignedStorageToken,
  finalizeResumableSession,
  moveFileToTrash,
  restoreFileFromTrash,
  verifySignedStorageToken,
} from '../api/_lib/storageAdapter.ts';
import {
  authFetch,
  mapHttpStatusToErrorCode,
  setAuthTokenProvider,
} from '../src/services/authApiClient.ts';
import {
  buildCustomerToContractWorkflow,
  buildMeetingToActionWorkflow,
  getAuthorizedBacklinks,
  type WorkObjectRef,
} from '../src/services/connectedObjectsService.ts';
import {
  deleteLocalDriveFile,
  getLocalDriveFile,
  getLocalDriveUsageBytes,
  saveLocalDriveFile,
  trashLocalDriveFile,
} from '../src/services/localIndexedDbStorage.ts';
import {
  canConsumeAiCredits,
  canPurchaseMarketplaceTemplate,
  evaluateAffiliateCommission,
  evaluateSubscriptionAccess,
  PLAN_ENTITLEMENTS,
} from '../src/services/subscriptionService.ts';
import {
  TEMPLATE_CATEGORIES,
  VIETNAMESE_TEMPLATE_HUB_CATALOG,
} from '../src/services/templateHubService.ts';
import { getAllRegisteredTools } from '../src/services/toolRegistry.ts';
import {
  confirmAndApplyProposal,
  createCopilotProposal,
  searchAuthorizedKnowledge,
  undoAppliedProposal,
  VINA_SUPERVISED_AGENTS,
} from '../src/services/vinaIntelligenceService.ts';
import {
  countUnreadNotifications,
  createShortLivedInvite,
  decideAccessRequest,
  filterByWorkspaceScope,
  hasWorkspacePermission,
  validateInviteRedemption,
} from '../src/services/workspaceService.ts';
import {
  applyPwaUpdateSafely,
  evaluateSafePwaUpdate,
  setUnsavedWorkFlag,
} from '../src/utils/safePwaUpdate.ts';

describe('V3.2-V4.0 authApiClient', () => {
  it('blocks unauthenticated calls when requireAuth=true and retries once on 401 with refreshed token', async () => {
    const originalFetch = globalThis.fetch;
    try {
      setAuthTokenProvider(async () => null);
      const blocked = await authFetch('https://example.invalid/api/ai/word', { requireAuth: true });
      assert.equal(blocked.status, 401);
      const blockedJson = (await blocked.json()) as { code?: string };
      assert.equal(blockedJson.code, 'UNAUTHORIZED');

      const seenAuthHeaders: string[] = [];
      setAuthTokenProvider(async (forceRefresh) => (forceRefresh ? 'tok_fresh' : 'tok_stale'));
      globalThis.fetch = async (_url, init) => {
        const auth = new Headers(init?.headers).get('Authorization') || '';
        seenAuthHeaders.push(auth);
        if (auth === 'Bearer tok_stale') return new Response('{}', { status: 401 });
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      };

      const okResp = await authFetch('https://example.invalid/api/ai/word', { method: 'POST', body: '{}' });
      assert.equal(okResp.status, 200);
      assert.deepEqual(seenAuthHeaders, ['Bearer tok_stale', 'Bearer tok_fresh']);
      assert.equal(mapHttpStatusToErrorCode(503), 'CONFIG_REQUIRED');
      assert.equal(mapHttpStatusToErrorCode(429), 'RATE_LIMITED');
    } finally {
      setAuthTokenProvider(null);
      globalThis.fetch = originalFetch;
    }
  });
});

describe('V3.2 API Route Parity & CORS Hardening', () => {
  it('registers all 35 AI routes (7 dedicated + 28 dispatched) with matching vercel.json rewrites and no wildcard CORS', () => {
    assert.equal(ALL_AI_ROUTE_DEFINITIONS.length, 35);
    assert.equal(DISPATCHED_AI_ROUTE_MAP.size, 28);

    const vercelRaw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
    assert.equal(vercelRaw.includes('"*"'), false, 'vercel.json must not contain wildcard Access-Control-Allow-Origin');

    const vercel = JSON.parse(vercelRaw) as { rewrites: Array<{ source: string; destination: string }> };
    const sources = new Set(vercel.rewrites.map((r) => r.source));
    for (const route of DISPATCHED_AI_ROUTE_MAP.keys()) {
      assert.equal(sources.has(`/api/${route}`), true, `Missing vercel.json rewrite for /api/${route}`);
    }
    for (const nonAi of ['/api/health', '/api/storage/status', '/api/storage/sign', '/api/meet/ice-config', '/api/social/upload-media', '/api/webhooks/nexo-erp']) {
      assert.equal(sources.has(nonAi), true, `Missing vercel.json rewrite for ${nonAi}`);
    }
  });

  it('returns honest local_fallback payloads and validates required fields without GEMINI_API_KEY', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const healthResp = await dispatchApiRoute(new Request('https://vinaoffice.asia/api/health'), 'health');
      assert.equal(healthResp.status, 200);
      const health = (await healthResp.json()) as { aiRoutesTotal: number; ok: boolean };
      assert.equal(health.ok, true);
      assert.equal(health.aiRoutesTotal, 35);

      const missingFieldResp = await dispatchApiRoute(
        new Request('https://vinaoffice.asia/api/ai/word', { method: 'POST', body: JSON.stringify({}) }),
        'ai/word'
      );
      assert.equal(missingFieldResp.status, 400);

      const nlResp = await dispatchApiRoute(
        new Request('https://vinaoffice.asia/api/ai/apex/nl2formula', {
          method: 'POST',
          body: JSON.stringify({ prompt: 'tính trung bình cột A' }),
        }),
        'ai/apex/nl2formula'
      );
      assert.equal(nlResp.status, 200);
      const nl = (await nlResp.json()) as { fallback: boolean; formula: string };
      assert.equal(nl.fallback, true);
      assert.equal(nl.formula, '=AVERAGE(A1:A10)');

      const auditResp = await dispatchApiRoute(
        new Request('https://vinaoffice.asia/api/ai/legal-contract-audit', {
          method: 'POST',
          body: JSON.stringify({ text: 'Điều khoản thanh toán trong 30 ngày.' }),
        }),
        'ai/legal-contract-audit'
      );
      const audit = (await auditResp.json()) as { fallback: boolean; missingClauses: string[] };
      assert.equal(audit.fallback, true);
      assert.equal(audit.missingClauses.length >= 3, true);
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });
});

describe('V3.2 VinaDrive Signed Access, Resumable Sessions, Versioning & Local Byte Storage', () => {
  it('enforces HMAC signed token verification, expiry, and refuses missing secret', () => {
    const missing = createSignedStorageToken({ key: 'users/u1/doc.pdf', actorUid: 'u1', scope: 'download' }, {});
    assert.equal(missing.ok, false);

    const env = { STORAGE_SIGNING_SECRET: 'test-secret-key-for-hmac-32chars' };
    const signed = createSignedStorageToken(
      { key: 'users/u1/doc.pdf', actorUid: 'u1', scope: 'download', ttlSec: 120 },
      env,
      1_000
    );
    assert.equal(signed.ok, true);
    if (!signed.ok) return;

    const ok = verifySignedStorageToken(signed.token, env, 1_050);
    assert.equal(ok.ok, true);

    const expired = verifySignedStorageToken(signed.token, env, 1_200);
    assert.equal(expired.ok, false);
    if (!expired.ok) assert.equal(expired.reason, 'EXPIRED');

    const tampered = verifySignedStorageToken(`${signed.token.slice(0, -1)}X`, env, 1_050);
    assert.equal(tampered.ok, false);
  });

  it('reassembles out-of-order resumable chunks with SHA-256 verification and blocks cross-owner access', () => {
    const partA = Buffer.from('VinaOffice ');
    const partB = Buffer.from('Storage V3.2');
    const combined = Buffer.concat([partA, partB]);
    const sha256 = computeSha256Hex(combined);

    const created = createResumableSession({
      key: 'drive/u1/report.txt',
      ownerId: 'u1',
      contentType: 'text/plain',
      totalBytes: combined.length,
      expectedSha256: sha256,
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const stolen = appendResumableChunk(created.session.sessionId, 'u2', 0, partA);
    assert.equal(stolen.ok, false);

    assert.equal(appendResumableChunk(created.session.sessionId, 'u1', 1, partB).ok, true);
    assert.equal(appendResumableChunk(created.session.sessionId, 'u1', 0, partA).ok, true);

    const fin = finalizeResumableSession(created.session.sessionId, 'u1');
    assert.equal(fin.ok, true);
    if (fin.ok) {
      assert.equal(fin.buffer.toString('utf8'), 'VinaOffice Storage V3.2');
      assert.equal(fin.sha256, sha256);
    }

    const abortCheck = createResumableSession({
      key: 'drive/u1/temp.txt',
      ownerId: 'u1',
      contentType: 'text/plain',
      totalBytes: 4,
    });
    if (abortCheck.ok) {
      assert.equal(abortResumableSession(abortCheck.session.sessionId, 'u2'), false);
      assert.equal(abortResumableSession(abortCheck.session.sessionId, 'u1'), true);
    }
  });

  it('tracks versions, trash/recovery, and byte-for-byte local IndexedDB/memory storage', async () => {
    const rec = appendFileVersion(
      { fileId: 'f1', name: 'hop-dong.docx', ownerId: 'u1', visibility: 'private', currentVersion: 0, versions: [] },
      { sha256: 'abc', sizeBytes: 100, storageKey: 'u1/v1', createdAt: 1, createdBy: 'u1' }
    );
    assert.equal(rec.currentVersion, 1);
    const trashed = moveFileToTrash(rec, 'u1', 200);
    assert.equal(trashed.trashedAt, 200);
    assert.equal(restoreFileFromTrash(trashed).trashedAt, null);

    const payload = new TextEncoder().encode('Hello byte-for-byte integrity check!');
    const meta1 = await saveLocalDriveFile({ id: 'local_t1', name: 'test.txt', bytes: payload, contentType: 'text/plain' });
    assert.equal(meta1.version, 1);
    const read1 = await getLocalDriveFile('local_t1');
    assert.ok(read1);
    assert.equal(new TextDecoder().decode(read1.bytes), 'Hello byte-for-byte integrity check!');
    assert.equal(await trashLocalDriveFile('local_t1', false), true);
    const usage = await getLocalDriveUsageBytes();
    assert.equal(usage.trashedCount >= 1, true);
    await deleteLocalDriveFile('local_t1');
  });
});

describe('V3.3-V3.4 Unified Workspace & Connected Objects', () => {
  it('filters across 5 scopes, enforces org isolation, RBAC, invites, and access requests', () => {
    const docs = [
      { id: '1', title: 'Private', ownerId: 'u1', orgId: 'orgA', shareMode: 'private' },
      { id: '2', title: 'Company A', ownerId: 'u1', orgId: 'orgA', shareMode: 'team' },
      { id: '3', title: 'Company B', ownerId: 'u2', orgId: 'orgB', shareMode: 'team' },
      { id: '4', title: 'Shared with u1', ownerId: 'u2', orgId: 'orgA', shareMode: 'link', collaboratorEmails: ['u1@test.vn'] },
      { id: '5', title: 'Project X', ownerId: 'u1', orgId: 'orgA', projectId: 'proj1' },
      { id: '6', title: 'Dept HR', ownerId: 'u1', orgId: 'orgA', department: 'hr' },
    ];
    assert.deepEqual(
      filterByWorkspaceScope(docs, { scope: 'company', currentUserId: 'u1', activeOrgId: 'orgA' }).map((d) => d.id),
      ['2']
    );
    assert.deepEqual(
      filterByWorkspaceScope(docs, { scope: 'shared', currentUserId: 'u1', activeOrgId: 'orgA' }).map((d) => d.id),
      ['4']
    );
    assert.deepEqual(
      filterByWorkspaceScope(docs, { scope: 'project', currentUserId: 'u1', activeOrgId: 'orgA' }).map((d) => d.id),
      ['5']
    );
    assert.deepEqual(
      filterByWorkspaceScope(docs, { scope: 'department', currentUserId: 'u1', activeOrgId: 'orgA' }).map((d) => d.id),
      ['6']
    );
    assert.equal(hasWorkspacePermission({ workspaceId: 'w1', uid: 'u1', email: 'a@b', displayName: 'A', role: 'viewer', orgId: 'orgA', joinedAt: 1 }, 'editor'), false);

    const invite = createShortLivedInvite({ workspaceId: 'w1', orgId: 'orgA', role: 'editor', createdBy: 'u1', email: 'bob@vn.co', ttlHours: 2, nowMs: 1_000 });
    assert.equal(validateInviteRedemption(invite, 'bob@vn.co', 2_000).ok, true);
    assert.equal(validateInviteRedemption(invite, 'eve@vn.co', 2_000).ok, false);
    assert.equal(validateInviteRedemption(invite, 'bob@vn.co', 1_000 + 3 * 3_600_000).ok, false);

    const req = { requestId: 'r1', resourceId: 'd1', resourceKind: 'doc' as const, requesterUid: 'u2', ownerUid: 'u1', status: 'pending' as const, createdAt: 1, updatedAt: 1 };
    assert.equal(decideAccessRequest(req, 'u2', 'approved').ok, false);
    assert.equal(decideAccessRequest(req, 'u1', 'approved').ok, true);
    assert.equal(countUnreadNotifications([{ id: 'n1', recipientUid: 'u1', kind: 'invite', title: 'T', body: 'B', read: false, createdAt: 1 }], 'u1'), 1);
  });

  it('builds meeting->task and customer->contract workflows with permission-aware backlinks', () => {
    const meeting: WorkObjectRef = { kind: 'meeting', id: 'm1', title: 'Họp tuần', ownerId: 'u1', scope: 'company', orgId: 'orgA' };
    const minutes: WorkObjectRef = { kind: 'doc', id: 'd1', title: 'Biên bản', ownerId: 'u1', scope: 'personal', orgId: 'orgA' };
    const task: WorkObjectRef = { kind: 'task', id: 't1', title: 'Gửi báo giá', ownerId: 'u1', scope: 'company', orgId: 'orgA' };
    const plan = buildMeetingToActionWorkflow({ meeting, minutesDoc: minutes, tasks: [task], actorUid: 'u1' });
    assert.equal(plan.steps.length, 4);

    // u2 should see public task but NOT private minutes doc
    const visibleToU2 = getAuthorizedBacklinks({ target: meeting, relations: plan.createdLinks, catalog: [meeting, minutes, task], actorUid: 'u2', actorOrgId: 'orgA' });
    assert.equal(visibleToU2.some((o) => o.id === 'd1'), false);

    const crmPlan = buildCustomerToContractWorkflow({
      customer: { kind: 'customer', id: 'c1', title: 'ACME', ownerId: 'u1', scope: 'company', orgId: 'orgA' },
      quotation: { kind: 'sheet', id: 's1', title: 'BG-01', ownerId: 'u1', scope: 'company', orgId: 'orgA' },
      contract: { kind: 'doc', id: 'hd1', title: 'HD-01', ownerId: 'u1', scope: 'company', orgId: 'orgA' },
      approval: { kind: 'approval', id: 'ap1', title: 'Duyệt HD', ownerId: 'u1', scope: 'company', orgId: 'orgA' },
      actorUid: 'u1',
    });
    assert.equal(crmPlan.createdLinks.length, 3);
  });
});

describe('V3.5-V4.0 Intelligence, Templates, Commercial, ERP & Tool Registry', () => {
  it('enforces confirmation on 8 supervised agents, undo, and permission-scoped diacritic-insensitive knowledge search', () => {
    assert.equal(VINA_SUPERVISED_AGENTS.length, 8);
    assert.equal(VINA_SUPERVISED_AGENTS.every((a) => a.requiresConfirmationForWrites), true);

    const prop = createCopilotProposal({ agentId: 'document', actionSummaryVi: 'Cập nhật tiêu đề', beforeSnapshot: 'Cũ', proposedValue: 'Mới', hasVerifiedCitations: true });
    assert.equal(confirmAndApplyProposal(prop, false).ok, false);
    const applied = confirmAndApplyProposal(prop, true);
    assert.equal(applied.ok, true);
    if (applied.ok) {
      assert.equal(applied.appliedValue, 'Mới');
      assert.equal(undoAppliedProposal(applied.proposal).restoredValue, 'Cũ');
    }

    const hits = searchAuthorizedKnowledge({
      query: 'quy che nghi phep',
      actorUid: 'u1',
      actorOrgId: 'orgA',
      corpus: [
        { docId: 'k1', title: 'Quy chế nghỉ phép 2026', content: 'Nhân viên được nghỉ 12 ngày.', workspaceScope: 'company', ownerId: 'admin', orgId: 'orgA' },
        { docId: 'k2', title: 'Quy chế nghỉ phép mật', content: 'Riêng tư của u2.', workspaceScope: 'personal', ownerId: 'u2', orgId: 'orgA' },
      ],
    });
    assert.deepEqual(hits.map((h) => h.docId), ['k1']);
  });

  it('keeps 12 template categories, safe PWA guard, Basic 100GB quota, anti-self-referral, disabled paid checkout & 75 tools', () => {
    assert.equal(TEMPLATE_CATEGORIES.length, 12);
    assert.equal(VIETNAMESE_TEMPLATE_HUB_CATALOG.every((t) => t.isReferenceOnly && t.disclaimerVi.length > 10), true);
    assert.equal(getAllRegisteredTools().length, 75);
    assert.equal(PLAN_ENTITLEMENTS.basic.storageQuotaGb, 100);

    setUnsavedWorkFlag('vinadoc', true);
    assert.equal(evaluateSafePwaUpdate(true).deferredBecauseDirty, true);
    let reloaded = false;
    assert.equal(applyPwaUpdateSafely(() => { reloaded = true; }).applied, false);
    assert.equal(reloaded, false);
    setUnsavedWorkFlag('vinadoc', false);
    assert.equal(applyPwaUpdateSafely(() => { reloaded = true; }).applied, true);
    assert.equal(reloaded, true);

    assert.equal(evaluateSubscriptionAccess({ userId: 'u1', planId: 'pro', status: 'trialing', seatsUsed: 1, aiCreditsUsed: 0, storageUsedGb: 1, trialEndsAt: 500 }, 1_000).effectivePlan, 'free');
    assert.equal(canConsumeAiCredits({ userId: 'u1', planId: 'free', status: 'active', seatsUsed: 1, aiCreditsUsed: 30, storageUsedGb: 0 }, 1), false);

    assert.equal(evaluateAffiliateCommission({ eventId: 'e1', referrerUid: 'u1', referredUid: 'u1', referrerEmail: 'a@x', referredEmail: 'a@x', amountVnd: 100_000, paymentVerifiedByServer: true, commissionRate: 0.2 }).reason, 'SELF_REFERRAL_BLOCKED');
    assert.equal(evaluateAffiliateCommission({ eventId: 'e2', referrerUid: 'u1', referredUid: 'u2', referrerEmail: 'a@x', referredEmail: 'b@x', amountVnd: 100_000, paymentVerifiedByServer: false, commissionRate: 0.2 }).eligible, false);
    const validComm = evaluateAffiliateCommission({ eventId: 'e3', referrerUid: 'u1', referredUid: 'u2', referrerEmail: 'a@x', referredEmail: 'b@x', amountVnd: 100_000, paymentVerifiedByServer: true, commissionRate: 0.2 });
    assert.equal(validComm.eligible, true);
    assert.equal(validComm.commissionVnd, 20_000);
    assert.equal(validComm.autoPayoutExecuted, false);

    assert.equal(canPurchaseMarketplaceTemplate({ listingId: 'm1', titleVi: 'Paid', authorUid: 'a', authorName: 'A', license: 'commercial_pending_gateway', priceVnd: 50_000, ratingAvg: 5, reviewCount: 2, checkoutEnabled: false }).allowed, false);
  });

  it('verifies NexoERP HMAC webhook signatures, replay window, idempotency, backoff, and role mapping', () => {
    assert.equal(getNexoErpStatus({}).mode, 'blocked_missing_credentials');
    const secret = 'nexo_webhook_test_secret_123';
    const raw = JSON.stringify({ eventId: 'evt_1', tenantId: 't1' });
    const sig = signNexoWebhookPayload(raw, 1_000, secret);

    assert.equal(verifyNexoWebhookSignature({ rawBody: raw, timestampHeader: 1_000, signatureHeader: `sha256=${sig}`, secret, nowSec: 1_050 }).ok, true);
    assert.equal(verifyNexoWebhookSignature({ rawBody: raw, timestampHeader: 1_000, signatureHeader: sig, secret, nowSec: 1_500 }).ok, false);
    assert.equal(verifyNexoWebhookSignature({ rawBody: raw + ' ', timestampHeader: 1_000, signatureHeader: sig, secret, nowSec: 1_050 }).ok, false);

    const seen = new Set<string>();
    const first = enqueueIdempotentErpEvent({ eventId: 'evt_uniq_1', eventType: 'org.synced', tenantId: 't1', occurredAt: 1, payload: {} }, { seenSet: seen });
    const dup = enqueueIdempotentErpEvent({ eventId: 'evt_uniq_1', eventType: 'org.synced', tenantId: 't1', occurredAt: 1, payload: {} }, { seenSet: seen });
    assert.equal(first.accepted, true);
    assert.equal(dup.accepted, false);
    assert.equal(dup.entry.status, 'duplicate');
    assert.equal(computeErpRetryBackoffMs(3), 4_000);
    assert.equal(mapNexoRoleToVinaRole('dept_head'), 'manager');
  });
});
