# ClientDocs SEO Audit

Audit date: 2026-09-04. This is a repository/output audit; Search Console, backlinks, live redirects, DNS/TLS and actual index coverage were not available.

## 1. Technical SEO

ClientDocs is a Vite SPA. All routes receive the same HTML title, description, homepage canonical, Open Graph/Twitter tags and SoftwareApplication JSON-LD from `client/index.html:8-78`. Page components do not set route metadata. Search engines therefore see duplicate metadata and every URL self-declares the homepage as canonical. Public content relies on JavaScript rendering and no SSR/prerender configuration exists.

`public/robots.txt` allows crawling and blocks `/admin/` and `/api/`. It does not block authenticated/dashboard/login/query-parameter URLs. `public/sitemap.xml` is syntactically plausible but includes `/generator` and `/pdf-tools`, both login-gated in `client/src/App.tsx`, and omits `/contact`, individual PDF tools, and meaningful acquisition pages. Its fixed future-ish `lastmod` values are not content-derived.

The SPA fallback likely returns HTTP 200 with the app shell for unknown routes; the React 404 component cannot guarantee an HTTP 404. Live status could not be tested.

### Metadata/semantic inventory

| Page group | Current state | Priority |
|---|---|---|
| Home | Metadata/JSON-LD exists; unsupported aggregate rating and broad claims | P0 |
| Pricing/About/Contact/Legal | Homepage metadata/canonical duplicated | P1 |
| Login/reset | Indexable through global robots; should generally be `noindex` | P1 |
| Dashboard/generator/PDF tools | Auth redirects; mistakenly placed in sitemap | P0/P1 |
| Guest signing | Global index/follow and homepage canonical; token URLs must be `noindex,nofollow` | P0 |
| Templates/blog/comparisons/help | No dedicated routes/content architecture | P2 |

Home sections use headings and semantic content, but a systematic per-page heading/alt audit found no route-level SEO utility. Only global JSON-LD plus FAQ JSON-LD in `client/src/components/home/FAQSection.tsx` exists. Breadcrumb schema is absent.

## 2. Blocking credibility issues

- Remove `aggregateRating` (`client/index.html:51-57`) unless 47 genuine, visible, attributable reviews exist.
- Remove/qualify E-signature and “legally binding” claims until the integrity deficiencies are fixed.
- Reconcile “PDF content is never uploaded” claims with email/signature upload and database storage (`client/src/pages/Legal.tsx:22`; `shared/schema.ts:103-104`).
- Verify testimonials in `client/src/components/home/TestimonialsSection.tsx`; do not present invented identities/quotes as customer proof.

These are SEO trust and conversion issues, not merely copy edits.

## 3. Crawlability, canonical and URL handling

### P0

- Add `noindex,nofollow` to `/sign/*`, auth, payment-result, dashboard/admin and other private pages; also send `X-Robots-Tag` for tokenized/private resources.
- Remove authenticated URLs from sitemap.
- Eliminate unsupported rating/feature structured data and false privacy claims.

### P1

- Implement per-route title, description, canonical, OG/Twitter and robots through SSR/prerender or a reliable head manager plus static rendering for public pages.
- Generate sitemap from the public-route/content registry with real modification dates.
- Return real 404 status for unknown routes; define one canonical host/HTTPS/trailing-slash policy at the reverse proxy.
- Add Organization/WebSite schema globally; SoftwareApplication/Product only where claims/offers are accurate; FAQ only where questions are visible.
- Ensure query parameters, tracking links and token routes never create indexable duplicates.

## 4. Core Web Vitals risks

The production build passed but produced a 1,858 KB main JS chunk (594 KB gzip), 140 KB CSS, 1.09 MB hero PNG and 522 KB PDF worker. Public pages eagerly import most application, generator, admin and dashboard routes in `client/src/App.tsx`; this is an LCP/INP and mobile-data risk. No field telemetry exists, so actual LCP/CLS/INP are unknown.

P1 actions: route-lazy-load everything except the current public page; convert/resize responsive hero assets (AVIF/WebP); define dimensions; pre-render public content; defer noncritical animation; self-host/subset fonts; cache hashed assets immutably; split generator/PDF/admin dependencies; measure Lighthouse and real-user Web Vitals on low-end mobile.

