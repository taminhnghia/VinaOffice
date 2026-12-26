import crypto from 'node:crypto';
import type {
  BillingCycle,
  PaymentOrderRecord,
  PaymentOrderStatus,
  PaymentProviderId,
  RefundRecord,
} from '../../src/services/paymentFoundationService.ts';
import type { SubscriptionPlanId } from '../../src/services/subscriptionService.ts';

/**
 * VinaOffice AI V4.6.0 — Durable Payment Repository Abstraction
 *
 * All 8 required collections:
 * 1. paymentOrders
 * 2. paymentEvents
 * 3. paymentIdempotencyKeys
 * 4. paymentTransactionReferences
 * 5. subscriptionEntitlements
 * 6. subscriptionHistory
 * 7. paymentAuditLogs
 * 8. paymentRefunds
 *
 * MemoryPaymentRepository is strictly for isolated unit tests & demo sandbox.
 * Production payment operations MUST use FirestorePaymentRepository and MUST
 * fail closed if a verified durable repository is unavailable.
 */

export const PAYMENT_COLLECTIONS = {
  orders: 'paymentOrders',
  events: 'paymentEvents',
  idempotencyKeys: 'paymentIdempotencyKeys',
  txReferences: 'paymentTransactionReferences',
  entitlements: 'subscriptionEntitlements',
  subscriptionHistory: 'subscriptionHistory',
  auditLogs: 'paymentAuditLogs',
  refunds: 'paymentRefunds',
} as const;

export type ExtendedPaymentOrderStatus =
  | PaymentOrderStatus
  | 'reconciliation_required'
  | 'cancel_requested';

export type ExtendedSubscriptionStatus =
  | 'trialing'
  | 'active'
  | 'grace_period'
  | 'past_due'
  | 'canceled'
  | 'refunded'
  | 'expired';

export interface StoredPaymentOrder extends Omit<PaymentOrderRecord, 'status'> {
  status: ExtendedPaymentOrderStatus;
  orderCode: number;
  idempotencyNamespaceKey: string;
  providerTxRef?: string;
  checkoutUrl?: string;
  paymentLinkId?: string;
  localCancelRequestedAtMs?: number;
  providerCanceledAtMs?: number;
  cancelReason?: string;
  reconciliationNote?: string;
  reconciliationRequiredReason?: string;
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
  currency: 'VND';
  status: 'processing' | 'processed' | 'failed';
  attempts: number;
  lastError?: string;
  receivedAtMs: number;
  processedAtMs?: number;
}

export interface StoredIdempotencyRecord {
  namespaceKey: string; // `${ownerUid}:${operation}:${normalizedKey}`
  ownerUid: string;
  operation: 'checkout' | 'cancel' | 'refund';
  orderId: string;
  orderCode: number;
  createdAtMs: number;
}

export interface StoredTxRefRecord {
  txRef: string;
  provider: PaymentProviderId;
  orderId: string;
  orderCode: number;
  amountVnd: number;
  claimedAtMs: number;
}

export interface StoredSubscriptionEntitlement {
  ownerUid: string;
  orgId?: string;
  planId: SubscriptionPlanId;
  status: ExtendedSubscriptionStatus;
  billingCycle: BillingCycle;
  seats: number;
  periodStartMs: number;
  expiresAtMs: number;
  graceEndsAtMs?: number;
  retentionMode: 'full_access' | 'read_only_export_preserved';
  lastOrderId: string;
  lastEventKey: string;
  updatedAtMs: number;
}

export interface SubscriptionHistoryEntry {
  historyId: string;
  ownerUid: string;
  orgId?: string;
  orderId?: string;
  fromStatus?: ExtendedSubscriptionStatus;
  toStatus: ExtendedSubscriptionStatus;
  fromPlanId?: SubscriptionPlanId;
  toPlanId: SubscriptionPlanId;
  reason: string;
  actorUid: string;
  occurredAtMs: number;
}

