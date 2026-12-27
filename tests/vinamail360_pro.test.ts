import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  decryptMailSecretV2,
  encryptMailSecretV2,
  isBlockedIpAddress,
  loadMailEncryptionKeyRing,
  resolveAndValidateMailHost,
  rotateEncryptedSecret,
} from '../api/_lib/mailCryptoAndSsrf.ts';
import { MemoryMailRepository, type DurableSendJob, type DurableSyncJob } from '../api/_lib/mailRepository.ts';
import {
  buildMimeMessage,
  dotStuffSmtpBody,
  parseSimpleMimeHeaders,
  sanitizeHeaderValue,
} from '../api/_lib/mailImapSmtp.ts';
import {
  discoverMailProvider,
  fetchGoogleCalendarEvents,
  fetchGoogleContacts,
  fetchMsGraphCalendarEvents,
  fetchMsGraphContacts,
  GmailRestClient,
  MicrosoftGraphMailClient,
  ZohoMailRestClient,
} from '../api/_lib/mailProviderEngine.ts';
import {
  completeMailOAuthCallback,
  disconnectMailAccountSafely,
  executeSendJobSafely,
  getMailSetupCenterStatus,
  initiateMailOAuthConnection,
  processClaimedSyncJob,
} from '../api/_lib/mailServer.ts';
import { dispatchApiRoute } from '../api/_lib/aiRouteHandlers.ts';
import { MAIL_TEXT } from '../src/mail/mailI18n.ts';
import { buildVinaMailStressDataset } from '../src/mail/stressDataset.ts';

const TEST_ENV: NodeJS.ProcessEnv = {
  APP_BASE_URL: 'https://www.vinaoffice.asia',
  MAIL_TOKEN_ENCRYPTION_KEYS:
    'k1:alpha_old_encryption_key_32_bytes_min!!,k2:beta_new_encryption_key_32_bytes_min!!',
  MAIL_TOKEN_ACTIVE_KEY_ID: 'k2',
  GOOGLE_CLIENT_ID: 'mock-google-client-id',
  GOOGLE_CLIENT_SECRET: 'mock-google-client-secret',
  MICROSOFT_CLIENT_ID: 'mock-ms-client-id',
  MICROSOFT_CLIENT_SECRET: 'mock-ms-client-secret',
  ZOHO_CLIENT_ID: 'mock-zoho-client-id',
  ZOHO_CLIENT_SECRET: 'mock-zoho-client-secret',
  ZOHO_REGION: 'com',
  MAIL_ACCOUNT_QUOTA_PER_USER: '3',
  MAIL_SEND_ENABLED: 'false',
};

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('VinaMail 360 Pro — AES-256-GCM Key Ring, AAD Binding & Key Rotation', () => {
  it('rejects weak keys, enforces AAD context binding, and rotates v1/old keys cleanly', () => {
    const weak = loadMailEncryptionKeyRing({ MAIL_TOKEN_ENCRYPTION_KEY: 'too-short' });
    assert.equal(weak.ok, false);

    const oldRingRes = loadMailEncryptionKeyRing({
      MAIL_TOKEN_ENCRYPTION_KEYS: 'k1:alpha_old_encryption_key_32_bytes_min!!',
      MAIL_TOKEN_ACTIVE_KEY_ID: 'k1',
    });
    assert.equal(oldRingRes.ok, true);
    if (!oldRingRes.ok) return;

    const ctxA = { ownerUid: 'user_a', orgId: 'org_1', accountId: 'acc_1', provider: 'gmail' };
    const ctxB = { ownerUid: 'user_b', orgId: 'org_1', accountId: 'acc_1', provider: 'gmail' };

    const encOld = encryptMailSecretV2('super_secret_refresh_token', ctxA, oldRingRes.ring);
    assert.equal(encOld.ok, true);
    if (!encOld.ok) return;
    assert.ok(encOld.ciphertext.startsWith('v2:k1:'));
    assert.ok(!encOld.ciphertext.includes('super_secret_refresh_token'));

    // Cross-account / cross-user transplant MUST fail AAD check
    const transplanted = decryptMailSecretV2(encOld.ciphertext, ctxB, oldRingRes.ring);
    assert.equal(transplanted.ok, false);

    // Dual-key ring rotates k1 -> k2 seamlessly
    const newRingRes = loadMailEncryptionKeyRing(TEST_ENV);
    assert.equal(newRingRes.ok, true);
    if (!newRingRes.ok) return;

    const decOld = decryptMailSecretV2(encOld.ciphertext, ctxA, newRingRes.ring);
    assert.equal(decOld.ok, true);
    if (decOld.ok) {
      assert.equal(decOld.plain, 'super_secret_refresh_token');
      assert.equal(decOld.needsRotation, true);
    }

    const rotated = rotateEncryptedSecret(encOld.ciphertext, ctxA, newRingRes.ring);
    assert.equal(rotated.ok, true);
    if (rotated.ok) {
      assert.equal(rotated.rotated, true);
      assert.equal(rotated.keyId, 'k2');
      assert.ok(rotated.ciphertext.startsWith('v2:k2:'));
      const decNew = decryptMailSecretV2(rotated.ciphertext, ctxA, newRingRes.ring);
      assert.equal(decNew.ok, true);
      if (decNew.ok) assert.equal(decNew.needsRotation, false);
    }
  });
});

