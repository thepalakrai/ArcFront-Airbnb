"use client";

import { Star } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import type { Booking } from "@/lib/types";
import Modal from "./Modal";

export default function ReviewModal({ booking, onClose, onDone }: { booking: Booking | null; onClose: () => void; onDone: () => void }) {
  const { toast } = useApp();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (booking) { setRating(5); setComment(""); } }, [booking]);

  const submit = async () => {
    if (!booking) return;
    setBusy(true);
    try {
      await api.createReview({ booking_id: booking.id, rating, comment });
      toast("Thanks for your review!");
      onDone();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't submit review", "error");
    } finally { setBusy(false); }
  };

  return (
    <Modal
      open={!!booking} onClose={onClose} title="Leave a review" size="sm"
      footer={<button className="btn-dark w-full" onClick={submit} disabled={busy || comment.trim().length < 3}>{busy ? "Submitting…" : "Submit review"}</button>}
    >
      {booking && (
        <>
          <p className="mb-4 font-semibold">{booking.listing.title}</p>
          <div className="mb-5 flex gap-1" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-checked={rating === n} role="radio">
                <Star size={32} className={n <= rating ? "fill-ink" : "text-line"} />
              </button>
            ))}
          </div>
          <textarea
            className="input min-h-[120px]" placeholder="Tell future guests about your stay" value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </>
      )}
    </Modal>
  );
}
