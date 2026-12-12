"use client";

import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { inr, shortRange } from "@/lib/format";
import type { Booking, HostStats, ListingCardData } from "@/lib/types";

export default function HostDashboard() {
  const { user, ready, openLogin, toast } = useApp();
  const [stats, setStats] = useState<HostStats | null>(null);
  const [listings, setListings] = useState<ListingCardData[] | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [tab, setTab] = useState<"listings" | "bookings">("listings");

  const load = useCallback(() => {
    if (!user?.is_host) return;
    api.hostStats().then(setStats).catch(() => undefined);
    api.hostListings().then(setListings).catch(() => setListings([]));
    api.hostBookings().then(setBookings).catch(() => setBookings([]));
  }, [user]);
  useEffect(load, [load]);

  const remove = async (l: ListingCardData) => {
    if (!window.confirm(`Delete "${l.title}"? This can't be undone.`)) return;
    try { await api.deleteListing(l.id); toast("Listing deleted", "info"); load(); }
    catch (e) { toast(e instanceof Error ? e.message : "Couldn't delete", "error"); }
  };

  if (ready && !user) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-[32px] font-semibold">Stayly your home</h1>
        <p className="mx-auto mt-2 max-w-md text-ink-soft">Log in with a host account to create and manage listings.</p>
        <button className="btn-dark mt-6" onClick={openLogin}>Log in</button>
      </main>
    );
  }
  if (user && !user.is_host) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-[32px] font-semibold">Hosting is for host accounts</h1>
        <p className="mx-auto mt-2 max-w-md text-ink-soft">You&apos;re signed in as a guest. Switch to a host account (e.g. Aarav Mehta) to manage listings.</p>
        <button className="btn-dark mt-6" onClick={openLogin}>Switch account</button>
      </main>
    );
  }

  const tile = "rounded-2xl border border-line p-5";
  return (
    <main className="page-x pb-20 pt-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[32px] font-semibold">Welcome back, {user?.name.split(" ")[0]}</h1>
        <Link href="/host/new" className="btn-dark"><Plus size={16} className="mr-1.5" /> Create listing</Link>
      </div>

      {stats && (
        <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className={tile}><div className="text-sm text-ink-soft">Listings</div><div className="mt-1 text-3xl font-semibold">{stats.total_listings}</div></div>
          <div className={tile}><div className="text-sm text-ink-soft">Total bookings</div><div className="mt-1 text-3xl font-semibold">{stats.total_bookings}</div></div>
          <div className={tile}><div className="text-sm text-ink-soft">Upcoming</div><div className="mt-1 text-3xl font-semibold">{stats.upcoming_bookings}</div></div>
          <div className={tile}><div className="text-sm text-ink-soft">Earnings</div><div className="mt-1 text-3xl font-semibold">{inr(stats.total_earnings)}</div></div>
        </div>
      )}

      <div className="mb-6 flex gap-2" role="tablist">
        {(["listings", "bookings"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`chip capitalize ${tab === t ? "chip-active" : ""}`}>{t}</button>
        ))}
      </div>

      {tab === "listings" && (
        listings === null ? <div className="skeleton h-48 rounded-xl" /> :
        listings.length === 0 ? (
          <div className="rounded-2xl border border-line p-10 text-center"><h2 className="text-xl font-semibold">You have no listings yet</h2><Link href="/host/new" className="btn-dark mt-6">Create your first listing</Link></div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {listings.map((l) => (
              <div key={l.id} className="overflow-hidden rounded-2xl border border-line">
                <Link href={`/listings/${l.id}`} className="block aspect-[4/3] bg-wash">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={l.image_urls[0]} alt="" className="h-full w-full object-cover" />
                </Link>
                <div className="p-4">
                  <div className="flex justify-between gap-2"><h3 className="truncate font-semibold">{l.title}</h3>{l.rating && <span className="flex items-center gap-1 text-sm"><Star size={12} className="fill-ink" />{l.rating.toFixed(2)}</span>}</div>
                  <p className="text-sm text-ink-soft">{l.city} · {inr(l.price_per_night)} / night</p>
                  <div className="mt-4 flex gap-2">
                    <Link href={`/host/${l.id}/edit`} className="btn-outline flex-1 !py-2"><Pencil size={14} className="mr-1.5" /> Edit</Link>
                    <button onClick={() => remove(l)} className="btn-outline !py-2" aria-label={`Delete ${l.title}`}><Trash2 size={14} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === "bookings" && (
        bookings.length === 0 ? <p className="text-ink-soft">No bookings on your listings yet.</p> : (
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-wash text-ink-soft"><tr><th className="p-4">Guest</th><th className="p-4">Listing</th><th className="p-4">Dates</th><th className="p-4">Guests</th><th className="p-4">Payout</th><th className="p-4">Status</th></tr></thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id} className="border-t border-line">
                    <td className="p-4 font-medium">{b.guest_name}</td>
                    <td className="p-4">{b.listing.title}</td>
                    <td className="p-4">{shortRange(b.check_in, b.check_out)}</td>
                    <td className="p-4">{b.guests}</td>
                    <td className="p-4">{inr(b.subtotal + b.cleaning_fee)}</td>
                    <td className="p-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${b.status === "confirmed" ? "bg-green-100 text-green-800" : "bg-brand/10 text-brand-dark"}`}>{b.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </main>
  );
}
