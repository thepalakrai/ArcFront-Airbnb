"use client";

import { format, parseISO } from "date-fns";
import { Star } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import CancelBookingModal from "@/components/CancelBookingModal";
import ReviewModal from "@/components/ReviewModal";
import { canCancel, canReview, guestLine, todayISO } from "@/components/tripUtils";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { inr, shortRange } from "@/lib/format";
import type { Booking, PendingReview } from "@/lib/types";
import SafeImage from "@/components/SafeImage";

type Tab = "upcoming" | "past" | "cancelled";
const TABS: { id: Tab; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "cancelled", label: "Cancelled" },
];
const EMPTY: Record<Tab, string> = {
  upcoming: "You have no upcoming trips.",
  past: "No past stays yet.",
  cancelled: "No cancelled reservations.",
};

function TripCard({ b, onCancel, onReview }: { b: Booking; onCancel: (b: Booking) => void; onReview: (b: Booking) => void }) {
  const cancelled = b.status === "cancelled";
  const reviewable = canReview(b);
  const past = !cancelled && b.check_out < todayISO();
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line p-4 sm:flex-row">
      <Link href={`/trips/${b.id}`} className="block h-44 w-full shrink-0 overflow-hidden rounded-xl bg-wash sm:h-36 sm:w-48" aria-label={`Trip details: ${b.listing.title}`}>
        <SafeImage src={b.listing.image_urls[0]} alt="" className="h-full w-full object-cover" />
      </Link>
      <div className="flex flex-1 flex-col justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/trips/${b.id}`} className="text-lg font-semibold hover:underline">{b.listing.city}, {b.listing.country}</Link>
            {cancelled
              ? <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand-dark">Cancelled</span>
              : <span className="rounded-full bg-wash px-2.5 py-0.5 text-xs font-semibold">{past ? "Completed" : "Confirmed"}</span>}
          </div>
          <p className="text-ink-soft">{b.listing.title}</p>
          <p className="mt-1 text-sm">{shortRange(b.check_in, b.check_out)} · {guestLine(b)} · {inr(b.total)}</p>
          <p className="text-xs text-ink-soft">Confirmation {b.confirmation_code}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/trips/${b.id}`} className="btn-outline">View details</Link>
          <Link href={`/listings/${b.listing_id}`} className="btn-outline">View listing</Link>
          {canCancel(b) && <button className="btn-outline" onClick={() => onCancel(b)}>Cancel</button>}
          {reviewable && (
            <>
              <button className="btn-dark !py-2.5 !text-sm" onClick={() => onReview(b)}>Review</button>
              {b.review_deadline && <span className="text-xs text-ink-soft">Review by {format(parseISO(b.review_deadline), "d MMM")}</span>}
            </>
          )}
          {!cancelled && b.has_review && <span className="text-sm text-ink-soft">Reviewed ✓</span>}
        </div>
      </div>
    </div>
  );
}

export default function TripsPage() {
  const { user, ready, openLogin } = useApp();
  const [trips, setTrips] = useState<Booking[] | null>(null);
  const [pending, setPending] = useState<PendingReview[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("upcoming");
  const [reviewing, setReviewing] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const picked = useRef(false); // the user chose a tab themselves

  const load = useCallback(() => {
    if (!user) { setTrips(null); setPending([]); return; }
    setLoadError(null);
    api.myTrips().then(setTrips).catch((e) => { setTrips([]); setLoadError(errorMessage(e, "Couldn't load your trips")); });
    api.pendingReviews().then((p) => setPending(p.filter((x) => x.role === "guest"))).catch(() => setPending([]));
  }, [user]);
  useEffect(load, [load]);

  const today = todayISO();
  const upcoming = (trips ?? []).filter((t) => t.status === "confirmed" && t.check_out >= today).sort((a, b) => a.check_in.localeCompare(b.check_in));
  const past = (trips ?? []).filter((t) => t.status === "confirmed" && t.check_out < today);
  const cancelled = (trips ?? []).filter((t) => t.status === "cancelled");
  const lists: Record<Tab, Booking[]> = { upcoming, past, cancelled };

  // land on "Past" when there is nothing upcoming
  useEffect(() => {
    if (trips && !picked.current && upcoming.length === 0 && past.length > 0) setTab("past");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trips]);

  if (ready && !user) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-[32px] font-semibold">Trips</h1>
        <p className="mt-2 text-ink-soft">Log in to see your reservations.</p>
        <button className="btn-dark mt-6" onClick={openLogin}>Log in</button>
      </main>
    );
  }

  const toReview = pending.map((p) => ({ p, b: (trips ?? []).find((t) => t.id === p.booking_id) })).filter((x) => x.b && canReview(x.b));
  const items = lists[tab];

  return (
    <main className="page-narrow pb-20 pt-10">
      <h1 className="mb-8 text-[32px] font-semibold">Trips</h1>

      {toReview.length > 0 && (
        <section className="mb-8 rounded-2xl border border-line bg-wash p-5" aria-labelledby="rate-h">
          <h2 id="rate-h" className="flex items-center gap-2 text-lg font-semibold"><Star size={18} className="fill-ink" aria-hidden="true" /> Rate your recent stays</h2>
          <ul className="mt-3 divide-y divide-line">
            {toReview.map(({ p, b }) => (
              <li key={p.booking_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{p.listing_title}</div>
                  <div className="text-sm text-ink-soft">Review by {format(parseISO(p.deadline), "d MMM yyyy")}</div>
                </div>
                <button className="btn-dark !py-2 !text-sm" onClick={() => setReviewing(b!)}>Write a review</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {loadError && <p role="alert" className="mb-6 rounded-lg border border-brand/40 bg-brand/10 p-3 text-sm text-brand-dark">{loadError}</p>}

      {trips === null ? (
        <div className="space-y-4" aria-busy="true">{[0, 1].map((i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}</div>
      ) : trips.length === 0 && !loadError ? (
        <div className="rounded-2xl border border-line p-10 text-center">
          <h2 className="text-xl font-semibold">No trips booked… yet!</h2>
          <p className="mt-2 text-ink-soft">Time to dust off your bags and start planning your next adventure.</p>
          <Link href="/" className="btn-dark mt-6">Start searching</Link>
        </div>
      ) : (
        <>
          <div role="tablist" aria-label="Trips" className="mb-6 flex gap-2 overflow-x-auto border-b border-line">
            {TABS.map((t) => (
              <button
                key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="trips-panel"
                onClick={() => { picked.current = true; setTab(t.id); }}
                className={`-mb-px shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink ${tab === t.id ? "border-ink" : "border-transparent text-ink-soft hover:text-ink"}`}
              >
                {t.label} <span className="ml-1 text-xs font-normal text-ink-soft">{lists[t.id].length}</span>
              </button>
            ))}
          </div>
          <div role="tabpanel" id="trips-panel" aria-labelledby={`tab-${tab}`} className="space-y-4">
            {items.length === 0
              ? <p className="rounded-2xl border border-line p-10 text-center text-ink-soft">{EMPTY[tab]}</p>
              : items.map((b) => <TripCard key={b.id} b={b} onCancel={setCancelling} onReview={setReviewing} />)}
          </div>
        </>
      )}

      <ReviewModal booking={reviewing} onClose={() => setReviewing(null)} onDone={() => { setReviewing(null); load(); }} />
      <CancelBookingModal booking={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); load(); }} />
    </main>
  );
}
