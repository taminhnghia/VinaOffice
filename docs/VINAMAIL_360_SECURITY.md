# VinaMail 360 — Security & Privacy Architecture

- **XSS & Tracking Protection:** `sanitizeEmailHtml()` strips `<script>`, `<iframe>`, `<object>`, `<embed>`, `<svg>`, `<form>`, inline `on*` handlers, and `javascript:`/`vbscript:`/`data:` URIs. Remote images are blocked by default with opt-in per-message reveal.
- **Attachment Safety:** `validateAttachmentSafety()` blocks executable extensions (`.exe`, `.bat`, `.js`, `.ps1`, `.sh`, etc.) and enforces max file sizes before preview/attach.
- **SSRF Protection:** `isSafeMailServerHost()` blocks `localhost`, `.local`, `.internal`, `metadata.google.internal`, loopback, RFC1918 private networks (`10/8`, `172.16/12`, `192.168/16`), and link-local (`169.254/16`) on generic IMAP/SMTP configs.
- **Secrets at Rest:** `api/_lib/mailServer.ts` provides AES-256-GCM encryption/decryption keyed by server-only `MAIL_TOKEN_ENCRYPTION_KEY`, plus constant-time OAuth2 PKCE state validation.
- **Prompt Injection Defense:** `wrapUntrustedEmailForAi()` fences untrusted email content in `<untrusted_email_data>` tags and redacts override instructions.
- **Phishing Disclaimer:** Heuristic scoring surfaces suspicious signals only and NEVER guarantees email safety.
