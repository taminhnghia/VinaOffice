import crypto from 'node:crypto';
import type {
  BillingCycle,
  PaymentOrderRecord,
  PaymentOrderStatus,
  PaymentProviderId,
  RefundRecord,
} from '../../src/services/paymentFoundationService.ts';
import { createRefundRecord } from '../../src/services/paymentFoundationService.ts';
import type { SubscriptionPlanId } from '../../src/services/subscriptionService.ts';

export type PaymentEventStatus = 'processing' | 'processed' | 'failed' | 'duplicate';

export interface StoredPaymentOrder extends PaymentOrderRecord {
  orderCode: number;
  providerTxRef?: string;
  checkoutUrl?: string;
  paymentLinkId?: string;
  reconciliationNote?: string;
  verifiedByAdminUid?: string;
  updatedAtMs: number;
  refundedTotalVnd: number;
  entitlementVersion: number;
}

export interface StoredPaymentEvent {
  eventKey: string;
  provider: PaymentProviderId;
  orderCode: number;
  orderId?: string;
  providerTxRef?: string;
  amountVnd: number;
  status: PaymentEventStatus;
  attempts: number;
  lastError?: string;
  receivedAtMs: number;
  processedAtMs?: number;
}

export interface StoredSubscriptionEntitlement {
  ownerUid: string;
  orgId?: string;
  planId: SubscriptionPlanId;
  status: 'active' | 'refunded' | 'canceled';
  billingCycle: BillingCycle;
  seats: number;
  periodStartMs: number;
  expiresAtMs: number;
  lastOrderId: string;
  lastEventKey: string;
  updatedAtMs: number;
}

export interface PaymentAuditLogEntry {
  logId: string;
  action:
    | 'ORDER_CREATED'
    | 'ORDER_CANCELED'
    | 'WEBHOOK_PROCESSED'
    | 'WEBHOOK_REJECTED'
    | 'WEBHOOK_ROLLED_BACK'
    | 'ENTITLEMENT_ACTIVATED'
    | 'REFUND_RECORDED'
    | 'MANUAL_RECONCILED';
  orderId?: string;
  orderCode?: number;
  actorUid?: string;
  eventKey?: string;
  providerTxRef?: string;
  amountVnd?: number;
  reason: string;
  createdAtMs: number;
}

export interface PaymentPersistenceReadiness {
  backend: 'memory_ledger' | 'firestore_rest_configured';
  durableAcrossRestarts: boolean;
  atomicSingleProcessLock: boolean;
  detailVi: string;
}

export function getPaymentPersistenceReadiness(
  env: NodeJS.ProcessEnv = process.env,
): PaymentPersistenceReadiness {
  const hasServiceAccount = Boolean(
    String(env.FIREBASE_STORAGE_SERVICE_ACCOUNT || '').trim() &&
      String(env.FIREBASE_PROJECT_ID || '').trim(),
  );
  if (hasServiceAccount) {
    return {
      backend: 'firestore_rest_configured',
      durableAcrossRestarts: true,
      atomicSingleProcessLock: true,
      detailVi: 'Đã cấu hình dự án Firebase & service account; cần chạy kiểm thử tích hợp staging trước khi mở live.',
    };
  }
  return {
    backend: 'memory_ledger',
    durableAcrossRestarts: false,
    atomicSingleProcessLock: true,
    detailVi: 'Đang dùng sổ cái nguyên tử trong bộ nhớ (đạt kiểm thử idempotency cục bộ, chưa bền vững qua restart serverless).',
  };
}

export function computeCycleDurationMs(billingCycle: BillingCycle): number {
  return billingCycle === 'annual' ? 365 * 86_400_000 : 30 * 86_400_000;
}

export interface AtomicCommitParams {
  eventKey: string;
  provider: PaymentProviderId;
  orderCode: number;
  paidAmountVnd: number;
  providerTxRef: string;
  nowMs?: number;
  simulateEntitlementFailure?: boolean;
}

export interface AtomicCommitResult {
  ok: boolean;
  code:
    | 'ACTIVATED'
    | 'DUPLICATE_EVENT'
    | 'ORDER_NOT_FOUND'
    | 'ORDER_NOT_PENDING'
    | 'AMOUNT_MISMATCH'
    | 'TX_REF_ALREADY_USED'
    | 'MISSING_VERIFICATION_PROOF'
    | 'PARTIAL_FAILURE_ROLLED_BACK';
  order?: StoredPaymentOrder;
  entitlement?: StoredSubscriptionEntitlement;
  event?: StoredPaymentEvent;
}

