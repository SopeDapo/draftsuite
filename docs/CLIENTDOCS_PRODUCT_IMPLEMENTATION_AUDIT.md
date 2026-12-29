# ClientDocs Product Implementation Audit

Audit date: 2026-09-04  
Scope: repository as inspected; no production database, mail account, payment account, DNS, or deployed instance was available. `npm run check` and `npm run build` passed. Runtime claims that require those external systems remain unverified.

## 1. Executive summary

ClientDocs is a coherent early-stage React/Express SaaS, but it is not ready to market as a trustworthy document and e-signature platform. It can create five document types, export browser-generated PDFs, maintain browser-local drafts, track document metadata, manage clients, send email, perform four browser-local PDF operations, and collect payments through several paths. Those are real execution paths, not merely screens.

The release blockers are concentrated rather than requiring a rewrite:

1. The guest-signing server trusts an arbitrary replacement PDF submitted by the signer (`server/routes/signatureRequests.ts:127-166`). This defeats document integrity.
2. Public claims conflict with implementation and privacy disclosures. Signing PDFs are stored in PostgreSQL (`shared/schema.ts:103-104`) while `client/src/pages/Legal.tsx:22` says PDF content is never uploaded. The homepage schema asserts 47 ratings (`client/index.html:51-56`) without a review data source.
3. There are no automated tests, rate limits, upload-size controls, security headers, CSRF mechanism, durable audit trail, or operational observability.
4. SEO is a client-rendered SPA with the same homepage title, description, canonical, Open Graph tags, and SoftwareApplication JSON-LD on every URL (`client/index.html:8-78`). The sitemap includes authenticated routes and omits most public routes/tools.
5. Document records are largely metadata. Source document state is stored in localStorage, while base64 PDFs may be stored in a text/JSON column or signature table. There is no versioned, durable document source or object-storage lifecycle.

Recommendation: pause broad acquisition claims, complete Phase 0 and Phase 1 in the roadmap, then launch around professional invoice/proposal creation plus browser-local PDF tools. Treat guest e-signature as unavailable until server-side integrity, lifecycle, consent, and evidence controls are implemented.

## 2. Architecture overview

| Layer | Current implementation | Evidence |
|---|---|---|
| Frontend | React 19 + Vite 7 SPA, Wouter, TanStack Query, Tailwind/Radix | `package.json`; `client/src/App.tsx` |
| Backend/API | Express 5 JSON API, same Node process serves SPA/API | `server/index.ts`; `server/routes.ts` |
| Database | PostgreSQL via Drizzle ORM; schema push, no migration files found | `server/db.ts`; `drizzle.config.ts`; `shared/schema.ts` |
| Authentication | Passport local and Google OAuth; PostgreSQL session store | `server/auth.ts`; `server/index.ts:78-105` |
| Storage | PostgreSQL text fields/localStorage; no object-storage provider | `shared/schema.ts`; `client/src/lib/draftStorage.ts` |
| PDF generation | jsPDF + autotable for generated documents | `client/src/pages/ProposalGenerator.tsx:307-906` |
| PDF operations | pdf-lib in a Web Worker; browser-local | `client/src/workers/pdfWorker.ts` |
| PDF viewing | Browser iframe/data URL; no dedicated renderer | `client/src/pages/SignDocument.tsx` |
| Signatures | react-signature-canvas; pdf-lib image overlay | `client/src/components/SignaturePad.tsx`; `client/src/pages/SignDocument.tsx` |
| Email | Nodemailer SMTP templates | `server/services/emailService.ts` |
| Jobs | In-process node-cron reminder scan every 15 minutes | `server/services/reminderScheduler.ts` |
| Billing | PayPal subscription/manual, USDT manual approval, Monnify | `server/routes/payments.ts`; `server/routes/monnify.ts` |
| Analytics | Export counts and tracking-pixel views only; no acquisition/product analytics SDK | `server/routes.ts:30-98`; `server/routes/documentTracking.ts:503-543` |
| Deployment | Single Node artifact, PostgreSQL, reverse proxy assumed | `script/build.ts`; `server/static.ts`; `docs/PRODUCTION_DEPLOYMENT.md` |

