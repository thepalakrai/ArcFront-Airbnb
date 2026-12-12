"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { ListingCardData, SearchParams } from "@/lib/types";
import ListingCard, { ListingSkeleton } from "./ListingCard";

const PAGE_SIZE = 12;

interface Props {
  params: SearchParams;
  query?: string;
  onTotal?: (n: number) => void;
  onClear?: () => void;
}

/** Infinite-scroll grid: fetches the next page when the sentinel enters the viewport. */
export default function ListingGrid({ params, query, onTotal, onClear }: Props) {
  const [items, setItems] = useState<ListingCardData[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(params);
  const reqId = useRef(0);

  const load = useCallback(async (p: number, reset: boolean) => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.search({ ...params, page: p, page_size: PAGE_SIZE });
      if (id !== reqId.current) return; // stale response
      setItems((prev) => (reset ? res.items : [...prev, ...res.items]));
      setHasMore(res.has_more);
      setPage(p);
      onTotal?.(res.total);
    } catch (e) {
      if (id !== reqId.current) return;
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // new search -> start over
  useEffect(() => {
    setItems([]); setHasMore(true);
    load(1, true);
  }, [load]);

  // re-fetch hearts when the signed-in user changes
  useEffect(() => {
    const h = () => load(1, true);
    window.addEventListener("stayly:user-changed", h);
    return () => window.removeEventListener("stayly:user-changed", h);
  }, [load]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasMore && !loading && !error) load(page + 1, false);
    }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, error, page, load]);

  if (error && items.length === 0) {
    return (
      <div className="py-24 text-center">
        <h3 className="text-xl font-semibold">We couldn&apos;t load stays</h3>
        <p className="mt-2 text-ink-soft">{error}. Is the API running?</p>
        <button className="btn-dark mt-6" onClick={() => load(1, true)}>Try again</button>
      </div>
    );
  }

  if (!loading && items.length === 0) {
    return (
      <div className="py-24 text-center">
        <h3 className="text-xl font-semibold">No exact matches</h3>
        <p className="mt-2 text-ink-soft">Try changing or removing some of your filters or adjusting your search area.</p>
        {onClear && <button className="btn-outline mt-6" onClick={onClear}>Remove all filters</button>}
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {items.map((l) => <ListingCard key={l.id} listing={l} query={query} />)}
        {loading && Array.from({ length: items.length ? 4 : PAGE_SIZE }).map((_, i) => <ListingSkeleton key={`s${i}`} />)}
      </div>
      <div ref={sentinel} className="h-10" />
      {!hasMore && items.length > 0 && (
        <p className="py-8 text-center text-sm text-ink-soft">You&apos;ve seen all {items.length} stays</p>
      )}
      {error && items.length > 0 && (
        <div className="py-6 text-center"><button className="btn-outline" onClick={() => load(page + 1, false)}>Show more</button></div>
      )}
    </>
  );
}
