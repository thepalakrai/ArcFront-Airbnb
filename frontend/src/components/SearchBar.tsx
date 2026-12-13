"use client";

import { format } from "date-fns";
import { Building2, Clock, Landmark, Navigation, Palmtree, Search, Trees } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { fromISO, toISO } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { homestayCounts } from "@/lib/osm";
import { FLEX_OPTIONS, parseSearchParams } from "@/lib/searchUrl";
import type { LocationSuggestion } from "@/lib/types";
import DateRangePicker from "./DateRangePicker";
import GuestPicker, { guestSummary, NO_GUESTS, type GuestCounts } from "./GuestPicker";

type Panel = null | "where" | "dates" | "guests";

interface Recent {
  location: string;
  neighbourhood?: string;
  check_in?: string;
  check_out?: string;
  flex_days?: number;
  adults?: number;
  children?: number;
  infants?: number;
  pets?: number;
}

const RECENT_KEY = "stayly_recent_searches";
const MAX_RECENT = 5;

function readRecent(): Recent[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}
function writeRecent(list: Recent[]) {
  try { window.localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT))); } catch { /* storage unavailable */ }
}

const placeLabel = (city: string, hood?: string | null) => (hood ? `${hood}, ${city}` : city);

const DESTINATION_TILES = [
  { tile: "bg-[#e8f2ff] text-[#2b6cb0]", Icon: Navigation },
  { tile: "bg-[#e9f4e7] text-[#3f8a4f]", Icon: Building2 },
  { tile: "bg-[#fbf0e2] text-[#c8863c]", Icon: Palmtree },
  { tile: "bg-[#fdeaf0] text-[#d1537a]", Icon: Landmark },
  { tile: "bg-[#f5efe6] text-[#9a784f]", Icon: Building2 },
  { tile: "bg-[#e9f3e6] text-[#41884b]", Icon: Trees },
];

const DESTINATION_SUBTITLES: Record<string, string> = {
  Goa: "Popular beach destination",
  Gokarna: "Popular beach destination",
  Jaipur: "Popular destination",
  Delhi: "Popular destination",
  Mumbai: "Popular destination",
  Bengaluru: "Near you",
  Alleppey: "Popular backwater destination",
  Coorg: "For nature lovers",
};

const destinationTile = (i: number) => DESTINATION_TILES[i % DESTINATION_TILES.length];
const destinationSubtitle = (s: LocationSuggestion) =>
  s.neighbourhood ? `Neighbourhood in ${s.city}` : DESTINATION_SUBTITLES[s.city] ?? `${s.state}, ${s.country}`;

