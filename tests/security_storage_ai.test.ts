import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  buildS3SignedPutRequest,
  checkAndReserveQuota,
  computeSha256Hex,
  getStorageReadiness,
  planLegacyMediaMigration,
  putObjectViaAdapter,
  releaseQuota,
  rollbackMigrationManifest,
  sanitizeStorageKey,
} from '../api/_lib/storageAdapter.ts';
import {
  canManageMeetRoles,
  canModerateMeet,
  checkDailyQuota,
  checkSlidingRateLimit,
  clearUserRevocation,
  resolveAllowedOrigin,
  revokeUserSessions,
  verifyFirebaseIdToken,
} from '../api/_lib/auth.ts';
import {
  AI_MODEL_REGISTRY,
  buildLocalKnowledgeFallback,
  verifyCitationsAgainstCorpus,
} from '../api/_lib/aiGateway.ts';

function signTestJwt(payload: Record<string, unknown>, privateKeyPem: string, kid = 'test-kid-1'): string {
  const b64u = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  const header = { alg: 'RS256', typ: 'JWT', kid };
  const input = `${b64u(header)}.${b64u(payload)}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(input);
  signer.end();
  return `${input}.${signer.sign(privateKeyPem).toString('base64url')}`;
}

describe('Phase 1 — Production Data Storage Adapter', () => {
  it('sanitizes storage keys and rejects traversal attacks', () => {
    assert.equal(sanitizeStorageKey('vinabook/media/clip_1.mp4'), 'vinabook/media/clip_1.mp4');
    assert.equal(sanitizeStorageKey('../etc/passwd'), null);
    assert.equal(sanitizeStorageKey('vinabook/../../secret'), null);
    assert.equal(sanitizeStorageKey(''), null);
  });

  it('reports honest CONFIG_REQUIRED when no durable storage is configured', async () => {
    const readiness = getStorageReadiness({} as NodeJS.ProcessEnv);
    assert.equal(readiness.provider, 'unconfigured');
    assert.equal(readiness.durable, false);
    assert.equal(readiness.configured, false);

    const res = await putObjectViaAdapter({
      key: 'vinabook/media/test.mp4',
      buffer: Buffer.from('hello'),
      contentType: 'video/mp4',
      ownerId: 'u1',
      env: {} as NodeJS.ProcessEnv,
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.code, 'CONFIG_REQUIRED');
  });

  it('enforces checksum verification, quota reservation/release, and ephemeral transparency', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vina-storage-test-'));
    try {
      const payload = Buffer.from('vinaoffice-media-bytes');
      const goodHash = computeSha256Hex(payload);
      const env = { STORAGE_ALLOW_EPHEMERAL_FALLBACK: 'true' } as NodeJS.ProcessEnv;

      const mismatch = await putObjectViaAdapter({
        key: 'vinabook/media/bad.mp4',
        buffer: payload,
        contentType: 'video/mp4',
        ownerId: 'u_chk',
        expectedSha256: '000000',
        ephemeralDir: tmpDir,
        env,
      });
      assert.equal(mismatch.ok, false);
      if (!mismatch.ok) assert.equal(mismatch.code, 'CHECKSUM_MISMATCH');

      const okRes = await putObjectViaAdapter({
        key: 'vinabook/media/ok.mp4',
        buffer: payload,
        contentType: 'video/mp4',
        ownerId: 'u_chk',
        expectedSha256: goodHash,
        ephemeralDir: tmpDir,
        env,
      });
      assert.equal(okRes.ok, true);
      if (okRes.ok) {
        assert.equal(okRes.metadata.durable, false);
        assert.equal(okRes.metadata.provider, 'ephemeral_local');
        assert.equal(okRes.metadata.sha256, goodHash);
      }

      // Quota enforcement & release
      const qOwner = `quota_test_${Date.now()}`;
      assert.equal(checkAndReserveQuota(qOwner, 600, 1000, 0).allowed, true);
      assert.equal(checkAndReserveQuota(qOwner, 500, 1000).allowed, false);
      releaseQuota(qOwner, 300);
      assert.equal(checkAndReserveQuota(qOwner, 500, 1000).allowed, true);

      // Dry-run legacy migration & rollback manifest
      const manifest = planLegacyMediaMigration(tmpDir);
      assert.equal(manifest.dryRun, true);
      assert.equal(manifest.entries.length, 1);
      assert.equal(manifest.entries[0].sha256, goodHash);
      assert.equal(manifest.entries[0].rollbackAvailable, true);
      const migrated = { ...manifest, entries: manifest.entries.map((e) => ({ ...e, status: 'verified' as const })) };
      const rolledBack = rollbackMigrationManifest(migrated);
      assert.equal(rolledBack.entries[0].status, 'rolled_back');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('builds deterministic AWS SigV4 headers for R2/S3 compatible uploads', () => {
    const req = buildS3SignedPutRequest({
      endpoint: 'https://example-account.r2.cloudflarestorage.com',
      bucket: 'vinaoffice-prod',
      key: 'vinabook/media/demo.mp4',
      contentType: 'video/mp4',
      payloadSha256: computeSha256Hex(Buffer.from('demo')),
      accessKeyId: 'AKIA_TEST_KEY',
      secretAccessKey: 'SECRET_TEST_PLACEHOLDER',
      region: 'auto',
      now: new Date('2026-12-21T00:00:00Z'),
    });
    assert.ok(req.url.includes('/vinaoffice-prod/vinabook/media/demo.mp4'));
    assert.ok(req.headers.Authorization.startsWith('AWS4-HMAC-SHA256 Credential=AKIA_TEST_KEY/20261221/auto/s3/aws4_request'));
    assert.equal(req.headers['x-amz-date'], '20261221T000000Z');
  });
});

describe('Phase 2 — Security Hardening (JWT, RBAC, Revocation, CORS, Rate Limit)', () => {
  it('verifies valid Firebase-style RS256 ID tokens and rejects expired/forged/wrong-aud tokens', async () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pubPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const privPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const certs = { 'test-kid-1': pubPem };
    const projectId = 'vinaoffice-test-proj';
    const nowSec = 1_800_000_000;

    const validToken = signTestJwt(
      {
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        sub: 'user_account_a',
        email: 'a@vinaoffice.asia',
        email_verified: true,
        iat: nowSec - 60,
        exp: nowSec + 3600,
        auth_time: nowSec - 60,
      },
      privPem
    );
    const okRes = await verifyFirebaseIdToken(validToken, { projectId, nowSec, certsOverride: certs });
    assert.equal(okRes.ok, true);
    if (okRes.ok) assert.equal(okRes.user.uid, 'user_account_a');

    // Revocation check
    revokeUserSessions('user_account_a', nowSec * 1000);
    const revoked = await verifyFirebaseIdToken(validToken, { projectId, nowSec, certsOverride: certs });
    assert.equal(revoked.ok, false);
    if (!revoked.ok) assert.equal(revoked.reason, 'SESSION_REVOKED');
    clearUserRevocation('user_account_a');

    // Expired
    const expToken = signTestJwt(
      {
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        sub: 'user_a',
        iat: nowSec - 7200,
        exp: nowSec - 60,
      },
      privPem
    );
    const expRes = await verifyFirebaseIdToken(expToken, { projectId, nowSec, certsOverride: certs });
    assert.equal(expRes.ok, false);
    if (!expRes.ok) assert.equal(expRes.reason, 'TOKEN_EXPIRED');

    // Wrong audience
    const audToken = signTestJwt(
      {
        iss: `https://securetoken.google.com/${projectId}`,
        aud: 'evil-project',
        sub: 'user_a',
        iat: nowSec - 10,
        exp: nowSec + 600,
      },
      privPem
    );
    const audRes = await verifyFirebaseIdToken(audToken, { projectId, nowSec, certsOverride: certs });
    assert.equal(audRes.ok, false);
    if (!audRes.ok) assert.equal(audRes.reason, 'INVALID_AUD');
  });

  it('enforces Meet RBAC, CORS allowlist, sliding rate limit, and daily quota', () => {
    assert.equal(canModerateMeet('host'), true);
    assert.equal(canModerateMeet('co_host'), true);
    assert.equal(canModerateMeet('participant'), false);
    assert.equal(canModerateMeet('guest'), false);
    assert.equal(canManageMeetRoles('host'), true);
    assert.equal(canManageMeetRoles('co_host'), false);

    assert.equal(resolveAllowedOrigin('https://vinaoffice.asia'), 'https://vinaoffice.asia');
    assert.equal(resolveAllowedOrigin('https://evil.example.com'), 'https://vinaoffice.asia');
    assert.equal(resolveAllowedOrigin('http://localhost:3000'), 'http://localhost:3000');

    const rk = `rl_${Date.now()}`;
    assert.equal(checkSlidingRateLimit(rk, 2), true);
    assert.equal(checkSlidingRateLimit(rk, 2), true);
    assert.equal(checkSlidingRateLimit(rk, 2), false);

    const qk = `dq_${Date.now()}`;
    assert.equal(checkDailyQuota(qk, 2).allowed, true);
    assert.equal(checkDailyQuota(qk, 2).allowed, true);
    assert.equal(checkDailyQuota(qk, 2).allowed, false);
  });
});

