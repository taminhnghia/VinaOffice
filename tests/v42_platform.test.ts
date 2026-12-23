import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  APP_NAVIGATION_GROUPS,
  DEFAULT_SHELL_PREFS,
  ONBOARDING_CHECKLIST_ITEMS,
  getAllShellNavItems,
  recordRecentAppId,
  toggleOnboardingItem,
  togglePinnedAppId,
} from '../src/config/appNavigationGroups.ts';
import {
  computeBytesSha256Hex,
  deleteLocalDriveFile,
  exportLocalDriveBackupJson,
  findDuplicateLocalFiles,
  getLocalDriveFile,
  restoreLocalDriveBackupJson,
  saveLocalDriveFile,
  searchLocalDriveFiles,
  toggleLocalDriveFavorite,
  updateLocalDriveTags,
} from '../src/services/localIndexedDbStorage.ts';
import {
  buildMeetingToActionWorkflow,
  filterAuthorizedRelations,
  type WorkObjectRef,
} from '../src/services/connectedObjectsService.ts';
import { getAllRegisteredTools, getRelatedTools } from '../src/services/toolRegistry.ts';
import { TEMPLATE_CATEGORIES, VIETNAMESE_TEMPLATE_HUB_CATALOG } from '../src/services/templateHubService.ts';
import { buildRuntimeCapabilities } from '../src/config/runtimeCapabilities.ts';
import { APP_VERSION } from '../src/version.ts';
import { APP_DEPLOYMENT_VERSION, SERVERLESS_FUNCTION_COUNT } from '../api/_lib/aiRouteHandlers.ts';

describe('V4.2 Phase 01 — Release Metadata & Budget', () => {
  it('syncs package.json, src/version.ts, and server health version to 4.5.0 with 12/12 function budget', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    assert.equal(pkg.name, 'vinaoffice-ai');
    assert.equal(pkg.version, '4.5.0');
    assert.equal(APP_VERSION, '4.5.0');
    assert.equal(APP_DEPLOYMENT_VERSION, '4.5.0');
    assert.equal(SERVERLESS_FUNCTION_COUNT, 12);
    assert.ok(pkg.dependencies['react-is'], 'react-is fix must remain present');
    assert.ok(String(pkg.devDependencies.esbuild).includes('0.28'), 'esbuild 0.28 fix must remain present');
  });
});

describe('V4.2 Phase 02 — Unified 6-Group Application Shell', () => {
  it('defines all 6 required navigation groups with valid deep links and non-empty items', () => {
    const expectedOrder = [
      'productivity',
      'workspace',
      'connect',
      'ai_studio',
      'utilities',
      'business',
    ];
    assert.deepEqual(
      APP_NAVIGATION_GROUPS.map((g) => g.id),
      expectedOrder
    );
    const items = getAllShellNavItems();
    assert.ok(items.length >= 25);
    const uniqueIds = new Set(items.map((i) => i.id));
    assert.equal(uniqueIds.size, items.length, 'Shell nav item ids must be unique');
    for (const item of items) {
      assert.ok(item.deepLink.startsWith('/?section='), `Invalid deepLink for ${item.id}`);
    }
  });

  it('manages pinned favorites, recent tools, and onboarding checklist deterministically', () => {
    const pinned = togglePinnedAppId(DEFAULT_SHELL_PREFS, 'vinacrm');
    assert.ok(pinned.pinnedIds.includes('vinacrm'));
    const unpinned = togglePinnedAppId(pinned, 'vinacrm');
    assert.ok(!unpinned.pinnedIds.includes('vinacrm'));

    const recent = recordRecentAppId(recordRecentAppId(DEFAULT_SHELL_PREFS, 'vinadoc'), 'vinaslide');
    assert.deepEqual(recent.recentIds.slice(0, 2), ['vinaslide', 'vinadoc']);

    assert.equal(ONBOARDING_CHECKLIST_ITEMS.length, 5);
    const done = toggleOnboardingItem(DEFAULT_SHELL_PREFS, 'create_first_doc');
    assert.ok(done.completedOnboardingIds.includes('create_first_doc'));
  });
});

