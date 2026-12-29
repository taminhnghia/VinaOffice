import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  InMemoryStorageMetadataRepository,
  evaluateStorageFileAccess,
  resolveRuntimeStorageMetadataRepository,
  verifyUploadedMimeCompatibility,
  detectDangerousMagicBytes,
  type StorageObjectAclRecord,
} from '../api/_lib/storageAccessControl.ts';
import {
  SUPABASE_MAX_UPLOAD_BYTES_DEFAULT,
  SupabaseStorageProvider,
} from '../api/_lib/supabaseStorageProvider.ts';
import { dispatchApiRoute, type DispatchApiDeps } from '../api/_lib/aiRouteHandlers.ts';
import type { VerifiedAuthUser } from '../api/_lib/auth.ts';

interface MockObjectState {
  sizeBytes: number;
  contentType: string;
  etag?: string;
}

function createMockSupabase(initialObjects: Record<string, MockObjectState> = {}) {
  const objects = new Map<string, MockObjectState>(Object.entries(initialObjects));
  const deletedKeys: string[] = [];

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/storage/v1/bucket/')) {
      return new Response(JSON.stringify({ id: 'vinaoffice-files', name: 'vinaoffice-files', public: false }), { status: 200 });
    }
    if (url.includes('/storage/v1/object/upload/sign/')) {
      const key = decodeURIComponent(url.split('/storage/v1/object/upload/sign/vinaoffice-files/')[1] || '');
      return new Response(
        JSON.stringify({ url: `/object/upload/sign/vinaoffice-files/${key}?token=up_tok_test` }),
        { status: 200 }
      );
    }
    if (url.includes('/storage/v1/object/info/authenticated/')) {
      const key = decodeURIComponent(url.split('/storage/v1/object/info/authenticated/vinaoffice-files/')[1] || '');
      const obj = objects.get(key);
      if (!obj) return new Response(JSON.stringify({ error: 'Not Found' }), { status: 404 });
      return new Response(
        JSON.stringify({
          size: obj.sizeBytes,
          contentType: obj.contentType,
          eTag: obj.etag || 'etag-mock',
          lastModified: '2026-12-28T00:00:00Z',
        }),
        { status: 200 }
      );
    }
    if (url.includes('/storage/v1/object/sign/')) {
      const key = decodeURIComponent(url.split('/storage/v1/object/sign/vinaoffice-files/')[1] || '');
      return new Response(
        JSON.stringify({ signedURL: `/object/sign/vinaoffice-files/${key}?token=dl_tok_test` }),
        { status: 200 }
      );
    }
    if (init?.method === 'DELETE' && url.includes('/storage/v1/object/vinaoffice-files')) {
      const body = JSON.parse(String(init.body || '{}')) as { prefixes?: string[] };
      const removed: Array<{ name: string }> = [];
      for (const p of body.prefixes || []) {
        deletedKeys.push(p);
        if (objects.delete(p)) removed.push({ name: p });
      }
      return new Response(JSON.stringify(removed), { status: 200 });
    }
    return new Response('not mocked', { status: 404 });
  };

  const provider = new SupabaseStorageProvider(
    {
      url: 'https://example-proj.supabase.co',
      bucket: 'vinaoffice-files',
      secretKey: 'sb_secret_V482_TEST_ONLY',
      maxUploadBytes: SUPABASE_MAX_UPLOAD_BYTES_DEFAULT,
    },
    mockFetch
  );

  return { provider, objects, deletedKeys };
}

function createFakeAuthVerifier(users: Record<string, VerifiedAuthUser>) {
  return async (token: string) => {
    const user = users[token];
    if (!user) return { ok: false as const, reason: 'INVALID_TOKEN' };
    return { ok: true as const, user };
  };
}

