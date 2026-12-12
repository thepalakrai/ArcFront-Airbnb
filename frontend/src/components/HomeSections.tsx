"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { ListingCardData } from "@/lib/types";
import ListingCarousel from "./ListingCarousel";
import { isGuestFavourite, ListingSkeleton } from "./ListingCard";

const UNIQUE_CATEGORIES = ["Treehouses", "Cabins", "Historical homes", "Desert", "Amazing pools"];

/** Builds the homepage rows from real listing data — no invented locations. */
export default function HomeSections() {
  const [items, setItems] = useState<ListingCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api.search({ page: 1, page_size: 60 })
      .then(async (res) => {
        if (!res.has_more) return res.items;
        const next = await api.search({ page: 2, page_size: 60 });
        return [...res.items, ...next.items];
      })
      .then((all) => { setItems(all); setError(null); })
      .catch((e) => setError(e instanceof Error ? e.message : "Something went wrong"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);
  useEffect(() => {
    window.addEventListener("stayly:user-changed", load);
    return () => window.removeEventListener("stayly:user-changed", load);
  }, [load]);

  const sections = useMemo(() => {
    if (items.length === 0) return [];

    const byCity = new Map<string, ListingCardData[]>();
    items.forEach((l) => byCity.set(l.city, [...(byCity.get(l.city) ?? []), l]));
    const cityRows = [...byCity.entries()]
      .filter(([, list]) => list.length >= 2)
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([city, list]) => ({
        title: `Available in ${city} this weekend`,
        items: list,
        href: `/?location=${encodeURIComponent(city)}`,
      }));

    const popular = [...items]
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.review_count - a.review_count)
      .slice(0, 14);
    const favourites = items.filter(isGuestFavourite);
    const unique = items.filter((l) => UNIQUE_CATEGORIES.includes(l.category)).slice(0, 14);
    const beach = items.filter((l) => l.category === "Beachfront").slice(0, 14);
    const countryside = items.filter((l) => l.category === "Countryside").slice(0, 14);

    return [
      ...cityRows,
      { title: "Popular homes near you", items: popular },
      { title: "Guest favourite stays", items: favourites },
      { title: "Explore unique stays", items: unique },
      { title: "Beachfront escapes", items: beach },
      { title: "Countryside retreats", items: countryside },
    ];
  }, [items]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => <ListingSkeleton key={i} />)}
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-20 text-center">
        <h3 className="text-xl font-semibold">We couldn&apos;t load stays</h3>
        <p className="mt-2 text-ink-soft">{error}. Is the API running?</p>
        <button className="btn-dark mt-6" onClick={load}>Try again</button>
      </div>
    );
  }

  return <>{sections.map((s) => <ListingCarousel key={s.title} {...s} />)}</>;
}