export interface PaymentAuditLogEntry {
  logId: string;
  action:
    | 'ORDER_RESERVED'
    | 'ORDER_PROVIDER_LINKED'
    | 'ORDER_RECONCILIATION_REQUIRED'
    | 'ORDER_CANCEL_REQUESTED'
    | 'ORDER_CANCELED_CONFIRMED'
    | 'WEBHOOK_PROCESSED'
    | 'WEBHOOK_REJECTED'
    | 'WEBHOOK_ROLLED_BACK'
    | 'ENTITLEMENT_ACTIVATED'
    | 'ENTITLEMENT_TRANSITIONED'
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

export interface PaymentRepositoryReadiness {
  kind: 'memory_demo_only' | 'firestore_rest';
  durable: boolean;
  durableVerified: boolean;
  allowsProductionPayments: boolean;
  noteVi: string;
}

export interface PaymentRepositorySnapshot {
  orders: StoredPaymentOrder[];
  events: StoredPaymentEvent[];
  idempotencyKeys: StoredIdempotencyRecord[];
  txReferences: StoredTxRefRecord[];
  entitlements: StoredSubscriptionEntitlement[];
  subscriptionHistory: SubscriptionHistoryEntry[];
  auditLogs: PaymentAuditLogEntry[];
  refunds: RefundRecord[];
}

export interface PaymentRepository {
  readonly kind: 'memory_demo_only' | 'firestore_rest';
  readonly durableVerified: boolean;
  readiness(): PaymentRepositoryReadiness;
  getOrderById(orderId: string): Promise<StoredPaymentOrder | null>;
  getOrderByCode(orderCode: number): Promise<StoredPaymentOrder | null>;
  getIdempotencyKey(namespaceKey: string): Promise<StoredIdempotencyRecord | null>;
  listOrdersForUser(ownerUid: string): Promise<StoredPaymentOrder[]>;
  getEntitlement(ownerUid: string): Promise<StoredSubscriptionEntitlement | null>;
  listSubscriptionHistory(ownerUid: string): Promise<SubscriptionHistoryEntry[]>;
  getEvent(eventKey: string): Promise<StoredPaymentEvent | null>;
  getTxRef(txRef: string): Promise<StoredTxRefRecord | null>;
  listRefundsForOrder(orderId: string): Promise<RefundRecord[]>;
  listAuditLogs(limit?: number): Promise<PaymentAuditLogEntry[]>;
  saveOrderAndIdempotencyAtomic(
    order: StoredPaymentOrder,
    idem: StoredIdempotencyRecord,
    audit: PaymentAuditLogEntry,
  ): Promise<{ ok: true; order: StoredPaymentOrder; reused: boolean } | { ok: false; error: string }>;
  updateOrder(order: StoredPaymentOrder, audit?: PaymentAuditLogEntry): Promise<void>;
  commitPaymentActivationAtomic(params: {
    order: StoredPaymentOrder;
    event: StoredPaymentEvent;
    txRef: StoredTxRefRecord;
    entitlement: StoredSubscriptionEntitlement;
    history: SubscriptionHistoryEntry;
    audits: PaymentAuditLogEntry[];
    simulateFailure?: boolean;
  }): Promise<{ ok: true } | { ok: false; error: string }>;
  recordFailedEventAndAudit(event: StoredPaymentEvent, audit: PaymentAuditLogEntry): Promise<void>;
  recordRefundAtomic(params: {
    refund: RefundRecord;
    order: StoredPaymentOrder;
    entitlement?: StoredSubscriptionEntitlement;
    history?: SubscriptionHistoryEntry;
    audit: PaymentAuditLogEntry;
  }): Promise<void>;
  transitionEntitlementAtomic(params: {
    entitlement: StoredSubscriptionEntitlement;
    history: SubscriptionHistoryEntry;
    audit: PaymentAuditLogEntry;
  }): Promise<void>;
  appendAudit(audit: PaymentAuditLogEntry): Promise<void>;
}

/**
 * Isolated in-memory repository for unit tests & Demo Sandbox ONLY.
 * Never permitted for real production payment traffic.
 */
export class MemoryPaymentRepository implements PaymentRepository {
  readonly kind = 'memory_demo_only' as const;
  readonly durableVerified = false;
  private orders = new Map<string, StoredPaymentOrder>();
  private orderIdByCode = new Map<number, string>();
  private events = new Map<string, StoredPaymentEvent>();
  private idemKeys = new Map<string, StoredIdempotencyRecord>();
  private txRefs = new Map<string, StoredTxRefRecord>();
  private entitlements = new Map<string, StoredSubscriptionEntitlement>();
  private history: SubscriptionHistoryEntry[] = [];
  private audits: PaymentAuditLogEntry[] = [];
  private refunds = new Map<string, RefundRecord>();
  private tail: Promise<void> = Promise.resolve();