export class PaymentLedgerStore {
  private ordersById = new Map<string, StoredPaymentOrder>();
  private orderIdByCode = new Map<number, string>();
  private orderIdByIdempotencyKey = new Map<string, string>();
  private eventsByKey = new Map<string, StoredPaymentEvent>();
  private usedTxRefs = new Map<string, string>();
  private entitlementsByUid = new Map<string, StoredSubscriptionEntitlement>();
  private refundsById = new Map<string, RefundRecord>();
  private auditLogs: PaymentAuditLogEntry[] = [];
  private mutexTail: Promise<void> = Promise.resolve();

  private async runExclusive<T>(work: () => Promise<T> | T): Promise<T> {
    const previous = this.mutexTail;
    let release!: () => void;
    this.mutexTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }

  private appendAudit(entry: Omit<PaymentAuditLogEntry, 'logId' | 'createdAtMs'>, nowMs: number): void {
    this.auditLogs.push({
      ...entry,
      logId: `pal_${crypto.randomUUID().slice(0, 12)}`,
      createdAtMs: nowMs,
    });
    if (this.auditLogs.length > 500) {
      this.auditLogs.splice(0, this.auditLogs.length - 500);
    }
  }

  async createOrder(
    order: PaymentOrderRecord,
    orderCode: number,
    meta?: { checkoutUrl?: string; paymentLinkId?: string },
  ): Promise<{ ok: true; order: StoredPaymentOrder; reused: boolean } | { ok: false; error: string }> {
    return this.runExclusive(() => {
      if (!Number.isInteger(orderCode) || orderCode <= 0) {
        return { ok: false, error: 'INVALID_ORDER_CODE' };
      }
      const existingByIdem = this.orderIdByIdempotencyKey.get(order.idempotencyKey);
      if (existingByIdem) {
        const existing = this.ordersById.get(existingByIdem);
        if (existing) {
          return { ok: true, order: { ...existing }, reused: true };
        }
      }
      if (this.orderIdByCode.has(orderCode)) {
        return { ok: false, error: 'ORDER_CODE_ALREADY_EXISTS' };
      }
      if (this.ordersById.has(order.orderId)) {
        return { ok: false, error: 'ORDER_ID_ALREADY_EXISTS' };
      }
      const stored: StoredPaymentOrder = {
        ...order,
        orderCode,
        checkoutUrl: meta?.checkoutUrl,
        paymentLinkId: meta?.paymentLinkId,
        updatedAtMs: order.createdAtMs,
        refundedTotalVnd: 0,
        entitlementVersion: 0,
      };
      this.ordersById.set(stored.orderId, stored);
      this.orderIdByCode.set(orderCode, stored.orderId);
      this.orderIdByIdempotencyKey.set(stored.idempotencyKey, stored.orderId);
      this.appendAudit(
        {
          action: 'ORDER_CREATED',
          orderId: stored.orderId,
          orderCode: stored.orderCode,
          actorUid: stored.ownerUid,
          amountVnd: stored.totalVnd,
          reason: `${stored.provider}:${stored.planId}:${stored.billingCycle}`,
        },
        stored.createdAtMs,
      );
      return { ok: true, order: { ...stored }, reused: false };
    });
  }

  getOrderById(orderId: string): StoredPaymentOrder | null {
    const found = this.ordersById.get(orderId);
    return found ? { ...found } : null;
  }

  getOrderByCode(orderCode: number): StoredPaymentOrder | null {
    const orderId = this.orderIdByCode.get(orderCode);
    return orderId ? this.getOrderById(orderId) : null;
  }

  listOrdersForUser(ownerUid: string): StoredPaymentOrder[] {
    return Array.from(this.ordersById.values())
      .filter((o) => o.ownerUid === ownerUid)
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .map((o) => ({ ...o }));
  }

  getEntitlementForUser(ownerUid: string): StoredSubscriptionEntitlement | null {
    const ent = this.entitlementsByUid.get(ownerUid);
    return ent ? { ...ent } : null;
  }

  getEvent(eventKey: string): StoredPaymentEvent | null {
    const evt = this.eventsByKey.get(eventKey);
    return evt ? { ...evt } : null;
  }

  listAuditLogs(limit = 100): PaymentAuditLogEntry[] {
    return this.auditLogs.slice(-Math.max(1, Math.min(500, limit))).map((x) => ({ ...x }));
  }

  listRefundsForOrder(orderId: string): RefundRecord[] {
    return Array.from(this.refundsById.values())
      .filter((r) => r.orderId === orderId)
      .map((r) => ({ ...r }));
  }

