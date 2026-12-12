"use client";

import { ChevronLeft, ChevronRight, Heart, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { inr } from "@/lib/format";
import type { ListingCardData } from "@/lib/types";

interface Props {
  listing: ListingCardData;
  /** carry the search dates over to the detail page */
  query?: string;
}

/** Derived from real rating/review data, never from invented fields. */
export const isGuestFavourite = (l: ListingCardData) =>
  (l.rating ?? 0) >= 4.5 && l.review_count >= 2;

export default function ListingCard({ listing: l, query = "" }: Props) {
  const { wishlist, toggleWish } = useApp();
  const [idx, setIdx] = useState(0);
  const wished = wishlist.has(l.id);
  const last = l.image_urls.length - 1;

  const step = (e: React.MouseEvent, d: number) => {
    e.preventDefault();
    e.stopPropagation();
    setIdx((i) => Math.min(last, Math.max(0, i + d)));
  };

  return (
    <Link href={`/listings/${l.id}${query}`} className="group block min-w-0">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-wash">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={l.image_urls[idx]} alt={l.title} loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
        />
        {isGuestFavourite(l) && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold leading-none shadow-sm">
            Guest favourite
          </span>
        )}
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWish(l.id); }}
          aria-label={wished ? "Remove from wishlist" : "Save to wishlist"} aria-pressed={wished}
          className="absolute right-2.5 top-2.5 transition active:scale-90"
        >
          <Heart size={23} strokeWidth={1.6} className={`drop-shadow ${wished ? "fill-brand text-brand" : "fill-white/85 text-ink"}`} />
        </button>

        {l.image_urls.length > 1 && (
          <>
            {idx > 0 && (
              <button onClick={(e) => step(e, -1)} aria-label="Previous photo"
                className="absolute left-2 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow transition hover:scale-105 group-hover:flex">
                <ChevronLeft size={14} />
              </button>
            )}
            {idx < last && (
              <button onClick={(e) => step(e, 1)} aria-label="Next photo"
                className="absolute right-2 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow transition hover:scale-105 group-hover:flex">
                <ChevronRight size={14} />
              </button>
            )}
            <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-1">
              {l.image_urls.map((_, i) => (
                <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === idx ? "bg-white" : "bg-white/60"}`} />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="pt-2 text-[13px] leading-[18px]" title={l.title}>
        <h3 className="truncate font-semibold">{l.property_type} in {l.city}</h3>
        <p className="mt-0.5 flex items-center gap-1 text-ink-soft">
          <span>{inr(l.price_per_night)} for 1 night</span>
          <span className="text-line">·</span>
          <Star size={11} className="fill-ink text-ink" />
          <span>{l.rating ? l.rating.toFixed(2) : "New"}</span>
        </p>
      </div>
    </Link>
  );
}

export function ListingSkeleton() {
  return (
    <div>
      <div className="skeleton aspect-square rounded-2xl" />
      <div className="skeleton mt-3 h-3.5 w-3/4 rounded" />
      <div className="skeleton mt-2 h-3.5 w-2/3 rounded" />
      <div className="skeleton mt-2 h-3.5 w-1/3 rounded" />
    </div>
  );
}