  private async lock<T>(fn: () => T | Promise<T>): Promise<T> {
    const prev = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  readiness(): PaymentRepositoryReadiness {
    return {
      kind: 'memory_demo_only',
      durable: false,
      durableVerified: false,
      allowsProductionPayments: false,
      noteVi: 'Đang dùng MemoryPaymentRepository (CHỈ dành cho Demo & kiểm thử cô lập — chặn giao dịch production thật).',
    };
  }

  async getOrderById(orderId: string): Promise<StoredPaymentOrder | null> {
    const v = this.orders.get(orderId);
    return v ? { ...v } : null;
  }

  async getOrderByCode(orderCode: number): Promise<StoredPaymentOrder | null> {
    const id = this.orderIdByCode.get(orderCode);
    return id ? this.getOrderById(id) : null;
  }

  async getIdempotencyKey(namespaceKey: string): Promise<StoredIdempotencyRecord | null> {
    const v = this.idemKeys.get(namespaceKey);
    return v ? { ...v } : null;
  }

  async listOrdersForUser(ownerUid: string): Promise<StoredPaymentOrder[]> {
    return Array.from(this.orders.values())
      .filter((o) => o.ownerUid === ownerUid)
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .map((o) => ({ ...o }));
  }

  async getEntitlement(ownerUid: string): Promise<StoredSubscriptionEntitlement | null> {
    const v = this.entitlements.get(ownerUid);
    return v ? { ...v } : null;
  }

  async listSubscriptionHistory(ownerUid: string): Promise<SubscriptionHistoryEntry[]> {
    return this.history.filter((h) => h.ownerUid === ownerUid).map((h) => ({ ...h }));
  }

  async getEvent(eventKey: string): Promise<StoredPaymentEvent | null> {
    const v = this.events.get(eventKey);
    return v ? { ...v } : null;
  }

  async getTxRef(txRef: string): Promise<StoredTxRefRecord | null> {
    const v = this.txRefs.get(txRef);
    return v ? { ...v } : null;
  }

  async listRefundsForOrder(orderId: string): Promise<RefundRecord[]> {
    return Array.from(this.refunds.values())
      .filter((r) => r.orderId === orderId)
      .map((r) => ({ ...r }));
  }

  async listAuditLogs(limit = 100): Promise<PaymentAuditLogEntry[]> {
    return this.audits.slice(-Math.max(1, Math.min(500, limit))).map((a) => ({ ...a }));
  }

  async saveOrderAndIdempotencyAtomic(
    order: StoredPaymentOrder,
    idem: StoredIdempotencyRecord,
    audit: PaymentAuditLogEntry,
  ): Promise<{ ok: true; order: StoredPaymentOrder; reused: boolean } | { ok: false; error: string }> {
    return this.lock(() => {
      const existingIdem = this.idemKeys.get(idem.namespaceKey);
      if (existingIdem) {
        const existingOrder = this.orders.get(existingIdem.orderId);
        if (existingOrder) {
          return { ok: true, order: { ...existingOrder }, reused: true };
        }
      }
      if (this.orderIdByCode.has(order.orderCode)) return { ok: false, error: 'ORDER_CODE_ALREADY_EXISTS' };
      if (this.orders.has(order.orderId)) return { ok: false, error: 'ORDER_ID_ALREADY_EXISTS' };
      this.orders.set(order.orderId, { ...order });
      this.orderIdByCode.set(order.orderCode, order.orderId);
      this.idemKeys.set(idem.namespaceKey, { ...idem });
      this.audits.push({ ...audit });
      return { ok: true, order: { ...order }, reused: false };
    });
  }

  async updateOrder(order: StoredPaymentOrder, audit?: PaymentAuditLogEntry): Promise<void> {
    await this.lock(() => {
      this.orders.set(order.orderId, { ...order });
      this.orderIdByCode.set(order.orderCode, order.orderId);
      if (audit) this.audits.push({ ...audit });
    });
  }

  async commitPaymentActivationAtomic(params: {
    order: StoredPaymentOrder;
    event: StoredPaymentEvent;
    txRef: StoredTxRefRecord;
    entitlement: StoredSubscriptionEntitlement;
    history: SubscriptionHistoryEntry;
    audits: PaymentAuditLogEntry[];
    simulateFailure?: boolean;
  }): Promise<{ ok: true } | { ok: false; error: string }> {
    return this.lock(() => {
      const existingEvt = this.events.get(params.event.eventKey);
      if (existingEvt && existingEvt.status === 'processed') {
        return { ok: false, error: 'DUPLICATE_EVENT' };
      }
      const existingTx = this.txRefs.get(params.txRef.txRef);
      if (existingTx && existingTx.orderId !== params.order.orderId) {
        return { ok: false, error: 'TX_REF_ALREADY_USED' };
      }
      const prevOrder = this.orders.get(params.order.orderId);
      const prevEnt = this.entitlements.get(params.order.ownerUid);
      const prevHistoryLen = this.history.length;
      try {
        this.txRefs.set(params.txRef.txRef, { ...params.txRef });
        this.orders.set(params.order.orderId, { ...params.order });
        if (params.simulateFailure) {
          throw new Error('SIMULATED_ENTITLEMENT_WRITE_FAILURE');
        }
        this.entitlements.set(params.entitlement.ownerUid, { ...params.entitlement });
        this.history.push({ ...params.history });
        this.events.set(params.event.eventKey, { ...params.event, status: 'processed' });
        for (const a of params.audits) this.audits.push({ ...a });
        return { ok: true };
      } catch (err) {
        if (prevOrder) this.orders.set(prevOrder.orderId, prevOrder);
        if (prevEnt) this.entitlements.set(prevEnt.ownerUid, prevEnt);
        else this.entitlements.delete(params.order.ownerUid);
        if (!existingTx) this.txRefs.delete(params.txRef.txRef);
        this.history.splice(prevHistoryLen);
        return { ok: false, error: err instanceof Error ? err.message : 'ATOMIC_COMMIT_FAILED' };
      }
    });
  }

  async recordFailedEventAndAudit(event: StoredPaymentEvent, audit: PaymentAuditLogEntry): Promise<void> {
    await this.lock(() => {
      this.events.set(event.eventKey, { ...event });
      this.audits.push({ ...audit });
    });
  }

  async recordRefundAtomic(params: {
    refund: RefundRecord;
    order: StoredPaymentOrder;
    entitlement?: StoredSubscriptionEntitlement;
    history?: SubscriptionHistoryEntry;
    audit: PaymentAuditLogEntry;
  }): Promise<void> {
    await this.lock(() => {
      this.refunds.set(params.refund.refundId, { ...params.refund });
      this.orders.set(params.order.orderId, { ...params.order });
      if (params.entitlement) this.entitlements.set(params.entitlement.ownerUid, { ...params.entitlement });
      if (params.history) this.history.push({ ...params.history });
      this.audits.push({ ...params.audit });
    });
  }

  async transitionEntitlementAtomic(params: {
    entitlement: StoredSubscriptionEntitlement;
    history: SubscriptionHistoryEntry;
    audit: PaymentAuditLogEntry;
  }): Promise<void> {
    await this.lock(() => {
      this.entitlements.set(params.entitlement.ownerUid, { ...params.entitlement });
      this.history.push({ ...params.history });
      this.audits.push({ ...params.audit });
    });
  }

  async appendAudit(audit: PaymentAuditLogEntry): Promise<void> {
    await this.lock(() => {
      this.audits.push({ ...audit });
    });
  }

  clear(): void {
    this.orders.clear();
    this.orderIdByCode.clear();
    this.events.clear();
    this.idemKeys.clear();
    this.txRefs.clear();
    this.entitlements.clear();
    this.history = [];
    this.audits = [];
    this.refunds.clear();
  }
}

// ---- Firestore REST API v1 Encoding Helpers ----
type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { mapValue: { fields: Record<string, FirestoreValue> } }
  | { arrayValue: { values: FirestoreValue[] } };

function encodeFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) return { arrayValue: { values: val.map(encodeFirestoreValue) } };
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = encodeFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function decodeFirestoreValue(fv: FirestoreValue): unknown {
  if ('nullValue' in fv) return null;
  if ('booleanValue' in fv) return fv.booleanValue;
  if ('integerValue' in fv) return Number(fv.integerValue);
  if ('doubleValue' in fv) return fv.doubleValue;
  if ('stringValue' in fv) return fv.stringValue;
  if ('arrayValue' in fv) return (fv.arrayValue.values || []).map(decodeFirestoreValue);
  if ('mapValue' in fv) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fv.mapValue.fields || {})) out[k] = decodeFirestoreValue(v);
    return out;
  }
  return null;
}

