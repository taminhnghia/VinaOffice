import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { APP_VERSION } from '../src/version';
import {
  APP_DEPLOYMENT_VERSION,
  SERVERLESS_FUNCTION_COUNT,
  dispatchApiRoute,
} from '../api/_lib/aiRouteHandlers';
import {
  WORKSPACE_TEMPLATE_COUNTS,
  WORKSPACE_TEMPLATE_FEATURED,
} from '../src/data/workspaceTemplateMeta';
import { parseCsvOrTsvToMatrix } from '../src/utils/safeXlsxAdapter';
import { parseSpreadsheetWithWorkerGuard } from '../src/workers/spreadsheetWorker';
import {
  PAYMENT_PROVIDER_ADAPTERS,
  PAYMENT_WEBHOOK_MAX_SKEW_SEC,
  calculateAuthoritativeOrderAmount,
  canGrantEntitlementFromClientCallback,
  computeHmacSha256Hex,
  createPendingPaymentOrder,
  createRefundRecord,
  getServerAuthoritativePlanPriceVnd,
  validateSeatAllocation,
  verifyPaymentWebhookRequest,
} from '../src/services/paymentFoundationService';

describe('V4.4 Release Metadata & Hardened Dependency Hygiene', () => {
  it('syncs package.json, src/version.ts, Vercel and Express /api/health to 4.7.0 (12/12 functions)', () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
      version: string;
      dependencies: Record<string, string>;
      overrides?: Record<string, string>;
    };
    assert.equal(pkg.version, '4.7.0');
    assert.equal(APP_VERSION, '4.7.0');
    assert.equal(APP_DEPLOYMENT_VERSION, '4.7.0');
    assert.equal(SERVERLESS_FUNCTION_COUNT, 12);

    assert.equal(pkg.dependencies.xlsx, undefined);
    assert.equal(pkg.dependencies.exceljs, '4.4.0');
    assert.equal(pkg.dependencies['react-is'], '^19.0.0');
    assert.equal(pkg.overrides?.unzipper, '^0.12.5');
    assert.equal(pkg.overrides?.uuid, '^11.1.1');
    assert.equal(pkg.overrides?.minimatch, '^11.0.12');

    const serverSrc = readFileSync(resolve(process.cwd(), 'server.ts'), 'utf8');
    assert.match(serverSrc, /version:\s*'4\.7\.0'/);
  });

  it('reports non-secret payment/sentry status on /api/health', async () => {
    const req = new Request('https://www.vinaoffice.asia/api/health', { method: 'GET' });
    const resp = await dispatchApiRoute(req, 'health');
    assert.equal(resp.status, 200);
    const data = (await resp.json()) as {
      version: string;
      payment: { configured: boolean; mode: string; providers: string[] };
      sentry: { configured: boolean };
    };
    assert.equal(data.version, '4.7.0');
    assert.equal(data.payment.configured, false);
    assert.equal(data.payment.mode, 'config_required');
    assert.deepEqual(data.payment.providers, ['payos', 'stripe', 'manual_bank_transfer']);
    assert.equal(typeof data.sentry.configured, 'boolean');
  });
});

describe('V4.4 Lightweight Template Meta & Hardened Spreadsheet Adapter', () => {
  it('keeps lightweight template metadata consistent with catalog totals', () => {
    assert.equal(
      WORKSPACE_TEMPLATE_COUNTS.word + WORKSPACE_TEMPLATE_COUNTS.excel + WORKSPACE_TEMPLATE_COUNTS.ppt,
      WORKSPACE_TEMPLATE_COUNTS.total
    );
    assert.equal(WORKSPACE_TEMPLATE_FEATURED.length, 4);
  });

  it('parses RFC-4180 CSV/TSV with Vietnamese UTF-8, BOM, and escaped quotes', () => {
    const csv = '\uFEFF"Họ và tên","Ghi chú","Số tiền"\r\n"Nguyễn Văn A","Có, ""dấu phẩy""",1500000\r\n"Trần Thị B","Bình thường",2000000';
    const matrix = parseCsvOrTsvToMatrix(csv, ',');
    assert.equal(matrix.length, 3);
    assert.equal(matrix[0][0], 'Họ và tên');
    assert.equal(matrix[1][1], 'Có, "dấu phẩy"');
    assert.equal(matrix[2][0], 'Trần Thị B');
  });

  it('honors AbortSignal cancellation in parseSpreadsheetWithWorkerGuard', async () => {
    const ac = new AbortController();
    ac.abort();
    await assert.rejects(
      () => parseSpreadsheetWithWorkerGuard('test.csv', new Uint8Array([65, 44, 66]).buffer, { signal: ac.signal }),
      /hủy/i
    );
  });
});

