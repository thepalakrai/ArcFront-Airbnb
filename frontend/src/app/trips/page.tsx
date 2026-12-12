"use client";

import { format } from "date-fns";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ReviewModal from "@/components/ReviewModal";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { inr, shortRange } from "@/lib/format";
import type { Booking } from "@/lib/types";

const today = () => format(new Date(), "yyyy-MM-dd");

function TripCard({ b, onCancel, onReview }: { b: Booking; onCancel: (b: Booking) => void; onReview: (b: Booking) => void }) {
  const past = b.check_out < today();
  const cancelled = b.status === "cancelled";
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line p-4 sm:flex-row">
      <Link href={`/trips/${b.id}`} className="block h-44 w-full shrink-0 overflow-hidden rounded-xl bg-wash sm:h-36 sm:w-48">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={b.listing.image_urls[0]} alt="" className="h-full w-full object-cover" />
      </Link>
      <div className="flex flex-1 flex-col justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href={`/trips/${b.id}`} className="text-lg font-semibold hover:underline">{b.listing.city}, {b.listing.country}</Link>
            {cancelled && <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand-dark">Cancelled</span>}
          </div>
          <p className="text-ink-soft">{b.listing.title}</p>
          <p className="mt-1 text-sm">{shortRange(b.check_in, b.check_out)} · {b.guests} guest{b.guests > 1 ? "s" : ""} · {inr(b.total)}</p>
          <p className="text-xs text-ink-soft">Confirmation {b.confirmation_code}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/trips/${b.id}`} className="btn-outline">View details</Link>
          <Link href={`/listings/${b.listing_id}`} className="btn-outline">View listing</Link>
          {!past && !cancelled && <button className="btn-outline" onClick={() => onCancel(b)}>Cancel</button>}
          {past && !cancelled && !b.has_review && <button className="btn-dark !py-2.5 !text-sm" onClick={() => onReview(b)}>Leave a review</button>}
          {past && b.has_review && <span className="self-center text-sm text-ink-soft">Reviewed ✓</span>}
        </div>
      </div>
    </div>
  );
}

export default function TripsPage() {
  const { user, ready, openLogin, toast } = useApp();
  const [trips, setTrips] = useState<Booking[] | null>(null);
  const [reviewing, setReviewing] = useState<Booking | null>(null);

  const load = useCallback(() => {
    if (!user) { setTrips(null); return; }
    api.myTrips().then(setTrips).catch(() => setTrips([]));
  }, [user]);
  useEffect(load, [load]);

  const cancel = async (b: Booking) => {
    if (!window.confirm("Cancel this reservation? The dates will become available again.")) return;
    try { await api.cancelBooking(b.id); toast("Reservation cancelled", "info"); load(); }
    catch (e) { toast(e instanceof Error ? e.message : "Couldn't cancel", "error"); }
  };

  if (ready && !user) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-[32px] font-semibold">Trips</h1>
        <p className="mt-2 text-ink-soft">Log in to see your reservations.</p>
        <button className="btn-dark mt-6" onClick={openLogin}>Log in</button>
      </main>
    );
  }

  const upcoming = (trips ?? []).filter((t) => t.check_out >= today() && t.status === "confirmed");
  const past = (trips ?? []).filter((t) => t.check_out < today() && t.status === "confirmed");
  const cancelled = (trips ?? []).filter((t) => t.status === "cancelled");

  const Section = ({ title, items }: { title: string; items: Booking[] }) =>
    items.length ? (
      <section className="mb-12">
        <h2 className="mb-5 text-[22px] font-semibold">{title}</h2>
        <div className="space-y-4">{items.map((b) => <TripCard key={b.id} b={b} onCancel={cancel} onReview={setReviewing} />)}</div>
      </section>
    ) : null;

  return (
    <main className="page-narrow pb-20 pt-10">
      <h1 className="mb-8 text-[32px] font-semibold">Trips</h1>
      {trips === null ? (
        <div className="space-y-4">{[0, 1].map((i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}</div>
      ) : trips.length === 0 ? (
        <div className="rounded-2xl border border-line p-10 text-center">
          <h2 className="text-xl font-semibold">No trips booked… yet!</h2>
          <p className="mt-2 text-ink-soft">Time to dust off your bags and start planning your next adventure.</p>
          <Link href="/" className="btn-dark mt-6">Start searching</Link>
        </div>
      ) : (
        <>
          <Section title="Upcoming" items={upcoming} />
          <Section title="Where you've been" items={past} />
          <Section title="Cancelled" items={cancelled} />
        </>
      )}
      <ReviewModal booking={reviewing} onClose={() => setReviewing(null)} onDone={() => { setReviewing(null); load(); }} />
    </main>
  );
}