function encodeDocFields(obj: object): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v !== undefined) fields[k] = encodeFirestoreValue(v);
  }
  return fields;
}

function decodeDoc<T>(doc: { fields?: Record<string, FirestoreValue> }): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) out[k] = decodeFirestoreValue(v);
  return out as T;
}

function safeDocId(raw: string): string {
  const clean = String(raw || '').trim();
  if (/^[A-Za-z0-9_.-]{1,128}$/.test(clean)) return clean;
  return crypto.createHash('sha256').update(clean).digest('hex').slice(0, 48);
}

export interface FirestorePaymentRepositoryOptions {
  projectId: string;
  databaseId?: string;
  getAccessToken: () => Promise<string>;
  fetchImpl?: typeof fetch;
  durableVerified?: boolean;
}

/**
 * Production durable repository backed by Firestore REST API v1 transactions.
 * Zero extra npm packages required (works cleanly on Node 22 & Vercel Serverless).
 */
export class FirestorePaymentRepository implements PaymentRepository {
  readonly kind = 'firestore_rest' as const;
  readonly durableVerified: boolean;
  private readonly projectId: string;
  private readonly databaseId: string;
  private readonly getAccessToken: () => Promise<string>;
  private readonly fetchFn: typeof fetch;

  constructor(opts: FirestorePaymentRepositoryOptions) {
    this.projectId = opts.projectId.trim();
    this.databaseId = (opts.databaseId || '(default)').trim();
    this.getAccessToken = opts.getAccessToken;
    this.fetchFn = opts.fetchImpl ?? globalThis.fetch;
    // Never claim durability just because env vars exist; requires explicit verified probe/flag.
    this.durableVerified = Boolean(opts.durableVerified);
  }

