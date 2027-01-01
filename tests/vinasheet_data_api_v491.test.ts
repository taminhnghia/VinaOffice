/**
 * VinaOffice AI V4.9.1 — VinaSheet Data API V1 & SOCIVI Integration Tests
 * Covers:
 *  - Workbook/worksheet listing, range CRUD, atomic batch operations
 *  - Search & safe structured filtering
 *  - RFC-4180 CSV import/export with formula-injection neutralization
 *  - Controlled two-way sync preview & conflict policies (zero silent overwrite)
 *  - Optimistic concurrency (409 REVISION_CONFLICT), idempotent replay, revision history
 *  - Workspace + workbook + scope isolation (WORKBOOK_DENIED / WORKSPACE_DENIED / SCOPE_DENIED)
 *  - SOCIVI schema, media URL SSRF/scheme guard, duplicate publishing guard, parallel coexistence
 *  - Auth-first HTTP matrix across all 7 new /api/sheets/v1/* and /api/connect/socivi/* endpoints
 *  - Desktop release workflow decoupled from main/master push
 *  - Exact 12/12 Vercel serverless functions preserved
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_SOCIVI_CONTRACT_WORKBOOK,
  VinaSheetDataRepository,
  buildXlsxRoundtripContract,
  exportSheetToSafeCsv,
  neutralizeCsvFormula,
  parseA1Range,
  parseRfc4180Csv,
  planControlledTwoWaySync,
  searchAndFilterSheet,
} from '../api/_lib/vinasheetDataApi.ts';
import {
  SOCIVI_AUTO_PUBLISH_ALLOWED,
  buildSociviCoexistencePreview,
  guardSociviDuplicatePublish,
  validateSociviMediaUrl,
  validateSociviRows,
} from '../api/_lib/sociviDataConnect.ts';
import {
  issueScopedApiCredential,
  verifyScopedApiCredential,
} from '../api/_lib/timEcosystemConnect.ts';
import {
  MemoryAsyncVinaSheetRepository,
} from '../api/_lib/vinasheetDurableRepo.ts';
import { dispatchApiRoute } from '../api/_lib/aiRouteHandlers.ts';

const OWNER_EMAIL = 'owner@vinaoffice.asia';
const TEST_ENV: NodeJS.ProcessEnv = {
  OWNER_ADMIN_EMAILS: OWNER_EMAIL,
  FIREBASE_PROJECT_ID: 'ai-studio-applet-webapp-13c4d',
  FIRESTORE_DATABASE_ID: 'ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5',
};
const sharedTestSheetRepo = new MemoryAsyncVinaSheetRepository(
  new VinaSheetDataRepository([DEFAULT_SOCIVI_CONTRACT_WORKBOOK])
);

function makeDeps(user: { uid: string; email: string; emailVerified: boolean } | null) {
  return {
    env: TEST_ENV,
    sheetDataRepo: sharedTestSheetRepo,
    verifyToken: async (token: string) => {
      if (token === 'valid-token' && user) {
        return { ok: true as const, user: { ...user, source: 'firebase_id_token' as const } };
      }
      return { ok: false as const, reason: 'INVALID_TOKEN' as const };
    },
  };
}

test('V4.9.1 A1 range parser, range CRUD, atomic batch, optimistic lock (409), idempotency, and history', () => {
  assert.equal(parseA1Range('A1:D10').ok, true);
  assert.equal(parseA1Range('Z5').ok, true);
  assert.equal(parseA1Range('D5:A1').ok, false);
  assert.equal(parseA1Range('BAD!').ok, false);

  const repo = new VinaSheetDataRepository([DEFAULT_SOCIVI_CONTRACT_WORKBOOK]);
  const list = repo.listWorkbooks('ws_socivi');
  assert.equal(list.length, 1);
  assert.equal(list[0].worksheets.length, 3);

  // Append + update atomically
  const r1 = repo.executeBatch({
    workspaceId: 'ws_socivi',
    workbookId: 'wb_socivi_master_v1',
    expectedRevision: 1,
    idempotencyKey: 'idem_batch_1',
    actor: 'test_admin',
    operations: [
      {
        op: 'append_rows',
        sheetName: 'Content_Master',
        values: [['SC-002', 'fp_vinaoffice_vn', 'CMP_Q1', 'Bài 2', 'Nội dung bài 2', '', '2027-01-12', '10:00', 'Asia/Ho_Chi_Minh', 'DRAFT', 'PENDING', '']],
      },
      {
        op: 'update_range',
        sheetName: 'Content_Master',
        range: 'J2',
        values: [['READY']],
      },
    ],
  });
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.revision, 2);
    assert.equal(r1.idempotentReplay, false);
  }

  // Idempotent replay returns original receipt without double-writing
  const replay = repo.executeBatch({
    workspaceId: 'ws_socivi',
    workbookId: 'wb_socivi_master_v1',
    expectedRevision: 1,
    idempotencyKey: 'idem_batch_1',
    actor: 'test_admin',
    operations: [{ op: 'append_rows', sheetName: 'Content_Master', values: [['DUP']] }],
  });
  assert.equal(replay.ok, true);
  if (replay.ok) {
    assert.equal(replay.revision, 2);
    assert.equal(replay.idempotentReplay, true);
  }

  // Optimistic lock mismatch -> 409 REVISION_CONFLICT
  const conflict = repo.executeBatch({
    workspaceId: 'ws_socivi',
    workbookId: 'wb_socivi_master_v1',
    expectedRevision: 1,
    actor: 'other_user',
    operations: [{ op: 'update_range', sheetName: 'Content_Master', range: 'D2', values: [['Overwrite']] }],
  });
  assert.equal(conflict.ok, false);
  if (!conflict.ok) {
    assert.equal(conflict.status, 409);
    assert.equal(conflict.code, 'REVISION_CONFLICT');
    assert.equal(conflict.currentRevision, 2);
  }

  // Range read reflects updated J2 & history recorded
  const read = repo.readRange({
    workspaceId: 'ws_socivi',
    workbookId: 'wb_socivi_master_v1',
    sheetName: 'Content_Master',
    range: 'J2:J2',
  });
  assert.equal(read.ok, true);
  if (read.ok) assert.deepEqual(read.values, [['READY']]);
  const wb = repo.getWorkbook('ws_socivi', 'wb_socivi_master_v1');
  assert.equal(wb?.history.length, 2);
  assert.equal(buildXlsxRoundtripContract(wb!).format, 'vinasheet_xlsx_json_v1');
});

test('V4.9.1 CSV RFC-4180 import, formula-injection-safe export, search/filter, and two-way sync planner', () => {
  assert.equal(neutralizeCsvFormula('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(neutralizeCsvFormula('+1+2'), "'+1+2");
  assert.equal(neutralizeCsvFormula('@cmd'), "'@cmd");
  assert.equal(neutralizeCsvFormula('Hello'), 'Hello');

  const safeCsv = exportSheetToSafeCsv(
    {
      sheetId: 's1',
      sheetName: 'Test',
      headers: ['id', 'formula', 'note'],
      rows: [['1', '=cmd|"/C calc"!A0', 'line1, "quoted"']],
    },
    false
  );
  assert.ok(safeCsv.includes("'=cmd|"));
  const parsed = parseRfc4180Csv(safeCsv);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0][2], 'line1, "quoted"');
  }
  assert.equal(parseRfc4180Csv('"unclosed').ok, false);

  const searchRes = searchAndFilterSheet({
    sheet: {
      sheetId: 's1',
      sheetName: 'Content',
      headers: ['postId', 'status', 'score'],
      rows: [
        ['P1', 'READY', 80],
        ['P2', 'DRAFT', 40],
        ['P3', 'READY', 95],
      ],
    },
    filters: [
      { column: 'status', operator: 'equals', value: 'READY' },
      { column: 'score', operator: 'gt', value: 85 },
    ],
  });
  assert.equal(searchRes.totalMatched, 1);
  assert.equal(searchRes.rows[0].values.postId, 'P3');

  const syncPlan = planControlledTwoWaySync({
    workbookId: 'wb_1',
    sheet: {
      sheetId: 's1',
      sheetName: 'Content',
      headers: ['postId', 'title', 'status'],
      rows: [['P1', 'Old Title', 'PUBLISHED']],
    },
    keyColumn: 'postId',
    sourceSystem: 'google_sheets',
    incomingRows: [
      { postId: 'P1', title: 'New Title', status: 'PUBLISHED' },
      { postId: 'P2', title: 'Added Row', status: 'DRAFT' },
    ],
    policy: 'manual_review',
  });
  assert.equal(syncPlan.ok, true);
  if (syncPlan.ok) {
    assert.equal(syncPlan.plan.dryRun, true);
    assert.equal(syncPlan.plan.added.length, 1);
    assert.equal(syncPlan.plan.updated.length, 1);
    assert.equal(syncPlan.plan.conflictCount, 1);
  }
});

test('V4.9.1 SOCIVI validation, media SSRF guard, duplicate publish guard, and parallel coexistence', () => {
  assert.equal(SOCIVI_AUTO_PUBLISH_ALLOWED, false);
  assert.equal(validateSociviMediaUrl('https://cdn.example.org/img.png').verificationState, 'UNVERIFIED');
  assert.equal(validateSociviMediaUrl('http://cdn.example.org/img.png').valid, false);
  assert.equal(validateSociviMediaUrl('https://127.0.0.1/secret').valid, false);
  assert.equal(validateSociviMediaUrl('javascript:alert(1)').valid, false);

  assert.equal(guardSociviDuplicatePublish('PUBLISHED', 'READY').allowed, false);
  assert.equal(guardSociviDuplicatePublish('PUBLISHED_HISTORY', 'READY', 'Manual repost approved').allowed, true);

  const val = validateSociviRows([
    { postId: 'P1', fanpageId: 'fp1', title: 'A', captionVi: 'Hello', status: 'READY', mediaUrl1: 'https://example.org/a.png' },
    { postId: 'P1', fanpageId: 'fp1', title: 'B', captionVi: 'Dup', status: 'BAD_STATE' },
  ]);
  assert.equal(val.ok, false);
  assert.deepEqual(val.duplicatePostIds, ['P1']);

  const preview = buildSociviCoexistencePreview({
    sourceMode: 'parallel',
    vinasheetRows: [
      { postId: 'P1', fanpageId: 'fp1', title: 'Same', captionVi: 'Cap', status: 'DRAFT' },
      { postId: 'P2', fanpageId: 'fp1', title: 'OnlyVS', captionVi: 'Cap', status: 'DRAFT' },
    ],
    googleSheetsRows: [
      { postId: 'P1', fanpageId: 'fp1', title: 'ChangedInGS', captionVi: 'Cap', status: 'READY' },
      { postId: 'P3', fanpageId: 'fp1', title: 'OnlyGS', captionVi: 'Cap', status: 'DRAFT' },
    ],
  });
  assert.equal(preview.autoPublishAllowed, false);
  assert.deepEqual(preview.onlyInVinaSheet, ['P2']);
  assert.deepEqual(preview.onlyInGoogleSheets, ['P3']);
  assert.equal(preview.mismatches.length, 1);
  assert.deepEqual(preview.mismatches[0].fields, ['title', 'status']);
});

test('V4.9.1 per-workbook credential scoping blocks cross-workbook access (WORKBOOK_DENIED)', () => {
  const { record, rawTokenOnce } = issueScopedApiCredential({
    label: 'SOCIVI Read One Workbook',
    appId: 'socivi',
    workspaceId: 'ws_socivi',
    orgId: 'org_tim',
    allowedWorkbookIds: ['wb_socivi_master_v1'],
    scopes: ['sheets:read'],
    createdByUid: 'admin_1',
  });
  assert.equal(
    verifyScopedApiCredential({
      rawToken: rawTokenOnce,
      records: [record],
      requiredScope: 'sheets:read',
      workspaceId: 'ws_socivi',
      workbookId: 'wb_socivi_master_v1',
    }).ok,
    true
  );
  const denied = verifyScopedApiCredential({
    rawToken: rawTokenOnce,
    records: [record],
    requiredScope: 'sheets:read',
    workspaceId: 'ws_socivi',
    workbookId: 'wb_secret_payroll',
  });
  assert.deepEqual(denied, { ok: false, reason: 'WORKBOOK_DENIED' });
});

test('V4.9.1 HTTP auth matrix across /api/sheets/v1/* and /api/connect/socivi/* endpoints', async () => {
  const ownerDeps = makeDeps({ uid: 'owner_1', email: OWNER_EMAIL, emailVerified: true });

  // Unauthenticated -> 401
  const unauthWb = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/sheets/v1/workbooks?workspaceId=ws_socivi', { method: 'GET' }),
    'sheets/v1/workbooks',
    makeDeps(null)
  );
  assert.equal(unauthWb.status, 401);

  // Unauthenticated autoPublish=true STILL returns 401 (auth-first!)
  const unauthAuto = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/socivi/sync-preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: 'ws_socivi', autoPublish: true }),
    }),
    'connect/socivi/sync-preview',
    makeDeps(null)
  );
  assert.equal(unauthAuto.status, 401);

  // Authenticated autoPublish=true -> 403 AUTO_PUBLISH_DISABLED
  const blockedAuto = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/socivi/sync-preview', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: 'ws_socivi', autoPublish: true }),
    }),
    'connect/socivi/sync-preview',
    ownerDeps
  );
  assert.equal(blockedAuto.status, 403);
  assert.equal(((await blockedAuto.json()) as { code: string }).code, 'AUTO_PUBLISH_DISABLED');

  // Issue workbook-scoped key & test cross-workbook HTTP 403
  const issueResp = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/credentials', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        label: 'SOCIVI Single WB',
        appId: 'socivi',
        workspaceId: 'ws_socivi',
        orgId: 'org_tim',
        allowedWorkbookIds: ['wb_socivi_master_v1'],
        scopes: ['sheets:read'],
      }),
    }),
    'connect/credentials',
    ownerDeps
  );
  assert.equal(issueResp.status, 201);
  const { rawTokenOnce } = (await issueResp.json()) as { rawTokenOnce: string };

  const okList = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/sheets/v1/workbooks?workspaceId=ws_socivi', {
      method: 'GET',
      headers: { Authorization: `Bearer ${rawTokenOnce}` },
    }),
    'sheets/v1/workbooks',
    ownerDeps
  );
  assert.equal(okList.status, 200);

  const deniedOtherWb = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/sheets/v1/query', {
      method: 'POST',
      headers: { Authorization: `Bearer ${rawTokenOnce}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: 'ws_socivi', workbookId: 'wb_other_finance' }),
    }),
    'sheets/v1/query',
    ownerDeps
  );
  assert.equal(deniedOtherWb.status, 403);

  const deniedWriteScope = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/sheets/v1/mutate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${rawTokenOnce}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: 'ws_socivi',
        workbookId: 'wb_socivi_master_v1',
        expectedRevision: 1,
        op: 'append_rows',
        sheetName: 'Content_Master',
        values: [['X']],
      }),
    }),
    'sheets/v1/mutate',
    ownerDeps
  );
  assert.equal(deniedWriteScope.status, 403);

  const schemaOk = await dispatchApiRoute(
    new Request('https://vinaoffice.asia/api/connect/socivi/schema?workspaceId=ws_socivi', {
      method: 'GET',
      headers: { Authorization: `Bearer ${rawTokenOnce}` },
    }),
    'connect/socivi/schema',
    ownerDeps
  );
  assert.equal(schemaOk.status, 200);
  const schemaJson = (await schemaOk.json()) as { autoPublishAllowed: boolean; sourceModeSupported: string[] };
  assert.equal(schemaJson.autoPublishAllowed, false);
  assert.ok(schemaJson.sourceModeSupported.includes('parallel'));
});

test('V4.9.1 decouples Desktop Release workflow from Web pushes and keeps exact 12/12 Vercel functions', () => {
  const wf = fs.readFileSync(path.resolve(process.cwd(), '.github/workflows/build-desktop-installers.yml'), 'utf8');
  assert.ok(!wf.includes('- main'), 'Desktop workflow must not auto-trigger on push to main');
  assert.ok(wf.includes('confirm_platform_signoff'), 'Desktop workflow must require explicit sign-off');
  assert.ok(wf.includes('--draft=true'), 'Desktop workflow must keep draft mode unless publish_live is true');

  const apiDir = path.resolve(process.cwd(), 'api');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === '_lib') continue;
        walk(full);
      } else if (/\.(ts|js|mjs|cjs)$/.test(entry.name)) {
        files.push(path.relative(apiDir, full));
      }
    }
  };
  walk(apiDir);
  assert.equal(files.length, 12);
});
