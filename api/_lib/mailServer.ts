import crypto from 'node:crypto';
import { isSafeMailServerHost } from '../../src/mail/mailSecurity.ts';
import type { MailIntegrationItem } from '../../src/mail/types.ts';
import {
  decryptMailSecretV2,
  encryptMailSecretV2,
  loadMailEncryptionKeyRing,
  redactSensitiveMailText,
  resolveAndValidateMailHost,
  timingSafeEquals,
  type MailSecretContext,
} from './mailCryptoAndSsrf.ts';
import {
  appendSentMessageToImap,
  buildMimeMessage,
  testAndSendViaSmtp,
  testImapConnectionAndListFolders,
} from './mailImapSmtp.ts';
import {
  buildOAuthAuthorizationUrl,
  discoverMailProvider,
  exchangeOAuthCodeForTokens,
  fetchGoogleCalendarEvents,
  fetchGoogleContacts,
  fetchMsGraphCalendarEvents,
  fetchMsGraphContacts,
  GmailRestClient,
  MicrosoftGraphMailClient,
  refreshProviderOAuthToken,
  revokeProviderOAuthToken,
  ZohoMailRestClient,
  type OAuthProviderFamily,
  type ProviderSyncOutcome,
} from './mailProviderEngine.ts';
import {
  hashOAuthState,
  MemoryMailRepository,
  resolveMailRepository,
  type DurableSendJob,
  type DurableSyncJob,
  type MailRepository,
  type StoredMailAccount,
  type StoredMailMessageMeta,
  type StoredMailProviderConfig,
} from './mailRepository.ts';

const demoOnlySyncRepo = new MemoryMailRepository();

/**
 * VinaMail 360 Pro (V4.8.0) — Server Orchestration Layer
 *
 * - Complete Google, Microsoft Entra ID & Zoho OAuth2 + PKCE lifecycle (single-use state bound to user/org/provider/attempt)
 * - Multi-account safe token isolation (connecting Gmail #2 never overwrites Gmail #1)
 * - AES-256-GCM key-versioned AAD-bound encryption at rest
 * - Durable Firestore-backed sync queue & send state machine (zero production in-memory Map locks!)
 * - Strict separation of Disconnect Account / Delete Cached Data / Never implicitly delete provider mail
 * - 0 extra Vercel serverless functions (all dispatched through existing api/ai/dispatch.ts)
 */

export const DEFAULT_ACCOUNT_QUOTA_PER_USER = 50;
const MAX_RETRY_BACKOFF_MS = 15 * 60_000;

export interface OAuthPkcePair {
  state: string;
  codeVerifier: string;
  codeChallenge: string;
  attemptId: string;
  expiresAtMs: number;
}

export function generateOAuthPkcePair(): OAuthPkcePair {
  const state = crypto.randomBytes(24).toString('base64url');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  const attemptId = `att_${crypto.randomBytes(8).toString('hex')}`;
  return {
    state,
    codeVerifier,
    codeChallenge,
    attemptId,
    expiresAtMs: Date.now() + 10 * 60_000,
  };
}

export function verifyOAuthState(expectedState: string, receivedState: string, expiresAtMs: number): boolean {
  if (!expectedState || !receivedState || Date.now() > expiresAtMs) return false;
  return timingSafeEquals(expectedState, receivedState);
}

/**
 * Backward-compatible wrapper upgraded to AES-256-GCM key-versioned AAD encryption.
 */
export function encryptMailSecret(
  plain: string,
  rawKey = process.env.MAIL_TOKEN_ENCRYPTION_KEY || '',
  ctx: MailSecretContext = { ownerUid: 'legacy', orgId: 'legacy', accountId: 'legacy', provider: 'legacy' },
): { ok: true; ciphertext: string } | { ok: false; error: string } {
  const res = encryptMailSecretV2(plain, ctx, rawKey);
  return res.ok ? { ok: true, ciphertext: res.ciphertext } : { ok: false, error: res.error };
}

export function decryptMailSecret(
  ciphertext: string,
  rawKey = process.env.MAIL_TOKEN_ENCRYPTION_KEY || '',
  ctx: MailSecretContext = { ownerUid: 'legacy', orgId: 'legacy', accountId: 'legacy', provider: 'legacy' },
): { ok: true; plain: string } | { ok: false; error: string } {
  const res = decryptMailSecretV2(ciphertext, ctx, rawKey);
  return res.ok ? { ok: true, plain: res.plain } : { ok: false, error: res.error };
}

export function validateImapSmtpServerConfig(config: { imapHost: string; imapPort: number; smtpHost: string; smtpPort: number }) {
  const imapCheck = isSafeMailServerHost(config.imapHost);
  if (!imapCheck.safe) return { ok: false as const, error: `IMAP_HOST_BLOCKED:${imapCheck.reason}` };
  const smtpCheck = isSafeMailServerHost(config.smtpHost);
  if (!smtpCheck.safe) return { ok: false as const, error: `SMTP_HOST_BLOCKED:${smtpCheck.reason}` };
  if (![143, 993].includes(Number(config.imapPort))) {
    return { ok: false as const, error: 'INVALID_IMAP_PORT' };
  }
  if (![465, 587].includes(Number(config.smtpPort))) {
    return { ok: false as const, error: 'INVALID_SMTP_PORT' };
  }
  return { ok: true as const };
}

export function resolveOAuthFamily(provider: string): OAuthProviderFamily | null {
  const p = provider.toLowerCase();
  if (p === 'gmail' || p === 'google_workspace' || p === 'google') return 'google';
  if (p === 'outlook' || p === 'hotmail' || p === 'microsoft_365' || p === 'exchange_online' || p === 'microsoft') return 'microsoft';
  if (p === 'zoho') return 'zoho';
  return null;
}

function getOAuthCredentials(family: OAuthProviderFamily, env: NodeJS.ProcessEnv = process.env) {
  const baseUrl = String(env.APP_BASE_URL || 'https://www.vinaoffice.asia').replace(/\/+$/, '');
  if (family === 'google') {
    return {
      clientId: String(env.GOOGLE_CLIENT_ID || '').trim(),
      clientSecret: String(env.GOOGLE_CLIENT_SECRET || '').trim(),
      redirectUri: String(env.GOOGLE_REDIRECT_URI || `${baseUrl}/api/mail/oauth/callback/google`).trim(),
    };
  }
  if (family === 'microsoft') {
    return {
      clientId: String(env.MICROSOFT_CLIENT_ID || '').trim(),
      clientSecret: String(env.MICROSOFT_CLIENT_SECRET || '').trim(),
      redirectUri: String(env.MICROSOFT_REDIRECT_URI || `${baseUrl}/api/mail/oauth/callback/microsoft`).trim(),
      tenantId: String(env.MICROSOFT_TENANT_ID || 'common').trim(),
    };
  }
  return {
    clientId: String(env.ZOHO_CLIENT_ID || '').trim(),
    clientSecret: String(env.ZOHO_CLIENT_SECRET || '').trim(),
    redirectUri: String(env.ZOHO_REDIRECT_URI || `${baseUrl}/api/mail/oauth/callback/zoho`).trim(),
    zohoRegion: String(env.ZOHO_REGION || 'com').trim(),
  };
}

// =========================================================================
// OAUTH INIT & SINGLE-USE CALLBACK FLOW (Anti-account-linking-attack!)
// =========================================================================

export async function initiateMailOAuthConnection(params: {
  ownerUid: string;
  orgId: string;
  provider: string;
  loginHint?: string;
  includeCalendar?: boolean;
  includeContacts?: boolean;
  sharedMailbox?: boolean;
  zohoRegion?: string;
  env?: NodeJS.ProcessEnv;
  repo?: MailRepository;
}): Promise<
  | { ok: true; authUrl: string; state: string; attemptId: string; redirectUri: string; expiresAtMs: number }
  | { ok: false; code: string; error: string; status: number }