  private get docBasePath(): string {
    return `projects/${this.projectId}/databases/${this.databaseId}/documents`;
  }

  private get apiBaseUrl(): string {
    return `https://firestore.googleapis.com/v1/${this.docBasePath}`;
  }

  readiness(): PaymentRepositoryReadiness {
    return {
      kind: 'firestore_rest',
      durable: Boolean(this.projectId),
      durableVerified: this.durableVerified,
      allowsProductionPayments: Boolean(this.projectId && this.durableVerified),
      noteVi: this.durableVerified
        ? 'FirestorePaymentRepository đã được xác minh giao dịch bền vững xuyên instance.'
        : 'Đã kết nối cấu hình FirestorePaymentRepository nhưng CHƯA xác minh probe giao dịch thực (PAYMENT_DB_VERIFIED=false).',
    };
  }

  private async headers(): Promise<Record<string, string>> {
    const token = await this.getAccessToken();
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  private async getDoc<T>(collection: string, id: string, txId?: string): Promise<T | null> {
    const qs = txId ? `?transaction=${encodeURIComponent(txId)}` : '';
    const res = await this.fetchFn(`${this.apiBaseUrl}/${collection}/${encodeURIComponent(safeDocId(id))}${qs}`, {
      method: 'GET',
      headers: await this.headers(),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`FIRESTORE_GET_FAILED_${res.status}`);
    const body = (await res.json()) as { fields?: Record<string, FirestoreValue> };
    return decodeDoc<T>(body);
  }

  private async beginTransaction(): Promise<string> {
    const res = await this.fetchFn(`${this.apiBaseUrl}:beginTransaction`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify({ options: { readWrite: {} } }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`FIRESTORE_BEGIN_TX_FAILED_${res.status}`);
    const body = (await res.json()) as { transaction?: string };
    if (!body.transaction) throw new Error('FIRESTORE_MISSING_TX_TOKEN');
    return body.transaction;
  }

  private async rollbackTransaction(transaction: string): Promise<void> {
    try {
      await this.fetchFn(`${this.apiBaseUrl}:rollback`, {
        method: 'POST',
        headers: await this.headers(),
        body: JSON.stringify({ transaction }),
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      // Best effort rollback
    }
  }

  private async getDocWithMeta<T>(
    collection: string,
    id: string,
    txId?: string,
  ): Promise<{ data: T; updateTime?: string } | null> {
    const qs = txId ? `?transaction=${encodeURIComponent(txId)}` : '';
    const res = await this.fetchFn(`${this.apiBaseUrl}/${collection}/${encodeURIComponent(safeDocId(id))}${qs}`, {
      method: 'GET',
      headers: await this.headers(),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`FIRESTORE_GET_FAILED_${res.status}`);
    const body = (await res.json()) as { fields?: Record<string, FirestoreValue>; updateTime?: string };
    return { data: decodeDoc<T>(body), updateTime: body.updateTime };
  }

  private async runWithContentionRetry<T>(work: () => Promise<T>, maxAttempts = 3): Promise<T> {
    let lastErr: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        return await work();
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        const retryable = /409|ABORTED|CONTENTION|429|503/.test(msg);
        if (!retryable || attempt === maxAttempts) throw err;
        await new Promise((r) => setTimeout(r, 25 * attempt));
      }
    }
    throw lastErr;
  }

  private async commitWrites(
    writes: Array<{
      update: { name: string; fields: Record<string, FirestoreValue> };
      currentDocument?: { exists?: boolean; updateTime?: string };
    }>,
    transaction?: string,
  ): Promise<void> {
    const payload: Record<string, unknown> = { writes };
    if (transaction) payload.transaction = transaction;
    const res = await this.fetchFn(`${this.apiBaseUrl}:commit`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) throw new Error(`FIRESTORE_COMMIT_FAILED_${res.status}`);
  }

  private makeUpdate(collection: string, id: string, data: object, createOnly = false) {
    const name = `${this.docBasePath}/${collection}/${safeDocId(id)}`;
    return {
      update: { name, fields: encodeDocFields(data) },
      ...(createOnly ? { currentDocument: { exists: false } } : {}),
    };
  }

  private async runQuery<T>(collection: string, fieldPath: string, value: string | number, limit = 50): Promise<T[]> {
    const res = await this.fetchFn(`${this.apiBaseUrl}:runQuery`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collection }],
          where: {
            fieldFilter: {
              field: { fieldPath },
              op: 'EQUAL',
              value: encodeFirestoreValue(value),
            },
          },
          limit,
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`FIRESTORE_QUERY_FAILED_${res.status}`);
    const rows = (await res.json()) as Array<{ document?: { fields?: Record<string, FirestoreValue> } }>;
    return rows.filter((r) => r.document).map((r) => decodeDoc<T>(r.document!));
  }

  async getOrderById(orderId: string): Promise<StoredPaymentOrder | null> {
    return this.getDoc<StoredPaymentOrder>(PAYMENT_COLLECTIONS.orders, orderId);
  }

  async getOrderByCode(orderCode: number): Promise<StoredPaymentOrder | null> {
    const rows = await this.runQuery<StoredPaymentOrder>(PAYMENT_COLLECTIONS.orders, 'orderCode', orderCode, 1);
    return rows[0] ?? null;
  }

  async getIdempotencyKey(namespaceKey: string): Promise<StoredIdempotencyRecord | null> {
    return this.getDoc<StoredIdempotencyRecord>(PAYMENT_COLLECTIONS.idempotencyKeys, namespaceKey);
  }

  async listOrdersForUser(ownerUid: string): Promise<StoredPaymentOrder[]> {
    const rows = await this.runQuery<StoredPaymentOrder>(PAYMENT_COLLECTIONS.orders, 'ownerUid', ownerUid, 100);
    return rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  async getEntitlement(ownerUid: string): Promise<StoredSubscriptionEntitlement | null> {
    return this.getDoc<StoredSubscriptionEntitlement>(PAYMENT_COLLECTIONS.entitlements, ownerUid);
  }

  async listSubscriptionHistory(ownerUid: string): Promise<SubscriptionHistoryEntry[]> {
    const rows = await this.runQuery<SubscriptionHistoryEntry>(PAYMENT_COLLECTIONS.subscriptionHistory, 'ownerUid', ownerUid, 100);
    return rows.sort((a, b) => b.occurredAtMs - a.occurredAtMs);
  }

  async getEvent(eventKey: string): Promise<StoredPaymentEvent | null> {
    return this.getDoc<StoredPaymentEvent>(PAYMENT_COLLECTIONS.events, eventKey);
  }

  async getTxRef(txRef: string): Promise<StoredTxRefRecord | null> {
    return this.getDoc<StoredTxRefRecord>(PAYMENT_COLLECTIONS.txReferences, txRef);
  }

  async listRefundsForOrder(orderId: string): Promise<RefundRecord[]> {
    return this.runQuery<RefundRecord>(PAYMENT_COLLECTIONS.refunds, 'orderId', orderId, 50);
  }

  async listAuditLogs(limit = 50): Promise<PaymentAuditLogEntry[]> {
    const res = await this.fetchFn(`${this.apiBaseUrl}:runQuery`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: PAYMENT_COLLECTIONS.auditLogs }],
          orderBy: [{ field: { fieldPath: 'createdAtMs' }, direction: 'DESCENDING' }],
          limit: Math.max(1, Math.min(200, limit)),
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`FIRESTORE_AUDIT_QUERY_FAILED_${res.status}`);
    const rows = (await res.json()) as Array<{ document?: { fields?: Record<string, FirestoreValue> } }>;
    return rows.filter((r) => r.document).map((r) => decodeDoc<PaymentAuditLogEntry>(r.document!));
  }

  async saveOrderAndIdempotencyAtomic(
    order: StoredPaymentOrder,
    idem: StoredIdempotencyRecord,
    audit: PaymentAuditLogEntry,
  ): Promise<{ ok: true; order: StoredPaymentOrder; reused: boolean } | { ok: false; error: string }> {
    const tx = await this.beginTransaction();
    try {
      const existingIdem = await this.getDoc<StoredIdempotencyRecord>(
        PAYMENT_COLLECTIONS.idempotencyKeys,
        idem.namespaceKey,
        tx,
      );
      if (existingIdem) {
        const existingOrder = await this.getDoc<StoredPaymentOrder>(
          PAYMENT_COLLECTIONS.orders,
          existingIdem.orderId,
          tx,
        );
        await this.rollbackTransaction(tx);
        if (existingOrder) return { ok: true, order: existingOrder, reused: true };
      }
      await this.commitWrites(
        [
          this.makeUpdate(PAYMENT_COLLECTIONS.orders, order.orderId, order, true),
          this.makeUpdate(PAYMENT_COLLECTIONS.idempotencyKeys, idem.namespaceKey, idem, true),
          this.makeUpdate(PAYMENT_COLLECTIONS.auditLogs, audit.logId, audit, true),
        ],
        tx,
      );
      return { ok: true, order: { ...order }, reused: false };
    } catch (err) {
      await this.rollbackTransaction(tx);
      return { ok: false, error: err instanceof Error ? err.message : 'FIRESTORE_ORDER_TX_FAILED' };
    }
  }

  async updateOrder(order: StoredPaymentOrder, audit?: PaymentAuditLogEntry): Promise<void> {
    const writes = [this.makeUpdate(PAYMENT_COLLECTIONS.orders, order.orderId, order)];
    if (audit) writes.push(this.makeUpdate(PAYMENT_COLLECTIONS.auditLogs, audit.logId, audit, true));
    await this.commitWrites(writes);
  }

  async commitPaymentActivationAtomic(params: {
    order: StoredPaymentOrder;
    event: StoredPaymentEvent;
    txRef: StoredTxRefRecord;
    entitlement: StoredSubscriptionEntitlement;
    history: SubscriptionHistoryEntry;
    audits: PaymentAuditLogEntry[];
    simulateFailure?: boolean;
  }): Promise<{ ok: true } | { ok: false; error: string }> {
    try {
      return await this.runWithContentionRetry(async () => {
        const tx = await this.beginTransaction();
        try {
          // Re-read ALL critical state inside the transaction
          const orderMeta = await this.getDocWithMeta<StoredPaymentOrder>(PAYMENT_COLLECTIONS.orders, params.order.orderId, tx);
          if (!orderMeta) {
            await this.rollbackTransaction(tx);
            return { ok: false as const, error: 'ORDER_NOT_FOUND' };
          }
          if (orderMeta.data.status === 'paid' || orderMeta.data.status === 'refunded' || orderMeta.data.status === 'canceled') {
            await this.rollbackTransaction(tx);
            return { ok: false as const, error: 'ORDER_NOT_PENDING' };
          }

          const existingEvt = await this.getDoc<StoredPaymentEvent>(PAYMENT_COLLECTIONS.events, params.event.eventKey, tx);
          if (existingEvt && existingEvt.status === 'processed') {
            await this.rollbackTransaction(tx);
            return { ok: false as const, error: 'DUPLICATE_EVENT' };
          }
          const existingTx = await this.getDoc<StoredTxRefRecord>(PAYMENT_COLLECTIONS.txReferences, params.txRef.txRef, tx);
          if (existingTx && existingTx.orderId !== params.order.orderId) {
            await this.rollbackTransaction(tx);
            return { ok: false as const, error: 'TX_REF_ALREADY_USED' };
          }
          const entMeta = await this.getDocWithMeta<StoredSubscriptionEntitlement>(
            PAYMENT_COLLECTIONS.entitlements,
            params.entitlement.ownerUid,
            tx,
          );
          if (params.simulateFailure) {
            throw new Error('SIMULATED_ENTITLEMENT_WRITE_FAILURE');
          }

          // Re-check entitlement freshness to avoid overwriting newer concurrent activation
          const safeEntitlement =
            entMeta && entMeta.data.expiresAtMs > params.entitlement.expiresAtMs
              ? { ...params.entitlement, expiresAtMs: entMeta.data.expiresAtMs }
              : params.entitlement;

          const orderWrite = {
            ...this.makeUpdate(PAYMENT_COLLECTIONS.orders, params.order.orderId, params.order),
            ...(orderMeta.updateTime ? { currentDocument: { updateTime: orderMeta.updateTime } } : {}),
          };
          const entWrite = {
            ...this.makeUpdate(PAYMENT_COLLECTIONS.entitlements, params.entitlement.ownerUid, safeEntitlement),
            ...(entMeta?.updateTime ? { currentDocument: { updateTime: entMeta.updateTime } } : {}),
          };
          const writes = [
            orderWrite,
            this.makeUpdate(PAYMENT_COLLECTIONS.events, params.event.eventKey, { ...params.event, status: 'processed' }),
            this.makeUpdate(PAYMENT_COLLECTIONS.txReferences, params.txRef.txRef, params.txRef),
            entWrite,
            this.makeUpdate(PAYMENT_COLLECTIONS.subscriptionHistory, params.history.historyId, params.history, true),
            ...params.audits.map((a) => this.makeUpdate(PAYMENT_COLLECTIONS.auditLogs, a.logId, a, true)),
          ];
          await this.commitWrites(writes, tx);
          return { ok: true as const };
        } catch (err) {
          await this.rollbackTransaction(tx);
          throw err;
        }
      }, 3);
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'FIRESTORE_ACTIVATE_TX_FAILED' };
    }
  }

