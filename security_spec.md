# GodGlid Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Private User Profile Isolation**: `/users/{userId}` can only be read or written by the verified owner (`request.auth.uid == userId`). No list queries allowed.
2. **Master Gate Team Membership**: Every subcollection document under `/teams/{teamId}/(athletes|testers|skis|sessions)` requires verified membership in `/teams/{teamId}/members/$(request.auth.uid)`.
3. **Invite-Verified Joining**: A technician can self-create `/teams/{teamId}/members/{uid}` as `role: "tech"` ONLY if they present the exact matching `inviteCode` stored on `/teams/{teamId}`. Only the `ownerUid` of a newly created team can create `role: "owner"`.
4. **No Invite Code Scraping**: `/inviteCodes/{code}` permits single-document `get` by verified users but forbids `list`.
5. **Immutable Ownership & Timestamps**: `ownerUid`, `uid`, `id`, and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.
6. **Strict Schema & Bounds**: Every string has an explicit `.size()` cap; every array (`waxInventory`, `results`) has an explicit `.size() <= 64` cap and element type check; every document ID matches `^[a-zA-Z0-9_\-]+$`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Reading `/teams/team1/skis/12` with `auth == null` → `PERMISSION_DENIED`.
2. **Unverified Email Write**: Creating a team with `email_verified: false` → `PERMISSION_DENIED`.
3. **Cross-User PII Leak**: User B reading `/users/userA` → `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Creating a ski with extra ghost key `{ isAdmin: true }` → `PERMISSION_DENIED`.
5. **Owner Spoofing on Team Create**: User B creating `/teams/t1` with `ownerUid: "userA"` → `PERMISSION_DENIED`.
6. **Unauthorized Self-Join (Wrong Invite Code)**: User B creating `/teams/t1/members/userB` with wrong `inviteCode` → `PERMISSION_DENIED`.
7. **Role Escalation**: Tech updating `/teams/t1/members/userB` from `role: "tech"` to `role: "owner"` → `PERMISSION_DENIED`.
8. **Invite Code Scraping**: Executing `list` on `/inviteCodes` → `PERMISSION_DENIED`.
9. **ID Poisoning**: Creating `/teams/t1/skis/<200-char-invalid-id>` → `PERMISSION_DENIED`.
10. **Forged Client Timestamp**: Creating a session with client timestamp instead of `request.time` → `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Updating a ski's `brand` to a boolean or 500-char string → `PERMISSION_DENIED`.
12. **Unbounded Array / Denial-of-Wallet**: Creating a session with > 64 results or `waxInventory` with > 64 entries → `PERMISSION_DENIED`.
