# Rocket City Computers

Local store prototype with appointment-only pickup. The Next.js App Router project lives at this Git root. The original empty HTML and CSS files are unused. No production data, live sales or hosting changes.

## Product management

[Set up inventory admin access and manage listings](INVENTORY.md) at /admin/items. The editor requires a connected PocketBase instance.

## Hostinger public preview

Deploy the GitHub main branch as a Next.js web app from the repository root. Select Node 24 and npm, use npm run build and npm start, and leave framework output detection on. Do not publish .next alone as a static website.

Set NEXT_PUBLIC_PAYMENTS_ENABLED=false and RCC_ORIGIN to the exact HTTPS origin (no trailing slash). Rebuild after changes to public variables. Leave PayPal and RCC_STORE_URL / RCC_STORE_KEY unset for the standalone preview. In production this serves the 20 illustrative listings in lib/listings.ts. Cart and wishlist use browser storage and cookies. Estimates do not create orders. Pickup inquiries open the published phone number and require staff confirmation.

For actual stock, configure both private store variables against the production PocketBase instance with the repository hooks and migrations. Only publish reviewed listings. Disable RCC-TEST-001 before public access. Keep the payment flag false. Before enabling payments separately, verify sandbox checkout on a private deployment, configure matching PayPal credentials, environment and store settings, then rebuild. Production builds never use the local SQLite ledger.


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

1. Search for 65W. Filter by availability. Open the Lenovo adapter and add to cart. In the drawer choose Proceed to Checkout for ground delivery. Enter fictional US details with a two-letter state and ZIP. Apply ROCKET10 or MADISON15 and select Simulate Payment. The guest session in this browser lasts 24 hours. Save the order URL. Cart and wishlist cookies contain IDs and quantities only. Guest wishlist IDs are mirrored in localStorage. Signing in merges guest favorites into the test account. Checkout holds available units for 30 minutes. Submitting an online order converts the hold into a paid sale without deducting stock again. Card, PayPal and Pay Later use only simulated transaction IDs. No credit application or payment credentials are collected. Delivery and billing details stay in the local demo database.
2. Open a separate private browser window at the same local URL. Account → Enter local demo admin. Expand the paid order and preview the simulated label. Enter a fake tracking ID and label cost in cents. Simulate shipment. Refresh the buyer's order. Check the sales report and simulated mailbox.
3. In the cart drawer select Cash on Pickup. Use a fictional phone and email, then reserve. Bring the order ID to the simulated handoff. Cash reservations expire after 24 hours. The operator can record cash and handoff or cancel. The public contact is shared through lib/pickup.ts.

   FallSoft Computer · 8470 Hwy 72 W, Madison, AL 35758 · (571) 343-0243
4. Admin → New auction lot. Enter costs in cents, receive each unit with a unique serial, then edit allocation weights before closing the lot. The sum of the rounded cumulative shares equals the lot total. CSV preview expects the header below. Import into an open lot. Invalid rows or duplicate serials reject the batch.
5. Expand the received unit. Record checks, defects, included items, compatibility, battery, specs, wipe evidence and repair evidence if applicable. Confirm safe and unlocked only with evidence. An unchecked item goes to quarantine. Save, add photos, preview and publish. Demo publishing allows placeholder photos. Real units need evidence review and unique photos before any live publication.
6. For manual eBay sales, allocate inventory in admin before activating an external listing. Enter the item number, then record the sale date, price, fee and label cost. Confirm external closure before returning unsold stock to the website. There is no live sync. A return is quarantined separately from a refund. Bulk returns are noted in history and never automatically restocked.
7. To test sign-in, create a .test account before ordering. Guest orders are tied to the original session. Switching identities ends guest access. Reset codes appear in the local operator email log. No email leaves the app.

```csv
name,serial,category,price
Sample notebook,DEMO-NEW-001,Laptops,15000
```

## Demo catalog and photos

The first local transaction upgrades untouched original fixtures to 20 simulated listings. It preserves modified and order-linked inventory. The catalog includes ten laptops, four desktops, two monitors, two docks and two chargers. Prices and grades are examples. Confirm the exact configuration, condition and market price before listing a real unit.

Each listing starts with ten views. The 200 references use 90 local AI-generated stock placeholders under public/images/products/. Similar models share a representative set. The images do not establish port layout, compatibility, condition or included accessories. Select thumbnails or use the arrow keys. Select the main image for a larger preview and press Escape to close it.

In Account → Enter local demo admin → Inventory, expand a product. Choose a numbered slot, provide a JPG, PNG or WebP up to 5 MB or a public HTTPS image link, describe the view and choose the photo source. Use Replace photo or Add photo. The arrows move the selected photo one place. Make primary moves it to the front. Delete closes the gap. Empty slots append to the gallery. The inventory badge distinguishes stock, mixed and actual-unit photos. Only mark a photo as actual after checking it belongs to this unit.

Local uploads are decoded, rotated and re-encoded as WebP without embedded metadata. Keep public/uploads/products/ out of deployments and backups intended for public distribution. Use only public, licensed image URLs without secret query tokens. External images are checked by the browser and remain hosted by their provider. Upload files directly for stable local copies. Local storage operations are isolated in lib/photo-storage.ts for a later private Supabase implementation.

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

