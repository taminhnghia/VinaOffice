import http from 'node:http';
import crypto from 'node:crypto';
import { resolveMailRepository } from '../api/_lib/mailRepository.ts';
import { executeSendJobSafely, processClaimedSyncJob } from '../api/_lib/mailServer.ts';
import { loadMailEncryptionKeyRing, redactSensitiveMailText } from '../api/_lib/mailCryptoAndSsrf.ts';

/**
 * VinaMail 360 Pro (V4.8.0) — Independently Deployable Background Mail Worker
 *
 * Separates persistent/continuous email synchronization & delayed/queued sends
 * from Vercel serverless functions.
 *
 * Features:
 * - Configuration validation on startup (fail-fast in production without secrets)
 * - Health HTTP server (/healthz)
 * - Distributed Firestore job leasing with periodic lease renewal
 * - Bounded concurrency controls
 * - Structured JSON logging with automatic PII/token redaction
 * - Graceful shutdown on SIGINT / SIGTERM
 */

const WORKER_ID = process.env.MAIL_WORKER_ID || `worker_${crypto.randomBytes(4).toString('hex')}`;
const HEALTH_PORT = Number(process.env.MAIL_WORKER_PORT || 8080);
const POLL_INTERVAL_MS = Math.max(1_000, Number(process.env.MAIL_WORKER_POLL_MS || 5_000));
const MAX_CONCURRENCY = Math.max(1, Math.min(10, Number(process.env.MAIL_WORKER_CONCURRENCY || 3)));
const LEASE_MS = Math.max(30_000, Number(process.env.MAIL_WORKER_LEASE_MS || 90_000));

let shuttingDown = false;
let inFlight = 0;
let processedSync = 0;
let processedSend = 0;
let lastPollAtMs = 0;

function log(level: 'info' | 'warn' | 'error', event: string, meta: Record<string, unknown> = {}) {
  const safeMeta = JSON.parse(redactSensitiveMailText(JSON.stringify(meta)));
  process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level, workerId: WORKER_ID, event, ...safeMeta }) + '\n');
}

function validateStartupConfig(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const isDemo = process.env.DEMO_MODE === 'true' || process.env.MAIL_DEMO_ENABLED === 'true';
  if (!isDemo) {
    if (!process.env.FIREBASE_PROJECT_ID) errors.push('FIREBASE_PROJECT_ID missing');
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY && !process.env.FIRESTORE_REST_ACCESS_TOKEN) {
      errors.push('FIREBASE_SERVICE_ACCOUNT_KEY (or FIRESTORE_REST_ACCESS_TOKEN) missing');
    }
    const keyRing = loadMailEncryptionKeyRing(process.env);
    if (!keyRing.ok) errors.push(keyRing.error);
  }
  return { ok: errors.length === 0, errors };
}

async function runSingleCycle() {
  if (shuttingDown || inFlight >= MAX_CONCURRENCY) return;
  const resolved = resolveMailRepository(process.env);
  if (!resolved.ok) {
    log('warn', 'repo_unavailable', { error: resolved.error });
    return;
  }
  const repo = resolved.repo;
  lastPollAtMs = Date.now();

  // 1. Process due send jobs (bounded)
  const dueSends = await repo.listDueSendJobs(Date.now(), Math.max(1, MAX_CONCURRENCY - inFlight));
  for (const sJob of dueSends) {
    if (shuttingDown) break;
    inFlight += 1;
    executeSendJobSafely(sJob, repo, { env: process.env })
      .then((res) => {
        processedSend += 1;
        log('info', 'send_job_done', { jobId: res.jobId, status: res.status });
      })
      .catch((err) => log('error', 'send_job_error', { jobId: sJob.jobId, err: String(err) }))
      .finally(() => { inFlight -= 1; });
  }

  // 2. Claim & process sync jobs with lease renewal
  while (!shuttingDown && inFlight < MAX_CONCURRENCY) {
    const job = await repo.claimNextSyncJobAtomic(WORKER_ID, Date.now(), LEASE_MS);
    if (!job) break;
    inFlight += 1;
    const renewTimer = setInterval(() => {
      repo.renewSyncJobLease(job.jobId, WORKER_ID, LEASE_MS).catch(() => {});
    }, Math.floor(LEASE_MS / 3));

    processClaimedSyncJob(job, repo, { env: process.env })
      .then((res) => {
        processedSync += 1;
        log('info', 'sync_job_done', { jobId: job.jobId, status: res.status, fetched: res.fetched, deduped: res.deduped });
      })
      .catch((err) => log('error', 'sync_job_error', { jobId: job.jobId, err: String(err) }))
      .finally(() => {
        clearInterval(renewTimer);
        inFlight -= 1;
      });
  }
}

async function main() {
  const cfg = validateStartupConfig();
  if (!cfg.ok) {
    log('error', 'startup_config_invalid', { errors: cfg.errors });
    process.exit(1);
  }

  const server = http.createServer((req, res) => {
    if (req.url === '/healthz' || req.url === '/health') {
      res.writeHead(shuttingDown ? 503 : 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        ok: !shuttingDown,
        workerId: WORKER_ID,
        inFlight,
        maxConcurrency: MAX_CONCURRENCY,
        processedSync,
        processedSend,
        lastPollAtMs,
      }));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.listen(HEALTH_PORT, () => {
    log('info', 'worker_started', { port: HEALTH_PORT, pollMs: POLL_INTERVAL_MS, concurrency: MAX_CONCURRENCY });
  });

  const timer = setInterval(() => {
    runSingleCycle().catch((err) => log('error', 'poll_cycle_error', { err: String(err) }));
  }, POLL_INTERVAL_MS);

  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    clearInterval(timer);
    log('info', 'shutdown_requested', { signal, inFlight });
    const check = setInterval(() => {
      if (inFlight <= 0) {
        clearInterval(check);
        server.close(() => {
          log('info', 'worker_stopped');
          process.exit(0);
        });
      }
    }, 250);
    setTimeout(() => process.exit(0), 20_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  log('error', 'worker_fatal', { err: String(err) });
  process.exit(1);
});
