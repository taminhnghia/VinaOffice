import crypto from 'node:crypto';
import type {
  BillingCycle,
  PaymentOrderRecord,
  PaymentProviderId,
  RefundRecord,
} from '../../src/services/paymentFoundationService.ts';
import { createRefundRecord } from '../../src/services/paymentFoundationService.ts';
import type { SubscriptionPlanId } from '../../src/services/subscriptionService.ts';
import {
  MemoryPaymentRepository,
  getPaymentRepositoryReadiness,
  type ExtendedPaymentOrderStatus,
  type ExtendedSubscriptionStatus,
  type PaymentAuditLogEntry,
  type PaymentRepository,
  type PaymentRepositoryReadiness,
  type StoredPaymentEvent,
  type StoredPaymentOrder,
  type StoredSubscriptionEntitlement,
  type SubscriptionHistoryEntry,
} from './paymentRepository.ts';

export type {
  ExtendedPaymentOrderStatus,
  ExtendedSubscriptionStatus,
  PaymentAuditLogEntry,
  PaymentRepository,
  PaymentRepositoryReadiness,
  StoredPaymentEvent,
  StoredPaymentOrder,
  StoredSubscriptionEntitlement,
  SubscriptionHistoryEntry,
};

export interface PaymentPersistenceReadiness {
  backend: 'memory_demo_only' | 'firestore_rest';
  durableAcrossRestarts: boolean;
  durableVerified: boolean;
  allowsProductionPayments: boolean;
  detailVi: string;
}

export function getPaymentPersistenceReadiness(
  env: NodeJS.ProcessEnv = process.env,
): PaymentPersistenceReadiness {
  const r = getPaymentRepositoryReadiness(env);
  return {
    backend: r.kind,
    durableAcrossRestarts: r.durable,
    durableVerified: r.durableVerified,
    allowsProductionPayments: r.allowsProductionPayments,
    detailVi: r.noteVi,
  };
}

export function computeCycleDurationMs(billingCycle: BillingCycle): number {
  return billingCycle === 'annual' ? 365 * 86_400_000 : 30 * 86_400_000;
}

export function buildNamespacedIdempotencyKey(
  ownerUid: string,
  operation: 'checkout' | 'cancel' | 'refund',
  rawKey: string,
): { ok: true; key: string } | { ok: false; error: string } {
  const uid = String(ownerUid || '').trim();
  const key = String(rawKey || '').trim();
  if (!uid) return { ok: false, error: 'INVALID_OWNER_UID' };
  if (key.length < 8 || key.length > 128 || !/^[A-Za-z0-9_.:-]+$/.test(key)) {
    return { ok: false, error: 'INVALID_IDEMPOTENCY_KEY_FORMAT' };
  }
  return { ok: true, key: `${uid}:${operation}:${key}` };
}

export interface AtomicCommitParams {
  eventKey: string;
  provider: PaymentProviderId;
  orderCode: number;
  paidAmountVnd: number;
  currency?: string;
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
    | 'CURRENCY_MISMATCH'
    | 'TX_REF_ALREADY_USED'
    | 'MISSING_VERIFICATION_PROOF'
    | 'PARTIAL_FAILURE_ROLLED_BACK';
  order?: StoredPaymentOrder;
  entitlement?: StoredSubscriptionEntitlement;
  event?: StoredPaymentEvent;
}

function makeAudit(
  entry: Omit<PaymentAuditLogEntry, 'logId' | 'createdAtMs'>,
  nowMs: number,
): PaymentAuditLogEntry {
  return {
    ...entry,
    logId: `pal_${crypto.randomUUID().slice(0, 12)}`,
    createdAtMs: nowMs,
  };
}

/**
 * Orchestrates durable payment state transitions over any PaymentRepository
 * (FirestorePaymentRepository in production, MemoryPaymentRepository in demo/tests).
 */
export class PaymentLedgerStore {
  private readonly repo: PaymentRepository;

  constructor(repo: PaymentRepository = new MemoryPaymentRepository()) {
    this.repo = repo;
  }

  get repository(): PaymentRepository {
    return this.repo;
  }

  readiness(): PaymentRepositoryReadiness {
    return this.repo.readiness();
  }

