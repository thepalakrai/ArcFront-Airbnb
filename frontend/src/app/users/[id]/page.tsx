"use client";

import { BadgeCheck, Calendar, Globe, Home, MessageSquareText, ShieldCheck, Star } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import ListingCard from "@/components/ListingCard";
import { parseServerDate, timeAgo } from "@/components/NotificationMeta";
import { useApp } from "@/context/AppContext";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { PublicProfile } from "@/lib/types";

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="px-4 py-3 text-center sm:text-left">
      <div className="text-xl font-semibold">{value}</div>
      <div className="text-xs text-ink-soft">{label}</div>
    </div>
  );
}

function Skeleton() {
  return (
    <main className="page-narrow py-10" aria-busy="true" aria-label="Loading profile">
      <div className="grid gap-8 md:grid-cols-[340px_minmax(0,1fr)]">
        <div className="skeleton h-72 rounded-3xl" />
        <div className="space-y-4">
          <div className="skeleton h-9 w-1/2 rounded" />
          <div className="skeleton h-4 w-full rounded" />
          <div className="skeleton h-4 w-5/6 rounded" />
          <div className="skeleton mt-8 h-40 rounded-2xl" />
        </div>
      </div>
    </main>
  );
}

export default function PublicProfilePage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { user } = useApp();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) { setNotFound(true); return; }
    let live = true;
    setProfile(null);
    setError("");
    setNotFound(false);
    api.publicProfile(id)
      .then((p) => live && setProfile(p))
      .catch((e) => {
        if (!live) return;
        if (e instanceof ApiError && e.status === 404) setNotFound(true);
        else setError(errorMessage(e, "Couldn't load this profile"));
      });
    return () => { live = false; };
  }, [id, attempt]);

  if (notFound) {
    return (
      <main className="page-narrow flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
        <h1 className="text-[28px] font-semibold">We couldn&apos;t find that profile</h1>
        <p className="mt-2 max-w-md text-[15px] text-ink-soft">The user may not exist any more, or the link is wrong.</p>
        <Link href="/" className="btn-primary mt-7">Back to home</Link>
      </main>
    );
  }

  if (error) {
    return (
      <main className="page-narrow flex min-h-[50vh] flex-col items-center justify-center py-16 text-center" role="alert">
        <p className="text-ink-soft">{error}</p>
        <button onClick={() => setAttempt((a) => a + 1)} className="btn-outline mt-4">Try again</button>
      </main>
    );
  }

  if (!profile) return <Skeleton />;

  const p = profile;
  const first = p.name.split(" ")[0];
  const joined = parseServerDate(p.joined_at).getFullYear();
  const languages = p.languages.split(",").map((s) => s.trim()).filter(Boolean);
  const own = user?.id === p.id;
  const s = p.stats;

  return (
    <main className="page-narrow py-10">
      <div className="grid gap-10 md:grid-cols-[340px_minmax(0,1fr)] md:gap-14">
        {/* ---- left: identity card */}
        <aside>
          <div className="rounded-3xl border border-line bg-white p-6 shadow-card">
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.avatar_url} alt={`${p.name}'s photo`} className="h-28 w-28 rounded-full bg-wash object-cover" />
                {p.is_superhost && (
                  <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white shadow" title="Superhost">
                    <ShieldCheck size={17} aria-hidden="true" />
                    <span className="sr-only">Superhost</span>
                  </span>
                )}
              </div>
              <h1 className="mt-4 text-[26px] font-semibold leading-tight">{p.name}</h1>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
                {p.is_superhost && <span className="chip !border-brand !py-1 text-brand-dark">Superhost</span>}
                {p.is_host && !p.is_superhost && <span className="chip !py-1">Host</span>}
              </div>
            </div>

            <dl className="mt-6 space-y-3 border-t border-line pt-5 text-sm">
              <div className="flex items-center gap-3"><Calendar size={16} className="shrink-0 text-ink-soft" /><dt className="sr-only">Joined</dt><dd>Joined in {joined}</dd></div>
              <div className="flex items-center gap-3">
                <BadgeCheck size={16} className={`shrink-0 ${p.email_verified ? "text-green-600" : "text-ink-soft"}`} />
                <dt className="sr-only">Email</dt>
                <dd>{p.email_verified ? "Email address verified" : "Email not verified yet"}</dd>
              </div>
              {languages.length > 0 && (
                <div className="flex items-start gap-3"><Globe size={16} className="mt-0.5 shrink-0 text-ink-soft" /><dt className="sr-only">Languages</dt><dd>Speaks {languages.join(", ")}</dd></div>
              )}
            </dl>

            {own && <Link href="/account-settings" className="btn-outline mt-6 w-full">Edit profile</Link>}
          </div>
        </aside>

        {/* ---- right: details */}
        <div className="min-w-0">
          <h2 className="text-[28px] font-semibold tracking-tight">About {first}</h2>
          {p.bio ? (
            <p className="mt-3 max-w-2xl whitespace-pre-line text-[15px] leading-relaxed">{p.bio}</p>
          ) : (
            <p className="mt-3 text-[15px] text-ink-soft">{first} hasn&apos;t written a bio yet.</p>
          )}

          <div className={`mt-8 grid grid-cols-2 divide-x divide-y divide-line overflow-hidden rounded-2xl border border-line sm:divide-y-0 ${p.is_host ? "sm:grid-cols-5" : "sm:grid-cols-2"}`} role="group" aria-label="Stats">
            {p.is_host && <Stat value={String(s.listing_count)} label={s.listing_count === 1 ? "Listing" : "Listings"} />}
            <Stat value={String(s.reviews_received)} label={s.reviews_received === 1 ? "Review" : "Reviews"} />
            {p.is_host && <Stat value={s.rating != null ? s.rating.toFixed(2) : "–"} label="Rating" />}
            {p.is_host && <Stat value={s.response_rate != null ? `${Math.round(s.response_rate * 100)}%` : "–"} label="Response rate" />}
            <Stat value={String(s.trips_completed)} label={s.trips_completed === 1 ? "Trip completed" : "Trips completed"} />
          </div>

          {/* ---- listings */}
          {p.listings.length > 0 && (
            <section className="mt-12" aria-labelledby="profile-listings">
              <h2 id="profile-listings" className="flex items-center gap-2 text-[22px] font-semibold"><Home size={20} /> {first}&apos;s listings</h2>
              <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
                {p.listings.map((l) => <ListingCard key={l.id} listing={l} />)}
              </div>
            </section>
          )}

          {/* ---- reviews written by hosts about this person as a guest */}
          <section className="mt-12" aria-labelledby="profile-reviews">
            <h2 id="profile-reviews" className="flex items-center gap-2 text-[22px] font-semibold"><MessageSquareText size={20} /> Reviews from hosts</h2>
            {p.reviews_as_guest.length === 0 ? (
              <p className="mt-3 text-[15px] text-ink-soft">No reviews from hosts yet.</p>
            ) : (
              <ul className="mt-5 grid gap-5 sm:grid-cols-2">
                {p.reviews_as_guest.map((r) => (
                  <li key={r.id} className="rounded-2xl border border-line p-5">
                    <p className="whitespace-pre-line text-[15px] leading-relaxed">{r.comment || "No written comment."}</p>
                    <div className="mt-4 flex items-center gap-3">
                      <Link href={`/users/${r.user.id}`} className="shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={r.user.avatar_url} alt="" className="h-10 w-10 rounded-full bg-wash object-cover" />
                      </Link>
                      <div className="min-w-0 text-sm">
                        <Link href={`/users/${r.user.id}`} className="block truncate font-semibold hover:underline">{r.user.name}</Link>
                        <span className="flex items-center gap-1 text-xs text-ink-soft">
                          <Star size={11} className="fill-ink text-ink" aria-hidden="true" /> {r.rating}
                          <span aria-hidden="true">·</span> {timeAgo(r.created_at)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
