import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';

/**
 * VinaMail 360 Pro (V4.8.0) — Hardened AES-256-GCM Key-Versioned Encryption
 * with AAD Context Binding + DNS-Resolution IPv4/IPv6 SSRF & Rebinding Guards.
 */

export interface MailSecretContext {
  ownerUid: string;
  orgId: string;
  accountId: string;
  provider: string;
}

export interface MailEncryptionKeyRing {
  activeKeyId: string;
  keys: Map<string, Buffer>;
}

export const MIN_KEY_MATERIAL_BYTES = 32;

function normalizeKeyMaterial(raw: string): Buffer | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  // Support 64-char hex (32 raw bytes) or base64/passphrase >= 32 bytes
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  const utf8 = Buffer.from(trimmed, 'utf8');
  if (utf8.length >= MIN_KEY_MATERIAL_BYTES) {
    return crypto.createHash('sha256').update(utf8).digest();
  }
  return null;
}

/**
 * Parses key ring from:
 * - MAIL_TOKEN_ENCRYPTION_KEYS="k2:<secret>,k1:<old_secret>" + MAIL_TOKEN_ACTIVE_KEY_ID="k2"
 * - Or fallback single MAIL_TOKEN_ENCRYPTION_KEY (assigned keyId "k1").
 * Enforces >= 32 bytes of key material (fail-closed on weak/missing keys).
 */
export function loadMailEncryptionKeyRing(
  env: NodeJS.ProcessEnv = process.env,
): { ok: true; ring: MailEncryptionKeyRing } | { ok: false; error: string } {
  const keys = new Map<string, Buffer>();
  const ringRaw = String(env.MAIL_TOKEN_ENCRYPTION_KEYS || '').trim();
  let firstKeyId = '';

  if (ringRaw) {
    for (const part of ringRaw.split(',')) {
      const sep = part.indexOf(':');
      if (sep <= 0) continue;
      const id = part.slice(0, sep).trim();
      const secret = part.slice(sep + 1).trim();
      if (!/^[a-zA-Z0-9_-]{1,24}$/.test(id)) continue;
      const mat = normalizeKeyMaterial(secret);
      if (mat) {
        keys.set(id, mat);
        if (!firstKeyId) firstKeyId = id;
      }
    }
  }

  const singleRaw = String(env.MAIL_TOKEN_ENCRYPTION_KEY || '').trim();
  if (singleRaw) {
    const mat = normalizeKeyMaterial(singleRaw);
    if (mat && !keys.has('k1')) {
      keys.set('k1', mat);
      if (!firstKeyId) firstKeyId = 'k1';
    } else if (!mat && keys.size === 0) {
      return { ok: false, error: 'WEAK_MAIL_TOKEN_ENCRYPTION_KEY_MIN_32_BYTES' };
    }
  }

  if (keys.size === 0) {
    return { ok: false, error: 'MISSING_MAIL_TOKEN_ENCRYPTION_KEY' };
  }

  const requestedActive = String(env.MAIL_TOKEN_ACTIVE_KEY_ID || '').trim();
  const activeKeyId = requestedActive && keys.has(requestedActive) ? requestedActive : firstKeyId;
  return { ok: true, ring: { activeKeyId, keys } };
}

function buildAad(ctx: MailSecretContext): Buffer {
  const canonical = JSON.stringify({
    v: 2,
    o: String(ctx.ownerUid || ''),
    g: String(ctx.orgId || ''),
    a: String(ctx.accountId || ''),
    p: String(ctx.provider || ''),
  });
  return Buffer.from(canonical, 'utf8');
}

/**
 * Encrypts sensitive OAuth tokens / IMAP passwords with AES-256-GCM.
 * Format: `v2:<keyId>:<iv>:<tag>:<ciphertext>`
 * Bound via AAD to (ownerUid, orgId, accountId, provider) so ciphertext cannot be transplanted.
 */
export function encryptMailSecretV2(
  plain: string,
  ctx: MailSecretContext,
  ringOrRawKey?: MailEncryptionKeyRing | string,
): { ok: true; ciphertext: string; keyId: string } | { ok: false; error: string } {
  if (!plain || typeof plain !== 'string') {
    return { ok: false, error: 'EMPTY_SECRET' };
  }
  let ring: MailEncryptionKeyRing;
  if (typeof ringOrRawKey === 'string') {
    const loaded = loadMailEncryptionKeyRing({ MAIL_TOKEN_ENCRYPTION_KEY: ringOrRawKey });
    if (!loaded.ok) return loaded;
    ring = loaded.ring;
  } else if (ringOrRawKey) {
    ring = ringOrRawKey;
  } else {
    const loaded = loadMailEncryptionKeyRing();
    if (!loaded.ok) return loaded;
    ring = loaded.ring;
  }

  const key = ring.keys.get(ring.activeKeyId);
  if (!key) return { ok: false, error: 'ACTIVE_KEY_NOT_FOUND' };

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(buildAad(ctx));
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ok: true,
    keyId: ring.activeKeyId,
    ciphertext: `v2:${ring.activeKeyId}:${iv.toString('base64url')}:${tag.toString('base64url')}:${enc.toString('base64url')}`,
  };
}

