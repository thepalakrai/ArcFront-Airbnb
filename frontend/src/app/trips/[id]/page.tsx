"use client";

import { format, parseISO } from "date-fns";
import { CheckCircle2, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import CancelBookingModal from "@/components/CancelBookingModal";
import CancellationPolicyText from "@/components/CancellationPolicy";
import ContactHostModal from "@/components/ContactHostModal";
import PriceBreakdown from "@/components/PriceBreakdown";
import ReviewModal from "@/components/ReviewModal";
import { canCancel, canReview, guestLine, todayISO } from "@/components/tripUtils";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { longDate } from "@/lib/format";
import type { Booking, ListingDetail } from "@/lib/types";
import SafeImage from "@/components/SafeImage";

function TripDetail() {
  const { id } = useParams<{ id: string }>();
  const isNew = useSearchParams().get("new") === "1";
  const { user, ready, openLogin: login } = useApp();
  const [b, setB] = useState<Booking | null>(null);
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [contact, setContact] = useState(false);

  const load = useCallback(() => {
    if (!user) return;
    api.booking(Number(id)).then((x) => { setB(x); setError(null); }).catch((e) => setError(errorMessage(e, "Reservation not found")));
  }, [id, user]);
  useEffect(load, [load]);

  // the policy / host live on the listing; it's fine if this fails (e.g. the listing was removed)
  useEffect(() => {
    if (!b) return;
    api.listing(b.listing_id).then(setListing).catch(() => setListing(null));
  }, [b?.listing_id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (ready && !user) {
    return <main className="page-narrow py-24 text-center"><button className="btn-dark" onClick={login}>Log in to view this trip</button></main>;
  }
  if (error) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-2xl font-semibold">Reservation not found</h1>
        <p className="mt-2 text-ink-soft">{error}</p>
        <Link href="/trips" className="btn-dark mt-6">Back to trips</Link>
      </main>
    );
  }
  if (!b || !user) return <main className="page-narrow py-10" aria-busy="true"><div className="skeleton h-80 rounded-xl" /></main>;

  const isGuest = b.guest_id === user.id;
  const cancelled = b.status === "cancelled";
  const today = todayISO();
  const past = !cancelled && b.check_out < today;
  const reviewable = isGuest && canReview(b);
  const policy = listing?.cancellation_policy ?? null;

  return (
    <main className="page-narrow pb-20 pt-10">
      {isNew && !cancelled && (
        <div className="mb-8 flex items-center gap-4 rounded-2xl bg-green-50 p-5 text-green-900" role="status">
          <CheckCircle2 size={32} aria-hidden="true" />
          <div>
            <h1 className="text-xl font-semibold">Your reservation is confirmed!</h1>
            <p className="text-sm">Keep your confirmation code handy: {b.confirmation_code}.</p>
          </div>
        </div>
      )}
      <div className="grid gap-10 md:grid-cols-2">
        <div>
          <Link href="/trips" className="text-sm font-semibold underline">← All trips</Link>
          <h2 className="mt-3 text-[32px] font-semibold leading-tight">{b.listing.title}</h2>
          <p className="mt-1 text-ink-soft">{b.listing.city}, {b.listing.country}</p>
          <dl className="mt-8 space-y-6">
            <div><dt className="text-sm text-ink-soft">Confirmation code</dt><dd className="text-xl font-semibold tracking-widest">{b.confirmation_code}</dd></div>
            <div className="grid grid-cols-2 gap-4">
              <div><dt className="text-sm text-ink-soft">Check-in</dt><dd className="font-semibold">{longDate(b.check_in)}</dd></div>
              <div><dt className="text-sm text-ink-soft">Checkout</dt><dd className="font-semibold">{longDate(b.check_out)}</dd></div>
            </div>
            <div><dt className="text-sm text-ink-soft">Guests</dt><dd className="font-semibold">{guestLine(b)}</dd></div>
            {!isGuest && b.guest_name && <div><dt className="text-sm text-ink-soft">Booked by</dt><dd className="font-semibold">{b.guest_name}</dd></div>}
            <div>
              <dt className="text-sm text-ink-soft">Status</dt>
              <dd className="font-semibold">{cancelled ? "Cancelled" : past ? "Completed" : "Confirmed"}</dd>
            </div>
          </dl>

          {policy && !cancelled && isGuest && (
            <div className="mt-8 rounded-2xl border border-line p-5">
              <h3 className="mb-2 font-semibold">Cancellation policy</h3>
              <CancellationPolicyText policy={policy} checkIn={b.check_in} />
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href={`/listings/${b.listing_id}`} className="btn-outline">View listing</Link>
            {isGuest && listing && (
              <button className="btn-outline" onClick={() => setContact(true)}><MessageSquare size={14} className="mr-2" aria-hidden="true" /> Message host</button>
            )}
            {isGuest && canCancel(b, today) && <button className="btn-outline" onClick={() => setCancelling(true)}>Cancel reservation</button>}
            {reviewable && <button className="btn-dark !py-2.5 !text-sm" onClick={() => setReviewing(true)}>Review</button>}
          </div>
          {reviewable && b.review_deadline && <p className="mt-2 text-sm text-ink-soft">Review by {format(parseISO(b.review_deadline), "d MMM yyyy")}</p>}
          {isGuest && b.has_review && <p className="mt-3 text-sm text-ink-soft">Reviewed ✓</p>}
        </div>

        <div>
          <SafeImage src={b.listing.image_urls[0]} alt="" className="mb-6 aspect-[4/3] w-full rounded-2xl bg-wash object-cover" />
          <div className="rounded-2xl border border-line p-6">
            <h3 className="mb-4 text-lg font-semibold">Price breakdown</h3>
            <PriceBreakdown
              p={{
                nights: b.nights, subtotal: b.subtotal, discount: b.discount, cleaningFee: b.cleaning_fee,
                extraFees: b.extra_fees, serviceFee: b.service_fee, total: b.total,
              }}
            />
            <p className="mt-4 text-xs text-ink-soft">Demo booking: no payment was taken.</p>
          </div>
        </div>
      </div>

      <ReviewModal booking={reviewing ? b : null} onClose={() => setReviewing(false)} onDone={() => { setReviewing(false); load(); }} />
      <CancelBookingModal booking={cancelling ? b : null} policy={policy} onClose={() => setCancelling(false)} onDone={(nb) => { setCancelling(false); setB(nb); }} />
      {listing && <ContactHostModal open={contact} onClose={() => setContact(false)} listingId={listing.id} listingTitle={listing.title} hostName={listing.host.name} />}
    </main>
  );
}

export default function TripDetailPage() {
  return <Suspense><TripDetail /></Suspense>;
}