Production supports the public preview described above. Test runs start a separate loopback server on port 35491 and seed a fresh .local/e2e-*.sqlite. Demo data is in .local/demo.sqlite and new uploads in public/uploads/products/. Existing .local/photos files remain readable. To restart with empty demo changes, stop the server and rename .local to a backup name. Do not commit or upload those files. Browser screenshots are in test-results. CI uses bundled Chromium. PGlite simulates Supabase roles and storage tables. It cannot certify a hosted Supabase deployment.

## Architecture and scope

- app/[[...path]]/page.tsx renders the customer routes and server-authorized admin page. app/action/route.ts handles same-origin loopback form posts. lib/db.ts serializes demo writes using SQLite BEGIN IMMEDIATE. lib/seed.ts is the development seed. The SQL migrations define a separate Postgres target. Production fails closed even with keys.
- Reservation expiry runs on database access. Simulated payment is a separate POST. Stripe-tagged reservations never expire on the local clock. A signed event triggers canonical session retrieval. Unknown sessions fail for retry. Uncertain creations and late payments require review. This does not implement a full refund or dispute integration.
- Ground estimates from Madison 35758 include Alaska and Hawaii. These estimates do not verify carrier acceptance, battery eligibility, street addresses or tax jurisdictions.
- Sales use paid order snapshots in cents. Revenue includes customer shipping and deducts refunds. COGS includes allocated acquisition, parts and labor once per sold unit. Gross subtracts COGS and contribution subtracts recorded fees and labels again from gross. Review missing costs and returned-inventory accounting before using these figures for books.
- Original SVG mark and illustrations were created for this demo. [Laptop photograph](https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=1200&fit=crop&fm=webp&q=85) is stored in public/laptop.webp under the [Unsplash License](https://unsplash.com/license). It does not depict specific stock. UI uses system fonts, Lucide and a local shadcn-style Button with Radix Slot and CVA.

See [deployment and owner checklist](DEPLOYMENT.md) and [test evidence and remaining work](PROGRESS.md).

## Local checkout rates

Amounts use cents. In lib/rates.ts, USE_FLAT_RATE_SHIPPING enables $16 plus $8 per additional item for contiguous-US carts containing a laptop. Otherwise the first ZIP digit sets the zone. Combined package weight rounds up once. Insurance and signature add $6.50 at $750 before coupons. Tax applies after coupons, excluding separately stated carrier shipping. Pickup uses 9%. Alabama delivery uses 10% for the specified Birmingham, Montgomery and Mobile ZIP ranges and 9% elsewhere. Verify actual jurisdictions before launch. COLLECT_OUT_OF_STATE_TAX defaults to false. Populate otherStates and update the tax label before enabling it.

SQLite remains authoritative. For optional local PocketBase replication set server-only POCKETBASE_URL (loopback) and POCKETBASE_TOKEN (restricted create access) and restart. Create an orders collection with unique text orderId, text fulfillmentMethod and numeric shippingCost, taxAmount, taxRate (decimal), total. Allow zero amounts. Each completed checkout sends only these six fields. Failed writes log the order ID for manual reconciliation and do not replay payment.

## PocketBase and PayPal checkout

This path runs separately from the local SQLite simulations. Install the Windows PocketBase 0.40.6 executable in .local/pb0406 and use a new private database. Copy the checkout variables from .env.example to .env.local and set RCC_STORE_KEY to a random 32-byte hex value shared only by the server processes. Run scripts/start-store.ps1 in PowerShell, then npm run dev in a separate terminal. The migration installs locked products and orders collections and seeds RCC-TEST-001 once. Initialize the PocketBase administrator locally and keep the dashboard private. The binary, credentials and database are ignored by Git.

With payments disabled, checkout only estimates costs and offers phone inquiries. Simulation and isolated pickup tests use the Playwright test configuration. Keep them in separate carts. With RCC_PAYMENTS=1, configured PayPal keys, live mode or a production build with a connected store, only enabled PocketBase products appear. Product prices are dollars, order amounts are cents and tax rates are fractions. Set enabled only for reviewed products. Product SKUs follow RCC-LETTERS-DIGITS. Remove the verification listing from public sale after testing.

To test PayPal, use the paired sandbox REST app client ID and secret, restart Next and rebuild for each client ID change. Hosted card fields require merchant eligibility. Pay Later depends on buyer eligibility. Use PayPal sandbox accounts and test cards only. Check the private order, capture ID, receipt, and inventory after approval. For deployment use a separate production PocketBase instance with the same migrations and hooks, a new key, RCC_ORIGIN set to the exact HTTPS site origin, live app credentials and PAYPAL_ENVIRONMENT=live. Restrict the verification site to authorized testers. The test SKU costs $1.09 for pickup. Live approval captures real funds.

A pending online order holds units for 30 minutes. Cancellation or expiry releases them on subsequent store activity. Pending cash orders allocate stock immediately. Reconcile any orders stuck in capturing against PayPal before releasing stock or attempting another payment. A retry with the original IDs uses the same PayPal request ID. Browser receipt access requires the original buyer cookie, valid for 24 hours. There is no automated webhook reconciliation or receipt email delivery.

For Hostinger MySQL setup, see [Inventory deployment](INVENTORY.md).