describe('VinaMail 360 Pro — IPv4/IPv6 SSRF & DNS-Rebinding Guards', () => {
  it('blocks private, loopback, CGNAT, link-local, ULA, NAT64, and mapped IPv6 addresses', () => {
    const blocked = [
      '127.0.0.1',
      '10.0.0.5',
      '172.16.4.2',
      '192.168.1.10',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '::1',
      '::ffff:127.0.0.1',
      '::ffff:7f00:1',
      'fd00::1',
      'fe80::1',
      '64:ff9b::1',
    ];
    for (const ip of blocked) {
      assert.equal(isBlockedIpAddress(ip).blocked, true, `Expected blocked: ${ip}`);
    }
    assert.equal(isBlockedIpAddress('142.250.190.109').blocked, false);
    assert.equal(isBlockedIpAddress('2001:4860:4860::8888').blocked, false);
  });

  it('rejects DNS rebinding responses returning internal IPs and pins valid public IPs', async () => {
    const rebindRes = await resolveAndValidateMailHost('evil-rebind.example', {
      port: 993,
      allowedPorts: [993, 143],
      resolver: {
        async lookup() {
          return [
            { address: '93.184.216.34', family: 4 },
            { address: '127.0.0.1', family: 4 },
          ];
        },
      },
    });
    assert.equal(rebindRes.ok, false);

    const okRes = await resolveAndValidateMailHost('imap.good.example', {
      port: 993,
      allowedPorts: [993, 143],
      resolver: {
        async lookup() {
          return [{ address: '142.250.190.109', family: 4 }];
        },
      },
    });
    assert.equal(okRes.ok, true);
    if (okRes.ok) {
      assert.equal(okRes.pinnedAddress, '142.250.190.109');
      assert.equal(okRes.family, 4);
    }

    const badPort = await resolveAndValidateMailHost('imap.good.example', {
      port: 22,
      allowedPorts: [993, 143],
    });
    assert.equal(badPort.ok, false);
  });
});