## 5. Recommended public architecture

```text
/
/pricing
/features/invoices
/features/proposals
/features/client-document-tracking
/features/e-signatures          (only after credible MVP)
/tools
/tools/merge-pdf
/tools/split-pdf
/tools/watermark-pdf
/tools/sign-pdf
/templates
/templates/invoices
/templates/proposals
/templates/contracts
/templates/invoices/freelance
/templates/invoices/consulting
/templates/proposals/consulting
/resources/...                  (only sustained original content)
```

Public `/tools/*` pages should perform the browser-local operation before registration. Auth gates history, reusable presets, sending, tracking and higher limits. Template pages should show an indexable preview, guidance and editable starter; allow one meaningful export before requiring signup.

Do not create thousands of industry pages. Launch only pages with a distinct template, examples, terminology, tax/payment guidance that is carefully reviewed, FAQ and conversion path. A slug alone is thin content.

## 6. Keyword-to-page mapping

| Intent | Primary page | Unique utility | Priority |
|---|---|---|---|
| free invoice generator | `/tools/invoice-generator` or `/features/invoices` | live generator + export | P1 |
| invoice template | `/templates/invoices` | formats, preview, editable examples | P1 |
| proposal template | `/templates/proposals` | structured proposal starter | P1 |
| freelance contract template | `/templates/contracts/freelance-service-agreement` | reviewed scope/payment clauses + editor | P1 after legal disclaimer/review |
| merge PDF | `/tools/merge-pdf` | anonymous local tool | P1 |
| split PDF | `/tools/split-pdf` | anonymous local extraction | P1 |
| sign PDF online | `/tools/sign-pdf` | honest self-sign stamping tool | P1; distinguish from request e-signing |
| PDF signer/e-signature | `/features/e-signatures` | send/guest-sign workflow | P2, only after secure MVP |
| invoice template for consulting | `/templates/invoices/consulting` | consulting-specific line items/terms | P2 |
| business proposal template | `/templates/proposals/business` | example/guide/editor | P2 |
| compress/edit/convert PDF | none | Product missing—do not target yet | P3 |

## 7. Content and internal linking

Current messaging answers “what” and “who,” but differentiators are undermined by contradictory privacy claims and unsupported proof. Replace outcome absolutes (“close deals,” “3x faster”) with demonstrable benefits. Explain the honest distinction between browser-local PDF tools, server-stored account metadata, and PDFs uploaded for email/signing.

Use a header Tools/Templates/Features structure. Link each landing page to its functional tool, relevant template, pricing and one adjacent guide. Add breadcrumbs for nested pages and descriptive link text. Footer should expose core public categories, not private app routes.

## 8. Conversion paths

- PDF tool search -> upload/process/download anonymously -> CTA to save history or send/share with account.
- Invoice/template search -> edit real starter/export once -> CTA to save brand, track, email or remove branding.
- E-signature search -> explain sender and signer experience -> account required for sender only; signer never registers.
- Pricing -> transparent provider/currency/trial details -> checkout -> immediate verified entitlement.

The current auth wall before PDF tools/generator prevents visitors from experiencing the main value. Move registration after first meaningful output, while applying browser-side rate/size safeguards and server-side abuse protection only where server resources are used.

## 9. Prioritized plan

**P0 — critical:** remove fabricated/unverifiable rating/testimonial/feature claims; correct privacy copy; noindex token/private pages; remove private routes from sitemap.

**P1 — launch/acquisition:** per-route prerendered metadata/canonicals; real 404s; anonymous merge/split/watermark/sign and one document export; dedicated tool/template landing pages; bundle/hero optimization; Search Console and sitemap submission.

**P2 — growth:** 6–10 genuinely distinct template pages, comparison/help content grounded in actual capability, breadcrumbs/schema, conversion experiments and Web Vitals telemetry.

**P3 — later:** localization, programmatic industry expansion based on demand/data, broader PDF keyword coverage only after tools exist.

SEO score: **2/10**. The product has crawl files and substantial homepage copy, but the canonical/metadata architecture currently prevents a sound multi-page organic strategy.

