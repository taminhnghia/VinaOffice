import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  APP_DEPLOYMENT_VERSION,
  dispatchApiRoute,
} from '../api/_lib/aiRouteHandlers.ts';
import {
  deriveServiceState,
  evaluateCommercialReadiness,
  isAuthorizedOwnerAdmin,
} from '../api/_lib/readinessState.ts';
import {
  getEmailReadiness,
  maskEmailForLog,
  resetEmailAdapterGuardsForTesting,
  sendTransactionalEmailSafely,
} from '../api/_lib/emailAdapter.ts';
import {
  cancelPayosPaymentLink,
  computePayosChecksumHmac,
  createPayosCheckoutOrder,
  getPaymentGatewayReadiness,
  processPayosWebhookTransaction,
  queryPayosPaymentStatus,
} from '../api/_lib/payosAdapter.ts';
import {
  PaymentLedgerStore,
} from '../api/_lib/paymentStore.ts';
import { createPendingPaymentOrder } from '../src/services/paymentFoundationService.ts';

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectTsFiles(full));
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

describe('V4.5.1 Env Boundary, Serverless Budget & 8-State Readiness', () => {
  it('removes all VITE_GEMINI_API_KEY fallbacks from api/, documents required keys in .env.example, and keeps 12/12 functions', () => {
    const apiFiles = collectTsFiles('api');
    for (const file of apiFiles) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(!content.includes('VITE_GEMINI_API_KEY'), `Forbidden VITE_GEMINI_API_KEY found in ${file}`);
    }
    const serverlessFiles = apiFiles.filter((f) => !f.replace(/\\/g, '/').includes('api/_lib/'));
    assert.equal(serverlessFiles.length, 12, `Expected 12 serverless functions, found ${serverlessFiles.length}`);

    const envExample = fs.readFileSync('.env.example', 'utf8');
    for (const key of [
      'FIREBASE_PROJECT_ID',
      'FIREBASE_STORAGE_BUCKET',
      'FIREBASE_STORAGE_SERVICE_ACCOUNT',
      'OWNER_ADMIN_EMAILS',
      'PAYOS_API_BASE_URL',
      'PAYOS_RETURN_URL',
      'PAYOS_CANCEL_URL',
      'PAYMENT_INTEGRATION_VERIFIED',
      'EMAIL_ALLOWED_FROM_DOMAINS',
      'EMAIL_RATE_LIMIT_PER_HOUR',
      'AI_DAILY_QUOTA_PER_USER',
      'AI_GATEWAY_DEFAULT_TIMEOUT_MS',
      'GOOGLE_API_KEY',
    ]) {
      assert.ok(envExample.includes(`${key}=`), `Missing ${key} in .env.example`);
    }
  });

  it('never treats PAYMENT_LIVE_ENABLED alone as verified/sandbox_ready and keeps TURN/ERP optional', () => {
    const liveWithoutVerify = getPaymentGatewayReadiness({
      PAYOS_CLIENT_ID: 'cid',
      PAYOS_API_KEY: 'key',
      PAYOS_CHECKSUM_KEY: 'chk',
      PAYMENT_LIVE_ENABLED: 'true',
      PAYMENT_INTEGRATION_VERIFIED: 'false',
    });
    assert.equal(liveWithoutVerify.state, 'CONFIGURED');
    assert.equal(liveWithoutVerify.mode, 'configured');
    assert.equal(liveWithoutVerify.integrationVerified, false);

    const lockedUnverified = getPaymentGatewayReadiness({
      PAYOS_CLIENT_ID: 'cid',
      PAYOS_API_KEY: 'key',
      PAYOS_CHECKSUM_KEY: 'chk',
      PAYMENT_LIVE_ENABLED: 'false',
    });
    assert.equal(lockedUnverified.state, 'LIVE_LOCKED');

    const verifiedAndLive = getPaymentGatewayReadiness({
      PAYOS_CLIENT_ID: 'cid',
      PAYOS_API_KEY: 'key',
      PAYOS_CHECKSUM_KEY: 'chk',
      PAYMENT_LIVE_ENABLED: 'true',
      PAYMENT_INTEGRATION_VERIFIED: 'true',
    });
    assert.equal(verifiedAndLive.state, 'LIVE_ENABLED');

    // TURN and NEXO ERP must NOT block standard Office commercialReady
    const evalRes = evaluateCommercialReadiness({
      storageDurable: true,
      rateLimitConfigured: true,
      aiConfigured: true,
      paymentState: 'INTEGRATION_VERIFIED',
      emailState: 'LIVE_ENABLED',
      turnConfigured: false,
      erpConfigured: false,
    });
    assert.equal(evalRes.commercialReady, true);
    assert.equal(evalRes.turnOptionalReady, false);
    assert.equal(evalRes.erpOptionalReady, false);
    assert.equal(evalRes.blockers.length, 0);

    // State machine check for unverified live flag
    assert.equal(
      deriveServiceState({ configured: true, liveEnabled: true, integrationVerified: false, requiresLiveKillSwitch: true }),
      'CONFIGURED'
    );
    assert.equal(
      isAuthorizedOwnerAdmin({ email: 'owner@vinaoffice.asia', emailVerified: true }, { OWNER_ADMIN_EMAILS: 'owner@vinaoffice.asia' }),
      true
    );
    assert.equal(
      isAuthorizedOwnerAdmin({ email: 'owner@vinaoffice.asia', emailVerified: false }, { OWNER_ADMIN_EMAILS: 'owner@vinaoffice.asia' }),
      false
    );
    assert.equal(
      isAuthorizedOwnerAdmin({ email: 'other@vinaoffice.asia', emailVerified: true }, { OWNER_ADMIN_EMAILS: 'owner@vinaoffice.asia' }),
      false
    );
  });
});