describe('VinaMail 360 Pro — OAuth State Security, Multi-Account & Quota', () => {
  it('supports multiple Gmail accounts under one user, blocks state replay/mismatch, and enforces quota', async () => {
    const repo = new MemoryMailRepository();

    const makeMockOAuthFetch = (email: string): typeof fetch => async (input) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return mockJsonResponse({
          access_token: `at_${email}`,
          refresh_token: `rt_${email}`,
          expires_in: 3600,
          scope: 'https://www.googleapis.com/auth/gmail.readonly',
        });
      }
      if (url.includes('gmail.googleapis.com/gmail/v1/users/me/profile')) {
        return mockJsonResponse({ emailAddress: email, historyId: '1001' });
      }
      return mockJsonResponse({ error: 'UNEXPECTED_URL' }, 404);
    };

    // Account 1
    const init1 = await initiateMailOAuthConnection({ ownerUid: 'u1', orgId: 'o1', provider: 'gmail', env: TEST_ENV, repo });
    assert.equal(init1.ok, true);
    if (!init1.ok) return;

    // Provider mismatch rejected (consumes state atomically)
    const wrongProv = await completeMailOAuthCallback({
      family: 'microsoft',
      code: 'c1',
      state: init1.state,
      env: TEST_ENV,
      repo,
      fetchImpl: makeMockOAuthFetch('one@gmail.example'),
    });
    assert.equal(wrongProv.ok, false);
    assert.equal(wrongProv.status, 403);

    // Replaying consumed state MUST fail
    const replayed = await completeMailOAuthCallback({
      family: 'google',
      code: 'c1',
      state: init1.state,
      env: TEST_ENV,
      repo,
      fetchImpl: makeMockOAuthFetch('one@gmail.example'),
    });
    assert.equal(replayed.ok, false);
    assert.equal(replayed.code, 'INVALID_OR_REPLAYED_STATE');

    // Fresh state for Account 1
    const init1b = await initiateMailOAuthConnection({ ownerUid: 'u1', orgId: 'o1', provider: 'gmail', env: TEST_ENV, repo });
    assert.equal(init1b.ok, true);
    if (!init1b.ok) return;

    // Cross-user binding mismatch rejected
    const wrongUser = await completeMailOAuthCallback({
      family: 'google',
      code: 'c1b',
      state: init1b.state,
      expectedOwnerUid: 'attacker_uid',
      env: TEST_ENV,
      repo,
      fetchImpl: makeMockOAuthFetch('one@gmail.example'),
    });
    assert.equal(wrongUser.ok, false);
    assert.equal(wrongUser.code, 'USER_STATE_BINDING_MISMATCH');

    // Connect two DISTINCT Gmail accounts for the same ownerUid
    for (const email of ['one@gmail.example', 'two@gmail.example', 'three@gmail.example']) {
      const init = await initiateMailOAuthConnection({ ownerUid: 'u1', orgId: 'o1', provider: 'gmail', env: TEST_ENV, repo });
      assert.equal(init.ok, true);
      if (!init.ok) continue;
      const done = await completeMailOAuthCallback({
        family: 'google',
        code: `code_${email}`,
        state: init.state,
        expectedOwnerUid: 'u1',
        env: TEST_ENV,
        repo,
        fetchImpl: makeMockOAuthFetch(email),
      });
      assert.equal(done.ok, true);
    }

    const userAccounts = await repo.listAccountsForUser('u1');
    assert.equal(userAccounts.length, 3);
    assert.equal(new Set(userAccounts.map((a) => a.id)).size, 3);

    // 4th account blocked by MAIL_ACCOUNT_QUOTA_PER_USER=3
    const init4 = await initiateMailOAuthConnection({ ownerUid: 'u1', orgId: 'o1', provider: 'gmail', env: TEST_ENV, repo });
    assert.equal(init4.ok, true);
    if (init4.ok) {
      const fourth = await completeMailOAuthCallback({
        family: 'google',
        code: 'code_4',
        state: init4.state,
        expectedOwnerUid: 'u1',
        env: TEST_ENV,
        repo,
        fetchImpl: makeMockOAuthFetch('four@gmail.example'),
      });
      assert.equal(fourth.ok, false);
      assert.equal(fourth.code, 'ACCOUNT_QUOTA_EXCEEDED');
    }

    // Safe disconnect NEVER claims provider mailbox deletion
    const disc = await disconnectMailAccountSafely({
      ownerUid: 'u1',
      accountId: userAccounts[0].id,
      action: 'disconnect_and_clear_cache',
      repo,
      env: TEST_ENV,
    });
    assert.equal(disc.ok, true);
    assert.equal(disc.providerMailboxTouched, false);
  });
});

