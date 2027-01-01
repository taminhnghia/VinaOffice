/**
 * VinaOffice AI V4.9.2–V4.9.4 — Durable Persistence, Ecosystem Suites & Operational Readiness Tests
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FirestoreVinaSheetDataRepository,
  MemoryAsyncVinaSheetRepository,
  encodeFirestoreFields,
  resolveRuntimeVinaSheetRepository,
} from '../api/_lib/vinasheetDurableRepo.ts';
import {
  DEFAULT_SOCIVI_CONTRACT_WORKBOOK,
  VinaSheetDataRepository,
} from '../api/_lib/vinasheetDataApi.ts';
import { buildControlledSociviSyncBatch } from '../api/_lib/sociviDataConnect.ts';
import {
  BACKUP_RECOVERY_PROCEDURES,
  buildDriveDocsConnectSummary,
  buildTimTechHubIntegrationSummary,
} from '../api/_lib/ecosystemSuitesV493.ts';
import { dispatchApiRoute } from '../api/_lib/aiRouteHandlers.ts';

interface StoredFsDoc {
  name: string;
  fields: Record<string, unknown>;
  updateTime: string;
}

/** Faithful in-memory Firestore REST v1 mock enforcing preconditions & runQuery filters. */
function createSimulatedFirestoreRest() {
  const store = new Map<string, StoredFsDoc>();
  let tick = 1;
  const nextTime = () => `2027-01-01T00:00:${String(tick++).padStart(2, '0')}.000000Z`;

  const extractString = (v: unknown): string => {
    if (v && typeof v === 'object' && 'stringValue' in v) return String((v as { stringValue: unknown }).stringValue);
    return '';
  };

  const seed = (fullPath: string, data: Record<string, unknown>) => {
    store.set(fullPath, {
      name: fullPath,
      fields: encodeFirestoreFields(data) as Record<string, unknown>,
      updateTime: nextTime(),
    });
  };

  const fetchImpl: typeof fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method || 'GET').toUpperCase();
    const prefix = 'https://firestore.googleapis.com/v1/';
    const rel = urlStr.startsWith(prefix) ? urlStr.slice(prefix.length) : urlStr;

    if (rel.endsWith(':runQuery') && method === 'POST') {
      const base = rel.slice(0, -':runQuery'.length);
      const body = JSON.parse(String(init?.body || '{}')) as {
        structuredQuery?: {
          from?: Array<{ collectionId: string }>;
          where?: { compositeFilter?: { filters?: Array<{ fieldFilter?: { field?: { fieldPath?: string }; value?: { stringValue?: string } } }> } };
        };
      };
      const colId = body.structuredQuery?.from?.[0]?.collectionId || 'documents';
      const filters = body.structuredQuery?.where?.compositeFilter?.filters || [];
      const results: Array<{ document: StoredFsDoc }> = [];
      for (const [k, doc] of store.entries()) {
        if (!k.startsWith(`${base}/${colId}/`)) continue;
        const remainder = k.slice(`${base}/${colId}/`.length);
        if (remainder.includes('/')) continue;
        const matched = filters.every((f) => {
          const fp = f.fieldFilter?.field?.fieldPath || '';
          const expected = f.fieldFilter?.value?.stringValue ?? '';
          return extractString(doc.fields[fp]) === expected;
        });
        if (matched) results.push({ document: doc });
      }
      return new Response(JSON.stringify(results), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    if (rel.endsWith(':commit') && method === 'POST') {
      const body = JSON.parse(String(init?.body || '{}')) as {
        writes?: Array<{
          update: { name: string; fields: Record<string, unknown> };
          currentDocument?: { exists?: boolean; updateTime?: string };
        }>;
      };
      const writes = body.writes || [];
      // Verify ALL preconditions atomically before mutating anything
      for (const w of writes) {
        const existing = store.get(w.update.name);
        if (w.currentDocument?.exists === false && existing) {
          return new Response(JSON.stringify({ error: { status: 'ALREADY_EXISTS' } }), { status: 409 });
        }
        if (w.currentDocument?.updateTime && (!existing || existing.updateTime !== w.currentDocument.updateTime)) {
          return new Response(JSON.stringify({ error: { status: 'ABORTED' } }), { status: 409 });
        }
      }
      const ts = nextTime();
      for (const w of writes) {
        store.set(w.update.name, { name: w.update.name, fields: w.update.fields, updateTime: ts });
      }
      return new Response(JSON.stringify({ writeResults: writes.map(() => ({ updateTime: ts })) }), { status: 200 });
    }

    if (method === 'GET') {
      const doc = store.get(rel);
      if (doc) return new Response(JSON.stringify(doc), { status: 200, headers: { 'Content-Type': 'application/json' } });
      // List subcollection if path has matching children
      const children: StoredFsDoc[] = [];
      const childPrefix = `${rel}/`;
      for (const [k, v] of store.entries()) {
        if (k.startsWith(childPrefix) && !k.slice(childPrefix.length).includes('/')) children.push(v);
      }
      if (children.length > 0) {
        return new Response(JSON.stringify({ documents: children }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
    }

    return new Response('NOT_SUPPORTED', { status: 405 });
  };

  return { store, seed, fetchImpl };
}

const PROJECT_ID = 'ai-studio-applet-webapp-13c4d';
const DB_ID = 'ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5';
const DOC_ROOT = `projects/${PROJECT_ID}/databases/${DB_ID}/documents`;
const OWNER_EMAIL = 'owner@vinaoffice.asia';

function makeAuthDeps(env: NodeJS.ProcessEnv, sheetDataRepo?: MemoryAsyncVinaSheetRepository | FirestoreVinaSheetDataRepository) {
  return {
    env,
    ...(sheetDataRepo ? { sheetDataRepo } : {}),
    verifyToken: async (token: string) => {
      if (token === 'owner-token') {
        return {
          ok: true as const,
          user: { uid: 'uid_owner', email: OWNER_EMAIL, emailVerified: true, source: 'firebase_id_token' as const },
        };
      }
      return { ok: false as const, reason: 'INVALID_TOKEN' as const };
    },
  };
}

test('V4.9.2 fail-closed HTTP 503 in production when Firestore credentials are missing (zero silent fallback)', async () => {
  const prodEnv: NodeJS.ProcessEnv = {
    NODE_ENV: 'production',
    OWNER_ADMIN_EMAILS: OWNER_EMAIL,
    FIREBASE_PROJECT_ID: PROJECT_ID,
    FIRESTORE_DATABASE_ID: DB_ID,
  };
  const resolved = resolveRuntimeVinaSheetRepository({ env: prodEnv });
  assert.equal(resolved.ok, false);
  assert.equal(resolved.repo, null);
  assert.equal(resolved.mode, 'unavailable');
  assert.equal(resolved.errorCode, 'MISSING_SERVER_CREDENTIALS');

  const res = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/sheets/v1/workbooks?workspaceId=ws_socivi', {
      method: 'GET',
      headers: { Authorization: 'Bearer owner-token' },
    }),
    'sheets/v1/workbooks',
    makeAuthDeps(prodEnv)
  );
  assert.equal(res.status, 503);
  const body = (await res.json()) as { code?: string; persistenceMode?: string };
  assert.equal(body.code, 'DURABLE_REPOSITORY_REQUIRED');
  assert.equal(body.persistenceMode, 'unavailable');
});

