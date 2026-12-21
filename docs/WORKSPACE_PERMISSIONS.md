# Workspace Permissions & Multi-Org Model (V4.0)

## 5 Unified Scopes
1. `personal` — private drafts, notes, and user-owned records (default fallback).
2. `company` — organization-wide policies, templates, announcements, and shared docs.
3. `department` — department-scoped spreadsheets, approvals, and internal channels.
4. `project` — cross-linked docs, meetings, tasks, and chats tied to a project.
5. `shared` — resources owned by another account and explicitly shared with the current user.

## Role Hierarchy (`src/services/workspaceService.ts`)
`viewer (1) < editor (2) < admin (3) < owner (4)`

## Firestore Enforcement (`firestore.rules`, deployed live)
- `/organizations/{orgId}`: owner & admin access only; immutable `orgId`/`ownerUid`/`createdAt`.
- `/workspaces/{workspaceId}`: Master-Gate subcollection `/members/{memberUid}` (no unbounded member arrays).
- `/accessRequests/{requestId}`: requester creates `pending` only; resource `ownerUid` or admin approves/rejects once.
- `/erpSyncEvents/{eventId}`: admin-only sync ledger.
- `/meetRooms/{roomId}`: `coHostUids` & `kickedUids` supported; waiting-room enforces `status == 'waiting'` for non-hosts on join; kicked users blocked from reading/posting messages or updating peer/room state.

## Short-Lived Invites & Cross-Org Isolation
- `createShortLivedInvite()` enforces 1–168 hour expiration, single-use flag, and optional email binding.
- `filterByWorkspaceScope()` isolates items by `activeOrgId` whenever org IDs are present.