> {
  const env = params.env ?? process.env;
  const family = resolveOAuthFamily(params.provider);
  if (!family) return { ok: false, code: 'UNSUPPORTED_OAUTH_PROVIDER', error: `Unsupported OAuth provider: ${params.provider}`, status: 400 };

  const creds = getOAuthCredentials(family, env);
  if (!creds.clientId || !creds.clientSecret) {
    return { ok: false, code: 'PROVIDER_NOT_CONFIGURED', error: `OAuth provider "${params.provider}" is missing client credentials on server.`, status: 503 };
  }

  const keyRing = loadMailEncryptionKeyRing(env);
  if (!keyRing.ok) {
    return { ok: false, code: 'ENCRYPTION_NOT_CONFIGURED', error: keyRing.error, status: 503 };
  }

  let repo = params.repo;
  if (!repo) {
    const resolved = resolveMailRepository(env);
    if (!resolved.ok) return { ok: false, code: 'DURABLE_DB_REQUIRED', error: resolved.error, status: 503 };
    repo = resolved.repo;
  }

  const pkce = generateOAuthPkcePair();
  const stateHash = hashOAuthState(pkce.state);
  const encVerifier = encryptMailSecretV2(
    pkce.codeVerifier,
    { ownerUid: params.ownerUid, orgId: params.orgId, accountId: pkce.attemptId, provider: family },
    keyRing.ring,
  );
  if (!encVerifier.ok) return { ok: false, code: 'ENCRYPT_FAILED', error: encVerifier.error, status: 500 };

  await repo.saveOAuthState({
    stateHash,
    ownerUid: params.ownerUid,
    orgId: params.orgId,
    provider: params.provider,
    attemptId: pkce.attemptId,
    codeVerifierCiphertext: encVerifier.ciphertext,
    redirectUri: creds.redirectUri,
    includeCalendar: Boolean(params.includeCalendar),
    includeContacts: Boolean(params.includeContacts),
    accountHintEmail: params.loginHint,
    consumed: false,
    createdAtMs: Date.now(),
    expiresAtMs: pkce.expiresAtMs,
  });

  const authUrl = buildOAuthAuthorizationUrl({
    family,
    clientId: creds.clientId,
    redirectUri: creds.redirectUri,
    state: pkce.state,
    codeChallenge: pkce.codeChallenge,
    loginHint: params.loginHint,
    tenantId: family === 'microsoft' ? creds.tenantId : undefined,
    zohoRegion: family === 'zoho' ? (params.zohoRegion || creds.zohoRegion) : undefined,
    includeCalendar: params.includeCalendar,
    includeContacts: params.includeContacts,
    sharedMailbox: params.sharedMailbox,
  });

  return { ok: true, authUrl, state: pkce.state, attemptId: pkce.attemptId, redirectUri: creds.redirectUri, expiresAtMs: pkce.expiresAtMs };
}

export async function completeMailOAuthCallback(params: {
  family: OAuthProviderFamily;
  code: string;
  state: string;
  expectedOwnerUid?: string; // optional extra binding check when session cookie/header present
  env?: NodeJS.ProcessEnv;
  repo?: MailRepository;
  fetchImpl?: typeof fetch;
}): Promise<
  | { ok: true; account: StoredMailAccount; reusedExistingAccount: boolean; grantedScopes: string[] }
  | { ok: false; code: string; error: string; status: number }
> {
  const env = params.env ?? process.env;
  if (!params.code || !params.state) {
    return { ok: false, code: 'MISSING_OAUTH_PARAMS', error: 'Missing authorization code or state.', status: 400 };
  }

  let repo = params.repo;
  if (!repo) {
    const resolved = resolveMailRepository(env);
    if (!resolved.ok) return { ok: false, code: 'DURABLE_DB_REQUIRED', error: resolved.error, status: 503 };
    repo = resolved.repo;
  }

  const keyRing = loadMailEncryptionKeyRing(env);
  if (!keyRing.ok) return { ok: false, code: 'ENCRYPTION_NOT_CONFIGURED', error: keyRing.error, status: 503 };

  // Atomically consume single-use state (prevents replay & double linking!)
  const consumed = await repo.consumeOAuthStateAtomic(hashOAuthState(params.state));
  if (!consumed) {
    return { ok: false, code: 'INVALID_OR_REPLAYED_STATE', error: 'OAuth state invalid, expired, or already used.', status: 403 };
  }

  if (resolveOAuthFamily(consumed.provider) !== params.family) {
    return { ok: false, code: 'PROVIDER_STATE_MISMATCH', error: 'OAuth callback provider does not match initiation state.', status: 403 };
  }

  if (params.expectedOwnerUid && consumed.ownerUid !== params.expectedOwnerUid) {
    return { ok: false, code: 'USER_STATE_BINDING_MISMATCH', error: 'OAuth state belongs to a different user session.', status: 403 };
  }

  const decVerifier = decryptMailSecretV2(
    consumed.codeVerifierCiphertext,
    { ownerUid: consumed.ownerUid, orgId: consumed.orgId, accountId: consumed.attemptId, provider: params.family },
    keyRing.ring,
  );
  if (!decVerifier.ok) {
    return { ok: false, code: 'PKCE_VERIFIER_CORRUPT', error: decVerifier.error, status: 500 };
  }

  const creds = getOAuthCredentials(params.family, env);
  const exchanged = await exchangeOAuthCodeForTokens({
    family: params.family,
    code: params.code,
    codeVerifier: decVerifier.plain,
    clientId: creds.clientId,
    clientSecret: creds.clientSecret,
    redirectUri: consumed.redirectUri,
    tenantId: params.family === 'microsoft' ? creds.tenantId : undefined,
    zohoRegion: params.family === 'zoho' ? creds.zohoRegion : undefined,
    fetchImpl: params.fetchImpl,
  });
  if (!exchanged.ok) {
    return { ok: false, code: 'TOKEN_EXCHANGE_FAILED', error: exchanged.error, status: 502 };
  }

  // Verify real mailbox identity from provider profile API
  let externalEmail = '';
  let displayName = '';
  let externalAccountId = '';
  let syncCursor: string | undefined;

  if (params.family === 'google') {
    const gmail = new GmailRestClient(exchanged.tokens.accessToken, params.fetchImpl);
    const prof = await gmail.getProfile();
    if (!prof.ok || !prof.email) return { ok: false, code: 'IDENTITY_VERIFICATION_FAILED', error: prof.ok ? 'EMPTY_EMAIL' : prof.error, status: 502 };
    externalEmail = prof.email;
    displayName = prof.email;
    externalAccountId = prof.email;
    syncCursor = prof.historyId;
  } else if (params.family === 'microsoft') {
    const ms = new MicrosoftGraphMailClient(exchanged.tokens.accessToken, undefined, params.fetchImpl);
    const prof = await ms.getProfile();
    if (!prof.ok || !prof.email) return { ok: false, code: 'IDENTITY_VERIFICATION_FAILED', error: prof.ok ? 'EMPTY_EMAIL' : prof.error, status: 502 };
    externalEmail = prof.email;
    displayName = prof.displayName || prof.email;
    externalAccountId = prof.id;
  } else {
    const zoho = new ZohoMailRestClient(exchanged.tokens.accessToken, creds.zohoRegion, params.fetchImpl);
    const acc = await zoho.getAccounts();
    if (!acc.ok) return { ok: false, code: 'IDENTITY_VERIFICATION_FAILED', error: acc.error, status: 502 };
    externalEmail = acc.email;
    displayName = acc.email;
    externalAccountId = acc.accountId;
  }

  // Multi-account safe: reuse account ID ONLY if same owner + same provider + same email!
  const userAccounts = await repo.listAccountsForUser(consumed.ownerUid);
  const existing = userAccounts.find(
    (a) => a.provider === consumed.provider && a.email.toLowerCase() === externalEmail.toLowerCase(),
  );
  const maxQuota = Math.max(1, Number(env.MAIL_ACCOUNT_QUOTA_PER_USER || DEFAULT_ACCOUNT_QUOTA_PER_USER));
  if (!existing && userAccounts.length >= maxQuota) {
    return { ok: false, code: 'ACCOUNT_QUOTA_EXCEEDED', error: `Account quota reached (${maxQuota}).`, status: 403 };
  }

  const accountId = existing?.id || `macc_${crypto.createHash('sha256').update(`${consumed.ownerUid}:${consumed.provider}:${externalEmail}`).digest('hex').slice(0, 16)}`;
  const secretCtx: MailSecretContext = { ownerUid: consumed.ownerUid, orgId: consumed.orgId, accountId, provider: consumed.provider };

  const encAccess = encryptMailSecretV2(exchanged.tokens.accessToken, secretCtx, keyRing.ring);
  if (!encAccess.ok) return { ok: false, code: 'ENCRYPT_FAILED', error: encAccess.error, status: 500 };

  let refreshCipher: string | undefined;
  if (exchanged.tokens.refreshToken) {
    const encRef = encryptMailSecretV2(exchanged.tokens.refreshToken, secretCtx, keyRing.ring);
    if (!encRef.ok) return { ok: false, code: 'ENCRYPT_FAILED', error: encRef.error, status: 500 };
    refreshCipher = encRef.ciphertext;
  }

  const grantedScopes = exchanged.tokens.scope.split(/[\s,]+/).filter(Boolean);
  const now = Date.now();
  const providerCfg: StoredMailProviderConfig = {
    accountId,
    ownerUid: consumed.ownerUid,
    orgId: consumed.orgId,
    provider: consumed.provider,
    authMethod: 'oauth2_pkce',
    externalEmail,
    externalAccountId,
    grantedScopes,
    accessTokenCiphertext: encAccess.ciphertext,
    refreshTokenCiphertext: refreshCipher,
    tokenExpiresAtMs: now + exchanged.tokens.expiresInSec * 1000,
    keyVersion: encAccess.keyId,
    microsoftTenantId: params.family === 'microsoft' ? creds.tenantId : undefined,
    zohoRegion: params.family === 'zoho' ? creds.zohoRegion : undefined,
    updatedAtMs: now,
  };
  await repo.saveProviderConfig(providerCfg);

  const account: StoredMailAccount = {
    id: accountId,
    ownerUid: consumed.ownerUid,
    orgId: consumed.orgId,
    groupId: existing?.groupId || 'default',
    displayName: existing?.displayName || displayName,
    email: externalEmail,
    provider: consumed.provider,
    authMethod: 'oauth2_pkce',
    color: existing?.color || (params.family === 'google' ? '#ea4335' : params.family === 'microsoft' ? '#0078d4' : '#e42527'),
    order: existing?.order ?? userAccounts.length,
    status: 'connected',
    syncCursor: existing?.syncCursor || syncCursor,
    syncStrategy: params.family === 'google' ? 'gmail_history_id' : params.family === 'microsoft' ? 'ms_graph_delta' : 'zoho_cursor',
    retentionPolicy: existing?.retentionPolicy || 'recent_90d',
    syncFolders: existing?.syncFolders || ['inbox', 'sent'],
    errorCount: 0,
    unreadCount: existing?.unreadCount || 0,
    connectionTestStatus: 'PASSED',
    connectionTestAtMs: now,
    storageUsedMb: existing?.storageUsedMb || 0,
    storageLimitMb: existing?.storageLimitMb || 15_360,
    createdAtMs: existing?.createdAtMs || now,
    updatedAtMs: now,
  };
  await repo.saveAccount(account);
  await repo.appendAudit({
    logId: `maud_${now}_${crypto.randomBytes(4).toString('hex')}`,
    ownerUid: consumed.ownerUid,
    orgId: consumed.orgId,
    accountId,
    action: existing ? 'OAUTH_REAUTHORIZED' : 'OAUTH_ACCOUNT_CONNECTED',
    target: redactSensitiveMailText(externalEmail),
    severity: 'info',
    detail: `Connected ${consumed.provider} with ${grantedScopes.length} granted scopes (key=${encAccess.keyId}).`,
    atMs: now,
  });

  return { ok: true, account, reusedExistingAccount: Boolean(existing), grantedScopes };
}