/** Airbnb-style three-segment search pill: Where | When | Who. */
export default function SearchBar({ compact = false, onExpand }: { compact?: boolean; onExpand?: () => void }) {
  const t = useT();
  const router = useRouter();
  const sp = useSearchParams();

  const [panel, setPanel] = useState<Panel>(null);
  const [where, setWhere] = useState("");
  const [picked, setPicked] = useState<{ city: string; neighbourhood: string } | null>(null);
  const [ci, setCi] = useState<Date | null>(null);
  const [co, setCo] = useState<Date | null>(null);
  const [flex, setFlex] = useState(0);
  const [guests, setGuests] = useState<GuestCounts>(NO_GUESTS);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [osmCounts, setOsmCounts] = useState<Record<string, number>>({});
  const wrap = useRef<HTMLDivElement>(null);

  // keep fields in sync when the URL changes (e.g. "clear filters", back button)
  useEffect(() => {
    const p = parseSearchParams(sp);
    if (p.neighbourhood && p.location) {
      setWhere(placeLabel(p.location, p.neighbourhood));
      setPicked({ city: p.location, neighbourhood: p.neighbourhood });
    } else {
      setWhere(p.location ?? "");
      setPicked(null);
    }
    setCi(p.check_in && p.check_out ? fromISO(p.check_in) : null);
    setCo(p.check_in && p.check_out ? fromISO(p.check_out) : null);
    setFlex(p.flex_days ?? 0);
    setGuests({ adults: p.adults ?? 0, children: p.children ?? 0, infants: p.infants ?? 0, pets: p.pets ?? 0 });
  }, [sp]);

  useEffect(() => { setRecent(readRecent()); }, []);

  useEffect(() => {
    if (panel !== "where" || compact) return;
    let live = true;
    homestayCounts().then((c) => live && setOsmCounts(c));
    return () => { live = false; };
  }, [panel, compact]);

  // close on outside click / Escape
  useEffect(() => {
    const down = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setPanel(null);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setPanel(null);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, []);

  // debounced autocomplete
  useEffect(() => {
    if (panel !== "where") return;
    let live = true;
    const timer = setTimeout(() => {
      api.locations(where.trim()).then((r) => live && setSuggestions(r)).catch(() => live && setSuggestions([]));
    }, 200);
    return () => { live = false; clearTimeout(timer); };
  }, [where, panel]);

  const dateText = ci && co ? `${format(ci, "d MMM")} – ${format(co, "d MMM")}` : null;
  const guestText = guestSummary(guests);

  const submit = useCallback(() => {
    const next = new URLSearchParams(sp.toString());
    const set = (k: string, v?: string | number | null) => (v ? next.set(k, String(v)) : next.delete(k));

    const text = where.trim();
    const hood = picked && text === placeLabel(picked.city, picked.neighbourhood) ? picked : null;
    set("location", hood ? hood.city : text);
    set("neighbourhood", hood ? hood.neighbourhood : null);
    set("check_in", ci && co ? toISO(ci) : null);
    set("check_out", ci && co ? toISO(co) : null);
    set("flex_days", ci && co ? flex : null);
    set("adults", guests.adults);
    set("children", guests.children);
    set("infants", guests.infants);
    set("pets", guests.pets);
    next.delete("guests"); // legacy param
    next.delete("page");

    const entry: Recent = {
      location: hood ? hood.city : text,
      neighbourhood: hood?.neighbourhood,
      check_in: ci && co ? toISO(ci) : undefined,
      check_out: ci && co ? toISO(co) : undefined,
      flex_days: ci && co && flex ? flex : undefined,
      adults: guests.adults || undefined, children: guests.children || undefined,
      infants: guests.infants || undefined, pets: guests.pets || undefined,
    };
    if (entry.location || entry.check_in || entry.adults) {
      const key = JSON.stringify(entry);
      writeRecent([entry, ...readRecent().filter((r) => JSON.stringify(r) !== key)]);
      setRecent(readRecent());
    }

    setPanel(null);
    router.push(`/?${next.toString()}`);
  }, [sp, where, picked, ci, co, flex, guests, router]);

  const applyRecent = (r: Recent) => {
    if (r.neighbourhood && r.location) {
      setWhere(placeLabel(r.location, r.neighbourhood));
      setPicked({ city: r.location, neighbourhood: r.neighbourhood });
    } else {
      setWhere(r.location);
      setPicked(null);
    }
    setCi(r.check_in && r.check_out ? fromISO(r.check_in) : null);
    setCo(r.check_in && r.check_out ? fromISO(r.check_out) : null);
    setFlex(r.flex_days ?? 0);
    setGuests({ adults: r.adults ?? 0, children: r.children ?? 0, infants: r.infants ?? 0, pets: r.pets ?? 0 });
    setPanel("dates");
  };

  const recentSub = (r: Recent) =>
    [
      r.check_in && r.check_out ? `${format(fromISO(r.check_in), "d MMM")} – ${format(fromISO(r.check_out), "d MMM")}` : null,
      guestSummary({ adults: r.adults ?? 0, children: r.children ?? 0, infants: r.infants ?? 0, pets: r.pets ?? 0 }),
    ].filter(Boolean).join(" · ");

  if (compact) {
    const summary = [
      where || t("search.compactwhere", "Anywhere"),
      dateText ?? t("search.anytime", "Anytime"),
      guestText ?? t("search.addguests", "Add guests"),
    ];
    return (
      <button
        onClick={onExpand}
        className="flex items-center rounded-full border border-line bg-white py-2 pl-3 pr-2 text-sm shadow-search transition-all duration-300 hover:shadow-card"
        aria-label={t("search.start", "Start your search")}
      >
        <span className="flex items-center gap-1.5 px-2 font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/globe.png" alt="" className="h-5 w-5 shrink-0 object-contain" />
          <span className="max-w-[140px] truncate whitespace-nowrap">{summary[0]}</span>
        </span>
        <span className={`whitespace-nowrap border-l border-line px-4 ${dateText ? "" : "text-ink-soft"}`}>{summary[1]}</span>
        <span className={`whitespace-nowrap border-l border-line px-4 ${guestText ? "" : "text-ink-soft"}`}>{summary[2]}</span>
        <span className="ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-white">
          <Search size={14} strokeWidth={3} />
        </span>
      </button>
    );
  }

  const seg = (active: boolean) =>
    `relative flex-1 min-w-0 cursor-pointer rounded-full px-4 py-3 text-left transition sm:px-6 sm:py-3.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink ${active ? "bg-white shadow-pop" : "hover:bg-line/50"}`;
  const openOnKey = (p: Panel) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPanel(p); }
  };
  const flexLabel = (n: number) => (n === 0 ? t("search.exact", "Exact dates") : `± ${n} ${n === 1 ? "day" : "days"}`);

  return (
    <div ref={wrap} className="relative mx-auto w-full max-w-[820px]">
      <div className={`flex items-center rounded-full border border-line shadow-search transition-shadow hover:shadow-card ${panel ? "bg-line/50" : "bg-white"}`}>
        <div className={seg(panel === "where")} onClick={() => setPanel("where")}>
          <label className="block text-xs font-bold" htmlFor="where">{t("search.where", "Where")}</label>
          <input
            id="where" value={where}
            onChange={(e) => { setWhere(e.target.value); setPicked(null); }}
            onFocus={() => setPanel("where")}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder={t("search.anywhere", "Search destinations")} autoComplete="off"
            role="combobox" aria-expanded={panel === "where"} aria-controls="where-suggestions" aria-autocomplete="list"
            className="w-full bg-transparent text-sm outline-none placeholder:text-ink-soft"
          />
        </div>
        <span className="h-8 w-px bg-line" />
        <div
          className={seg(panel === "dates")} onClick={() => setPanel("dates")}
          role="button" tabIndex={0} onKeyDown={openOnKey("dates")} aria-haspopup="dialog" aria-expanded={panel === "dates"}
        >
          <div className="text-xs font-bold">{t("search.when", "When")}</div>
          <div className={`truncate text-sm ${ci ? "" : "text-ink-soft"}`}>
            {dateText
              ? `${dateText}${flex ? ` (± ${flex})` : ""}`
              : ci ? `${format(ci, "d MMM")} – ${t("search.checkout", "Check-out")}` : t("search.adddates", "Add dates")}
          </div>
        </div>
        <span className="h-8 w-px bg-line" />
        <div
          className={`${seg(panel === "guests")} flex items-center pr-2`} onClick={() => setPanel("guests")}
          role="button" tabIndex={0} onKeyDown={openOnKey("guests")} aria-haspopup="dialog" aria-expanded={panel === "guests"}
        >
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold">{t("search.who", "Who")}</div>
            <div className={`truncate text-sm ${guestText ? "" : "text-ink-soft"}`}>{guestText ?? t("search.addguests", "Add guests")}</div>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); submit(); }}
            className="ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white transition hover:bg-brand-dark active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            aria-label={t("search.search", "Search")}
          >
            <Search size={17} strokeWidth={3} />
          </button>
        </div>
      </div>

      {panel === "where" && (
        <div id="where-suggestions" className="thin-scrollbar absolute left-0 top-[76px] z-50 max-h-[70vh] w-[520px] max-w-full animate-fadeIn overflow-y-auto rounded-3xl bg-white p-3 shadow-pop">
          {where.trim() === "" && (
            <>
              {recent.length > 0 && (
                <div className="mb-2">
                  <div className="mb-1 flex items-center justify-between px-3">
                    <span className="text-xs font-semibold text-ink-soft">{t("search.recent", "Recent searches")}</span>
                    <button className="text-xs font-semibold underline" onClick={() => { writeRecent([]); setRecent([]); }}>
                      {t("common.clear", "Clear")}
                    </button>
                  </div>
                  {recent.map((r, i) => (
                    <button key={i} onClick={() => applyRecent(r)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-wash">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-wash text-ink-soft"><Clock size={20} /></span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{r.location ? placeLabel(r.location, r.neighbourhood) : t("search.compactwhere", "Anywhere")}</span>
                        {recentSub(r) && <span className="block truncate text-sm text-ink-soft">{recentSub(r)}</span>}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <button onClick={() => { setWhere(""); setPicked(null); setPanel("dates"); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-wash">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#e8f2ff] text-[#2b6cb0]"><Navigation size={20} /></span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">Nearby</span>
                  <span className="block truncate text-sm text-ink-soft">Find what&apos;s around you</span>
                </span>
              </button>
            </>
          )}
          <div className="mb-1 mt-2 px-3 text-sm">{t("search.suggested", "Suggested destinations")}</div>
          {suggestions.length === 0 && <div className="px-3 py-4 text-sm text-ink-soft">{t("search.nomatch", "No matching destinations")}</div>}
          {suggestions.map((s, i) => {
            const hood = s.kind === "neighbourhood" ? s.neighbourhood : null;
            const { tile, Icon } = destinationTile(i + 1);
            return (
              <button
                key={`${s.kind}-${s.city}-${s.neighbourhood ?? ""}-${i}`}
                onClick={() => {
                  if (hood) { setWhere(placeLabel(s.city, hood)); setPicked({ city: s.city, neighbourhood: hood }); }
                  else { setWhere(s.city); setPicked(null); }
                  setPanel("dates");
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-wash"
              >
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${tile}`}><Icon size={20} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{hood ? `${hood}, ${s.city}` : s.city}</span>
                  <span className="block truncate text-sm text-ink-soft">{destinationSubtitle(s)}</span>
                </span>
                {osmCounts[s.city] !== undefined && (
                  <span className="ml-auto shrink-0 rounded-full bg-wash px-2.5 py-1 text-xs font-semibold text-ink-soft">
                    {osmCounts[s.city].toLocaleString()} homestays
                  </span>
                )}
              </button>
            );
          })}
          {Object.keys(osmCounts).length > 0 && (
            <p className="px-3 pb-1 pt-2 text-[11px] text-ink-soft">Homestay counts from OpenStreetMap · live</p>
          )}
        </div>
      )}

      {panel === "dates" && (
        <div className="thin-scrollbar absolute left-1/2 top-[76px] z-50 max-h-[82vh] w-[min(940px,94vw)] -translate-x-1/2 animate-fadeIn overflow-y-auto rounded-3xl bg-white p-5 shadow-pop sm:p-8">
          <DateRangePicker checkIn={ci} checkOut={co} onChange={(a, b) => { setCi(a); setCo(b); if (a && b) setPanel("guests"); }} />
          <div className="mt-6 border-t border-line pt-5">
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("search.flexible", "Flexible dates")}>
              {FLEX_OPTIONS.map((n) => (
                <button
                  key={n} type="button" aria-pressed={flex === n} onClick={() => setFlex(n)}
                  className={`rounded-full border px-5 py-2.5 text-sm transition hover:border-ink ${flex === n ? "border-ink bg-wash font-semibold" : "border-line"}`}
                >
                  {flexLabel(n)}
                </button>
              ))}
            </div>
          </div>
          {(ci || co) && (
            <button className="mt-4 text-sm font-semibold underline" onClick={() => { setCi(null); setCo(null); setFlex(0); }}>
              {t("search.cleardates", "Clear dates")}
            </button>
          )}
        </div>
      )}

      {panel === "guests" && (
        <div className="absolute right-0 top-[76px] z-50 w-[400px] max-w-full animate-fadeIn rounded-3xl bg-white px-6 py-2 shadow-pop">
          <GuestPicker counts={guests} onCounts={setGuests} />
        </div>
      )}
    </div>
  );
}
