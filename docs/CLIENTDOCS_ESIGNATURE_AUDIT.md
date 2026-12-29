# ClientDocs E-Signature Audit

Audit date: 2026-09-04. This is a product/security assessment, not legal advice.

## 1. Existing implementation

The sender must be authenticated and Pro. They select a tracked document, recipient name/email and a base64 PDF. The server verifies document ownership, generates a 256-bit random hex token, stores the request/PDF in PostgreSQL, marks the tracked document `sent_for_signature`, and attempts email delivery (`server/routes/signatureRequests.ts:12-84`).

The recipient opens `/sign/:token` without an account. The public API returns recipient name, title and PDF. The browser displays it in an iframe, captures a drawn signature, places it at a fixed bottom-right location on the last page, serializes a new PDF, and posts both signature image and entire new PDF (`client/src/pages/SignDocument.tsx:25-124`). The server stores that client-provided PDF and marks both records signed.

Implemented: guest route, high-entropy token generation (`server/routes/signatureRequests.ts:39`), drawn signature, email request, already-signed check, timestamps, and sender completion email.

Partial: expiry column, status, signing UI, PDF placement, and completion notification.

Missing: typed/uploaded signature modes; signer fields; consent checkbox/version; email OTP; sender identity details; viewed/in-progress events; IP/user-agent; source/final hashes; immutable audit events; certificate; recipient copy; revoke/resend/remind; atomic completion; multiple recipients/order; field coordinates; final download; retention policy.

## 2. Critical weaknesses

1. **Document substitution:** the public submit endpoint accepts `signedDocumentData` and stores it as authoritative (`server/routes/signatureRequests.ts:127-166`). A caller holding the link can replace the contract with any PDF.
2. **No expiration enforcement:** `expiresAt` exists (`shared/schema.ts:106`) but create does not set it and GET/POST never compare it with the clock.
3. **Race/replay:** read-then-update is not a transaction or conditional `UPDATE ... WHERE status = 'pending'`; simultaneous requests can both complete.
4. **No cryptographic binding:** neither source PDF nor final PDF has a SHA-256 digest; there is no version ID.
5. **No evidence ledger:** only `signedAt`, signature image, recipient fields and mutable blob exist. No view/consent/completion history, IP, user agent or event integrity.
6. **Bearer-link forwarding:** anyone with the link signs as the named recipient. This can be acceptable for low-risk MVP only if disclosed and optionally protected with email OTP/access code.
7. **No consent capture:** a sentence says signing is legally binding, but there is no explicit unchecked acceptance, consent text/version or timestamp (`client/src/pages/SignDocument.tsx`).
8. **No field intent/placement:** signature is always bottom-right of the last page; the sender cannot specify what/where the recipient must sign.
9. **Storage/privacy conflict:** original and final base64 PDF plus signature are stored as database text, contradicting public privacy statements.
10. **Abuse controls absent:** no rate limit, submission-size limit, token-attempt throttling, schema validation or suspicious-event recording.

The token itself is sufficiently random. It should be stored as a hash, not plaintext, so a database read does not expose live signing links.

## 3. Simplest credible guest-signing architecture

Keep React/Express/PostgreSQL and pdf-lib; add object storage rather than a new framework.

1. Sender uploads/exports a final source PDF to private object storage.
2. Server validates PDF magic bytes, parseability, size/page limits and sanitizes the display filename.
3. Server creates immutable document version `v1` with `SHA-256(source bytes)`.
4. Sender places one or more required fields using rendered-page coordinates normalized to `[0,1]` plus page number.
5. Server creates request/recipient records and a random 32-byte bearer token; database stores only `SHA-256(token + server pepper)`.
6. Email includes the raw token URL. GET validates request/recipient state and expiration, then returns a short-lived signed download URL or streams the authorized PDF.
7. Recipient reviews, explicitly accepts a versioned consent statement, creates a draw/type signature and submits field values—not a replacement PDF.
8. In one database transaction, server conditionally claims the recipient from an allowed state, re-reads immutable source bytes, verifies source hash, places fields server-side, hashes final bytes, stores an immutable final object, appends events, and completes status.
9. Sender and recipient receive confirmation and authenticated/token-scoped completed-copy access.
10. Original, final PDF and audit certificate are read-only objects with versioning/retention; later changes create a new request/version.

Do not promise a “digital signature” unless cryptographic certificate signing is actually introduced. Call the MVP an electronic signature with tamper-evident evidence.

## 4. Recommended data model

