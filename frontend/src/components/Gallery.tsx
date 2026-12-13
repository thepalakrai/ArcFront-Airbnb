"use client";

import { ChevronLeft, ChevronRight, Grid2x2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import SafeImage from "@/components/SafeImage";

export interface GalleryImage { url: string; caption?: string }

/** Plain URLs are still accepted for older callers. */
type ImageInput = string | GalleryImage;
const norm = (i: ImageInput): GalleryImage => (typeof i === "string" ? { url: i } : i);

/**
 * Airbnb-style 1 + 4 photo grid, a "Photo tour" (every photo with its caption) and a full-screen lightbox.
 * Escape closes the lightbox first, then the tour.
 */
export default function Gallery({ images, title }: { images: ImageInput[]; title: string }) {
  const list = images.map(norm);
  const [tour, setTour] = useState(false);
  const [idx, setIdx] = useState<number | null>(null); // lightbox position
  const closeRef = useRef<HTMLButtonElement>(null);
  const n = list.length;

  const prev = useCallback(() => setIdx((i) => (i === null ? i : (i - 1 + n) % n)), [n]);
  const next = useCallback(() => setIdx((i) => (i === null ? i : (i + 1) % n)), [n]);

  const overlay = tour || idx !== null;
  useEffect(() => {
    if (!overlay) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); if (idx !== null) setIdx(null); else setTour(false); }
      if (idx !== null && e.key === "ArrowLeft") prev();
      if (idx !== null && e.key === "ArrowRight") next();
    };
    document.addEventListener("keydown", k);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = before; };
  }, [overlay, idx, prev, next]);

  useEffect(() => { if (overlay) closeRef.current?.focus(); }, [overlay, idx === null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (n === 0) {
    return <div className="flex h-[280px] items-center justify-center rounded-xl bg-wash text-ink-soft sm:h-[420px]">No photos yet</div>;
  }

  const cell = "relative h-full w-full overflow-hidden bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink";
  const img = "h-full w-full object-cover transition duration-300 hover:brightness-90";
  const cur = idx !== null ? list[idx] : null;

  return (
    <>
      {/* mobile: single hero */}
      <div className="relative -mx-5 aspect-[4/3] overflow-hidden sm:hidden">
        <SafeImage src={list[0].url} alt={list[0].caption || title} className="h-full w-full object-cover" onClick={() => setIdx(0)} />
        <button onClick={() => setTour(true)} className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold shadow">
          <Grid2x2 size={12} /> {n} photos
        </button>
      </div>

      {/* tablet / desktop grid */}
      <div className="relative hidden h-[420px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-xl sm:grid lg:h-[480px]">
        <button className={`${cell} ${n === 1 ? "col-span-4" : "col-span-2"} row-span-2`} onClick={() => setIdx(0)} aria-label="Open photo 1">
          <SafeImage src={list[0].url} alt={list[0].caption || title} className={img} />
        </button>
        {n > 1 && [1, 2, 3, 4].map((i) => (
          <button key={i} className={cell} onClick={() => setIdx(i)} aria-label={`Open photo ${i + 1}`} disabled={!list[i]}>
            {list[i] && (
              <SafeImage src={list[i].url} alt={list[i].caption ? `${title} – ${list[i].caption}` : `${title} – photo ${i + 1}`} className={img} />
            )}
          </button>
        ))}
        <button onClick={() => setTour(true)} className="absolute bottom-4 right-4 flex items-center gap-2 rounded-lg border border-ink bg-white px-4 py-1.5 text-sm font-semibold shadow hover:bg-wash">
          <Grid2x2 size={14} /> Show all photos
        </button>
      </div>

      {/* Photo tour */}
      {tour && (
        <div className="fixed inset-0 z-[150] flex animate-fadeIn flex-col bg-white" role="dialog" aria-modal="true" aria-label="Photo tour">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <button ref={idx === null ? closeRef : undefined} onClick={() => setTour(false)} aria-label="Close photo tour" className="rounded-full p-2 hover:bg-wash"><X size={20} /></button>
            <h2 className="text-base font-semibold">Photo tour</h2>
            <span className="w-9" />
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-8">
            <div className="mx-auto grid max-w-[900px] grid-cols-2 gap-3">
              {list.map((im, i) => (
                <figure key={i} className={i % 3 === 0 ? "col-span-2" : ""}>
                  <button onClick={() => setIdx(i)} aria-label={`Open photo ${i + 1}${im.caption ? `: ${im.caption}` : ""}`}
                    className={`block w-full overflow-hidden rounded-lg bg-wash ${i % 3 === 0 ? "aspect-[16/9]" : "aspect-[4/3]"}`}>
                    <SafeImage src={im.url} alt={im.caption || `${title} – photo ${i + 1}`} loading="lazy" className={img} />
                  </button>
                  {im.caption && <figcaption className="mt-1.5 text-sm text-ink-soft">{im.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {cur && idx !== null && (
        <div className="fixed inset-0 z-[160] flex animate-fadeIn flex-col bg-black" role="dialog" aria-modal="true" aria-label="Photo viewer">
          <div className="flex items-center justify-between p-4 text-white">
            <button ref={closeRef} onClick={() => setIdx(null)} aria-label="Close photo viewer" className="rounded-full p-2 hover:bg-white/10"><X size={20} /></button>
            <span className="text-sm" aria-live="polite">{idx + 1} / {n}</span>
            <span className="w-9" />
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-2">
            {n > 1 && <button onClick={prev} aria-label="Previous photo" className="absolute left-4 z-10 rounded-full bg-white p-3 text-black hover:bg-white/90"><ChevronLeft size={20} /></button>}
            <SafeImage src={cur.url} alt={cur.caption || `${title} – photo ${idx + 1}`} className="max-h-full max-w-full rounded-lg object-contain" />
            {n > 1 && <button onClick={next} aria-label="Next photo" className="absolute right-4 z-10 rounded-full bg-white p-3 text-black hover:bg-white/90"><ChevronRight size={20} /></button>}
          </div>
          <p className="min-h-[1.75rem] px-4 pb-2 text-center text-sm text-white">{cur.caption}</p>
          <div className="no-scrollbar flex justify-center gap-2 overflow-x-auto p-4 pt-0">
            {list.map((im, i) => (
              <button key={i} onClick={() => setIdx(i)} aria-label={`Show photo ${i + 1}`} aria-current={i === idx}
                className={`h-14 w-20 shrink-0 overflow-hidden rounded ${i === idx ? "ring-2 ring-white" : "opacity-60 hover:opacity-100"}`}>
                <SafeImage src={im.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