describe('VinaMail 360 Pro — Gmail, Microsoft Graph, Zoho & Optional Calendar/Contacts Adapters', () => {
  it('handles Gmail History ID 404 recovery, Microsoft Delta 410 recovery, Zoho pagination, and Calendar/Contacts', async () => {
    const gmailFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/history?')) return mockJsonResponse({ error: { message: 'not found' } }, 404);
      if (url.includes('/messages?')) return mockJsonResponse({ messages: [{ id: 'gm_1', threadId: 'th_1' }] });
      if (url.includes('/messages/gm_1')) {
        return mockJsonResponse({
          id: 'gm_1',
          threadId: 'th_1',
          labelIds: ['INBOX', 'UNREAD'],
          snippet: 'Hello Gmail',
          internalDate: String(Date.now()),
          sizeEstimate: 1024,
          payload: {
            headers: [
              { name: 'Subject', value: 'Test Gmail Sync' },
              { name: 'From', value: 'Alice <alice@partner.example>' },
              { name: 'To', value: 'me@company.example' },
            ],
          },
        });
      }
      if (url.includes('/messages/send')) return mockJsonResponse({ id: 'sent_1' }, 200);
      if (url.includes('calendar/v3')) return mockJsonResponse({ items: [{ id: 'ev_1', summary: 'Standup' }] });
      if (url.includes('people.googleapis.com')) return mockJsonResponse({ connections: [{ resourceName: 'people/1' }] });
      return mockJsonResponse({}, 404);
    };

    const gmail = new GmailRestClient('mock_token', gmailFetch);
    const gmSync = await gmail.syncIncremental('expired_history_id');
    assert.equal(gmSync.ok, true);
    assert.equal(gmSync.cursorExpiredRecovered, true);
    assert.equal(gmSync.messages.length, 1);
    const gmSend = await gmail.sendMessage({ from: { name: 'Me', email: 'me@company.example' }, to: ['a@b.example'], subject: 'Hi', bodyText: 'Body' });
    assert.equal(gmSend.status, 'ACCEPTED');

    const calG = await fetchGoogleCalendarEvents('mock_token', undefined, gmailFetch);
    assert.equal(calG.ok, true);
    const conG = await fetchGoogleContacts('mock_token', undefined, gmailFetch);
    assert.equal(conG.ok, true);

    const msFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('stale')) return mockJsonResponse({ error: { code: 'syncStateNotFound' } }, 410);
      if (url.includes('/messages/delta') || url.includes('/mailFolders/inbox/messages/delta')) {
        return mockJsonResponse({
          value: [{
            id: 'ms_1',
            conversationId: 'cv_1',
            subject: 'Test Graph Delta',
            bodyPreview: 'Hello MS',
            isRead: false,
            hasAttachments: false,
            receivedDateTime: new Date().toISOString(),
            from: { emailAddress: { name: 'Bob', address: 'bob@partner.example' } },
          }],
          '@odata.deltaLink': 'https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages/delta?$deltatoken=new',
        });
      }
      if (url.includes('/me/events')) return mockJsonResponse({ value: [{ id: 'ms_ev_1', subject: 'Sync' }] });
      if (url.includes('/me/contacts')) return mockJsonResponse({ value: [{ id: 'ms_ct_1', displayName: 'Bob' }] });
      return mockJsonResponse({}, 404);
    };

    const ms = new MicrosoftGraphMailClient('mock_token', undefined, msFetch);
    const msSync = await ms.syncDelta('https://graph.microsoft.com/v1.0/me/messages/delta?stale');
    assert.equal(msSync.ok, true);
    assert.equal(msSync.messages.length, 1);

    const calM = await fetchMsGraphCalendarEvents('mock_token', msFetch);
    assert.equal(calM.ok, true);
    const conM = await fetchMsGraphContacts('mock_token', msFetch);
    assert.equal(conM.ok, true);

    const zohoFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/messages/view')) {
        return mockJsonResponse({
          data: [{
            messageId: 'z_1',
            threadId: 'zt_1',
            subject: 'Zoho Hello',
            summary: 'Snippet',
            sender: 'Carol <carol@zoho.example>',
            toAddress: 'me@zoho.example',
            status: '0',
            receivedTime: String(Date.now()),
          }],
        });
      }
      if (url.endsWith('/messages')) return mockJsonResponse({ data: { messageId: 'z_sent_1' } });
      return mockJsonResponse({}, 404);
    };

    const zoho = new ZohoMailRestClient('mock_token', 'com', zohoFetch);
    const zSync = await zoho.listMessagesPaginated('12345', 1, 25);
    assert.equal(zSync.ok, true);
    assert.equal(zSync.messages.length, 1);
    const zSend = await zoho.sendMessage('12345', { from: 'me@zoho.example', to: ['carol@zoho.example'], subject: 'Re', bodyText: 'OK' });
    assert.equal(zSend.status, 'ACCEPTED');
  });
});