  async reserveOrderIntent(
    order: PaymentOrderRecord,
    orderCode: number,
    rawIdempotencyKey: string,
  ): Promise<{ ok: true; order: StoredPaymentOrder; reused: boolean } | { ok: false; error: string }> {
    const ns = buildNamespacedIdempotencyKey(order.ownerUid, 'checkout', rawIdempotencyKey);
    if (!ns.ok) return ns;
    if (!Number.isInteger(orderCode) || orderCode <= 0) return { ok: false, error: 'INVALID_ORDER_CODE' };

    const existingIdem = await this.repo.getIdempotencyKey(ns.key);
    if (existingIdem) {
      const existingOrder = await this.repo.getOrderById(existingIdem.orderId);
      if (existingOrder) {
        if (existingOrder.ownerUid !== order.ownerUid) {
          return { ok: false, error: 'FORBIDDEN_IDEMPOTENCY_CONFLICT' };
        }
        return { ok: true, order: existingOrder, reused: true };
      }
    }

    const stored: StoredPaymentOrder = {
      ...order,
      status: 'pending',
      orderCode,
      idempotencyNamespaceKey: ns.key,
      updatedAtMs: order.createdAtMs,
      refundedTotalVnd: 0,
      entitlementVersion: 0,
    };
    return this.repo.saveOrderAndIdempotencyAtomic(
      stored,
      {
        namespaceKey: ns.key,
        ownerUid: stored.ownerUid,
        operation: 'checkout',
        orderId: stored.orderId,
        orderCode,
        createdAtMs: stored.createdAtMs,
      },
      makeAudit(
        {
          action: 'ORDER_RESERVED',
          orderId: stored.orderId,
          orderCode,
          actorUid: stored.ownerUid,
          amountVnd: stored.totalVnd,
          reason: `${stored.provider}:${stored.planId}:${stored.billingCycle}`,
        },
        stored.createdAtMs,
      ),
    );
  }

  async createOrder(
    order: PaymentOrderRecord,
    orderCode: number,
    meta?: { checkoutUrl?: string; paymentLinkId?: string },
  ): Promise<{ ok: true; order: StoredPaymentOrder; reused: boolean } | { ok: false; error: string }> {
    const safeKey =
      order.idempotencyKey.length >= 8 ? order.idempotencyKey : `ord_ik_${order.idempotencyKey}_${orderCode}`;
    const reserved = await this.reserveOrderIntent(order, orderCode, safeKey);
    if (!reserved.ok || reserved.reused) return reserved;
    if (meta?.checkoutUrl || meta?.paymentLinkId) {
      const updated = await this.attachProviderCheckout(
        reserved.order.orderId,
        meta.checkoutUrl || '',
        meta.paymentLinkId,
        order.createdAtMs,
      );
      if (updated) return { ok: true, order: updated, reused: false };
    }
    return reserved;
  }

  async attachProviderCheckout(
    orderId: string,
    checkoutUrl: string,
    paymentLinkId?: string,
    nowMs = Date.now(),
  ): Promise<StoredPaymentOrder | null> {
    const order = await this.repo.getOrderById(orderId);
    if (!order) return null;
    order.checkoutUrl = checkoutUrl;
    order.paymentLinkId = paymentLinkId;
    order.reconciliationRequiredReason = undefined;
    order.updatedAtMs = nowMs;
    await this.repo.updateOrder(
      order,
      makeAudit(
        {
          action: 'ORDER_PROVIDER_LINKED',
          orderId: order.orderId,
          orderCode: order.orderCode,
          actorUid: order.ownerUid,
          amountVnd: order.totalVnd,
          reason: paymentLinkId || 'LINKED',
        },
        nowMs,
      ),
    );
    return order;
  }

  async markOrderReconciliationRequired(
    orderId: string,
    reason: string,
    nowMs = Date.now(),
  ): Promise<StoredPaymentOrder | null> {
    const order = await this.repo.getOrderById(orderId);
    if (!order) return null;
    order.status = 'reconciliation_required';
    order.reconciliationRequiredReason = reason.slice(0, 160);
    order.updatedAtMs = nowMs;
    await this.repo.updateOrder(
      order,
      makeAudit(
        {
          action: 'ORDER_RECONCILIATION_REQUIRED',
          orderId: order.orderId,
          orderCode: order.orderCode,
          actorUid: order.ownerUid,
          amountVnd: order.totalVnd,
          reason: order.reconciliationRequiredReason,
        },
        nowMs,
      ),
    );
    return order;
  }

