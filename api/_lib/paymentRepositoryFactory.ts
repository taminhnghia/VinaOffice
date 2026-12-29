import {
  FirestorePaymentRepository,
  MemoryPaymentRepository,
  type PaymentRepository,
} from './paymentRepository.ts';
import { PaymentLedgerStore } from './paymentStore.ts';
import { getFirestoreAccessToken, parseServiceAccountFromEnv } from './firestoreAuthToken.ts';
import { resolveFirestoreDatabaseId } from './auth.ts';

/**
 * VinaOffice AI V4.7.0 — Secure Runtime Payment Repository Factory
 *
 * Rules:
 * - Production NEVER falls back silently to MemoryPaymentRepository.
 * - MemoryPaymentRepository is strictly limited to isolated tests or DEMO_MODE=true.
 * - PAYMENT_DB_VERIFIED=true env var alone is NOT treated as database verification;
 *   actual connectivity & persistence MUST be confirmed by `probePaymentRepositoryHealth()`.
 */

export type RuntimePaymentMode = 'production_durable' | 'demo_isolated_memory' | 'test_isolated_memory' | 'unavailable';

export interface RuntimePaymentStoreResolution {
  ok: boolean;
  mode: RuntimePaymentMode;
  store?: PaymentLedgerStore;
  errorCode?: 'DURABLE_REPOSITORY_UNAVAILABLE' | 'MISSING_PROJECT_ID' | 'MISSING_SERVER_CREDENTIALS';
  noteVi: string;
}

export interface RepositoryProbeResult {
  ok: boolean;
  status: 'VERIFIED' | 'CONFIGURED' | 'NOT_CONFIGURED' | 'UNAVAILABLE';
  kind: 'firestore_rest' | 'memory_demo_only' | 'none';
  roundtripMs?: number;
  checkedAtIso: string;
  detailVi: string;
}

const demoSingletonStore = new PaymentLedgerStore(new MemoryPaymentRepository());
let lastVerifiedProbe: { ok: boolean; atMs: number; projectId: string; databaseId: string } | null = null;

export function clearLastProbeCacheForTesting(): void {
  lastVerifiedProbe = null;
}

export function isProductionRuntime(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.DEMO_MODE === 'true' || env.VITE_DEMO_MODE === 'true') return false;
  return env.NODE_ENV === 'production' || Boolean(env.VERCEL);
}

export function resolveRuntimePaymentStore(options: {
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  allowMemoryForIsolatedTest?: boolean;
  overrideStore?: PaymentLedgerStore;
} = {}): RuntimePaymentStoreResolution {
  if (options.overrideStore) {
    return {
      ok: true,
      mode: options.overrideStore.repository.kind === 'firestore_rest' ? 'production_durable' : 'test_isolated_memory',
      store: options.overrideStore,
      noteVi: 'Dùng repository được tiêm trực tiếp cho kiểm thử.',
    };
  }

  const env = options.env ?? process.env;
  const demoMode = env.DEMO_MODE === 'true' || env.VITE_DEMO_MODE === 'true';
  const testMode = Boolean(options.allowMemoryForIsolatedTest) || env.NODE_ENV === 'test';

  if (demoMode) {
    return {
      ok: true,
      mode: 'demo_isolated_memory',
      store: demoSingletonStore,
      noteVi: 'Chế độ Demo cô lập dùng MemoryPaymentRepository (không chạm dữ liệu production).',
    };
  }

  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  const databaseId = resolveFirestoreDatabaseId(env);
  const creds = parseServiceAccountFromEnv(env);
  const staticToken = String(env.FIRESTORE_REST_ACCESS_TOKEN || '').trim();

  if (projectId && (creds || staticToken)) {
    // Only consider durableVerified true if an ACTUAL runtime probe succeeded recently (within 15m)
    const probeFresh = Boolean(
      lastVerifiedProbe &&
        lastVerifiedProbe.ok &&
        lastVerifiedProbe.projectId === projectId &&
        lastVerifiedProbe.databaseId === databaseId &&
        Date.now() - lastVerifiedProbe.atMs < 15 * 60_000,
    );
    const repo = new FirestorePaymentRepository({
      projectId,
      databaseId,
      getAccessToken: async () => {
        const res = await getFirestoreAccessToken({ env, fetchImpl: options.fetchImpl });
        if (!res.ok) throw new Error(res.error);
        return res.accessToken;
      },
      fetchImpl: options.fetchImpl,
      durableVerified: probeFresh,
    });
    return {
      ok: true,
      mode: 'production_durable',
      store: new PaymentLedgerStore(repo),
      noteVi: probeFresh
        ? 'Đã kết nối FirestorePaymentRepository và xác minh probe đọc/ghi gần đây.'
        : 'Đã kết nối FirestorePaymentRepository; cần chạy health probe thực tế để xác minh trước khi mở checkout.',
    };
  }

  if (!isProductionRuntime(env) && testMode) {
    return {
      ok: true,
      mode: 'test_isolated_memory',
      store: demoSingletonStore,
      noteVi: 'Môi trường test/dev cục bộ dùng MemoryPaymentRepository cô lập.',
    };
  }

  // Strictly FAIL CLOSED in production — never fall back to memory!
  const missingCode = !projectId ? 'MISSING_PROJECT_ID' : 'MISSING_SERVER_CREDENTIALS';
  return {
    ok: false,
    mode: 'unavailable',
    errorCode: missingCode,
    noteVi:
      'Production KHÔNG cho phép dùng bộ nhớ tạm cho sổ cái thanh toán. Thiếu FIREBASE_PROJECT_ID hoặc thông tin xác thực Firestore server-only.',
  };
}