describe('V4.4 Payment Foundation Security Invariants (Locked, Zero Auto-Activation)', () => {
  it('keeps all payment providers locked in config_required mode and blocks client callbacks', () => {
    assert.equal(PAYMENT_PROVIDER_ADAPTERS.length, 3);
    for (const p of PAYMENT_PROVIDER_ADAPTERS) {
      assert.equal(p.enabled, false);
      assert.equal(p.mode, 'config_required');
    }
    assert.equal(canGrantEntitlementFromClientCallback(), false);
  });

  it('computes server-authoritative pricing, extra seats, and coupons safely', () => {
    assert.equal(getServerAuthoritativePlanPriceVnd('basic', 'monthly'), 79_000);
    assert.equal(getServerAuthoritativePlanPriceVnd('pro', 'annual'), 1_990_000);
    const nowMs = 1_700_000_000_000;
    const order = createPendingPaymentOrder({
      orderId: 'ord_test_1',
      ownerUid: 'u_alice',
      planId: 'pro',
      billingCycle: 'monthly',
      provider: 'payos',
      idempotencyKey: 'idem_1',
      extraSeats: 2,
      coupon: { code: 'beta20', discountPct: 20, maxDiscountVnd: 50_000, allowedPlans: ['pro', 'business'], expiresAtMs: nowMs + 86_400_000, active: true },
      nowMs,
    });
    assert.equal(order.status, 'pending');
    assert.equal(order.discountVnd, 50_000);
    assert.equal(order.totalVnd, order.subtotalVnd - 50_000);
    const expired = calculateAuthoritativeOrderAmount({
      planId: 'pro',
      billingCycle: 'monthly',
      coupon: { code: 'OLD', discountPct: 50, maxDiscountVnd: 100_000, allowedPlans: ['pro'], expiresAtMs: nowMs - 1000, active: true },
      nowMs,
    });
    assert.equal(expired.couponRejectedReason, 'COUPON_EXPIRED');
  });

  it('verifies HMAC-SHA256 webhooks with replay window and idempotency protection', async () => {
    const secret = 'test_webhook_secret_only';
    const rawBody = JSON.stringify({ orderId: 'ord_1', status: 'paid' });
    const nowMs = 1_700_000_000_000;
    const tsSec = Math.floor(nowMs / 1000);
    const sig = await computeHmacSha256Hex(secret, `${tsSec}.${rawBody}`);
    const seen = new Set<string>();

    assert.equal((await verifyPaymentWebhookRequest({ secret, rawBody, timestampSec: tsSec, signatureHex: sig, idempotencyKey: 'evt_1', processedKeys: seen, nowMs })).ok, true);
    assert.equal((await verifyPaymentWebhookRequest({ secret, rawBody, timestampSec: tsSec, signatureHex: sig, idempotencyKey: 'evt_1', processedKeys: seen, nowMs })).reason, 'DUPLICATE_EVENT');
    assert.equal((await verifyPaymentWebhookRequest({ secret, rawBody, timestampSec: tsSec - PAYMENT_WEBHOOK_MAX_SKEW_SEC - 10, signatureHex: sig, idempotencyKey: 'evt_2', processedKeys: seen, nowMs })).reason, 'REPLAY_WINDOW_EXCEEDED');
    assert.equal((await verifyPaymentWebhookRequest({ secret, rawBody, timestampSec: tsSec, signatureHex: '00'.repeat(32), idempotencyKey: 'evt_3', processedKeys: seen, nowMs })).reason, 'INVALID_SIGNATURE');
  });

  it('validates refund rules and organization seat caps', () => {
    const pendingOrder = createPendingPaymentOrder({ orderId: 'ord_r', ownerUid: 'u1', planId: 'basic', billingCycle: 'monthly', provider: 'stripe', idempotencyKey: 'idem_r' });
    assert.equal(createRefundRecord({ refundId: 'ref_1', order: pendingOrder, amountVnd: 10_000, reason: 'test', approvedByAdminUid: 'admin_1' }).ok, false);
    const paidOrder = { ...pendingOrder, status: 'paid' as const };
    assert.equal(createRefundRecord({ refundId: 'ref_2', order: paidOrder, amountVnd: 50_000, reason: 'Customer request', approvedByAdminUid: 'admin_1' }).ok, true);
    assert.equal(validateSeatAllocation({ orgId: 'org1', planId: 'basic', maxSeats: 3, assignedUids: ['u1', 'u2', 'u2'] }).allowed, true);
    assert.equal(validateSeatAllocation({ orgId: 'org1', planId: 'basic', maxSeats: 2, assignedUids: ['u1', 'u2', 'u3'] }).reason, 'SEAT_LIMIT_EXCEEDED');
  });
});