export function decryptMailSecretV2(
  ciphertext: string,
  ctx: MailSecretContext,
  ringOrRawKey?: MailEncryptionKeyRing | string,
): { ok: true; plain: string; keyId: string; needsRotation: boolean } | { ok: false; error: string } {
  let ring: MailEncryptionKeyRing;
  if (typeof ringOrRawKey === 'string') {
    const loaded = loadMailEncryptionKeyRing({ MAIL_TOKEN_ENCRYPTION_KEY: ringOrRawKey });
    if (!loaded.ok) return loaded;
    ring = loaded.ring;
  } else if (ringOrRawKey) {
    ring = ringOrRawKey;
  } else {
    const loaded = loadMailEncryptionKeyRing();
    if (!loaded.ok) return loaded;
    ring = loaded.ring;
  }

  const parts = String(ciphertext || '').split(':');
  // Legacy v1 compatibility (no AAD) — always flags needsRotation: true
  if (parts.length === 4 && parts[0] === 'v1') {
    for (const [keyId, key] of ring.keys) {
      try {
        const iv = Buffer.from(parts[1], 'base64url');
        const tag = Buffer.from(parts[2], 'base64url');
        const data = Buffer.from(parts[3], 'base64url');
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAuthTag(tag);
        const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
        return { ok: true, plain, keyId, needsRotation: true };
      } catch {
        // try next key
      }
    }
    return { ok: false, error: 'DECRYPT_FAILED' };
  }

  if (parts.length !== 5 || parts[0] !== 'v2') {
    return { ok: false, error: 'INVALID_CIPHERTEXT_FORMAT' };
  }

  const keyId = parts[1];
  const key = ring.keys.get(keyId);
  if (!key) return { ok: false, error: `UNKNOWN_KEY_ID:${keyId}` };

  try {
    const iv = Buffer.from(parts[2], 'base64url');
    const tag = Buffer.from(parts[3], 'base64url');
    const data = Buffer.from(parts[4], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(buildAad(ctx));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    return { ok: true, plain, keyId, needsRotation: keyId !== ring.activeKeyId };
  } catch {
    return { ok: false, error: 'DECRYPT_OR_CONTEXT_MISMATCH' };
  }
}

export function rotateEncryptedSecret(
  ciphertext: string,
  ctx: MailSecretContext,
  ring: MailEncryptionKeyRing,
): { ok: true; rotated: boolean; ciphertext: string; keyId: string } | { ok: false; error: string } {
  const dec = decryptMailSecretV2(ciphertext, ctx, ring);
  if (!dec.ok) return dec;
  if (!dec.needsRotation) {
    return { ok: true, rotated: false, ciphertext, keyId: dec.keyId };
  }
  const reenc = encryptMailSecretV2(dec.plain, ctx, ring);
  if (!reenc.ok) return reenc;
  return { ok: true, rotated: true, ciphertext: reenc.ciphertext, keyId: reenc.keyId };
}

// ---- Hardened IPv4 / IPv6 / DNS-Resolution SSRF Protection ----

export function isBlockedIpAddress(rawIp: string): { blocked: boolean; reason?: string } {
  const ip = String(rawIp || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  const version = net.isIP(ip);
  if (version === 0) return { blocked: true, reason: 'INVALID_IP_ADDRESS' };

  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return { blocked: true, reason: 'INVALID_IPV4' };
    }
    const [a, b] = parts;
    if (a === 0) return { blocked: true, reason: 'IPV4_UNSPECIFIED_BLOCKED' };
    if (a === 10) return { blocked: true, reason: 'IPV4_RFC1918_10_BLOCKED' };
    if (a === 100 && b >= 64 && b <= 127) return { blocked: true, reason: 'IPV4_CGNAT_BLOCKED' };
    if (a === 127) return { blocked: true, reason: 'IPV4_LOOPBACK_BLOCKED' };
    if (a === 169 && b === 254) return { blocked: true, reason: 'IPV4_LINK_LOCAL_METADATA_BLOCKED' };
    if (a === 172 && b >= 16 && b <= 31) return { blocked: true, reason: 'IPV4_RFC1918_172_BLOCKED' };
    if (a === 192 && b === 168) return { blocked: true, reason: 'IPV4_RFC1918_192_BLOCKED' };
    if (a === 198 && (b === 18 || b === 19)) return { blocked: true, reason: 'IPV4_BENCHMARK_BLOCKED' };
    if (a >= 224) return { blocked: true, reason: 'IPV4_MULTICAST_RESERVED_BLOCKED' };
    return { blocked: false };
  }

  // IPv6 checks
  if (ip === '::' || ip === '::1') return { blocked: true, reason: 'IPV6_LOOPBACK_OR_UNSPECIFIED_BLOCKED' };
  // Mapped IPv4 inside IPv6 (e.g., ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice(7);
    if (net.isIP(tail) === 4) {
      return isBlockedIpAddress(tail);
    }
    const hexMatch = tail.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const dotted = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isBlockedIpAddress(dotted);
    }
    return { blocked: true, reason: 'IPV6_MAPPED_BLOCKED' };
  }
  if (ip.startsWith('fc') || ip.startsWith('fd')) return { blocked: true, reason: 'IPV6_ULA_PRIVATE_BLOCKED' };
  if (/^fe[89ab]/.test(ip)) return { blocked: true, reason: 'IPV6_LINK_LOCAL_BLOCKED' };
  if (ip.startsWith('ff')) return { blocked: true, reason: 'IPV6_MULTICAST_BLOCKED' };
  if (ip.startsWith('64:ff9b:')) return { blocked: true, reason: 'IPV6_NAT64_BLOCKED' };
  return { blocked: false };
}

