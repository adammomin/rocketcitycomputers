"use client";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Star, Trash2 } from "lucide-react";
import type { Photo } from "../lib/catalog";
import { ProductImage } from "./product-image";
export default function PhotoEditor({
  id,
  photos,
  revision,
}: {
  id: string;
  photos: Photo[];
  revision: number;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const panel = document.getElementById(id) as HTMLDetailsElement | null;
    if (!panel) return;
    const show = () => {
      if (panel.open) setReady(true);
    };
    show();
    panel.addEventListener("toggle", show);
    return () => panel.removeEventListener("toggle", show);
  }, [id]);
  const [slot, select] = useState(0);
  const [error, warn] = useState("");
  const [busy, setBusy] = useState(false);
  if (!ready) return <div id={"images-" + id}>Loading photo editor…</div>;
  const photo = photos[slot];
  return (
    <fieldset disabled={!ready} className="photo-editor" id={"images-" + id}>
      <h3>Product photos · {photos.length}/10</h3>
      <p>
        Choose a slot to replace or move it. The first photo appears on product
        cards. Check for visible serial numbers and personal information.
      </p>
      <div className="thumbs">
        {Array.from({ length: 10 }, (_, i) => (
          <button
            type="button"
            key={i}
            aria-label={"Edit photo " + (i + 1)}
            aria-pressed={i === slot}
            onClick={() => {
              warn("");
              select(i);
            }}
          >
            {photos[i] ? (
              <ProductImage photo={photos[i]} lazy />
            ) : (
              <span>+ Add</span>
            )}
            <span>
              {i === 0 ? "1 · Primary" : i + 1}{" "}
              {photos[i]
                ? photos[i].source === "actual"
                  ? "Unit"
                  : "Stock"
                : ""}
            </span>
          </button>
        ))}
      </div>
      <form
        method="post"
        action="/action"
        encType="multipart/form-data"
        key={slot}
        onSubmit={async (e) => {
          const form = e.currentTarget;
          const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
            "value",
          );
          if (
            action === "delete" &&
            !window.confirm("Remove this image from the gallery?")
          ) {
            e.preventDefault();
            return;
          }
          if (action !== "upload") return;
          e.preventDefault();
          const input = form.querySelector<HTMLInputElement>("[name=photo]")!;
          const file = input.files?.[0],
            url = String(new FormData(form).get("url") || "").trim();
          if (Boolean(file) === Boolean(url)) {
            warn("Select one file or enter one image URL.");
            return;
          }
          if (file && file.size > 5000000) {
            warn("Select a JPG, PNG or WebP up to 5 MB.");
            return;
          }
          setBusy(true);
          warn("");
          try {
            if (url) {
              const src = new URL(url, location.origin);
              if (
                src.protocol !== "https:" &&
                !(
                  src.origin === location.origin &&
                  src.pathname.startsWith("/images/products/")
                )
              )
                throw Error();
              const img = new Image();
              img.referrerPolicy = "no-referrer";
              img.src = src.href;
              await img.decode();
            }
            const el = document.createElement("input");
            el.type = "hidden";
            el.name = "action";
            el.value = "upload";
            form.appendChild(el);
            form.submit();
          } catch {
            warn(
              "Unable to load this image. Use a direct HTTPS image link or upload a file.",
            );
            setBusy(false);
          }
        }}
      >
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="revision" value={revision} />
        <input type="hidden" name="index" value={slot} />
        <div className="tools">
          <b>Slot {slot + 1}</b>
          {photo && (
            <>
              <button
                name="action"
                value="left"
                aria-label="Move left"
                disabled={!slot}
                formNoValidate
              >
                <ArrowLeft />
              </button>
              <button
                name="action"
                value="right"
                aria-label="Move right"
                disabled={slot === photos.length - 1}
                formNoValidate
              >
                <ArrowRight />
              </button>
              <button
                name="action"
                value="first"
                disabled={!slot}
                formNoValidate
              >
                <Star size={18} /> Make primary
              </button>
              <button name="action" value="delete" formNoValidate>
                <Trash2 size={18} /> Delete
              </button>
            </>
          )}
        </div>
        <label>
          Upload JPG, PNG or WebP · 5 MB max
          <input
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
          />
        </label>
        <label>
          Or paste an image URL
          <input name="url" placeholder="https://…" maxLength={1000} />
        </label>
        <label>
          Image description
          <input
            name="alt"
            required
            maxLength={200}
            placeholder="Describe this view"
          />
        </label>
        <label>
          Photo source
          <select name="source">
            <option value="stock">Stock photo</option>
            <option value="actual">Actual unit photo</option>
          </select>
        </label>
        <button
          className="btn primary"
          name="action"
          value="upload"
          disabled={busy}
        >
          {busy ? "Checking…" : photo ? "Replace photo" : "Add photo"}
        </button>
        {error && <span role="alert">{error}</span>}
      </form>
    </fieldset>
  );
}
