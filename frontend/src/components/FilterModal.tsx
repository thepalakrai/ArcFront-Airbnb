"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import type { FilterMeta, SearchParams } from "@/lib/types";
import { Stepper } from "./GuestPicker";
import Modal from "./Modal";

interface Props {
  open: boolean;
  onClose: () => void;
  value: SearchParams;
  onApply: (v: SearchParams) => void;
  total?: number;
}

export default function FilterModal({ open, onClose, value, onApply, total }: Props) {
  const [meta, setMeta] = useState<FilterMeta | null>(null);
  const [draft, setDraft] = useState<SearchParams>(value);

  useEffect(() => { api.filterMeta().then(setMeta).catch(() => setMeta(null)); }, []);
  useEffect(() => { if (open) setDraft(value); }, [open, value]);

  const lo = meta?.min_price ?? 0;
  const hi = meta?.max_price ?? 20000;
  const min = draft.min_price ?? lo;
  const max = draft.max_price ?? hi;

  const toggle = <T,>(arr: T[] | undefined, v: T): T[] => {
    const a = arr ?? [];
    return a.includes(v) ? a.filter((x) => x !== v) : [...a, v];
  };

  const clear = () => setDraft({ ...draft, min_price: undefined, max_price: undefined, property_types: [], amenity_ids: [], bedrooms: undefined, category: undefined, sort: undefined });

  const section = "border-b border-line pb-8 mb-8 last:border-0 last:mb-0 last:pb-0";

  return (
    <Modal
      open={open} onClose={onClose} title="Filters" size="md"
      footer={
        <div className="flex items-center justify-between">
          <button onClick={clear} className="text-base font-semibold underline">Clear all</button>
          <button className="btn-dark" onClick={() => { onApply(draft); onClose(); }}>Show places{total !== undefined ? "" : ""}</button>
        </div>
      }
    >
      <section className={section}>
        <h3 className="mb-1 text-[22px] font-semibold">Price range</h3>
        <p className="mb-6 text-sm text-ink-soft">Nightly prices before fees and taxes</p>
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1 flex justify-between text-sm"><span>Minimum</span><b>{inr(min)}</b></span>
            <input type="range" min={lo} max={hi} step={500} value={min} className="w-full accent-ink"
              onChange={(e) => setDraft({ ...draft, min_price: Math.min(Number(e.target.value), max) })} />
          </label>
          <label className="block">
            <span className="mb-1 flex justify-between text-sm"><span>Maximum</span><b>{inr(max)}{max >= hi ? "+" : ""}</b></span>
            <input type="range" min={lo} max={hi} step={500} value={max} className="w-full accent-ink"
              onChange={(e) => setDraft({ ...draft, max_price: Math.max(Number(e.target.value), min) })} />
          </label>
        </div>
      </section>

      <section className={section}>
        <h3 className="mb-4 text-[22px] font-semibold">Sort by</h3>
        <div className="flex flex-wrap gap-2">
          {[["recommended", "Recommended"], ["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"], ["rating", "Top rated"], ["newest", "Newest"]].map(([k, l]) => (
            <button key={k} onClick={() => setDraft({ ...draft, sort: k })} className={`chip ${(draft.sort ?? "recommended") === k ? "chip-active" : ""}`}>{l}</button>
          ))}
        </div>
      </section>

      <section className={section}>
        <h3 className="mb-4 text-[22px] font-semibold">Rooms</h3>
        <div className="flex items-center justify-between">
          <span>Bedrooms (minimum)</span>
          <Stepper value={draft.bedrooms ?? 0} min={0} max={8} onChange={(n) => setDraft({ ...draft, bedrooms: n || undefined })} />
        </div>
      </section>

      <section className={section}>
        <h3 className="mb-4 text-[22px] font-semibold">Category</h3>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setDraft({ ...draft, category: undefined })} className={`chip ${!draft.category ? "chip-active" : ""}`}>All</button>
          {(meta?.categories ?? []).map((c) => (
            <button key={c} onClick={() => setDraft({ ...draft, category: c })} className={`chip ${draft.category === c ? "chip-active" : ""}`}>{c}</button>
          ))}
        </div>
      </section>

      <section className={section}>
        <h3 className="mb-4 text-[22px] font-semibold">Property type</h3>
        <div className="flex flex-wrap gap-2">
          {(meta?.property_types ?? []).map((t) => (
            <button key={t} onClick={() => setDraft({ ...draft, property_types: toggle(draft.property_types, t) })}
              className={`chip ${draft.property_types?.includes(t) ? "chip-active" : ""}`}>{t}</button>
          ))}
        </div>
      </section>

      <section className={section}>
        <h3 className="mb-4 text-[22px] font-semibold">Amenities</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(meta?.amenities ?? []).map((a) => {
            const on = draft.amenity_ids?.includes(a.id);
            return (
              <label key={a.id} className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={!!on} className="h-6 w-6 rounded accent-ink"
                  onChange={() => setDraft({ ...draft, amenity_ids: toggle(draft.amenity_ids, a.id) })} />
                <span>{a.name}</span>
              </label>
            );
          })}
        </div>
      </section>
    </Modal>
  );
}
