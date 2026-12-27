# VinaMail 360 Pro (V4.8.0) — OAuth 2.0 Provider Setup Guide

All OAuth client secrets are **server-only** (never prefix with `VITE_`).

## Callback URLs (Exact Match Required)
- Google: `https://www.vinaoffice.asia/api/mail/oauth/callback/google`
- Microsoft (Entra ID): `https://www.vinaoffice.asia/api/mail/oauth/callback/microsoft`
- Zoho Mail: `https://www.vinaoffice.asia/api/mail/oauth/callback/zoho`

## 1. Google / Gmail / Google Workspace
- Enable **Gmail API** (and optionally Calendar API / People API).
- Configure OAuth consent screen with minimum email scopes first; Calendar & Contacts are strictly opt-in inside the Connection Wizard.
- Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`.
- Sensitive Gmail scopes require Google OAuth verification before unrestricted public launch.

## 2. Microsoft Outlook / Hotmail / Microsoft 365 / Exchange Online
- Create an App Registration in **Microsoft Entra ID**.
- Add the Microsoft redirect URI above under Web platform.
- Configure `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID` (`common` for multi-tenant/personal + org), `MICROSOFT_REDIRECT_URI`.
- Shared mailboxes use delegated permissions only when explicitly authorized by the tenant admin.

## 3. Zoho Mail
- Register a Server-based Application in Zoho API Console matching your data center (`ZOHO_REGION=com|eu|in|com.au|jp`).
- Set `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REDIRECT_URI`, `ZOHO_REGION`.

## Security Properties Implemented
- PKCE (`S256`) + CSPRNG `state` stored hashed in `mailOAuthStates` (single-use atomic consumption).
- State bound to `ownerUid`, `orgId`, `provider`, and `attemptId`.
- Provider profile API verifies real mailbox email before persisting account.
- Multiple Gmail/Outlook/Zoho accounts per user are keyed by `sha256(ownerUid:provider:email)` so tokens never overwrite each other.
- Live OAuth handshakes remain **UNVERIFIED** until authorized credentials are supplied.