  async getOrderById(orderId: string): Promise<StoredPaymentOrder | null> {
    return this.repo.getOrderById(orderId);
  }

  async getOrderByCode(orderCode: number): Promise<StoredPaymentOrder | null> {
    return this.repo.getOrderByCode(orderCode);
  }

  async listOrdersForUser(ownerUid: string): Promise<StoredPaymentOrder[]> {
    return this.repo.listOrdersForUser(ownerUid);
  }

  async getEntitlementForUser(ownerUid: string): Promise<StoredSubscriptionEntitlement | null> {
    return this.repo.getEntitlement(ownerUid);
  }

  async listSubscriptionHistory(ownerUid: string): Promise<SubscriptionHistoryEntry[]> {
    return this.repo.listSubscriptionHistory(ownerUid);
  }

  async getEvent(eventKey: string): Promise<StoredPaymentEvent | null> {
    return this.repo.getEvent(eventKey);
  }

  async listAuditLogs(limit = 100): Promise<PaymentAuditLogEntry[]> {
    return this.repo.listAuditLogs(limit);
  }

  async listRefundsForOrder(orderId: string): Promise<RefundRecord[]> {
    return this.repo.listRefundsForOrder(orderId);
  }

  /**
   * Separates local cancel intent (`cancel_requested`) from provider-confirmed cancellation (`canceled`).
   */
  async requestCancelByOwner(
    orderId: string,
    ownerUid: string,
    reason = 'USER_CANCELED',
    nowMs = Date.now(),
  ): Promise<{ ok: true; order: StoredPaymentOrder } | { ok: false; error: string }> {
    const order = await this.repo.getOrderById(orderId);
    if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
    if (order.ownerUid !== ownerUid) return { ok: false, error: 'FORBIDDEN' };
    if (order.status === 'paid') return { ok: false, error: 'ORDER_ALREADY_PAID' };
    if (order.status === 'canceled') return { ok: true, order };
    if (order.status !== 'pending' && order.status !== 'reconciliation_required' && order.status !== 'cancel_requested') {
      return { ok: false, error: 'ORDER_NOT_CANCELABLE' };
    }
    order.status = 'cancel_requested';
    order.localCancelRequestedAtMs = order.localCancelRequestedAtMs ?? nowMs;
    order.cancelReason = String(reason || 'USER_CANCELED').slice(0, 120);
    order.updatedAtMs = nowMs;
    await this.repo.updateOrder(
      order,
      makeAudit(
        {
          action: 'ORDER_CANCEL_REQUESTED',
          orderId: order.orderId,
          orderCode: order.orderCode,
          actorUid: ownerUid,
          amountVnd: order.totalVnd,
          reason: order.cancelReason,
        },
        nowMs,
      ),
    );
    return { ok: true, order };
  }

  async confirmProviderCancellation(
    orderId: string,
    nowMs = Date.now(),
  ): Promise<{ ok: true; order: StoredPaymentOrder } | { ok: false; error: string }> {
    const order = await this.repo.getOrderById(orderId);
    if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
    // Webhook/cancel race guard: if a verified payment already won, NEVER overwrite paid!
    if (order.status === 'paid' || order.status === 'refunded') {
      return { ok: false, error: 'RACE_WON_BY_PAYMENT' };
    }
    order.status = 'canceled';
    order.providerCanceledAtMs = nowMs;
    order.updatedAtMs = nowMs;
    await this.repo.updateOrder(
      order,
      makeAudit(
        {
          action: 'ORDER_CANCELED_CONFIRMED',
          orderId: order.orderId,
          orderCode: order.orderCode,
          actorUid: order.ownerUid,
          amountVnd: order.totalVnd,
          reason: order.cancelReason || 'PROVIDER_CONFIRMED',
        },
        nowMs,
      ),
    );
    return { ok: true, order };
  }

