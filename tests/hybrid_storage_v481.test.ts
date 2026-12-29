import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  DEFAULT_SUPABASE_BUCKET,
  SUPABASE_MAX_UPLOAD_BYTES_DEFAULT,
  SupabaseStorageProvider,
  buildServerControlledObjectKey,
  evaluateQuotaAlertLevel,
  resolveSupabaseStorageConfig,
  sanitizeOriginalFileName,
  validateSupabaseBaseUrl,
  validateUploadFileSpec,
} from '../api/_lib/supabaseStorageProvider.ts';
import { getStorageReadiness, sanitizeStorageKey } from '../api/_lib/storageAdapter.ts';
import { resolveFirebaseProjectId, resolveFirestoreDatabaseId } from '../api/_lib/auth.ts';
import { dispatchApiRoute, isAuthorizedForStorageKey } from '../api/_lib/aiRouteHandlers.ts';

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules' && entry.name !== 'dist') out.push(...collectFiles(full));
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('V4.8.1 Hybrid Storage — Supabase Provider & Security Gates', () => {
  it('validates SUPABASE_URL strictly (HTTPS only, SSRF hosts blocked) and never exposes secrets', () => {
    assert.equal(validateSupabaseBaseUrl('https://sokpnkjdhnrucybixmo.supabase.co/'), 'https://sokpnkjdhnrucybixmo.supabase.co');
    assert.equal(validateSupabaseBaseUrl('http://sokpnkjdhnrucybixmo.supabase.co'), null);
    assert.equal(validateSupabaseBaseUrl('https://localhost:54321'), null);
    assert.equal(validateSupabaseBaseUrl('https://127.0.0.1/'), null);
    assert.equal(validateSupabaseBaseUrl('https://169.254.169.254/latest/meta-data'), null);
    assert.equal(validateSupabaseBaseUrl('https://10.0.0.5/'), null);

    const fakeSecret = 'sb_secret_TEST_ONLY_NEVER_LEAK_123456';
    const env = {
      SUPABASE_URL: 'https://example-proj.supabase.co',
      SUPABASE_STORAGE_BUCKET: DEFAULT_SUPABASE_BUCKET,
      SUPABASE_SECRET_KEY: fakeSecret,
    } as NodeJS.ProcessEnv;

    const cfg = resolveSupabaseStorageConfig(env);
    assert.equal(cfg.ok, true);

    const readiness = getStorageReadiness(env);
    assert.equal(readiness.provider, 'supabase');
    assert.equal(readiness.durable, true);
    assert.equal(readiness.configured, true);
    assert.equal(readiness.directUploadSupported, true);
    assert.equal(readiness.privateBucketExpected, true);
    assert.equal(readiness.bucket, 'vinaoffice-files');
    assert.equal(readiness.maxUploadBytes, SUPABASE_MAX_UPLOAD_BYTES_DEFAULT);
    assert.equal(JSON.stringify(readiness).includes(fakeSecret), false);
  });

  it('keeps SUPABASE_SECRET_KEY strictly server-only (zero env reads, VITE_/NEXT_PUBLIC_ refs, or hardcoded tokens in src/)', () => {
    for (const file of collectFiles('src')) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(/process\.env\.SUPABASE_SECRET_KEY|import\.meta\.env\.SUPABASE_SECRET_KEY/.test(content), false, `Client env read of SUPABASE_SECRET_KEY in ${file}`);
      assert.equal(content.includes('VITE_SUPABASE_SECRET'), false, `VITE_ secret leaked in ${file}`);
      assert.equal(content.includes('NEXT_PUBLIC_SUPABASE_SECRET'), false, `NEXT_PUBLIC_ secret leaked in ${file}`);
      assert.equal(/sb_secret_[A-Za-z0-9]{8,}/.test(content), false, `Hardcoded Supabase secret token in ${file}`);
    }
    const envEx = fs.readFileSync('.env.example', 'utf8');
    assert.ok(envEx.includes('SUPABASE_URL='));
    assert.ok(envEx.includes('SUPABASE_STORAGE_BUCKET='));
    assert.ok(envEx.includes('SUPABASE_SECRET_KEY='));
  });

  it('enforces 10 MB/file cap, safe filenames, MIME allowlist, and blocks dangerous extensions', () => {
    const okPdf = validateUploadFileSpec({
      fileName: 'Hợp đồng ROAR Coffee 2027.pdf',
      contentType: 'application/pdf',
      sizeBytes: 2 * 1024 * 1024,
    });
    assert.equal(okPdf.ok, true);
    if (okPdf.ok) assert.equal(okPdf.safeFileName, 'Hop_dong_ROAR_Coffee_2027.pdf');

    const tooLarge = validateUploadFileSpec({
      fileName: 'huge.pdf',
      contentType: 'application/pdf',
      sizeBytes: 11 * 1024 * 1024,
    });
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.code, 'SIZE_EXCEEDED');

    const badMime = validateUploadFileSpec({
      fileName: 'payload.html',
      contentType: 'text/html',
      sizeBytes: 100,
    });
    assert.equal(badMime.ok, false);

    const disguisedExe = validateUploadFileSpec({
      fileName: 'invoice.exe',
      contentType: 'application/pdf',
      sizeBytes: 1024,
    });
    assert.equal(disguisedExe.ok, false);

    assert.equal(sanitizeOriginalFileName('../../secret.svg').blocked, true);
  });

  it('builds server-controlled keys and blocks cross-user IDOR & traversal', () => {
    const keyA = buildServerControlledObjectKey({
      actorUid: 'user_alice',
      module: 'vinasheet',
      safeFileName: 'bao_cao.csv',
      now: new Date('2026-12-28T00:00:00Z'),
      uuid: '11111111-2222-3333-4444-555555555555',
    });
    assert.equal(keyA, 'users/user_alice/vinasheet/2026/12/11111111-2222-3333-4444-555555555555_bao_cao.csv');

    assert.equal(isAuthorizedForStorageKey('user_alice', keyA), true);
    assert.equal(isAuthorizedForStorageKey('user_bob', keyA), false);
    assert.equal(isAuthorizedForStorageKey('user_alice', '../users/user_bob/vinadrive/secret.pdf'), false);
    assert.equal(isAuthorizedForStorageKey('user_alice', 'workspaces/org_roar/vinadocs/2026/12/doc.pdf', []), false);
    // V4.8.2: Workspace membership prefix matching MUST NEVER grant blanket access — per-file ACL is mandatory.
    assert.equal(isAuthorizedForStorageKey('user_alice', 'workspaces/org_roar/vinadocs/2026/12/doc.pdf', ['org_roar']), false);
    assert.equal(sanitizeStorageKey('users/a/../../b'), null);
  });

  it('executes full signed upload, verification, download URL, list, delete, probe & usage measurement via SupabaseStorageProvider', async () => {
    const calls: string[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push(`${init?.method || 'GET'} ${url}`);

      if (url.includes('/storage/v1/bucket/vinaoffice-files')) {
        return new Response(JSON.stringify({ id: 'vinaoffice-files', name: 'vinaoffice-files', public: false }), { status: 200 });
      }
      if (url.includes('/storage/v1/object/upload/sign/')) {
        return new Response(JSON.stringify({ url: '/object/upload/sign/vinaoffice-files/users/u1/vinadrive/test.pdf?token=signed_up_tok' }), { status: 200 });
      }
      if (url.includes('/storage/v1/object/info/authenticated/')) {
        return new Response(JSON.stringify({ size: 2048, contentType: 'application/pdf', eTag: 'etag-1' }), { status: 200 });
      }
      if (url.includes('/storage/v1/object/sign/')) {
        return new Response(JSON.stringify({ signedURL: '/object/sign/vinaoffice-files/users/u1/vinadrive/test.pdf?token=dl_tok' }), { status: 200 });
      }
      if (url.includes('/storage/v1/object/list/')) {
        return new Response(JSON.stringify([
          { name: 'test.pdf', id: 'obj-1', updated_at: '2026-12-28T00:00:00Z', metadata: { size: 2048, mimetype: 'application/pdf' } },
        ]), { status: 200 });
      }
      if (init?.method === 'DELETE' && url.includes('/storage/v1/object/vinaoffice-files')) {
        return new Response(JSON.stringify([{ name: 'users/u1/vinadrive/test.pdf' }]), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    };

    const provider = new SupabaseStorageProvider(
      {
        url: 'https://example-proj.supabase.co',
        bucket: 'vinaoffice-files',
        secretKey: 'sb_secret_MOCK_KEY_FOR_UNIT_TEST',
        maxUploadBytes: SUPABASE_MAX_UPLOAD_BYTES_DEFAULT,
      },
      mockFetch
    );

    const probe = await provider.probeBucket();
    assert.equal(probe.ok, true);
    assert.equal(probe.isPrivate, true);

    const up = await provider.createSignedUploadUrl('users/u1/vinadrive/test.pdf');
    assert.equal(up.ok, true);
    if (up.ok) assert.ok(up.signedUrl.startsWith('https://example-proj.supabase.co/storage/v1/'));

    const info = await provider.getObjectInfo('users/u1/vinadrive/test.pdf');
    assert.equal(info.ok, true);
    if (info.ok) {
      assert.equal(info.info.exists, true);
      assert.equal(info.info.sizeBytes, 2048);
    }

    const dl = await provider.createSignedDownloadUrl('users/u1/vinadrive/test.pdf', 99999);
    assert.equal(dl.ok, true);
    if (dl.ok) assert.equal(dl.expiresInSec, 900); // capped to 15m max

    const usage = await provider.measureUsage('users/u1');
    assert.equal(usage.measured, true);
    assert.equal(usage.fileCount, 1);
    assert.equal(usage.totalBytes, 2048);

    const del = await provider.deleteObjects(['users/u1/vinadrive/test.pdf']);
    assert.equal(del.ok, true);
    if (del.ok) assert.equal(del.deletedCount, 1);
    assert.ok(calls.length >= 6);
  });

  it('evaluates quota alert levels at 70%, 85%, and 95% accurately', () => {
    assert.equal(evaluateQuotaAlertLevel(500, 1000).level, 'ok');
    assert.equal(evaluateQuotaAlertLevel(700, 1000).level, 'warn_70');
    assert.equal(evaluateQuotaAlertLevel(850, 1000).level, 'warn_85');
    assert.equal(evaluateQuotaAlertLevel(950, 1000).level, 'critical_95');
  });

  it('resolves Named Firestore Database ID consistently with firebase-applet-config.json', () => {
    assert.equal(resolveFirebaseProjectId({} as NodeJS.ProcessEnv), 'ai-studio-applet-webapp-13c4d');
    assert.equal(resolveFirestoreDatabaseId({} as NodeJS.ProcessEnv), 'ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5');
    assert.equal(resolveFirestoreDatabaseId({ FIRESTORE_DATABASE_ID: 'custom-db' } as NodeJS.ProcessEnv), 'custom-db');
  });

  it('rejects unauthenticated requests on all protected storage routes and preserves 12/12 Vercel serverless functions', async () => {
    for (const [route, method] of [
      ['storage/upload-init', 'POST'],
      ['storage/upload-complete', 'POST'],
      ['storage/download-url', 'POST'],
      ['storage/delete', 'POST'],
      ['storage/list', 'GET'],
      ['storage/probe', 'GET'],
    ] as const) {
      const req = new Request(`https://www.vinaoffice.asia/api/${route}`, {
        method,
        ...(method === 'POST' ? { headers: { 'Content-Type': 'application/json' }, body: '{}' } : {}),
      });
      const resp = await dispatchApiRoute(req, route);
      assert.equal(resp.status, 401, `Expected 401 for unauthenticated ${method} /api/${route}, got ${resp.status}`);
    }

    const serverlessEntrypoints = collectFiles('api').filter((f) => !f.replace(/\\/g, '/').includes('api/_lib/'));
    assert.equal(serverlessEntrypoints.length, 12, `Expected 12/12 Vercel serverless functions, got ${serverlessEntrypoints.length}`);
  });
});
