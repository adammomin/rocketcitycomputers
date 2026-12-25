# Rocket City Computers

Local store prototype for Huntsville, AL. The Next.js App Router project lives at this Git root. The original empty HTML and CSS files are unused. No production data, live sales or hosting changes.

## Run on Windows 10

In VS Code choose File → Open Folder → rocketcitycomputers, then Terminal → New Terminal. Use Node 24 LTS and npm 11. This build uses Node's experimental SQLite API locally. The Chrome browser is used for local browser tests.

```powershell
node --version
npm --version
npm install
npm run dev
```

Open http://127.0.0.1:3000 or the port printed by Next.js. Keep the terminal open. Ctrl+C stops it. No .env file is needed. Keep the server bound to loopback. Never tunnel or deploy the demo. Anyone with local access can become the demo admin and read demo email. Use fictional data, including passwords. The workspace may be synchronized by OneDrive. Git exclusions do not prevent cloud synchronization. Use a non-synced location before working with sensitive data.

## Walkthrough

1. Search for M100. Filter by availability. Open the mouse and add to cart. Choose Checkout → USPS. Enter fictional US details with a two-letter state and ZIP. Reserve and select Simulate payment. The guest session in this browser lasts 24 hours. Save the order URL. Cart and wishlist cookies contain IDs and quantities only.
2. Open a separate private browser window at the same local URL. Account → Enter local demo admin. Expand the paid order and preview the simulated label. Enter a fake tracking ID and label cost in cents. Simulate shipment. Refresh the buyer's order. Check the sales report and simulated mailbox.
3. Buy a laptop using Pickup. Laptops and parts-only units have no demo shipping option. Request a future UTC appointment using an ISO timestamp ending in Z. Times display in America/Chicago. Confirm it in the admin window. Refresh the order before recording handoff. The private handoff message is a placeholder. There is no pickup address.
4. Admin → New auction lot. Enter costs in cents, receive each unit with a unique serial, then edit allocation weights before closing the lot. The sum of the rounded cumulative shares equals the lot total. CSV preview expects the header below. Import into an open lot. Invalid rows or duplicate serials reject the batch.
5. Expand the received unit. Record checks, defects, included items, compatibility, battery, specs, wipe evidence and repair evidence if applicable. Confirm safe and unlocked only with evidence. An unchecked item goes to quarantine. Save, add photos, preview and publish. Demo publishing allows placeholder photos. Real units need evidence review and unique photos before any live publication.
6. For manual eBay sales, allocate inventory in admin before activating an external listing. Enter the item number, then record the sale date, price, fee and label cost. Confirm external closure before returning unsold stock to the website. There is no live sync. A return is quarantined separately from a refund. Bulk returns are noted in history and never automatically restocked.
7. To test sign-in, create a .test account before ordering. Guest orders are tied to the original session. Switching identities ends guest access. Reset codes appear in the local operator email log. No email leaves the app.

```csv
name,serial,category,price
Sample notebook,DEMO-NEW-001,Laptops,15000
```

## Verification

Stop the development server first. Run each line separately.

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run e2e
npm run build
npm start
```

Production deliberately shows an unavailable store. Test runs start a separate loopback server on port 35491 and seed a fresh .local/e2e-*.sqlite. Demo data is in .local/demo.sqlite and uploads in .local/photos. To restart with empty demo changes, stop the server and rename .local to a backup name. Do not commit or upload those files. Browser screenshots are in test-results. CI uses bundled Chromium. PGlite simulates Supabase roles and storage tables. It cannot certify a hosted Supabase deployment.

## Architecture and scope

- app/[[...path]]/page.tsx renders the customer routes and server-authorized admin page. app/action/route.ts handles same-origin loopback form posts. lib/db.ts serializes demo writes using SQLite BEGIN IMMEDIATE. lib/seed.ts is the development seed. The SQL migrations define a separate Postgres target. Production fails closed even with keys.
- Reservation expiry runs on database access. Simulated payment is a separate POST. Stripe-tagged reservations never expire on the local clock. A signed event triggers canonical session retrieval. Unknown sessions fail for retry. Uncertain creations and late payments require review. This does not implement a full refund or dispute integration.
- Demo shipping uses fixed sample cents, basic address checks and no retained destination. No real labels, address verification, tax calculation, customer emails, discounts from third parties or inventory feeds. Alaska and Hawaii are blocked for review. No inferred device compatibility.
- Sales use paid order snapshots in cents. Revenue includes customer shipping and deducts refunds. COGS includes allocated acquisition, parts and labor once per sold unit. Gross subtracts COGS and contribution subtracts recorded fees and labels again from gross. Review missing costs and returned-inventory accounting before using these figures for books.
- Original SVG mark and illustrations were created for this demo. [Laptop photograph](https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=1200&fit=crop&fm=webp&q=85) is stored in public/laptop.webp under the [Unsplash License](https://unsplash.com/license). It does not depict specific stock. UI uses system fonts, Lucide and a local shadcn-style Button with Radix Slot and CVA.

See [deployment and owner checklist](DEPLOYMENT.md) and [test evidence and remaining work](PROGRESS.md).