describe('V4.2 Phase 07 — VinaDrive Vault V3 Compatibility & Verified Restore', () => {
  it('supports tags, favorites, diacritic-insensitive search, duplicate detection, and verified backup restore', async () => {
    const owner = 'v42_owner_a';
    const otherOwner = 'v42_owner_b';
    const payloadA = new TextEncoder().encode('Hợp đồng mẫu V4.2 bảo mật nội bộ');
    const payloadB = new TextEncoder().encode('Báo cáo tài chính khác biệt');

    const f1 = await saveLocalDriveFile({ id: 'v42_f1', name: 'Hợp đồng Alpha.txt', bytes: payloadA, ownerUid: owner, folder: 'Pháp lý' });
    const f2 = await saveLocalDriveFile({ id: 'v42_f2', name: 'Bản sao Alpha.txt', bytes: payloadA, ownerUid: owner, folder: 'Lưu trữ' });
    const f3 = await saveLocalDriveFile({ id: 'v42_f3', name: 'Báo cáo Quý 4.txt', bytes: payloadB, ownerUid: owner, folder: 'Tài chính' });

    assert.equal(f1.schemaVersion, 3);
    assert.equal(await toggleLocalDriveFavorite('v42_f1', owner), true);
    assert.equal(await updateLocalDriveTags('v42_f1', ['HopDong', 'QuanTrong', 'HopDong'], owner), true);

    const hits = await searchLocalDriveFiles('hop dong alpha', { ownerUid: owner, favoritesOnly: true });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].id, 'v42_f1');
    assert.deepEqual(hits[0].tags, ['HopDong', 'QuanTrong']);

    const dups = await findDuplicateLocalFiles(owner);
    assert.equal(dups.length, 1);
    assert.equal(dups[0].reclaimableBytes, payloadA.byteLength);

    // Export V3 backup JSON & test skip vs keep_both
    const backupV3 = await exportLocalDriveBackupJson(owner);
    const parsedV3 = JSON.parse(backupV3);
    assert.equal(parsedV3.schema, 'vinaoffice.local_drive_backup.v3');

    const skipRes = await restoreLocalDriveBackupJson(backupV3, { ownerUid: owner, conflictStrategy: 'skip' });
    assert.equal(skipRes.ok, true);
    assert.equal(skipRes.skippedCount, 3);
    assert.equal(skipRes.restoredCount, 0);

    // Restore corrupted checksum must fail honestly
    const tampered = JSON.parse(backupV3);
    tampered.files[0].sha256 = '0'.repeat(64);
    const badRes = await restoreLocalDriveBackupJson(JSON.stringify(tampered), { ownerUid: owner, conflictStrategy: 'overwrite' });
    assert.equal(badRes.ok, false);
    assert.equal(badRes.failedChecksumCount, 1);

    // Restore backward-compatible V2 backup JSON to a different isolated user
    const v2Bytes = new TextEncoder().encode('Legacy V2 payload');
    const v2Sha = await computeBytesSha256Hex(v2Bytes);
    const v2Backup = JSON.stringify({
      schema: 'vinaoffice.local_drive_backup.v2',
      exportedAt: new Date().toISOString(),
      ownerUid: otherOwner,
      fileCount: 1,
      files: [{
        id: 'v42_legacy_v2',
        name: 'Legacy.txt',
        folder: 'Cũ',
        sha256: v2Sha,
        base64: Buffer.from(v2Bytes).toString('base64'),
      }],
    });
    const v2Res = await restoreLocalDriveBackupJson(v2Backup, { ownerUid: otherOwner, conflictStrategy: 'skip' });
    assert.equal(v2Res.ok, true);
    assert.equal(v2Res.schemaDetected, 'vinaoffice.local_drive_backup.v2');
    assert.equal(v2Res.restoredCount, 1);
    assert.equal(await getLocalDriveFile('v42_legacy_v2', owner), null, 'Owner A must not read Owner B restored file');

    // Cleanup
    await deleteLocalDriveFile(f1.id, owner);
    await deleteLocalDriveFile(f2.id, owner);
    await deleteLocalDriveFile(f3.id, owner);
    await deleteLocalDriveFile('v42_legacy_v2', otherOwner);
  });
});

