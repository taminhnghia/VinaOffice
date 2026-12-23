import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  extractBase64MediaPart,
  stripBase64FromPayload,
} from '../api/_lib/aiGateway.ts';
import {
  APP_DEPLOYMENT_VERSION,
  DISPATCHED_AI_ROUTE_MAP,
  dispatchApiRoute,
  isAuthorizedForStorageKey,
  SERVERLESS_FUNCTION_COUNT,
} from '../api/_lib/aiRouteHandlers.ts';
import {
  buildRuntimeCapabilities,
  getOperatingModeSummary,
} from '../src/config/runtimeCapabilities.ts';
import {
  deleteLocalDriveFile,
  exportLocalDriveBackupJson,
  getLocalDriveFile,
  getSyncStateLabelVi,
  listLocalDriveFiles,
  moveLocalDriveFile,
  renameLocalDriveFile,
  saveLocalDriveFile,
  trashLocalDriveFile,
  verifyLocalDriveFileIntegrity,
} from '../src/services/localIndexedDbStorage.ts';

function makeJsonPost(route: string, body: unknown): Request {
  return new Request(`https://www.vinaoffice.asia/api/${route}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://www.vinaoffice.asia',
    },
    body: JSON.stringify(body),
  });
}

describe('V4.1 Runtime Capabilities & Operating Modes', () => {
  it('locks commercial features by default and reports accurate activeMode summary', () => {
    const capsLocal = buildRuntimeCapabilities(null, false);
    assert.equal(getOperatingModeSummary(capsLocal).activeMode, 'local');
    assert.equal(getOperatingModeSummary(capsLocal).commercialReady, 0);

    const capsConnected = buildRuntimeCapabilities(
      {
        version: '4.1.0',
        ai: { configured: false },
        storage: { configured: false, durable: false },
        rateLimit: { configured: false },
        turn: { configured: false },
        erp: { configured: false },
      },
      true
    );
    const summary = getOperatingModeSummary(capsConnected);
    assert.equal(summary.activeMode, 'connected');
    assert.equal(summary.commercialReady, 0);

    const payment = capsConnected.find((c) => c.id === 'payment_gateway');
    assert.equal(payment?.enabled, false);
    assert.equal(payment?.status, 'CONFIG_REQUIRED');

    const storage = capsConnected.find((c) => c.id === 'durable_object_storage');
    assert.equal(storage?.enabled, false);
    assert.equal(storage?.status, 'CONFIG_REQUIRED');

    const erp = capsConnected.find((c) => c.id === 'nexo_erp_live');
    assert.equal(erp?.enabled, false);
    assert.equal(erp?.status, 'BLOCKED');
  });
});

describe('V4.1 Health Endpoint & Deployment Metadata', () => {
  it('exposes version 4.5.0, commitSha, serverlessFunctionCount=12, turn and operatingModes', async () => {
    assert.equal(APP_DEPLOYMENT_VERSION, '4.5.0');
    assert.equal(SERVERLESS_FUNCTION_COUNT, 12);

    const req = new Request('https://www.vinaoffice.asia/api/health', { method: 'GET' });
    const res = await dispatchApiRoute(req, 'health');
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      ok?: boolean;
      version?: string;
      commitSha?: string;
      serverlessFunctionCount?: number;
      turn?: { configured?: boolean };
      operatingModes?: { local?: boolean; connected?: boolean; commercialReady?: boolean };
    };
    assert.equal(data.ok, true);
    assert.equal(data.version, '4.5.0');
    assert.equal(typeof data.commitSha, 'string');
    assert.equal(data.serverlessFunctionCount, 12);
    assert.equal(typeof data.turn?.configured, 'boolean');
    assert.equal(data.operatingModes?.local, true);
  });
});

describe('V4.1 AI API Contracts & Multimodal Hygiene', () => {
  it('strips base64 binary fields from text prompts and extracts clean multimodal media parts', () => {
    const sampleDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const part = extractBase64MediaPart(sampleDataUrl, 'image/jpeg', 'image');
    assert.ok(part);
    assert.equal(part.mimeType, 'image/png');
    assert.equal(part.kind, 'image');
    assert.ok(part.base64Data.length > 20 && !part.base64Data.startsWith('data:'));

    const longAudio = 'data:audio/webm;base64,' + 'A'.repeat(120);
    const longFile = 'B'.repeat(120);
    const cleaned = stripBase64FromPayload({
      prompt: 'Trích xuất bảng doanh thu',
      imageBase64: sampleDataUrl,
      audioBase64: longAudio,
      fileBase64: longFile,
      title: 'Hóa đơn 01',
    });
    assert.equal(cleaned.prompt, 'Trích xuất bảng doanh thu');
    assert.equal(cleaned.title, 'Hóa đơn 01');
    assert.match(String(cleaned.imageBase64), /^\[binary:\d+chars_attached_multimodally\]$/);
    assert.match(String(cleaned.audioBase64), /^\[binary:\d+chars_attached_multimodally\]$/);
    assert.match(String(cleaned.fileBase64), /^\[binary:\d+chars_attached_multimodally\]$/);
  });

  it('honors frontend schemas for all 28 dispatched routes without false 400 or fake AI success', async () => {
    const savedKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      // 1. ai/apex/translate accepts { mode, targetLang, payload } (no text field required)
      const trRes = await dispatchApiRoute(
        makeJsonPost('ai/apex/translate', {
          mode: 'slide',
          targetLang: 'en',
          payload: [{ id: 's1', text: 'Báo cáo quý 4' }],
        }),
        'ai/apex/translate'
      );
      assert.equal(trRes.status, 503);
      const trData = (await trRes.json()) as { code?: string; processedByAi?: boolean };
      assert.equal(trData.code, 'CONFIG_REQUIRED');
      assert.equal(trData.processedByAi, false);

      // 2. ai/apex/nl2formula accepts { query }
      const nlRes = await dispatchApiRoute(
        makeJsonPost('ai/apex/nl2formula', { query: 'Tính tổng doanh thu cột C' }),
        'ai/apex/nl2formula'
      );
      assert.equal(nlRes.status, 200);
      const nlData = (await nlRes.json()) as { ok?: boolean; mode?: string };
      assert.equal(nlData.ok, true);
      assert.equal(nlData.mode, 'local_fallback');

      // 3. Strict media routes return honest 503 CONFIG_REQUIRED with processedByAi=false
      const strictRoutes = [
        'ai/excel-ocr',
        'ai/ocr-extract',
        'ai/batch-invoice-ocr',
        'ai/vat-invoice-scan',
        'ai/id-extract',
        'ai/meeting-diarize',
      ];
      for (const route of strictRoutes) {
        const res = await dispatchApiRoute(
          makeJsonPost(route, { imageBase64: 'data:image/png;base64,AAAA', prompt: 'scan' }),
          route
        );
        assert.equal(res.status, 503, `Expected 503 CONFIG_REQUIRED for ${route}`);
        const json = (await res.json()) as { code?: string; processedByAi?: boolean };
        assert.equal(json.code, 'CONFIG_REQUIRED');
        assert.equal(json.processedByAi, false);
      }

      // 4. ai/meeting-minutes with audioBase64 must return 503 CONFIG_REQUIRED (never fake transcription)
      const mmRes = await dispatchApiRoute(
        makeJsonPost('ai/meeting-minutes', { audioBase64: `data:audio/webm;base64,${'A'.repeat(40)}` }),
        'ai/meeting-minutes'
      );
      assert.equal(mmRes.status, 503);

      // 5. Verify all 28 dispatched routes respond cleanly with valid JSON
      assert.equal(DISPATCHED_AI_ROUTE_MAP.size, 28);
      for (const route of DISPATCHED_AI_ROUTE_MAP.keys()) {
        const res = await dispatchApiRoute(
          makeJsonPost(route, { text: 'Nội dung mẫu', prompt: 'Tóm tắt', query: 'Tổng cột B' }),
          route
        );
        assert.ok(res.status === 200 || res.status === 503, `Unexpected status ${res.status} on ${route}`);
        const payload = (await res.json()) as Record<string, unknown>;
        assert.equal(typeof payload, 'object');
      }
    } finally {
      if (savedKey !== undefined) process.env.GEMINI_API_KEY = savedKey;
    }
  });
});

describe('V4.1 Storage Signing Ownership & Account-Isolated Local Vault', () => {
  it('authorizes only caller-owned prefixes and rejects cross-account/traversal keys', async () => {
    assert.equal(isAuthorizedForStorageKey('user_a', 'users/user_a/report.pdf'), true);
    assert.equal(isAuthorizedForStorageKey('user_a', 'drive/user_a/contracts/hd01.docx'), true);
    assert.equal(isAuthorizedForStorageKey('user_a', 'vinabook/media/user_a/photo.png'), true);

    // Cross-account & traversal MUST be rejected
    assert.equal(isAuthorizedForStorageKey('user_a', 'users/user_b/secret.pdf'), false);
    assert.equal(isAuthorizedForStorageKey('user_a', 'drive/user_b/salary.xlsx'), false);
    assert.equal(isAuthorizedForStorageKey('user_a', 'users/user_a/../user_b/secret.pdf'), false);
    assert.equal(isAuthorizedForStorageKey('', 'users/user_a/report.pdf'), false);

    // Without auth token, POST /api/storage/sign rejects with 401
    const unauth = await dispatchApiRoute(
      makeJsonPost('storage/sign', { key: 'users/user_a/report.pdf' }),
      'storage/sign'
    );
    assert.ok(unauth.status === 401 || unauth.status === 503);
  });

  it('isolates local vault files by ownerUid and supports rename, move, versioning, integrity & backup export', async () => {
    const fileId = `v41_test_${Date.now()}`;
    const v1Bytes = new TextEncoder().encode('VinaOffice V4.1 Nội dung gốc');
    const savedV1 = await saveLocalDriveFile({
      id: fileId,
      name: 'bao_cao_v1.txt',
      contentType: 'text/plain',
      bytes: v1Bytes,
      ownerUid: 'acct_owner_1',
      workspaceScope: 'personal',
      folder: 'Tài liệu',
    });
    assert.equal(savedV1.syncState, 'memory_temp'); // Node env has no IndexedDB -> honest label
    assert.equal(savedV1.version, 1);
    assert.ok(getSyncStateLabelVi('memory_temp').length > 0);

    // Save v2 -> versionHistory increments
    const v2Bytes = new TextEncoder().encode('VinaOffice V4.1 Nội dung cập nhật');
    const savedV2 = await saveLocalDriveFile({
      id: fileId,
      name: 'bao_cao_v1.txt',
      contentType: 'text/plain',
      bytes: v2Bytes,
      ownerUid: 'acct_owner_1',
      workspaceScope: 'personal',
      folder: 'Tài liệu',
    });
    assert.equal(savedV2.version, 2);
    assert.equal((savedV2.versionHistory || []).length, 2);

    // Cross-account isolation: acct_other_2 CANNOT read, rename, move, trash, or delete acct_owner_1's file
    assert.equal(await getLocalDriveFile(fileId, 'acct_other_2'), null);
    assert.equal(await renameLocalDriveFile(fileId, 'hacked.txt', 'acct_other_2'), false);
    assert.equal(await moveLocalDriveFile(fileId, 'Stolen', 'acct_other_2'), false);
    assert.equal(await trashLocalDriveFile(fileId, false, 'acct_other_2'), false);
    assert.equal(await deleteLocalDriveFile(fileId, 'acct_other_2'), false);

    // Owner operations succeed
    const listOwner = await listLocalDriveFiles({ ownerUid: 'acct_owner_1' });
    assert.ok(listOwner.some((f) => f.id === fileId));
    const listOther = await listLocalDriveFiles({ ownerUid: 'acct_other_2' });
    assert.equal(listOther.some((f) => f.id === fileId), false);

    assert.equal(await renameLocalDriveFile(fileId, 'bao_cao_cuoi.txt', 'acct_owner_1'), true);
    assert.equal(await moveLocalDriveFile(fileId, 'Báo cáo 2026', 'acct_owner_1'), true);

    const updated = await getLocalDriveFile(fileId, 'acct_owner_1');
    assert.equal(updated?.meta.name, 'bao_cao_cuoi.txt');
    assert.equal(updated?.meta.folder, 'Báo cáo 2026');

    const integrity = await verifyLocalDriveFileIntegrity(fileId, 'acct_owner_1');
    assert.equal(integrity.ok, true);

    const backupRaw = await exportLocalDriveBackupJson('acct_owner_1');
    const backup = JSON.parse(backupRaw) as { files: Array<{ id: string; name: string }> };
    assert.ok(backup.files.some((f) => f.id === fileId && f.name === 'bao_cao_cuoi.txt'));

    const backupOther = JSON.parse(await exportLocalDriveBackupJson('acct_other_2')) as {
      files: Array<{ id: string }>;
    };
    assert.equal(backupOther.files.some((f) => f.id === fileId), false);

    // Cleanup
    assert.equal(await deleteLocalDriveFile(fileId, 'acct_owner_1'), true);
  });
});