export interface DnsResolverLike {
  lookup(hostname: string, options: { all: true; verbatim: true }): Promise<Array<{ address: string; family: number }>>;
}

export type ResolvedMailHostResult =
  | { ok: true; hostname: string; pinnedAddress: string; family: 4 | 6; allAddresses: string[] }
  | { ok: false; reason: string };

const BLOCKED_HOST_SUFFIXES = [
  '.local',
  '.internal',
  '.localhost',
  '.arpa',
  '.home.arpa',
  '.corp',
  '.lan',
];

const BLOCKED_EXACT_HOSTS = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
  'kubernetes.default.svc',
]);

/**
 * Full SSRF validation with DNS resolution & pinned IP output to mitigate DNS rebinding.
 * Every resolved A/AAAA address must be globally routable public unicast.
 */
export async function resolveAndValidateMailHost(
  rawHost: string,
  options: {
    resolver?: DnsResolverLike;
    allowedPorts?: number[];
    port?: number;
    allowTestOverrideIps?: boolean;
  } = {},
): Promise<ResolvedMailHostResult> {
  const host = String(rawHost || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host.length > 253) return { ok: false, reason: 'INVALID_HOST' };
  if (host.includes('/') || host.includes('@') || host.includes('?') || host.includes('#') || host.includes('\\')) {
    return { ok: false, reason: 'HOST_MUST_BE_HOSTNAME_ONLY' };
  }
  if (options.allowedPorts && options.port !== undefined && !options.allowedPorts.includes(Number(options.port))) {
    return { ok: false, reason: `PORT_NOT_ALLOWED:${options.port}` };
  }
  if (BLOCKED_EXACT_HOSTS.has(host) || BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s))) {
    return { ok: false, reason: 'PRIVATE_OR_INTERNAL_HOST_BLOCKED' };
  }

  // Raw IP literal check (IPv4 or IPv6)
  const ipVer = net.isIP(host);
  if (ipVer !== 0) {
    const check = isBlockedIpAddress(host);
    if (check.blocked) return { ok: false, reason: check.reason || 'BLOCKED_IP' };
    return { ok: true, hostname: host, pinnedAddress: host, family: ipVer as 4 | 6, allAddresses: [host] };
  }

  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(host)) {
    return { ok: false, reason: 'INVALID_DOMAIN_FORMAT' };
  }

  const resolver: DnsResolverLike = options.resolver ?? {
    lookup: (h, o) => dns.lookup(h, o),
  };

  let records: Array<{ address: string; family: number }>;
  try {
    records = await resolver.lookup(host, { all: true, verbatim: true });
  } catch {
    return { ok: false, reason: 'DNS_RESOLUTION_FAILED' };
  }
  if (!records || records.length === 0) {
    return { ok: false, reason: 'DNS_EMPTY_RESULT' };
  }

  const addresses: string[] = [];
  for (const r of records) {
    const check = isBlockedIpAddress(r.address);
    if (check.blocked) {
      return { ok: false, reason: `DNS_REBIND_OR_PRIVATE_IP:${check.reason || 'BLOCKED'}` };
    }
    addresses.push(r.address);
  }

  const first = records[0];
  return {
    ok: true,
    hostname: host,
    pinnedAddress: first.address,
    family: first.family === 6 ? 6 : 4,
    allAddresses: addresses,
  };
}

/**
 * Redacts email addresses, bearer tokens, refresh tokens, and passwords from structured logs.
 */
export function redactSensitiveMailText(input: string): string {
  return String(input || '')
    .replace(/Bearer\s+[A-Za-z0-9\-_.~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/(access_token|refresh_token|client_secret|password|appPassword)=([^\s&]+)/gi, '$1=[REDACTED]')
    .replace(/([a-zA-Z0-9._%+-]{1,2})[a-zA-Z0-9._%+-]*@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, '$1***@$2');
}

export function timingSafeEquals(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateDeterministicMessageId(domain = 'vinaoffice.asia'): string {
  const cleanDomain = domain.replace(/[^a-zA-Z0-9.-]/g, '') || 'vinaoffice.asia';
  return `<vo.${Date.now()}.${crypto.randomBytes(12).toString('hex')}@${cleanDomain}>`;
}
