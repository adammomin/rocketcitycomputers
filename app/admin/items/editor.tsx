"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  X,
  Camera,
  ImagePlus,
  Plus,
} from "lucide-react";
import { categories, money, type Photo } from "../../../lib/catalog";
import type { AdminItem } from "../../../lib/inventory";
import styles from "./items.module.css";

async function request(action: string, body?: FormData | string) {
  const res = await fetch("/api/inventory?action=" + action, {
    method: "POST",
    body,
    headers:
      typeof body === "string"
        ? { "Content-Type": "application/json" }
        : undefined,
  });
  const data = await res.json().catch(() => ({
    error: "Request failed. Check upload size and try again.",
  }));
  if (!res.ok || data.error) throw Error(data.error);
  return data;
}
export function SignIn() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await request("login", JSON.stringify(Object.fromEntries(data)));
      location.reload();
    } catch (err) {
      setBusy(false);
      setError((err as Error).message);
    }
  }
  return (
    <form onSubmit={login} className={styles.login}>
      <h1>Inventory sign in</h1>
      <label>
        Admin email
        <input type="email" name="email" autoComplete="username" required />
      </label>
      <label>
        Password
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className={styles.primary}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
export function Inventory({
  items,
  edit,
  saved,
}: {
  items: AdminItem[];
  edit?: string;
  saved?: string;
}) {
  const [current, setCurrent] = useState<AdminItem | null | undefined>(() =>
    edit === "new" ? null : items.find((p) => p.id === edit),
  );
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const list = items.filter((p) =>
    [p.itemNumber, p.name, p.id, p.specs]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <div className={styles.line}>
        <h1>Inventory</h1>
        <button
          onClick={async () => {
            try {
              await request("logout");
              location.replace("/admin/items");
            } catch {
              setError("Unable to sign out. Please try again.");
            }
          }}
        >
          Sign out
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {saved && items.some((p) => p.itemNumber === saved) && (
        <p role="status">Saved item #{saved}</p>
      )}
      <div className={styles.tools}>
        <input
          type="search"
          aria-label="Find inventory"
          placeholder="Find a title or item number"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className={styles.primary} onClick={() => setCurrent(null)}>
          <Plus size={18} />
          Add Item
        </button>
      </div>
      {list.map((p) => (
        <section className={styles.row} key={p.id}>
          {p.photos?.[0] ? (
            <img referrerPolicy="no-referrer" alt="" src={p.photos[0].url} />
          ) : (
            <span />
          )}
          <div>
            <b>
              {p.enabled ? <a href={"/product/" + p.id}>{p.name}</a> : p.name}
            </b>
            <div>
              #{p.itemNumber || p.id} · {money(p.price)}
            </div>
            <small>
              {p.sample && "Sample · "}
              {p.enabled ? p.qty + " available" : "Hidden"}
              {p.reserved > 0 ? " · " + p.reserved + " reserved" : ""}
            </small>
          </div>
          <button onClick={() => setCurrent(p)}>Edit Item</button>
        </section>
      ))}
      {!list.length && <p>No items to show.</p>}
      {current !== undefined && (
        <Editor
          item={current}
          close={() => {
            setCurrent(undefined);
            history.replaceState(null, "", "/admin/items");
          }}
        />
      )}
    </>
  );
}
type DraftPhoto = Photo & { file?: File };
const message = (error: unknown) =>
  error instanceof Error ? error.message : "Unable to save.";
// Reduce large phone photos before transfer. The server rechecks and re-encodes each file.
async function prepare(file: File) {
  if (!file.type.startsWith("image/") || file.size > 30000000)
    throw Error("Choose an image of 30 MB or less.");
  if (
    file.size < 1500000 &&
    ["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    return file;
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );
    if (!blob) throw Error("Image could not be resized.");
    return new File([blob], "photo.jpg", { type: blob.type });
  } finally {
    image.close();
  }
}
function Editor({
  item,
  close,
}: {
  item: AdminItem | null;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const urls = useRef<string[]>([]);
  const [photos, update] = useState<DraftPhoto[]>(item?.photos ?? []);
  const [name, setName] = useState(item?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const [url, setUrl] = useState("");
  const [target, setTarget] = useState(-1);
  const [price, setPrice] = useState(item ? String(item.price / 100) : "");
  const [compare, setCompare] = useState(
    item?.originalCents ? String(item.originalCents / 100) : "",
  );
  const [condition, setCondition] = useState(item?.grade || "Refurbished");
  const [grade, setGrade] = useState(item?.cosmetic || "A");
  const cents = Math.round(Number(price) * 100),
    original = Math.round(Number(compare) * 100);
  useEffect(() => {
    dialog.current?.showModal();
    const all = urls.current;
    return () => {
      all.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);
  function put(incoming: DraftPhoto[], at = -1) {
    if (at < 0 && photos.length + incoming.length > 10)
      throw Error(
        "Select no more than " + (10 - photos.length) + " additional images.",
      );
    const next = [...photos];
    if (at < 0) next.push(...incoming);
    else next.splice(at, 1, ...incoming);
    update(next);
    setTarget(-1);
    warn("");
  }
  async function files(input: HTMLInputElement, at = -1) {
    const selected = Array.from(input.files ?? []);
    input.value = "";
    if (!selected.length) return;
    if (at < 0 && selected.length > 10 - photos.length) {
      warn("Only " + (10 - photos.length) + " image slots remaining.");
      return;
    }
    setBusy(true);
    try {
      const next = [];
      for (const f of selected) {
        const file = await prepare(f);
        const path = URL.createObjectURL(file);
        urls.current.push(path);
        next.push({ file, url: path, alt: "", source: "actual" as const });
      }
      put(next, at);
    } catch (e) {
      warn(message(e) + " Try a JPEG, PNG or WebP photo.");
    } finally {
      setBusy(false);
    }
  }
  function move(i: number, to: number) {
    const next = [...photos];
    next.splice(to, 0, ...next.splice(i, 1));
    update(next);
    setTarget(-1);
  }
  function change(i: number, patch: Partial<DraftPhoto>) {
    update(photos.map((p, n) => (i === n ? { ...p, ...patch } : p)));
  }
  function addUrl() {
    try {
      const link = new URL(url);
      if (
        link.protocol !== "https:" ||
        link.username ||
        link.password ||
        link.href.length > 1000
      )
        throw Error();
      put([{ url: link.href, alt: "", source: "stock" }], target);
      setUrl("");
    } catch {
      warn("Enter a direct HTTPS image URL without credentials.");
    }
  }
  const alt = (i: number) =>
    (name.trim() || "Item") + " · " + (i === 0 ? "Front" : "View " + (i + 1));
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (!photos.length) {
      warn("Add a main image before saving.");
      return;
    }
    if (url.trim()) {
      warn("Apply or clear the image URL before saving.");
      return;
    }
    const fields = new FormData(e.currentTarget);
    const body = new FormData();
    const data = {
      id: item?.id,
      revision: item?.revision ?? 0,
      previousStock: item?.stock ?? 0,
      name,
      specs: fields.get("specs"),
      notes: fields.get("notes"),
      category: fields.get("category"),
      grade: condition,
      cosmetic: grade,
      price: cents,
      originalCents: original,
      stock: Number(fields.get("stock")),
      enabled: fields.has("enabled"),
      sample: fields.has("sample"),
      photos: photos.map((p, i) => {
        if (p.file) body.set("photo" + i, p.file);
        return {
          upload: !!p.file,
          url: p.file ? "" : p.url,
          alt: p.alt.trim() || alt(i),
          source: p.source || "stock",
        };
      }),
    };
    body.set("item", JSON.stringify(data));
    setBusy(true);
    warn("");
    try {
      const result = await request("save", body);
      location.replace("/admin/items?saved=" + result.itemNumber);
    } catch (e) {
      warn(message(e));
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className={styles.editor}
      aria-labelledby="editor-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <div className={styles.line}>
          <h2 id="editor-title">{item ? "Edit Item" : "Add Item"}</h2>
          <button
            type="button"
            aria-label="Close editor"
            disabled={busy}
            onClick={close}
          >
            <X />
          </button>
        </div>
        <fieldset disabled={busy}>
          <label>
            Item number
            <input
              readOnly
              value={item?.itemNumber || "Assigned on save · YYMMDD001"}
            />
          </label>
          <label>
            Title
            <input
              required
              maxLength={150}
              placeholder="Dell Latitude 5420"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Short specs
            <input
              name="specs"
              required
              maxLength={350}
              defaultValue={item?.specs}
              placeholder="Core i5-1145G7 · 16 GB RAM · 256 GB SSD"
            />
          </label>
          <label>
            Detailed notes (public)
            <textarea
              name="notes"
              maxLength={5000}
              defaultValue={item?.notes}
              rows={3}
              placeholder="Wear, included accessories and other buyer details"
            />
          </label>
          <div className={styles.pair}>
            <label>
              Category
              <select name="category" defaultValue={item?.category}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Stock
              <input
                name="stock"
                type="number"
                inputMode="numeric"
                required
                min={item?.reserved ?? 0}
                max="99999"
                defaultValue={item?.stock ?? 1}
              />
            </label>
            <label>
              Condition
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
              >
                <option>Refurbished</option>
                <option>Used</option>
              </select>
            </label>
            <label>
              Grade
              <select value={grade} onChange={(e) => setGrade(e.target.value)}>
                <option value="A">Grade A</option>
                <option value="B">Grade B</option>
              </select>
            </label>
            <label>
              Sale price ($)
              <input
                required
                type="number"
                inputMode="decimal"
                min="0.01"
                max="999999.99"
                step=".01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
            <label>
              Original price ($)
              <input
                type="number"
                inputMode="decimal"
                step=".01"
                min="0"
                max="999999.99"
                value={compare}
                onChange={(e) => setCompare(e.target.value)}
              />
            </label>
          </div>
          <div className={styles.summary}>
            {condition} · Grade {grade} <b>{money(cents)}</b>{" "}
            {original > cents && <s>{money(original)}</s>}
          </div>
          <h3>Photos · {photos.length}/10</h3>
          <small>
            First photo is the main image. Use the arrows to change the order.
          </small>
          {photos.map((p, i) => (
            <div key={i} className={styles.photo}>
              <div className={styles.line}>
                <b>{i === 0 ? "Main image" : "Gallery " + i}</b>
                <div className={styles.tools}>
                  <button
                    aria-label={"Move image " + (i + 1) + " up"}
                    type="button"
                    disabled={!i}
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp size={17} />
                  </button>
                  <button
                    aria-label={"Move image " + (i + 1) + " down"}
                    type="button"
                    disabled={i === photos.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown size={17} />
                  </button>
                  <button
                    type="button"
                    aria-label={"Delete image " + (i + 1)}
                    onClick={() => {
                      update(photos.filter((_, n) => i !== n));
                      setTarget(-1);
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
              <div className={styles.tools}>
                <img
                  alt={p.alt || alt(i)}
                  src={p.url}
                  referrerPolicy="no-referrer"
                />
                <label className={styles.upload}>
                  Replace
                  <input
                    type="file"
                    aria-label={"Replace image " + (i + 1)}
                    accept="image/*"
                    onChange={(e) => files(e.target, i)}
                  />
                </label>
                <select
                  aria-label={"Source " + (i + 1)}
                  value={p.source}
                  onChange={(e) =>
                    change(i, { source: e.target.value as Photo["source"] })
                  }
                >
                  <option value="actual">Actual</option>
                  <option value="stock">Stock</option>
                </select>
              </div>
              <label>
                Image label {i + 1}
                <input
                  maxLength={180}
                  placeholder={alt(i)}
                  value={p.alt}
                  onChange={(e) => change(i, { alt: e.target.value })}
                />
              </label>
            </div>
          ))}
          {photos.length < 10 && (
            <div className={styles.tools}>
              <label className={styles.upload}>
                <ImagePlus size={19} />
                {photos.length ? "Add gallery photos" : "Add main image"}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => files(e.target)}
                />
              </label>
              <label className={styles.upload}>
                <Camera size={19} />
                Camera
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => files(e.target)}
                />
              </label>
            </div>
          )}
          <div className={styles.photo}>
            <label>
              Image URL
              <input
                type="url"
                placeholder="https://…"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
            <div className={styles.tools}>
              <select
                aria-label="URL destination"
                value={target}
                onChange={(e) => setTarget(Number(e.target.value))}
              >
                <option disabled={photos.length === 10} value={-1}>
                  Add image
                </option>
                {photos.map((_, i) => (
                  <option key={i} value={i}>
                    Replace {i + 1}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!url || (target < 0 && photos.length === 10)}
                onClick={addUrl}
              >
                Apply URL
              </button>
            </div>
          </div>
          {item?.sample && (
            <label className={styles.publish}>
              <input type="checkbox" name="sample" defaultChecked />
              Sample listing · Uncheck only after verifying stock and details.
            </label>
          )}
          <label className={styles.publish}>
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={item?.enabled ?? true}
            />
            Visible in store
          </label>
        </fieldset>
        <div className={styles.save}>
          {error && <p role="alert">{error}</p>}
          <button className={styles.primary} type="submit" disabled={busy}>
            {busy ? "Processing…" : item ? "Update Item" : "Save Item"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
