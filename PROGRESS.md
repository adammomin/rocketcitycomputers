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
