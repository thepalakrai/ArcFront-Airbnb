"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { inr, longDate, plural } from "@/lib/format";
import type { Booking } from "@/lib/types";

function TripDetail() {
  const { id } = useParams<{ id: string }>();
  const isNew = useSearchParams().get("new") === "1";
  const { user, ready, openLogin } = useApp();
  const [b, setB] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api.booking(Number(id)).then(setB).catch((e) => setError(e.message));
  }, [id, user]);

  if (ready && !user) {
    return <main className="page-narrow py-24 text-center"><button className="btn-dark" onClick={openLogin}>Log in to view this trip</button></main>;
  }
  if (error) return <main className="page-narrow py-24 text-center"><h1 className="text-2xl font-semibold">Reservation not found</h1><Link href="/trips" className="btn-dark mt-6">Back to trips</Link></main>;
  if (!b) return <main className="page-narrow py-10"><div className="skeleton h-80 rounded-xl" /></main>;

  return (
    <main className="page-narrow pb-20 pt-10">
      {isNew && (
        <div className="mb-8 flex items-center gap-4 rounded-2xl bg-green-50 p-5 text-green-900">
          <CheckCircle2 size={32} />
          <div><h1 className="text-xl font-semibold">Your reservation is confirmed!</h1><p className="text-sm">A confirmation was sent to {user?.email} (mocked).</p></div>
        </div>
      )}
      <div className="grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="text-[32px] font-semibold leading-tight">{b.listing.title}</h2>
          <p className="mt-1 text-ink-soft">{b.listing.city}, {b.listing.country}</p>
          <dl className="mt-8 space-y-6">
            <div><dt className="text-sm text-ink-soft">Confirmation code</dt><dd className="text-xl font-semibold tracking-widest">{b.confirmation_code}</dd></div>
            <div className="grid grid-cols-2 gap-4">
              <div><dt className="text-sm text-ink-soft">Check-in</dt><dd className="font-semibold">{longDate(b.check_in)}</dd></div>
              <div><dt className="text-sm text-ink-soft">Checkout</dt><dd className="font-semibold">{longDate(b.check_out)}</dd></div>
            </div>
            <div><dt className="text-sm text-ink-soft">Guests</dt><dd className="font-semibold">{plural(b.guests, "guest")}</dd></div>
            <div><dt className="text-sm text-ink-soft">Status</dt><dd className="font-semibold capitalize">{b.status}</dd></div>
          </dl>
          <div className="mt-8 flex gap-3">
            <Link href={`/listings/${b.listing_id}`} className="btn-outline">View listing</Link>
            <Link href="/trips" className="btn-outline">All trips</Link>
          </div>
        </div>
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={b.listing.image_urls[0]} alt="" className="mb-6 aspect-[4/3] w-full rounded-2xl object-cover" />
          <div className="rounded-2xl border border-line p-6">
            <h3 className="mb-4 text-lg font-semibold">Payment summary</h3>
            <div className="space-y-3">
              <div className="flex justify-between"><span>{plural(b.nights, "night")}</span><span>{inr(b.subtotal)}</span></div>
              <div className="flex justify-between"><span>Cleaning fee</span><span>{inr(b.cleaning_fee)}</span></div>
              <div className="flex justify-between"><span>Service fee</span><span>{inr(b.service_fee)}</span></div>
              <div className="flex justify-between border-t border-line pt-3 font-semibold"><span>Total paid</span><span>{inr(b.total)}</span></div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function TripDetailPage() {
  return <Suspense><TripDetail /></Suspense>;
}