test('V4.9.2 durable Firestore persistence survives cold start, replays idempotency, blocks concurrent races, and keeps legacy UI payload consistent', async () => {
  const fsMock = createSimulatedFirestoreRest();
  // Seed canonical legacy UI spreadsheet doc (inline payloadJson cells map, NO sheetsJson!)
  fsMock.seed(`${DOC_ROOT}/documents/wb_legacy_ui_1`, {
    type: 'excel',
    workspaceId: 'ws_tenant_a',
    title: 'Bảng Kế Hoạch UI Cũ',
    ownerId: 'uid_owner',
    revision: 1,
    updatedAtMs: 1700000000000,
    payloadJson: JSON.stringify({
      sheets: [
        {
          id: 's1',
          name: 'Content_Master',
          cells: {
            A1: 'postId',
            B1: 'status',
            C1: 'captionVi',
            A2: 'P-001',
            B2: 'DRAFT',
            C2: 'Bài gốc từ UI',
          },
        },
      ],
    }),
  });

  // Instance #1 (before cold start)
  const repo1 = new FirestoreVinaSheetDataRepository({
    projectId: PROJECT_ID,
    databaseId: DB_ID,
    getAccessToken: async () => 'mock-access-token',
    fetchImpl: fsMock.fetchImpl,
  });

  const listA = await repo1.listWorkbooks('ws_tenant_a');
  assert.equal(listA.length, 1);
  assert.equal(listA[0].workbookId, 'wb_legacy_ui_1');
  // Tenant isolation check: tenant B sees ZERO workbooks
  const listB = await repo1.listWorkbooks('ws_tenant_b');
  assert.equal(listB.length, 0);
  const crossGet = await repo1.getWorkbook('ws_tenant_b', 'wb_legacy_ui_1');
  assert.equal(crossGet, null);

  // Write via instance #1
  const r1 = await repo1.executeBatch({
    workspaceId: 'ws_tenant_a',
    workbookId: 'wb_legacy_ui_1',
    expectedRevision: 1,
    idempotencyKey: 'idem_durable_001',
    actor: 'uid_owner',
    operations: [{ op: 'update_range', sheetName: 'Content_Master', range: 'B2', values: [['READY']] }],
  });
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.revision, 2);
    assert.equal(r1.idempotentReplay, false);
  }

  // Verify legacy UI payloadJson was updated cleanly alongside sheetsJson
  const rawAfter = fsMock.store.get(`${DOC_ROOT}/documents/wb_legacy_ui_1`);
  assert.ok(rawAfter);
  const payloadAfterStr = (rawAfter.fields.payloadJson as { stringValue: string }).stringValue;
  const payloadAfter = JSON.parse(payloadAfterStr) as { sheets: Array<{ cells: Record<string, unknown> }> };
  assert.equal(payloadAfter.sheets[0].cells.B2, 'READY');
  assert.equal(payloadAfter.sheets[0].cells.A2, 'P-001');

  // Instance #2 (SIMULATED COLD START — brand new instance, zero shared memory!)
  const repo2 = new FirestoreVinaSheetDataRepository({
    projectId: PROJECT_ID,
    databaseId: DB_ID,
    getAccessToken: async () => 'mock-access-token',
    fetchImpl: fsMock.fetchImpl,
  });

  const wbAfterColdStart = await repo2.getWorkbook('ws_tenant_a', 'wb_legacy_ui_1');
  assert.ok(wbAfterColdStart);
  assert.equal(wbAfterColdStart.revision, 2);
  assert.equal(wbAfterColdStart.history.length, 1);
  assert.equal(wbAfterColdStart.sheets[0].rows[0][1], 'READY');

  // Idempotent replay across cold start hits durable Firestore apiReceipts
  const replay = await repo2.executeBatch({
    workspaceId: 'ws_tenant_a',
    workbookId: 'wb_legacy_ui_1',
    expectedRevision: 1,
    idempotencyKey: 'idem_durable_001',
    actor: 'uid_owner',
    operations: [{ op: 'update_range', sheetName: 'Content_Master', range: 'B2', values: [['HOLD']] }],
  });
  assert.equal(replay.ok, true);
  if (replay.ok) {
    assert.equal(replay.idempotentReplay, true);
    assert.equal(replay.revision, 2);
  }

  // Concurrent mutation race: two writers send expectedRevision=2 simultaneously -> exactly 1 wins, 1 gets 409!
  const [raceA, raceB] = await Promise.all([
    repo1.executeBatch({
      workspaceId: 'ws_tenant_a',
      workbookId: 'wb_legacy_ui_1',
      expectedRevision: 2,
      idempotencyKey: 'race_key_a',
      actor: 'writer_a',
      operations: [{ op: 'update_range', sheetName: 'Content_Master', range: 'C2', values: [['Update A']] }],
    }),
    repo2.executeBatch({
      workspaceId: 'ws_tenant_a',
      workbookId: 'wb_legacy_ui_1',
      expectedRevision: 2,
      idempotencyKey: 'race_key_b',
      actor: 'writer_b',
      operations: [{ op: 'update_range', sheetName: 'Content_Master', range: 'C2', values: [['Update B']] }],
    }),
  ]);
  const winners = [raceA, raceB].filter((x) => x.ok);
  const losers = [raceA, raceB].filter((x) => !x.ok);
  assert.equal(winners.length, 1);
  assert.equal(losers.length, 1);
  assert.equal((losers[0] as { status: number; code: string }).status, 409);
  assert.equal((losers[0] as { code: string }).code, 'REVISION_CONFLICT');
});