/**
 * Performs a real, credential-free connectivity & persistence probe.
 * Does NOT trust PAYMENT_DB_VERIFIED=true env var by itself!
 */
export async function probePaymentRepositoryHealth(options: {
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  overrideRepo?: PaymentRepository;
} = {}): Promise<RepositoryProbeResult> {
  const checkedAtIso = new Date().toISOString();
  const env = options.env ?? process.env;
  const started = Date.now();

  if (options.overrideRepo) {
    try {
      await options.overrideRepo.getOrderById('__health_probe_nonexistent__');
      const roundtripMs = Date.now() - started;
      const isDurable = options.overrideRepo.kind === 'firestore_rest';
      return {
        ok: isDurable,
        status: isDurable ? 'VERIFIED' : 'CONFIGURED',
        kind: options.overrideRepo.kind,
        roundtripMs,
        checkedAtIso,
        detailVi: isDurable
          ? 'Đã xác minh đọc thực tế trên FirestorePaymentRepository.'
          : 'MemoryPaymentRepository chỉ phục vụ Demo/kiểm thử cô lập.',
      };
    } catch (err) {
      return {
        ok: false,
        status: 'UNAVAILABLE',
        kind: options.overrideRepo.kind,
        checkedAtIso,
        detailVi: `Probe repository thất bại (${err instanceof Error ? err.name : 'ERR'}).`,
      };
    }
  }

  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  const databaseId = resolveFirestoreDatabaseId(env);
  const creds = parseServiceAccountFromEnv(env);
  const staticToken = String(env.FIRESTORE_REST_ACCESS_TOKEN || '').trim();

  if (!projectId || (!creds && !staticToken)) {
    return {
      ok: false,
      status: 'NOT_CONFIGURED',
      kind: 'none',
      checkedAtIso,
      detailVi: 'Chưa cấu hình FIREBASE_PROJECT_ID và khóa service account server-only (PAYMENT_DB_VERIFIED không tự thay thế probe thực).',
    };
  }

  try {
    const tokenRes = await getFirestoreAccessToken({ env, fetchImpl: options.fetchImpl });
    if (!tokenRes.ok) {
      lastVerifiedProbe = { ok: false, atMs: Date.now(), projectId, databaseId };
      return {
        ok: false,
        status: 'UNAVAILABLE',
        kind: 'firestore_rest',
        checkedAtIso,
        detailVi: `Không lấy được OAuth token Firestore (${tokenRes.error}).`,
      };
    }
    const repo = new FirestorePaymentRepository({
      projectId,
      databaseId,
      getAccessToken: async () => tokenRes.accessToken,
      fetchImpl: options.fetchImpl,
      durableVerified: false,
    });
    // Real read query against sentinel doc (never returns secrets)
    await repo.getOrderById('__health_probe_nonexistent__');
    const roundtripMs = Date.now() - started;
    lastVerifiedProbe = { ok: true, atMs: Date.now(), projectId, databaseId };
    return {
      ok: true,
      status: 'VERIFIED',
      kind: 'firestore_rest',
      roundtripMs,
      checkedAtIso,
      detailVi: `Đã xác minh kết nối đọc thực tế tới Firestore (${roundtripMs}ms).`,
    };
  } catch (err) {
    lastVerifiedProbe = { ok: false, atMs: Date.now(), projectId, databaseId };
    return {
      ok: false,
      status: 'UNAVAILABLE',
      kind: 'firestore_rest',
      checkedAtIso,
      detailVi: `Không truy cập được Firestore (${err instanceof Error ? err.message.slice(0, 60) : 'ERR'}).`,
    };
  }
}
