import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_SPREADSHEET_FILE_BYTES,
  assertSafeImportFileSize,
  validateZipArchiveSafety,
} from '../src/utils/fileHelpers.ts';
import { clearSafeRuntimeCaches, getSmartPwaCacheSummary } from '../src/utils/safePwaUpdate.ts';
import {
  DEFAULT_SHELL_PREFS,
  moveDashboardWidget,
  restoreDefaultDashboardWidgets,
  toggleDashboardWidgetVisibility,
} from '../src/config/appNavigationGroups.ts';
import { runUniversalSearch } from '../src/services/universalSearchService.ts';
import { parseTextAsTableRows, resolveSmartClipboardActions } from '../src/services/smartClipboardService.ts';
import {
  advanceWorkflowStep,
  approveAndStartWorkflow,
  cancelWorkflowExecution,
  classifySignatureKind,
  createWorkflowExecution,
  retryWorkflowExecution,
  type WorkObjectRef,
} from '../src/services/connectedObjectsService.ts';
import { buildPrivacyDiagnosticReport, redactSensitiveFields } from '../src/utils/privacyDiagnostics.ts';
import type { LocalStoredFileEntry } from '../src/services/localIndexedDbStorage.ts';
import { APP_VERSION } from '../src/version.ts';
import { APP_DEPLOYMENT_VERSION, SERVERLESS_FUNCTION_COUNT } from '../api/_lib/aiRouteHandlers.ts';

describe('V4.3 Phase 01 — Release Metadata & Budget', () => {
  it('syncs package.json, src/version.ts, and /api/health version to 4.3.0 with 12/12 Vercel budget', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    assert.equal(pkg.name, 'vinaoffice-ai');
    assert.equal(pkg.version, '4.3.0');
    assert.equal(APP_VERSION, '4.3.0');
    assert.equal(APP_DEPLOYMENT_VERSION, '4.3.0');
    assert.equal(SERVERLESS_FUNCTION_COUNT, 12);
    assert.ok(pkg.dependencies['react-is']);
    assert.ok(String(pkg.devDependencies.esbuild).includes('0.28'));
  });
});

describe('V4.3 Phase 02 — Untrusted Document Parsing Safeguards', () => {
  it('rejects oversized files and ZIP decompression-bomb or traversal entries', () => {
    assert.doesNotThrow(() => assertSafeImportFileSize({ name: 'ok.docx', size: 1024 }));
    assert.throws(() => assertSafeImportFileSize({ name: 'huge.docx', size: MAX_IMPORT_FILE_BYTES + 1 }));
    assert.throws(() => assertSafeImportFileSize({ name: 'huge.xlsx', size: MAX_SPREADSHEET_FILE_BYTES + 1 }, MAX_SPREADSHEET_FILE_BYTES));

    const safeZip = validateZipArchiveSafety([
      { name: 'word/document.xml', _data: { uncompressedSize: 20_000 } },
      { name: '[Content_Types].xml', _data: { uncompressedSize: 1_500 } },
    ]);
    assert.equal(safeZip.ok, true);

    const tooMany = Array.from({ length: 1_600 }, (_, i) => ({ name: `f_${i}.xml` }));
    assert.equal(validateZipArchiveSafety(tooMany).ok, false);

    const bomb = validateZipArchiveSafety([
      { name: 'huge.xml', _data: { uncompressedSize: 120 * 1024 * 1024 } },
    ]);
    assert.equal(bomb.ok, false);

    const traversal = validateZipArchiveSafety([{ name: '../../etc/passwd' }]);
    assert.equal(traversal.ok, false);
  });
});

describe('V4.3 Phase 04 — Smart PWA Cache Safety', () => {
  it('reports preservesIndexedDb=true and handles missing CacheStorage safely in Node/SSR', async () => {
    const summary = await getSmartPwaCacheSummary();
    assert.equal(summary.preservesIndexedDb, true);
    const cleaned = await clearSafeRuntimeCaches({ includeOutdatedOnly: true });
    assert.equal(cleaned.preservedIndexedDb, true);
    assert.equal(cleaned.deletedCount, 0);
  });
});

describe('V4.3 Phase 05 — Smart Workspace Widget Customization', () => {
  it('reorders, hides, and restores dashboard widgets deterministically', () => {
    const moved = moveDashboardWidget(DEFAULT_SHELL_PREFS, 'recent_apps', 'up');
    assert.equal(moved.widgetOrder[0], 'recent_apps');
    const hidden = toggleDashboardWidgetVisibility(moved, 'onboarding_checklist');
    assert.ok(hidden.hiddenWidgets.includes('onboarding_checklist'));
    const restored = restoreDefaultDashboardWidgets(hidden);
    assert.deepEqual(restored.hiddenWidgets, []);
    assert.equal(restored.widgetOrder[0], 'pinned_apps');
  });
});

