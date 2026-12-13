"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { FilterMeta, SearchParams } from "@/lib/types";
import AmenityIcon from "./AmenityIcon";
import Modal from "./Modal";

interface Props {
  open: boolean;
  onClose: () => void;
  value: SearchParams;
  onApply: (v: SearchParams) => void;
}

const ROOM_LABELS: Record<string, string> = {
  entire_home: "Entire place", private_room: "Private room", shared_room: "Shared room",
};
const COUNT_OPTIONS = [0, 1, 2, 3, 4, 5];
const RATING_OPTIONS = [0, 3, 3.5, 4, 4.5];
const SORTS: [string, string][] = [
  ["recommended", "Recommended"], ["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"],
  ["rating", "Top rated"], ["newest", "Newest"],
];
const AMENITY_PREVIEW = 10;

/** Dual-handle price slider with the price histogram drawn behind it. */
function PriceRange({ meta, min, max, onChange }: {
  meta: FilterMeta | null; min: number; max: number; onChange: (lo: number, hi: number) => void;
}) {
  const lo = meta?.min_price ?? 0;
  const hi = Math.max(meta?.max_price ?? 20000, lo + 1);
  const hist = meta?.price_histogram ?? [];
  const peak = Math.max(1, ...hist);
  const w = (hi - lo) / Math.max(hist.length, 1);
  const pct = (v: number) => ((v - lo) / (hi - lo)) * 100;

  const thumb =
    "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-7 [&::-webkit-slider-thumb]:w-7 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow " +
    "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-7 [&::-moz-range-thumb]:w-7 [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-ink [&::-moz-range-thumb]:bg-white";
  const range = `pointer-events-none absolute inset-x-0 top-0 h-7 w-full appearance-none bg-transparent focus-visible:outline-none [&:focus-visible::-webkit-slider-thumb]:ring-2 [&:focus-visible::-webkit-slider-thumb]:ring-ink ${thumb}`;

  return (
    <div>
      <div className="flex h-20 items-end gap-[2px]" aria-hidden>
        {(hist.length ? hist : Array.from({ length: 20 }, () => 0)).map((c, i) => {
          const a = lo + i * w;
          const inRange = a + w > min && a < max;
          return (
            <div
              key={i}
              className={`flex-1 rounded-t-sm ${inRange ? "bg-ink/70" : "bg-line"}`}
              style={{ height: `${Math.max(4, (c / peak) * 100)}%` }}
            />
          );
        })}
      </div>
      <div className="relative mx-3.5 h-7">
        <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-line" />
        <div className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-ink" style={{ left: `${pct(min)}%`, right: `${100 - pct(max)}%` }} />
        {/* the inputs are wider than the track so thumbs stay inside it at both ends */}
        <div className="absolute -inset-x-3.5 inset-y-0">
          <input
            type="range" aria-label="Minimum price" min={lo} max={hi} step={100} value={min} className={range}
            onChange={(e) => onChange(Math.min(Number(e.target.value), max), max)}
          />
          <input
            type="range" aria-label="Maximum price" min={lo} max={hi} step={100} value={max} className={range}
            onChange={(e) => onChange(min, Math.max(Number(e.target.value), min))}
          />
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between gap-4">
        <div className="flex-1 rounded-xl border border-line px-4 py-2">
          <div className="text-xs text-ink-soft">Minimum</div>
          <div className="font-semibold">{inr(min)}</div>
        </div>
        <span className="text-ink-soft">–</span>
        <div className="flex-1 rounded-xl border border-line px-4 py-2">
          <div className="text-xs text-ink-soft">Maximum</div>
          <div className="font-semibold">{inr(max)}{max >= hi ? "+" : ""}</div>
        </div>
      </div>
    </div>
  );
}

function CountRow({ label, value, onChange }: { label: string; value: number | undefined; onChange: (n: number | undefined) => void }) {
  const t = useT();
  const v = value ?? 0;
  return (
    <div className="mb-5 last:mb-0">
      <div className="mb-2 text-base">{label}</div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {COUNT_OPTIONS.map((n) => (
          <button
            key={n} type="button" aria-pressed={v === n}
            onClick={() => onChange(n || undefined)}
            className={`chip min-w-[56px] ${v === n ? "chip-active" : ""}`}
          >
            {n === 0 ? t("filters.any", "Any") : n === 5 ? "5+" : n}
          </button>
        ))}
      </div>
    </div>
  );
}

