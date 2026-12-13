"use client";

import { differenceInCalendarDays } from "date-fns";
import { ChevronLeft, Star } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import CancellationPolicyText from "@/components/CancellationPolicy";
import PriceBreakdown, { quoteToLines } from "@/components/PriceBreakdown";
import { useApp } from "@/context/AppContext";
import { api, ApiError, errorMessage } from "@/lib/api";
import { fromISO, inr, longDate, plural } from "@/lib/format";
import type { ListingDetail, Quote } from "@/lib/types";
import MockPaymentForm from "@/components/MockPaymentForm";
import SafeImage from "@/components/SafeImage";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const num = (s: string | null, d: number) => {
  const n = Number(s);
  return s !== null && Number.isFinite(n) && n >= 0 ? Math.floor(n) : d;
};
const clock = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  if (Number.isNaN(h)) return t;
  const d = new Date(2000, 0, 1, h, m || 0);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

/** Booking summary + mock card step (simulated, nothing is charged) + confirm. */
function Checkout() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const router = useRouter();
  const { user, ready, openLogin, toast } = useApp();
  const listingId = Number(id);
  const checkIn = sp.get("check_in") ?? "";
  const checkOut = sp.get("check_out") ?? "";
  const guests = Math.max(1, num(sp.get("guests"), 1));
  const infants = num(sp.get("infants"), 0);
  const pets = num(sp.get("pets"), 0);
  const adultsParam = sp.get("adults");
  const childrenParam = sp.get("children");

  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  /** fatal: the trip can't be booked as described (bad params, dates gone, 422 from the quote) */
  const [fatal, setFatal] = useState<string | null>(null);
  /** recoverable: a failed submit */
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const paramsOk = Number.isInteger(listingId) && ISO.test(checkIn) && ISO.test(checkOut) && fromISO(checkOut) > fromISO(checkIn);

  useEffect(() => {
    if (!paramsOk) { setFatal("The dates in this link aren't valid."); return; }
    let live = true;
    api.listing(listingId).then((l) => live && setListing(l)).catch((e) => live && setFatal(errorMessage(e)));
    api.quote(listingId, { check_in: checkIn, check_out: checkOut, guests, pets })
      .then((q) => live && setQuote(q))
      .catch((e) => live && setFatal(errorMessage(e)));
    return () => { live = false; };
  }, [paramsOk, listingId, checkIn, checkOut, guests, pets]);

  useEffect(() => { if (ready && !user) openLogin(); }, [ready, user, openLogin]);

  const confirm = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const b = await api.book({ listing_id: listingId, check_in: checkIn, check_out: checkOut, guests, infants, pets });
      toast("Booking confirmed!");
      router.replace(`/trips/${b.id}?new=1`);
    } catch (e) {
      const msg = errorMessage(e, "Couldn't complete the booking");
      setSubmitError(msg);
      toast(msg, "error");
      setSubmitting(false);
      // another guest took the dates meanwhile: re-check so the page reflects it
      if (e instanceof ApiError && e.status === 409) setFatal(msg);
    }
  };

  const back = `/listings/${id}`;
  if (fatal) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-2xl font-semibold">We couldn&apos;t set up this booking</h1>
        <p className="mt-2 text-ink-soft" role="alert">{fatal}</p>
        <Link href={back} className="btn-dark mt-6">Choose different dates</Link>
      </main>
    );
  }
  if (ready && !user) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-2xl font-semibold">Log in to confirm your booking</h1>
        <p className="mt-2 text-ink-soft">Your trip details are saved in this page&apos;s link.</p>
        <button className="btn-dark mt-6" onClick={openLogin}>Log in</button>
      </main>
    );
  }
  if (!listing || !quote || !ready) {
    return <main className="page-narrow py-10" aria-busy="true"><div className="skeleton h-96 rounded-xl" /></main>;
  }
  if (user && user.id === listing.host.id) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-2xl font-semibold">This is your own listing</h1>
        <p className="mt-2 text-ink-soft">Hosts can&apos;t book their own place.</p>
        <Link href={back} className="btn-dark mt-6">Back to the listing</Link>
      </main>
    );
  }

  const adults = adultsParam !== null ? num(adultsParam, guests) : guests;
  const children = childrenParam !== null ? num(childrenParam, 0) : 0;
  const nights = differenceInCalendarDays(fromISO(checkOut), fromISO(checkIn));
  const parts = [adultsParam !== null ? `${plural(adults, "adult")}${children ? `, ${children} ${children === 1 ? "child" : "children"}` : ""}` : plural(guests, "guest")];
  if (infants) parts.push(plural(infants, "infant"));
  if (pets) parts.push(plural(pets, "pet"));

  return (
    <main className="page-narrow pb-20 pt-10">
      <div className="mb-8 flex items-center gap-4">
        <Link href={back} aria-label="Back to listing" className="rounded-full p-2 hover:bg-wash"><ChevronLeft size={20} /></Link>
        <h1 className="text-[32px] font-semibold">Review and confirm</h1>
      </div>

      <div className="grid gap-16 lg:grid-cols-[1fr_440px]">
        <div className="space-y-10">
          <section aria-labelledby="trip-h">
            <h2 id="trip-h" className="mb-4 text-[22px] font-semibold">Your trip</h2>
            <dl className="space-y-4">
              <div>
                <dt className="font-semibold">Dates</dt>
                <dd className="text-ink-soft">{longDate(checkIn)} → {longDate(checkOut)} · {plural(nights, "night")}</dd>
                <dd className="text-sm text-ink-soft">Check-in after {clock(listing.check_in_time)}, checkout before {clock(listing.check_out_time)}</dd>
              </div>
              <div>
                <dt className="font-semibold">Guests</dt>
                <dd className="text-ink-soft">{parts.join(" · ")}</dd>
              </div>
            </dl>
            <Link href={back} className="mt-3 inline-block text-sm font-semibold underline">Change dates or guests</Link>
          </section>

          <section className="border-t border-line pt-10" aria-labelledby="policy-h">
            <h2 id="policy-h" className="mb-4 text-[22px] font-semibold">Cancellation policy</h2>
            <CancellationPolicyText policy={listing.cancellation_policy} checkIn={checkIn} />
          </section>

          <section className="border-t border-line pt-10" aria-labelledby="rules-h">
            <h2 id="rules-h" className="mb-4 text-[22px] font-semibold">Ground rules</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              <li>Maximum {plural(listing.max_guests, "guest")}</li>
              <li>{listing.pets_allowed ? "Pets allowed" : "No pets"}</li>
              <li>{listing.smoking_allowed ? "Smoking allowed" : "No smoking"}</li>
              <li>{listing.events_allowed ? "Events allowed" : "No parties or events"}</li>
            </ul>
            {listing.house_rules.trim() && <p className="mt-3 line-clamp-6 whitespace-pre-line break-words text-sm text-ink-soft">{listing.house_rules}</p>}
            <p className="mt-3 text-sm text-ink-soft">Please follow the house rules and treat your host&apos;s home like your own.</p>
          </section>

          <section className="border-t border-line pt-10">
            <MockPaymentForm onValid={confirm} busy={submitting} error={submitError} amountLabel={inr(quote.total)} />
          </section>
        </div>

        <aside className="h-fit rounded-xl border border-line p-6 lg:sticky lg:top-28" aria-label="Price details">
          <div className="flex gap-4 border-b border-line pb-6">
            <SafeImage src={listing.images[0]?.url} alt="" className="h-24 w-28 rounded-lg bg-wash object-cover" />
            <div className="min-w-0">
              <div className="text-xs text-ink-soft">{listing.property_type}</div>
              <div className="font-medium leading-snug">{listing.title}</div>
              {listing.rating && <div className="mt-1 flex items-center gap-1 text-xs"><Star size={11} className="fill-ink" /> <b>{listing.rating.toFixed(2)}</b> ({listing.review_count})</div>}
            </div>
          </div>
          <h3 className="mb-4 mt-6 text-[22px] font-semibold">Price details</h3>
          <PriceBreakdown p={quoteToLines(quote)} />
        </aside>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return <Suspense><Checkout /></Suspense>;
}