describe('V4.3 Phase 06 — Permission-Aware Universal Search', () => {
  it('supports Vietnamese accent-insensitive search and strictly hides private records of other accounts', () => {
    const localFiles: LocalStoredFileEntry[] = [
      {
        id: 'lf_a',
        ownerUid: 'user_a',
        name: 'Hợp đồng mật Alpha.docx',
        folder: 'Pháp lý',
        contentType: 'application/octet-stream',
        sizeBytes: 120,
        sha256: 'a'.repeat(64),
        workspaceScope: 'personal',
        version: 1,
        versionHistory: [],
        syncState: 'local_only',
        createdAt: 1,
        updatedAt: 2,
        storageTier: 'indexeddb_local',
        tags: ['mat'],
      },
      {
        id: 'lf_b',
        ownerUid: 'user_b',
        name: 'Hợp đồng mật Beta.docx',
        folder: 'Pháp lý',
        contentType: 'application/octet-stream',
        sizeBytes: 120,
        sha256: 'b'.repeat(64),
        workspaceScope: 'personal',
        version: 1,
        versionHistory: [],
        syncState: 'local_only',
        createdAt: 1,
        updatedAt: 2,
        storageTier: 'indexeddb_local',
      },
    ];
    const workObjects: WorkObjectRef[] = [
      { kind: 'doc', id: 'w1', title: 'Báo cáo lương nội bộ', ownerId: 'user_a', scope: 'personal' },
      { kind: 'doc', id: 'w2', title: 'Báo cáo quý chung', ownerId: 'user_a', scope: 'company', orgId: 'org1' },
    ];

    const hitsA = runUniversalSearch({
      query: 'hop dong mat',
      actorUid: 'user_a',
      actorOrgId: 'org1',
      localFiles,
      workObjects,
    });
    assert.ok(hitsA.some((h) => h.id === 'drive:lf_a'));
    assert.ok(!hitsA.some((h) => h.id === 'drive:lf_b'), 'User A must never see User B local file');

    const hitsB = runUniversalSearch({
      query: 'bao cao',
      actorUid: 'user_b',
      actorOrgId: 'org1',
      localFiles,
      workObjects,
    });
    assert.ok(!hitsB.some((h) => h.id === 'obj:doc:w1'), 'Private doc of User A must never leak to User B');
    assert.ok(hitsB.some((h) => h.id === 'obj:doc:w2'), 'Company doc should be visible inside same org');
  });
});

describe('V4.3 Phases 10, 11 & 22 — Smart Clipboard, Workflow Lifecycle, Signature Honesty & Privacy Diagnostics', () => {
  it('parses TSV/CSV tables and requires explicit consent before external AI upload', () => {
    const tsv = 'Ten\tSoLuong\tDonGia\nSan pham A\t2\t100000\nSan pham B\t1\t250000';
    const rows = parseTextAsTableRows(tsv);
    assert.equal(rows.length, 3);
    assert.equal(rows[0].length, 3);

    const actions = resolveSmartClipboardActions(tsv);
    assert.equal(actions[0].id, 'parse_table_to_vinasheet');
    const aiTranslate = actions.find((a) => a.id === 'translate_with_confirm');
    assert.equal(aiTranslate?.requiresExplicitConsent, true);
    assert.equal(aiTranslate?.uploadsExternally, true);
  });

  it('tracks workflow approval, step progression, failure retry, cancel, and cryptographic vs visual signatures', () => {
    const wf = createWorkflowExecution({ workflowId: 'doc_to_approval', actorUid: 'u1', totalSteps: 2, requiresUserApproval: true });
    assert.equal(wf.status, 'pending_approval');
    assert.equal(approveAndStartWorkflow(wf, false).ok, false);

    const approved = approveAndStartWorkflow(wf, true);
    assert.equal(approved.ok, true);
    if (!approved.ok) return;

    const s2 = advanceWorkflowStep(approved.record);
    assert.equal(s2.currentStepOrder, 2);
    const done = advanceWorkflowStep(s2);
    assert.equal(done.status, 'completed');

    const failed = { ...s2, status: 'failed' as const, lastError: 'network' };
    const retried = retryWorkflowExecution(failed);
    assert.equal(retried.status, 'running');
    assert.equal(retried.attempts, 2);
    assert.equal(cancelWorkflowExecution(retried).status, 'cancelled');

    assert.equal(classifySignatureKind({ hasX509Certificate: false }).kind, 'visual_stamp_only');
    assert.equal(classifySignatureKind({ hasX509Certificate: true, verifiedCryptographically: true }).kind, 'cryptographic_digital_signature');
  });

  it('redacts sensitive fields in diagnostic reports and never includes document bodies or credentials', () => {
    const report = buildPrivacyDiagnosticReport();
    assert.equal(report.schema, 'vinaoffice.diagnostics.v43');
    assert.equal(report.appVersion, '4.3.0');
    assert.equal(report.includesDocumentContent, false);
    assert.equal(report.includesCredentials, false);

    const cleaned = redactSensitiveFields({
      ok: true,
      apiKey: 'secret123',
      nested: { userToken: 'abc', documentHtml: '<p>secret</p>', safeCount: 3 },
    });
    assert.equal(cleaned.apiKey, '[REDACTED]');
    assert.equal(cleaned.nested.userToken, '[REDACTED]');
    assert.equal(cleaned.nested.documentHtml, '[REDACTED]');
    assert.equal(cleaned.nested.safeCount, 3);
  });
});