function Switch({ id, label, hint, checked, onChange }: {
  id: string; label: string; hint?: string; checked: boolean; onChange: (b: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-6 py-3">
      <span>
        <span className="block text-base">{label}</span>
        {hint && <span className="block text-sm text-ink-soft">{hint}</span>}
      </span>
      <input
        id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="relative h-8 w-12 shrink-0 rounded-full bg-line transition peer-checked:bg-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ink peer-focus-visible:ring-offset-2 after:absolute after:left-1 after:top-1 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4"
      />
    </label>
  );
}

export default function FilterModal({ open, onClose, value, onApply }: Props) {
  const t = useT();
  const [meta, setMeta] = useState<FilterMeta | null>(null);
  const [draft, setDraft] = useState<SearchParams>(value);
  const [count, setCount] = useState<number | null>(null);
  const [showAllAmenities, setShowAllAmenities] = useState(false);

  useEffect(() => { api.filterMeta().then(setMeta).catch(() => setMeta(null)); }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) { setDraft(value); setCount(null); } }, [open]);

  // live "Show N places" count (debounced)
  const draftKey = JSON.stringify(draft);
  useEffect(() => {
    if (!open) return;
    let live = true;
    setCount(null);
    const timer = setTimeout(() => {
      api.search({ ...draft, page: 1, page_size: 1 }).then((r) => live && setCount(r.total)).catch(() => live && setCount(null));
    }, 300);
    return () => { live = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, open]);

  const lo = meta?.min_price ?? 0;
  const hi = meta?.max_price ?? 20000;
  const min = Math.max(draft.min_price ?? lo, lo);
  const max = Math.min(draft.max_price ?? hi, hi);

  const patch = (p: Partial<SearchParams>) => setDraft((d) => ({ ...d, ...p }));
  const toggle = <T,>(arr: T[] | undefined, v: T): T[] => {
    const a = arr ?? [];
    return a.includes(v) ? a.filter((x) => x !== v) : [...a, v];
  };

  const clear = () =>
    setDraft((d) => ({
      // keep where / when / who and the category
      location: d.location, neighbourhood: d.neighbourhood, category: d.category, check_in: d.check_in, check_out: d.check_out,
      flex_days: d.flex_days, adults: d.adults, children: d.children, infants: d.infants, pets: d.pets, guests: d.guests,
    }));

  const amenities = useMemo(() => meta?.amenities ?? [], [meta]);
  const shownAmenities = showAllAmenities ? amenities : amenities.slice(0, AMENITY_PREVIEW);
  const roomTypes = meta?.room_types ?? (["entire_home", "private_room", "shared_room"] as const);

  const section = "border-b border-line pb-8 mb-8 last:border-0 last:mb-0 last:pb-0";
  const h3 = "mb-4 text-[22px] font-semibold";

  return (
    <Modal
      open={open} onClose={onClose} title={t("common.filters", "Filters")} size="md"
      footer={
        <div className="flex items-center justify-between gap-4">
          <button onClick={clear} className="text-base font-semibold underline">{t("filters.clearall", "Clear all")}</button>
          <button className="btn-dark" onClick={() => { onApply(draft); onClose(); }}>
            {count === null
              ? t("filters.showplaces", "Show places")
              : t("common.showplaces", "Show {n} places", { n: count.toLocaleString() })}
          </button>
        </div>
      }
    >
      <section className={section}>
        <h3 className="mb-1 text-[22px] font-semibold">{t("filters.price", "Price range")}</h3>
        <p className="mb-5 text-sm text-ink-soft">{t("filters.price.sub", "Nightly prices before fees and taxes")}</p>
        <PriceRange
          meta={meta} min={min} max={max}
          onChange={(a, b) => patch({ min_price: a <= lo ? undefined : a, max_price: b >= hi ? undefined : b })}
        />
      </section>

      <section className={section}>
        <h3 className={h3}>{t("filters.sort", "Sort by")}</h3>
        <div className="flex flex-wrap gap-2">
          {SORTS.map(([k, l]) => (
            <button key={k} type="button" aria-pressed={(draft.sort ?? "recommended") === k} onClick={() => patch({ sort: k })}
              className={`chip ${(draft.sort ?? "recommended") === k ? "chip-active" : ""}`}>{l}</button>
          ))}
        </div>
      </section>

      <section className={section}>
        <h3 className={h3}>{t("filters.roomtype", "Type of place")}</h3>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!draft.room_types?.length} onClick={() => patch({ room_types: undefined })}
            className={`chip ${!draft.room_types?.length ? "chip-active" : ""}`}>{t("filters.anytype", "Any type")}</button>
          {roomTypes.map((r) => (
            <button key={r} type="button" aria-pressed={!!draft.room_types?.includes(r)}
              onClick={() => patch({ room_types: toggle(draft.room_types, r) })}
              className={`chip ${draft.room_types?.includes(r) ? "chip-active" : ""}`}>{ROOM_LABELS[r] ?? r}</button>
          ))}
        </div>
      </section>

      <section className={section}>
        <h3 className={h3}>{t("filters.rooms", "Rooms and beds")}</h3>
        <CountRow label={t("filters.bedrooms", "Bedrooms")} value={draft.bedrooms} onChange={(n) => patch({ bedrooms: n })} />
        <CountRow label={t("filters.beds", "Beds")} value={draft.beds} onChange={(n) => patch({ beds: n })} />
        <CountRow label={t("filters.bathrooms", "Bathrooms")} value={draft.bathrooms} onChange={(n) => patch({ bathrooms: n })} />
      </section>

      <section className={section}>
        <h3 className={h3}>{t("filters.propertytype", "Property type")}</h3>
        <div className="flex flex-wrap gap-2">
          {(meta?.property_types ?? []).map((p) => (
            <button key={p} type="button" aria-pressed={!!draft.property_types?.includes(p)}
              onClick={() => patch({ property_types: toggle(draft.property_types, p) })}
              className={`chip ${draft.property_types?.includes(p) ? "chip-active" : ""}`}>{p}</button>
          ))}
        </div>
      </section>

      <section className={section}>
        <h3 className={h3}>{t("filters.amenities", "Amenities")}</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {shownAmenities.map((a) => {
            const on = !!draft.amenity_ids?.includes(a.id);
            return (
              <label key={a.id} className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={on} className="h-6 w-6 shrink-0 rounded accent-ink"
                  onChange={() => patch({ amenity_ids: toggle(draft.amenity_ids, a.id) })} />
                <AmenityIcon name={a.icon} size={20} />
                <span>{a.name}</span>
              </label>
            );
          })}
        </div>
        {amenities.length > AMENITY_PREVIEW && (
          <button type="button" className="mt-4 text-base font-semibold underline" onClick={() => setShowAllAmenities((v) => !v)}>
            {showAllAmenities ? t("filters.showless", "Show less") : t("filters.showall", "Show all {n} amenities", { n: amenities.length })}
          </button>
        )}
      </section>

      <section className={section}>
        <h3 className={h3}>{t("filters.accessibility", "Accessibility features")}</h3>
        <Switch
          id="f-accessible" checked={!!draft.accessible} onChange={(b) => patch({ accessible: b || undefined })}
          label={t("filters.accessible", "Accessible places")}
          hint={meta?.accessibility_amenities?.length ? meta.accessibility_amenities.join(", ") : undefined}
        />
      </section>

      <section className={section}>
        <h3 className={h3}>{t("filters.booking", "Booking options")}</h3>
        <Switch id="f-self" label={t("filters.selfcheckin", "Self check-in")} checked={!!draft.self_check_in} onChange={(b) => patch({ self_check_in: b || undefined })} />
        <Switch id="f-cancel" label={t("filters.freecancel", "Free cancellation")} hint={t("filters.freecancel.sub", "Only show stays you can cancel for free")}
          checked={!!draft.free_cancellation} onChange={(b) => patch({ free_cancellation: b || undefined })} />
        <Switch id="f-super" label={t("filters.superhost", "Superhost")} hint={t("filters.superhost.sub", "Stay with highly rated, experienced hosts")}
          checked={!!draft.superhost} onChange={(b) => patch({ superhost: b || undefined })} />
        <Switch id="f-fav" label={t("filters.guestfav", "Guest favourite")} hint={t("filters.guestfav.sub", "The most loved homes on Stayly")}
          checked={!!draft.guest_favourite} onChange={(b) => patch({ guest_favourite: b || undefined })} />
        <div className="pt-3">
          <label htmlFor="f-lang" className="mb-2 block text-base">{t("filters.hostlang", "Host language")}</label>
          <select id="f-lang" className="input" value={draft.host_language ?? ""} onChange={(e) => patch({ host_language: e.target.value || undefined })}>
            <option value="">{t("filters.anylang", "Any language")}</option>
            {(meta?.host_languages ?? []).map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
      </section>

      <section className={section}>
        <h3 className={h3}>{t("filters.rating", "Guest rating")}</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("filters.rating", "Guest rating")}>
          {RATING_OPTIONS.map((r) => {
            const on = (draft.min_rating ?? 0) === r;
            return (
              <button key={r} type="button" aria-pressed={on} onClick={() => patch({ min_rating: r || undefined })} className={`chip ${on ? "chip-active" : ""}`}>
                {r === 0 ? t("filters.any", "Any") : `${r}+ ★`}
              </button>
            );
          })}
        </div>
      </section>
    </Modal>
  );
}
