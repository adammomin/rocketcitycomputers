"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ZoomIn, X } from "lucide-react";
import type { Photo } from "../lib/catalog";
import { ProductImage } from "./product-image";
export default function Gallery({ photos }: { photos: Photo[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [index, set] = useState(0);
  const modal = useRef<HTMLDialogElement>(null);
  const count = photos.length,
    current = photos[index] ?? photos[0];
  function move(n: number) {
    set((i) => (i + n + count) % count);
  }
  const controls = count > 1 && (
    <>
      <button
        disabled={!ready}
        className="back"
        aria-label="Previous image"
        onClick={() => move(-1)}
      >
        <ChevronLeft />
      </button>
      <button
        disabled={!ready}
        className="forward"
        aria-label="Next image"
        onClick={() => move(1)}
      >
        <ChevronRight />
      </button>
    </>
  );
  return (
    <div
      className="viewer"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}
    >
      <div className="photo-stage">
        <button
          disabled={!ready}
          className="magnify"
          aria-label="Enlarge image"
          onClick={() => modal.current?.showModal()}
        >
          <ProductImage photo={current} />
          <ZoomIn />
        </button>
        {controls}
      </div>
      <div className="row" aria-live="polite">
        <small>
          {current.source === "actual"
            ? "Actual unit photo"
            : "Stock image · Illustrative only"}
        </small>
        <b>
          {index + 1} / {count}
        </b>
      </div>
      <div className="thumbs">
        {photos.map((p, i) => (
          <button
            disabled={!ready}
            key={i}
            onClick={() => set(i)}
            aria-label={"View image " + (i + 1)}
            aria-pressed={index === i}
          >
            <ProductImage photo={p} />
          </button>
        ))}
      </div>
      <dialog ref={modal} aria-label="Image preview">
        <button
          disabled={!ready}
          className="close-preview"
          aria-label="Close preview"
          onClick={() => modal.current?.close()}
        >
          <X />
        </button>
        <ProductImage photo={current} />
        {controls}
        <div aria-live="polite">
          {index + 1} / {count} · {current.alt}
        </div>
      </dialog>
    </div>
  );
}
