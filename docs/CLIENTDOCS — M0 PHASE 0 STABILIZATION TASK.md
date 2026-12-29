# CLIENTDOCS — M0 PHASE 0 STABILIZATION TASK

You are working on the ClientDocs codebase.

This is a **focused implementation task**, not another broad audit and not a feature-development sprint.

The objective is:

> **Make ClientDocs safe and truthful enough to expose publicly by resolving the known Phase 0 blockers identified in the existing audits.**

Do not redesign the application.

Do not rebuild the architecture.

Do not add new product functionality.

Do not begin the new Smallpdf-inspired e-signature implementation yet.

Do not work on broad SEO landing pages, templates, onboarding, analytics, teams, AI, OCR, or new PDF utilities.

Only address the specific critical issues defined below.

---

# SOURCE OF TRUTH

The repository has already been audited.

The known critical findings include:

1. The existing guest e-signature implementation allows the signer/client to submit an arbitrary replacement final PDF.
2. Public privacy language says PDFs are never uploaded, while email/signature workflows do upload/store PDFs.
3. Structured data advertises an unsupported aggregate rating of 47 ratings.
4. Testimonials/outcome claims may lack verifiable provenance.
5. Production has a fallback session secret.
6. Authentication diagnostics log raw Cookie headers.
7. Manual reminder updates are not sufficiently bound to the authenticated user.
8. There are no meaningful route-specific rate limits.
9. PDF/base64 upload/request-size handling is unsafe/incomplete.
10. Security headers/CSP baseline is incomplete.
11. CSRF/origin handling is undocumented/incomplete.
12. Private/token/authenticated pages can be indexed incorrectly.
13. Sitemap contains authenticated/private routes.
14. Payment activation paths require stronger transaction/user/plan/amount/idempotency binding.
15. Current e-signature marketing should not imply secure/evidence-grade signing while the existing signing implementation is unsafe.

Your job is to implement fixes for these findings and verify them.

---

# IMPORTANT TASK BOUNDARY

## DO NOT IMPLEMENT YET

Do not implement:

- new e-signature database architecture
- multiple signees
- sender-as-signee
- signing order
- PDF.js field editor
- immutable signature document versions
- signing certificates
- signature audit ledger
- object-storage migration
- server-side signature finalization
- SEO landing-page expansion
- anonymous PDF tools
- server-backed document drafts
- business profile
- invoice/proposal redesign
- analytics
- onboarding
- new payment providers
- new PDF tools

Those belong to later milestones.

The only e-signature work allowed in this task is:

> **Make the current unsafe send-for-signature functionality unavailable or clearly beta-disabled so it cannot be marketed or used as a secure signature workflow.**

Preserve code where reasonable because it may be useful as reference for the future rebuild.

---

# TASK 1 — DISABLE / BETA-GATE UNSAFE SIGNATURE REQUESTS

The current public signing endpoint trusts a signer-submitted `signedDocumentData` as the final document.

This is unsafe.

Locate the existing implementation, especially:

- `server/routes/signatureRequests.ts`
- `client/src/components/SendForSignatureDialog.tsx`
- `client/src/pages/SignDocument.tsx`
- related buttons/routes/marketing copy

Implement the safest minimal temporary behavior.

Preferred approach:

- prevent users from creating new signature requests through the normal production UI;
- prevent unsafe finalization from being represented as production-ready;
- remove or hide product marketing that presents this feature as secure e-signature;
- preserve the existing code where practical for reference;
- add a clearly documented feature flag or disabled state if appropriate.

If the public token route remains accessible for legacy/testing reasons:

- ensure it cannot be indexed;
- ensure the UI clearly identifies it as unavailable/beta if appropriate;
- do not silently pretend it provides secure completion.

Do not build the replacement signature architecture in this task.

---

# TASK 2 — REMOVE UNSUPPORTED RATING STRUCTURED DATA

Audit:

`client/index.html`

The previous audit found an `aggregateRating` claiming 47 ratings without a repository-backed review source.

Remove:

- unsupported `aggregateRating`
- any related structured-data values that imply reviews which cannot be verified

Keep valid Organization / SoftwareApplication schema only if each claim is supported by current product behavior.

Do not invent replacement ratings.

---

# TASK 3 — REVIEW TESTIMONIAL AND OUTCOME CLAIMS

Inspect homepage and marketing components, including:

- `TestimonialsSection`
- hero copy
- pricing copy
- feature sections
- legal/privacy pages
- structured data

Identify statements such as:

- customer testimonials
- named customer quotes
- rating claims
- usage statistics
- “3x faster”
- “close more deals”
- legally binding / secure signing claims
- similar measurable or trust-sensitive assertions

For each claim:

- preserve it only if the repository provides credible evidence/source;
- otherwise remove or rewrite it as a factual product capability rather than an unsupported outcome.

