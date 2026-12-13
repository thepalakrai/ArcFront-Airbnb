"use client";

import { useEffect, useRef } from "react";
import { useT } from "@/lib/i18n";
import type { ListingCardData } from "@/lib/types";
import ListingCard, { ListingSkeleton } from "./ListingCard";

interface Props {
  items: ListingCardData[];
  loading?: boolean;
  error?: string | null;
  hasMore?: boolean;
  onLoadMore?: () => void;
  onRetry?: () => void;
  /** shows a "Clear filters" button in the empty state */
  onClear?: () => void;
  query?: string;
  /** "wide" = responsive 2-6 columns, "split" = 2 columns (list next to a map) */
  layout?: "wide" | "split";
  hoveredId?: number | null;
  onHover?: (id: number | null) => void;
  showSave?: boolean;
  renderFooter?: (l: ListingCardData) => React.ReactNode;
  /** replaces the default empty state */
  empty?: React.ReactNode;
  pageSize?: number;
}

const GRIDS = {
  wide: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6",
  split: "grid-cols-1 min-[480px]:grid-cols-2",
};

/** Presentational listing grid with infinite scroll (sentinel + a "Show more" button fallback). */
export default function ListingGrid({
  items, loading = false, error = null, hasMore = false, onLoadMore, onRetry, onClear, query, layout = "wide",
  hoveredId, onHover, showSave, renderFooter, empty, pageSize = 12,
}: Props) {
  const t = useT();
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !onLoadMore) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasMore && !loading && !error) onLoadMore();
    }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, error, onLoadMore]);

  if (error && items.length === 0) {
    return (
      <div className="py-24 text-center" role="alert">
        <h3 className="text-xl font-semibold">{t("grid.error", "We couldn't load stays")}</h3>
        <p className="mt-2 text-ink-soft">{error}</p>
        {onRetry && <button className="btn-dark mt-6" onClick={onRetry}>{t("common.retry", "Try again")}</button>}
      </div>
    );
  }

  if (!loading && items.length === 0) {
    return (
      <>
        {empty ?? (
          <div className="py-24 text-center">
            <h3 className="text-xl font-semibold">{t("grid.empty", "No exact matches")}</h3>
            <p className="mt-2 text-ink-soft">{t("grid.empty.sub", "Try changing or removing some of your filters or adjusting your search area.")}</p>
            {onClear && <button className="btn-outline mt-6" onClick={onClear}>{t("grid.clear", "Clear filters")}</button>}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div className={`grid gap-x-4 gap-y-8 ${GRIDS[layout]}`}>
        {items.map((l) => (
          <ListingCard
            key={l.id} listing={l} query={query} showSave={showSave}
            highlighted={hoveredId === l.id} onHover={onHover} footer={renderFooter?.(l)}
          />
        ))}
        {loading && Array.from({ length: items.length ? 4 : pageSize }).map((_, i) => <ListingSkeleton key={`s${i}`} />)}
      </div>
      <div ref={sentinel} className="h-6" />
      {hasMore && !loading && onLoadMore && (
        <div className="pb-6 text-center"><button className="btn-outline" onClick={onLoadMore}>{t("grid.showmore", "Show more")}</button></div>
      )}
      {error && items.length > 0 && (
        <div className="py-4 text-center text-sm text-ink-soft" role="alert">
          {error}
          <button className="btn-outline ml-3" onClick={onLoadMore}>{t("common.retry", "Try again")}</button>
        </div>
      )}
      {!hasMore && !loading && items.length > 0 && onLoadMore && (
        <p className="py-6 text-center text-sm text-ink-soft">{items.length === 1 ? t("grid.seenall1", "You've seen the only stay") : t("grid.seenall", "You've seen all {n} stays", { n: items.length })}</p>
      )}
    </>
  );
}
