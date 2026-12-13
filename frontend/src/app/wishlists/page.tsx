"use client";

import { Heart, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { WishlistSummary } from "@/lib/types";
import SafeImage from "@/components/SafeImage";

export default function WishlistsPage() {
  const t = useT();
  const router = useRouter();
  const { user, ready, openLogin, toast } = useApp();
  const [lists, setLists] = useState<WishlistSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError(null);
    api.wishlists().then(setLists).catch((e) => { setError(errorMessage(e)); setLists([]); });
  }, []);

  useEffect(() => {
    if (!user) { setLists(null); return; }
    load();
  }, [user, load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    try {
      const wl = await api.createWishlist(n);
      toast(`Created “${wl.name}”`);
      setCreating(false);
      setName("");
      router.push(`/wishlists/${wl.id}`);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  if (!ready) {
    return <main className="page-x pb-20 pt-10"><div className="skeleton h-64 rounded-xl" /></main>;
  }

  if (!user) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-[32px] font-semibold">{t("nav.wishlists", "Wishlists")}</h1>
        <p className="mt-2 text-ink-soft">{t("wishlists.login", "Log in to see the places you've saved.")}</p>
        <button className="btn-dark mt-6" onClick={openLogin}>{t("nav.login", "Log in")}</button>
      </main>
    );
  }

  return (
    <main className="page-x pb-20 pt-10">
      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-[32px] font-semibold">{t("nav.wishlists", "Wishlists")}</h1>
        {lists && lists.length > 0 && (
          <button className="btn-outline" onClick={() => setCreating(true)}>
            <Plus size={16} className="mr-1.5" /> {t("wishlists.create", "Create wishlist")}
          </button>
        )}
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-line p-4 text-sm" role="alert">
          {error} <button className="ml-2 font-semibold underline" onClick={load}>{t("common.retry", "Try again")}</button>
        </div>
      )}

      {lists === null ? (
        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy>
          {[0, 1, 2, 3].map((i) => (
            <div key={i}>
              <div className="skeleton aspect-square rounded-2xl" />
              <div className="skeleton mt-3 h-4 w-2/3 rounded" />
              <div className="skeleton mt-2 h-3.5 w-1/3 rounded" />
            </div>
          ))}
        </div>
      ) : lists.length === 0 && !error ? (
        <div className="rounded-2xl border border-line p-10 text-center">
          <Heart size={32} className="mx-auto mb-3 text-ink-soft" />
          <h2 className="text-xl font-semibold">{t("wishlists.first", "Create your first wishlist")}</h2>
          <p className="mt-2 text-ink-soft">{t("wishlists.first.sub", "As you search, tap the heart icon to save your favourite places, or start a list of your own.")}</p>
          <div className="mt-6 flex justify-center gap-3">
            <button className="btn-dark" onClick={() => setCreating(true)}>{t("wishlists.create", "Create wishlist")}</button>
            <Link href="/" className="btn-outline !px-6 !py-3 !text-base">{t("wishlists.explore", "Start exploring")}</Link>
          </div>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {lists.map((l) => (
            <li key={l.id}>
              <Link href={`/wishlists/${l.id}`} className="group block rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                <div className="relative aspect-square overflow-hidden rounded-2xl border border-line bg-wash">
                  {l.cover_image ? (
                    <SafeImage src={l.cover_image} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" loading="lazy" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-ink-soft"><Heart size={40} strokeWidth={1.2} /></div>
                  )}
                  {l.shared && (
                    <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold leading-none shadow-sm">
                      <Users size={11} /> {t("wishlists.shared", "Shared")}
                    </span>
                  )}
                </div>
                <h2 className="mt-3 truncate text-base font-semibold">{l.name}</h2>
                <p className="text-sm text-ink-soft">{l.count} {t("wishlists.saved", "saved")}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={creating} onClose={() => setCreating(false)} title={t("wishlists.create", "Create wishlist")} size="sm"
        footer={
          <div className="flex items-center justify-between">
            <button type="button" className="text-base font-semibold underline" onClick={() => setCreating(false)}>{t("common.cancel", "Cancel")}</button>
            <button type="submit" form="create-wishlist" className="btn-dark" disabled={!name.trim() || busy}>{t("save.create", "Create")}</button>
          </div>
        }
      >
        <form id="create-wishlist" onSubmit={create}>
          <label htmlFor="wl-name" className="mb-1 block text-sm font-semibold">{t("save.name", "Name")}</label>
          <input id="wl-name" className="input" autoFocus maxLength={60} required value={name} onChange={(e) => setName(e.target.value)} placeholder={t("save.nameph", "e.g. Goa trip")} />
          <div className="mt-1 text-right text-xs text-ink-soft">{name.length}/60</div>
        </form>
      </Modal>
    </main>
  );
}