// =========================================================================
// ACCESS TOKEN AUTO-REFRESH & DISCONNECT (Never deletes provider mail!)
// =========================================================================

export async function getValidProviderAccessToken(params: {
  accountId: string;
  repo: MailRepository;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: true; accessToken: string; config: StoredMailProviderConfig } | { ok: false; error: string }> {
  const env = params.env ?? process.env;
  const cfg = await params.repo.getProviderConfig(params.accountId);
  if (!cfg) return { ok: false, error: 'PROVIDER_CONFIG_NOT_FOUND' };
  const family = resolveOAuthFamily(cfg.provider);
  if (!family) return { ok: false, error: 'NOT_AN_OAUTH_ACCOUNT' };

  const keyRing = loadMailEncryptionKeyRing(env);
  if (!keyRing.ok) return { ok: false, error: keyRing.error };

  const ctx: MailSecretContext = { ownerUid: cfg.ownerUid, orgId: cfg.orgId, accountId: cfg.accountId, provider: cfg.provider };
  if (cfg.accessTokenCiphertext && (cfg.tokenExpiresAtMs ?? 0) > Date.now() + 90_000) {
    const dec = decryptMailSecretV2(cfg.accessTokenCiphertext, ctx, keyRing.ring);
    if (dec.ok) return { ok: true, accessToken: dec.plain, config: cfg };
  }

  if (!cfg.refreshTokenCiphertext) return { ok: false, error: 'REFRESH_TOKEN_MISSING_REAUTH_REQUIRED' };
  const decRef = decryptMailSecretV2(cfg.refreshTokenCiphertext, ctx, keyRing.ring);
  if (!decRef.ok) return { ok: false, error: decRef.error };

  const creds = getOAuthCredentials(family, env);
  const refreshed = await refreshProviderOAuthToken({
    family,
    refreshToken: decRef.plain,
    clientId: creds.clientId,
    clientSecret: creds.clientSecret,
    tenantId: cfg.microsoftTenantId || creds.tenantId,
    zohoRegion: cfg.zohoRegion || creds.zohoRegion,
    fetchImpl: params.fetchImpl,
  });
  if (!refreshed.ok) return { ok: false, error: refreshed.error };

  const encAccess = encryptMailSecretV2(refreshed.tokens.accessToken, ctx, keyRing.ring);
  if (!encAccess.ok) return { ok: false, error: encAccess.error };
  const encRef = refreshed.tokens.refreshToken
    ? encryptMailSecretV2(refreshed.tokens.refreshToken, ctx, keyRing.ring)
    : null;

  const updated: StoredMailProviderConfig = {
    ...cfg,
    accessTokenCiphertext: encAccess.ciphertext,
    refreshTokenCiphertext: encRef?.ok ? encRef.ciphertext : cfg.refreshTokenCiphertext,
    tokenExpiresAtMs: Date.now() + refreshed.tokens.expiresInSec * 1000,
    keyVersion: encAccess.keyId,
    updatedAtMs: Date.now(),
  };
  await params.repo.saveProviderConfig(updated);
  return { ok: true, accessToken: refreshed.tokens.accessToken, config: updated };
}

export async function disconnectMailAccountSafely(params: {
  ownerUid: string;
  accountId: string;
  action: 'disconnect_only' | 'disconnect_and_clear_cache' | 'revoke_and_clear_cache';
  repo: MailRepository;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; revokedAtProvider: boolean; clearedCachedMessages: number; providerMailboxTouched: false; error?: string }> {
  const account = await params.repo.getAccount(params.accountId);
  if (!account || account.ownerUid !== params.ownerUid) {
    return { ok: false, revokedAtProvider: false, clearedCachedMessages: 0, providerMailboxTouched: false, error: 'ACCOUNT_NOT_FOUND_OR_FORBIDDEN' };
  }

  let revokedAtProvider = false;
  if (params.action === 'revoke_and_clear_cache') {
    const cfg = await params.repo.getProviderConfig(params.accountId);
    const keyRing = loadMailEncryptionKeyRing(params.env ?? process.env);
    const family = cfg ? resolveOAuthFamily(cfg.provider) : null;
    if (cfg && family && keyRing.ok && (cfg.refreshTokenCiphertext || cfg.accessTokenCiphertext)) {
      const ctx: MailSecretContext = { ownerUid: cfg.ownerUid, orgId: cfg.orgId, accountId: cfg.accountId, provider: cfg.provider };
      const raw = cfg.refreshTokenCiphertext || cfg.accessTokenCiphertext!;
      const dec = decryptMailSecretV2(raw, ctx, keyRing.ring);
      if (dec.ok) {
        const rev = await revokeProviderOAuthToken({ family, token: dec.plain, zohoRegion: cfg.zohoRegion, fetchImpl: params.fetchImpl });
        revokedAtProvider = rev.ok;
      }
    }
    await params.repo.deleteProviderConfig(params.accountId);
  }

  let clearedCachedMessages = 0;
  if (params.action !== 'disconnect_only') {
    clearedCachedMessages = await params.repo.deleteMessagesForAccount(params.accountId);
    await params.repo.deleteFoldersForAccount(params.accountId);
  }

  await params.repo.saveAccount({ ...account, status: 'disconnected', updatedAtMs: Date.now() });
  await params.repo.appendAudit({
    logId: `maud_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    ownerUid: params.ownerUid,
    orgId: account.orgId,
    accountId: account.id,
    action: `ACCOUNT_${params.action.toUpperCase()}`,
    target: redactSensitiveMailText(account.email),
    severity: 'security',
    detail: `Revoked=${revokedAtProvider}, clearedCache=${clearedCachedMessages}, providerMailboxDeleted=false`,
    atMs: Date.now(),
  });

  // Safety guarantee: NEVER delete provider mailbox messages implicitly!
  return { ok: true, revokedAtProvider, clearedCachedMessages, providerMailboxTouched: false };
}

// =========================================================================
// DURABLE SYNC JOB EXECUTION (Replaces in-memory Map!)
// =========================================================================

export async function runBoundedSyncJob(params: {
  accountId: string;
  idempotencyKey: string;
  mode: 'demo' | 'production';
  ownerUid?: string;
  orgId?: string;
  provider?: string;
  repo?: MailRepository;
}): Promise<{ ok: boolean; status: 'completed' | 'locked' | 'requires_config' | 'queued'; jobId?: string; fetchedCount: number; dedupedCount: number; cursor?: string; note: string }> {
  const now = Date.now();
  const repoResult = params.repo ? { ok: true as const, repo: params.repo } : resolveMailRepository(process.env);

  if (params.mode === 'demo' && (!repoResult.ok || repoResult.repo.kind === 'memory_demo_only')) {
    const repo = repoResult.ok ? repoResult.repo : demoOnlySyncRepo;
    if (repo) {
      const { job, reused } = await repo.enqueueSyncJobIdempotent({
        jobId: `sync_${now}_${crypto.randomBytes(3).toString('hex')}`,
        accountId: params.accountId,
        ownerUid: params.ownerUid || 'demo_user_owner',
        orgId: params.orgId || 'demo',
        provider: params.provider || 'demo',
        idempotencyKey: params.idempotencyKey,
        mode: 'manual',
        status: 'COMPLETED',
        attempts: 1,
        maxAttempts: 3,
        nextRunAtMs: now,
        fetchedCount: 0,
        dedupedCount: 1,
        cursorAfter: `demo_cursor_${params.accountId}_${now}`,
        createdAtMs: now,
        updatedAtMs: now,
        finishedAtMs: now,
      });
      if (reused) {
        return { ok: false, status: 'locked', jobId: job.jobId, fetchedCount: 0, dedupedCount: 0, note: 'Duplicate sync job prevented by durable idempotency key.' };
      }
      return { ok: true, status: 'completed', jobId: job.jobId, fetchedCount: 0, dedupedCount: 1, cursor: job.cursorAfter, note: 'Isolated demo sync completed (bounded job, no external network call).' };
    }
  }

  if (!repoResult.ok) {
    return {
      ok: false,
      status: 'requires_config',
      fetchedCount: 0,
      dedupedCount: 0,
      note: 'Production durable sync queue requires Firestore server credentials (FIREBASE_PROJECT_ID + service account).',
    };
  }

  const { job, reused } = await repoResult.repo.enqueueSyncJobIdempotent({
    jobId: `sync_${now}_${crypto.randomBytes(3).toString('hex')}`,
    accountId: params.accountId,
    ownerUid: params.ownerUid || 'unknown',
    orgId: params.orgId || 'unknown',
    provider: params.provider || 'gmail',
    idempotencyKey: params.idempotencyKey,
    mode: 'manual',
    status: 'QUEUED',
    attempts: 0,
    maxAttempts: 5,
    nextRunAtMs: now,
    fetchedCount: 0,
    dedupedCount: 0,
    createdAtMs: now,
    updatedAtMs: now,
  });
  if (reused && (job.status === 'QUEUED' || job.status === 'RUNNING')) {
    return { ok: false, status: 'locked', jobId: job.jobId, fetchedCount: 0, dedupedCount: 0, note: 'Duplicate sync job prevented by durable queue lock.' };
  }
  return { ok: true, status: 'queued', jobId: job.jobId, fetchedCount: 0, dedupedCount: 0, note: 'Sync job durably queued for background worker execution.' };
}

export async function processClaimedSyncJob(
  job: DurableSyncJob,
  repo: MailRepository,
  options: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch } = {},
): Promise<{ status: DurableSyncJob['status']; fetched: number; deduped: number; error?: string }> {
  const now = Date.now();
  const account = await repo.getAccount(job.accountId);
  if (!account || account.status === 'disconnected' || account.status === 'paused') {
    await repo.updateSyncJob({ ...job, status: 'CANCELLED', lastError: 'ACCOUNT_PAUSED_OR_MISSING', updatedAtMs: now, finishedAtMs: now });
    return { status: 'CANCELLED', fetched: 0, deduped: 0 };
  }

  const tok = await getValidProviderAccessToken({ accountId: account.id, repo, env: options.env, fetchImpl: options.fetchImpl });
  if (!tok.ok) {
    const isDead = job.attempts >= job.maxAttempts || tok.error.includes('REAUTH');
    const nextStatus: DurableSyncJob['status'] = isDead ? 'DEAD_LETTER' : 'RETRY_WAIT';
    const backoffMs = Math.min(MAX_RETRY_BACKOFF_MS, 5_000 * 2 ** Math.max(0, job.attempts - 1));
    await repo.updateSyncJob({
      ...job,
      status: nextStatus,
      lastError: tok.error,
      nextRunAtMs: now + backoffMs,
      leaseOwner: undefined,
      leaseExpiresAtMs: undefined,
      updatedAtMs: now,
    });
    if (tok.error.includes('REAUTH')) {
      await repo.saveAccount({ ...account, status: 'needs_reconnect', lastError: tok.error, errorCount: account.errorCount + 1, updatedAtMs: now });
    }
    return { status: nextStatus, fetched: 0, deduped: 0, error: tok.error };
  }

  let syncRes: ProviderSyncOutcome;
  const family = resolveOAuthFamily(account.provider);
  if (family === 'google') {
    const client = new GmailRestClient(tok.accessToken, options.fetchImpl);
    syncRes = await client.syncIncremental(account.syncCursor);
  } else if (family === 'microsoft') {
    const client = new MicrosoftGraphMailClient(tok.accessToken, tok.config.sharedMailboxEmail, options.fetchImpl);
    syncRes = await client.syncDelta(account.syncCursor);
  } else if (family === 'zoho') {
    const client = new ZohoMailRestClient(tok.accessToken, tok.config.zohoRegion, options.fetchImpl);
    const startNum = Number((account.syncCursor || 'start:1').replace('start:', '')) || 1;
    syncRes = await client.listMessagesPaginated(tok.config.externalAccountId || '', startNum, 25);
  } else {
    syncRes = { ok: false, messages: [], error: 'IMAP_WORKER_SYNC_NOT_TRIGGERED' };
  }

  if (!syncRes.ok) {
    const dead = job.attempts >= job.maxAttempts;
    const nextStatus: DurableSyncJob['status'] = dead ? 'DEAD_LETTER' : 'RETRY_WAIT';
    const backoffMs = Math.min(MAX_RETRY_BACKOFF_MS, 5_000 * 2 ** Math.max(0, job.attempts - 1));
    await repo.updateSyncJob({
      ...job,
      status: nextStatus,
      lastError: syncRes.error,
      nextRunAtMs: now + backoffMs,
      leaseOwner: undefined,
      leaseExpiresAtMs: undefined,
      updatedAtMs: now,
    });
    await repo.saveAccount({ ...account, status: 'error', lastError: syncRes.error, errorCount: account.errorCount + 1, updatedAtMs: now });
    return { status: nextStatus, fetched: 0, deduped: 0, error: syncRes.error };
  }

  const retentionMs =
    account.retentionPolicy === 'recent_30d' ? 30 * 86_400_000
      : account.retentionPolicy === 'recent_90d' ? 90 * 86_400_000
        : undefined;

  const docs: StoredMailMessageMeta[] = syncRes.messages.map((m) => ({
    id: `${account.id}__${m.providerMessageId}`.replace(/[^a-zA-Z0-9_.-]/g, '_'),
    providerMessageId: m.providerMessageId,
    threadId: m.threadId,
    accountId: account.id,
    ownerUid: account.ownerUid,
    orgId: account.orgId,
    folder: m.folder,
    labels: m.labels,
    fromEmail: m.fromEmail,
    fromName: m.fromName,
    toEmails: m.toEmails,
    subject: m.subject,
    snippet: m.snippet,
    hasAttachments: m.hasAttachments,
    read: m.read,
    starred: m.starred,
    flagged: m.flagged,
    receivedAtMs: m.receivedAtMs,
    sentAtMs: m.receivedAtMs,
    sizeBytes: m.sizeBytes,
    retentionExpiresAtMs: retentionMs ? m.receivedAtMs + retentionMs : undefined,
    updatedAtMs: now,
  }));

  const upserted = await repo.upsertMessages(docs);
  await repo.saveAccount({
    ...account,
    status: 'connected',
    syncCursor: syncRes.newCursor || account.syncCursor,
    lastSyncAtMs: now,
    lastError: undefined,
    errorCount: 0,
    connectionTestStatus: 'PRODUCTION_VERIFIED',
    updatedAtMs: now,
  });
  await repo.updateSyncJob({
    ...job,
    status: 'COMPLETED',
    fetchedCount: upserted.inserted,
    dedupedCount: upserted.deduped,
    cursorBefore: account.syncCursor,
    cursorAfter: syncRes.newCursor,
    leaseOwner: undefined,
    leaseExpiresAtMs: undefined,
    updatedAtMs: now,
    finishedAtMs: now,
  });
  return { status: 'COMPLETED', fetched: upserted.inserted, deduped: upserted.deduped };
}

// =========================================================================
// DURABLE EMAIL DELIVERY ENGINE (Never blindly retries ambiguous sends!)
// =========================================================================

export async function executeSendJobSafely(
  job: DurableSendJob,
  repo: MailRepository,
  options: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch; allowExternalSend?: boolean } = {},
): Promise<DurableSendJob> {
  const env = options.env ?? process.env;
  const now = Date.now();
  // Guard: never send live external email unless explicitly enabled
  if (env.MAIL_SEND_ENABLED !== 'true' && !options.allowExternalSend) {
    const blocked: DurableSendJob = {
      ...job,
      status: 'FAILED',
      lastError: 'MAIL_SEND_DISABLED_BY_OWNER_LOCK',
      updatedAtMs: now,
    };
    await repo.updateSendJob(blocked);
    return blocked;
  }

  const account = await repo.getAccount(job.accountId);
  if (!account || account.ownerUid !== job.ownerUid) {
    const failed: DurableSendJob = { ...job, status: 'FAILED', lastError: 'SENDER_ACCOUNT_NOT_OWNED', updatedAtMs: now };
    await repo.updateSendJob(failed);
    return failed;
  }

  await repo.updateSendJob({ ...job, status: 'SENDING', attempts: job.attempts + 1, updatedAtMs: now });

  const family = resolveOAuthFamily(account.provider);
  let outcome: { ok: boolean; status: 'ACCEPTED' | 'DELIVERY_UNKNOWN' | 'FAILED'; providerMessageId?: string; error?: string };

  if (family) {
    const tok = await getValidProviderAccessToken({ accountId: account.id, repo, env, fetchImpl: options.fetchImpl });
    if (!tok.ok) {
      outcome = { ok: false, status: 'FAILED', error: tok.error };
    } else if (family === 'google') {
      const client = new GmailRestClient(tok.accessToken, options.fetchImpl);
      outcome = await client.sendMessage({
        from: { name: account.displayName, email: account.email },
        to: job.to, cc: job.cc, bcc: job.bcc,
        subject: job.subject, bodyText: job.bodyText, bodyHtml: job.bodyHtml,
        inReplyTo: job.inReplyTo, references: job.references,
        attachments: job.attachmentRefs.filter((a) => a.base64Data).map((a) => ({ filename: a.filename, mimeType: a.mimeType, base64Data: a.base64Data! })),
      });
    } else if (family === 'microsoft') {
      const client = new MicrosoftGraphMailClient(tok.accessToken, tok.config.sharedMailboxEmail, options.fetchImpl);
      outcome = await client.sendMessage({
        to: job.to, cc: job.cc, bcc: job.bcc,
        subject: job.subject, bodyText: job.bodyText, bodyHtml: job.bodyHtml,
        attachments: job.attachmentRefs.filter((a) => a.base64Data).map((a) => ({ filename: a.filename, mimeType: a.mimeType, base64Data: a.base64Data! })),
      });
    } else {
      const client = new ZohoMailRestClient(tok.accessToken, tok.config.zohoRegion, options.fetchImpl);
      outcome = await client.sendMessage(tok.config.externalAccountId || '', {
        from: account.email, to: job.to, cc: job.cc,
        subject: job.subject, bodyText: job.bodyText, bodyHtml: job.bodyHtml,
      });
    }
  } else {
    // Generic IMAP/SMTP
    const cfg = await repo.getProviderConfig(account.id);
    const keyRing = loadMailEncryptionKeyRing(env);
    if (!cfg || !cfg.passwordCiphertext || !cfg.smtpHost || !keyRing.ok) {
      outcome = { ok: false, status: 'FAILED', error: 'SMTP_CONFIG_OR_KEY_MISSING' };
    } else {
      const dec = decryptMailSecretV2(cfg.passwordCiphertext, { ownerUid: cfg.ownerUid, orgId: cfg.orgId, accountId: cfg.accountId, provider: cfg.provider }, keyRing.ring);
      if (!dec.ok) {
        outcome = { ok: false, status: 'FAILED', error: dec.error };
      } else {
        const mime = buildMimeMessage({
          from: { name: account.displayName, email: account.email },
          to: job.to, cc: job.cc, bcc: job.bcc,
          subject: job.subject, bodyText: job.bodyText, bodyHtml: job.bodyHtml,
          messageId: job.clientMessageId, inReplyTo: job.inReplyTo, references: job.references,
        });
        const smtpRes = await testAndSendViaSmtp(
          { smtpHost: cfg.smtpHost, smtpPort: cfg.smtpPort || 465, username: account.email, password: dec.plain },
          { from: account.email, recipients: [...job.to, ...job.cc, ...job.bcc], rawMime: mime.rawMime },
        );
        if (smtpRes.ok && smtpRes.accepted) {
          // Best-effort Sent folder reconciliation when IMAP host configured
          if (cfg.imapHost) {
            await appendSentMessageToImap(
              { imapHost: cfg.imapHost, imapPort: cfg.imapPort || 993, username: account.email, password: dec.plain },
              'Sent',
              mime.rawMime,
            ).catch(() => {});
          }
          outcome = { ok: true, status: 'ACCEPTED', providerMessageId: mime.messageId };
        } else if (smtpRes.ambiguous) {
          // Ambiguous after DATA started -> NEVER blindly retry!
          outcome = { ok: false, status: 'DELIVERY_UNKNOWN', error: smtpRes.error || 'AMBIGUOUS_AFTER_DATA' };
        } else {
          outcome = { ok: false, status: 'FAILED', error: smtpRes.error };
        }
      }
    }
  }

  const finalJob: DurableSendJob = {
    ...job,
    status: outcome.status,
    attempts: job.attempts + 1,
    providerMessageId: outcome.providerMessageId,
    acceptedAtMs: outcome.status === 'ACCEPTED' ? Date.now() : undefined,
    ambiguousReason: outcome.status === 'DELIVERY_UNKNOWN' ? outcome.error : undefined,
    lastError: outcome.status === 'ACCEPTED' ? undefined : outcome.error,
    updatedAtMs: Date.now(),
  };
  await repo.updateSendJob(finalJob);
  return finalJob;
}

// =========================================================================
// SETUP CENTER, DISCOVERY, CALENDAR/CONTACTS SYNC & HYBRID SEARCH
// =========================================================================

export type SetupReadinessBadge =
  | 'NOT CONFIGURED'
  | 'CONFIGURED'
  | 'CONNECTION TEST PASSED'
  | 'CONNECTION TEST FAILED'
  | 'PRODUCTION VERIFIED';

export interface SetupCenterEntry {
  id: string;
  label: string;
  status: SetupReadinessBadge;
  requiredEnvVars: string[];
  callbackUrl?: string;
  noteVi: string;
  noteEn: string;
}

export function getMailSetupCenterStatus(env: NodeJS.ProcessEnv = process.env): SetupCenterEntry[] {
  const has = (k: string) => Boolean(String(env[k] || '').trim());
  const baseUrl = String(env.APP_BASE_URL || 'https://www.vinaoffice.asia').replace(/\/+$/, '');
  const encOk = loadMailEncryptionKeyRing(env).ok;
  const dbOk = has('FIREBASE_PROJECT_ID') && (has('FIREBASE_SERVICE_ACCOUNT_KEY') || has('FIREBASE_STORAGE_SERVICE_ACCOUNT') || has('FIRESTORE_REST_ACCESS_TOKEN'));
  const badge = (cfg: boolean): SetupReadinessBadge => (cfg ? 'CONFIGURED' : 'NOT CONFIGURED');

  return [
    { id: 'google_oauth', label: 'Google OAuth 2.0', status: badge(has('GOOGLE_CLIENT_ID') && has('GOOGLE_CLIENT_SECRET')), requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'], callbackUrl: String(env.GOOGLE_REDIRECT_URI || `${baseUrl}/api/mail/oauth/callback/google`), noteVi: 'Env đủ KHÔNG đồng nghĩa đã xác minh — cần chạy test OAuth thật.', noteEn: 'Env vars alone do NOT verify live OAuth connectivity.' },
    { id: 'gmail_api', label: 'Gmail API', status: badge(has('GOOGLE_CLIENT_ID') && has('GOOGLE_CLIENT_SECRET')), requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], noteVi: 'Dùng History ID incremental sync + phục hồi 404.', noteEn: 'Uses History ID sync with 404 cursor recovery.' },
    { id: 'microsoft_oauth', label: 'Microsoft OAuth (Entra ID)', status: badge(has('MICROSOFT_CLIENT_ID') && has('MICROSOFT_CLIENT_SECRET')), requiredEnvVars: ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET', 'MICROSOFT_TENANT_ID', 'MICROSOFT_REDIRECT_URI'], callbackUrl: String(env.MICROSOFT_REDIRECT_URI || `${baseUrl}/api/mail/oauth/callback/microsoft`), noteVi: 'Hỗ trợ Outlook, Hotmail, M365 & Exchange Online.', noteEn: 'Supports Outlook, Hotmail, M365 & Exchange Online.' },
    { id: 'microsoft_graph', label: 'Microsoft Graph Mail', status: badge(has('MICROSOFT_CLIENT_ID') && has('MICROSOFT_CLIENT_SECRET')), requiredEnvVars: ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET'], noteVi: 'Delta links + Shared Mailbox theo quyền ủy quyền.', noteEn: 'Delta links + delegated Shared Mailboxes.' },
    { id: 'imap_smtp', label: 'Generic IMAP / SMTP (TLS)', status: badge(encOk), requiredEnvVars: ['MAIL_TOKEN_ENCRYPTION_KEY'], noteVi: 'Xác thực chứng chỉ TLS + chặn SSRF/DNS rebinding; cần worker riêng khi đồng bộ liên tục.', noteEn: 'TLS cert validation + SSRF/DNS pinning; use worker for continuous sync.' },
    { id: 'zoho', label: 'Zoho Mail API', status: badge(has('ZOHO_CLIENT_ID') && has('ZOHO_CLIENT_SECRET')), requiredEnvVars: ['ZOHO_CLIENT_ID', 'ZOHO_CLIENT_SECRET', 'ZOHO_REDIRECT_URI'], callbackUrl: String(env.ZOHO_REDIRECT_URI || `${baseUrl}/api/mail/oauth/callback/zoho`), noteVi: 'OAuth2 theo vùng dữ liệu Zoho.', noteEn: 'Regional Zoho OAuth2.' },
    { id: 'firebase', label: 'Firebase / Durable Queue', status: badge(dbOk), requiredEnvVars: ['FIREBASE_PROJECT_ID', 'FIREBASE_SERVICE_ACCOUNT_KEY'], noteVi: 'Lưu OAuth state, mailAccounts, syncJobs, sendJobs bền vững.', noteEn: 'Persists OAuth state, accounts, syncJobs & sendJobs durably.' },
    { id: 'encryption', label: 'AES-256-GCM Encryption Ring', status: badge(encOk), requiredEnvVars: ['MAIL_TOKEN_ENCRYPTION_KEY'], noteVi: 'Yêu cầu khóa >= 32 bytes; hỗ trợ xoay vòng MAIL_TOKEN_ENCRYPTION_KEYS.', noteEn: 'Requires >= 32-byte key; supports MAIL_TOKEN_ENCRYPTION_KEYS rotation.' },
    { id: 'worker', label: 'Background Mail Worker', status: badge(has('MAIL_WORKER_SECRET')), requiredEnvVars: ['MAIL_WORKER_SECRET'], noteVi: 'Container Node.js độc lập (worker/mailWorker.ts + Dockerfile).', noteEn: 'Standalone Node.js worker (worker/mailWorker.ts + Dockerfile).' },
    { id: 'scheduler', label: 'Sync Scheduler (Cron)', status: badge(has('CRON_SECRET')), requiredEnvVars: ['CRON_SECRET'], noteVi: 'Kích hoạt /api/mail/jobs/run có giới hạn.', noteEn: 'Triggers bounded /api/mail/jobs/run.' },
    { id: 'webhooks', label: 'Push Webhooks', status: badge(has('MAIL_WEBHOOK_SECRET')), requiredEnvVars: ['MAIL_WEBHOOK_SECRET'], noteVi: 'Tùy chọn cho Pub/Sub Gmail & Graph Subscriptions.', noteEn: 'Optional for Gmail Pub/Sub & Graph Subscriptions.' },
    { id: 'storage', label: 'Object Storage', status: badge(has('FIREBASE_STORAGE_BUCKET') || has('R2_BUCKET_NAME')), requiredEnvVars: ['FIREBASE_STORAGE_BUCKET', 'R2_BUCKET_NAME'], noteVi: 'Lưu body lớn và tệp đính kèm ngoài Firestore.', noteEn: 'Stores large bodies & attachments outside Firestore.' },
    { id: 'ai', label: 'AI Mail Assistant', status: badge(has('GEMINI_API_KEY') && env.MAIL_AI_ENABLED !== 'false'), requiredEnvVars: ['GEMINI_API_KEY'], noteVi: 'Khóa server-side, có hàng rào chống prompt-injection.', noteEn: 'Server-side key with prompt-injection fencing.' },
  ];
}

export function getMailIntegrationsRegistry(env: NodeJS.ProcessEnv = process.env): MailIntegrationItem[] {
  const isDemo = env.DEMO_MODE === 'true' || env.MAIL_DEMO_ENABLED === 'true';
  const has = (k: string) => Boolean(String(env[k] || '').trim());
  const st = (configured: boolean): MailIntegrationItem['status'] =>
    configured ? 'CONFIGURED' : isDemo ? 'DEMO_SIMULATED' : 'NOT_CONFIGURED';

  return [
    { id: 'google_oauth', category: 'google_oauth', name: 'Google OAuth 2.0', status: st(has('GOOGLE_CLIENT_ID') && has('GOOGLE_CLIENT_SECRET')), requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'], setupSummaryVi: 'Tạo OAuth Web Client trên Google Cloud Console và thêm redirect URI hợp lệ.', setupSummaryEn: 'Create an OAuth Web Client in Google Cloud Console with authorized redirect URI.', enabled: has('GOOGLE_CLIENT_ID'), freeTierNoteVi: 'Cần xác minh quota OAuth & app verification khi public.', freeTierNoteEn: 'Requires Google OAuth verification for sensitive scopes.' },
    { id: 'gmail_api', category: 'gmail_api', name: 'Gmail API', status: st(has('GOOGLE_CLIENT_ID') && has('GOOGLE_CLIENT_SECRET')), requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], setupSummaryVi: 'Bật Gmail API, dùng History ID cho incremental sync và phục hồi 404.', setupSummaryEn: 'Enable Gmail API; uses History ID incremental sync with 404 recovery.', enabled: has('GOOGLE_CLIENT_ID'), freeTierNoteVi: 'Quota API chuẩn phụ thuộc chính sách Google Cloud.', freeTierNoteEn: 'API quotas subject to Google Cloud policy.' },
    { id: 'google_calendar', category: 'google_calendar', name: 'Google Calendar API', status: st(has('GOOGLE_CLIENT_ID')), requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], setupSummaryVi: 'Đồng bộ lịch 2 chiều tùy chọn (chỉ xin scope khi người dùng chọn).', setupSummaryEn: 'Optional two-way calendar sync (opt-in scope only).', enabled: false, freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
    { id: 'google_contacts', category: 'google_contacts', name: 'Google Contacts API', status: st(has('GOOGLE_CLIENT_ID')), requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], setupSummaryVi: 'People API tùy chọn (không bắt buộc khi chỉ dùng email).', setupSummaryEn: 'Optional People API (not required for email-only).', enabled: false, freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
    { id: 'microsoft_entra', category: 'microsoft_entra', name: 'Microsoft Entra ID', status: st(has('MICROSOFT_CLIENT_ID') && has('MICROSOFT_CLIENT_SECRET')), requiredEnvVars: ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET', 'MICROSOFT_TENANT_ID', 'MICROSOFT_REDIRECT_URI'], setupSummaryVi: 'Đăng ký App Registration trong Entra ID với PKCE & redirect URI.', setupSummaryEn: 'Register app in Microsoft Entra ID with PKCE & redirect URI.', enabled: has('MICROSOFT_CLIENT_ID'), freeTierNoteVi: 'Tùy gói Microsoft 365 / Entra.', freeTierNoteEn: 'Depends on Microsoft 365 / Entra tier.' },
    { id: 'microsoft_graph', category: 'microsoft_graph', name: 'Microsoft Graph Mail', status: st(has('MICROSOFT_CLIENT_ID') && has('MICROSOFT_CLIENT_SECRET')), requiredEnvVars: ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET'], setupSummaryVi: 'Delta Query, phục hồi 410 & Shared Mailboxes theo quyền ủy quyền.', setupSummaryEn: 'Delta Queries, 410 recovery & delegated Shared Mailboxes.', enabled: has('MICROSOFT_CLIENT_ID'), freeTierNoteVi: 'Không tự kích hoạt trả phí.', freeTierNoteEn: 'No automatic billing activation.' },
    { id: 'generic_imap', category: 'generic_imap', name: 'Generic IMAP (TLS)', status: st(loadMailEncryptionKeyRing(env).ok), requiredEnvVars: ['MAIL_TOKEN_ENCRYPTION_KEY'], setupSummaryVi: 'DNS-pinned IP, TLS/STARTTLS bắt buộc, UID/UIDVALIDITY; không chạy IDLE trên serverless.', setupSummaryEn: 'DNS-pinned IP, mandatory TLS/STARTTLS, UID/UIDVALIDITY; no IDLE in serverless.', enabled: loadMailEncryptionKeyRing(env).ok, freeTierNoteVi: 'Cần worker đồng bộ nền riêng khi production.', freeTierNoteEn: 'Requires external worker for continuous sync in production.' },
    { id: 'generic_smtp', category: 'generic_smtp', name: 'Generic SMTP (TLS)', status: st(loadMailEncryptionKeyRing(env).ok), requiredEnvVars: ['MAIL_TOKEN_ENCRYPTION_KEY'], setupSummaryVi: 'Gửi qua 465/587 TLS, chống CRLF injection, không retry mù khi trạng thái mơ hồ.', setupSummaryEn: 'TLS 465/587, CRLF guard, no blind retries on ambiguous delivery.', enabled: loadMailEncryptionKeyRing(env).ok, freeTierNoteVi: 'Tùy nhà cung cấp hosting.', freeTierNoteEn: 'Depends on mail host.' },
    { id: 'zoho_mail', category: 'zoho_mail', name: 'Zoho Mail API', status: st(has('ZOHO_CLIENT_ID') && has('ZOHO_CLIENT_SECRET')), requiredEnvVars: ['ZOHO_CLIENT_ID', 'ZOHO_CLIENT_SECRET', 'ZOHO_REDIRECT_URI'], setupSummaryVi: 'Cấu hình Zoho OAuth client theo vùng dữ liệu.', setupSummaryEn: 'Configure Zoho OAuth client for target region.', enabled: has('ZOHO_CLIENT_ID'), freeTierNoteVi: 'Tùy gói Zoho Mail.', freeTierNoteEn: 'Depends on Zoho plan.' },
    { id: 'object_storage', category: 'object_storage', name: 'Object Storage (Attachments)', status: st(has('FIREBASE_STORAGE_BUCKET') || has('R2_BUCKET_NAME')), requiredEnvVars: ['FIREBASE_STORAGE_BUCKET', 'R2_BUCKET_NAME'], setupSummaryVi: 'Lưu tệp đính kèm lớn ngoài Firestore.', setupSummaryEn: 'Stores large attachments outside Firestore.', enabled: has('FIREBASE_STORAGE_BUCKET') || has('R2_BUCKET_NAME'), freeTierNoteVi: 'Có mức miễn phí giới hạn tùy nhà cung cấp.', freeTierNoteEn: 'Limited free tier varies by provider.' },
    { id: 'background_worker', category: 'background_worker', name: 'Background Sync Worker', status: st(has('MAIL_WORKER_SECRET')), requiredEnvVars: ['MAIL_WORKER_SECRET'], setupSummaryVi: 'Dịch vụ worker rời (worker/mailWorker.ts + Dockerfile).', setupSummaryEn: 'External worker service (worker/mailWorker.ts + Dockerfile).', enabled: has('MAIL_WORKER_SECRET'), freeTierNoteVi: 'Vercel serverless không phù hợp chạy tiến trình nền vĩnh viễn.', freeTierNoteEn: 'Vercel serverless is unsuitable for permanent background processes.' },
    { id: 'scheduler', category: 'scheduler', name: 'Sync Scheduler (Cron)', status: st(has('CRON_SECRET')), requiredEnvVars: ['CRON_SECRET'], setupSummaryVi: 'Kích hoạt tác vụ đồng bộ giới hạn theo lịch (Bearer CRON_SECRET).', setupSummaryEn: 'Triggers bounded scheduled sync jobs via CRON_SECRET.', enabled: has('CRON_SECRET'), freeTierNoteVi: 'Tần suất phụ thuộc gói hosting.', freeTierNoteEn: 'Frequency depends on hosting plan.' },
    { id: 'webhooks', category: 'webhooks', name: 'Provider Push Webhooks', status: st(has('MAIL_WEBHOOK_SECRET')), requiredEnvVars: ['MAIL_WEBHOOK_SECRET'], setupSummaryVi: 'Xác thực chữ ký webhook trước khi tạo job đồng bộ gia tăng.', setupSummaryEn: 'Verifies webhook signatures before enqueueing incremental sync.', enabled: has('MAIL_WEBHOOK_SECRET'), freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
    { id: 'ai_provider', category: 'ai_provider', name: 'AI Mail Assistant', status: st(has('GEMINI_API_KEY')), requiredEnvVars: ['GEMINI_API_KEY'], setupSummaryVi: 'Dùng chung khóa server-side GEMINI_API_KEY với cổng AI VinaOffice.', setupSummaryEn: 'Reuses server-side GEMINI_API_KEY via VinaOffice AI gateway.', enabled: has('GEMINI_API_KEY'), freeTierNoteVi: 'Chịu giới hạn & chi phí theo API key của chủ sở hữu.', freeTierNoteEn: 'Usage & billing controlled by owner API key.' },
    { id: 'monitoring', category: 'monitoring', name: 'Health Monitoring', status: has('SENTRY_DSN') ? 'CONFIGURED' : 'NOT_CONFIGURED', requiredEnvVars: ['SENTRY_DSN'], setupSummaryVi: 'Theo dõi độ trễ sync và tỷ lệ lỗi API (che mờ email/token).', setupSummaryEn: 'Tracks sync latency & API failures (redacts email/tokens).', enabled: has('SENTRY_DSN'), freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
    { id: 'error_tracking', category: 'error_tracking', name: 'Error Tracking & Alerts', status: has('SENTRY_DSN') ? 'CONFIGURED' : 'NOT_CONFIGURED', requiredEnvVars: ['SENTRY_DSN'], setupSummaryVi: 'Cảnh báo khi token hết hạn hoặc đồng bộ lỗi liên tiếp.', setupSummaryEn: 'Alerts on expired tokens or repeated sync failures.', enabled: has('SENTRY_DSN'), freeTierNoteVi: 'Tùy chọn.', freeTierNoteEn: 'Optional.' },
  ];
}

export async function runHybridFederatedSearch(params: {
  ownerUid: string;
  query: string;
  accountId?: string;
  repo: MailRepository;
  includeProviderSearch?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<{
  items: StoredMailMessageMeta[];
  partialFailures: Array<{ accountId: string; error: string }>;
  searchedAccounts: number;
}> {
  const local = await params.repo.listMessages({ ownerUid: params.ownerUid, accountId: params.accountId, limit: 100 });
  const q = params.query.trim().toLowerCase();
  const matchedLocal = q
    ? local.items.filter((m) => `${m.subject} ${m.fromEmail} ${m.fromName} ${m.snippet}`.toLowerCase().includes(q))
    : local.items;

  const partialFailures: Array<{ accountId: string; error: string }> = [];
  const merged = new Map<string, StoredMailMessageMeta>(matchedLocal.map((m) => [m.id, m]));
  let searchedAccounts = 0;

  if (params.includeProviderSearch && q) {
    const accounts = await params.repo.listAccountsForUser(params.ownerUid);
    const targets = params.accountId ? accounts.filter((a) => a.id === params.accountId) : accounts.slice(0, 10);
    for (const acc of targets) {
      searchedAccounts += 1;
      const family = resolveOAuthFamily(acc.provider);
      if (family !== 'google') continue; // Extendable to Graph/Zoho search
      const tok = await getValidProviderAccessToken({ accountId: acc.id, repo: params.repo, fetchImpl: params.fetchImpl });
      if (!tok.ok) { partialFailures.push({ accountId: acc.id, error: tok.error }); continue; }
      const client = new GmailRestClient(tok.accessToken, params.fetchImpl);
      const res = await client.searchMessages(params.query, 15);
      if (!res.ok) { partialFailures.push({ accountId: acc.id, error: res.error || 'SEARCH_ERROR' }); continue; }
      for (const m of res.messages) {
        const id = `${acc.id}__${m.providerMessageId}`.replace(/[^a-zA-Z0-9_.-]/g, '_');
        if (!merged.has(id)) {
          merged.set(id, {
            id, providerMessageId: m.providerMessageId, threadId: m.threadId,
            accountId: acc.id, ownerUid: acc.ownerUid, orgId: acc.orgId,
            folder: m.folder, labels: m.labels, fromEmail: m.fromEmail, fromName: m.fromName,
            toEmails: m.toEmails, subject: m.subject, snippet: m.snippet,
            hasAttachments: m.hasAttachments, read: m.read, starred: m.starred, flagged: m.flagged,
            receivedAtMs: m.receivedAtMs, sentAtMs: m.receivedAtMs, sizeBytes: m.sizeBytes, updatedAtMs: Date.now(),
          });
        }
      }
    }
  }

  const items = Array.from(merged.values()).sort((a, b) => b.receivedAtMs - a.receivedAtMs);
  return { items, partialFailures, searchedAccounts };
}

export async function syncCalendarOrContactsForAccount(params: {
  ownerUid: string;
  accountId: string;
  kind: 'calendar' | 'contacts';
  syncToken?: string;
  repo: MailRepository;
  fetchImpl?: typeof fetch;
}) {
  const account = await params.repo.getAccount(params.accountId);
  if (!account || account.ownerUid !== params.ownerUid) {
    return { ok: false as const, error: 'ACCOUNT_NOT_FOUND_OR_FORBIDDEN' };
  }
  const tok = await getValidProviderAccessToken({ accountId: account.id, repo: params.repo, fetchImpl: params.fetchImpl });
  if (!tok.ok) return { ok: false as const, error: tok.error };
  const family = resolveOAuthFamily(account.provider);
  if (family === 'google') {
    return params.kind === 'calendar'
      ? fetchGoogleCalendarEvents(tok.accessToken, params.syncToken, params.fetchImpl)
      : fetchGoogleContacts(tok.accessToken, params.syncToken, params.fetchImpl);
  }
  if (family === 'microsoft') {
    return params.kind === 'calendar'
      ? fetchMsGraphCalendarEvents(tok.accessToken, params.fetchImpl)
      : fetchMsGraphContacts(tok.accessToken, params.fetchImpl);
  }
  return { ok: false as const, error: 'CALENDAR_CONTACTS_UNSUPPORTED_FOR_PROVIDER' };
}

export { discoverMailProvider, resolveAndValidateMailHost, testImapConnectionAndListFolders, testAndSendViaSmtp };