describe('V4.5.1 Real Resend HTTPS Email Transport (Mocked Fetch)', () => {
  beforeEach(() => {
    resetEmailAdapterGuardsForTesting();
  });

  it('sends via Resend with Bearer auth, Idempotency-Key, retries on 429/5xx, and masks email', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    let attempt = 0;
    const mockFetch: typeof fetch = async (url, init) => {
      attempt += 1;
      calls.push({ url: String(url), init });
      if (attempt === 1) return new Response('rate limit', { status: 429 });
      if (attempt === 2) return new Response('server error', { status: 503 });
      return new Response(JSON.stringify({ id: 're_msg_451' }), { status: 200 });
    };

    const env: NodeJS.ProcessEnv = {
      RESEND_API_KEY: 're_test_key',
      MAIL_FROM_ADDRESS: 'VinaOffice AI <no-reply@vinaoffice.asia>',
      EMAIL_ALLOWED_FROM_DOMAINS: 'vinaoffice.asia',
      EMAIL_LIVE_ENABLED: 'true',
      EMAIL_RATE_LIMIT_PER_HOUR: '5',
    };
    assert.equal(getEmailReadiness(env).state, 'CONFIGURED');

    const res = await sendTransactionalEmailSafely({
      to: 'recipient@example.com',
      templateId: 'payment_receipt',
      vars: {
        displayName: 'Nguyễn Văn A',
        orderId: 'VO-451',
        planLabel: 'Pro',
        amountVndFormatted: '199.000 ₫',
        actionUrl: 'http://insecure.example.com/evil',
      },
      idempotencyKey: 'idem_email_1',
      env,
      fetchImpl: mockFetch,
    });
    assert.equal(res.sent, true);
    assert.equal(res.code, 'DISPATCHED');
    assert.equal(res.messageId, 're_msg_451');
    assert.equal(res.attempts, 3);
    assert.ok(!res.maskedRecipient.includes('recipient@'));
    assert.equal(maskEmailForLog('alice@corp.vn'), 'al***@corp.vn');

    const lastCall = calls[calls.length - 1];
    assert.equal(lastCall.url, 'https://api.resend.com/emails');
    const hdrs = lastCall.init?.headers as Record<string, string>;
    assert.equal(hdrs.Authorization, 'Bearer re_test_key');
    assert.ok(hdrs['Idempotency-Key']);
    const body = JSON.parse(String(lastCall.init?.body));
    assert.ok(!body.html.includes('http://insecure.example.com'));

    // Duplicate idempotency key is suppressed without calling fetch again
    const dup = await sendTransactionalEmailSafely({
      to: 'recipient@example.com',
      templateId: 'payment_receipt',
      vars: { displayName: 'A' },
      idempotencyKey: 'idem_email_1',
      env,
      fetchImpl: mockFetch,
    });
    assert.equal(dup.sent, false);
    assert.equal(dup.code, 'DUPLICATE_SUPPRESSED');
    assert.equal(calls.length, 3);
  });

  it('enforces sender domain allowlist, Firebase duplicate guard, hourly rate limit, and honest SMTP status', async () => {
    const badDomain = await sendTransactionalEmailSafely({
      to: 'a@example.com',
      templateId: 'verify_email',
      vars: { displayName: 'A' },
      env: {
        RESEND_API_KEY: 're_test',
        MAIL_FROM_ADDRESS: 'spoof@evil.com',
        EMAIL_ALLOWED_FROM_DOMAINS: 'vinaoffice.asia',
        EMAIL_LIVE_ENABLED: 'true',
      },
    });
    assert.equal(badDomain.code, 'SENDER_DOMAIN_NOT_ALLOWED');

    const dupFb = await sendTransactionalEmailSafely({
      to: 'a@example.com',
      templateId: 'verify_email',
      vars: { displayName: 'A' },
      firebaseAlreadySent: true,
      env: {
        RESEND_API_KEY: 're_test',
        MAIL_FROM_ADDRESS: 'no-reply@vinaoffice.asia',
        EMAIL_LIVE_ENABLED: 'true',
      },
    });
    assert.equal(dupFb.code, 'DUPLICATE_SUPPRESSED');

    const smtpRes = await sendTransactionalEmailSafely({
      to: 'a@example.com',
      templateId: 'verify_email',
      vars: { displayName: 'A' },
      env: { SMTP_HOST: 'smtp.example.com', SMTP_USER: 'u', SMTP_PASS: 'p', MAIL_FROM_ADDRESS: 'no-reply@vinaoffice.asia' },
    });
    assert.equal(smtpRes.code, 'SMTP_TRANSPORT_UNAVAILABLE');

    const limitedEnv: NodeJS.ProcessEnv = {
      RESEND_API_KEY: 're_test',
      MAIL_FROM_ADDRESS: 'no-reply@vinaoffice.asia',
      EMAIL_ALLOWED_FROM_DOMAINS: 'vinaoffice.asia',
      EMAIL_LIVE_ENABLED: 'false',
      EMAIL_RATE_LIMIT_PER_HOUR: '1',
    };
    const okFetch: typeof fetch = async () => new Response(JSON.stringify({ id: 'm1' }), { status: 200 });
    const first = await sendTransactionalEmailSafely({
      to: 'rate@example.com',
      templateId: 'verify_email',
      vars: { displayName: 'R' },
      idempotencyKey: 'rl_1',
      isOwnerConnectionTest: true,
      env: limitedEnv,
      fetchImpl: okFetch,
    });
    assert.equal(first.sent, true);
    const second = await sendTransactionalEmailSafely({
      to: 'rate@example.com',
      templateId: 'verify_email',
      vars: { displayName: 'R' },
      idempotencyKey: 'rl_2',
      isOwnerConnectionTest: true,
      env: limitedEnv,
      fetchImpl: okFetch,
    });
    assert.equal(second.code, 'RATE_LIMITED');
  });
});

