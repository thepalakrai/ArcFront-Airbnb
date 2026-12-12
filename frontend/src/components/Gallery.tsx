"use client";

import { ChevronLeft, ChevronRight, Grid2x2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

/** Airbnb-style 1 + 4 photo grid with a full-screen lightbox. */
export default function Gallery({ images, title }: { images: string[]; title: string }) {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);

  const show = (i: number) => { setIdx(i); setOpen(true); };
  const prev = useCallback(() => setIdx((i) => (i - 1 + images.length) % images.length), [images.length]);
  const next = useCallback(() => setIdx((i) => (i + 1) % images.length), [images.length]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    document.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open, prev, next]);

  const cell = "relative h-full w-full overflow-hidden bg-wash";
  const img = "h-full w-full object-cover transition duration-300 hover:brightness-90";

  return (
    <>
      {/* mobile: single swipe-able hero */}
      <div className="relative -mx-5 aspect-[4/3] overflow-hidden sm:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[0]} alt={title} className="h-full w-full object-cover" onClick={() => show(0)} />
        <button onClick={() => show(0)} className="absolute bottom-3 right-3 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold shadow">1 / {images.length}</button>
      </div>

      {/* tablet / desktop grid */}
      <div className="relative hidden h-[420px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-xl sm:grid lg:h-[480px]">
        <button className={`${cell} col-span-2 row-span-2`} onClick={() => show(0)} aria-label="Open photo 1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={images[0]} alt={title} className={img} />
        </button>
        {[1, 2, 3, 4].map((i) => (
          <button key={i} className={cell} onClick={() => show(i)} aria-label={`Open photo ${i + 1}`} disabled={!images[i]}>
            {images[i] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={images[i]} alt={`${title} – photo ${i + 1}`} className={img} />
            )}
          </button>
        ))}
        <button onClick={() => show(0)} className="absolute bottom-4 right-4 flex items-center gap-2 rounded-lg border border-ink bg-white px-4 py-1.5 text-sm font-semibold shadow hover:bg-wash">
          <Grid2x2 size={14} /> Show all photos
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[150] flex animate-fadeIn flex-col bg-black" role="dialog" aria-modal="true" aria-label="Photo gallery">
          <div className="flex items-center justify-between p-4 text-white">
            <button onClick={() => setOpen(false)} aria-label="Close gallery" className="rounded-full p-2 hover:bg-white/10"><X size={20} /></button>
            <span className="text-sm">{idx + 1} / {images.length}</span>
            <span className="w-9" />
          </div>
          <div className="relative flex flex-1 items-center justify-center px-4 pb-4">
            <button onClick={prev} aria-label="Previous photo" className="absolute left-4 z-10 rounded-full bg-white/90 p-3 hover:bg-white"><ChevronLeft size={20} /></button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={images[idx]} alt={`${title} – photo ${idx + 1}`} className="max-h-full max-w-full rounded-lg object-contain" />
            <button onClick={next} aria-label="Next photo" className="absolute right-4 z-10 rounded-full bg-white/90 p-3 hover:bg-white"><ChevronRight size={20} /></button>
          </div>
          <div className="no-scrollbar flex justify-center gap-2 overflow-x-auto p-4">
            {images.map((u, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={u} alt="" onClick={() => setIdx(i)} className={`h-14 w-20 shrink-0 cursor-pointer rounded object-cover ${i === idx ? "ring-2 ring-white" : "opacity-60 hover:opacity-100"}`} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
