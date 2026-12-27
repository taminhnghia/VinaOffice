# VinaMail 360 Pro (V4.8.0) — Security Audit Summary

## Safeguards Implemented
1. **Token & Credential Encryption (`mailCryptoAndSsrf.ts`)**
   - AES-256-GCM versioned envelope `v2:<keyId>:<iv>:<tag>:<ciphertext>`.
   - AAD bound to `{ ownerUid, orgId, accountId, provider }`, preventing ciphertext transplantation between users or accounts.
   - Zero-downtime key rotation via `MAIL_TOKEN_ENCRYPTION_KEYS` and `MAIL_TOKEN_ACTIVE_KEY_ID`.
   - Fail-closed rejection when key material is missing or under 32 bytes.
2. **OAuth Flow Integrity (`mailServer.ts`, `mailRepository.ts`)**
   - Single-use atomic state consumption in `mailOAuthStates` (client access denied in `firestore.rules`).
   - Enforces provider match, user session binding, PKCE S256 verifier decryption, and provider identity verification before linking.
   - Quota enforced server-side (`MAIL_ACCOUNT_QUOTA_PER_USER`).
3. **Network & Protocol Safety (`mailCryptoAndSsrf.ts`, `mailImapSmtp.ts`)**
   - Full IPv4/IPv6/mapped-IPv6/CGNAT/link-local/ULA/NAT64 blocking + DNS-pinned TCP/TLS sockets.
   - Mandatory TLS 1.2+ with certificate validation and SNI; mandatory STARTTLS on ports 143/587.
   - CRLF header injection guard and RFC-5321 dot-stuffing.
4. **Firestore Access Control (`firestore.rules`)**
   - `mailOAuthStates` and `mailProviderConfigs`: deny all client read/write.
   - `mailFolders` and `mailMessages`: owner read only, server write only.
   - `mailSyncJobs`, `mailSendJobs`, `mailAuditLogs`: admin read only, server write only.
5. **Email Rendering & AI Boundaries (`src/mail/mailSecurity.ts`)**
   - HTML sanitizer strips scripts, iframes, event handlers, and unsafe URIs.
   - Remote images blocked by default against tracking pixels.
   - Prompt-injection fencing wraps untrusted email bodies before AI processing.
6. **Operational Safety Locks**
   - `MAIL_SEND_ENABLED=false` blocks outbound email delivery unless explicitly enabled by the owner.
   - Disconnecting an account or clearing local cache **never** deletes original emails on the provider server.
   - No secrets prefixed with `VITE_`; all tokens/passwords redacted from logs.

## Known Unverified / Blocked Checks
- **Firestore Emulator (`test:rules`):** Blocked in container (Java 21 unavailable); static ESLint rules check executed via `npm run lint:rules`.
- **Live external provider penetration/OAuth testing:** Pending owner credentials.
