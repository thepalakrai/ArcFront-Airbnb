"use client";

import { Minus, Plus } from "lucide-react";
import { useT } from "@/lib/i18n";

export interface GuestCounts { adults: number; children: number; infants: number; pets: number }
export const NO_GUESTS: GuestCounts = { adults: 0, children: 0, infants: 0, pets: 0 };

type Props =
  | {
      /** legacy single counter (adults + children), used by the booking card */
      guests: number;
      onChange: (n: number) => void;
      max?: number;
    }
  | {
      counts: GuestCounts;
      onCounts: (c: GuestCounts) => void;
      /** cap for adults + children */
      maxGuests?: number;
      showPets?: boolean;
    };

function Stepper({ value, onChange, min, max, label }: {
  value: number; onChange: (n: number) => void; min: number; max: number; label?: string;
}) {
  const btn = "flex h-8 w-8 items-center justify-center rounded-full border border-[#b0b0b0] text-ink-soft transition hover:border-ink hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-[#b0b0b0]";
  return (
    <div className="flex items-center gap-4">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={label ? `Decrease ${label}` : "Decrease"}>
        <Minus size={14} />
      </button>
      <span className="w-5 text-center text-base" aria-live="polite">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={label ? `Increase ${label}` : "Increase"}>
        <Plus size={14} />
      </button>
    </div>
  );
}

function Row({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line py-4 last:border-0">
      <div>
        <div className="font-semibold">{title}</div>
        <div className="text-sm text-ink-soft">{sub}</div>
      </div>
      {children}
    </div>
  );
}

function Legacy({ guests, onChange, max = 16 }: { guests: number; onChange: (n: number) => void; max?: number }) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-6 py-2">
      <div>
        <div className="font-semibold">{t("common.guests", "Guests")}</div>
        <div className="text-sm text-ink-soft">{t("guests.ages2", "Ages 2 and up")}{max < 16 ? ` · max ${max}` : ""}</div>
      </div>
      <Stepper value={guests} onChange={onChange} min={1} max={max} label="guests" />
    </div>
  );
}

function Full({ counts, onCounts, maxGuests = 16, showPets = true }: {
  counts: GuestCounts; onCounts: (c: GuestCounts) => void; maxGuests?: number; showPets?: boolean;
}) {
  const t = useT();
  const headcount = counts.adults + counts.children;
  const full = headcount >= maxGuests;

  // children / infants / pets need an adult: bump adults to 1 the first time one is added
  const set = (k: keyof GuestCounts, n: number) => {
    const next = { ...counts, [k]: n };
    if (k !== "adults" && n > 0 && next.adults === 0) next.adults = 1;
    onCounts(next);
  };
  const othersPresent = counts.children + counts.infants + counts.pets > 0;

  return (
    <div>
      <Row title={t("search.adults", "Adults")} sub={t("guests.adults.sub", "Ages 13 or above")}>
        <Stepper label="adults" value={counts.adults} min={othersPresent ? 1 : 0} max={counts.adults + (full ? 0 : maxGuests - headcount)} onChange={(n) => set("adults", n)} />
      </Row>
      <Row title={t("search.children", "Children")} sub={t("guests.children.sub", "Ages 2–12")}>
        <Stepper label="children" value={counts.children} min={0} max={counts.children + (full ? 0 : maxGuests - headcount)} onChange={(n) => set("children", n)} />
      </Row>
      <Row title={t("search.infants", "Infants")} sub={t("guests.infants.sub", "Under 2")}>
        <Stepper label="infants" value={counts.infants} min={0} max={5} onChange={(n) => set("infants", n)} />
      </Row>
      {showPets && (
        <Row title={t("search.pets", "Pets")} sub={t("guests.pets.sub", "Bringing a service animal? Hosts must allow them.")}>
          <Stepper label="pets" value={counts.pets} min={0} max={5} onChange={(n) => set("pets", n)} />
        </Row>
      )}
    </div>
  );
}

/**
 * Guest picker. Pass `{counts, onCounts}` for the full Adults / Children / Infants / Pets panel,
 * or the legacy `{guests, onChange, max}` for a single headcount stepper.
 */
export default function GuestPicker(props: Props) {
  if ("counts" in props) return <Full {...props} />;
  return <Legacy {...props} />;
}

/** "3 guests, 1 infant, 2 pets" — or null when nothing is chosen. */
export function guestSummary(c: GuestCounts): string | null {
  const total = c.adults + c.children;
  const parts: string[] = [];
  if (total) parts.push(`${total} guest${total > 1 ? "s" : ""}`);
  if (c.infants) parts.push(`${c.infants} infant${c.infants > 1 ? "s" : ""}`);
  if (c.pets) parts.push(`${c.pets} pet${c.pets > 1 ? "s" : ""}`);
  return parts.length ? parts.join(", ") : null;
}

export { Stepper };