function jsonPost(route: string, body: unknown, token?: string): Request {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return new Request(`https://www.vinaoffice.asia/api/${route}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

function authedGet(routeWithQuery: string, token?: string): Request {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  return new Request(`https://www.vinaoffice.asia/api/${routeWithQuery}`, {
    method: 'GET',
    headers,
  });
}

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules' && entry.name !== 'dist') out.push(...collectFiles(full));
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('V4.8.2 Production Closure — Per-File ACL, Upload Intents & Cross-Tenant Isolation', () => {
  const alice: VerifiedAuthUser = { uid: 'uid_alice', email: 'alice@roar.vn', emailVerified: true, source: 'firebase_id_token' };
  const bob: VerifiedAuthUser = { uid: 'uid_bob', email: 'bob@roar.vn', emailVerified: true, source: 'firebase_id_token' };
  const charlie: VerifiedAuthUser = { uid: 'uid_charlie', email: 'charlie@other.vn', emailVerified: true, source: 'firebase_id_token' };
  const admin: VerifiedAuthUser = { uid: 'uid_admin', email: 'tmn26101980@gmail.com', emailVerified: true, source: 'firebase_id_token' };

  function makeEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
    return {
      NODE_ENV: 'test',
      SUPABASE_URL: 'https://example-proj.supabase.co',
      SUPABASE_STORAGE_BUCKET: 'vinaoffice-files',
      SUPABASE_SECRET_KEY: 'sb_secret_V482_TEST_ONLY',
      OWNER_ADMIN_EMAILS: 'tmn26101980@gmail.com',
      ...extra,
    } as NodeJS.ProcessEnv;
  }

  function makeDeps(repo: InMemoryStorageMetadataRepository, supa: ReturnType<typeof createMockSupabase>, env?: NodeJS.ProcessEnv): DispatchApiDeps {
    return {
      storageMetaRepo: repo,
      supabaseProvider: supa.provider,
      verifyToken: createFakeAuthVerifier({
        tok_alice: alice,
        tok_bob: bob,
        tok_charlie: charlie,
        tok_admin: admin,
      }),
      env: env ?? makeEnv(),
    };
  }

  it('enforces per-file ACL between two members of the SAME workspace (private hidden, grant viewer/editor/manager, immediate revoke)', async () => {
    const repo = new InMemoryStorageMetadataRepository();
    repo.seedWorkspaceMembership({ workspaceId: 'ws_roar', uid: 'uid_alice', orgId: 'org_roar', role: 'editor', status: 'active', isWorkspaceOwner: false });
    repo.seedWorkspaceMembership({ workspaceId: 'ws_roar', uid: 'uid_bob', orgId: 'org_roar', role: 'owner', status: 'active', isWorkspaceOwner: true });
    repo.seedWorkspaceMembership({ workspaceId: 'ws_other', uid: 'uid_charlie', orgId: 'org_other', role: 'owner', status: 'active', isWorkspaceOwner: true });

    const supa = createMockSupabase();
    const deps = makeDeps(repo, supa);

    // 1. Alice uploads a PRIVATE file inside ws_roar
    const initResp = await dispatchApiRoute(
      jsonPost('storage/upload-init', {
        fileName: 'bang_luong_Q4.pdf',
        contentType: 'application/pdf',
        sizeBytes: 4096,
        module: 'vinadocs',
        workspaceId: 'ws_roar',
        visibility: 'private',
      }, 'tok_alice'),
      'storage/upload-init',
      deps
    );
    assert.equal(initResp.status, 200);
    const initData = (await initResp.json()) as { intentId: string; key: string };
    assert.ok(initData.intentId.startsWith('ui_'));
    assert.ok(initData.key.startsWith('workspaces/ws_roar/vinadocs/'));

    // Simulate direct PUT upload into Supabase private bucket
    supa.objects.set(initData.key, { sizeBytes: 4096, contentType: 'application/pdf', etag: 'etag-4096' });

    // Bob (even workspace owner!) cannot finalize Alice's upload intent
    const hijackResp = await dispatchApiRoute(
      jsonPost('storage/upload-complete', { intentId: initData.intentId, key: initData.key }, 'tok_bob'),
      'storage/upload-complete',
      deps
    );
    assert.equal(hijackResp.status, 403);

    // Alice finalizes her own upload intent
    const completeResp = await dispatchApiRoute(
      jsonPost('storage/upload-complete', { intentId: initData.intentId, key: initData.key }, 'tok_alice'),
      'storage/upload-complete',
      deps
    );
    assert.equal(completeResp.status, 200);
    const completeData = (await completeResp.json()) as { ok: boolean; fileId: string; visibility: string };
    assert.equal(completeData.ok, true);
    assert.equal(completeData.visibility, 'private');

    // 2. Bob (active member & workspace owner!) MUST NOT see or read Alice's private file
    const bobList1 = await dispatchApiRoute(authedGet('storage/list?workspaceId=ws_roar', 'tok_bob'), 'storage/list', deps);
    assert.equal(bobList1.status, 200);
    const bobList1Data = (await bobList1.json()) as { entries: Array<{ key: string }> };
    assert.equal(bobList1Data.entries.some((e) => e.key === initData.key), false);

    const bobDlDenied = await dispatchApiRoute(jsonPost('storage/download-url', { key: initData.key }, 'tok_bob'), 'storage/download-url', deps);
    assert.equal(bobDlDenied.status, 403);
    const bobDelDenied = await dispatchApiRoute(jsonPost('storage/delete', { keys: [initData.key] }, 'tok_bob'), 'storage/delete', deps);
    assert.equal(bobDelDenied.status, 403);
    const bobAclDenied = await dispatchApiRoute(
      jsonPost('storage/acl', { key: initData.key, action: 'grant', targetUid: 'uid_bob', role: 'manager' }, 'tok_bob'),
      'storage/acl',
      deps
    );
    assert.equal(bobAclDenied.status, 403);

    // 3. Cross-tenant Charlie CANNOT list ws_roar or download Alice's file
    const charlieList = await dispatchApiRoute(authedGet('storage/list?workspaceId=ws_roar', 'tok_charlie'), 'storage/list', deps);
    assert.equal(charlieList.status, 403);
    const charlieDl = await dispatchApiRoute(jsonPost('storage/download-url', { key: initData.key }, 'tok_charlie'), 'storage/download-url', deps);
    assert.equal(charlieDl.status, 403);

    // 4. Alice grants Bob explicit VIEWER ACL
    const grantViewer = await dispatchApiRoute(
      jsonPost('storage/acl', { key: initData.key, action: 'grant', targetUid: 'uid_bob', role: 'viewer' }, 'tok_alice'),
      'storage/acl',
      deps
    );
    assert.equal(grantViewer.status, 200);

    const bobList2 = await dispatchApiRoute(authedGet('storage/list?workspaceId=ws_roar', 'tok_bob'), 'storage/list', deps);
    const bobList2Data = (await bobList2.json()) as { entries: Array<{ key: string }> };
    assert.equal(bobList2Data.entries.some((e) => e.key === initData.key), true);

    const bobDlAllowed = await dispatchApiRoute(jsonPost('storage/download-url', { key: initData.key }, 'tok_bob'), 'storage/download-url', deps);
    assert.equal(bobDlAllowed.status, 200);

    // Viewer CANNOT overwrite or delete or change ACL
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/sign', { key: initData.key, scope: 'upload' }, 'tok_bob'), 'storage/sign', deps)).status,
      403
    );
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/delete', { keys: [initData.key] }, 'tok_bob'), 'storage/delete', deps)).status,
      403
    );

    // 5. Alice upgrades Bob to EDITOR -> overwrite allowed, delete still denied
    assert.equal(
      (await dispatchApiRoute(
        jsonPost('storage/acl', { key: initData.key, action: 'grant', targetUid: 'uid_bob', role: 'editor' }, 'tok_alice'),
        'storage/acl',
        deps
      )).status,
      200
    );
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/delete', { keys: [initData.key] }, 'tok_bob'), 'storage/delete', deps)).status,
      403
    );
    const recAfterEditor = await repo.getObjectByKey(initData.key);
    assert.equal(
      evaluateStorageFileAccess({
        actorUid: 'uid_bob',
        action: 'overwrite',
        record: recAfterEditor,
        membership: { workspaceId: 'ws_roar', uid: 'uid_bob', orgId: 'org_roar', role: 'viewer', status: 'active', isWorkspaceOwner: false },
      }).allowed,
      true
    );

    // 6. Alice upgrades Bob to MANAGER -> delete & ACL management allowed
    assert.equal(
      (await dispatchApiRoute(
        jsonPost('storage/acl', { key: initData.key, action: 'grant', targetUid: 'uid_bob', role: 'manager' }, 'tok_alice'),
        'storage/acl',
        deps
      )).status,
      200
    );
    assert.equal(
      evaluateStorageFileAccess({
        actorUid: 'uid_bob',
        action: 'manage_acl',
        record: await repo.getObjectByKey(initData.key),
        membership: { workspaceId: 'ws_roar', uid: 'uid_bob', orgId: 'org_roar', role: 'viewer', status: 'active', isWorkspaceOwner: false },
      }).allowed,
      true
    );

    // 7. Alice REVOKES Bob -> immediate denial on download, delete, ACL, and hidden from list
    const revokeResp = await dispatchApiRoute(
      jsonPost('storage/acl', { key: initData.key, action: 'revoke', targetUid: 'uid_bob' }, 'tok_alice'),
      'storage/acl',
      deps
    );
    assert.equal(revokeResp.status, 200);

    const bobRevokedDl = await dispatchApiRoute(jsonPost('storage/download-url', { key: initData.key }, 'tok_bob'), 'storage/download-url', deps);
    assert.equal(bobRevokedDl.status, 403);
    const bobRevokedBody = (await bobRevokedDl.json()) as { reason?: string };
    assert.equal(bobRevokedBody.reason, 'ACL_REVOKED');

    const bobList3 = await dispatchApiRoute(authedGet('storage/list?workspaceId=ws_roar', 'tok_bob'), 'storage/list', deps);
    const bobList3Data = (await bobList3.json()) as { entries: Array<{ key: string }> };
    assert.equal(bobList3Data.entries.some((e) => e.key === initData.key), false);

    // 8. Owner Alice deletes her file cleanly
    const delOk = await dispatchApiRoute(jsonPost('storage/delete', { keys: [initData.key] }, 'tok_alice'), 'storage/delete', deps);
    assert.equal(delOk.status, 200);
    assert.ok(supa.deletedKeys.includes(initData.key));
  });

  it('blocks workspace_role files immediately when member is suspended or orgId mismatches (cross-tenant)', () => {
    const rec: StorageObjectAclRecord = {
      fileId: 'so_test_1',
      objectKey: 'workspaces/ws_roar/vinasheet/2026/12/file.csv',
      bucket: 'vinaoffice-files',
      provider: 'supabase',
      ownerUid: 'uid_alice',
      workspaceId: 'ws_roar',
      orgId: 'org_roar',
      module: 'vinasheet',
      fileName: 'file.csv',
      contentType: 'text/csv',
      sizeBytes: 512,
      visibility: 'workspace_role',
      minWorkspaceRole: 'viewer',
      acl: [],
      status: 'active',
      version: 1,
      createdAtMs: 1,
      updatedAtMs: 1,
    };

    assert.equal(
      evaluateStorageFileAccess({
        actorUid: 'uid_bob',
        action: 'read',
        record: rec,
        membership: { workspaceId: 'ws_roar', uid: 'uid_bob', orgId: 'org_roar', role: 'viewer', status: 'active', isWorkspaceOwner: false },
      }).allowed,
      true
    );

    assert.equal(
      evaluateStorageFileAccess({
        actorUid: 'uid_bob',
        action: 'read',
        record: rec,
        membership: { workspaceId: 'ws_roar', uid: 'uid_bob', orgId: 'org_roar', role: 'viewer', status: 'suspended', isWorkspaceOwner: false },
      }).allowed,
      false
    );

    const crossTenant = evaluateStorageFileAccess({
      actorUid: 'uid_charlie',
      action: 'read',
      record: rec,
      membership: { workspaceId: 'ws_roar', uid: 'uid_charlie', orgId: 'org_other', role: 'owner', status: 'active', isWorkspaceOwner: true },
    });
    assert.equal(crossTenant.allowed, false);
  });

  it('enforces upload intent replay protection, expiry, oversize cleanup, spoofed MIME cleanup, and mid-upload revocation', async () => {
    const repo = new InMemoryStorageMetadataRepository();
    repo.seedWorkspaceMembership({ workspaceId: 'ws_roar', uid: 'uid_alice', orgId: 'org_roar', role: 'editor', status: 'active', isWorkspaceOwner: false });
    const supa = createMockSupabase();
    const deps = makeDeps(repo, supa);

    // Missing intentId -> 400
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/upload-complete', { key: 'users/uid_alice/vinadrive/a.pdf' }, 'tok_alice'), 'storage/upload-complete', deps)).status,
      400
    );

    // Valid upload + replay -> 200 then 409
    const r1 = await (await dispatchApiRoute(
      jsonPost('storage/upload-init', { fileName: 'sales.csv', contentType: 'text/csv', sizeBytes: 120, module: 'vinasheet' }, 'tok_alice'),
      'storage/upload-init',
      deps
    )).json() as { intentId: string; key: string };
    supa.objects.set(r1.key, { sizeBytes: 120, contentType: 'text/csv' });
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/upload-complete', { intentId: r1.intentId, key: r1.key }, 'tok_alice'), 'storage/upload-complete', deps)).status,
      200
    );
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/upload-complete', { intentId: r1.intentId, key: r1.key }, 'tok_alice'), 'storage/upload-complete', deps)).status,
      409
    );

    // Oversized object after direct PUT -> 413 + safe delete
    const rBig = await (await dispatchApiRoute(
      jsonPost('storage/upload-init', { fileName: 'doc.pdf', contentType: 'application/pdf', sizeBytes: 500, module: 'vinadocs' }, 'tok_alice'),
      'storage/upload-init',
      deps
    )).json() as { intentId: string; key: string };
    supa.objects.set(rBig.key, { sizeBytes: 12 * 1024 * 1024, contentType: 'application/pdf' });
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/upload-complete', { intentId: rBig.intentId, key: rBig.key }, 'tok_alice'), 'storage/upload-complete', deps)).status,
      413
    );
    assert.ok(supa.deletedKeys.includes(rBig.key));

    // Spoofed MIME (text/html disguised as .pdf) -> 400 + safe delete
    const rMime = await (await dispatchApiRoute(
      jsonPost('storage/upload-init', { fileName: 'fake.pdf', contentType: 'application/pdf', sizeBytes: 300, module: 'vinadocs' }, 'tok_alice'),
      'storage/upload-init',
      deps
    )).json() as { intentId: string; key: string };
    supa.objects.set(rMime.key, { sizeBytes: 300, contentType: 'text/html' });
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/upload-complete', { intentId: rMime.intentId, key: rMime.key }, 'tok_alice'), 'storage/upload-complete', deps)).status,
      400
    );
    assert.ok(supa.deletedKeys.includes(rMime.key));

    // Expired intent -> 410 + safe delete
    const rExp = await (await dispatchApiRoute(
      jsonPost('storage/upload-init', { fileName: 'late.pdf', contentType: 'application/pdf', sizeBytes: 300, module: 'vinadrive' }, 'tok_alice'),
      'storage/upload-init',
      deps
    )).json() as { intentId: string; key: string };
    const expIntent = await repo.getUploadIntent(rExp.intentId);
    assert.ok(expIntent);
    await repo.createUploadIntent({ ...expIntent, expiresAtMs: Date.now() - 10_000 });
    supa.objects.set(rExp.key, { sizeBytes: 300, contentType: 'application/pdf' });
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/upload-complete', { intentId: rExp.intentId, key: rExp.key }, 'tok_alice'), 'storage/upload-complete', deps)).status,
      410
    );
    assert.ok(supa.deletedKeys.includes(rExp.key));

    // Mid-upload workspace membership revocation -> 403 + safe delete
    const rRev = await (await dispatchApiRoute(
      jsonPost('storage/upload-init', { fileName: 'contract.pdf', contentType: 'application/pdf', sizeBytes: 300, module: 'vinadocs', workspaceId: 'ws_roar' }, 'tok_alice'),
      'storage/upload-init',
      deps
    )).json() as { intentId: string; key: string };
    supa.objects.set(rRev.key, { sizeBytes: 300, contentType: 'application/pdf' });
    repo.revokeWorkspaceMembership('ws_roar', 'uid_alice');
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/upload-complete', { intentId: rRev.intentId, key: rRev.key }, 'tok_alice'), 'storage/upload-complete', deps)).status,
      403
    );
    assert.ok(supa.deletedKeys.includes(rRev.key));

    // Magic bytes + MIME helpers
    assert.equal(verifyUploadedMimeCompatibility({ declaredContentType: 'text/csv', actualContentType: 'text/plain', safeFileName: 'a.csv' }).ok, true);
    assert.equal(verifyUploadedMimeCompatibility({ declaredContentType: 'application/pdf', actualContentType: 'image/svg+xml', safeFileName: 'a.pdf' }).ok, false);
    assert.equal(detectDangerousMagicBytes(new Uint8Array([0x4d, 0x5a, 0x90, 0x00])), true); // MZ PE exe
  });

  it('cleans up expired orphan objects via admin-only POST /api/storage/cleanup-orphans', async () => {
    const repo = new InMemoryStorageMetadataRepository();
    const supa = createMockSupabase();
    const deps = makeDeps(repo, supa);

    const orphanKey = 'users/uid_alice/vinadrive/2026/12/orphan-1.pdf';
    await repo.createUploadIntent({
      intentId: 'ui_orphan_1',
      objectKey: orphanKey,
      bucket: 'vinaoffice-files',
      actorUid: 'uid_alice',
      module: 'vinadrive',
      safeFileName: 'orphan-1.pdf',
      declaredContentType: 'application/pdf',
      declaredSizeBytes: 1024,
      maxAllowedBytes: SUPABASE_MAX_UPLOAD_BYTES_DEFAULT,
      visibility: 'private',
      status: 'pending',
      createdAtMs: Date.now() - 60_000,
      expiresAtMs: Date.now() - 5_000,
    });
    supa.objects.set(orphanKey, { sizeBytes: 1024, contentType: 'application/pdf' });

    // Non-admin blocked
    assert.equal((await dispatchApiRoute(jsonPost('storage/cleanup-orphans', {}, 'tok_alice'), 'storage/cleanup-orphans', deps)).status, 403);

    // Unverified admin email (false OR missing/undefined claim) MUST stay blocked (no privilege loosening)
    const unverifiedDeps: DispatchApiDeps = {
      ...deps,
      verifyToken: createFakeAuthVerifier({
        tok_unverified_admin: { ...admin, emailVerified: false },
        tok_missing_verified_admin: { uid: admin.uid, email: admin.email, source: 'firebase_id_token' },
      }),
    };
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/cleanup-orphans', {}, 'tok_unverified_admin'), 'storage/cleanup-orphans', unverifiedDeps)).status,
      403
    );
    assert.equal(
      (await dispatchApiRoute(jsonPost('storage/cleanup-orphans', {}, 'tok_missing_verified_admin'), 'storage/cleanup-orphans', unverifiedDeps)).status,
      403
    );

    // Owner/admin cleans orphan
    const okResp = await dispatchApiRoute(jsonPost('storage/cleanup-orphans', {}, 'tok_admin'), 'storage/cleanup-orphans', deps);
    assert.equal(okResp.status, 200);
    const body = (await okResp.json()) as { ok: boolean; scannedExpired: number; deletedOrphanObjects: number };
    assert.equal(body.ok, true);
    assert.equal(body.scannedExpired, 1);
    assert.equal(body.deletedOrphanObjects, 1);
    assert.equal((await repo.getUploadIntent('ui_orphan_1'))?.status, 'orphaned_cleaned');
    assert.ok(supa.deletedKeys.includes(orphanKey));
  });

  it('fails closed in production when Firestore credentials are missing (never falls back to memory or demo directory)', async () => {
    const prodNoCredsEnv = { NODE_ENV: 'production' } as NodeJS.ProcessEnv;
    const resolution = resolveRuntimeStorageMetadataRepository({ env: prodNoCredsEnv });
    assert.equal(resolution.ok, false);
    assert.equal(resolution.repo, null);

    const supa = createMockSupabase();
    const deps: DispatchApiDeps = {
      supabaseProvider: supa.provider,
      verifyToken: createFakeAuthVerifier({ tok_alice: alice }),
      env: {
        NODE_ENV: 'production',
        SUPABASE_URL: 'https://example-proj.supabase.co',
        SUPABASE_STORAGE_BUCKET: 'vinaoffice-files',
        SUPABASE_SECRET_KEY: 'sb_secret_V482_TEST_ONLY',
      } as NodeJS.ProcessEnv,
    };
    const resp = await dispatchApiRoute(
      jsonPost('storage/upload-init', { fileName: 'x.pdf', contentType: 'application/pdf', sizeBytes: 100 }, 'tok_alice'),
      'storage/upload-init',
      deps
    );
    assert.equal(resp.status, 503);
    const data = (await resp.json()) as { code?: string };
    assert.equal(data.code, 'DURABLE_STORAGE_METADATA_REQUIRED');
  });

  it('rejects unauthenticated requests on all 8 storage routes, hardens firestore.rules, and keeps 12/12 Vercel functions', async () => {
    for (const [route, method] of [
      ['storage/upload-init', 'POST'],
      ['storage/upload-complete', 'POST'],
      ['storage/download-url', 'POST'],
      ['storage/delete', 'POST'],
      ['storage/list', 'GET'],
      ['storage/probe', 'GET'],
      ['storage/acl', 'POST'],
      ['storage/cleanup-orphans', 'POST'],
    ] as const) {
      const req = new Request(`https://www.vinaoffice.asia/api/${route}`, {
        method,
        ...(method === 'POST' ? { headers: { 'Content-Type': 'application/json' }, body: '{}' } : {}),
      });
      const resp = await dispatchApiRoute(req, route);
      assert.equal(resp.status, 401, `Expected 401 for unauthenticated ${method} /api/${route}, got ${resp.status}`);
    }

    const rules = fs.readFileSync('firestore.rules', 'utf8');
    const matchBlockDeniesClientWrites = (headerRegex: RegExp): boolean => {
      const m = rules.match(headerRegex);
      return Boolean(m && /allow\s+(?:write|create,\s*update,\s*delete):\s*if\s+false;/.test(m[1]));
    };
    assert.ok(rules.includes('match /storageUploadIntents/{intentId}'));
    assert.ok(rules.includes('match /storageObjects/{fileId}'));
    assert.ok(rules.includes('match /storageAclAudits/{auditId}'));
    assert.ok(matchBlockDeniesClientWrites(/match\s+\/storageUploadIntents\/\{intentId\}\s*\{([^}]*)\}/));
    assert.ok(matchBlockDeniesClientWrites(/match\s+\/storageObjects\/\{fileId\}\s*\{([^}]*)\}/));
    assert.ok(matchBlockDeniesClientWrites(/match\s+\/storageAclAudits\/\{auditId\}\s*\{([^}]*)\}/));

    const vercelConfig = fs.readFileSync('vercel.json', 'utf8');
    assert.ok(vercelConfig.includes('"/api/storage/acl"'));
    assert.ok(vercelConfig.includes('"/api/storage/cleanup-orphans"'));

    const serverlessEntrypoints = collectFiles('api').filter((f) => !f.replace(/\\/g, '/').includes('api/_lib/'));
    assert.equal(serverlessEntrypoints.length, 12, `Expected 12/12 Vercel serverless functions, got ${serverlessEntrypoints.length}`);
  });
});
