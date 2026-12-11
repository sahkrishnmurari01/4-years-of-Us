# Security Specification — 4 Years Anniversary Surprise

## 1. Data Invariants
1. **Unlisted Capability Links (`shareId`)**: Every shared surprise lives under `/surprises/{shareId}` where `shareId` is a high-entropy URL-safe ID (`12..64` chars matching `^[a-zA-Z0-9_-]+$`). Public `list` queries on `/surprises` and `/surprises/{shareId}/assets` are forbidden so visitors can never enumerate surprises created by others.
2. **Owner-Only Mutations**: Only a signed-in, email-verified user whose `request.auth.uid == ownerId` may create, update, or delete `/surprises/{shareId}` or its `/assets/{assetId}` chunks.
3. **Immutable Ownership & Creation Time**: `ownerId` and `createdAt` can never be changed on `update`; `createdAt` on create and `updatedAt` on create/update must equal server `request.time`.
4. **Master Gate on Media Chunks**: Every `/assets/{assetId}` read requires the parent `/surprises/{shareId}` to exist; every write/delete verifies `get(/surprises/{shareId}).data.ownerId == request.auth.uid`.
5. **Bounded Payloads**: No unguarded strings or unbounded arrays. Every string has an explicit `.size()` bound, all gallery arrays are fixed at length `10`, and every media chunk `data` string is capped at `450000` bytes.

## 2. "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Blanket Collection Scrape**: Unauthenticated or signed-in `list` on `/surprises` without `ownerId == request.auth.uid`.
2. **Identity Spoofing on Create**: Signed-in user A creates `/surprises/{id}` with `ownerId: "user-B"`.
3. **Shadow Field Injection**: Create or update `/surprises/{id}` including an extra `isAdmin: true` or `shadow: 1` key.
4. **Unverified Email Mutation**: Write request where `request.auth.token.email_verified == false`.
5. **ID Poisoning**: Create `/surprises/{1500_char_id}` or `/surprises/bad$id`.
6. **Oversized Love Letter DoS**: Create `/surprises/{id}` with `loveLetterBody` > 25,000 characters.
7. **Unbounded Photo Array**: Create `/surprises/{id}` with `photoCaptions.size() == 50`.
8. **Invalid Frame Style Poisoning**: Set `photoFrameStyles[0]` to `"malicious"`.
9. **Owner Hijack on Update**: User B updates `/surprises/{id}` owned by User A, or User A changes `ownerId` to `"user-B"`.
10. **Client Timestamp Forgery**: Create or update with `updatedAt` set to a past client timestamp instead of `request.time`.
11. **Orphaned / Hijacked Asset Chunk**: User B writes `/surprises/{userA_id}/assets/photo_0_0` or writes an asset chunk for a non-existent parent surprise.
12. **Oversized Chunk Payload**: Write `/assets/{id}` with `data.size() > 450000` or `chunkIndex: 999`.
