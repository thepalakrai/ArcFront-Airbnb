"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ListingCard from "@/components/ListingCard";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import type { ListingCardData } from "@/lib/types";

export default function WishlistsPage() {
  const { user, ready, openLogin, wishlist } = useApp();
  const [items, setItems] = useState<ListingCardData[] | null>(null);

  useEffect(() => {
    if (!user) { setItems(null); return; }
    api.wishlist().then(setItems).catch(() => setItems([]));
    // reload when a heart is toggled here
  }, [user, wishlist.size]);

  if (ready && !user) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-[32px] font-semibold">Wishlists</h1>
        <p className="mt-2 text-ink-soft">Log in to see the places you&apos;ve saved.</p>
        <button className="btn-dark mt-6" onClick={openLogin}>Log in</button>
      </main>
    );
  }

  return (
    <main className="page-x pb-20 pt-10">
      <h1 className="mb-8 text-[32px] font-semibold">Wishlists</h1>
      {items === null ? (
        <div className="skeleton h-64 rounded-xl" />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-line p-10 text-center">
          <h2 className="text-xl font-semibold">Create your first wishlist</h2>
          <p className="mt-2 text-ink-soft">As you search, tap the heart icon to save your favourite places.</p>
          <Link href="/" className="btn-dark mt-6">Start exploring</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.filter((i) => wishlist.has(i.id)).map((l) => <ListingCard key={l.id} listing={l} />)}
        </div>
      )}
    </main>
  );
}
