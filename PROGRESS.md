# Rocket City Computers progress

## Verified baseline

Original main contained a README and three empty files. No AGENTS.md or lockfile existed. The project was cloned into its own checkout because the enclosing workspace is a different empty Git repository. All project paths are relative to the Rocket City Computers Git root. Node 24.14.1 and npm 11.11.0 on Windows. No remote changes.

## Implemented locally

- Next 16 App Router, strict TypeScript, Tailwind 4, Lucide, local Radix/CVA button, responsive navigation and search, laptop photo, original placeholder illustrations, category and detail pages, URL filters, cart, wishlist, guest access by expiring session cookie, test accounts and simulated recovery. Informational pages are drafts.
- Seeded SQLite ledger with 12 items, one lot, bulk and serialized stock, receiving, weighted cost allocation, inspections, quarantine, manual eBay allocation and sales, listing edits, image validation and metadata stripping, CSV preview and export. Local operator switch only.
- Transactional demo reservations, cancellation, expiry on access, simulated payment, address checks, carrier outage switch, pickup requests and confirmation, tracking, refund and return recording, reporting and simulated mail log. Test-only hosted checkout path with signed webhook verification and session reconciliation.
- Postgres migrations, private storage policy, MFA policy, SQL hold function, provider scaffolding, release guide and CI workflow. Deployments locked.

## Evidence

- npm run lint and npm run typecheck passed. npm run build passed with seven static generations and dynamic routes. Next ignored a separate lockfile outside the repo. Node reports experimental SQLite.
- npm test passed 8/8. Includes migrations applied twice under PGlite, mocked Supabase auth and storage, customer restrictions, stock holds, exact cents, private allowlist, payment replay, altered totals, ownership, expiry, late review, eBay, invalid signatures, production disablement and CSV checks.
- npm run e2e passed 7/7 in Chrome using isolated local data. Three widths 375, 768 and 1440 checked for overflow and initial keyboard focus. Journeys cover receipt through pickup and quarantine, carrier outage and eBay, concurrent reservations, search through shipped order and tracking, and blocked second-browser order access. Next streams a missing-order page with status 200. Test checks the missing-page UI and absence of item data. Some journeys use Playwright HTTP requests to test mutations directly.
- Local production smoke test without credentials showed unavailable page with no sample Latitude, POST /action 403, GET /admin/export 403, POST /api/stripe/webhook 503.
- No external sandbox, live provider, remote GitHub Actions, Hostinger, real-device or full WCAG audit performed. No external financial or customer actions.

## Next exact task

In an isolated Supabase staging project, run both migrations and implement a server-only Postgres repository for the existing public catalog projection, then verify anonymous, customer and MFA operator access against hosted Auth and Storage. Keep the production gate closed. Do not run hosted tests or publish without owner approval.

## Remaining milestones

1. Replace demo sessions and ledger with verified Supabase Auth, MFA, real reset delivery, guest token recovery and transactional Postgres workflows. Add persistent audit and rate limits. Complete admin customer editing, repair evidence enforcement, bulk receiving/returns, photo publication gates, conflict resolution and settings.
2. Verify sandbox Checkout, tax registrations, async failures, reconciliation jobs, fees, partial refunds and disputes. Bind Shippo quotes to verified addresses and packed parcels. Complete carrier review, label generation, printable slips and idempotent Resend retries. Current fixed shipping, labels, tracking entry, refunds and email are local simulations. No automated eBay sync.
3. Implement approved policies, contact routing, publishable product structured data, indexing, richer spec filters and mobile drawer, gallery and accessibility validation. Verify hPanel, secrets, monitoring, backups, restore and rollback. Follow DEPLOYMENT.md before launch.

## Public pickup contact update

FallSoft Computer · 8470 Hwy 72 W, Madison, AL 35758 · (571) 343-0243

Appointment-only pickup details now come from lib/pickup.ts. Shipping origin, return address and private access instructions remain separate. TypeScript, production build, lint and 9/9 tests passed. Checked the rendered homepage, product, contact and pickup routes for the business name, address, displayed phone and telephone link. The full browser suite was not repeated for this change.

## Catalog and gallery update

The local SQLite ledger was backed up under .local before the v2 fixture upgrade. Verified 20 demo listings and 200 image references. Nine AI-generated contact sheets were packaged as 90 local WebPs. Representative sets are shared within device families. None are evidence of real condition. The photo editor supports ten slots, browser upload, public HTTPS image links, primary selection, reordering, removal, replacement and photo provenance. Existing photo reads remain supported.

