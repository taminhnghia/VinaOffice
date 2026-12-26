# VinaMail 360 — Provider Adapter Guide

| Provider | Auth | Sync Mechanism | Native Semantics |
| :--- | :--- | :--- | :--- |
| Gmail / Google Workspace | OAuth2 + PKCE | `historyId` incremental sync | Labels (distinct from IMAP folders) |
| Outlook / Microsoft 365 / Exchange | Entra ID OAuth2 + PKCE | Microsoft Graph Delta Query | Standard Mail Folders + Delegated Shared Mailboxes |
| Zoho Mail | OAuth2 + PKCE | Cursor-based | Labels + Folders |
| Yahoo / iCloud | App Password + TLS | IMAP `UID`/`UIDVALIDITY` | Folders (no push webhooks) |
| Custom Domain / Hosting / Generic IMAP | Per-account TLS creds (AES-256-GCM) | IMAP `UID`/`UIDVALIDITY` | SSRF private IP blocked; no persistent IDLE in Vercel serverless |
| Demo | Simulated local | Instant local cursor | `.example` domains only; zero external delivery |