  async commitVerifiedPaymentTransaction(params: AtomicCommitParams): Promise<AtomicCommitResult> {
    const nowMs = params.nowMs ?? Date.now();
    const eventKey = String(params.eventKey || '').trim();
    const txRef = String(params.providerTxRef || '').trim();
    const currency = String(params.currency || 'VND').trim().toUpperCase();

    if (!eventKey || !txRef) {
      return { ok: false, code: 'MISSING_VERIFICATION_PROOF' };
    }

    const existingEvent = await this.repo.getEvent(eventKey);
    if (existingEvent && existingEvent.status === 'processed') {
      await this.repo.appendAudit(
        makeAudit(
          {
            action: 'WEBHOOK_REJECTED',
            orderCode: params.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: params.paidAmountVnd,
            reason: 'DUPLICATE_EVENT',
          },
          nowMs,
        ),
      );
      return { ok: false, code: 'DUPLICATE_EVENT', event: existingEvent };
    }

    const order = await this.repo.getOrderByCode(params.orderCode);
    if (!order) {
      await this.repo.recordFailedEventAndAudit(
        {
          eventKey,
          provider: params.provider,
          orderCode: params.orderCode,
          providerTxRef: txRef,
          amountVnd: params.paidAmountVnd,
          currency: 'VND',
          status: 'failed',
          attempts: (existingEvent?.attempts ?? 0) + 1,
          lastError: 'ORDER_NOT_FOUND',
          receivedAtMs: existingEvent?.receivedAtMs ?? nowMs,
        },
        makeAudit(
          {
            action: 'WEBHOOK_REJECTED',
            orderCode: params.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: params.paidAmountVnd,
            reason: 'ORDER_NOT_FOUND',
          },
          nowMs,
        ),
      );
      return { ok: false, code: 'ORDER_NOT_FOUND' };
    }

    if (currency !== 'VND') {
      await this.repo.recordFailedEventAndAudit(
        {
          eventKey,
          provider: params.provider,
          orderCode: order.orderCode,
          orderId: order.orderId,
          providerTxRef: txRef,
          amountVnd: params.paidAmountVnd,
          currency: 'VND',
          status: 'failed',
          attempts: (existingEvent?.attempts ?? 0) + 1,
          lastError: 'CURRENCY_MISMATCH',
          receivedAtMs: existingEvent?.receivedAtMs ?? nowMs,
        },
        makeAudit(
          {
            action: 'WEBHOOK_REJECTED',
            orderId: order.orderId,
            orderCode: order.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: params.paidAmountVnd,
            reason: 'CURRENCY_MISMATCH',
          },
          nowMs,
        ),
      );
      return { ok: false, code: 'CURRENCY_MISMATCH', order };
    }

    // Allow webhook settlement for pending, reconciliation_required, and cancel_requested (webhook/cancel race!)
    if (
      order.status !== 'pending' &&
      order.status !== 'reconciliation_required' &&
      order.status !== 'cancel_requested'
    ) {
      await this.repo.appendAudit(
        makeAudit(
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
        ),
      );
      return { ok: false, code: 'ORDER_NOT_PENDING', order };
    }

    const existingTx = await this.repo.getTxRef(txRef);
    if (existingTx && existingTx.orderId !== order.orderId) {
      await this.repo.recordFailedEventAndAudit(
        {
          eventKey,
          provider: params.provider,
          orderCode: order.orderCode,
          orderId: order.orderId,
          providerTxRef: txRef,
          amountVnd: params.paidAmountVnd,
          currency: 'VND',
          status: 'failed',
          attempts: (existingEvent?.attempts ?? 0) + 1,
          lastError: 'TX_REF_ALREADY_USED',
          receivedAtMs: existingEvent?.receivedAtMs ?? nowMs,
        },
        makeAudit(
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
        ),
      );
      return { ok: false, code: 'TX_REF_ALREADY_USED', order };
    }

    if (!Number.isFinite(params.paidAmountVnd) || Math.round(params.paidAmountVnd) !== order.totalVnd) {
      await this.repo.recordFailedEventAndAudit(
        {
          eventKey,
          provider: params.provider,
          orderCode: order.orderCode,
          orderId: order.orderId,
          providerTxRef: txRef,
          amountVnd: params.paidAmountVnd,
          currency: 'VND',
          status: 'failed',
          attempts: (existingEvent?.attempts ?? 0) + 1,
          lastError: 'AMOUNT_MISMATCH',
          receivedAtMs: existingEvent?.receivedAtMs ?? nowMs,
        },
        makeAudit(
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
        ),
      );
      return { ok: false, code: 'AMOUNT_MISMATCH', order };
    }

    const existingEnt = await this.repo.getEntitlement(order.ownerUid);
    const baseStartMs =
      existingEnt && existingEnt.status === 'active' && existingEnt.expiresAtMs > nowMs
        ? existingEnt.expiresAtMs
        : nowMs;
    const durationMs = computeCycleDurationMs(order.billingCycle);

    const nextOrder: StoredPaymentOrder = {
      ...order,
      status: 'paid',
      paidAtMs: nowMs,
      providerTxRef: txRef,
      updatedAtMs: nowMs,
      entitlementVersion: order.entitlementVersion + 1,
      reconciliationRequiredReason: undefined,
    };

    const nextEnt: StoredSubscriptionEntitlement = {
      ownerUid: order.ownerUid,
      orgId: order.orgId,
      planId: order.planId,
      status: 'active',
      billingCycle: order.billingCycle,
      seats: order.seats,
      periodStartMs: existingEnt && existingEnt.status === 'active' ? existingEnt.periodStartMs : nowMs,
      expiresAtMs: baseStartMs + durationMs,
      retentionMode: 'full_access',
      lastOrderId: order.orderId,
      lastEventKey: eventKey,
      updatedAtMs: nowMs,
    };

    const nextEvent: StoredPaymentEvent = {
      eventKey,
      provider: params.provider,
      orderCode: order.orderCode,
      orderId: order.orderId,
      providerTxRef: txRef,
      amountVnd: order.totalVnd,
      currency: 'VND',
      status: 'processed',
      attempts: (existingEvent?.attempts ?? 0) + 1,
      receivedAtMs: existingEvent?.receivedAtMs ?? nowMs,
      processedAtMs: nowMs,
    };

    const history: SubscriptionHistoryEntry = {
      historyId: `sh_${crypto.randomUUID().slice(0, 12)}`,
      ownerUid: order.ownerUid,
      orgId: order.orgId,
      orderId: order.orderId,
      fromStatus: existingEnt?.status,
      toStatus: 'active',
      fromPlanId: existingEnt?.planId,
      toPlanId: order.planId,
      reason: order.status === 'cancel_requested' ? 'PAID_AFTER_CANCEL_REQUEST_RACE' : 'VERIFIED_PAYMENT',
      actorUid: params.provider,
      occurredAtMs: nowMs,
    };

    const audits = [
      makeAudit(
        {
          action: 'WEBHOOK_PROCESSED',
          orderId: order.orderId,
          orderCode: order.orderCode,
          eventKey,
          providerTxRef: txRef,
          amountVnd: order.totalVnd,
          reason: history.reason,
        },
        nowMs,
      ),
      makeAudit(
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
      ),
    ];

    const committed = await this.repo.commitPaymentActivationAtomic({
      order: nextOrder,
      event: nextEvent,
      txRef: {
        txRef,
        provider: params.provider,
        orderId: order.orderId,
        orderCode: order.orderCode,
        amountVnd: order.totalVnd,
        claimedAtMs: nowMs,
      },
      entitlement: nextEnt,
      history,
      audits,
      simulateFailure: params.simulateEntitlementFailure,
    });

    if (!committed.ok) {
      if (committed.error === 'DUPLICATE_EVENT') {
        return { ok: false, code: 'DUPLICATE_EVENT', event: await this.repo.getEvent(eventKey) ?? undefined };
      }
      if (committed.error === 'TX_REF_ALREADY_USED') {
        return { ok: false, code: 'TX_REF_ALREADY_USED', order };
      }
      const failedEvent: StoredPaymentEvent = {
        ...nextEvent,
        status: 'failed',
        processedAtMs: undefined,
        lastError: committed.error.slice(0, 120),
      };
      await this.repo.recordFailedEventAndAudit(
        failedEvent,
        makeAudit(
          {
            action: 'WEBHOOK_ROLLED_BACK',
            orderId: order.orderId,
            orderCode: order.orderCode,
            eventKey,
            providerTxRef: txRef,
            amountVnd: order.totalVnd,
            reason: failedEvent.lastError || 'ROLLBACK',
          },
          nowMs,
        ),
      );
      return { ok: false, code: 'PARTIAL_FAILURE_ROLLED_BACK', order, event: failedEvent };
    }

    return { ok: true, code: 'ACTIVATED', order: nextOrder, entitlement: nextEnt, event: nextEvent };
  }