  async cancelOrderByOwner(
    orderId: string,
    ownerUid: string,
    reason = 'USER_CANCELED',
    nowMs = Date.now(),
  ): Promise<{ ok: true; order: StoredPaymentOrder } | { ok: false; error: string }> {
    return this.runExclusive(() => {
      const order = this.ordersById.get(orderId);
      if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
      if (order.ownerUid !== ownerUid) return { ok: false, error: 'FORBIDDEN' };
      if (order.status !== 'pending') return { ok: false, error: 'ORDER_NOT_PENDING' };
      order.status = 'canceled';
      order.updatedAtMs = nowMs;
      this.appendAudit(
        {
          action: 'ORDER_CANCELED',
          orderId: order.orderId,
          orderCode: order.orderCode,
          actorUid: ownerUid,
          amountVnd: order.totalVnd,
          reason: String(reason || 'USER_CANCELED').slice(0, 120),
        },
        nowMs,
      );
      return { ok: true, order: { ...order } };
    });
  }

  async commitVerifiedPaymentTransaction(params: AtomicCommitParams): Promise<AtomicCommitResult> {
    return this.runExclusive(() => {
      const nowMs = params.nowMs ?? Date.now();
      const eventKey = String(params.eventKey || '').trim();
      const txRef = String(params.providerTxRef || '').trim();

      if (!eventKey || !txRef) {
        return { ok: false, code: 'MISSING_VERIFICATION_PROOF' };
      }

      const existingEvent = this.eventsByKey.get(eventKey);
      if (existingEvent && existingEvent.status === 'processed') {
        this.appendAudit(
          {
            action: 'WEBHOOK_REJECTED',
            orderCode: params.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: params.paidAmountVnd,
            reason: 'DUPLICATE_EVENT',
          },
          nowMs,
        );
        return { ok: false, code: 'DUPLICATE_EVENT', event: { ...existingEvent } };
      }

      const orderId = this.orderIdByCode.get(params.orderCode);
      const order = orderId ? this.ordersById.get(orderId) : undefined;
      if (!order) {
        this.eventsByKey.set(eventKey, {
          eventKey,
          provider: params.provider,
          orderCode: params.orderCode,
          providerTxRef: txRef,
          amountVnd: params.paidAmountVnd,
          status: 'failed',
          attempts: (existingEvent?.attempts ?? 0) + 1,
          lastError: 'ORDER_NOT_FOUND',
          receivedAtMs: existingEvent?.receivedAtMs ?? nowMs,
        });
        this.appendAudit(
          {
            action: 'WEBHOOK_REJECTED',
            orderCode: params.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: params.paidAmountVnd,
            reason: 'ORDER_NOT_FOUND',
          },
          nowMs,
        );
        return { ok: false, code: 'ORDER_NOT_FOUND' };
      }

      if (order.status !== 'pending') {
        this.appendAudit(
          {
            action: 'WEBHOOK_REJECTED',
            orderId: order.orderId,
            orderCode: order.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: params.paidAmountVnd,
            reason: 'ORDER_NOT_PENDING',
          },
          nowMs,
        );
        return { ok: false, code: 'ORDER_NOT_PENDING', order: { ...order } };
      }

      const txOwnerOrderId = this.usedTxRefs.get(txRef);
      if (txOwnerOrderId && txOwnerOrderId !== order.orderId) {
        this.eventsByKey.set(eventKey, {
          eventKey,
          provider: params.provider,
          orderCode: order.orderCode,
          orderId: order.orderId,
          providerTxRef: txRef,
          amountVnd: params.paidAmountVnd,
          status: 'failed',
          attempts: (existingEvent?.attempts ?? 0) + 1,
          lastError: 'TX_REF_ALREADY_USED',
          receivedAtMs: existingEvent?.receivedAtMs ?? nowMs,
        });
        this.appendAudit(
          {
            action: 'WEBHOOK_REJECTED',
            orderId: order.orderId,
            orderCode: order.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: params.paidAmountVnd,
            reason: 'TX_REF_ALREADY_USED',
          },
          nowMs,
        );
        return { ok: false, code: 'TX_REF_ALREADY_USED', order: { ...order } };
      }

      if (!Number.isFinite(params.paidAmountVnd) || Math.round(params.paidAmountVnd) !== order.totalVnd) {
        this.eventsByKey.set(eventKey, {
          eventKey,
          provider: params.provider,
          orderCode: order.orderCode,
          orderId: order.orderId,
          providerTxRef: txRef,
          amountVnd: params.paidAmountVnd,
          status: 'failed',
          attempts: (existingEvent?.attempts ?? 0) + 1,
          lastError: 'AMOUNT_MISMATCH',
          receivedAtMs: existingEvent?.receivedAtMs ?? nowMs,
        });
        this.appendAudit(
          {
            action: 'WEBHOOK_REJECTED',
            orderId: order.orderId,
            orderCode: order.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: params.paidAmountVnd,
            reason: 'AMOUNT_MISMATCH',
          },
          nowMs,
        );
        return { ok: false, code: 'AMOUNT_MISMATCH', order: { ...order } };
      }

      const prevOrderSnapshot: StoredPaymentOrder = { ...order };
      const prevEntitlementSnapshot = this.entitlementsByUid.get(order.ownerUid)
        ? { ...this.entitlementsByUid.get(order.ownerUid)! }
        : undefined;
      const hadTxRef = this.usedTxRefs.has(txRef);

      try {
        const pendingEvent: StoredPaymentEvent = {
          eventKey,
          provider: params.provider,
          orderCode: order.orderCode,
          orderId: order.orderId,
          providerTxRef: txRef,
          amountVnd: order.totalVnd,
          status: 'processing',
          attempts: (existingEvent?.attempts ?? 0) + 1,
          receivedAtMs: existingEvent?.receivedAtMs ?? nowMs,
        };
        this.eventsByKey.set(eventKey, pendingEvent);

        this.usedTxRefs.set(txRef, order.orderId);
        order.status = 'paid';
        order.paidAtMs = nowMs;
        order.providerTxRef = txRef;
        order.updatedAtMs = nowMs;
        order.entitlementVersion += 1;

        if (params.simulateEntitlementFailure) {
          throw new Error('SIMULATED_ENTITLEMENT_WRITE_FAILURE');
        }

        const existingEnt = this.entitlementsByUid.get(order.ownerUid);
        const baseStartMs =
          existingEnt && existingEnt.status === 'active' && existingEnt.expiresAtMs > nowMs
            ? existingEnt.expiresAtMs
            : nowMs;
        const durationMs = computeCycleDurationMs(order.billingCycle);
        const nextEnt: StoredSubscriptionEntitlement = {
          ownerUid: order.ownerUid,
          orgId: order.orgId,
          planId: order.planId,
          status: 'active',
          billingCycle: order.billingCycle,
          seats: order.seats,
          periodStartMs: existingEnt && existingEnt.status === 'active' ? existingEnt.periodStartMs : nowMs,
          expiresAtMs: baseStartMs + durationMs,
          lastOrderId: order.orderId,
          lastEventKey: eventKey,
          updatedAtMs: nowMs,
        };
        this.entitlementsByUid.set(order.ownerUid, nextEnt);

        pendingEvent.status = 'processed';
        pendingEvent.processedAtMs = nowMs;
        pendingEvent.lastError = undefined;
        this.eventsByKey.set(eventKey, pendingEvent);

        this.appendAudit(
          {
            action: 'WEBHOOK_PROCESSED',
            orderId: order.orderId,
            orderCode: order.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: order.totalVnd,
            reason: 'VERIFIED_AND_COMMITTED',
          },
          nowMs,
        );
        this.appendAudit(
          {
            action: 'ENTITLEMENT_ACTIVATED',
            orderId: order.orderId,
            orderCode: order.orderCode,
            actorUid: order.ownerUid,
            eventKey,
            amountVnd: order.totalVnd,
            reason: `${order.planId}:${order.billingCycle}`,
          },
          nowMs,
        );

        return {
          ok: true,
          code: 'ACTIVATED',
          order: { ...order },
          entitlement: { ...nextEnt },
          event: { ...pendingEvent },
        };
      } catch (err) {
        this.ordersById.set(order.orderId, prevOrderSnapshot);
        if (prevEntitlementSnapshot) {
          this.entitlementsByUid.set(order.ownerUid, prevEntitlementSnapshot);
        } else {
          this.entitlementsByUid.delete(order.ownerUid);
        }
        if (!hadTxRef) {
          this.usedTxRefs.delete(txRef);
        }
        const message = err instanceof Error ? err.message : 'COMMIT_ERROR';
        const failedEvent: StoredPaymentEvent = {
          eventKey,
          provider: params.provider,
          orderCode: prevOrderSnapshot.orderCode,
          orderId: prevOrderSnapshot.orderId,
          providerTxRef: txRef,
          amountVnd: prevOrderSnapshot.totalVnd,
          status: 'failed',
          attempts: (existingEvent?.attempts ?? 0) + 1,
          lastError: message.slice(0, 120),
          receivedAtMs: existingEvent?.receivedAtMs ?? nowMs,
        };
        this.eventsByKey.set(eventKey, failedEvent);
        this.appendAudit(
          {
            action: 'WEBHOOK_ROLLED_BACK',
            orderId: prevOrderSnapshot.orderId,
            orderCode: prevOrderSnapshot.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: prevOrderSnapshot.totalVnd,
            reason: message.slice(0, 120),
          },
          nowMs,
        );
        return {
          ok: false,
          code: 'PARTIAL_FAILURE_ROLLED_BACK',
          order: { ...prevOrderSnapshot },
          event: { ...failedEvent },
        };
      }
    });
  }

