# VinaMail 360 Pro (V4.8.0) — Production Engine Architecture

## Strategy
`CODE FIRST / SERVICES LAST / ONE-TIME SETUP / GO LIVE`

The engine is implemented strictly server-side with zero live external credentials required during development and zero automatic activation of paid or outbound email services.

## Core Server Modules (`api/_lib/`)
1. `mailCryptoAndSsrf.ts` — Key-versioned AES-256-GCM encryption (`v2:<keyId>:<iv>:<tag>:<ciphertext>`) with AAD context binding (`ownerUid`, `orgId`, `accountId`, `provider`), key rotation, legacy `v1` decrypt compatibility, IPv4/IPv6/mapped-IPv6/CGNAT/link-local/ULA/NAT64 SSRF blocking, and DNS-pinned resolution (`resolveAndValidateMailHost`).
2. `mailRepository.ts` — Durable `MailRepository` interface over 8 Firestore collections (`mailOAuthStates`, `mailProviderConfigs`, `mailAccounts`, `mailFolders`, `mailMessages`, `mailSyncJobs`, `mailSendJobs`, `mailAuditLogs`), transactional `FirestoreMailRepository`, isolated `MemoryMailRepository` (tests/demo only), and fail-closed `resolveMailRepository()`.
3. `mailImapSmtp.ts` — Pure Node.js (`node:tls` / `node:net`) IMAP4rev1 + SMTP + RFC-5322 MIME engine with zero added npm dependencies, DNS-pinned sockets, mandatory `rejectUnauthorized: true` + SNI + TLS 1.2+, CRLF header injection guard, dot-stuffing, and ambiguous post-`DATA` send detection.
4. `mailProviderEngine.ts` — Real HTTPS REST adapters (injectable `fetchImpl`):
   - `GmailRestClient` (History ID incremental sync + 404 expired-history recovery, send, labels, trash, attachments, drafts).
   - `MicrosoftGraphMailClient` (Delta links + 410 recovery, delegated shared mailboxes, send, subscription renewal).
   - `ZohoMailRestClient` (regional host resolution, paginated sync, send).
   - Optional opt-in Calendar & Contacts REST adapters (Google + Microsoft).
   - `discoverMailProvider()` (domain presets + optional DNS MX lookup, never transmits passwords).
5. `mailServer.ts` — Orchestrates OAuth init & single-use atomic callback, multi-account isolation, quota enforcement, auto-refresh, 3-way safe disconnect, durable sync/send execution, hybrid federated search, 13-service Setup Center, and 16-service Integration Registry.

## Serverless Budget
All 18 `/api/mail/*` routes rewrite through the existing `api/ai/dispatch.ts` dispatcher, preserving the **12/12 Vercel Hobby serverless function budget**. Express (`server.ts`) forwards `/api/mail/*` to the identical `dispatchApiRoute()` function for local/self-hosted parity.

## Current Verification Status
- Unit & mocked-provider integration tests: run via `npm test`.
- Live Gmail / Microsoft Graph / Zoho / IMAP / SMTP verification: **UNVERIFIED** (no authorized live provider credentials configured in this environment).