  async reconcileManualTransfer(params: {
    orderId: string;
    bankRef: string;
    receivedAmountVnd: number;
    adminUid: string;
    note?: string;
    nowMs?: number;
  }): Promise<AtomicCommitResult> {
    const order = await this.repo.getOrderById(params.orderId);
    if (!order) return { ok: false, code: 'ORDER_NOT_FOUND' };
    const cleanRef = String(params.bankRef || '').trim();
    const cleanAdmin = String(params.adminUid || '').trim();
    if (!cleanRef || !cleanAdmin) return { ok: false, code: 'MISSING_VERIFICATION_PROOF' };
    const res = await this.commitVerifiedPaymentTransaction({
      eventKey: `manual:${order.orderId}:${cleanRef}`,
      provider: 'manual_bank_transfer',
      orderCode: order.orderCode,
      paidAmountVnd: params.receivedAmountVnd,
      currency: 'VND',
      providerTxRef: `bank:${cleanRef}`,
      nowMs: params.nowMs,
    });
    if (res.ok && res.order) {
      res.order.verifiedByAdminUid = cleanAdmin;
      res.order.reconciliationNote = String(params.note || `Reconciled by ${cleanAdmin}`).slice(0, 240);
      res.order.updatedAtMs = params.nowMs ?? Date.now();
      await this.repo.updateOrder(
        res.order,
        makeAudit(
          {
            action: 'MANUAL_RECONCILED',
            orderId: res.order.orderId,
            orderCode: res.order.orderCode,
            actorUid: cleanAdmin,
            providerTxRef: `bank:${cleanRef}`,
            amountVnd: res.order.totalVnd,
            reason: res.order.reconciliationNote,
          },
          res.order.updatedAtMs,
        ),
      );
    }
    return res;
  }

