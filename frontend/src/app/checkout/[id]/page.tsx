"use client";

import { ChevronLeft, CreditCard, Star } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, ApiError } from "@/lib/api";
import { inr, longDate, plural } from "@/lib/format";
import type { ListingDetail, Quote } from "@/lib/types";

/** Mocked checkout: nothing is charged; the booking is persisted server-side after validation. */
function Checkout() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const router = useRouter();
  const { user, ready, openLogin, toast } = useApp();
  const checkIn = sp.get("check_in") ?? "";
  const checkOut = sp.get("check_out") ?? "";
  const guests = Number(sp.get("guests") ?? 1);

  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [card, setCard] = useState({ number: "4242 4242 4242 4242", expiry: "12/30", cvv: "123", zip: "141001" });

  useEffect(() => {
    if (!checkIn || !checkOut) { setError("Missing dates"); return; }
    api.listing(Number(id)).then(setListing).catch((e) => setError(e.message));
    api.quote(Number(id), checkIn, checkOut).then(setQuote).catch((e) => setError(e.message));
  }, [id, checkIn, checkOut]);

  useEffect(() => { if (ready && !user) openLogin(); }, [ready, user, openLogin]);

  const pay = async () => {
    setSubmitting(true);
    try {
      const b = await api.book({ listing_id: Number(id), check_in: checkIn, check_out: checkOut, guests });
      toast("Reservation confirmed!");
      router.replace(`/trips/${b.id}?new=1`);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Something went wrong";
      toast(msg, "error");
      if (e instanceof ApiError && e.status === 409) setError(msg);
      setSubmitting(false);
    }
  };

  if (error) {
    return (
      <div className="page-narrow py-24 text-center">
        <h1 className="text-2xl font-semibold">We couldn&apos;t complete this reservation</h1>
        <p className="mt-2 text-ink-soft">{error}</p>
        <Link href={`/listings/${id}`} className="btn-dark mt-6">Choose different dates</Link>
      </div>
    );
  }
  if (!listing || !quote) return <div className="page-narrow py-10"><div className="skeleton h-96 rounded-xl" /></div>;

  const field = "input";
  return (
    <main className="page-narrow pb-20 pt-10">
      <div className="mb-8 flex items-center gap-4">
        <Link href={`/listings/${id}`} aria-label="Back" className="rounded-full p-2 hover:bg-wash"><ChevronLeft size={20} /></Link>
        <h1 className="text-[32px] font-semibold">Confirm and pay</h1>
      </div>

      <div className="grid gap-16 lg:grid-cols-[1fr_440px]">
        <div className="space-y-10">
          <section>
            <h2 className="mb-4 text-[22px] font-semibold">Your trip</h2>
            <div className="flex justify-between"><div><div className="font-semibold">Dates</div><div className="text-ink-soft">{longDate(checkIn)} → {longDate(checkOut)}</div></div></div>
            <div className="mt-4"><div className="font-semibold">Guests</div><div className="text-ink-soft">{plural(guests, "guest")}</div></div>
          </section>

          <section className="border-t border-line pt-10">
            <h2 className="mb-4 flex items-center gap-2 text-[22px] font-semibold"><CreditCard size={22} /> Pay with</h2>
            <p className="mb-4 rounded-lg bg-wash p-3 text-sm text-ink-soft">This is a demo — payments are mocked. No card is charged and nothing here is stored.</p>
            <div className="overflow-hidden rounded-lg">
              <input className={`${field} rounded-b-none`} value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} aria-label="Card number" placeholder="Card number" />
              <div className="grid grid-cols-2">
                <input className={`${field} rounded-none border-t-0`} value={card.expiry} onChange={(e) => setCard({ ...card, expiry: e.target.value })} aria-label="Expiration" placeholder="MM/YY" />
                <input className={`${field} rounded-none border-l-0 border-t-0`} value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value })} aria-label="CVV" placeholder="CVV" />
              </div>
              <input className={`${field} rounded-t-none border-t-0`} value={card.zip} onChange={(e) => setCard({ ...card, zip: e.target.value })} aria-label="PIN code" placeholder="PIN code" />
            </div>
          </section>

          <section className="border-t border-line pt-10">
            <h2 className="mb-2 text-[22px] font-semibold">Ground rules</h2>
            <p className="text-ink-soft">We ask every guest to remember a few simple things: follow the house rules, treat your host&apos;s home like your own.</p>
            <button className="btn-primary mt-8 w-full sm:w-auto sm:min-w-[260px]" onClick={pay} disabled={submitting}>
              {submitting ? "Confirming…" : `Confirm and pay ${inr(quote.total)}`}
            </button>
          </section>
        </div>

        <aside className="h-fit rounded-xl border border-line p-6 lg:sticky lg:top-28">
          <div className="flex gap-4 border-b border-line pb-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={listing.images[0]?.url} alt="" className="h-24 w-28 rounded-lg object-cover" />
            <div className="min-w-0">
              <div className="text-xs text-ink-soft">{listing.property_type}</div>
              <div className="font-medium leading-snug">{listing.title}</div>
              {listing.rating && <div className="mt-1 flex items-center gap-1 text-xs"><Star size={11} className="fill-ink" /> <b>{listing.rating.toFixed(2)}</b> ({listing.review_count})</div>}
            </div>
          </div>
          <h3 className="mb-4 mt-6 text-[22px] font-semibold">Price details</h3>
          <div className="space-y-3">
            <div className="flex justify-between"><span>{inr(quote.price_per_night)} × {plural(quote.nights, "night")}</span><span>{inr(quote.subtotal)}</span></div>
            <div className="flex justify-between"><span>Cleaning fee</span><span>{inr(quote.cleaning_fee)}</span></div>
            <div className="flex justify-between"><span>Stayly service fee</span><span>{inr(quote.service_fee)}</span></div>
            <div className="flex justify-between border-t border-line pt-4 font-semibold"><span>Total</span><span>{inr(quote.total)}</span></div>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return <Suspense><Checkout /></Suspense>;
}
