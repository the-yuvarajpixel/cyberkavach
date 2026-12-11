# CYBERKAVACH Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` holds user email and display/theme/language preferences (`preferredLanguage`, `defaultTranslationTarget`, `largeTextMode`, `darkMode`, `localOnlyMode`); only the verified owner (`request.auth.uid == userId`) or a verified admin may `get` it, and only the verified owner may create/update it. Listing `/users` is forbidden.
2. **Owner-Scoped Scan History**: `/users/{userId}/scans/{scanId}` is strictly owned by `userId` (`incoming().userId == request.auth.uid`), bounded to redacted snippets (`<= 240` chars), and validated with server timestamps (`request.time`).
3. **Owner-Scoped Translation History**: `/users/{userId}/translations/{translationId}` is strictly owned by `userId` (`incoming().userId == request.auth.uid`), bounded to redacted source (`<= 240` chars) and translated (`<= 400` chars) snippets across the 13 supported translation language codes, immutable after creation (`update: if false`), and validated with server timestamps (`request.time`).
4. **Zero-PII Public Community Reports**: `/scamReports/{reportId}` stores sanitized scam indicators (`visibility == 'public'`). Only verified signed-in users can create reports, and new reports MUST start with `status == 'pending_review'` and `confirmCount == 1`.
5. **Tiered Identity & Terminal Locking**:
   - Standard verified users cannot self-verify reports (`status: 'verified_threat'`) or forge `reporterId`.
   - Confirming a sighting (`confirmCount == existing().confirmCount + 1`) requires an atomic batch creating `/scamReports/{reportId}/confirmations/$(request.auth.uid)` (`existsAfter`), preventing vote stuffing.
   - Once a report reaches terminal status `dismissed`, non-admin updates are blocked.
   - Only verified admins (`email_verified == true` matching bootstrapped admin email or `/admins/{uid}`) may transition `status` to `verified_threat` or `dismissed`.
6. **Path Hardening & Resource Bounds**: Every single-document operation validates `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and every string enforces explicit min/max `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Shadow Field Injection on Profile/Report Create**: `{ ...validProfile, isAdmin: true }` or `{ ...validReport, isVerified: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Self-Verified Report Spoofing**: Creating a report with `status: 'verified_threat'` as non-admin -> Rejected by `incoming().status == 'pending_review'`.
3. **Identity Spoofing on Scan or Translation Create**: Creating `/users/alice/translations/t1` with `userId: 'bob'` -> Rejected by `incoming().userId == request.auth.uid && incoming().userId == userId`.
4. **Cross-User PII / Translation Read**: Authenticated user `bob` calling `get(/users/alice)` or listing `/users/alice/translations` -> Rejected by `isOwner(userId)` and `resource.data.userId == request.auth.uid`.
5. **Unverified Email Admin Spoof**: Token with `email: 'yuvimyuvarajyuva@gmail.com'` and `email_verified: false` attempting status update -> Rejected by `email_verified == true`.
6. **Vote Stuffing Without Atomic Confirmation**: Updating `scamReports/{id}` to increment `confirmCount` without creating `confirmations/{uid}` in same batch -> Rejected by `existsAfter(...)`.
7. **Bulk Score Jump**: Updating `confirmCount` by `+50` instead of `+1` -> Rejected by `incoming().confirmCount == existing().confirmCount + 1`.
8. **Immutable Field Mutation**: Updating `reporterId`, `uid`, or `createdAt` on an existing document, or attempting `update` on `/users/{userId}/translations/{id}` -> Rejected by `affectedKeys().hasOnly(...)`, immutability checks, and `allow update: if false`.
9. **Client Forged Timestamp**: Creating a translation or scan with a backdated `createdAt` instead of `request.time` -> Rejected by `incoming().createdAt == request.time`.
10. **Denial-of-Wallet Oversized String**: Submitting `translatedSnippet` with 50,000 characters or `description` with 50,000 characters -> Rejected by `.size() <= 400` / `.size() <= 600`.
11. **Invalid Translation Language Code**: Creating a translation record with `targetLanguage: 'klingon'` -> Rejected by `isValidTranslationLanguage(...)`.
12. **Terminal State Mutation**: Confirming a `dismissed` report as a standard user -> Rejected by `existing().status != 'dismissed'`.
