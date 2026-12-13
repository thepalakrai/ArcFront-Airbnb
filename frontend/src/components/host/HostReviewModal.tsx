"use client";

import { Loader2, Star } from "lucide-react";
import { useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";

export interface HostReviewTarget {
  bookingId: number;
  guestName: string;
  listingTitle: string;
  deadline: string | null;
}

export default function HostReviewModal({
  target, onClose, onDone,
}: {
  target: HostReviewTarget | null;
  onClose: () => void;
  onDone: (bookingId: number) => void;
}) {
  const { toast } = useApp();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) { setRating(0); setHover(0); setComment(""); setError(null); }
  }, [target]);

  if (!target) return null;
  const shown = hover || rating;

  const submit = async () => {
    if (rating < 1) return setError("Choose a star rating from 1 to 5.");
    if (comment.trim().length < 3) return setError("Write a short comment (at least 3 characters).");
    setBusy(true);
    setError(null);
    try {
      await api.createReview({ booking_id: target.bookingId, rating, comment: comment.trim() });
      toast("Review submitted");
      onDone(target.bookingId);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={busy ? () => undefined : onClose}
      title={`Review ${target.guestName}`}
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-outline" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn-dark !py-2.5 !text-sm" onClick={submit} disabled={busy}>
            {busy && <Loader2 size={14} className="mr-2 animate-spin" />} Submit review
          </button>
        </div>
      }
    >
      <p className="text-sm text-ink-soft">Stay at {target.listingTitle}</p>
      <div className="mt-4 rounded-xl bg-wash p-4 text-sm">
        <p className="font-semibold">Reviews are double-blind</p>
        <p className="mt-1 text-ink-soft">
          {target.guestName.split(" ")[0]} won&apos;t see your review until they&apos;ve written theirs
          {target.deadline ? ` or the review window closes on ${target.deadline}` : ", or the review window closes"}.
          Both reviews are then published together, so neither of you is influenced by the other.
        </p>
      </div>

      <fieldset className="mt-6">
        <legend className="mb-2 text-sm font-semibold">Overall rating</legend>
        <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              aria-pressed={rating === n}
              onClick={() => setRating(n)}
              onMouseEnter={() => setHover(n)}
              className="rounded-full p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
            >
              <Star size={32} className={n <= shown ? "fill-ink text-ink" : "text-ink-soft"} />
            </button>
          ))}
        </div>
      </fieldset>

      <label className="mt-6 block text-sm font-semibold" htmlFor="host-review-comment">Your review</label>
      <textarea
        id="host-review-comment"
        className="input mt-2 min-h-[120px]"
        maxLength={3000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="How was hosting this guest? Were they respectful, communicative and tidy?"
      />
      {error && <p role="alert" className="mt-3 text-sm text-brand-dark">{error}</p>}
    </Modal>
  );
}