  async reconcileManualTransfer(params: {
    orderId: string;
    bankRef: string;
    receivedAmountVnd: number;
    adminUid: string;
    note?: string;
    nowMs?: number;
  }): Promise<AtomicCommitResult> {
    const order = this.getOrderById(params.orderId);
    if (!order) return { ok: false, code: 'ORDER_NOT_FOUND' };
    const cleanRef = String(params.bankRef || '').trim();
    const cleanAdmin = String(params.adminUid || '').trim();
    if (!cleanRef || !cleanAdmin) return { ok: false, code: 'MISSING_VERIFICATION_PROOF' };
    const result = await this.commitVerifiedPaymentTransaction({
      eventKey: `manual:${order.orderId}:${cleanRef}`,
      provider: 'manual_bank_transfer',
      orderCode: order.orderCode,
      paidAmountVnd: params.receivedAmountVnd,
      providerTxRef: `bank:${cleanRef}`,
      nowMs: params.nowMs,
    });
    if (result.ok) {
      await this.runExclusive(() => {
        const stored = this.ordersById.get(order.orderId);
        if (stored) {
          stored.verifiedByAdminUid = cleanAdmin;
          stored.reconciliationNote = String(params.note || `Reconciled by ${cleanAdmin}`).slice(0, 240);
          stored.updatedAtMs = params.nowMs ?? Date.now();
          this.appendAudit(
            {
              action: 'MANUAL_RECONCILED',
              orderId: stored.orderId,
              orderCode: stored.orderCode,
              actorUid: cleanAdmin,
              providerTxRef: `bank:${cleanRef}`,
              amountVnd: stored.totalVnd,
              reason: stored.reconciliationNote,
            },
            stored.updatedAtMs,
          );
        }
      });
    }
    return result;
  }

