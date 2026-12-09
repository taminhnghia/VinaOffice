# Security Specification — VinaOffice AI Firestore Rules

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` contains `email` and is readable/writable ONLY by `request.auth.uid == userId` or a verified admin. Self-escalation of `plan` is blocked.
2. **Document Ownership & Immutability**: `ownerId`, `type`, and `createdAt` on `/documents/{docId}` are strictly immutable after creation.
3. **Tiered Collaborator Access**: Invited collaborators (`collaboratorEmails` with verified email, or `shareMode == 'team_edit'`) can update ONLY `payload`, `title`, `lastEditedBy`, and `updatedAt`. They cannot alter `ownerId`, `shareMode`, `confidential`, or `collaboratorEmails`.
4. **Master Gate on Subcollections**: `/documents/{docId}/comments/{commentId}` and `/documents/{docId}/versions/{versionId}` verify parent document existence and access via `get()` on `/documents/$(docId)`.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`.
6. **Terminal State Lock**: `/supportTickets/{ticketId}` cannot be mutated by non-admins once `status == 'resolved'`.
7. **Bounded Payloads & Path Hardening**: Every single-doc path variable uses `isValidId()`, every string enforces `.size()`, and `collaboratorEmails` is bounded to `<= 20`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Document Create**: Adding `{ isVerified: true }` alongside valid fields.
2. **Identity Spoofing on Document Create**: Setting `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
3. **Self-Privilege Escalation on User Profile**: Creating `/users/attacker` with `plan: "enterprise"`.
4. **PII Cross-Read Attack**: Authenticated User B attempting `get` on `/users/userA`.
5. **Collaborator Hijack Attack**: Collaborator attempting to update `ownerId` or `shareMode` on `/documents/doc1`.
6. **Immutable Field Tampering**: Owner attempting to change `type: "excel"` on a `"word"` document.
7. **Timestamp Forgery**: Creating a document with backdated client timestamp `createdAt != request.time`.
8. **ID Poisoning Attack**: Creating a document at `/documents/invalid$id!with*spaces` or a 200-char ID.
9. **Unbounded Array Resource Exhaustion**: Supplying 25 items in `collaboratorEmails`.
10. **Orphaned Comment Injection**: Creating `/documents/nonexistent_doc/comments/c1` where parent doc does not exist.
11. **Terminal Support Ticket Re-open**: Non-admin updating `/supportTickets/t1` when existing `status == "resolved"`.
12. **Unverified Email Spoofing**: User with `email_verified: false` attempting to access a document via `collaboratorEmails` or admin email match.