  async recordRefund(params: {
    refundId: string;
    orderId: string;
    amountVnd: number;
    reason: string;
    approvedByAdminUid: string;
    nowMs?: number;
  }): Promise<{ ok: true; refund: RefundRecord; order: StoredPaymentOrder } | { ok: false; error: string }> {
    const order = await this.repo.getOrderById(params.orderId);
    if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
    const remaining = Math.max(0, order.totalVnd - order.refundedTotalVnd);
    if (params.amountVnd > remaining) return { ok: false, error: 'REFUND_EXCEEDS_REMAINING' };
    const created = createRefundRecord({
      refundId: params.refundId,
      order: { ...order, status: order.status === 'paid' ? 'paid' : 'pending' },
      amountVnd: params.amountVnd,
      reason: params.reason,
      approvedByAdminUid: params.approvedByAdminUid,
      nowMs: params.nowMs,
    });
    if (!created.ok) return created;
    const nowMs = params.nowMs ?? Date.now();
    order.refundedTotalVnd += created.record.amountVnd;
    order.updatedAtMs = nowMs;

    let nextEnt: StoredSubscriptionEntitlement | undefined;
    let history: SubscriptionHistoryEntry | undefined;
    if (order.refundedTotalVnd >= order.totalVnd) {
      order.status = 'refunded';
      const ent = await this.repo.getEntitlement(order.ownerUid);
      if (ent && ent.lastOrderId === order.orderId) {
        const prevStatus = ent.status;
        nextEnt = {
          ...ent,
          status: 'refunded',
          retentionMode: 'read_only_export_preserved',
          updatedAtMs: nowMs,
        };
        history = {
          historyId: `sh_${crypto.randomUUID().slice(0, 12)}`,
          ownerUid: order.ownerUid,
          orgId: order.orgId,
          orderId: order.orderId,
          fromStatus: prevStatus,
          toStatus: 'refunded',
          fromPlanId: ent.planId,
          toPlanId: ent.planId,
          reason: created.record.reason,
          actorUid: params.approvedByAdminUid,
          occurredAtMs: nowMs,
        };
      }
    }

    await this.repo.recordRefundAtomic({
      refund: created.record,
      order,
      entitlement: nextEnt,
      history,
      audit: makeAudit(
        {
          action: 'REFUND_RECORDED',
          orderId: order.orderId,
          orderCode: order.orderCode,
          actorUid: params.approvedByAdminUid,
          amountVnd: created.record.amountVnd,
          reason: created.record.reason,
        },
        nowMs,
      ),
    });
    return { ok: true, refund: created.record, order };
  }

