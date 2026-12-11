# Security Specification — VinaOffice AI Firestore Rules (Admin CMS & Member RBAC)

## 1. Data Invariants
1. **PII Isolation & Role Hardening**: `/users/{userId}` contains `email` and is readable ONLY by `request.auth.uid == userId` or a verified admin (`isAdmin()`). Self-escalation of `role`, `plan`, or `accountStatus` is strictly blocked on both `create` and `update`.
2. **Admin Allowlist Integrity**: `/admins/{adminUid}` is writable ONLY by verified admins (`isAdmin()`). Members can `get` only their own `/admins/$(request.auth.uid)` record to detect admin capability and can NEVER `list`, `create`, `update`, or `delete` admin entries.
3. **CMS Config Governance**: `/cmsConfig/{configId}` stores strictly non-PII pricing & announcement banner configuration. `get` is public for rendering pricing tiers and announcements; `list`, `create`, and `update` are restricted to verified admins (`isAdmin()`), and `delete` is disabled.
4. **Document Ownership & Immutability**: `ownerId`, `type`, and `createdAt` on `/documents/{docId}` are strictly immutable after creation.
5. **Tiered Collaborator Access**: Invited collaborators (`collaboratorEmails` with verified email, or `shareMode == 'team_edit'`) can update ONLY `payload`, `title`, `lastEditedBy`, and `updatedAt`. They cannot alter `ownerId`, `shareMode`, `confidential`, or `collaboratorEmails`.
6. **Master Gate on Subcollections**: `/documents/{docId}/comments/{commentId}` and `/documents/{docId}/versions/{versionId}` verify parent document existence and access via `get()` on `/documents/$(docId)`.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`.
8. **Terminal State Lock**: `/supportTickets/{ticketId}` cannot be mutated by non-admins once `status == 'resolved'`. Admins can triage/resolve/reopen tickets across all members.
9. **Bounded Payloads & Path Hardening**: Every single-doc path variable uses `isValidId()`, every string enforces `.size()`, numeric prices are bounded (`0..10000000`), and `collaboratorEmails` is bounded to `<= 20`.
10. **Trial Leads PII Dropbox Isolation**: `/trialLeads/{leadId}` accepts strictly validated `create` submissions (valid email regex, `status == 'new'`, `note == ''`, server timestamp `request.time`) from landing page visitors, while `get`, `list`, `update`, and `delete` are strictly restricted to verified admins (`isAdmin()`).

## 2. Adversarial Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Document Create**: Adding `{ isVerified: true }` alongside valid fields.
2. **Identity Spoofing on Document Create**: Setting `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
3. **Self-Privilege Escalation on User Profile Create**: Creating `/users/attacker` with `plan: "enterprise"` or `role: "admin"`.
4. **Self-Role Escalation on User Profile Update**: Member updating `/users/member_uid` with `{ role: "admin" }` or `{ plan: "pro" }`.
5. **Admin Allowlist Forgery**: Non-admin attempting `create` on `/admins/attacker_uid`.
6. **Unauthorized CMS Price Tampering**: Non-admin attempting `update` on `/cmsConfig/global`.
7. **PII Cross-Read Attack**: Authenticated User B attempting `get` or `list` on `/users/userA`.
8. **Collaborator Hijack Attack**: Collaborator attempting to update `ownerId` or `shareMode` on `/documents/doc1`.
9. **Immutable Field Tampering**: Owner attempting to change `type: "excel"` on a `"word"` document.
10. **Timestamp Forgery**: Creating a document with backdated client timestamp `createdAt != request.time`.
11. **ID Poisoning Attack**: Creating a document at `/documents/invalid$id!with*spaces` or a 200-char ID.
12. **Unbounded Array Resource Exhaustion**: Supplying 25 items in `collaboratorEmails`.
13. **Orphaned Comment Injection**: Creating `/documents/nonexistent_doc/comments/c1` where parent doc does not exist.
14. **Terminal Support Ticket Re-open**: Non-admin updating `/supportTickets/t1` when existing `status == "resolved"`.
15. **Unverified Email Spoofing**: User with `email_verified: false` attempting to access a document via `collaboratorEmails` or admin email match.
16. **Trial Leads PII Scraping**: Unauthenticated or non-admin user attempting `get` or `list` on `/trialLeads`.
17. **Trial Lead Status/Note Spoofing**: Visitor creating `/trialLeads/lead_1` with `status: "converted"` or non-empty `note` or malformed email.
