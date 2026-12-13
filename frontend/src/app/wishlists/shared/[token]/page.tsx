"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import ListingGrid from "@/components/ListingGrid";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { WishlistDetail } from "@/lib/types";

/** Public, read-only view of a shared wishlist. No login needed. */
export default function SharedWishlistPage() {
  const t = useT();
  const { token } = useParams<{ token: string }>();
  const [wl, setWl] = useState<WishlistDetail | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);

  const load = useCallback(() => {
    setError(null);
    api.sharedWishlist(token)
      .then(setWl)
      .catch((e) => setError({ status: e instanceof ApiError ? e.status : 0, message: errorMessage(e) }));
  }, [token]);

  useEffect(load, [load]);

  // hearts are per-viewer: refetch when they log in / out
  useEffect(() => {
    window.addEventListener("stayly:user-changed", load);
    return () => window.removeEventListener("stayly:user-changed", load);
  }, [load]);

  if (error) {
    const missing = error.status === 404;
    return (
      <main className="page-narrow py-24 text-center" role="alert">
        <h1 className="text-[28px] font-semibold">
          {missing ? t("shared.404", "This wishlist isn't available") : t("shared.error", "Couldn't load this wishlist")}
        </h1>
        <p className="mt-2 text-ink-soft">
          {missing ? t("shared.404.sub", "The link may be wrong, or the owner stopped sharing it.") : error.message}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {!missing && <button className="btn-dark" onClick={load}>{t("common.retry", "Try again")}</button>}
          <Link href="/" className="btn-outline !px-6 !py-3 !text-base">{t("wishlists.explore", "Start exploring")}</Link>
        </div>
      </main>
    );
  }

  if (!wl) {
    return (
      <main className="page-x pb-20 pt-10" aria-busy>
        <div className="skeleton mb-2 h-4 w-48 rounded" />
        <div className="skeleton mb-8 h-10 w-72 rounded" />
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton aspect-square rounded-2xl" />)}
        </div>
      </main>
    );
  }

  return (
    <main className="page-x pb-20 pt-10">
      <p className="text-sm text-ink-soft">
        {t("shared.by", "{name} shared this list", { name: wl.owner_name ?? "Someone" })}
      </p>
      <h1 className="mb-8 mt-1 text-[32px] font-semibold">{wl.name}</h1>
      <ListingGrid
        items={wl.items}
        empty={
          <div className="rounded-2xl border border-line p-10 text-center">
            <h2 className="text-xl font-semibold">{t("shared.empty", "This list is empty")}</h2>
            <Link href="/" className="btn-dark mt-6">{t("wishlists.explore", "Start exploring")}</Link>
          </div>
        }
      />
    </main>
  );
}
