# Security Specification — NEXUS ARCADE

## 1. Data Invariants
1. **PII Isolation**: User email addresses and role assignments live exclusively in `/users_private/{userId}` and are readable only by the owning user or verified admins. `/users_public/{userId}` contains zero PII.
2. **Prevent Self-Assigned Admin**: Users creating `/users_private/{userId}` can only set `role` to `'player'` or `'developer'`, never `'admin'`.
3. **Publication Gate**: Newly submitted games in `/games/{gameId}` MUST start with `status == 'pending'`. Only verified admins (`isAdmin()`) can transition `status` to `'published'` or `'rejected'`.
4. **Query Isolation (`allow list`)**: Public list queries on `/games` are restricted to `resource.data.status == 'published'` unless the caller is the owning developer or a verified admin. List queries on `/reports` and `/users_private` are restricted to admins or the document owner.
5. **Relational Integrity**: Comments, likes, and ratings under `/games/{gameId}` require the parent game document to exist (`exists(...)`), and author/user IDs must match `request.auth.uid`.
6. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on creation and never mutate on update; `updatedAt` must equal `request.time` on both create and update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Escalation**: Creating `/users_private/u1` with `{ role: 'admin', email: 'x@y.com' }` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Writing to `/games/g1` when `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Spoofed Admin Email**: Accessing `/reports` with `email == 'pedrosolilianne@gmail.com'` and `email_verified == false` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Creating `/games/g1` with an extra ghost key `{ ..., isVerified: true }` -> `PERMISSION_DENIED`.
5. **Direct Publish Bypass**: Developer creating `/games/g1` with `status: 'published'` directly -> `PERMISSION_DENIED`.
6. **Status Escalation on Update**: Developer updating their pending game's `status` from `'pending'` to `'published'` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/games/bad!id$with*spaces` or a 500-char ID -> `PERMISSION_DENIED`.
8. **Value Poisoning / Oversized Description**: Updating a game description with a 10,000-char string -> `PERMISSION_DENIED`.
9. **PII Blanket Read**: Signed-in user `u2` reading `/users_private/u1` -> `PERMISSION_DENIED`.
10. **Blanket List Scraping**: Non-admin listing `/reports` or unpublished `/games` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Creating a comment with `createdAt` backdated to 2020 instead of `request.time` -> `PERMISSION_DENIED`.
12. **Terminal State Mutation**: Modifying a `'resolved'` report as a non-admin -> `PERMISSION_DENIED`.