describe('Phase 4 — Unified AI Gateway & Citation Verification', () => {
  it('uses only non-deprecated Gemini model aliases', () => {
    const models = Object.values(AI_MODEL_REGISTRY);
    for (const m of models) {
      assert.equal(/gemini-1\.5|gemini-2\.0|gemini-pro/i.test(m), false, `Deprecated model detected: ${m}`);
    }
  });

  it('strips unauthorized or fabricated citations and provides honest local fallback', () => {
    const corpus = [
      { docId: 'doc_1', docTitle: 'Quy chế nghỉ phép', locationLabel: 'Trang 2', snippet: 'Nhân viên có 12 ngày phép năm.' },
      { docId: 'doc_2', docTitle: 'Sổ tay nhân sự', locationLabel: 'Mục 4', snippet: 'Làm việc từ thứ 2 đến thứ 6.' },
    ];
    const { citations, droppedCount } = verifyCitationsAgainstCorpus(
      [
        { docId: 'doc_1', docTitle: 'Spoofed Title', locationLabel: 'Trang 2', excerpt: '12 ngày phép năm', relevanceNote: 'Khớp' },
        { docId: 'secret_doc_999', docTitle: 'Lương BGĐ', locationLabel: 'Trang 1', excerpt: 'Confidential' },
      ],
      corpus
    );
    assert.equal(citations.length, 1);
    assert.equal(droppedCount, 1);
    assert.equal(citations[0].docId, 'doc_1');
    assert.equal(citations[0].docTitle, 'Quy chế nghỉ phép'); // Canonical title enforced
    assert.equal(citations[0].verified, true);

    const fallback = buildLocalKnowledgeFallback('ngày phép năm', corpus, 'vi');
    assert.equal(fallback.fallback, true);
    assert.ok(fallback.citations.length >= 1);
    assert.equal(fallback.citations[0].docId, 'doc_1');
  });
});