Do not add fake testimonials or placeholder social proof.

The product should be able to launch honestly with zero testimonials if necessary.

---

# TASK 4 — CORRECT PDF PRIVACY LANGUAGE

The application currently has a privacy contradiction:

Some browser PDF tools process documents locally, but email/signature workflows upload PDF content.

Fix the public wording so it clearly distinguishes the two behaviors.

Recommended concept:

## Browser-local PDF tools

Files processed entirely by browser-local utilities do not need to be uploaded to ClientDocs servers.

## Cloud features

When the user explicitly uses server-dependent functionality, such as emailing/uploading/signature-related features, the document may be transmitted and processed/stored by ClientDocs infrastructure.

Do not claim:

> “PDF files are never uploaded”

unless every relevant path actually guarantees that.

Review at least:

- Legal page
- Privacy page
- homepage privacy/security sections
- PDF tool copy
- signing copy
- FAQ
- structured data if relevant

Keep wording concise and accurate.

Do not make legal guarantees beyond the implementation.

---

# TASK 5 — PRODUCTION SESSION SECRET HARDENING

Inspect session configuration in:

`server/index.ts`

The previous audit found a hard-coded/fallback session secret.

Required behavior:

- development/test may use explicitly configured local behavior if appropriate;
- production MUST fail startup if the required session secret is missing;
- never silently fall back to a known/default production secret.

Use environment validation.

Provide a clear startup error explaining the missing required variable without leaking secrets.

Also check for similar critical secret fallbacks elsewhere.

Do not print secret values.

---

# TASK 6 — REMOVE RAW COOKIE / SESSION LOGGING

Inspect:

`server/routes/auth.ts`

and all other auth/server diagnostic logging.

The audit found raw Cookie headers being logged.

Remove logging of:

- raw Cookie header
- session cookie values
- authorization tokens
- reset tokens
- signing tokens
- payment secrets
- passwords
- sensitive environment variables

Keep useful diagnostic logging such as:

- route
- status
- anonymous request ID
- generic auth success/failure

Do not expose credentials or tokens.

Search the whole repository for similar logging patterns.

---

# TASK 7 — FIX REMINDER CROSS-TENANT UPDATE

Inspect the manual reminder path around:

`server/routes/email.ts`

The previous implementation updates a reminder using a supplied `reminderId` without sufficiently binding the update predicate to the authenticated user.

Fix it so:

- authenticated user can only modify/send/update reminders belonging to them;
- ownership is checked server-side;
- a known UUID belonging to another user cannot alter its state;
- failure returns an appropriate generic 404/403 response without leaking another tenant's resource existence unnecessarily.

Review related reminder endpoints for the same pattern.

Do not rely only on frontend restrictions.

---

# TASK 8 — REQUEST AND PDF SIZE LIMITS

Current base64/PDF handling lacks a safe size strategy.

Implement a clear limit strategy.

Review:

- Express JSON body parsing
- email attachment endpoint
- signature endpoints
- PDF upload paths
- any base64 document payloads

Requirements:

- global JSON limit should remain reasonably conservative;
- routes intentionally receiving PDFs may use explicit higher, documented limits;
- reject oversized files before unnecessary processing where possible;
- validate content and declared size where appropriate;
- return understandable client errors;
- avoid unbounded base64 memory consumption.

Do not simply set the entire API to something excessive such as hundreds of MB.

Create named configuration/constants for relevant limits.

Document the chosen limits.

---

# TASK 9 — PDF INPUT VALIDATION BASELINE

For any server endpoint currently accepting PDFs/base64 PDF content:

Implement reasonable validation appropriate to this phase.

At minimum consider:

- payload required
- valid base64 decoding
- PDF magic bytes `%PDF-`
- configured maximum byte size
- malformed data handling
- sanitized/display-safe filenames if filenames are accepted

Do not implement full malware scanning or object storage in this task.

The objective is a safe baseline, not enterprise document security.

---

# TASK 10 — RATE LIMITING

Implement focused rate limiting.

At minimum cover sensitive/public endpoints such as:

- login
- signup
- forgot/reset password
- Google auth initiation/callback if appropriate
- public signing/token access if it remains enabled
- signature submission if legacy route remains
- payment verification callbacks where user-triggered
- email/reminder sending

Use sensible limits and do not create a global rate limit so strict that normal application use breaks.

Requirements:

- use IP-based limiting as baseline;
- where useful combine with account/token context;
- return HTTP 429 appropriately;
- avoid logging sensitive token values;
- make proxy configuration (`trust proxy`) explicit if deployment sits behind reverse proxy.

Document values and rationale.

---

# TASK 11 — SECURITY HEADERS

Introduce a baseline HTTP security-header strategy.

