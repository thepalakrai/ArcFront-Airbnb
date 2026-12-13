"use client";

import { differenceInCalendarDays, format, startOfDay } from "date-fns";
import { ChevronDown, Flag, MessageSquare, Minus, Plus, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { inr, plural, toISO } from "@/lib/format";
import type { ListingDetail, Quote } from "@/lib/types";
import DateRangePicker, { BookedRange } from "./DateRangePicker";
import PriceBreakdown, { quoteToLines } from "./PriceBreakdown";

export interface GuestCounts { adults: number; children: number; infants: number; pets: number }

interface Props {
  listing: ListingDetail;
  booked: BookedRange[];
  checkIn: Date | null;
  checkOut: Date | null;
  onDates: (a: Date | null, b: Date | null) => void;
  guests: GuestCounts;
  onGuests: (g: GuestCounts) => void;
  onContact: () => void;
  onReport: () => void;
  /** rendered inside a modal: pickers expand in the flow instead of floating, no sticky positioning */
  embedded?: boolean;
}

const MAX_INFANTS = 5;
const MAX_PETS = 5;

function Stepper({ label, hint, value, min, max, onChange }: {
  label: string; hint: string; value: number; min: number; max: number; onChange: (n: number) => void;
}) {
  const btn = "flex h-8 w-8 items-center justify-center rounded-full border border-[#b0b0b0] text-ink-soft transition hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-[#b0b0b0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink";
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <div className="font-semibold">{label}</div>
        <div className="text-sm text-ink-soft">{hint}</div>
      </div>
      <div className="flex items-center gap-4">
        <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Decrease ${label.toLowerCase()}`}><Minus size={14} /></button>
        <span className="w-5 text-center" aria-live="polite" aria-label={`${label}: ${value}`}>{value}</span>
        <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`Increase ${label.toLowerCase()}`}><Plus size={14} /></button>
      </div>
    </div>
  );
}

export function guestSummary(g: GuestCounts) {
  const parts = [plural(g.adults + g.children, "guest")];
  if (g.infants) parts.push(plural(g.infants, "infant"));
  if (g.pets) parts.push(plural(g.pets, "pet"));
  return parts.join(", ");
}

export default function BookingCard({ listing, booked, checkIn, checkOut, onDates, guests, onGuests, onContact, onReport, embedded = false }: Props) {
  const router = useRouter();
  const { user, openLogin, toast } = useApp();
  const [panel, setPanel] = useState<null | "dates" | "guests">(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  const isOwner = user?.id === listing.host.id;
  const paused = listing.status === "unlisted";
  const totalGuests = guests.adults + guests.children;
  const nights = checkIn && checkOut ? differenceInCalendarDays(checkOut, checkIn) : 0;
  const ready = !!checkIn && !!checkOut;
  const ciISO = checkIn ? toISO(checkIn) : "";
  const coISO = checkOut ? toISO(checkOut) : "";

  // stay-length / notice rules the host set (checked locally so the user gets instant feedback)
  let ruleError: string | null = null;
  if (ready) {
    if (nights < listing.min_nights) ruleError = `Minimum stay: ${plural(listing.min_nights, "night")}`;
    else if (nights > listing.max_nights) ruleError = `Maximum stay: ${plural(listing.max_nights, "night")}`;
    else if (checkIn && differenceInCalendarDays(checkIn, startOfDay(new Date())) < listing.advance_notice_days)
      ruleError = `This host needs at least ${plural(listing.advance_notice_days, "day")} notice`;
  }

  useEffect(() => {
    if (embedded) return;
    const h = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setPanel(null);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [embedded]);

  // live price from the server (debounced) so the card and the booking always agree
  useEffect(() => {
    setQuoteError(null);
    if (!ciISO || !coISO || ruleError || paused) { setQuote(null); setQuoting(false); return; }
    let live = true;
    setQuoting(true);
    const t = setTimeout(() => {
      api.quote(listing.id, { check_in: ciISO, check_out: coISO, guests: totalGuests, pets: guests.pets })
        .then((q) => { if (live) { setQuote(q); setQuoteError(null); } })
        .catch((e) => { if (live) { setQuote(null); setQuoteError(errorMessage(e, "Couldn't get a price for these dates")); } })
        .finally(() => { if (live) setQuoting(false); });
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [listing.id, ciISO, coISO, totalGuests, guests.pets, ruleError, paused]);

  const reserve = () => {
    if (!user) { toast("Log in to reserve this stay", "info"); return openLogin(); }
    if (isOwner) return toast("You can't book your own listing", "error");
    if (!checkIn || !checkOut) { setPanel("dates"); return; }
    const p = new URLSearchParams({
      check_in: ciISO, check_out: coISO, guests: String(totalGuests), adults: String(guests.adults),
      children: String(guests.children), infants: String(guests.infants), pets: String(guests.pets),
    });
    router.push(`/checkout/${listing.id}?${p.toString()}`);
  };

  const set = (patch: Partial<GuestCounts>) => onGuests({ ...guests, ...patch });
  const field = "w-full px-3 py-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink";
  const panelClass = embedded
    ? "mt-3 rounded-xl border border-line p-4"
    : "absolute right-0 top-full z-30 mt-2 animate-fadeIn rounded-2xl bg-white p-5 shadow-pop";
  const blocked = isOwner || paused;
  const canReserve = !blocked && (!ready || (!!quote && !quoteError && !ruleError && !quoting));

  const dates = (
    <div className={`${panelClass} ${embedded ? "" : "w-[min(360px,86vw)]"}`}>
      <DateRangePicker
        months={1} checkIn={checkIn} checkOut={checkOut} booked={booked}
        minNights={listing.min_nights} maxNights={listing.max_nights} advanceNoticeDays={listing.advance_notice_days}
        onChange={(a, b) => { onDates(a, b); if (a && b) setPanel(null); }}
      />
      <p className="mt-3 text-xs text-ink-soft">Minimum stay: {plural(listing.min_nights, "night")}</p>
      <div className="mt-2 flex items-center justify-between text-sm">
        <span className="text-ink-soft">{nights ? plural(nights, "night") : "Select your dates"}</span>
        <button type="button" className="font-semibold underline" onClick={() => onDates(null, null)}>Clear dates</button>
      </div>
    </div>
  );

  const guestPanel = (
    <div className={`${panelClass} ${embedded ? "" : "w-full"}`}>
      <div className="divide-y divide-line">
        <Stepper label="Adults" hint="Age 13+" value={guests.adults} min={1} max={Math.max(1, listing.max_guests - guests.children)} onChange={(n) => set({ adults: n })} />
        <Stepper label="Children" hint="Ages 2–12" value={guests.children} min={0} max={Math.max(0, listing.max_guests - guests.adults)} onChange={(n) => set({ children: n })} />
        <Stepper label="Infants" hint="Under 2" value={guests.infants} min={0} max={MAX_INFANTS} onChange={(n) => set({ infants: n })} />
        {listing.pets_allowed && <Stepper label="Pets" hint={listing.pet_fee > 0 ? `${inr(listing.pet_fee)} pet fee` : "Pets are welcome"} value={guests.pets} min={0} max={MAX_PETS} onChange={(n) => set({ pets: n })} />}
      </div>
      <p className="mt-2 text-xs text-ink-soft">
        This place has a maximum of {plural(listing.max_guests, "guest")}, not including infants.
        {!listing.pets_allowed && " Pets aren't allowed."}
      </p>
      <button type="button" className="mt-3 text-sm font-semibold underline" onClick={() => setPanel(null)}>Close</button>
    </div>
  );

  return (
    <div ref={wrap} className={embedded ? "" : "sticky top-28 rounded-xl border border-line bg-white p-6 shadow-card"}>
      <div className="mb-5 flex items-end justify-between">
        <div><span className="text-[22px] font-semibold">{inr(listing.price_per_night)}</span> <span>night</span></div>
        {listing.rating && (
          <a href="#reviews" className="flex items-center gap-1 text-sm">
            <Star size={12} className="fill-ink" aria-hidden="true" /> <b>{listing.rating.toFixed(2)}</b> · <span className="text-ink-soft underline">{plural(listing.review_count, "review")}</span>
          </a>
        )}
      </div>

      <div className="relative rounded-lg border border-[#b0b0b0]">
        <div className="grid grid-cols-2 border-b border-[#b0b0b0]">
          <button type="button" className={`${field} rounded-tl-lg border-r border-[#b0b0b0] ${panel === "dates" ? "ring-2 ring-ink" : ""}`} onClick={() => setPanel(panel === "dates" ? null : "dates")} aria-expanded={panel === "dates"}>
            <div className="text-[10px] font-bold uppercase">Check-in</div>
            <div className={`text-sm ${checkIn ? "" : "text-ink-soft"}`}>{checkIn ? format(checkIn, "d MMM yyyy") : "Add date"}</div>
          </button>
          <button type="button" className={`${field} rounded-tr-lg ${panel === "dates" ? "ring-2 ring-ink" : ""}`} onClick={() => setPanel(panel === "dates" ? null : "dates")} aria-expanded={panel === "dates"}>
            <div className="text-[10px] font-bold uppercase">Checkout</div>
            <div className={`text-sm ${checkOut ? "" : "text-ink-soft"}`}>{checkOut ? format(checkOut, "d MMM yyyy") : "Add date"}</div>
          </button>
        </div>
        <button type="button" className={`${field} flex items-center justify-between rounded-b-lg ${panel === "guests" ? "ring-2 ring-ink" : ""}`} onClick={() => setPanel(panel === "guests" ? null : "guests")} aria-expanded={panel === "guests"}>
          <span>
            <span className="block text-[10px] font-bold uppercase">Guests</span>
            <span className="text-sm">{guestSummary(guests)}</span>
          </span>
          <ChevronDown size={16} className={panel === "guests" ? "rotate-180" : ""} aria-hidden="true" />
        </button>
        {!embedded && panel === "dates" && dates}
        {!embedded && panel === "guests" && guestPanel}
      </div>
      {embedded && panel === "dates" && dates}
      {embedded && panel === "guests" && guestPanel}

      {!ready && <p className="mt-2 text-xs text-ink-soft">Minimum stay: {plural(listing.min_nights, "night")}</p>}
      {ruleError && <p role="alert" className="mt-3 text-sm font-semibold text-brand-dark">{ruleError}</p>}
      {quoteError && <p role="alert" className="mt-3 text-sm font-semibold text-brand-dark">{quoteError}</p>}
      {paused && <p className="mt-3 text-sm text-ink-soft">This listing is paused and can&apos;t be booked right now.</p>}

      <button className="btn-primary mt-4 w-full" onClick={reserve} disabled={ready ? !canReserve : blocked}>
        {isOwner ? "This is your listing" : paused ? "Not available" : ready ? (quoting ? "Checking…" : "Reserve") : "Check availability"}
      </button>

      {ready && quote && !quoteError && !ruleError && (
        <>
          <p className="mt-3 text-center text-sm text-ink-soft">No payment is taken in this demo</p>
          <div className={`mt-5 transition-opacity ${quoting ? "opacity-50" : ""}`} aria-live="polite">
            <PriceBreakdown p={quoteToLines(quote)} totalLabel="Total before taxes" />
          </div>
        </>
      )}
      {ready && quoting && !quote && !quoteError && !ruleError && <div className="skeleton mt-5 h-32 rounded-lg" aria-label="Calculating price" />}

      <div className="mt-6 flex flex-col items-center gap-2 border-t border-line pt-5 text-sm">
        {!isOwner && !paused && (
          <button type="button" className="btn-outline w-full" onClick={onContact}>
            <MessageSquare size={16} className="mr-2" aria-hidden="true" /> Contact host
          </button>
        )}
        <button type="button" className="flex items-center gap-1.5 text-ink-soft underline hover:text-ink" onClick={onReport}>
          <Flag size={14} aria-hidden="true" /> Report this listing
        </button>
      </div>
    </div>
  );
}