All 13 Node tests passed including a disposable PGlite run of the three migrations twice, 20 product rows, 200 gallery rows, rejection of an eleventh position, metadata removal and all three upload formats. All nine browser journeys passed across runs. The all-product gallery check loaded 200 thumbnails. After fixing the early-click issue and deferring closed editors, the targeted admin replacement and shipping journeys passed on a fresh test ledger. The URL workflow used a local stock URL. Third-party uptime is outside the store's control.

Next staging task remains verifying the migrations in hosted Supabase and implementing its private storage adapter. Do not seed demo stock into a live store.
Final lint, TypeScript and production build passed after restarting the build outside the restricted file cleanup environment.

## Local storefront and checkout

Cleared the stale Next cache and removed the four-card homepage limit. The local SQLite demo has 20 products with ten photos each. Product pages, cart and checkout use the shared FallSoft pickup details. Guest wishlist storage merges on sign-in. Checkout reserves stock for 30 minutes. Online simulation consumes it on payment and pickup reserves it for 24 hours pending admin collection or cancellation.

Verified card delivery, PayPal Pay Later with ROCKET10, mobile pickup with MADISON15, guest persistence, signed-in wishlist sync in a second session and responsive layouts. Browser purchases used an isolated demo ledger. Live payments, tax calculation and fulfillment remain disabled.

## Ground shipping and sales tax
Shared ZIP tier and Alabama tax estimates now replace the fixed storefront rate. SQLite stores validated quotes. Optional local PocketBase replication is disabled without configuration. Six browser checks passed including pickup, Alabama delivery, Hawaii, Pay Later and responsive layouts.

## PocketBase and PayPal checkout

Added the locked PocketBase collections, transactional stock hook and RCC-TEST-001 verification listing. Pricing comes from the private catalog. PayPal create, approval checks, capture verification and retry handling use Orders v2. Pickup accepts prepaid orders and cash. Receipt retrieval is scoped to the original browser session. Setup and reconciliation notes are in README.md.

Verified six demo browser checks plus an isolated PocketBase cash journey, stock decrement, duplicate completion and receipt isolation. All 21 tests, lint and typecheck passed. PayPal credentials were unavailable. No provider or live payment was attempted. Leave PAYPAL_ENVIRONMENT=sandbox pending merchant verification.

## Hostinger preview

Online payments default off. Without a connected store the production preview uses public listing details and cookie-backed baskets, with no demo ledger or online order submission. Local pickup opens a phone inquiry. Build, lint, typecheck and 22 tests passed. With production running on 127.0.0.1:35493 and no store or payment credentials, node scripts/verify-preview.mjs passed in Chrome, including checkout estimates and blocked create/capture requests. Hostinger deployment remains unverified.

## Home pickup card and catalog search

Moved public pickup details into the last home card and linked inquiry and receipt actions to /#pickup-info. Split brand and model filters from the header query. Added inclusive price parsing, availability matching, a search summary, clear actions and suggestions. Lint, typecheck, production build, 24 unit tests and both new Chrome journeys passed. Verified the populated preview checkout opens the home card and still blocks payment requests.

## Homepage carousel review

Replaced the home hero only, using four adapted illustrative concepts, three WebP sizes per scene and hero-local buying guides. No production publication. Playwright passed at 1440, 820 and 390 pixels plus six-second rotation and pause checks. Approval screenshots are outside the repository in hero-approval.

## Hero buying guides

All four carousel buttons now open keyboard-accessible buying guides with direct catalog actions. The inspection copy describes checklist fields without asserting unit results. Verified the production build, lint, typecheck, 24 unit tests and five Playwright tests with desktop, tablet and mobile coverage. Existing site-wide indexing restrictions remain unchanged.

## Authenticated inventory editor

Added /admin/items, a responsive product editor, active inventory_admins authentication, protected server writes, Central-time item counters, revision checks and ordered PocketBase photo storage. Public cards and product pages display item numbers, compare-at prices and admin-only edit controls. Production setup is documented in INVENTORY.md.

Build, lint, typecheck and 25 unit tests passed. A fresh disposable PocketBase run verified first item 261226001, six concurrent additions, inactive and signed-out denial, stale update rejection, all ten photos, replacing and reordering, HTTPS image links, discount removal, wishlist and cart. Chrome used desktop and emulated mobile viewports. No production data or hosting changes.
Added opt-in Hostinger MySQL inventory, WebP storage, authenticated editor sessions and transactional order persistence. See INVENTORY.md for private provisioning and deployment checks.
Seed missing original SKUs into MySQL alongside existing inventory. Verified 21 visible products, editable sample photos, stock, descriptions and pricing, concurrent repeat seeding, and refresh persistence in an isolated database. Lint, typecheck, 25 unit tests, production build and Playwright passed.