Request flow: SPA -> cookie-authenticated `/api/*` -> Express route middleware -> Drizzle/PostgreSQL. PDFs are normally created/modified locally. Email and signature-request flows upload base64 PDF data to the API. The reminder scheduler runs inside every server process, with no distributed lock.

### Route inventory

Public UI: `/`, `/login`, `/forgot-password`, `/reset-password`, `/pricing`, `/about`, `/contact`, `/terms`, `/privacy`, `/sign/:token`, `/payment/success`, `/payment/pending`.

Authenticated UI: `/dashboard`, `/documents`, `/clients`, `/clients/:id`, `/follow-ups`, `/drafts`, `/generator`, `/pdf-tools` and four tool routes, `/checkout`.

Admin UI routes are only protected by the generic client `ProtectedRoute`, but server admin APIs correctly apply `requireAdmin` globally (`server/routes/admin.ts:10`) or explicitly in `server/routes/adminPayments.ts`. The UI should still use an admin guard to avoid misleading access.

## 3. Current capabilities

### Fully implemented at code-path level

- Email/password signup, login, logout and expiring reset tokens.
- Google OAuth flow, conditional on credentials.
- Tenant-filtered client CRUD (`server/routes/clients.ts`).
- Tenant-filtered tracked-document CRUD and status metadata (`server/routes/documentTracking.ts`).
- Manual and scheduled reminders, subject to SMTP and a live process.
- Browser-local merge, page extraction (“split”), text watermark, and visual signature stamping.
- Five editable templates: proposal, service agreement, NDA, invoice, quotation (`client/src/types/templates.ts:3,101-130`).
- jsPDF download and 30-second local draft save (`client/src/pages/ProposalGenerator.tsx:159,307-906`).
- Production compilation. TypeScript check and production build passed on the audit date.

“Fully implemented” here means the path is present and internally connected, not that production dependencies or edge cases were validated.

### Partially implemented

- Document management: records title/client/amount/status and sometimes base64 PDF in metadata, but no canonical editable server document, versioning, archive state, or reliable regeneration.
- Email sharing: sends a client-supplied base64 attachment and optional tracking pixel, but has no attachment limit, queued retry, delivery state, or ownership binding for a supplied reminder ID (`server/routes/email.ts:62-88`).
- Autosave: localStorage only; every 30 seconds; not cross-device, recoverable, quota-aware, or encrypted.
- PDF signing tool: places signatures using clicks on a blank container rather than rendered PDF pages; worker always draws on page 1 (`client/src/workers/pdfWorker.ts:84-101`).
- Guest e-signature: guest access exists, but evidence and integrity are inadequate. See the dedicated report.
- Billing: multiple real routes exist, but provider configuration/live flows were not validated. PayPal API calls contain sandbox URLs in create/cancel paths even when production (`server/routes/payments.ts`).
- Tracking: an email image records opens, not document review; mail proxy/image blocking make it approximate.

### Missing

- Estimates and receipts as distinct types; generic document; uploaded-PDF library; archive/version history.
- Discount fields, per-line tax, payment links/collection, organization/workspace and reusable brand profile.
- Compress, convert, rotate, reorder, delete pages, image watermark UI, annotate, forms, password/unlock, OCR.
- Object storage, malware scanning, retention/deletion jobs and backups documented in code.
- Product/acquisition analytics, consent-aware telemetry, error monitoring and health checks.
- Automated unit, integration, browser, visual, PDF, billing, tenant-isolation and signing tests.

### Broken, misleading, dead, or legacy

- `server/storage.ts` is unused in-memory scaffolding; production auth uses Drizzle.
- `crypto` package dependency is unnecessary because Node's built-in module is used.
- Subscription columns named `stripeCustomerId`/`stripeSubscriptionId` store PayPal/Monnify identities (`server/routes/payments.ts`, `server/routes/monnify.ts`).
- The sitemap presents `/generator` and `/pdf-tools` as crawl targets although both redirect unauthenticated visitors to login (`client/src/App.tsx`).
- Sitemap only lists the PDF-tool index, while tool detail routes are absent and also auth-gated.
- HTML structured data advertises E-signatures and an aggregate rating unsupported by a review system (`client/index.html:51-65`). Remove until verifiable.
- Legal/privacy copy says PDF files are never uploaded, contradicted by email and signing endpoints accepting/storing base64 PDFs.