  async recordFailedEventAndAudit(event: StoredPaymentEvent, audit: PaymentAuditLogEntry): Promise<void> {
    await this.commitWrites([
      this.makeUpdate(PAYMENT_COLLECTIONS.events, event.eventKey, event),
      this.makeUpdate(PAYMENT_COLLECTIONS.auditLogs, audit.logId, audit, true),
    ]);
  }

  async recordRefundAtomic(params: {
    refund: RefundRecord;
    order: StoredPaymentOrder;
    entitlement?: StoredSubscriptionEntitlement;
    history?: SubscriptionHistoryEntry;
    audit: PaymentAuditLogEntry;
  }): Promise<void> {
    const writes = [
      this.makeUpdate(PAYMENT_COLLECTIONS.refunds, params.refund.refundId, params.refund, true),
      this.makeUpdate(PAYMENT_COLLECTIONS.orders, params.order.orderId, params.order),
      this.makeUpdate(PAYMENT_COLLECTIONS.auditLogs, params.audit.logId, params.audit, true),
    ];
    if (params.entitlement) {
      writes.push(this.makeUpdate(PAYMENT_COLLECTIONS.entitlements, params.entitlement.ownerUid, params.entitlement));
    }
    if (params.history) {
      writes.push(this.makeUpdate(PAYMENT_COLLECTIONS.subscriptionHistory, params.history.historyId, params.history, true));
    }
    await this.commitWrites(writes);
  }