Prefer a maintained solution such as Helmet if compatible with the current stack.

Review:

- CSP
- `X-Content-Type-Options`
- frame protections
- referrer policy
- HSTS behavior in production
- cross-origin resource policies where appropriate

Be careful with CSP because the application may use:

- Google OAuth
- external fonts
- inline/data/blob URLs for PDFs/images
- payment providers

Do not blindly enable a CSP that breaks production.

If the exact final CSP requires deployment validation, implement a sensible baseline and clearly document remaining external origins.

---

# TASK 12 — CSRF / ORIGIN POLICY

The application uses cookie-backed authentication.

Review every state-changing authenticated API path.

Establish an explicit policy.

At minimum:

- verify SameSite/Secure cookie configuration;
- validate Origin/Referer for state-changing browser requests where appropriate;
- document whether explicit CSRF tokens are required by this architecture;
- prevent obvious cross-site state-changing requests.

Do not add a large custom security framework unnecessarily.

The final implementation should make the policy explicit rather than relying accidentally on browser defaults.

---

# TASK 13 — PRIVATE ROUTE INDEXING

Private/token pages should not be indexable.

Review routes including:

- `/login`
- forgot/reset password pages
- `/sign/:token`
- payment success/pending pages
- dashboard
- documents
- clients
- drafts
- checkout
- admin
- other authenticated pages

Implement an appropriate combination of:

- `noindex,nofollow` metadata
- `X-Robots-Tag` for sensitive server/token responses where appropriate
- sitemap exclusion

Particularly:

`/sign/:token`

must never create search-engine index entries containing signing URLs.

---

# TASK 14 — CLEAN THE SITEMAP

Inspect:

`public/sitemap.xml`

Remove:

- authenticated routes
- dashboard routes
- generator routes that require login
- PDF-tool routes that require authentication
- tokenized/private URLs
- login/reset URLs

For now, include only genuinely public indexable routes that provide public content.

Do not yet create the future SEO architecture.

This task is sitemap correctness only.

If a generated route registry already exists, reuse it; otherwise keep the solution minimal.

---

# TASK 15 — ROBOTS BASELINE

Review:

`public/robots.txt`

Ensure private/authenticated/system areas are appropriately discouraged from crawling.

Do not rely solely on robots.txt for sensitive pages.

Remember:

- `robots.txt` controls crawling;
- `noindex` controls indexing.

Tokenized and private pages still require appropriate response/page metadata.

---

# TASK 16 — PAYMENT VERIFICATION HARDENING

Do NOT redesign billing.

Do NOT add providers.

Review the existing payment integrations, especially:

- `server/routes/payments.ts`
- `server/routes/monnify.ts`
- PayPal flows
- manual payment activation where applicable
- webhook/verification logic
- subscription entitlement writes

The Phase 0 objective is to ensure a client cannot easily activate an incorrect subscription.

For automated payment verification, ensure activation is bound to:

- a locally expected/pending transaction where applicable;
- authenticated user or trusted transaction reference;
- expected plan;
- expected amount;
- expected currency;
- provider transaction/reference;
- successful provider status.

Add idempotency behavior so replaying the same successful transaction cannot repeatedly mutate entitlement or create duplicate effects.

Audit cancellation/expiry write paths for obvious inconsistencies.

If a provider path cannot be safely verified because production credentials/account behavior are unavailable:

- harden everything possible in code;
- clearly mark the external verification requirement in the report;
- do not claim it is production-verified.

Pay particular attention to any sandbox endpoint accidentally used in production mode.

---

# TASK 17 — STATUS / INPUT VALIDATION QUICK PASS

Without redesigning the schema, review Phase-0-sensitive endpoints for loosely trusted user input.

Add lightweight schema validation where missing for:

- auth
- reminders
- payment verification requests
- email payloads
- signature request paths that remain
- IDs/statuses used in state transitions

Do not perform a full repository-wide validation rewrite.

Focus on exploitability and production safety.

---

# TASK 18 — DO NOT BREAK BROWSER-LOCAL PDF PRIVACY

The existing browser-local PDF operations are a positive architecture choice.

Do not migrate those operations server-side.

Do not upload files simply to make validation easier.

Preserve browser-local processing for tools that already work locally.

---

# TESTING REQUIREMENTS

Add tests appropriate to every Phase 0 change.

At minimum, create automated coverage for critical fixes where feasible.

## Required security regression tests

### Reminder tenant isolation

- User A creates/owns reminder A.
- User B attempts to update/send reminder A by UUID.
- Request must fail.
- Reminder A must remain unchanged.

### Production secret

- production configuration with missing session secret fails startup/config validation.

### Sensitive logging

Where practical verify logger helpers do not serialize cookie/token/password values.

### Request limits