## 4. Document workflow assessment

| Capability | Assessment |
|---|---|
| Create/edit/preview | Functional single-page live editor for five templates |
| Autosave/drafts | Partial: localStorage every 30s; manual save; no account sync |
| PDF generation/download | Functional via hand-coded jsPDF paths |
| Share/email | Pro-only, attachment email; operationally unverified |
| Duplicate/delete/status | Metadata record functions exist; duplication may copy large base64 metadata |
| Client association | Client CRUD exists; document association supported |
| Branding | Per-document logo only; no persistent business profile/custom color system |
| Currency/tax/items | Invoice and quotation support currencies/items; invoice tax only; no discounts |
| Signatures/audit | Unsafe partial implementation; no reliable evidence record |
| Reminders/activity | Reminders exist; no general immutable activity history |

Professional-quality risk is high. Each template has a separate manually coded PDF routine, so visual preview and export can diverge. The fixed A4 coordinates and manual `yPos` handling in `ProposalGenerator.tsx:320-895` make long prose, long addresses, large item counts, and multi-page continuation headers/footers fragile. There are no pagination, widow/orphan, snapshot, or visual-regression tests. Dates use locale strings, reducing deterministic parsing/formatting. Default content is realistic demo content and can accidentally be sent unchanged.

The experience is closer to a useful form than a finished document workspace: users must re-enter identity/brand details, drafts are device-local, and document records do not preserve an editable canonical version.

## 5. PDF capabilities and architecture

| Tool | Classification | Notes |
|---|---|---|
| Merge | Implemented | All buffers loaded and copied in worker |
| Extract/split | Implemented, naming mismatch | Produces one selected-page PDF, not multiple files |
| Text watermark | Implemented | Every page, fixed style |
| Sign PDF | Partially implemented/broken placement | Blank click plane; first page only; display coordinates are not PDF coordinates |
| Image watermark | Backend/library-only unused | Utility exists in `pdfUtils.ts`, no route/UI |
| Preview | Partial | Native iframe only in guest signing; sign tool does not render PDF |
| Other listed tools | Missing | No compress/convert/rotate/reorder/delete/annotate/forms/password/OCR |

Files stay client-side for the four tools, which is private and avoids server cost. However, type checking accepts a `.pdf` extension alone (`client/src/hooks/usePdfFiles.ts:11`), there is no size/page limit, and entire documents are duplicated in memory. Malformed/encrypted/huge files can exhaust browser memory. Object URLs are revoked on reset, but not consistently on component unmount or result replacement. Browser/mobile compatibility is untested.

## 6. Authentication and guest workflows

Account-required routes include all creation and PDF tools, even though browser-local PDF operations do not need an account. Guest signing works by a bearer URL. Sessions are PostgreSQL-backed, HTTP-only, Secure in production, SameSite=Lax, and 30 days rolling.

Important risks:

- A hard-coded session-secret fallback exists (`server/index.ts:88`); production startup must fail if absent.
- Production auth diagnostics log the raw Cookie header (`server/routes/auth.ts:226-243`), exposing session identifiers to logs.
- No login/signup/reset/signing rate limits, CAPTCHA escalation, account lockout, or email verification.
- State-changing cookie-authenticated APIs have no explicit CSRF tokens. SameSite=Lax helps but is not a complete documented control.
- No guest upload/storage lifecycle exists because guest PDF tools are auth-gated.

## 7. Security and privacy findings

### P0

- Arbitrary signed-document replacement and absent immutable source hash in guest signing.
- False privacy disclosure: signing/email upload PDF content despite “never uploaded” claims.
- Payment verification must bind provider transaction, amount, currency, expected plan and authenticated user/reference. In particular, Monnify verification activates the current user based on fetched transaction metadata without a locally created pending transaction record (`server/routes/monnify.ts:160-218`).
- Production must reject missing session secret and must stop logging Cookie headers.

