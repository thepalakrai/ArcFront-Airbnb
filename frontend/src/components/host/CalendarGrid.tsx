"use client";

import type { CalendarDay } from "@/lib/types";
import { inr, longDate } from "@/lib/format";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const STRIPES = "repeating-linear-gradient(135deg, rgb(var(--c-ink) / 0.12) 0 4px, transparent 4px 9px)";

export function Legend() {
  const sw = "inline-block h-4 w-4 rounded border";
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft" aria-label="Legend">
      <li className="flex items-center gap-2"><span className={`${sw} border-line bg-white`} /> Available</li>
      <li className="flex items-center gap-2"><span className={`${sw} border-brand bg-brand/20`} /> Booked</li>
      <li className="flex items-center gap-2"><span className={`${sw} border-line`} style={{ backgroundImage: STRIPES }} /> Blocked</li>
      <li className="flex items-center gap-2"><span className={`${sw} border-line bg-white opacity-40`} /> Past</li>
      <li className="flex items-center gap-2"><span className="inline-block h-2 w-2 rounded-full bg-brand" /> Custom price</li>
    </ul>
  );
}

interface Props {
  month: string; // YYYY-MM
  days: CalendarDay[];
  today: string;
  rangeStart: string | null;
  rangeEnd: string | null;
  onPick: (date: string) => void;
  onHover: (date: string | null) => void;
  loading?: boolean;
}

export default function CalendarGrid({ month, days, today, rangeStart, rangeEnd, onPick, onHover, loading }: Props) {
  const [y, m] = month.split("-").map(Number);
  // getDay(): Sun=0 -> shift so Monday is column 0
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const lo = rangeStart && rangeEnd ? (rangeStart < rangeEnd ? rangeStart : rangeEnd) : rangeStart;
  const hi = rangeStart && rangeEnd ? (rangeStart < rangeEnd ? rangeEnd : rangeStart) : rangeStart;

  return (
    <div className={`transition-opacity ${loading ? "opacity-50" : ""}`} aria-busy={loading}>
      <div className="grid grid-cols-7 gap-1 pb-2 text-center text-xs font-semibold text-ink-soft sm:gap-2" aria-hidden>
        {WEEKDAYS.map((d) => <div key={d}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-2" role="group" aria-label={`Calendar for ${month}`} onMouseLeave={() => onHover(null)}>
        {Array.from({ length: lead }).map((_, i) => <div key={`b${i}`} aria-hidden />)}
        {days.map((d) => {
          const n = Number(d.date.slice(8, 10));
          const past = d.status === "past";
          const inRange = lo && hi && d.date >= lo && d.date <= hi;
          const edge = d.date === lo || d.date === hi;
          const isToday = d.date === today;
          const label =
            `${longDate(d.date)}, ${d.status}${d.guest_name ? ` (${d.guest_name})` : ""}, ${inr(d.price)} per night${d.custom_price ? " (custom price)" : ""}`;
          const base =
            d.status === "booked" ? "border-brand bg-brand/15"
            : d.status === "blocked" ? "border-line"
            : "border-line bg-white hover:border-ink";
          return (
            <button
              key={d.date}
              type="button"
              disabled={past}
              aria-label={label}
              aria-pressed={!!inRange}
              title={d.status === "booked" ? `Booked by ${d.guest_name ?? "a guest"}` : d.status === "blocked" ? "Blocked" : undefined}
              onClick={() => onPick(d.date)}
              onMouseEnter={() => onHover(d.date)}
              style={d.status === "blocked" ? { backgroundImage: STRIPES } : undefined}
              className={`relative flex aspect-square min-h-[52px] flex-col items-start justify-between rounded-lg border p-1 text-left text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink sm:min-h-[84px] sm:p-2 sm:text-sm ${base} ${past ? "cursor-not-allowed opacity-40" : ""} ${inRange ? (edge ? "!border-2 !border-ink bg-wash" : "!border-ink/60 bg-wash") : ""}`}
            >
              <span className={isToday ? "flex h-6 w-6 items-center justify-center rounded-full bg-brand font-semibold text-white" : "font-medium"}>{n}</span>
              {d.status === "booked" ? (
                <span className="w-full truncate text-[10px] font-semibold sm:text-xs">{(d.guest_name ?? "Booked").split(" ")[0]}</span>
              ) : (
                <span className={`text-[10px] sm:text-xs ${d.custom_price ? "font-semibold" : "text-ink-soft"}`}>{inr(d.price)}</span>
              )}
              {d.custom_price && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
