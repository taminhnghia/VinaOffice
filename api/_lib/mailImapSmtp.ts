import net from 'node:net';
import tls from 'node:tls';
import {
  generateDeterministicMessageId,
  resolveAndValidateMailHost,
  type DnsResolverLike,
} from './mailCryptoAndSsrf.ts';

/**
 * VinaMail 360 Pro (V4.8.0) — Hardened IMAP4rev1 / SMTP / RFC-5322 MIME Engine
 *
 * Zero extra npm dependencies; pure Node.js `node:tls` / `node:net`.
 * Security guarantees:
 * - Resolves DNS once and connects directly to the validated pinned IP (prevents DNS rebinding).
 * - Always validates TLS certificates (`rejectUnauthorized: true`) with SNI `servername`.
 * - Refuses plaintext credentials: requires TLS (993/465) or upgraded STARTTLS (143/587).
 * - Prevents CRLF header injection in every MIME header.
 * - Designed for external worker runtime (not persistent IMAP IDLE inside Vercel serverless).
 */

export interface ImapSmtpConnectionConfig {
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  username: string;
  password: string;
  timeoutMs?: number;
  resolver?: DnsResolverLike;
}

export interface MimeAttachmentInput {
  filename: string;
  mimeType: string;
  base64Data: string;
}

export interface MimeBuildInput {
  from: { name?: string; email: string };
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  messageId?: string;
  inReplyTo?: string;
  references?: string;
  replyTo?: string;
  attachments?: MimeAttachmentInput[];
  date?: Date;
}

export function sanitizeHeaderValue(raw: string): string {
  return String(raw || '').replace(/[\r\n\0]+/g, ' ').trim();
}

function encodeMimeWordUtf8(text: string): string {
  const clean = sanitizeHeaderValue(text);
  if (/^[\x20-\x7e]*$/.test(clean)) return clean;
  return `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`;
}

function wrapBase64(b64: string, width = 76): string {
  const clean = String(b64 || '').replace(/\s+/g, '');
  const lines: string[] = [];
  for (let i = 0; i < clean.length; i += width) lines.push(clean.slice(i, i + width));
  return lines.join('\r\n');
}

function formatAddress(email: string, name?: string): string {
  const safeEmail = sanitizeHeaderValue(email);
  if (!name) return safeEmail;
  return `${encodeMimeWordUtf8(name)} <${safeEmail}>`;
}

