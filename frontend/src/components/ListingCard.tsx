"use client";

import { ChevronLeft, ChevronRight, Heart, Plus, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { inr } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { ListingCardData } from "@/lib/types";
import SafeImage from "@/components/SafeImage";

interface Props {
  listing: ListingCardData;
  /** carry the search dates over to the detail page */
  query?: string;
  /** highlight ring (e.g. the matching map pin is selected) */
  highlighted?: boolean;
  onHover?: (id: number | null) => void;
  /** show a small "+ List" button that opens the save-to-list picker (wishlist pages) */
  showSave?: boolean;
  /** extra content under the card, outside the link (e.g. a Remove button) */
  footer?: React.ReactNode;
}

export const isGuestFavourite = (l: ListingCardData) => l.is_guest_favourite;

export default function ListingCard({ listing: l, query = "", highlighted, onHover, showSave, footer }: Props) {
  const t = useT();
  const { wishlist, toggleWish, openSave } = useApp();
  const [idx, setIdx] = useState(0);
  const wished = wishlist.has(l.id);
  const last = l.image_urls.length - 1;

  const step = (e: React.MouseEvent, d: number) => {
    e.preventDefault();
    e.stopPropagation();
    setIdx((i) => Math.min(last, Math.max(0, i + d)));
  };

  const dated = l.total_price !== null && l.nights !== null && l.nights > 0;

  return (
    <div
      className="min-w-0"
      onMouseEnter={onHover ? () => onHover(l.id) : undefined}
      onMouseLeave={onHover ? () => onHover(null) : undefined}
    >
      <Link href={`/listings/${l.id}${query}`} className="group block min-w-0 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
        <div className={`relative aspect-square overflow-hidden rounded-2xl bg-wash ${highlighted ? "ring-2 ring-ink" : ""}`}>
          {l.image_urls[idx] && (
            <SafeImage
              src={l.image_urls[idx]} alt={l.title} loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
          )}
          <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
            {l.is_guest_favourite && (
              <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold leading-none shadow-sm">
                {t("badge.guestfav", "Guest favourite")}
              </span>
            )}
            {l.is_superhost && (
              <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold leading-none shadow-sm">
                {t("badge.superhost", "Superhost")}
              </span>
            )}
          </div>
          <button
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWish(l.id); }}
            aria-label={wished ? "Remove from wishlist" : "Save to wishlist"} aria-pressed={wished}
            className="absolute right-2.5 top-2.5 transition active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <Heart size={23} strokeWidth={1.6} className={`drop-shadow ${wished ? "fill-brand text-brand" : "fill-black/40 text-white"}`} />
          </button>
          {showSave && (
            <button
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); openSave(l.id); }}
              aria-label={`Save ${l.title} to a list`}
              className="absolute bottom-2.5 right-2.5 flex items-center gap-0.5 rounded-full bg-white px-2 py-1 text-[11px] font-semibold leading-none shadow transition hover:scale-105"
            >
              <Plus size={11} strokeWidth={3} /> {t("card.list", "List")}
            </button>
          )}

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
                {l.image_urls.slice(0, 7).map((_, i) => (
                  <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === idx ? "bg-white" : "bg-white/60"}`} />
                ))}
              </div>
            </>
          )}
        </div>

        <div className="pt-2 text-[13px] leading-[18px]" title={l.title}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate font-semibold">
              {l.property_type} in {l.neighbourhood ? `${l.neighbourhood}, ` : ""}{l.city}
            </h3>
            <span className="flex shrink-0 items-center gap-1">
              <Star size={11} className="fill-ink text-ink" />
              <span>{l.rating ? l.rating.toFixed(2) : t("badge.new", "New")}</span>
            </span>
          </div>
          <p className="mt-0.5 truncate text-ink-soft">{l.title}</p>
          <p className="mt-0.5 text-ink-soft">
            {dated ? (
              <>
                <b className="font-semibold text-ink">{inr(l.total_price as number)}</b>{" "}
                {l.nights === 1
                  ? t("card.for1night", "for 1 night")
                  : t("card.fornights", "for {n} nights", { n: l.nights as number })}
              </>
            ) : (
              <>
                <b className="font-semibold text-ink">{inr(l.price_per_night)}</b> {t("common.night", "night")}
              </>
            )}
          </p>
        </div>
      </Link>
      {footer}
    </div>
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