describe('VinaMail 360 Pro — MIME Builder, CRLF Injection Guard & Dot-Stuffing', () => {
  it('sanitizes CRLF header injection, dot-stuffs leading periods, and builds multipart UTF-8 MIME', () => {
    assert.equal(sanitizeHeaderValue('Hello\r\nBcc: evil@attacker.example'), 'Hello Bcc: evil@attacker.example');
    const mime = buildMimeMessage({
      from: { name: 'VinaMail', email: 'sender@company.example' },
      to: ['client@partner.example'],
      subject: 'Báo cáo tài chính\r\nInjected: bad',
      bodyText: 'Line 1\n.Leading dot',
      bodyHtml: '<p>Nội dung HTML tiếng Việt</p>',
      attachments: [{ filename: 'report.txt', mimeType: 'text/plain', base64Data: Buffer.from('ok').toString('base64') }],
    });
    assert.ok(!mime.rawMime.includes('\r\nInjected: bad'));
    assert.ok(mime.rawMime.includes('multipart/mixed'));
    assert.ok(mime.rawMime.includes('report.txt'));
    const stuffed = dotStuffSmtpBody('a\r\n.dot\r\nb');
    assert.ok(stuffed.includes('\r\n..dot\r\n'));

    const headers = parseSimpleMimeHeaders('Subject: Test\r\nFrom: a@b.example\r\n\r\nBody');
    assert.equal(headers.subject, 'Test');
    assert.equal(headers.from, 'a@b.example');
  });
});

