# ClientDocs Implementation Roadmap

Complexity: XS < 0.5 day, S 1–2 days, M 3–5 days, L 1–2 weeks, XL > 2 weeks for one engineer; estimates exclude external review/provider delays.

## Phase 0 — Critical bugs and security

| Priority/task | Reason | Affected files | Dependencies | Size | Impact |
|---|---|---|---|---:|---|
| P0 disable/beta-gate send-for-signature | Current guest can replace final PDF | `server/routes/signatureRequests.ts`, `client/src/components/SendForSignatureDialog.tsx`, marketing copy | None | XS | Prevents invalid trust promise |
| P0 correct privacy/rating/testimonial claims | Current disclosures conflict with storage; unsupported rating is reputational/SEO risk | `client/index.html`, `Legal.tsx`, `Privacy.tsx`, home sections, pricing | Product decision | S | Restores buyer trust |
| P0 production secret/cookie logging hardening | Default secret and raw Cookie log risk sessions | `server/index.ts`, `server/routes/auth.ts` | Deployment env | XS | Protects accounts |
| P0 verify billing bindings/idempotency | Prevent wrong-user/amount/plan activation and duplicate webhook effects | `payments.ts`, `monnify.ts`, schema | Provider test accounts | M | Protects revenue/access |
| P0 request/upload limits and validation | Base64 PDFs otherwise fail at default limit or enable memory DoS | `server/index.ts`, email/signature routes, new schemas | Product file limits | M | Reliable secure uploads |
| P0 close reminder IDOR | Update reminder only where ID and authenticated user match | `server/routes/email.ts:87` | None | XS | Tenant isolation |
| P0 security baseline | Helmet/CSP, rate limits, auth/sign token throttling, documented CSRF/origin policy | `server/index.ts`, auth/public routes | Proxy config | M | Reduces common attacks |

Exit: security review passes; signing disabled or secure; claims corrected; payment activation cannot be forged/replayed; secrets validated.

## Phase 1 — First-sale blockers

| Priority/task | Reason | Affected files | Dependencies | Size | Impact |
|---|---|---|---|---:|---|
| P1 select and validate primary payment provider | Current paths are numerous and live behavior unproven | checkout/pricing, payment routes, deployment docs | Provider credentials/webhooks | M | Confident paid conversion |
| P1 canonical document/draft storage | localStorage is not durable/cross-device | `shared/schema.ts`, new migration/routes, generator/drafts | Storage decision | L | Prevents lost customer work |
| P1 saved business/brand profile | Removes repeated identity/logo setup | schema, generator/templates, onboarding | Canonical drafts | M | Faster first value |
| P1 harden invoice/proposal PDF layout | Long text/items/page headers/footers/pagination | `ProposalGenerator.tsx`, template fixtures | Product design | L | Professional send-ready output |
| P1 focused automated suite | No current regression safety | package scripts, test config, auth/document/payment tests | Test stack selection | L | Release confidence |
| P1 object storage/retention/backup policy | DB base64 is costly and privacy-uncontrolled | schema, PDF/email flows, deployment docs | Storage provider | L | Data durability/privacy |
| P1 email delivery verification | Ensure branded sender, SPF/DKIM/DMARC, retries and state | email service/routes/templates | Domain/SMTP | M | Documents reach clients |
| P1 monitoring/health/backup restore drill | Failures currently invisible | server/deployment | Hosting access | M | Operational trust |

Exit: a new user can create, save, reopen, export and email a polished invoice/proposal; a live test payment grants/cancels entitlement; critical tests and restore drill pass.

## Phase 2 — Guest e-signature MVP

| Priority/task | Reason | Affected files | Dependencies | Size | Impact |
|---|---|---|---|---:|---|
| P2 split request/recipient/field/version/event models | Existing single table cannot express evidence/lifecycle | `shared/schema.ts`, migrations | Object storage | L | Sound domain foundation |
| P2 immutable source + SHA-256 | Bind signature to exact document | server signing service/storage | Version model | M | Tamper evidence |
| P2 PDF.js sender/signer renderer + normalized fields | Current blank plane/fixed last-page stamp is unusable | generator/sign pages/new components | PDF renderer | XL | Credible placement/review |
| P2 hashed expiring tokens/revoke/resend | Secure bearer access | signing routes/email/schema | Recipient model | M | Safe guest flow |
| P2 explicit consent + draw/type | Capture intent and accessible signature choice | sign page/signature component | UX copy review | M | Evidence and usability |
| P2 atomic server-side finalization | Never trust client final PDF; prevent races | signing service/routes | Fields/storage/hash | L | Core integrity |
| P2 event ledger/certificate/final copy | Evidence and completion confidence | schema/service/email | Finalization | L | Dispute readiness |
| P2 signing security/E2E suite | Validate malicious and lifecycle cases | test suite | All above | L | Public-launch gate |