```text
documents(id, owner_user_id, title, status, created_at, updated_at)
document_versions(id, document_id, version_no, storage_key, byte_size,
  page_count, mime_type, sha256, created_by, created_at, locked_at)
signature_requests(id, document_version_id, owner_user_id, status,
  message, expires_at, sent_at, completed_at, voided_at, created_at, updated_at)
signature_recipients(id, request_id, name, email, role, signing_order,
  status, token_hash, token_expires_at, viewed_at, signed_at, completed_at)
signature_fields(id, recipient_id, type, page_no, x_ratio, y_ratio,
  width_ratio, height_ratio, required, label, sort_order)
signature_values(id, field_id, value_json, signature_image_storage_key,
  created_at)
signature_events(id, request_id, recipient_id, event_type, occurred_at,
  ip_hash_or_address, user_agent, actor_type, evidence_json,
  previous_event_hash, event_hash)
completed_documents(id, request_id, storage_key, sha256,
  certificate_storage_key, created_at)
```

Use enums/check constraints, foreign keys and indexes on owner/status, token hash, expiration, request/recipient and document/version. Avoid cascades that silently erase completed evidence; use a documented retention/anonymization process.

## 5. Lifecycle

Use only states needed by MVP:

```text
DRAFT -> SENT -> VIEWED -> IN_PROGRESS -> SIGNED -> COMPLETED
           |         |           |
           +-------> DECLINED     +-> EXPIRED
           +-------> VOIDED
```

- `SIGNED` means one recipient finished; `COMPLETED` means all required recipients and final artifact generation finished. For single-recipient MVP these can occur within one transaction but remain distinct events.
- `EXPIRED` is derived/enforced from time and terminalized by a job or access attempt.
- `VOIDED` is sender action. `DECLINED` is signer action and should require a reason only if product needs it.
- Do not add negotiation/delegation states for MVP.

Every transition must validate current state. Terminal states reject new values. Completed artifacts are immutable.

## 6. Token and verification design

- 32 cryptographically random bytes, base64url encoded; 128 bits would suffice, 256 is fine.
- Store a keyed/peppered SHA-256 token hash; compare in constant-time where practical.
- Default expiry 7–14 days, sender-configurable within limits.
- Rotate token on resend/revoke; old token becomes invalid.
- Single-recipient token is single-purpose. After completion it may authorize only a restricted confirmation/download flow, or exchange into a separate completed-copy token.
- Rate-limit by IP and token hash prefix; generic 404/expired responses should avoid enumeration details.
- MVP verification levels: bearer link by default; optional access code or email OTP for sensitive documents. Record the method used. SMS/KBA belong later.

## 7. PDF coordinates, hashing and completion

Render pages with PDF.js for placement/review. Store page number and normalized coordinates, not viewport pixels. Record page crop/rotation and transform at render time. The server must place every submitted value against the immutable version and reject missing/unknown fields.

Hash raw source bytes at version creation and verify before finalization. Hash final bytes after server-side placement. Store both in events and certificate. A hash is evidence, not proof by itself; protect the storage object and event records as well.

Certificate contents: request/document/version IDs, title, sender, recipient name/email, timestamps and timezone, consent text/version, authentication method, event timeline, source/final SHA-256, and limited IP/user-agent evidence. Attach as final PDF pages or a separate PDF. Avoid exposing unnecessary IP data to all parties.

## 8. Email and signer UX

Minimum emails:

- Request: verified sender identity, document title, clear CTA, expiry, security guidance and support contact.
- Reminder: same canonical link, sender-controlled cadence, stop after terminal state.
- Completion: sender and signer, completed-copy link/attachment, evidence summary and retention period.
- Void/decline/expiry: affected parties where appropriate.

The signing page should show sender/business identity, document title/page count, expected time, expiry, privacy link, page thumbnails/zoom, “next required field,” clear mobile layout, explicit consent checkbox, draw/type tabs, review/submit confirmation, and a completed-copy action. Provide distinct invalid, expired, voided, already-completed and network-retry states. Do not use the full logged-in navigation on a guest ceremony.

## 9. MVP versus later

### MVP release requirements

- Immutable source/version and private object storage.
- Server-side PDF mutation and final hash.
- One recipient; signature/date/name fields; sender placement.
- Draw and type signature; explicit consent.
- Hashed expiring token, revoke/resend, atomic one-time completion.
- Viewed/signed/completed/voided events with timestamp, IP and user agent.
- Certificate, recipient copy and final read-only download.
- Rate/body limits, robust PDF validation, ownership tests and signing E2E tests.

### Later enterprise enhancements

Multiple ordered/parallel recipients, SMS/KBA, reusable field templates, delegation, organization policies, qualified/certificate-based signatures, webhooks/API, SSO, regional storage, legal holds and advanced evidence export. None is needed for the first customer.

## 10. Required signing test matrix

Automate: valid happy path; expired/tampered/revoked token; duplicate and concurrent submit; altered source object/hash; arbitrary extra field; oversized/malformed/encrypted PDF; deleted/deactivated sender; already-signed refresh; mobile zoom/placement; multi-page rotation; network failure/retry; consent absent; email mismatch under OTP; recipient copy; event/hash/certificate consistency. Add tenant tests proving one sender cannot list, void, download or modify another sender's requests.

Verdict: **1/10 guest-signing readiness**. Disable or clearly beta-gate current sending until the server, not the signer, controls the final artifact.

