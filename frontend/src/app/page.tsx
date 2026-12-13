"use client";

import { List, Map as MapIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import CategoryBar from "@/components/CategoryBar";
import FilterModal from "@/components/FilterModal";
import HomeSections from "@/components/HomeSections";
import ListingGrid from "@/components/ListingGrid";
import type { MapBounds } from "@/components/MapView";
import { useListingSearch } from "@/components/useListingSearch";
import { useT } from "@/lib/i18n";
import { countFilters, parseSearchParams, toQuery, tripQuery, withoutFilters } from "@/lib/searchUrl";
import type { SearchParams } from "@/lib/types";

// Leaflet touches `window`, so the map is client-only.
const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full rounded-2xl" />,
});

function Explore() {
  const t = useT();
  const router = useRouter();
  const sp = useSearchParams();
  const params = useMemo(() => parseSearchParams(sp), [sp]);
  const urlKey = sp.toString();

  const [showMap, setShowMap] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchAsMove, setSearchAsMove] = useState(false);
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  // a new search from the bar / filters resets any "search as I move the map" area
  useEffect(() => { setBounds(null); }, [urlKey]);

  const browsing = toQuery(params) === "";
  const apiParams: SearchParams = useMemo(
    () => (showMap && searchAsMove && bounds ? { ...params, ...bounds } : params),
    [params, showMap, searchAsMove, bounds],
  );
  const { items, total, loading, error, hasMore, loadMore, reload } = useListingSearch(apiParams, showMap ? 48 : 24, !browsing);

  const go = useCallback((p: SearchParams) => router.push(`/${toQuery(p)}`, { scroll: false }), [router]);
  const selectCategory = useCallback((category?: string) => {
    setBounds(null);
    go({ ...params, category });
  }, [go, params]);
  const query = tripQuery(params);
  const filterCount = countFilters(params);

  const clearFilters = () => {
    if (filterCount > 0) { setBounds(null); go(withoutFilters(params)); }
    else if (bounds) setBounds(null);
    else router.push("/");
  };

  const place = params.neighbourhood ? `${params.neighbourhood}, ${params.location ?? ""}` : params.location;
  const heading =
    total === null ? t("results.stays", "Stays")
    : place ? (total === 1 ? t("results.inplace1", "1 stay in {place}", { place }) : t("results.inplace", "{n} stays in {place}", { n: total.toLocaleString(), place }))
    : total === 1 ? t("results.one", "1 stay") : t("results.n", "{n} stays", { n: total.toLocaleString() });

  return (
    <>
      <CategoryBar
        value={params.category} onSelect={selectCategory}
        onFilters={() => setFiltersOpen(true)} filterCount={filterCount}
      />
      <FilterModal
        open={filtersOpen} onClose={() => setFiltersOpen(false)}
        value={params} onApply={(v) => { setBounds(null); go(v); }}
      />
      <main className="page-x pb-16 pt-7">
        {browsing ? (
          <>
            <HomeSections />
            <section className="mt-12 rounded-3xl bg-wash px-6 py-12 text-center sm:px-10">
              <h2 className="text-[24px] font-semibold sm:text-[28px]">Become a host</h2>
              <p className="mx-auto mt-2 max-w-lg text-ink-soft">
                Turn your spare space into extra income. Host on your own schedule, with Stayly Cover behind every booking.
              </p>
              <Link href="/host" className="btn-dark mt-6">Start hosting</Link>
            </section>
          </>
        ) : (
          <>
            <div className={showMap ? "lg:grid lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] lg:items-start lg:gap-6" : ""}>
              <div className={showMap ? "hidden lg:block" : ""}>
                <div className="mb-6">
                  <h1 className="text-[20px] font-semibold" aria-live="polite">{heading}</h1>
                  {params.category && <p className="mt-1 text-sm text-ink-soft">{params.category}</p>}
                  {bounds && searchAsMove && showMap && (
                    <p className="mt-1 text-sm text-ink-soft">{t("results.maparea", "Showing stays in the map area")}</p>
                  )}
                </div>
                <div className={loading && items.length > 0 ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={loading}>
                  <ListingGrid
                    items={items} loading={loading} error={error} hasMore={hasMore}
                    onLoadMore={loadMore} onRetry={reload} onClear={clearFilters} query={query}
                    layout={showMap ? "split" : "wide"} hoveredId={hovered} onHover={showMap ? setHovered : undefined}
                    pageSize={showMap ? 8 : 12}
                  />
                </div>
              </div>

              {showMap && (
                <div className="h-[calc(100vh-260px)] min-h-[420px] lg:sticky lg:top-[calc(var(--header-h,77px)+76px)] lg:h-[calc(100vh-var(--header-h,77px)-92px)]">
                  <MapView
                    className="h-full"
                    items={items} hoveredId={hovered} fitKey={urlKey} query={query}
                    searchAsMove={searchAsMove}
                    onSearchAsMoveChange={(on) => { setSearchAsMove(on); if (!on) setBounds(null); }}
                    onBoundsChange={setBounds}
                  />
                </div>
              )}
            </div>

            <button
              onClick={() => { setShowMap((v) => !v); setHovered(null); }}
              className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 py-3.5 text-sm font-semibold text-white shadow-card transition hover:scale-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {showMap
                ? <>{t("common.showlist", "Show list")} <List size={16} /></>
                : <>{t("common.showmap", "Show map")} <MapIcon size={16} /></>}
            </button>
          </>
        )}
      </main>
    </>
  );
}

export default function HomePage() {
  return <Suspense><Explore /></Suspense>;
}