  /**
   * Evaluates expiration & grace period transitions without EVER deleting customer documents.
   */
  async evaluateSubscriptionLifecycle(
    ownerUid: string,
    nowMs = Date.now(),
    graceDays = 7,
  ): Promise<StoredSubscriptionEntitlement | null> {
    const ent = await this.repo.getEntitlement(ownerUid);
    if (!ent) return null;
    if (ent.status === 'active' && nowMs > ent.expiresAtMs) {
      const graceEndsAtMs = ent.expiresAtMs + graceDays * 86_400_000;
      const nextStatus: ExtendedSubscriptionStatus = nowMs <= graceEndsAtMs ? 'grace_period' : 'expired';
      const updated: StoredSubscriptionEntitlement = {
        ...ent,
        status: nextStatus,
        graceEndsAtMs,
        retentionMode: nextStatus === 'grace_period' ? 'full_access' : 'read_only_export_preserved',
        updatedAtMs: nowMs,
      };
      await this.repo.transitionEntitlementAtomic({
        entitlement: updated,
        history: {
          historyId: `sh_${crypto.randomUUID().slice(0, 12)}`,
          ownerUid,
          orgId: ent.orgId,
          fromStatus: ent.status,
          toStatus: nextStatus,
          fromPlanId: ent.planId,
          toPlanId: ent.planId,
          reason: nextStatus === 'grace_period' ? 'ENTERED_GRACE_PERIOD' : 'SUBSCRIPTION_EXPIRED_DOCS_PRESERVED',
          actorUid: 'system',
          occurredAtMs: nowMs,
        },
        audit: makeAudit(
          {
            action: 'ENTITLEMENT_TRANSITIONED',
            actorUid: 'system',
            reason: `${ent.status}->${nextStatus}`,
          },
          nowMs,
        ),
      });
      return updated;
    }
    if (ent.status === 'grace_period' && ent.graceEndsAtMs && nowMs > ent.graceEndsAtMs) {
      const updated: StoredSubscriptionEntitlement = {
        ...ent,
        status: 'expired',
        retentionMode: 'read_only_export_preserved',
        updatedAtMs: nowMs,
      };
      await this.repo.transitionEntitlementAtomic({
        entitlement: updated,
        history: {
          historyId: `sh_${crypto.randomUUID().slice(0, 12)}`,
          ownerUid,
          orgId: ent.orgId,
          fromStatus: 'grace_period',
          toStatus: 'expired',
          fromPlanId: ent.planId,
          toPlanId: ent.planId,
          reason: 'GRACE_ENDED_DOCS_PRESERVED',
          actorUid: 'system',
          occurredAtMs: nowMs,
        },
        audit: makeAudit(
          {
            action: 'ENTITLEMENT_TRANSITIONED',
            actorUid: 'system',
            reason: 'grace_period->expired',
          },
          nowMs,
        ),
      });
      return updated;
    }
    return ent;
  }

  clearForTesting(): void {
    if (this.repo instanceof MemoryPaymentRepository) {
      this.repo.clear();
    }
  }
}

export const defaultPaymentRepository = new MemoryPaymentRepository();
export const defaultPaymentLedgerStore = new PaymentLedgerStore(defaultPaymentRepository);
