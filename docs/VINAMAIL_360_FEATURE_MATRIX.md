# VinaMail 360 — Feature Classification Matrix

| Module / Capability | Status | Notes |
| :--- | :--- | :--- |
| Multi-Account Manager (15 demo accounts, drag-drop reorder, groups, SSRF host guard) | **DEMO ONLY / IMPLEMENTED AND TESTED** | Local overlay persistence; real OAuth/IMAP needs env config |
| Unified Inbox 360 (13 folder views, 2,000 VN/EN messages, pagination, bulk actions, shortcuts) | **IMPLEMENTED AND TESTED** | Demo dataset uses `.example` domains |
| Mail Composer (From selector, CC/BCC, autocomplete, templates, signatures, safe attachments, schedule, undo-send delay) | **IMPLEMENTED AND TESTED** | Simulated delivery in demo |
| Provider Abstraction (`GmailAdapter`, `MicrosoftGraphAdapter`, `ImapSmtpAdapter`, `ZohoAdapter`, `DemoMailAdapter`) | **REQUIRES EXTERNAL CONFIGURATION** | Production adapters fail closed (`PROVIDER_NOT_CONFIGURED`) |
| Bounded Sync Engine (locking, cursor metadata, zero IMAP IDLE in serverless) | **IMPLEMENTED AND TESTED** | External worker required for continuous production sync |
| Smart Search & Suggestions (multi-field, unread, attachment, sender, label) | **IMPLEMENTED AND TESTED** | Local metadata search; external index adapter optional |
| Automation Rule Engine (triggers, actions, simulator, duplicate & loop guards, logs) | **IMPLEMENTED AND TESTED** | Auto-reply disabled by default |
| AI Mail Assistant (summarize, draft reply, tone, extract tasks/meetings, phishing heuristic) | **DEMO ONLY** | Uses prompt-injection fence; live Gemini requires `GEMINI_API_KEY` |
| Shared Inbox & Collaboration (assign, statuses, SLA, internal comments `@mention`) | **IMPLEMENTED AND TESTED** | Demo fixtures |
| Multi-Org Workspaces (9 demo organizations, 20 departments, 30 users) | **DEMO ONLY** | Tenant switcher wired |
| Calendar Center (add events, RSVP, `.ics` export/import helper) | **IMPLEMENTED AND TESTED** | Google/Outlook Calendar sync requires OAuth |
| Contacts Center (search, duplicate detector + confirm merge, CSV/vCard export) | **IMPLEMENTED AND TESTED** | Google/MS Contacts sync requires OAuth |
| Tasks Center (List & Kanban, email→task conversion, overdue counts) | **IMPLEMENTED AND TESTED** | Integrated in module |
| Attachment Center (MIME/extension blocker, safe preview status, VinaDrive ref) | **IMPLEMENTED AND TESTED** | Real cloud storage upload requires Storage/R2 config |
| Signatures & Templates (6 sig types, 30 templates, safe variable escaping) | **IMPLEMENTED AND TESTED** | Live insertion in composer |
| Analytics, Security, Admin & 16-Service Integration Center | **IMPLEMENTED AND TESTED** | Clearly labeled `DEMO` when simulated |
| Real Gmail/M365/Zoho/IMAP live mail sync & delivery | **REQUIRES EXTERNAL CONFIGURATION** | Unverified until owner provides real credentials |
