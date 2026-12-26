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
  buildManualTransferReconciliationNote,
  buildServerSidePaymentLinkRequest,
  computePayosChecksumHmac,
  evaluateRenewalReminderWindow,
  evaluateSubscriptionEntitlementActivation,
  getPaymentGatewayReadiness,
  verifyPayosWebhookChecksum,
} from '../api/_lib/payosAdapter';
import {
  getEmailReadiness,
  renderTransactionalEmailTemplate,
  sendTransactionalEmailSafely,
} from '../api/_lib/emailAdapter';
import {
  clearLocalMonitorEvents,
  getMonitoringConfigStatus,
  getRecentMonitorEvents,
  recordSafeMonitorEvent,
  scrubSensitiveText,
} from '../src/utils/monitoringAdapter';
import {
  buildXlsxBufferFromAoaSheets,
  buildXlsxBufferFromPayload,
  parseCsvOrTsvToMatrix,
  parseSpreadsheetBufferSafe,
} from '../src/utils/safeXlsxAdapter';
import { parseSpreadsheetWithWorkerGuard } from '../src/workers/spreadsheetWorker';
import { OWNER_ACTIVATION_SERVICES } from '../src/config/runtimeCapabilities';
import { createPendingPaymentOrder } from '../src/services/paymentFoundationService';
import { SAFE_RUNTIME_CACHE_NAMES } from '../src/utils/safePwaUpdate';

describe('V4.5 Release Metadata, 10 Owner Services & PWA Cache v45', () => {
  it('syncs version 4.5.1 across package.json, src/version.ts, Express/Vercel /api/health, and keeps 12/12 budget', async () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
      version: string;
      dependencies: Record<string, string>;
      overrides?: Record<string, string>;
    };
    assert.equal(pkg.version, '4.5.1');
    assert.equal(APP_VERSION, '4.5.1');
    assert.equal(APP_DEPLOYMENT_VERSION, '4.5.1');
    assert.equal(SERVERLESS_FUNCTION_COUNT, 12);
    assert.equal(pkg.dependencies.xlsx, undefined);
    assert.equal(pkg.overrides?.minimatch, '^11.0.12');

    const req = new Request('https://www.vinaoffice.asia/api/health', { method: 'GET' });
    const res = await dispatchApiRoute(req, 'health');
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      version: string;
      email: { configured: boolean; mode: string };
      payment: { configured: boolean; liveEnabled: boolean };
    };
    assert.equal(data.version, '4.5.1');
    assert.equal(data.email.configured, false);
    assert.equal(data.payment.liveEnabled, false);
  });

  it('defines all 10 explicit owner-controlled services and v451 Smart PWA cache names', () => {
    assert.equal(OWNER_ACTIVATION_SERVICES.length, 10);
    const names = OWNER_ACTIVATION_SERVICES.map((s) => s.id);
    for (const reqId of ['firebase', 'vercel', 'object_storage', 'gemini', 'payos', 'resend', 'sentry', 'upstash', 'turn_livekit', 'nexo_erp']) {
      assert.ok(names.includes(reqId), `Missing service ${reqId}`);
    }
    assert.ok(SAFE_RUNTIME_CACHE_NAMES.includes('vinaoffice-editors-v451'));
    assert.ok(SAFE_RUNTIME_CACHE_NAMES.includes('vinaoffice-vendors-v451'));
  });
});

