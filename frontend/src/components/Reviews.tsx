"use client";

import { format, parseISO } from "date-fns";
import { Search, Star } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { plural } from "@/lib/format";
import { REVIEW_CATEGORY_LABELS, type CategoryKey, type ListingDetail, type Review } from "@/lib/types";
import Modal from "./Modal";

const CATEGORY_ORDER: CategoryKey[] = ["cleanliness", "accuracy", "checkin", "communication", "location", "value"];
type Sort = "newest" | "highest" | "lowest";
const SORTS: { value: Sort; label: string }[] = [
  { value: "newest", label: "Most recent" },
  { value: "highest", label: "Highest rated" },
  { value: "lowest", label: "Lowest rated" },
];

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} className={n <= rating ? "fill-ink" : "text-line"} />)}
    </div>
  );
}

export function ReviewItem({ r, hostName }: { r: Review; hostName: string }) {
  const [open, setOpen] = useState(false);
  const long = r.comment.length > 280;
  return (
    <article>
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={r.user.avatar_url} alt="" className="h-12 w-12 rounded-full bg-wash object-cover" />
        <div>
          <Link href={`/users/${r.user.id}`} className="font-semibold hover:underline">{r.user.name}</Link>
          <div className="text-sm text-ink-soft">{format(parseISO(r.created_at), "MMMM yyyy")}</div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2"><Stars rating={r.rating} /></div>
      <p className={`mt-2 whitespace-pre-line break-words leading-relaxed ${long && !open ? "line-clamp-4" : ""}`}>{r.comment}</p>
      {long && (
        <button className="mt-1 text-sm font-semibold underline" onClick={() => setOpen((o) => !o)}>{open ? "Show less" : "Show more"}</button>
      )}
      {r.host_reply && (
        <div className="mt-4 rounded-xl bg-wash p-4 text-sm">
          <div className="font-semibold">Response from {hostName}</div>
          {r.host_reply_at && <div className="text-xs text-ink-soft">{format(parseISO(r.host_reply_at), "MMMM yyyy")}</div>}
          <p className="mt-2 whitespace-pre-line break-words leading-relaxed">{r.host_reply}</p>
        </div>
      )}
    </article>
  );
}

/** Modal with search, sorting and infinite paging over GET /listings/{id}/reviews. */
function AllReviewsModal({ listing, open, onClose }: { listing: ListingDetail; open: boolean; onClose: () => void }) {
  const [items, setItems] = useState<Review[]>([]);
  const [total, setTotal] = useState(listing.review_count);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("newest");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const seq = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);

  // debounce the search box
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async (nextPage: number) => {
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listingReviews(listing.id, { page: nextPage, page_size: 10, sort, q: query || undefined });
      if (mine !== seq.current) return; // a newer request (sort / search changed) owns the list
      setItems((cur) => (nextPage === 1 ? res.items : [...cur, ...res.items.filter((x) => !cur.some((c) => c.id === x.id))]));
      setTotal(res.total);
      setPage(nextPage);
      setMore(res.has_more);
    } catch (e) {
      if (mine === seq.current) { setError(errorMessage(e, "Couldn't load reviews")); setMore(false); }
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [listing.id, sort, query]);

  // (re)start from page 1 whenever the modal opens or the filters change
  useEffect(() => {
    if (!open) return;
    setItems([]);
    setMore(true);
    load(1);
  }, [open, load]);

  // infinite scroll: load the next page when the sentinel scrolls into view
  useEffect(() => {
    const el = sentinel.current;
    if (!open || !el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && more && !loading && page > 0) load(page + 1);
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [open, more, loading, page, load]);

  const heading = listing.rating ? `${listing.rating.toFixed(2)} · ${plural(listing.review_count, "review")}` : "Reviews";

  return (
    <Modal open={open} onClose={onClose} title={heading} size="lg">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={100}
            className="input !pl-9" placeholder="Search reviews" aria-label="Search reviews"
          />
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="input sm:w-48" aria-label="Sort reviews">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>
      {query && !loading && <p className="mb-4 text-sm text-ink-soft">{plural(total, "review")} mention &ldquo;{query}&rdquo;</p>}

      <div className="space-y-8">
        {items.map((r) => <ReviewItem key={r.id} r={r} hostName={listing.host.name} />)}
        {loading && [0, 1, 2].map((i) => <div key={i} className="skeleton h-24 rounded-xl" />)}
      </div>
      {!loading && !error && items.length === 0 && (
        <p className="py-10 text-center text-ink-soft">{query ? "No reviews match your search." : "No reviews yet."}</p>
      )}
      {error && (
        <div className="py-6 text-center" role="alert">
          <p className="text-sm text-brand-dark">{error}</p>
          <button className="btn-outline mt-3" onClick={() => { setMore(true); load(page + 1); }}>Try again</button>
        </div>
      )}
      <div ref={sentinel} className="h-1" />
    </Modal>
  );
}

export default function Reviews({ listing }: { listing: ListingDetail }) {
  const [all, setAll] = useState(false);
  const { reviews, rating, review_count, rating_breakdown, category_ratings } = listing;
  const cats = CATEGORY_ORDER.map((k) => ({ k, v: category_ratings?.[k] ?? null })).filter((c) => c.v !== null);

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
        <Star size={20} className="fill-ink" /> {rating?.toFixed(2)} · {plural(review_count, "review")}
      </h2>

      <div className="mt-6 grid gap-x-16 gap-y-8 md:grid-cols-2">
        <div>
          <h3 className="mb-3 text-sm font-semibold">Overall rating</h3>
          <div className="space-y-2">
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
        </div>

        {cats.length > 0 && (
          <div>
            <h3 className="mb-3 text-sm font-semibold">Category ratings</h3>
            <div className="space-y-2">
              {cats.map(({ k, v }) => (
                <div key={k} className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0">{REVIEW_CATEGORY_LABELS[k]}</span>
                  <div className="h-1 flex-1 overflow-hidden rounded bg-line"><div className="h-full bg-ink" style={{ width: `${((v as number) / 5) * 100}%` }} /></div>
                  <span className="w-8 text-right font-semibold">{(v as number).toFixed(1)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-10 grid gap-x-20 gap-y-10 md:grid-cols-2">
        {reviews.slice(0, 6).map((r) => <ReviewItem key={r.id} r={r} hostName={listing.host.name} />)}
      </div>

      {review_count > Math.min(6, reviews.length) && (
        <button className="btn-outline mt-10 !px-6 !py-3" onClick={() => setAll(true)}>Show all {review_count} reviews</button>
      )}
      <AllReviewsModal listing={listing} open={all} onClose={() => setAll(false)} />
    </section>
  );
}