export function buildMimeMessage(input: MimeBuildInput): { rawMime: string; messageId: string } {
  const fromDomain = (input.from.email.split('@')[1] || 'vinaoffice.asia').replace(/[^a-zA-Z0-9.-]/g, '');
  const messageId = input.messageId ? sanitizeHeaderValue(input.messageId) : generateDeterministicMessageId(fromDomain);
  const dateHeader = (input.date || new Date()).toUTCString();
  const boundaryMixed = `vo_mix_${messageId.replace(/[^a-z0-9]/gi, '').slice(0, 20)}`;
  const boundaryAlt = `vo_alt_${messageId.replace(/[^a-z0-9]/gi, '').slice(0, 20)}`;

  const headers: string[] = [
    `Date: ${dateHeader}`,
    `Message-ID: ${messageId}`,
    `From: ${formatAddress(input.from.email, input.from.name)}`,
    `To: ${input.to.map((e) => sanitizeHeaderValue(e)).join(', ')}`,
  ];
  if (input.cc?.length) headers.push(`Cc: ${input.cc.map((e) => sanitizeHeaderValue(e)).join(', ')}`);
  if (input.replyTo) headers.push(`Reply-To: ${sanitizeHeaderValue(input.replyTo)}`);
  if (input.inReplyTo) headers.push(`In-Reply-To: ${sanitizeHeaderValue(input.inReplyTo)}`);
  if (input.references) headers.push(`References: ${sanitizeHeaderValue(input.references)}`);
  headers.push(`Subject: ${encodeMimeWordUtf8(input.subject)}`);
  headers.push('MIME-Version: 1.0');

  const altPart = input.bodyHtml
    ? [
        `Content-Type: multipart/alternative; boundary="${boundaryAlt}"`,
        '',
        `--${boundaryAlt}`,
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        wrapBase64(Buffer.from(input.bodyText || '', 'utf8').toString('base64')),
        '',
        `--${boundaryAlt}`,
        'Content-Type: text/html; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        wrapBase64(Buffer.from(input.bodyHtml, 'utf8').toString('base64')),
        '',
        `--${boundaryAlt}--`,
      ].join('\r\n')
    : [
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        wrapBase64(Buffer.from(input.bodyText || '', 'utf8').toString('base64')),
      ].join('\r\n');

  if (!input.attachments?.length) {
    return {
      messageId,
      rawMime: `${headers.join('\r\n')}\r\n${altPart}\r\n`,
    };
  }

  headers.push(`Content-Type: multipart/mixed; boundary="${boundaryMixed}"`);
  const parts: string[] = [
    `--${boundaryMixed}`,
    altPart,
  ];
  for (const att of input.attachments) {
    const safeFile = sanitizeHeaderValue(att.filename).replace(/"/g, "'");
    const safeMime = sanitizeHeaderValue(att.mimeType || 'application/octet-stream');
    parts.push(
      `--${boundaryMixed}\r\n` +
      `Content-Type: ${safeMime}; name="${safeFile}"\r\n` +
      `Content-Disposition: attachment; filename="${safeFile}"\r\n` +
      'Content-Transfer-Encoding: base64\r\n\r\n' +
      wrapBase64(att.base64Data),
    );
  }
  parts.push(`--${boundaryMixed}--`);
  return {
    messageId,
    rawMime: `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}\r\n`,
  };
}

export function dotStuffSmtpBody(rawMime: string): string {
  return rawMime
    .replace(/\r?\n/g, '\r\n')
    .split('\r\n')
    .map((line) => (line.startsWith('.') ? `.${line}` : line))
    .join('\r\n');
}

export function parseSimpleMimeHeaders(raw: string): Record<string, string> {
  const splitIdx = raw.search(/\r?\n\r?\n/);
  const headerBlock = splitIdx >= 0 ? raw.slice(0, splitIdx) : raw;
  const unfolded = headerBlock.replace(/\r?\n[ \t]+/g, ' ');
  const out: Record<string, string> = {};
  for (const line of unfolded.split(/\r?\n/)) {
    const sep = line.indexOf(':');
    if (sep <= 0) continue;
    const key = line.slice(0, sep).trim().toLowerCase();
    const val = line.slice(sep + 1).trim();
    out[key] = val;
  }
  return out;
}

class LineSocket {
  public socket: net.Socket | tls.TLSSocket;
  private buf = '';
  private waiters: Array<{ resolve: (line: string) => void; reject: (err: Error) => void }> = [];
  private closedErr: Error | null = null;

  constructor(socket: net.Socket | tls.TLSSocket) {
    this.socket = socket;
    this.attach(socket);
  }

  attach(socket: net.Socket | tls.TLSSocket) {
    this.socket = socket;
    this.buf = '';
    socket.setEncoding('utf8');
    socket.on('data', (chunk: string) => {
      this.buf += chunk;
      let idx: number;
      while ((idx = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, idx).replace(/\r$/, '');
        this.buf = this.buf.slice(idx + 1);
        const w = this.waiters.shift();
        if (w) w.resolve(line);
      }
    });
    socket.on('error', (err) => {
      this.closedErr = err;
      while (this.waiters.length) this.waiters.shift()?.reject(err);
    });
    socket.on('close', () => {
      const err = this.closedErr || new Error('SOCKET_CLOSED');
      while (this.waiters.length) this.waiters.shift()?.reject(err);
    });
  }

  async readLine(timeoutMs = 10_000): Promise<string> {
    if (this.closedErr) throw this.closedErr;
    const idx = this.buf.indexOf('\n');
    if (idx >= 0) {
      const line = this.buf.slice(0, idx).replace(/\r$/, '');
      this.buf = this.buf.slice(idx + 1);
      return line;
    }
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        const pos = this.waiters.findIndex((w) => w.resolve === wrappedResolve);
        if (pos >= 0) this.waiters.splice(pos, 1);
        reject(new Error('SOCKET_TIMEOUT'));
      }, timeoutMs);
      const wrappedResolve = (line: string) => { clearTimeout(timer); resolve(line); };
      const wrappedReject = (err: Error) => { clearTimeout(timer); reject(err); };
      this.waiters.push({ resolve: wrappedResolve, reject: wrappedReject });
    });
  }

  async readSmtpResponse(timeoutMs = 10_000): Promise<{ code: number; lines: string[] }> {
    const lines: string[] = [];
    while (true) {
      const line = await this.readLine(timeoutMs);
      lines.push(line);
      if (/^\d{3} /.test(line)) {
        return { code: Number(line.slice(0, 3)), lines };
      }
      if (!/^\d{3}-/.test(line) && lines.length > 0) {
        return { code: Number(line.slice(0, 3)) || 0, lines };
      }
    }
  }

  write(data: string): void {
    this.socket.write(data);
  }

  close(): void {
    try { this.socket.end(); } catch { /* ignore */ }
    try { this.socket.destroy(); } catch { /* ignore */ }
  }
}