describe('V4.5 ExcelJS Hardening, Large Dataset & Corrupt Input Safety', () => {
  it('roundtrips formulas, styles, notes, merges, and VND format without silent data loss', async () => {
    const buf = await buildXlsxBufferFromPayload({
      activeSheetId: 's1',
      sheets: [
        {
          id: 's1',
          name: 'BaoCao',
          cells: {
            A1: 'Hạng mục',
            B1: 'Số tiền',
            A2: 'Thiết bị văn phòng',
            B2: '1500000',
            A3: 'Tổng cộng',
            B3: '=SUM(B2:B2)',
          },
          styles: {
            A1: { bold: true, bg: '#e2e8f0' },
            B2: { format: 'vnd' },
            B3: { format: 'vnd', bold: true },
          },
          notes: { B2: 'Hóa đơn GTGT hợp lệ' },
          merges: [{ start: 'A5', end: 'B5' }],
        },
      ],
    });
    const parsed = await parseSpreadsheetWithWorkerGuard('baocao.xlsx', buf, { preferMainThread: true });
    assert.equal(parsed.sheets.length, 1);
    assert.equal(parsed.sheets[0].cells.A2, 'Thiết bị văn phòng');
    assert.equal(parsed.sheets[0].cells.B3, '=SUM(B2:B2)');
    assert.equal(parsed.sheets[0].notes?.B2, 'Hóa đơn GTGT hợp lệ');
    assert.equal(parsed.sheets[0].merges?.length, 1);
  });

  it('handles large datasets (1,000+ rows), semicolon/CRLF CSV edge cases, corrupt ZIP, and rejects legacy .xls', async () => {
    const rows: unknown[][] = [['STT', 'Tên nhân sự', 'Lương']];
    for (let i = 1; i <= 1050; i += 1) {
      rows.push([i, `Nhân viên ${i}`, 10_000_000 + i * 1000]);
    }
    const bigBuf = await buildXlsxBufferFromAoaSheets([{ name: 'Payroll', rows }]);
    const parsedBig = await parseSpreadsheetBufferSafe('payroll.xlsx', bigBuf, { maxRows: 1100, maxCols: 10 });
    assert.equal(parsedBig.rawSheets[0].matrix.length, 1051);
    assert.equal(parsedBig.sheets[0].cells.B1051, 'Nhân viên 1050');

    const semiMatrix = parseCsvOrTsvToMatrix('\uFEFF"Mã";"Mô tả"\r\n"A01";"Có; ""dấu chấm phẩy"""\r\n', ';');
    assert.equal(semiMatrix.length, 2);
    assert.equal(semiMatrix[1][1], 'Có; "dấu chấm phẩy"');

    const corruptBuf = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x01, 0x02]).buffer;
    await assert.rejects(() => parseSpreadsheetBufferSafe('corrupt.xlsx', corruptBuf));

    const ole2Buf = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).buffer;
    await assert.rejects(() => parseSpreadsheetBufferSafe('legacy.xls', ole2Buf), /BIFF8|\.xls/);
  });
});