  async transitionEntitlementAtomic(params: {
    entitlement: StoredSubscriptionEntitlement;
    history: SubscriptionHistoryEntry;
    audit: PaymentAuditLogEntry;
  }): Promise<void> {
    await this.commitWrites([
      this.makeUpdate(PAYMENT_COLLECTIONS.entitlements, params.entitlement.ownerUid, params.entitlement),
      this.makeUpdate(PAYMENT_COLLECTIONS.subscriptionHistory, params.history.historyId, params.history, true),
      this.makeUpdate(PAYMENT_COLLECTIONS.auditLogs, params.audit.logId, params.audit, true),
    ]);
  }

  async appendAudit(audit: PaymentAuditLogEntry): Promise<void> {
    await this.commitWrites([this.makeUpdate(PAYMENT_COLLECTIONS.auditLogs, audit.logId, audit, true)]);
  }
}

export function getPaymentRepositoryReadiness(env: NodeJS.ProcessEnv = process.env): PaymentRepositoryReadiness {
  const hasProject = Boolean(String(env.FIREBASE_PROJECT_ID || '').trim());
  const hasServiceAccount = Boolean(String(env.FIREBASE_STORAGE_SERVICE_ACCOUNT || '').trim());
  const hasAccessToken = Boolean(String(env.FIRESTORE_REST_ACCESS_TOKEN || '').trim());
  const dbVerified = env.PAYMENT_DB_VERIFIED === 'true';

  if (hasProject && (hasServiceAccount || hasAccessToken)) {
    return {
      kind: 'firestore_rest',
      durable: true,
      durableVerified: dbVerified,
      allowsProductionPayments: dbVerified,
      noteVi: dbVerified
        ? 'FirestorePaymentRepository đã được xác minh giao dịch bền vững.'
        : 'Đã phát hiện cấu hình Firestore REST nhưng CHƯA xác minh thực tế (PAYMENT_DB_VERIFIED=false). Không coi là bền vững đã kiểm chứng.',
    };
  }
  return {
    kind: 'memory_demo_only',
    durable: false,
    durableVerified: false,
    allowsProductionPayments: false,
    noteVi: 'Chưa cấu hình FirestorePaymentRepository bền vững. MemoryPaymentRepository CHỈ dùng cho Demo/kiểm thử cô lập.',
  };
}
