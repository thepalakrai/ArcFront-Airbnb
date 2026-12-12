"use client";

import { differenceInCalendarDays, format } from "date-fns";
import { ChevronDown, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { inr, plural, toISO } from "@/lib/format";
import type { ListingDetail, Quote } from "@/lib/types";
import DateRangePicker, { BookedRange } from "./DateRangePicker";
import GuestPicker from "./GuestPicker";

interface Props {
  listing: ListingDetail;
  booked: BookedRange[];
  checkIn: Date | null;
  checkOut: Date | null;
  onDates: (a: Date | null, b: Date | null) => void;
  guests: number;
  onGuests: (n: number) => void;
}

export default function BookingCard({ listing, booked, checkIn, checkOut, onDates, guests, onGuests }: Props) {
  const router = useRouter();
  const { user, openLogin, toast } = useApp();
  const [panel, setPanel] = useState<null | "dates" | "guests">(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  const isOwner = user?.id === listing.host.id;
  const ready = !!checkIn && !!checkOut;

  useEffect(() => {
    const h = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setPanel(null);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // price breakdown comes from the server so the quote and the booking always agree
  useEffect(() => {
    if (!checkIn || !checkOut) { setQuote(null); return; }
    let live = true;
    setQuoting(true);
    api.quote(listing.id, toISO(checkIn), toISO(checkOut))
      .then((q) => live && setQuote(q))
      .catch(() => live && setQuote(null))
      .finally(() => live && setQuoting(false));
    return () => { live = false; };
  }, [checkIn, checkOut, listing.id]);

  const reserve = () => {
    if (!user) { toast("Log in to reserve this stay", "info"); return openLogin(); }
    if (isOwner) return toast("You can't book your own listing", "error");
    if (!checkIn || !checkOut) { setPanel("dates"); return; }
    const p = new URLSearchParams({ check_in: toISO(checkIn), check_out: toISO(checkOut), guests: String(guests) });
    router.push(`/checkout/${listing.id}?${p.toString()}`);
  };

  const nights = checkIn && checkOut ? differenceInCalendarDays(checkOut, checkIn) : 0;
  const field = "w-full px-3 py-2.5 text-left";

  return (
    <div ref={wrap} className="sticky top-28 rounded-xl border border-line bg-white p-6 shadow-card">
      <div className="mb-5 flex items-end justify-between">
        <div><span className="text-[22px] font-semibold">{inr(listing.price_per_night)}</span> <span className="text-ink">night</span></div>
        {listing.rating && (
          <a href="#reviews" className="flex items-center gap-1 text-sm"><Star size={12} className="fill-ink" /> <b>{listing.rating.toFixed(2)}</b> · <span className="underline text-ink-soft">{listing.review_count}</span></a>
        )}
      </div>

      <div className="relative rounded-lg border border-[#b0b0b0]">
        <div className="grid grid-cols-2 border-b border-[#b0b0b0]">
          <button className={`${field} rounded-tl-lg border-r border-[#b0b0b0] ${panel === "dates" ? "ring-2 ring-ink" : ""}`} onClick={() => setPanel("dates")}>
            <div className="text-[10px] font-bold uppercase">Check-in</div>
            <div className={`text-sm ${checkIn ? "" : "text-ink-soft"}`}>{checkIn ? format(checkIn, "d/M/yyyy") : "Add date"}</div>
          </button>
          <button className={`${field} rounded-tr-lg ${panel === "dates" ? "ring-2 ring-ink" : ""}`} onClick={() => setPanel("dates")}>
            <div className="text-[10px] font-bold uppercase">Checkout</div>
            <div className={`text-sm ${checkOut ? "" : "text-ink-soft"}`}>{checkOut ? format(checkOut, "d/M/yyyy") : "Add date"}</div>
          </button>
        </div>
        <button className={`${field} flex items-center justify-between rounded-b-lg ${panel === "guests" ? "ring-2 ring-ink" : ""}`} onClick={() => setPanel("guests")}>
          <span>
            <span className="block text-[10px] font-bold uppercase">Guests</span>
            <span className="text-sm">{plural(guests, "guest")}</span>
          </span>
          <ChevronDown size={16} />
        </button>

        {panel === "dates" && (
          <div className="absolute right-0 top-full z-30 mt-2 w-[min(360px,86vw)] animate-fadeIn rounded-2xl bg-white p-5 shadow-pop">
            <DateRangePicker months={1} checkIn={checkIn} checkOut={checkOut} booked={booked}
              onChange={(a, b) => { onDates(a, b); if (a && b) setPanel(null); }} />
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-ink-soft">{nights ? plural(nights, "night") : "Select your dates"}</span>
              <button className="font-semibold underline" onClick={() => onDates(null, null)}>Clear dates</button>
            </div>
          </div>
        )}
        {panel === "guests" && (
          <div className="absolute right-0 top-full z-30 mt-2 w-full animate-fadeIn rounded-2xl bg-white p-5 shadow-pop">
            <GuestPicker guests={guests} onChange={onGuests} max={listing.max_guests} />
            <p className="mt-2 text-xs text-ink-soft">This place has a maximum of {listing.max_guests} guests.</p>
            <button className="mt-3 text-sm font-semibold underline" onClick={() => setPanel(null)}>Close</button>
          </div>
        )}
      </div>

      <button className="btn-primary mt-4 w-full" onClick={reserve} disabled={isOwner}>
        {isOwner ? "This is your listing" : ready ? "Reserve" : "Check availability"}
      </button>

      {ready && (
        <>
          <p className="mt-3 text-center text-sm text-ink-soft">You won&apos;t be charged yet</p>
          <div className={`mt-5 space-y-3 text-base ${quoting ? "opacity-50" : ""}`}>
            {quote && (
              <>
                <div className="flex justify-between"><span className="underline">{inr(quote.price_per_night)} × {plural(quote.nights, "night")}</span><span>{inr(quote.subtotal)}</span></div>
                <div className="flex justify-between"><span className="underline">Cleaning fee</span><span>{inr(quote.cleaning_fee)}</span></div>
                <div className="flex justify-between"><span className="underline">Stayly service fee</span><span>{inr(quote.service_fee)}</span></div>
                <div className="flex justify-between border-t border-line pt-4 font-semibold"><span>Total before taxes</span><span>{inr(quote.total)}</span></div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