describe('V4.5 payOS Adapter, Email Templates & Privacy-Safe Monitoring', () => {
  it('enforces server-authoritative payOS checksum, replay/idempotency, and blocks client callbacks', () => {
    const readiness = getPaymentGatewayReadiness({});
    assert.equal(readiness.configured, false);
    assert.equal(readiness.mode, 'config_required');

    const checksumKey = 'test_payos_checksum_key';
    const link = buildServerSidePaymentLinkRequest({
      orderCode: 20260451,
      planId: 'pro',
      billingCycle: 'monthly',
      returnUrl: 'https://www.vinaoffice.asia/billing/return',
      cancelUrl: 'https://www.vinaoffice.asia/billing/cancel',
      checksumKey,
    });
    assert.equal(link.ok, true);
    if (!link.ok) return;
    assert.equal(link.serverTotalVnd, 199_000);

    const payload = { orderCode: 20260451, amount: 199_000, status: 'PAID' };
    const sig = computePayosChecksumHmac(payload, checksumKey);
    const seen = new Set<string>();
    const nowMs = 1_750_000_000_000;
    const tsSec = Math.floor(nowMs / 1000);

    assert.equal(verifyPayosWebhookChecksum({ data: payload, signature: sig, checksumKey, eventId: 'e1', processedEventIds: seen, timestampSec: tsSec, nowMs }).ok, true);
    assert.equal(verifyPayosWebhookChecksum({ data: payload, signature: sig, checksumKey, eventId: 'e1', processedEventIds: seen, timestampSec: tsSec, nowMs }).reason, 'DUPLICATE_EVENT');
    assert.equal(verifyPayosWebhookChecksum({ data: payload, signature: sig, checksumKey, eventId: 'e2', processedEventIds: seen, timestampSec: tsSec - 600, nowMs }).reason, 'REPLAY_WINDOW_EXCEEDED');
    assert.equal(verifyPayosWebhookChecksum({ data: payload, signature: 'aa'.repeat(32), checksumKey, eventId: 'e3', processedEventIds: seen, timestampSec: tsSec, nowMs }).reason, 'INVALID_SIGNATURE');

    const order = createPendingPaymentOrder({ orderId: 'ord_45', ownerUid: 'u1', planId: 'pro', billingCycle: 'monthly', provider: 'payos', idempotencyKey: 'ik_45' });
    assert.equal(evaluateSubscriptionEntitlementActivation({ order, source: 'client_callback', paidAmountVnd: 199_000, verifiedByRef: 'cb' }).allowActivation, false);
    assert.equal(evaluateSubscriptionEntitlementActivation({ order, source: 'verified_webhook', paidAmountVnd: 1000, verifiedByRef: 'wh_1' }).reason, 'AMOUNT_MISMATCH');
    assert.equal(evaluateSubscriptionEntitlementActivation({ order, source: 'verified_webhook', paidAmountVnd: 199_000, verifiedByRef: 'wh_2' }).allowActivation, true);

    assert.equal(buildManualTransferReconciliationNote({ orderId: 'ord_45', provider: 'manual_bank_transfer', bankRef: 'FT261234', receivedAmountVnd: 199_000, reviewerAdminUid: 'admin_1' }).ok, true);
    assert.equal(evaluateRenewalReminderWindow({ expiresAtMs: nowMs + 2 * 86_400_000, nowMs }).stage, 'd3');
  });

  it('escapes HTML in email templates and keeps email sending strictly CONFIG_REQUIRED', async () => {
    assert.equal(getEmailReadiness({}).configured, false);
    const rendered = renderTransactionalEmailTemplate('org_invite', {
      displayName: '<script>alert(1)</script>',
      orgName: 'Công ty "An Toàn" & Co',
      roleLabel: 'Biên tập viên',
      actionUrl: 'javascript:alert(1)',
    });
    assert.ok(!rendered.html.includes('<script>'));
    assert.ok(rendered.html.includes('&lt;script&gt;'));
    assert.ok(!rendered.html.includes('javascript:alert(1)'));

    const res = await sendTransactionalEmailSafely({ to: 'user@vinaoffice.asia', templateId: 'verify_email', vars: { displayName: 'Test' }, env: {} });
    assert.equal(res.sent, false);
    assert.equal(res.code, 'CONFIG_REQUIRED');
  });

  it('scrubs secrets and emails inside the bounded monitoring ring buffer', () => {
    clearLocalMonitorEvents();
    const cleaned = scrubSensitiveText('Failed with Bearer eyJhbGciOiJIUzI1NiJ9.abc.def and user alice@corp.vn');
    assert.ok(!cleaned.includes('eyJhbGci'));
    assert.ok(!cleaned.includes('alice@corp.vn'));

    recordSafeMonitorEvent({ severity: 'error', category: 'api', message: 'API key AIzaSyFakeKey123456789 failed', context: { apiKey: 'secret_val', safeCode: 503 } });
    const events = getRecentMonitorEvents(5);
    assert.equal(events.length, 1);
    assert.equal(events[0].context.apiKey, '[REDACTED]');
    assert.equal(events[0].context.safeCode, 503);
    assert.equal(events[0].forwardedToSentry, false);
    assert.equal(getMonitoringConfigStatus(false).externalForwardingEnabled, false);
  });
});
