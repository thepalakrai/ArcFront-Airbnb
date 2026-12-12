"use client";

import { format } from "date-fns";
import { MapPin, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { fromISO, toISO } from "@/lib/format";
import DateRangePicker from "./DateRangePicker";
import GuestPicker from "./GuestPicker";

type Panel = null | "where" | "dates" | "guests";

/** Airbnb-style three-segment search pill: Where | When | Who. */
export default function SearchBar({ compact = false, onExpand }: { compact?: boolean; onExpand?: () => void }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [panel, setPanel] = useState<Panel>(null);
  const [where, setWhere] = useState(sp.get("location") ?? "");
  const [ci, setCi] = useState<Date | null>(sp.get("check_in") ? fromISO(sp.get("check_in")!) : null);
  const [co, setCo] = useState<Date | null>(sp.get("check_out") ? fromISO(sp.get("check_out")!) : null);
  const [guests, setGuests] = useState(Number(sp.get("guests") ?? 0));
  const [suggestions, setSuggestions] = useState<{ city: string; state: string; country: string }[]>([]);
  const wrap = useRef<HTMLDivElement>(null);

  // keep fields in sync when the URL changes (e.g. "clear filters")
  useEffect(() => {
    setWhere(sp.get("location") ?? "");
    setCi(sp.get("check_in") ? fromISO(sp.get("check_in")!) : null);
    setCo(sp.get("check_out") ? fromISO(sp.get("check_out")!) : null);
    setGuests(Number(sp.get("guests") ?? 0));
  }, [sp]);

  useEffect(() => {
    const h = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setPanel(null);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  useEffect(() => {
    if (panel !== "where") return;
    const t = setTimeout(() => api.locations(where).then(setSuggestions).catch(() => setSuggestions([])), 150);
    return () => clearTimeout(t);
  }, [where, panel]);

  const submit = () => {
    const next = new URLSearchParams(sp.toString());
    const set = (k: string, v?: string | number | null) => (v ? next.set(k, String(v)) : next.delete(k));
    set("location", where.trim());
    set("check_in", ci && co ? toISO(ci) : null);
    set("check_out", ci && co ? toISO(co) : null);
    set("guests", guests || null);
    setPanel(null);
    router.push(`/?${next.toString()}`);
  };

  if (compact) {
    const summary = [
      where || "Anywhere",
      ci && co ? `${format(ci, "d MMM")} – ${format(co, "d MMM")}` : "Anytime",
      guests ? `${guests} guest${guests > 1 ? "s" : ""}` : "Add guests",
    ];
    return (
      <button
        onClick={onExpand}
        className="flex items-center rounded-full border border-line bg-white py-2 pl-3 pr-2 text-sm shadow-search transition-all duration-300 hover:shadow-card"
        aria-label="Start your search"
      >
        <span className="flex items-center gap-1.5 px-2 font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/globe.png" alt="" className="h-5 w-5 shrink-0 object-contain" />
          <span className="whitespace-nowrap">{summary[0]}</span>
        </span>
        {summary.slice(1).map((s, i) => (
          <span key={i} className={`whitespace-nowrap border-l border-line px-4 ${i === 1 ? "text-ink-soft" : ""}`}>{s}</span>
        ))}
        <span className="ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-white">
          <Search size={14} strokeWidth={3} />
        </span>
      </button>
    );
  }

  const seg = (active: boolean) =>
    `relative flex-1 cursor-pointer rounded-full px-6 py-3.5 text-left transition ${active ? "bg-white shadow-pop" : "hover:bg-[#ebebeb]"}`;

  return (
    <div ref={wrap} className="relative mx-auto w-full max-w-[820px]">
      <div className={`flex items-center rounded-full border border-line shadow-search transition-shadow hover:shadow-card ${panel ? "bg-[#ebebeb]" : "bg-white"}`}>
        <div className={seg(panel === "where")} onClick={() => setPanel("where")}>
          <label className="block text-xs font-bold" htmlFor="where">Where</label>
          <input
            id="where" value={where} onChange={(e) => setWhere(e.target.value)} onFocus={() => setPanel("where")}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="Search destinations" autoComplete="off"
            className="w-full bg-transparent text-sm outline-none placeholder:text-ink-soft"
          />
        </div>
        <span className="h-8 w-px bg-line" />
        <div className={seg(panel === "dates")} onClick={() => setPanel("dates")}>
          <div className="text-xs font-bold">When</div>
          <div className={`truncate text-sm ${ci ? "" : "text-ink-soft"}`}>
            {ci && co ? `${format(ci, "d MMM")} – ${format(co, "d MMM")}` : ci ? `${format(ci, "d MMM")} – Check-out` : "Add dates"}
          </div>
        </div>
        <span className="h-8 w-px bg-line" />
        <div className={`${seg(panel === "guests")} flex items-center pr-2`} onClick={() => setPanel("guests")}>
          <div className="flex-1">
            <div className="text-xs font-bold">Who</div>
            <div className={`text-sm ${guests ? "" : "text-ink-soft"}`}>{guests ? `${guests} guest${guests > 1 ? "s" : ""}` : "Add guests"}</div>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); submit(); }}
            className="ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white transition hover:bg-brand-dark active:scale-95"
            aria-label="Search"
          >
            <Search size={17} strokeWidth={3} />
          </button>
        </div>
      </div>

      {panel === "where" && (
        <div className="absolute left-0 top-[76px] z-50 w-[380px] max-w-full animate-fadeIn rounded-3xl bg-white p-4 shadow-pop">
          <div className="mb-2 px-3 text-xs font-bold text-ink-soft">Suggested destinations</div>
          {suggestions.length === 0 && <div className="px-3 py-4 text-sm text-ink-soft">No matching destinations</div>}
          {suggestions.map((s) => (
            <button
              key={s.city}
              onClick={() => { setWhere(s.city); setPanel("dates"); }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-wash"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-wash"><MapPin size={20} /></span>
              <span><span className="block font-medium">{s.city}</span><span className="block text-sm text-ink-soft">{s.state}, {s.country}</span></span>
            </button>
          ))}
        </div>
      )}

      {panel === "dates" && (
        <div className="absolute left-1/2 top-[76px] z-50 w-[min(740px,92vw)] -translate-x-1/2 animate-fadeIn rounded-3xl bg-white p-8 shadow-pop">
          <DateRangePicker checkIn={ci} checkOut={co} onChange={(a, b) => { setCi(a); setCo(b); if (a && b) setPanel("guests"); }} />
          {(ci || co) && (
            <button className="mt-4 text-sm font-semibold underline" onClick={() => { setCi(null); setCo(null); }}>Clear dates</button>
          )}
        </div>
      )}

      {panel === "guests" && (
        <div className="absolute right-0 top-[76px] z-50 w-[380px] max-w-full animate-fadeIn rounded-3xl bg-white p-6 shadow-pop">
          <GuestPicker guests={Math.max(guests, 1)} onChange={setGuests} />
        </div>
      )}
    </div>
  );
}