async function openPinnedTlsSocket(host: string, port: number, timeoutMs: number, resolver?: DnsResolverLike): Promise<{ ls: LineSocket; hostname: string }> {
  const checked = await resolveAndValidateMailHost(host, {
    resolver,
    port,
    allowedPorts: [465, 587, 993, 143],
  });
  if (!checked.ok) {
    throw new Error(`SSRF_BLOCKED:${checked.reason}`);
  }
  const directTls = port === 465 || port === 993;
  const socket = await new Promise<net.Socket | tls.TLSSocket>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('CONNECT_TIMEOUT')), timeoutMs);
    if (directTls) {
      const s = tls.connect(
        {
          host: checked.pinnedAddress,
          port,
          servername: checked.hostname, // Strict SNI & cert verification against hostname
          rejectUnauthorized: true,
          minVersion: 'TLSv1.2',
        },
        () => { clearTimeout(timer); resolve(s); },
      );
      s.once('error', (err) => { clearTimeout(timer); reject(err); });
    } else {
      const s = net.connect({ host: checked.pinnedAddress, port }, () => { clearTimeout(timer); resolve(s); });
      s.once('error', (err) => { clearTimeout(timer); reject(err); });
    }
  });
  return { ls: new LineSocket(socket), hostname: checked.hostname };
}

async function upgradeSocketToTls(ls: LineSocket, hostname: string, timeoutMs: number): Promise<void> {
  const plainSocket = ls.socket;
  plainSocket.removeAllListeners('data');
  plainSocket.removeAllListeners('error');
  plainSocket.removeAllListeners('close');
  const tlsSock = await new Promise<tls.TLSSocket>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('STARTTLS_TIMEOUT')), timeoutMs);
    const s = tls.connect(
      {
        socket: plainSocket,
        servername: hostname,
        rejectUnauthorized: true,
        minVersion: 'TLSv1.2',
      },
      () => { clearTimeout(timer); resolve(s); },
    );
    s.once('error', (err) => { clearTimeout(timer); reject(err); });
  });
  ls.attach(tlsSock);
}