  async recordRefund(params: {
    refundId: string;
    orderId: string;
    amountVnd: number;
    reason: string;
    approvedByAdminUid: string;
    nowMs?: number;
  }): Promise<{ ok: true; refund: RefundRecord; order: StoredPaymentOrder } | { ok: false; error: string }> {
    return this.runExclusive(() => {
      const order = this.ordersById.get(params.orderId);
      if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
      const remaining = Math.max(0, order.totalVnd - order.refundedTotalVnd);
      if (params.amountVnd > remaining) return { ok: false, error: 'REFUND_EXCEEDS_REMAINING' };
      const created = createRefundRecord({
        refundId: params.refundId,
        order,
        amountVnd: params.amountVnd,
        reason: params.reason,
        approvedByAdminUid: params.approvedByAdminUid,
        nowMs: params.nowMs,
      });
      if (!created.ok) return created;
      const nowMs = params.nowMs ?? Date.now();
      this.refundsById.set(created.record.refundId, created.record);
      order.refundedTotalVnd += created.record.amountVnd;
      order.updatedAtMs = nowMs;
      if (order.refundedTotalVnd >= order.totalVnd) {
        order.status = 'refunded' as PaymentOrderStatus;
        const ent = this.entitlementsByUid.get(order.ownerUid);
        if (ent && ent.lastOrderId === order.orderId) {
          ent.status = 'refunded';
          ent.updatedAtMs = nowMs;
        }
      }
      this.appendAudit(
        {
          action: 'REFUND_RECORDED',
          orderId: order.orderId,
          orderCode: order.orderCode,
          actorUid: params.approvedByAdminUid,
          amountVnd: created.record.amountVnd,
          reason: created.record.reason,
        },
        nowMs,
      );
      return { ok: true, refund: { ...created.record }, order: { ...order } };
    });
  }

  clearForTesting(): void {
    this.ordersById.clear();
    this.orderIdByCode.clear();
    this.orderIdByIdempotencyKey.clear();
    this.eventsByKey.clear();
    this.usedTxRefs.clear();
    this.entitlementsByUid.clear();
    this.refundsById.clear();
    this.auditLogs = [];
  }
}

export const defaultPaymentLedgerStore = new PaymentLedgerStore();
