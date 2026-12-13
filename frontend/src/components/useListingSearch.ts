"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { ListingCardData, SearchParams } from "@/lib/types";

/**
 * Paged search. Changing `params` starts over (the previous results stay on screen, dimmed by the
 * caller via `loading`, until the new page arrives). Stale responses are dropped.
 */
export function useListingSearch(params: SearchParams, pageSize: number, enabled = true) {
  const [items, setItems] = useState<ListingCardData[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);
  const key = JSON.stringify([params, pageSize]);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const load = useCallback(async (p: number, reset: boolean) => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.search({ ...paramsRef.current, page: p, page_size: pageSize });
      if (id !== reqId.current) return; // stale
      setItems((prev) => {
        if (reset) return res.items;
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...res.items.filter((x) => !seen.has(x.id))];
      });
      setHasMore(res.has_more);
      setTotal(res.total);
      setPage(p);
    } catch (e) {
      if (id !== reqId.current) return;
      setError(errorMessage(e));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // new search -> start over
  useEffect(() => { if (enabled) load(1, true); }, [load, enabled]);

  // re-fetch hearts when the signed-in user changes
  useEffect(() => {
    if (!enabled) return;
    const h = () => load(1, true);
    window.addEventListener("stayly:user-changed", h);
    return () => window.removeEventListener("stayly:user-changed", h);
  }, [load, enabled]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore) load(page + 1, false);
  }, [loading, hasMore, load, page]);

  return { items, total, loading, error, hasMore, loadMore, reload: () => load(1, true), page };
}