function imapQuote(str: string): string {
  return `"${String(str || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

async function readImapTagged(ls: LineSocket, tag: string, timeoutMs: number): Promise<{ ok: boolean; untagged: string[]; finalLine: string }> {
  const untagged: string[] = [];
  while (true) {
    const line = await ls.readLine(timeoutMs);
    if (line.startsWith(`${tag} `)) {
      return { ok: line.startsWith(`${tag} OK`), untagged, finalLine: line };
    }
    untagged.push(line);
  }
}

export interface ImapFolderInfo {
  name: string;
  flags: string[];
  role: 'inbox' | 'sent' | 'drafts' | 'archive' | 'spam' | 'trash' | 'custom';
}

function detectImapFolderRole(name: string, flags: string[]): ImapFolderInfo['role'] {
  const lowerFlags = flags.map((f) => f.toLowerCase());
  const lowerName = name.toLowerCase();
  if (lowerName === 'inbox') return 'inbox';
  if (lowerFlags.includes('\\sent') || /sent|đã gửi/.test(lowerName)) return 'sent';
  if (lowerFlags.includes('\\drafts') || /draft|nháp/.test(lowerName)) return 'drafts';
  if (lowerFlags.includes('\\archive') || /archive|lưu trữ/.test(lowerName)) return 'archive';
  if (lowerFlags.includes('\\junk') || /spam|junk|rác/.test(lowerName)) return 'spam';
  if (lowerFlags.includes('\\trash') || /trash|deleted|thùng rác/.test(lowerName)) return 'trash';
  return 'custom';
}

export async function testImapConnectionAndListFolders(
  cfg: Pick<ImapSmtpConnectionConfig, 'imapHost' | 'imapPort' | 'username' | 'password' | 'timeoutMs' | 'resolver'>,
): Promise<{ ok: boolean; folders: ImapFolderInfo[]; uidValidity?: number; error?: string }> {
  const timeoutMs = cfg.timeoutMs ?? 12_000;
  let ls: LineSocket | null = null;
  try {
    const opened = await openPinnedTlsSocket(cfg.imapHost, cfg.imapPort, timeoutMs, cfg.resolver);
    ls = opened.ls;
    await ls.readLine(timeoutMs); // greeting
    let seq = 1;
    const tag = () => `A${seq++}`;

    if (cfg.imapPort === 143) {
      const t = tag();
      ls.write(`${t} STARTTLS\r\n`);
      const res = await readImapTagged(ls, t, timeoutMs);
      if (!res.ok) return { ok: false, folders: [], error: 'IMAP_STARTTLS_REQUIRED_BUT_UNAVAILABLE' };
      await upgradeSocketToTls(ls, opened.hostname, timeoutMs);
    }

    const tLogin = tag();
    ls.write(`${tLogin} LOGIN ${imapQuote(cfg.username)} ${imapQuote(cfg.password)}\r\n`);
    const loginRes = await readImapTagged(ls, tLogin, timeoutMs);
    if (!loginRes.ok) return { ok: false, folders: [], error: 'IMAP_AUTH_FAILED' };

    const tList = tag();
    ls.write(`${tList} LIST "" "*"\r\n`);
    const listRes = await readImapTagged(ls, tList, timeoutMs);
    const folders: ImapFolderInfo[] = [];
    for (const line of listRes.untagged) {
      const m = line.match(/^\* LIST \(([^)]*)\) (?:"[^"]*"|NIL) (?:"([^"]*)"|(.+))$/i);
      if (m) {
        const flags = m[1].split(/\s+/).filter(Boolean);
        const name = (m[2] ?? m[3] ?? '').trim();
        if (name) folders.push({ name, flags, role: detectImapFolderRole(name, flags) });
      }
    }

    let uidValidity: number | undefined;
    const tSel = tag();
    ls.write(`${tSel} SELECT INBOX\r\n`);
    const selRes = await readImapTagged(ls, tSel, timeoutMs);
    for (const line of selRes.untagged) {
      const um = line.match(/\[UIDVALIDITY (\d+)\]/i);
      if (um) uidValidity = Number(um[1]);
    }

    const tOut = tag();
    ls.write(`${tOut} LOGOUT\r\n`);
    return { ok: true, folders, uidValidity };
  } catch (err) {
    return { ok: false, folders: [], error: err instanceof Error ? err.message : 'IMAP_CONNECT_FAILED' };
  } finally {
    ls?.close();
  }
}

export async function testAndSendViaSmtp(
  cfg: Pick<ImapSmtpConnectionConfig, 'smtpHost' | 'smtpPort' | 'username' | 'password' | 'timeoutMs' | 'resolver'>,
  mail?: { from: string; recipients: string[]; rawMime: string },
): Promise<{ ok: boolean; smtpCode?: number; accepted?: boolean; ambiguous?: boolean; error?: string }> {
  const timeoutMs = cfg.timeoutMs ?? 12_000;
  let ls: LineSocket | null = null;
  let dataSent = false;
  try {
    const opened = await openPinnedTlsSocket(cfg.smtpHost, cfg.smtpPort, timeoutMs, cfg.resolver);
    ls = opened.ls;
    const greet = await ls.readSmtpResponse(timeoutMs);
    if (greet.code >= 400) return { ok: false, smtpCode: greet.code, error: 'SMTP_GREETING_REJECTED' };

    ls.write('EHLO vinaoffice.asia\r\n');
    let ehlo = await ls.readSmtpResponse(timeoutMs);
    if (ehlo.code >= 400) return { ok: false, smtpCode: ehlo.code, error: 'SMTP_EHLO_FAILED' };

    if (cfg.smtpPort === 587) {
      ls.write('STARTTLS\r\n');
      const st = await ls.readSmtpResponse(timeoutMs);
      if (st.code !== 220) return { ok: false, smtpCode: st.code, error: 'SMTP_STARTTLS_REQUIRED_BUT_UNAVAILABLE' };
      await upgradeSocketToTls(ls, opened.hostname, timeoutMs);
      ls.write('EHLO vinaoffice.asia\r\n');
      ehlo = await ls.readSmtpResponse(timeoutMs);
      if (ehlo.code >= 400) return { ok: false, smtpCode: ehlo.code, error: 'SMTP_EHLO_AFTER_TLS_FAILED' };
    }

    const authPlain = Buffer.from(`\0${cfg.username}\0${cfg.password}`, 'utf8').toString('base64');
    ls.write(`AUTH PLAIN ${authPlain}\r\n`);
    const authRes = await ls.readSmtpResponse(timeoutMs);
    if (authRes.code !== 235) return { ok: false, smtpCode: authRes.code, error: 'SMTP_AUTH_FAILED' };

    if (!mail) {
      ls.write('QUIT\r\n');
      return { ok: true, smtpCode: 235 };
    }

    ls.write(`MAIL FROM:<${sanitizeHeaderValue(mail.from)}>\r\n`);
    const mf = await ls.readSmtpResponse(timeoutMs);
    if (mf.code >= 400) return { ok: false, smtpCode: mf.code, error: 'SMTP_MAIL_FROM_REJECTED' };

    for (const rcpt of mail.recipients) {
      ls.write(`RCPT TO:<${sanitizeHeaderValue(rcpt)}>\r\n`);
      const rc = await ls.readSmtpResponse(timeoutMs);
      if (rc.code >= 400) return { ok: false, smtpCode: rc.code, error: 'SMTP_RCPT_REJECTED' };
    }

    ls.write('DATA\r\n');
    const dr = await ls.readSmtpResponse(timeoutMs);
    if (dr.code !== 354) return { ok: false, smtpCode: dr.code, error: 'SMTP_DATA_REJECTED' };

    dataSent = true;
    ls.write(`${dotStuffSmtpBody(mail.rawMime)}\r\n.\r\n`);
    const done = await ls.readSmtpResponse(timeoutMs);
    ls.write('QUIT\r\n');

    if (done.code >= 200 && done.code < 300) {
      return { ok: true, smtpCode: done.code, accepted: true };
    }
    return { ok: false, smtpCode: done.code, accepted: false, error: 'SMTP_DELIVERY_REJECTED' };
  } catch (err) {
    // If socket failed AFTER DATA transmission began, outcome is ambiguous — NEVER blindly retry!
    return {
      ok: false,
      ambiguous: dataSent,
      error: err instanceof Error ? err.message : 'SMTP_ERROR',
    };
  } finally {
    ls?.close();
  }
}

export async function appendSentMessageToImap(
  cfg: Pick<ImapSmtpConnectionConfig, 'imapHost' | 'imapPort' | 'username' | 'password' | 'timeoutMs' | 'resolver'>,
  sentFolderName: string,
  rawMime: string,
): Promise<{ ok: boolean; error?: string }> {
  const timeoutMs = cfg.timeoutMs ?? 12_000;
  let ls: LineSocket | null = null;
  try {
    const opened = await openPinnedTlsSocket(cfg.imapHost, cfg.imapPort, timeoutMs, cfg.resolver);
    ls = opened.ls;
    await ls.readLine(timeoutMs);
    if (cfg.imapPort === 143) {
      ls.write('A1 STARTTLS\r\n');
      const r = await readImapTagged(ls, 'A1', timeoutMs);
      if (!r.ok) return { ok: false, error: 'IMAP_STARTTLS_UNAVAILABLE' };
      await upgradeSocketToTls(ls, opened.hostname, timeoutMs);
    }
    ls.write(`A2 LOGIN ${imapQuote(cfg.username)} ${imapQuote(cfg.password)}\r\n`);
    const lr = await readImapTagged(ls, 'A2', timeoutMs);
    if (!lr.ok) return { ok: false, error: 'IMAP_AUTH_FAILED' };

    const bytes = Buffer.byteLength(rawMime, 'utf8');
    ls.write(`A3 APPEND ${imapQuote(sentFolderName)} (\\Seen) {${bytes}}\r\n`);
    const cont = await ls.readLine(timeoutMs);
    if (!cont.startsWith('+')) return { ok: false, error: 'IMAP_APPEND_REJECTED' };
    ls.write(`${rawMime}\r\n`);
    const done = await readImapTagged(ls, 'A3', timeoutMs);
    ls.write('A4 LOGOUT\r\n');
    return done.ok ? { ok: true } : { ok: false, error: 'IMAP_APPEND_FAILED' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'IMAP_APPEND_ERROR' };
  } finally {
    ls?.close();
  }
}
