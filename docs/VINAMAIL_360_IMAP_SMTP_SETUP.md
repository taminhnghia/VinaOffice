# VinaMail 360 Pro (V4.8.0) — Generic IMAP / SMTP TLS Setup

VinaMail 360 Pro includes a pure Node.js IMAP4rev1 + SMTP + RFC-5322 MIME engine (`api/_lib/mailImapSmtp.ts`) with zero extra npm dependencies.

## Supported Ports & Transport
- **IMAP:** `993` (implicit TLS) or `143` (mandatory `STARTTLS` upgrade before authentication).
- **SMTP:** `465` (implicit TLS) or `587` (mandatory `STARTTLS` upgrade before authentication).
- Plaintext non-TLS logins are rejected.
- TLS certificate validation is always enabled (`rejectUnauthorized: true`, SNI `servername`, `minVersion: 'TLSv1.2'`).

## Security Protections
- DNS resolution blocks private IPv4/IPv6 ranges, loopback, link-local metadata (`169.254.169.254`), CGNAT (`100.64.0.0/10`), ULA (`fc00::/7`), NAT64 (`64:ff9b::/96`), and IPv4-mapped IPv6 addresses.
- Sockets connect directly to the validated **DNS-pinned IP** to prevent DNS rebinding attacks.
- All headers pass CRLF injection sanitization; SMTP bodies apply RFC-5321 dot-stuffing.
- Passwords / App Passwords are never saved in browser `localStorage` and are encrypted server-side using AES-256-GCM with AAD context binding.
- Ambiguous SMTP errors after `DATA` starts are marked `DELIVERY_UNKNOWN` and are **never blindly retried** to avoid duplicate emails.

## Provider Notes
- **Yahoo / iCloud:** Use App-Specific Passwords (never primary account passwords).
- **Custom Business Domains / cPanel:** Confirm hostnames manually inside the 7-step Connection Wizard; autodiscovery never transmits passwords.
- Live TLS socket tests against real mail servers remain **UNVERIFIED** until production credentials are provided.
