"use client";

import {
  Building2, Castle, ChevronLeft, ChevronRight, Compass, Home, Landmark, Mountain, SlidersHorizontal,
  Sun, Trees, TreePine, Umbrella, Waves, Waves as Pool, Sparkles, LucideIcon,
} from "lucide-react";
import { useRef } from "react";

export const CATEGORIES: { key: string; label: string; icon: LucideIcon }[] = [
  { key: "all", label: "All", icon: Compass },
  { key: "Beachfront", label: "Beachfront", icon: Umbrella },
  { key: "Cabins", label: "Cabins", icon: Home },
  { key: "Mountain views", label: "Mountain views", icon: Mountain },
  { key: "Lakefront", label: "Lakefront", icon: Waves },
  { key: "Historical homes", label: "Historical homes", icon: Landmark },
  { key: "Desert", label: "Desert", icon: Sun },
  { key: "Iconic cities", label: "Iconic cities", icon: Building2 },
  { key: "Countryside", label: "Countryside", icon: Trees },
  { key: "Amazing pools", label: "Amazing pools", icon: Pool },
  { key: "Treehouses", label: "Treehouses", icon: TreePine },
];

interface Props {
  active: string;
  onSelect: (key: string) => void;
  onFilters: () => void;
  filterCount: number;
}

export default function CategoryBar({ active, onSelect, onFilters, filterCount }: Props) {
  const strip = useRef<HTMLDivElement>(null);
  const scroll = (dx: number) => strip.current?.scrollBy({ left: dx, behavior: "smooth" });

  return (
    <div className="sticky top-20 z-40 border-b border-transparent bg-white pt-2 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
      <div className="page-x flex items-center gap-4">
        <button onClick={() => scroll(-400)} className="hidden shrink-0 rounded-full border border-line p-1.5 hover:shadow-search md:block" aria-label="Scroll left">
          <ChevronLeft size={14} />
        </button>
        <div ref={strip} className="no-scrollbar flex flex-1 gap-8 overflow-x-auto" role="tablist" aria-label="Categories">
          {CATEGORIES.map(({ key, label, icon: Icon }) => {
            const on = active === key;
            return (
              <button
                key={key} role="tab" aria-selected={on} onClick={() => onSelect(key)}
                className={`group flex min-w-fit flex-col items-center gap-2 border-b-2 pb-3 pt-2 text-xs font-medium transition ${on ? "border-ink text-ink" : "border-transparent text-ink-soft hover:border-line hover:text-ink"}`}
              >
                <Icon size={24} strokeWidth={on ? 2 : 1.5} className={on ? "opacity-100" : "opacity-70 group-hover:opacity-100"} />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
        <button onClick={() => scroll(400)} className="hidden shrink-0 rounded-full border border-line p-1.5 hover:shadow-search md:block" aria-label="Scroll right">
          <ChevronRight size={14} />
        </button>
        <button onClick={onFilters} className="flex shrink-0 items-center gap-2 rounded-xl border border-line px-4 py-3 text-xs font-semibold transition hover:border-ink hover:bg-wash">
          <SlidersHorizontal size={14} /> Filters
          {filterCount > 0 && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[11px] text-white">{filterCount}</span>}
        </button>
      </div>
    </div>
  );
}