test('V4.9.3–V4.9.4 SOCIVI controlled sync-apply, Drive/Docs V1, TIM Tech Hub V1 honest statuses, and registry metadata', async () => {
  const batchCheck = buildControlledSociviSyncBatch({
    sheetName: 'Content_Master',
    headers: ['postId', 'fanpageId', 'title', 'captionVi', 'status'],
    existingRows: [['SC-100', 'fp_1', 'Đã đăng', 'Caption', 'PUBLISHED']],
    incomingRows: [
      { postId: 'SC-100', fanpageId: 'fp_1', title: 'Đã đăng', captionVi: 'Caption', status: 'READY' },
      { postId: 'SC-101', fanpageId: 'fp_1', title: 'Bài mới', captionVi: 'Nội dung', status: 'DRAFT' },
      { postId: 'SC-101', fanpageId: 'fp_1', title: 'Bài trùng', captionVi: 'Nội dung', status: 'DRAFT' },
    ],
  });
  assert.equal(batchCheck.ok, false);
  assert.equal(batchCheck.autoPublishAllowed, false);
  assert.equal(batchCheck.blockedPublishedTransitions.length, 1);
  assert.deepEqual(batchCheck.skippedDuplicates, ['SC-101']);

  const env: NodeJS.ProcessEnv = {
    OWNER_ADMIN_EMAILS: OWNER_EMAIL,
    FIREBASE_PROJECT_ID: PROJECT_ID,
    FIRESTORE_DATABASE_ID: DB_ID,
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_STORAGE_BUCKET: 'vinaoffice-files',
    SUPABASE_SECRET_KEY: 'secret_present_but_never_returned',
  };
  const isolatedRepo = new MemoryAsyncVinaSheetRepository(
    new VinaSheetDataRepository([DEFAULT_SOCIVI_CONTRACT_WORKBOOK])
  );

  // Unauthenticated callers strictly blocked with 401
  const unauthApply = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/socivi/sync-apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ autoPublish: true }),
    }),
    'connect/socivi/sync-apply',
    makeAuthDeps(env, isolatedRepo)
  );
  assert.equal(unauthApply.status, 401);

  // Authenticated autoPublish strictly blocked with 403 AUTO_PUBLISH_DISABLED
  const blockPub = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/socivi/sync-apply', {
      method: 'POST',
      headers: { Authorization: 'Bearer owner-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: 'ws_socivi', autoPublish: true }),
    }),
    'connect/socivi/sync-apply',
    makeAuthDeps(env, isolatedRepo)
  );
  assert.equal(blockPub.status, 403);

  // Default dryRun=true succeeds without mutating workbook revision
  const dryRes = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/socivi/sync-apply', {
      method: 'POST',
      headers: { Authorization: 'Bearer owner-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: 'ws_socivi',
        incomingRows: [{ postId: 'SC-DRY-1', fanpageId: 'fp_vinaoffice_vn', title: 'Dry', captionVi: 'Test', status: 'DRAFT' }],
      }),
    }),
    'connect/socivi/sync-apply',
    makeAuthDeps(env, isolatedRepo)
  );
  assert.equal(dryRes.status, 200);
  const dryJson = (await dryRes.json()) as { dryRun: boolean; workbookRevision: number; autoPublishAllowed: boolean };
  assert.equal(dryJson.dryRun, true);
  assert.equal(dryJson.workbookRevision, 1);
  assert.equal(dryJson.autoPublishAllowed, false);

  // Drive/Docs V1 returns honest status and NEVER leaks SUPABASE_SECRET_KEY
  const ddRes = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/drive-docs/v1?workspaceId=ws_socivi', {
      method: 'GET',
      headers: { Authorization: 'Bearer owner-token' },
    }),
    'connect/drive-docs/v1',
    makeAuthDeps(env, isolatedRepo)
  );
  assert.equal(ddRes.status, 200);
  const ddText = await ddRes.text();
  assert.equal(ddText.includes('secret_present_but_never_returned'), false);
  const ddSummary = buildDriveDocsConnectSummary(env);
  assert.equal(ddSummary.status, 'UNVERIFIED'); // Never fakes LIVE!

  // TIM Tech Hub V1 reports NOT_CONNECTED without env, CONTRACT_VERIFIED with env, NEVER LIVE!
  const thMissing = buildTimTechHubIntegrationSummary({});
  assert.equal(thMissing.status, 'NOT_CONNECTED');
  const thWithEnv = buildTimTechHubIntegrationSummary({ TIM_HUB_WEBHOOK_SECRET: 'x', TIM_HUB_API_URL: 'https://hub.example' });
  assert.equal(thWithEnv.status, 'CONTRACT_VERIFIED');

  // Registry returns sheetPersistence & backupProcedures
  const regRes = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/registry', {
      method: 'GET',
      headers: { Authorization: 'Bearer owner-token' },
    }),
    'connect/registry',
    makeAuthDeps(env, isolatedRepo)
  );
  assert.equal(regRes.status, 200);
  const regJson = (await regRes.json()) as { sheetPersistence?: { mode: string }; backupProcedures?: unknown[] };
  assert.equal(regJson.sheetPersistence?.mode, 'test_isolated_memory');
  assert.equal(regJson.backupProcedures?.length, BACKUP_RECOVERY_PROCEDURES.length);

  // Verify exact 12/12 Vercel serverless functions budget preserved
  const apiDir = path.resolve(process.cwd(), 'api');
  const fnFiles: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '_lib') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ts') || entry.name.endsWith('.js')) fnFiles.push(full);
    }
  };
  walk(apiDir);
  assert.equal(fnFiles.length, 12, `Expected exactly 12 Vercel serverless functions, found ${fnFiles.length}`);
});
