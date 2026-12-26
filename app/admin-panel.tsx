import PhotoEditor from "./photo-editor";
import { photoStatus } from "../lib/catalog";
import { pickupSummary } from "../lib/pickup";
import { report, type State } from "../lib/db";
import { categories, grades, tests, money, central } from "../lib/catalog";
import { Form, Field, Select, Button } from "./ui";
export default function Admin({
  s,
  q,
  draft,
}: {
  draft?: string;
  s: State;
  q: Record<string, string>;
}) {
  const lots = s.lots.filter((l) => !l.allocated);
  const orders = s.orders.filter(
    (o) =>
      !o.draft &&
      (!q.channel || o.channel === q.channel) &&
      (!q.from || o.created >= Date.parse(q.from)) &&
      (!q.to || o.created < Date.parse(q.to) + 86400000),
  );
  const r = report(orders);
  return (
    <div className="admin">
      <h1>Inventory & orders</h1>
      <Form a="logout" />
      <h2>Sales</h2>
      <form>
        <Select k="channel" options={["", "web", "eBay"]} value={q.channel} />
        <Field k="from" type="date" required={false} value={q.from} />
        <Field k="to" type="date" required={false} value={q.to} />
        <Button>Filter</Button>
      </form>
      <p>
        Net revenue {money(r.revenue)} · COGS {money(r.cost)} · Gross profit{" "}
        {money(r.gross)} · Contribution {money(r.contribution)}{" "}
        {r.missing && "· Missing label cost"}
      </p>
      <p>
        Paid totals including shipping less refunds, excluding tax. Gross
        deducts acquisition, parts and labor. Contribution also deducts recorded
        fees and labels. Demo web fees assumed zero.
      </p>
      {orders.map((o) => (
        <details key={o.id}>
          <summary>
            {o.channel} · {o.status} · {money(o.total)} · {o.id}
          </summary>
          {o.lines.map((l) => (
            <p key={l.id}>
              {l.name} × {l.qty}
            </p>
          ))}
          <p>
            {o.method} · {o.tracking} {o.slot && central(o.slot) + " CT"}
          </p>

          {o.purchase && (
            <>
              <p>
                {o.purchase.email} · {o.purchase.phone} · {o.purchase.payment}
              </p>
              {o.purchase.delivery && (
                <p>{Object.values(o.purchase.delivery).join(", ")}</p>
              )}
              {o.purchase.payment === "cash" && o.status === "reserved" && (
                <>
                  <Form a="collect" id={o.id} label="Record cash and handoff" />
                  <Form a="cancelCash" id={o.id} label="Cancel reservation" />
                </>
              )}
            </>
          )}
          {o.paid && o.channel === "web" && (
            <>
              {o.status === "paid" &&
                (o.method === "Pickup" ? (
                  o.slot && <Form a="confirm" id={o.id} />
                ) : (
                  <details>
                    <summary>Preview demo label · {o.method}</summary>
                    <Form a="ship" id={o.id} label="Simulate label & shipment">
                      <Field k="tracking" />
                      <Field k="label" type="number" />
                    </Form>
                  </details>
                ))}
              {o.status === "confirmed" && <Form a="handoff" id={o.id} />}
              {o.refund < o.total && (
                <Form a="refund" id={o.id}>
                  <Field k="refund" type="number" label="Refund cents" />
                </Form>
              )}
              {!o.returned && (
                <Form a="return" id={o.id} label="Quarantine return" />
              )}
            </>
          )}
        </details>
      ))}
      <h2>Receiving</h2>
      <a href="/admin/export" download>
        Export private CSV
      </a>
      {draft && (
        <section>
          <h3>Validated CSV preview</h3>
          <pre className="overflow-auto">{draft}</pre>
          <Form a="import" label="Import validated rows" />
        </section>
      )}
      <p>All amounts in USD cents. Use demo data only.</p>
      <details>
        <summary>New auction lot</summary>
        <Form a="lot" label="Create lot">
          <Field k="lotNumber" />
          <Select k="source" options={["GovDeals", "GSA Auctions"]} />
          <Field k="date" type="date" />
          {["bid", "premium", "freight", "tax", "other"].map((k) => (
            <Field key={k} k={k} type="number" value={0} />
          ))}
        </Form>
      </details>
      {lots.map((l) => (
        <details key={l.id}>
          <summary>Receive · {l.id}</summary>
          <Form a="receive">
            <input type="hidden" name="lot" value={l.id} />
            <Field k="name" />
            <Field k="serial" />
            <Select k="category" options={categories} />
            <Field k="price" type="number" />
          </Form>
          <Form a="preview" label="Validate CSV">
            <input type="hidden" name="lot" value={l.id} />
            <label>
              Paste CSV with header name,serial,category,price
              <textarea name="csv" required />
            </label>
          </Form>
          <Form a="allocate" label="Allocate and close lot">
            <input type="hidden" name="lot" value={l.id} />
            {s.units
              .filter((u) => u.lot === l.id)
              .map((u) => (
                <Field
                  key={u.id}
                  k={u.id}
                  label={u.id + " weight"}
                  type="number"
                  value={1}
                />
              ))}
          </Form>
        </details>
      ))}
      <h2>Inventory</h2>
      {s.units
        .slice()
        .reverse()
        .map((u) =>
          u.id === "RCC-TEST-001" ? (
            <details key={u.id}>
              <summary>
                {u.id} · {u.name} · {money(u.price)} · Web {u.qty}
              </summary>
              <p>{u.specs}</p>
              <p>
                Manage this verification SKU in the private PocketBase
                dashboard.
              </p>
            </details>
          ) : (
            <details key={u.id} id={u.id} open={q.edit === u.id}>
              <summary>
                {u.id} · {u.name} · {u.stage} · Web {u.qty} / eBay {u.ebay}{" "}
                <small>
                  {photoStatus(u.photos)} · {u.photos.length}/10
                </small>
              </summary>
              <p>
                Serial {u.serial} · Lot {u.lot} · Cost {money(u.cost)} ·{" "}
                {u.inspection} · {u.history.join(" / ")}
              </p>
              <Form a="inspect" id={u.id} label="Save inspection & edits">
                <Field k="repair" label="Repair evidence" required={false} />
                <Select k="grade" options={grades} value={u.grade} />
                {tests.map((k) => (
                  <Select
                    key={k}
                    k={k}
                    options={["unknown", "pass", "fail", "N/A"]}
                  />
                ))}
                {(
                  [
                    "specs",
                    "defects",
                    "included",
                    "compat",
                    "battery",
                    "wipe",
                  ] as const
                ).map((k) => (
                  <Field key={k} k={k} value={u[k]} />
                ))}
                {(["price", "parts", "labor"] as const).map((k) => (
                  <Field key={k} k={k} value={u[k]} type="number" />
                ))}
                <label>
                  <input type="checkbox" name="safe" /> Unlocked, safe and
                  sanitization documented
                </label>
              </Form>
              <PhotoEditor
                id={u.id}
                photos={u.photos}
                revision={u.history.length}
              />
              <details>
                <summary>Preview</summary>
                {u.name} · {u.specs} · {money(u.price)} · {u.grade} ·{" "}
                {u.defects} · {u.included}
              </details>
              <Form a="publish" id={u.id} />
              <Form a="archive" id={u.id} />
              {u.external ? (
                <>
                  <a href={"https://www.ebay.com/itm/" + u.external}>
                    eBay {u.external}
                  </a>
                  <Form a="sale" id={u.id} label="Record eBay sale">
                    <Field k="date" type="date" />
                    {["price", "fee", "label"].map((k) => (
                      <Field key={k} k={k} type="number" />
                    ))}
                  </Form>
                  <Form a="end" id={u.id}>
                    <label>
                      <input name="ended" type="checkbox" required /> I
                      confirmed the external listing ended
                    </label>
                  </Form>
                </>
              ) : (
                <Form a="ebay" id={u.id} label="Allocate to eBay">
                  <Field k="external" label="Manual eBay ID" />
                  <Field k="qty" value={1} type="number" />
                </Form>
              )}
            </details>
          ),
        )}
      <h2>Settings</h2>
      <Form a="discount">
        <Field k="percent" value={s.discount} type="number" />
      </Form>
      <Form a="outage" label="Save carrier status">
        <label>
          <input type="checkbox" name="offline" defaultChecked={s.offline} />{" "}
          Simulate carrier outage
        </label>
      </Form>
      <details>
        <summary>Demo customers</summary>
        {Object.keys(s.accounts).join(", ")}
      </details>
      <details>
        <summary>Simulated email and contact log</summary>
        {[
          ...s.mail.map((line) => line.replace(" · " + pickupSummary, "")),
          ...s.messages,
        ].map((x, i) => (
          <p key={i}>{x}</p>
        ))}
      </details>
      <details>
        <summary>Audit log</summary>
        {s.audit.map((x, i) => (
          <p key={i}>{x}</p>
        ))}
      </details>
    </div>
  );
}
