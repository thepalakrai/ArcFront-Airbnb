"use client";

import { Info, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { REVIEW_CATEGORY_LABELS, type Booking, type CategoryKey, type ReviewCategories } from "@/lib/types";
import Modal from "./Modal";

const CATEGORIES: CategoryKey[] = ["cleanliness", "accuracy", "checkin", "communication", "location", "value"];
const HINTS: Record<CategoryKey, string> = {
  cleanliness: "Was the place clean and tidy?",
  accuracy: "Did it match the listing?",
  checkin: "How smooth was arrival?",
  communication: "Was the host responsive?",
  location: "How was the neighbourhood?",
  value: "Was it worth the price?",
};

/** 1-5 star radio group (arrow keys change the value; 0 means "not rated"). */
function StarInput({ value, onChange, size = 28, label }: { value: number; onChange: (n: number) => void; size?: number; label: string }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); onChange(Math.min(5, (value || 0) + 1)); }
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); onChange(Math.max(1, (value || 2) - 1)); }
  };
  return (
    <div className="flex gap-1" role="radiogroup" aria-label={label} onMouseLeave={() => setHover(0)} onKeyDown={onKey}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
          tabIndex={value === n || (value === 0 && n === 1) ? 0 : -1}
          onClick={() => onChange(n)} onMouseEnter={() => setHover(n)}
          className="rounded p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
        >
          <Star size={size} className={n <= shown ? "fill-ink" : "text-line"} />
        </button>
      ))}
    </div>
  );
}

/**
 * Guest review of a finished stay: overall + category ratings, a public comment and private feedback for the host.
 * (The host's review of a guest is a separate component.)
 */
export default function ReviewModal({ booking, onClose, onDone }: { booking: Booking | null; onClose: () => void; onDone: () => void }) {
  const { toast } = useApp();
  const [rating, setRating] = useState(0);
  const [cats, setCats] = useState<Partial<Record<CategoryKey, number>>>({});
  const [comment, setComment] = useState("");
  const [priv, setPriv] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (booking) { setRating(0); setCats({}); setComment(""); setPriv(""); setError(null); }
  }, [booking]);

  const valid = rating >= 1 && comment.trim().length >= 3;

  const submit = async () => {
    if (!booking || !valid) return;
    setBusy(true);
    setError(null);
    try {
      const categories: Partial<ReviewCategories> = {};
      for (const k of CATEGORIES) if (cats[k]) categories[k] = cats[k]!;
      await api.createReview({
        booking_id: booking.id, rating, comment: comment.trim(), categories,
        private_feedback: priv.trim() || undefined,
      });
      toast("Thanks! Your review will appear once your host has reviewed you, or after 14 days.");
      onDone();
    } catch (e) {
      const msg = errorMessage(e, "Couldn't submit your review");
      setError(msg);
      toast(msg, "error");
    } finally { setBusy(false); }
  };

  return (
    <Modal
      open={!!booking} onClose={onClose} title="Review your stay" size="md"
      footer={
        <button className="btn-dark w-full" onClick={submit} disabled={busy || !valid}>
          {busy ? "Submitting…" : "Submit review"}
        </button>
      }
    >
      {booking && (
        <div className="space-y-7">
          <div>
            <p className="font-semibold">{booking.listing.title}</p>
            <p className="text-sm text-ink-soft">{booking.listing.city}, {booking.listing.country}</p>
          </div>

          <div className="flex gap-3 rounded-xl bg-wash p-4 text-sm">
            <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>Reviews are revealed together once both you and your host have submitted, or after 14 days.</p>
          </div>

          <section>
            <h3 className="mb-2 font-semibold">Overall rating <span className="text-brand-dark" aria-hidden="true">*</span></h3>
            <StarInput value={rating} onChange={setRating} size={36} label="Overall rating" />
          </section>

          <section>
            <h3 className="mb-3 font-semibold">Rate the details <span className="font-normal text-ink-soft">(optional)</span></h3>
            <div className="space-y-4">
              {CATEGORIES.map((k) => (
                <div key={k} className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold">{REVIEW_CATEGORY_LABELS[k]}</div>
                    <div className="text-xs text-ink-soft">{HINTS[k]}</div>
                  </div>
                  <StarInput value={cats[k] ?? 0} onChange={(n) => setCats((c) => ({ ...c, [k]: n }))} size={22} label={`${REVIEW_CATEGORY_LABELS[k]} rating`} />
                </div>
              ))}
            </div>
          </section>

          <section>
            <label htmlFor="review-comment" className="mb-2 block font-semibold">Public review <span className="text-brand-dark" aria-hidden="true">*</span></label>
            <textarea
              id="review-comment" className="input min-h-[120px]" placeholder="Tell future guests about your stay"
              value={comment} onChange={(e) => setComment(e.target.value)} maxLength={3000}
            />
            <p className="mt-1 text-xs text-ink-soft">At least 3 characters. Everyone can read this.</p>
          </section>

          <section>
            <label htmlFor="review-private" className="mb-1 block font-semibold">Private feedback for the host</label>
            <p className="mb-2 text-xs text-ink-soft">Only the host sees this.</p>
            <textarea
              id="review-private" className="input min-h-[90px]" placeholder="Anything the host should know? (optional)"
              value={priv} onChange={(e) => setPriv(e.target.value)} maxLength={2000}
            />
          </section>

          {error && <p role="alert" className="rounded-lg border border-brand/40 bg-brand/10 p-3 text-sm text-brand-dark">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
