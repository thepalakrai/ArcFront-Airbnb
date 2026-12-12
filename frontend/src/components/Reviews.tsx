"use client";

import { format, parseISO } from "date-fns";
import { Star } from "lucide-react";
import { useState } from "react";
import type { ListingDetail } from "@/lib/types";
import Modal from "./Modal";

function ReviewItem({ r }: { r: ListingDetail["reviews"][number] }) {
  return (
    <article>
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={r.user.avatar_url} alt="" className="h-12 w-12 rounded-full bg-wash object-cover" />
        <div>
          <div className="font-semibold">{r.user.name}</div>
          <div className="text-sm text-ink-soft">{format(parseISO(r.created_at), "MMMM yyyy")}</div>
        </div>
      </div>
      <div className="mt-3 flex gap-0.5" aria-label={`${r.rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} className={n <= r.rating ? "fill-ink" : "text-line"} />)}
      </div>
      <p className="mt-2 leading-relaxed">{r.comment}</p>
    </article>
  );
}

export default function Reviews({ listing }: { listing: ListingDetail }) {
  const [all, setAll] = useState(false);
  const { reviews, rating, review_count, rating_breakdown } = listing;

  if (review_count === 0) {
    return (
      <section id="reviews" className="border-t border-line py-10">
        <h2 className="flex items-center gap-2 text-[22px] font-semibold"><Star size={20} className="fill-ink" /> No reviews (yet)</h2>
        <p className="mt-2 text-ink-soft">Be the first to stay here and share your experience.</p>
      </section>
    );
  }

  return (
    <section id="reviews" className="border-t border-line py-10">
      <h2 className="flex items-center gap-2 text-[22px] font-semibold">
        <Star size={20} className="fill-ink" /> {rating?.toFixed(2)} · {review_count} review{review_count === 1 ? "" : "s"}
      </h2>

      <div className="mt-6 grid max-w-xl gap-x-12 gap-y-2 sm:grid-cols-1">
        {[5, 4, 3, 2, 1].map((n) => {
          const c = rating_breakdown[String(n)] ?? 0;
          const pct = review_count ? (c / review_count) * 100 : 0;
          return (
            <div key={n} className="flex items-center gap-3 text-sm">
              <span className="w-3">{n}</span>
              <div className="h-1 flex-1 overflow-hidden rounded bg-line"><div className="h-full bg-ink" style={{ width: `${pct}%` }} /></div>
              <span className="w-6 text-right text-ink-soft">{c}</span>
            </div>
          );
        })}
      </div>

      <div className="mt-10 grid gap-x-20 gap-y-10 md:grid-cols-2">
        {reviews.slice(0, 6).map((r) => <ReviewItem key={r.id} r={r} />)}
      </div>

      {reviews.length > 6 && (
        <>
          <button className="btn-outline mt-10 !px-6 !py-3" onClick={() => setAll(true)}>Show all {review_count} reviews</button>
          <Modal open={all} onClose={() => setAll(false)} title={`${rating?.toFixed(2)} · ${review_count} reviews`} size="md">
            <div className="space-y-8">{reviews.map((r) => <ReviewItem key={r.id} r={r} />)}</div>
          </Modal>
        </>
      )}
    </section>
  );
}