describe('V4.5.1 payOS v2 REST Client & Atomic Payment Ledger Idempotency', () => {
  it('creates checkout, rejects untrusted redirects, queries status, and cancels link via mocked payOS v2 API', async () => {
    const store = new PaymentLedgerStore();
    const env: NodeJS.ProcessEnv = {
      PAYOS_CLIENT_ID: 'cid_451',
      PAYOS_API_KEY: 'apikey_451',
      PAYOS_CHECKSUM_KEY: 'chk_451',
      PAYOS_API_BASE_URL: 'https://api-merchant.payos.vn',
      PAYMENT_ALLOWED_REDIRECT_ORIGINS: 'https://www.vinaoffice.asia',
    };
    const badRedirect = await createPayosCheckoutOrder({
      ownerUid: 'u_pay_1',
      planId: 'pro',
      billingCycle: 'monthly',
      idempotencyKey: 'ik_bad_451',
      returnUrl: 'https://evil.example.com/return',
      cancelUrl: 'https://www.vinaoffice.asia/billing/cancel',
      env,
      store,
      enforceActivationGate: false,
      fetchImpl: async () => { throw new Error('Should not call fetch'); },
    });
    assert.equal(badRedirect.code, 'DISALLOWED_REDIRECT_URL');

    const mockFetch: typeof fetch = async (url, init) => {
      const u = String(url);
      const hdrs = init?.headers as Record<string, string>;
      assert.equal(hdrs['x-client-id'], 'cid_451');
      assert.equal(hdrs['x-api-key'], 'apikey_451');
      if (u.endsWith('/v2/payment-requests') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({ code: '00', data: { checkoutUrl: 'https://pay.payos.vn/web/abc', paymentLinkId: 'pl_1' } }),
          { status: 200 }
        );
      }
      if (u.endsWith('/v2/payment-requests/20260451') && init?.method === 'GET') {
        return new Response(JSON.stringify({ code: '00', data: { status: 'PENDING', amount: 199000 } }), { status: 200 });
      }
      if (u.endsWith('/v2/payment-requests/20260451/cancel') && init?.method === 'POST') {
        return new Response(JSON.stringify({ code: '00' }), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    };

    const created = await createPayosCheckoutOrder({
      ownerUid: 'u_pay_1',
      planId: 'pro',
      billingCycle: 'monthly',
      idempotencyKey: 'ik_ok_451_1',
      orderCode: 20260451,
      env,
      store,
      fetchImpl: mockFetch,
      enforceActivationGate: false,
    });
    assert.equal(created.ok, true);
    assert.equal(created.checkoutUrl, 'https://pay.payos.vn/web/abc');

    const statusRes = await queryPayosPaymentStatus({ orderCode: 20260451, env, fetchImpl: mockFetch });
    assert.equal(statusRes.ok, true);
    assert.equal(statusRes.status, 'PENDING');
    assert.equal(statusRes.amountVnd, 199000);

    const cancelRes = await cancelPayosPaymentLink({ orderCode: 20260451, env, fetchImpl: mockFetch });
    assert.equal(cancelRes.ok, true);
  });

  it('prevents concurrent double-activation, double-extension, txRef reuse, and rolls back cleanly on partial failure', async () => {
    const store = new PaymentLedgerStore();
    const checksumKey = 'wh_secret_451';
    const nowMs = 1_760_000_000_000;

    const order1 = createPendingPaymentOrder({
      orderId: 'ord_451_a',
      ownerUid: 'u_1',
      planId: 'pro',
      billingCycle: 'monthly',
      provider: 'payos',
      idempotencyKey: 'ik_a',
      nowMs,
    });
    await store.createOrder(order1, 9001);

    const order2 = createPendingPaymentOrder({
      orderId: 'ord_451_b',
      ownerUid: 'u_2',
      planId: 'pro',
      billingCycle: 'monthly',
      provider: 'payos',
      idempotencyKey: 'ik_b',
      nowMs,
    });
    await store.createOrder(order2, 9002);

    // 1. Simulate partial failure mid-transaction -> MUST roll back and stay retryable
    const data1 = { orderCode: 9001, amount: 199_000, status: 'PAID', reference: 'TX_REF_9001' };
    const sig1 = computePayosChecksumHmac(data1, checksumKey);
    const partial = await processPayosWebhookTransaction({
      data: data1,
      signature: sig1,
      checksumKey,
      eventKey: 'evt_9001',
      nowMs,
      store,
      simulateEntitlementFailure: true,
    });
    assert.equal(partial.ok, false);
    assert.equal(partial.reason, 'PARTIAL_FAILURE_ROLLED_BACK');
    assert.equal((await store.getOrderByCode(9001))?.status, 'pending');
    assert.equal(await store.getEntitlementForUser('u_1'), null);
    assert.equal((await store.getEvent('payos:9001:TX_REF_9001'))?.status, 'failed');

    // 2. Concurrent duplicate webhook retries -> EXACTLY ONE activation, ZERO double-extension
    const results = await Promise.all([
      processPayosWebhookTransaction({ data: data1, signature: sig1, checksumKey, eventKey: 'evt_9001', nowMs, store }),
      processPayosWebhookTransaction({ data: data1, signature: sig1, checksumKey, eventKey: 'evt_9001', nowMs, store }),
      processPayosWebhookTransaction({ data: data1, signature: sig1, checksumKey, eventKey: 'evt_9001', nowMs, store }),
    ]);
    assert.equal(results.filter((r) => r.ok && r.reason === 'ACTIVATED').length, 1);
    assert.equal(results.filter((r) => !r.ok && r.reason === 'DUPLICATE_EVENT').length, 2);
    const ent1 = await store.getEntitlementForUser('u_1');
    assert.ok(ent1);
    assert.equal(ent1.expiresAtMs - nowMs, 30 * 86_400_000);

    // 3. Reusing TX_REF_9001 on a different order must be rejected
    const dataReuse = { orderCode: 9002, amount: 199_000, status: 'PAID', reference: 'TX_REF_9001' };
    const sigReuse = computePayosChecksumHmac(dataReuse, checksumKey);
    const reused = await processPayosWebhookTransaction({
      data: dataReuse,
      signature: sigReuse,
      checksumKey,
      eventKey: 'evt_9002_reuse',
      nowMs,
      store,
    });
    assert.equal(reused.ok, false);
    assert.equal(reused.reason, 'TX_REF_ALREADY_USED');

    // 4. Amount mismatch must be rejected
    const dataMismatch = { orderCode: 9002, amount: 1_000, status: 'PAID', reference: 'TX_REF_9002_BAD' };
    const sigMismatch = computePayosChecksumHmac(dataMismatch, checksumKey);
    const mismatch = await processPayosWebhookTransaction({
      data: dataMismatch,
      signature: sigMismatch,
      checksumKey,
      eventKey: 'evt_9002_bad',
      nowMs,
      store,
    });
    assert.equal(mismatch.ok, false);
    assert.equal(mismatch.reason, 'AMOUNT_MISMATCH');

    // 5. Full refund transitions order & entitlement to refunded
    const refund = await store.recordRefund({
      refundId: 'ref_9001',
      orderId: 'ord_451_a',
      amountVnd: 199_000,
      reason: 'Khách yêu cầu hủy',
      approvedByAdminUid: 'owner_admin',
      nowMs: nowMs + 1000,
    });
    assert.equal(refund.ok, true);
    assert.equal((await store.getOrderByCode(9001))?.status, 'refunded');
    assert.equal((await store.getEntitlementForUser('u_1'))?.status, 'refunded');
    assert.ok((await store.listAuditLogs(20)).length >= 5);
  });
});

describe('V4.5.1 Protected Dispatcher Routes & /api/health', () => {
  it('enforces auth on email/test, payments/*, admin/diagnostics and reports honest 4.5.1 health', async () => {
    assert.equal(APP_DEPLOYMENT_VERSION, '4.7.0');
    const healthRes = await dispatchApiRoute(new Request('https://www.vinaoffice.asia/api/health'), 'health');
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as Record<string, any>;
    assert.equal(health.version, '4.7.0');
    assert.equal(health.turn.requiredForOfficeCommercial, false);
    assert.equal(health.erp.requiredForOfficeCommercial, false);
    assert.ok(typeof health.email.state === 'string');
    assert.ok(typeof health.payment.state === 'string');

    for (const [route, method] of [
      ['email/test', 'POST'],
      ['payments/checkout', 'POST'],
      ['payments/orders', 'GET'],
      ['payments/orders/cancel', 'POST'],
      ['payments/reconcile', 'POST'],
      ['admin/diagnostics', 'GET'],
    ] as const) {
      const res = await dispatchApiRoute(
        new Request(`https://www.vinaoffice.asia/api/${route}`, { method }),
        route
      );
      assert.equal(res.status, 401, `Expected 401 for unauthenticated ${method} /api/${route}`);
    }

    const whRes = await dispatchApiRoute(
      new Request('https://www.vinaoffice.asia/api/payments/webhook/payos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { orderCode: 1 }, signature: 'aa' }),
      }),
      'payments/webhook/payos'
    );
    assert.ok(whRes.status === 503 || whRes.status === 401);
  });
});