describe('VinaMail 360 Pro — Durable Queue Leases, Send Safety, Discovery & Stress Dataset', () => {
  it('enforces distributed job leases, recovers expired leases, and blocks unapproved live sends', async () => {
    const repo = new MemoryMailRepository();
    const now = Date.now();
    const job: DurableSyncJob = {
      jobId: 'job_1',
      accountId: 'acc_1',
      ownerUid: 'u1',
      orgId: 'o1',
      provider: 'gmail',
      idempotencyKey: 'ik_sync_1',
      mode: 'manual',
      status: 'QUEUED',
      attempts: 0,
      maxAttempts: 2,
      nextRunAtMs: now - 1000,
      fetchedCount: 0,
      dedupedCount: 0,
      createdAtMs: now - 1000,
      updatedAtMs: now - 1000,
    };
    const e1 = await repo.enqueueSyncJobIdempotent(job);
    const e2 = await repo.enqueueSyncJobIdempotent({ ...job, jobId: 'job_2' });
    assert.equal(e1.reused, false);
    assert.equal(e2.reused, true);

    const claim1 = await repo.claimNextSyncJobAtomic('worker_a', now, 5_000);
    assert.ok(claim1);
    const claim2 = await repo.claimNextSyncJobAtomic('worker_b', now + 100, 5_000);
    assert.equal(claim2, null);

    // Expired lease recovery after worker crash
    const recovered = await repo.claimNextSyncJobAtomic('worker_c', now + 10_000, 5_000);
    assert.ok(recovered);
    assert.equal(recovered?.leaseOwner, 'worker_c');
    assert.equal(recovered?.attempts, 2);

    // Process against missing account -> CANCELLED
    const proc = await processClaimedSyncJob(recovered!, repo, { env: TEST_ENV });
    assert.equal(proc.status, 'CANCELLED');

    // Outbound send blocked when MAIL_SEND_ENABLED !== 'true'
    const sendJob: DurableSendJob = {
      jobId: 'send_1',
      accountId: 'acc_1',
      ownerUid: 'u1',
      orgId: 'o1',
      provider: 'gmail',
      idempotencyKey: 'ik_send_1',
      clientMessageId: '<c1@vinaoffice.asia>',
      fromEmail: 'me@company.example',
      to: ['a@b.example'],
      cc: [],
      bcc: [],
      subject: 'Hi',
      bodyText: 'Test',
      attachmentRefs: [],
      status: 'QUEUED',
      sendAtMs: now,
      attempts: 0,
      maxAttempts: 1,
      createdAtMs: now,
      updatedAtMs: now,
    };
    await repo.enqueueSendJobIdempotent(sendJob);
    const sendRes = await executeSendJobSafely(sendJob, repo, { env: TEST_ENV });
    assert.equal(sendRes.status, 'FAILED');
    assert.equal(sendRes.lastError, 'MAIL_SEND_DISABLED_BY_OWNER_LOCK');
  });

  it('discovers known & custom domains without transmitting passwords and verifies routes + budget', async () => {
    const gm = await discoverMailProvider('user@gmail.com', { skipDns: true });
    assert.ok(gm);
    assert.equal(gm.suggestedProvider, 'gmail');
    assert.equal(gm.requiresManualConfirmation, false);

    const custom = await discoverMailProvider('ceo@mycorp.example', { skipDns: true });
    assert.ok(custom);
    assert.equal(custom.requiresManualConfirmation, true);

    const setup = getMailSetupCenterStatus(TEST_ENV);
    assert.equal(setup.length, 13);
    assert.ok(setup.every((s) => s.status !== 'PRODUCTION VERIFIED'));

    const setupRes = await dispatchApiRoute(new Request('http://localhost:3000/api/mail/setup-status'), 'mail/setup-status');
    assert.equal(setupRes.status, 200);

    const cronNoAuth = await dispatchApiRoute(
      new Request('http://localhost:3000/api/mail/jobs/run', { method: 'POST' }),
      'mail/jobs/run',
    );
    assert.equal(cronNoAuth.status, 401);

    const sendNoAuth = await dispatchApiRoute(
      new Request('http://localhost:3000/api/mail/send', { method: 'POST', body: '{}' }),
      'mail/send',
    );
    assert.equal(sendNoAuth.status, 401);

    // Confirm exact 12/12 Vercel serverless file budget
    const apiRoot = path.resolve(process.cwd(), 'api');
    const fns: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory() && e.name !== '_lib') walk(p);
        else if (e.isFile() && e.name.endsWith('.ts')) fns.push(p);
      }
    };
    walk(apiRoot);
    assert.equal(fns.length, 12);
  });

  it('builds opt-in 50-account / 10-org / 100k-metadata stress dataset with strict .example isolation and i18n parity', () => {
    const ds = buildVinaMailStressDataset();
    assert.equal(ds.organizations.length, 10);
    assert.equal(ds.accounts.length, 50);
    assert.equal(ds.messageMetadata.length, 100_000);
    assert.ok(ds.accounts.every((a) => a.email.endsWith('.example')));
    assert.ok(ds.generatedInMs >= 0);

    assert.deepEqual(Object.keys(MAIL_TEXT.vi.pro).sort(), Object.keys(MAIL_TEXT.en.pro).sort());
  });
});