Exit: one-recipient, no-account signing passes the complete test matrix in `CLIENTDOCS_ESIGNATURE_AUDIT.md`; final artifacts are immutable and server-generated.

## Phase 3 — SEO acquisition foundation

| Priority/task | Reason | Affected files | Dependencies | Size | Impact |
|---|---|---|---|---:|---|
| P3 prerender/SSR public routes + per-page head | Global canonical/metadata blocks discoverability | Vite/server/app/public pages | Hosting choice | L | Indexable pages |
| P3 robots/sitemap/404/canonical policy | Current sitemap contains auth gates | `public/*`, server static/proxy | Public route registry | S | Clean crawl signals |
| P3 anonymous browser-local PDF tools | Deliver value before signup without server document exposure | `App.tsx`, PDF layouts/gating | Abuse/privacy copy | M | Search traffic/activation |
| P3 invoice/proposal template landing pages | Highest fit with existing functionality | new public routes/content/templates | Quality fixtures | L | High-intent acquisition |
| P3 performance split/hero optimization | 594 KB gzip main bundle, 1.09 MB hero | `App.tsx`, assets/build config | None | M | CWV/mobile conversion |
| P3 Search Console + Web Vitals baseline | Measure actual index/performance | deployment/analytics | Domain access | S | Feedback loop |

Exit: unique rendered metadata/content, accurate sitemap/status codes, four useful public tools/pages, and mobile Lighthouse/field baseline.

## Phase 4 — Conversion optimization

| Priority/task | Reason | Affected files | Dependencies | Size | Impact |
|---|---|---|---|---:|---|
| P4 first-run invoice/proposal path | Reduce 15+ interactions and repeated setup | login/dashboard/generator | Business profile | M | Faster activation |
| P4 minimal event taxonomy | Cannot measure funnel today | client/server analytics layer | Privacy policy/vendor | M | Evidence-based iteration |
| P4 lifecycle email | Welcome, first document, incomplete checkout; no spam | email service/jobs | Event taxonomy | M | Activation/recovery |
| P4 guest-to-account conversion | Save history/templates after anonymous value | tools/auth/draft import | Anonymous tools | M | Signup conversion |
| P4 pricing/checkout clarity experiments | Simplify providers and expectations | pricing/checkout | Validated billing | S | Paid conversion |

Events: `landing_view`, `tool_started`, `pdf_uploaded`, `tool_completed`, `signup_started`, `signup_completed`, `document_created`, `document_exported`, `signing_request_created`, `signing_link_opened`, `document_signed`, `document_completed`, `pricing_viewed`, `checkout_started`, `subscription_started`. Record no document content and minimize identifiers.

## Phase 5 — Growth enhancements

| Priority/task | Reason | Affected files | Dependencies | Size | Impact |
|---|---|---|---|---:|---|
| P5 6–10 unique industry templates | Expand proven organic channel without thin pages | content/template registry | Search/customer data | L | Qualified traffic |
| P5 PDF rotate/reorder/delete/compress | Broaden acquisition after core tools prove demand | worker/tool pages | WASM/library evaluation | XL | Tool retention/SEO |
| P5 multi-recipient/order/reminders | Extend proven signing MVP | signing domain/UI | MVP telemetry | XL | Higher-value deals |
| P5 organizations/team roles | Only when paying users request collaboration | auth/schema/UI | Tenant redesign | XL | Expansion revenue |
| P5 webhook/API integrations | Customer-driven automation | API/auth/docs | Stable domains | XL | Retention/integration |

## Sequencing decision

Market an honest document-generation/PDF product after Phases 0–1. Phase 2 can proceed next without blocking first revenue if e-signature is removed from the offer. Do Phase 3 before spending substantially on content. Defer Phase 5 until customer/search data proves demand.