### P1

- Add global request/body and per-route base64 limits. Default `express.json()` limit is unsuitable for normal PDFs and likely rejects them near 100 KB; increasing it without per-flow constraints creates DoS risk (`server/index.ts:35`).
- Add Helmet/CSP/frame rules, rate limits, origin/CSRF strategy, normalized validation schemas, and safe error responses.
- Manual reminder send updates by arbitrary `reminderId` without `userId` in the update predicate (`server/routes/email.ts:87`): cross-tenant state mutation is possible for a known UUID.
- Document/signature blobs in PostgreSQL lack retention, encryption-at-rest policy, access audit and deletion semantics.
- Statuses are free text and updates accept loosely validated bodies; enforce enums/transitions.

Tenant filters are generally present in document/client CRUD and signature-request creation/listing. This positive boundary is not backed by tests.

## 8. Performance findings

Production build results:

- Main JS: 1,858.16 KB minified / 593.86 KB gzip.
- PDF worker: 522.22 KB.
- CSS: 139.92 KB / 21.86 KB gzip.
- Hero image: 1,090.25 KB.
- Vite emitted a >500 KB chunk warning.

Most non-PDF page imports in `client/src/App.tsx` are eager, so public landing pages pay for dashboard/generator/admin dependencies. PDF pages are lazy, which is good, but the main bundle still includes jsPDF/html2canvas and broad UI code. Google Fonts are render-path third-party requests. The SPA has no SSR/prerender, making SEO content and LCP more fragile. Priorities: lazy-load authenticated/admin/generator routes, optimize hero image, subset/self-host fonts, pre-render public pages, and add immutable caching for hashed assets.

## 9. Data model and technical debt

- No organizations/tenants beyond `userId`; teams cannot safely emerge without schema work.
- `amount` and `metadata` are text rather than numeric/JSONB; reporting and indexing are unreliable.
- No explicit indexes on common `userId`, status, due-date, reminder-date or signature-status queries beyond primary/unique constraints.
- Signature request combines request, recipient, signature and document blob, preventing multiple recipients/fields/versions.
- Status strings have inconsistent domains (`pending/signed/expired` versus document statuses) and no DB constraints.
- `updatedAt` is application-maintained and absent from several tables.
- Cascade deleting a user destroys signature evidence and signed blobs, which may conflict with retention obligations; define a deliberate policy.
- No checked-in migration history was found; `db:push` alone is inadequate for controlled production change.

## 10. Scorecard

| Area | Score | Reason |
|---|---:|---|
| Document creation UX | 6/10 | Five useful live editors, but repeated setup and local-only drafts |
| Document quality | 4/10 | Hand-coded export works; long/multi-page cases untested and fragile |
| PDF tooling | 4/10 | Four local tools; sign placement is misleading and many basics absent |
| E-signature capability | 2/10 | Guest route exists but lacks integrity/evidence |
| Guest signing readiness | 1/10 | Must not be exposed in current form |
| SEO | 2/10 | Single global metadata/canonical and auth-gated sitemap targets |
| Performance | 4/10 | Builds, workers/lazy PDF routes help; main bundle and hero are large |
| Mobile UX | 4/10 | Responsive classes exist; PDF review/placement is weak and untested |
| Security | 3/10 | Basic auth/tenant predicates exist; serious signing/session/payment gaps |
| Privacy | 2/10 | Browser-local tools help, but disclosures contradict stored/uploaded PDFs |
| Onboarding | 4/10 | Signup is simple; no guided identity/brand setup or server sample draft |
| Conversion readiness | 3/10 | Value proposition exists; trust and proof claims undermine purchase |
| Billing readiness | 3/10 | Several integrations, but provider/live/idempotency consistency unverified |
| Analytics | 2/10 | Export/open counts only; no funnel/source events |
| Test coverage | 0/10 | No test script or test files found |
| Overall first-sale readiness | 3/10 | A focused stabilization cycle can make the core sellable |

Overall production-readiness score: **3/10**. First-sale readiness score: **3/10**. The score reflects blockers in trust, signing integrity, payment assurance and verification—not an absence of useful product code.

