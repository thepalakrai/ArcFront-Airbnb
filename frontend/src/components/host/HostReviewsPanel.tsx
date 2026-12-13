"use client";

import { format, parseISO } from "date-fns";
import { Loader2, Lock } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { REVIEW_CATEGORY_LABELS, type CategoryKey, type Review } from "@/lib/types";
import { ErrorBox, Stars } from "./shared";

function ReplyForm({ review, onSaved }: { review: Review; onSaved: (r: Review) => void }) {
  const { toast } = useApp();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return <button className="btn-outline mt-4 !py-2" onClick={() => setOpen(true)}>Reply publicly</button>;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return setError("Write a reply first.");
    setBusy(true);
    setError(null);
    try {
      onSaved(await api.replyToReview(review.id, text.trim()));
      toast("Reply posted");
    } catch (er) {
      setError(errorMessage(er));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="mt-4">
      <label htmlFor={`reply-${review.id}`} className="text-sm font-semibold">Your public reply</label>
      <textarea
        id={`reply-${review.id}`}
        className="input mt-2 min-h-[96px]"
        maxLength={2000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Thank your guest or respond to their feedback. Replies are public and can't be edited."
      />
      {error && <p role="alert" className="mt-2 text-sm text-brand-dark">{error}</p>}
      <div className="mt-3 flex gap-3">
        <button type="submit" className="btn-dark !px-5 !py-2 !text-sm" disabled={busy}>
          {busy && <Loader2 size={14} className="mr-2 animate-spin" />} Post reply
        </button>
        <button type="button" className="btn-outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}

export default function HostReviewsPanel() {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api.hostReviews().then(setReviews).catch((e) => setError(errorMessage(e, "Couldn't load reviews")));
  }, []);
  useEffect(load, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (reviews === null) return <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}</div>;
  if (reviews.length === 0) return <p className="rounded-2xl border border-line p-10 text-center text-ink-soft">No guest reviews yet. They appear here once guests have reviewed their stay.</p>;

  const replace = (r: Review) => setReviews((prev) => prev?.map((x) => (x.id === r.id ? r : x)) ?? prev);

  return (
    <ul className="space-y-5">
      {reviews.map((r) => {
        const cats = (Object.keys(REVIEW_CATEGORY_LABELS) as CategoryKey[]).filter((k) => r.categories[k] !== null && r.categories[k] !== undefined);
        const hostReview = r.author_role === "host";
        return (
          <li key={r.id} className="rounded-2xl border border-line p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.user.avatar_url ? <img src={r.user.avatar_url} alt="" className="h-11 w-11 rounded-full object-cover" /> : <span className="h-11 w-11 rounded-full bg-wash" />}
                <div>
                  <div className="font-semibold">{r.user.name}</div>
                  <div className="text-sm text-ink-soft">{format(parseISO(r.created_at), "d MMM yyyy")}</div>
                </div>
              </div>
              <div className="text-right">
                <Stars value={r.rating} />
                {r.listing_id && r.listing_title && (
                  <div className="mt-0.5 text-sm"><Link href={`/listings/${r.listing_id}`} className="text-ink-soft underline-offset-2 hover:underline">{r.listing_title}</Link></div>
                )}
              </div>
            </div>

            {hostReview && <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink-soft">Your review of this guest</p>}
            {cats.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2 text-xs" aria-label="Category ratings">
                {cats.map((k) => (
                  <li key={k} className="rounded-full border border-line px-2.5 py-1">
                    {REVIEW_CATEGORY_LABELS[k]} <span className="font-semibold">{r.categories[k]}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 whitespace-pre-line">{r.comment}</p>

            {r.private_feedback && !hostReview && (
              <div className="mt-4 rounded-xl border border-dashed border-ink-soft bg-wash p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold"><Lock size={12} aria-hidden /> Private — only you can see this</p>
                <p className="mt-1 whitespace-pre-line text-sm">{r.private_feedback}</p>
              </div>
            )}

            {!hostReview && (
              r.host_reply ? (
                <div className="mt-4 rounded-xl bg-wash p-4">
                  <p className="text-sm font-semibold">
                    Your reply{r.host_reply_at ? <span className="font-normal text-ink-soft"> · {format(parseISO(r.host_reply_at), "d MMM yyyy")}</span> : null}
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm">{r.host_reply}</p>
                </div>
              ) : (
                <ReplyForm review={r} onSaved={replace} />
              )
            )}
          </li>
        );
      })}
    </ul>
  );
}
