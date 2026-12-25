"use client";
import { useRef } from "react";
export default function Gallery({
  photos,
}: {
  photos: { url: string; alt: string }[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      {photos.map((p) => (
        <button
          key={p.url}
          onClick={() => {
            const d = dialog.current!;
            d.querySelector("img")!.src = p.url;
            d.querySelector("img")!.alt = p.alt;
            d.showModal();
          }}
        >
          <img src={p.url} alt={p.alt} />
        </button>
      ))}
      <dialog ref={dialog}>
        <button onClick={() => dialog.current?.close()}>Close</button>
        <img alt="" />
      </dialog>
    </>
  );
}
