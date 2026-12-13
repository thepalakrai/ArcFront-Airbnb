"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import BookingsPanel from "@/components/host/BookingsPanel";
import EarningsPanel from "@/components/host/EarningsPanel";
import HostReviewModal, { type HostReviewTarget } from "@/components/host/HostReviewModal";
import HostReviewsPanel from "@/components/host/HostReviewsPanel";
import ListingsPanel from "@/components/host/ListingsPanel";
import { HostGate } from "@/components/host/shared";
import SuperhostCard from "@/components/host/SuperhostCard";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { inr, longDate } from "@/lib/format";
import type { Booking, HostStats, ListingCardData, PendingReview, SuperhostStatus } from "@/lib/types";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "listings", label: "Listings" },
  { id: "bookings", label: "Bookings" },
  { id: "earnings", label: "Earnings" },
  { id: "reviews", label: "Reviews" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const fromHash = (): TabId => {
  const h = typeof window === "undefined" ? "" : window.location.hash.replace("#", "");
  return TABS.some((t) => t.id === h) ? (h as TabId) : "overview";
};

function Dashboard() {
  const { user } = useApp();
  const [tab, setTabState] = useState<TabId>("overview");
  const [stats, setStats] = useState<HostStats | null>(null);
  const [listings, setListings] = useState<ListingCardData[] | null>(null);
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [superhost, setSuperhost] = useState<SuperhostStatus | null>(null);
  const [pending, setPending] = useState<PendingReview[]>([]);
  const [reviewTarget, setReviewTarget] = useState<HostReviewTarget | null>(null);

  useEffect(() => {
    setTabState(fromHash());
    const onHash = () => setTabState(fromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const setTab = (t: TabId) => {
    setTabState(t);
    window.history.replaceState(null, "", t === "overview" ? window.location.pathname : `#${t}`);
  };

  const load = useCallback(() => {
    api.hostStats().then(setStats).catch(() => undefined);
    api.hostListings().then(setListings).catch(() => setListings([]));
    api.hostBookings().then(setBookings).catch(() => setBookings([]));
    api.superhost().then(setSuperhost).catch(() => undefined);
    api.pendingReviews().then((p) => setPending(p.filter((x) => x.role === "host"))).catch(() => undefined);
  }, []);
  useEffect(load, [load]);

  const onReviewed = (bookingId: number) => {
    setBookings((prev) => prev?.map((b) => (b.id === bookingId ? { ...b, has_host_review: true } : b)) ?? prev);
    setPending((prev) => prev.filter((p) => p.booking_id !== bookingId));
  };

  const tile = "rounded-2xl border border-line p-5";
  const tiles: [string, string | undefined][] = [
    ["Listings", stats?.total_listings.toString()],
    ["Total bookings", stats?.total_bookings.toString()],
    ["Upcoming bookings", stats?.upcoming_bookings.toString()],
    ["Total earnings", stats ? inr(stats.total_earnings) : undefined],
  ];

  return (
    <main className="page-x pb-20 pt-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[32px] font-semibold">Welcome back, {user?.name.split(" ")[0]}</h1>
        <Link href="/host/new" className="btn-dark"><Plus size={16} className="mr-1.5" /> Create listing</Link>
      </div>

      <div className="mb-8 flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="tablist" aria-label="Host dashboard sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="host-panel"
            onClick={() => setTab(t.id)}
            className={`chip shrink-0 ${tab === t.id ? "chip-active" : ""}`}
          >
            {t.label}
            {t.id === "bookings" && pending.length > 0 && <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-brand align-middle" aria-label={`${pending.length} reviews to write`} />}
          </button>
        ))}
      </div>

      <div id="host-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "overview" && (
          <div className="space-y-8">
            {pending.length > 0 && (
              <section aria-labelledby="pending-h" className="rounded-2xl border border-brand/40 bg-brand/10 p-5">
                <h2 id="pending-h" className="font-semibold">
                  {pending.length === 1 ? "1 guest" : `${pending.length} guests`} to review
                </h2>
                <p className="mt-1 text-sm text-ink-soft">Reviews are double-blind: your guest only sees yours once they&apos;ve written theirs, or the window closes.</p>
                <ul className="mt-3 space-y-2">
                  {pending.slice(0, 3).map((p) => (
                    <li key={p.booking_id} className="flex flex-wrap items-center justify-between gap-3 text-sm">
                      <span><span className="font-semibold">{p.other_party_name}</span> · {p.listing_title} · review by {longDate(p.deadline)}</span>
                      <button
                        className="btn-outline !px-3 !py-1.5 !text-xs"
                        onClick={() => setReviewTarget({ bookingId: p.booking_id, guestName: p.other_party_name, listingTitle: p.listing_title, deadline: longDate(p.deadline) })}
                      >
                        Review guest
                      </button>
                    </li>
                  ))}
                </ul>
                {pending.length > 3 && <button className="mt-3 text-sm font-semibold underline" onClick={() => setTab("bookings")}>See all in Bookings</button>}
              </section>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {tiles.map(([label, value]) => (
                <div key={label} className={tile}>
                  <div className="text-sm text-ink-soft">{label}</div>
                  {value === undefined ? <div className="skeleton mt-2 h-9 w-24 rounded-lg" /> : <div className="mt-1 text-3xl font-semibold">{value}</div>}
                </div>
              ))}
            </div>

            <SuperhostCard status={superhost} />
          </div>
        )}

        {tab === "listings" && <ListingsPanel listings={listings} onChanged={load} />}
        {tab === "bookings" && <BookingsPanel bookings={bookings} onReviewed={onReviewed} />}
        {tab === "earnings" && <EarningsPanel />}
        {tab === "reviews" && <HostReviewsPanel />}
      </div>

      <HostReviewModal target={reviewTarget} onClose={() => setReviewTarget(null)} onDone={onReviewed} />
    </main>
  );
}

export default function HostDashboardPage() {
  return <HostGate title="Stayly your home"><Dashboard /></HostGate>;
}