describe('V4.2 Phases 08–12 — Connected Workflows, 75 Utilities, 12 Templates & 10 Commercial Services', () => {
  it('filters connected workflow relations so private linked objects never leak across accounts', () => {
    const meeting: WorkObjectRef = { kind: 'meeting', id: 'm1', title: 'Họp giao ban', ownerId: 'u1', scope: 'company', orgId: 'org1' };
    const minutesPrivate: WorkObjectRef = { kind: 'doc', id: 'd1', title: 'Biên bản mật', ownerId: 'u1', scope: 'personal' };
    const taskShared: WorkObjectRef = { kind: 'task', id: 't1', title: 'Giao việc chung', ownerId: 'u1', scope: 'company', orgId: 'org1' };

    const plan = buildMeetingToActionWorkflow({
      meeting,
      minutesDoc: minutesPrivate,
      tasks: [taskShared],
      actorUid: 'u1',
    });

    const u1Visible = filterAuthorizedRelations({
      relations: plan.createdLinks,
      catalog: [meeting, minutesPrivate, taskShared],
      actorUid: 'u1',
      actorOrgId: 'org1',
    });
    assert.equal(u1Visible.length, plan.createdLinks.length);

    const u2Visible = filterAuthorizedRelations({
      relations: plan.createdLinks,
      catalog: [meeting, minutesPrivate, taskShared],
      actorUid: 'u2',
      actorOrgId: 'org1',
    });
    assert.equal(u2Visible.length, 0, 'Relations touching personal doc owned by u1 must be hidden from u2');
  });

  it('preserves all 75 registered utilities and 12 reference-only Vietnamese template categories', () => {
    const tools = getAllRegisteredTools();
    assert.equal(tools.length, 75);
    assert.ok(getRelatedTools('vina_meet_room', 3).length >= 2);

    assert.equal(TEMPLATE_CATEGORIES.length, 12);
    assert.equal(VIETNAMESE_TEMPLATE_HUB_CATALOG.length, 12);
    for (const tpl of VIETNAMESE_TEMPLATE_HUB_CATALOG) {
      assert.equal(tpl.isReferenceOnly, true);
      assert.ok(tpl.disclaimerVi.length > 20);
      assert.ok(tpl.inputsRequired.length >= 2);
    }
  });

  it('exposes all 10 explicit commercial services with activation checklists and locks them safely when unconfigured', () => {
    const caps = buildRuntimeCapabilities({ ai: { configured: false }, storage: { configured: false, durable: false } }, true);
    const serviceIds = caps.map((c) => c.id);
    for (const requiredId of [
      'ai_gateway',
      'durable_object_storage',
      'distributed_rate_limit',
      'turn_sfu_scaling',
      'transactional_email',
      'transactional_sms',
      'payment_gateway',
      'einvoice_integration',
      'enterprise_sso',
      'nexo_erp_live',
    ]) {
      const cap = caps.find((c) => c.id === requiredId);
      assert.ok(cap, `Missing capability: ${requiredId}`);
      assert.equal(cap.enabled, false, `${requiredId} must stay disabled without configuration`);
      assert.ok(cap.activationChecklistVi && cap.activationChecklistVi.length >= 3, `${requiredId} must have activation checklist`);
      assert.ok(['CONFIG_REQUIRED', 'BLOCKED', 'PLANNED'].includes(cap.status));
    }
    assert.ok(serviceIds.length >= 14);
  });
});