- normal allowed PDF request succeeds validation;
- oversized request fails with expected status;
- malformed base64/PDF fails safely.

### Rate limits

- repeated abuse reaches HTTP 429;
- normal requests remain usable.

### Payment idempotency

- one valid transaction activates expected entitlement once;
- replay does not create duplicate effects;
- wrong amount/plan/reference does not activate subscription.

### Private indexing

Verify private/token routes emit or contain appropriate noindex behavior where testable.

Do not create superficial tests that merely assert implementation details.

Test security behavior.

---

# BUILD VERIFICATION

Before finishing:

Run all available:

- TypeScript/type checks
- lint if configured
- automated tests
- production build

Resolve issues introduced by this task.

Do not ignore warnings that represent actual security/runtime failure.

---

# REQUIRED DOCUMENTATION OUTPUT

Create:

`CLIENTDOCS_M0_STABILIZATION_REPORT.md`

in the repository root.

The report must include:

# 1. Executive summary

State whether M0 is:

- PASS
- PASS WITH EXTERNAL VERIFICATION REQUIRED
- FAIL

Do not declare PASS if known Phase 0 issues remain.

---

# 2. Findings addressed

For every original Phase 0 issue list:

- Original finding
- Status
- Files changed
- What was implemented
- Verification performed

Use:

- FIXED
- MITIGATED
- DISABLED
- EXTERNAL VERIFICATION REQUIRED
- NOT FIXED

---

# 3. E-signature temporary state

Clearly explain:

- whether send-for-signature is disabled/beta-gated;
- whether legacy public links still function;
- what security limitations remain;
- confirmation that no marketing presents the legacy path as production-grade e-signature.

Explicitly state:

> The future multi-signee/self-signing rebuild has NOT been implemented in M0.

---

# 4. Privacy/marketing corrections

Document:

- rating changes
- testimonial/outcome changes
- PDF privacy-language changes
- e-signature copy changes

Quote only short excerpts where useful.

---

# 5. Security changes

Document:

- secret enforcement
- sensitive logging removal
- reminder tenant isolation
- request limits
- PDF validation
- rate limits
- security headers
- CSRF/origin approach

Include affected file paths.

---

# 6. Payment hardening

For each existing provider document:

- how local intent is created
- how verification is bound
- how amount/currency/plan/user are checked
- how replay/idempotency is handled
- any production provider behavior that could not be verified

Be explicit.

---

# 7. SEO/private route cleanup

Document:

- noindex coverage
- sitemap changes
- robots changes
- token/private route behavior

Do not report future SEO work as completed.

---

# 8. Tests added

List test files and exact behaviors covered.

Report actual test results.

---

# 9. Build results

Report:

- type-check result
- test result
- lint result if available
- production build result

---

# 10. Remaining risk

List only genuine remaining M0 issues.

Also separately list known later-phase work such as:

- durable documents
- saved business profile
- Invoice/Proposal PDF quality
- object storage
- new e-signature architecture
- multi-signee signing
- SEO/public tools

Do not confuse later work with failed M0 work.

---

# 11. M0 exit decision

Answer explicitly:

## Is ClientDocs safe enough to proceed to M1 implementation?

YES / NO

Then explain why.

If NO, identify the exact unresolved blockers.

---

# IMPLEMENTATION PRINCIPLES

While completing this task:

- make targeted changes;
- prefer existing architecture;
- do not introduce large dependencies without necessity;
- keep changes reviewable;
- avoid unrelated refactors;
- preserve working functionality;
- add comments only where they explain security behavior;
- do not hide errors with broad catch blocks;
- do not weaken type safety;
- do not fake production verification;
- do not mark something fixed solely because a UI button was hidden if the vulnerable API remains dangerously reachable.

Where a vulnerability is removed by disabling a route, verify the server-side path as well as the UI.

---

# DEFINITION OF DONE

M0 is done only when:

1. The unsafe current e-signature cannot be sold or normally used as a trusted signature workflow.
2. Unsupported rating/proof claims are removed or verified.
3. Privacy copy accurately reflects real PDF processing.
4. Production cannot use a known/default session secret.
5. Sensitive auth/session values are no longer logged.
6. Reminder ownership is enforced server-side.
7. Sensitive endpoints have sensible request limits and rate limits.
8. Existing PDF-upload endpoints have baseline validation.
9. Security headers and origin/CSRF policy are explicit.
10. Private/token routes are not intended for indexing.
11. Sitemap only lists legitimate public pages.
12. Automated payment activation is strongly bound and replay-resistant in code.
13. Critical regression tests exist.
14. Type-check/tests/build pass.
15. `CLIENTDOCS_M0_STABILIZATION_REPORT.md` accurately documents the result.

Do not move on to M1 or the new signature architecture.

Stop after completing and documenting M0.