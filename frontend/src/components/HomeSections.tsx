"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { ListingCardData } from "@/lib/types";
import ListingCarousel from "./ListingCarousel";
import { isGuestFavourite, ListingSkeleton } from "./ListingCard";

interface Section {
  title: { key: string; fallback: string; vars?: Record<string, string> };
  items: ListingCardData[];
  href?: string;
}

const UNIQUE_CATEGORIES = ["Treehouses", "Cabins", "Historical homes", "Desert", "Amazing pools"];

/** Builds the homepage rows from real listing data — no invented locations. */
export default function HomeSections() {
  const t = useT();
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
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);
  useEffect(() => {
    window.addEventListener("stayly:user-changed", load);
    return () => window.removeEventListener("stayly:user-changed", load);
  }, [load]);

  const sections = useMemo((): Section[] => {
    if (items.length === 0) return [];

    const rowSize = 14;
    const fillRow = (list: ListingCardData[]) => {
      if (list.length >= rowSize) return list.slice(0, rowSize);
      const ids = new Set(list.map((l) => l.id));
      const anchor = list[0];
      const distance = (l: ListingCardData) =>
        Math.hypot(l.latitude - anchor.latitude, l.longitude - anchor.longitude);
      const nearby = items.filter((l) => !ids.has(l.id)).sort((a, b) => distance(a) - distance(b));
      return [...list, ...nearby].slice(0, rowSize);
    };

    const byCity = new Map<string, ListingCardData[]>();
    items.forEach((l) => byCity.set(l.city, [...(byCity.get(l.city) ?? []), l]));
    const cityRows = [...byCity.entries()]
      .filter(([, list]) => list.length >= 2)
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([city, list]) => ({
        title: { key: "home.staysin", fallback: "Stays in {city}", vars: { city } },
        items: fillRow(list),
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
      { title: { key: "home.popular", fallback: "Popular homes near you" }, items: popular },
      { title: { key: "home.favourites", fallback: "Guest favourite stays" }, items: favourites },
      { title: { key: "home.unique", fallback: "Explore unique stays" }, items: unique },
      { title: { key: "home.beach", fallback: "Beachfront escapes" }, items: beach },
      { title: { key: "home.countryside", fallback: "Countryside retreats" }, items: countryside },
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
        <h3 className="text-xl font-semibold">{t("grid.error", "We couldn't load stays")}</h3>
        <p className="mt-2 text-ink-soft">{error}</p>
        <button className="btn-dark mt-6" onClick={load}>{t("common.retry", "Try again")}</button>
      </div>
    );
  }

  return (
    <>
      {sections.map((s) => (
        <ListingCarousel key={s.title.key + (s.title.vars?.city ?? "")} title={t(s.title.key, s.title.fallback, s.title.vars)} items={s.items} href={s.href} />
      ))}
    </>
  );
}
