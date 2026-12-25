"use client";
import { useState } from "react";
import type { Photo } from "../lib/catalog";
export function ProductImage({
  photo,
  lazy = false,
}: {
  photo: Photo;
  lazy?: boolean;
}) {
  const [failed, setFailed] = useState("");
  if (failed === photo.url)
    return (
      <span role="img" aria-label={photo.alt}>
        Photo unavailable
      </span>
    );
  return (
    <img
      src={photo.url}
      alt={photo.alt}
      loading={lazy ? "lazy" : "eager"}
      referrerPolicy="no-referrer"
      onError={() => setFailed(photo.url)}
    />
  );
}
