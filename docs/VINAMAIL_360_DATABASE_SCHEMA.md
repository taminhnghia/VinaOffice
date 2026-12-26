# VinaMail 360 — Database Schema & Firestore Rules

Extended collections added to `firestore.rules` (owner-isolated by `ownerUid == request.auth.uid`; zero automatic admin access to private email bodies):
- `mailAccounts`, `mailAccountGroups`, `mailDrafts`, `mailRules`, `mailTemplates`, `mailSignatures`, `mailCalendarEvents`, `mailContacts`, `mailTasks`: verified owner read/write.
- `mailMessages`: verified owner read; server-only writes (`create/update/delete: false`).
- `mailProviderConfigs`: **strictly server-only** (`allow get, list, create, update, delete: if false`).
- `mailSyncJobs`, `mailSendJobs`, `mailAuditLogs`: admin read-only; server-only writes.
- Large attachments are NEVER stored inside Firestore documents (reference object storage keys only).
