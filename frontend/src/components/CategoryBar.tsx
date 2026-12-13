"use client";

import { useEffect, useState } from "react";
import {
  Building2, Castle, Grid2x2, Home, Leaf, LucideIcon, Mountain,
  Palmtree, SlidersHorizontal, Sparkles, TreePine, Waves,
} from "lucide-react";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "Amazing pools": Waves,
  Beachfront: Palmtree,
  Cabins: Home,
  Countryside: Leaf,
  Desert: Sparkles,
  "Historical homes": Castle,
  "Iconic cities": Building2,
  Lakefront: Waves,
  "Mountain views": Mountain,
  Treehouses: TreePine,
};

interface Props {
  value?: string;
  onSelect: (category?: string) => void;
  onFilters: () => void;
  filterCount: number;
}

function Tab({ label, icon: Icon, active, onClick }: {
  label: string; icon: LucideIcon; active: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button" role="tab" aria-selected={active} onClick={onClick}
      className={`group flex min-w-fit flex-col items-center gap-1.5 border-b-2 px-1 pb-2.5 pt-1 text-[11px] font-semibold transition ${active ? "border-ink text-ink" : "border-transparent text-ink-soft hover:border-line hover:text-ink"}`}
    >
      <Icon size={22} strokeWidth={active ? 2 : 1.6} aria-hidden />
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}

/** Airbnb-style category strip with a Filters button; categories come from the live listing data. */
export default function CategoryBar({ value, onSelect, onFilters, filterCount }: Props) {
  const t = useT();
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    let live = true;
    api.filterMeta()
      .then((meta) => { if (live) setCategories(meta.categories ?? []); })
      .catch(() => { if (live) setCategories([]); });
    return () => { live = false; };
  }, []);

  return (
    <div className="sticky top-[calc(var(--header-h,77px)-1px)] z-40 bg-white shadow-[0_1px_0_rgba(0,0,0,0.05)]">
      <div className="page-x flex items-center gap-4">
        <div className="no-scrollbar flex flex-1 items-center gap-6 overflow-x-auto sm:gap-8" role="tablist" aria-label={t("filters.categories", "Categories")}>
          <Tab label={t("filters.all", "All")} icon={Grid2x2} active={!value} onClick={() => onSelect(undefined)} />
          {categories.map((category) => (
            <Tab
              key={category} label={category} icon={CATEGORY_ICONS[category] ?? Home}
              active={value === category} onClick={() => onSelect(category)}
            />
          ))}
        </div>
        <button
          onClick={onFilters}
          className="flex shrink-0 items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-xs font-semibold transition hover:border-ink hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink sm:px-4"
        >
          <SlidersHorizontal size={14} /> <span className="hidden sm:inline">{t("common.filters", "Filters")}</span>
          {filterCount > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[11px] text-white" aria-label={`${filterCount} active`}>
              {filterCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
