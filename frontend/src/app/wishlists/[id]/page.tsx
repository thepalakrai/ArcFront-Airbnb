"use client";

import { ArrowLeft, Check, Copy, Pencil, Share2, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import ListingGrid from "@/components/ListingGrid";
import Modal from "@/components/Modal";
import { useApp } from "@/context/AppContext";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { ListingCardData, WishlistDetail } from "@/lib/types";

export default function WishlistDetailPage() {
  const t = useT();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { user, ready, openLogin, toast, setWished } = useApp();

  const [wl, setWl] = useState<WishlistDetail | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const linkRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    if (!Number.isFinite(id)) { setError({ status: 404, message: "Wishlist not found" }); return; }
    setError(null);
    api.wishlistDetail(id)
      .then(setWl)
      .catch((e) => setError({ status: e instanceof ApiError ? e.status : 0, message: errorMessage(e) }));
  }, [id]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  // hearts: a listing stays "wished" if any other list still has it
  const syncHearts = async (ids: number[]) => {
    try {
      const saved = new Set((await api.wishlist()).map((l) => l.id));
      ids.forEach((i) => setWished(i, saved.has(i)));
    } catch { /* hearts will resync on next load */ }
  };

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!wl || !n || busy) return;
    if (n === wl.name) { setEditing(false); return; }
    setBusy(true);
    try {
      const r = await api.renameWishlist(wl.id, n);
      setWl({ ...wl, name: r.name });
      setEditing(false);
      toast("Wishlist renamed");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const setShared = async (shared: boolean) => {
    if (!wl || busy) return;
    setBusy(true);
    try {
      const r = await api.shareWishlist(wl.id, shared);
      setWl({ ...wl, shared: r.shared, share_token: r.share_token });
      toast(shared ? "Sharing turned on" : "Sharing turned off", "info");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const shareUrl = wl?.shared && wl.share_token ? `${typeof window !== "undefined" ? window.location.origin : ""}/wishlists/shared/${wl.share_token}` : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      linkRef.current?.select();
      document.execCommand?.("copy");
    }
    setCopied(true);
    toast("Link copied", "info");
    setTimeout(() => setCopied(false), 2000);
  };

  const removeItem = async (l: ListingCardData) => {
    if (!wl) return;
    try {
      await api.removeFromWishlist(wl.id, l.id);
      setWl((w) => (w ? { ...w, items: w.items.filter((x) => x.id !== l.id) } : w));
      toast(`Removed from ${wl.name}`, "info");
      syncHearts([l.id]);
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  };

  const remove = async () => {
    if (!wl || busy) return;
    setBusy(true);
    try {
      const ids = wl.items.map((i) => i.id);
      await api.deleteWishlist(wl.id);
      toast(`Deleted “${wl.name}”`, "info");
      await syncHearts(ids);
      router.push("/wishlists");
    } catch (err) {
      toast(errorMessage(err), "error");
      setBusy(false);
      setDeleteOpen(false);
    }
  };

  if (!ready) return <main className="page-x pb-20 pt-10"><div className="skeleton h-64 rounded-xl" /></main>;

  if (!user) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-[32px] font-semibold">{t("nav.wishlists", "Wishlists")}</h1>
        <p className="mt-2 text-ink-soft">{t("wishlists.login", "Log in to see the places you've saved.")}</p>
        <button className="btn-dark mt-6" onClick={openLogin}>{t("nav.login", "Log in")}</button>
      </main>
    );
  }

  if (error) {
    return (
      <main className="page-narrow py-24 text-center" role="alert">
        <h1 className="text-[28px] font-semibold">{error.status === 404 ? "Wishlist not found" : "Couldn't load this wishlist"}</h1>
        <p className="mt-2 text-ink-soft">{error.message}</p>
        <div className="mt-6 flex justify-center gap-3">
          {error.status !== 404 && <button className="btn-dark" onClick={load}>{t("common.retry", "Try again")}</button>}
          <Link href="/wishlists" className="btn-outline !px-6 !py-3 !text-base">All wishlists</Link>
        </div>
      </main>
    );
  }

  if (!wl) {
    return (
      <main className="page-x pb-20 pt-10" aria-busy>
        <div className="skeleton mb-8 h-10 w-64 rounded" />
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton aspect-square rounded-2xl" />)}
        </div>
      </main>
    );
  }

  return (
    <main className="page-x pb-20 pt-8">
      <Link href="/wishlists" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
        <ArrowLeft size={15} /> {t("nav.wishlists", "Wishlists")}
      </Link>

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        {editing ? (
          <form onSubmit={saveName} className="flex min-w-0 flex-1 items-center gap-2" onKeyDown={(e) => e.key === "Escape" && setEditing(false)}>
            <label htmlFor="rename" className="sr-only">Wishlist name</label>
            <input id="rename" className="input max-w-md !text-xl font-semibold" autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            <button type="submit" aria-label="Save name" disabled={busy || !name.trim()} className="rounded-full p-2.5 hover:bg-wash disabled:opacity-50"><Check size={18} /></button>
            <button type="button" aria-label="Cancel rename" onClick={() => setEditing(false)} className="rounded-full p-2.5 hover:bg-wash"><X size={18} /></button>
          </form>
        ) : (
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-[32px] font-semibold">{wl.name}</h1>
            <button aria-label="Rename wishlist" onClick={() => { setName(wl.name); setEditing(true); }} className="rounded-full p-2 hover:bg-wash">
              <Pencil size={16} />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button className="btn-outline" onClick={() => setShareOpen(true)}>
            <Share2 size={15} className="mr-1.5" /> {t("wishlists.share", "Share")}{wl.shared ? ` · ${t("wishlists.on", "on")}` : ""}
          </button>
          <button className="btn-outline" onClick={() => setDeleteOpen(true)} aria-label="Delete wishlist">
            <Trash2 size={15} className="mr-1.5" /> {t("wishlists.delete", "Delete")}
          </button>
        </div>
      </div>

      <ListingGrid
        items={wl.items} showSave
        renderFooter={(l) => (
          <button onClick={() => removeItem(l)} className="mt-2 text-sm font-semibold underline">{t("wishlists.remove", "Remove")}</button>
        )}
        empty={
          <div className="rounded-2xl border border-line p-10 text-center">
            <h2 className="text-xl font-semibold">{t("wishlists.empty", "Nothing saved here yet")}</h2>
            <p className="mt-2 text-ink-soft">{t("wishlists.empty.sub", "Tap the heart or “+ List” on any stay to add it.")}</p>
            <Link href="/" className="btn-dark mt-6">{t("wishlists.explore", "Start exploring")}</Link>
          </div>
        }
      />

      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title={t("wishlists.share", "Share")} size="sm">
        <label className="flex cursor-pointer items-center justify-between gap-6">
          <span>
            <span className="block font-semibold">{t("wishlists.sharetoggle", "Anyone with the link can view")}</span>
            <span className="block text-sm text-ink-soft">{t("wishlists.sharehint", "They can browse this list without logging in. They can't change it.")}</span>
          </span>
          <input
            type="checkbox" role="switch" className="peer sr-only" checked={wl.shared} disabled={busy}
            onChange={(e) => setShared(e.target.checked)}
          />
          <span
            aria-hidden
            className="relative h-8 w-12 shrink-0 rounded-full bg-line transition peer-checked:bg-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ink peer-focus-visible:ring-offset-2 after:absolute after:left-1 after:top-1 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4"
          />
        </label>
        {shareUrl && (
          <div className="mt-5">
            <label htmlFor="share-link" className="mb-1 block text-sm font-semibold">{t("wishlists.link", "Link")}</label>
            <div className="flex gap-2">
              <input id="share-link" ref={linkRef} readOnly className="input" value={shareUrl} onFocus={(e) => e.target.select()} />
              <button className="btn-dark !px-4" onClick={copy} aria-label="Copy link">
                {copied ? <Check size={18} /> : <Copy size={18} />}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={deleteOpen} onClose={() => !busy && setDeleteOpen(false)} title={t("wishlists.deletetitle", "Delete wishlist?")} size="sm"
        footer={
          <div className="flex items-center justify-between">
            <button className="text-base font-semibold underline" onClick={() => setDeleteOpen(false)} disabled={busy}>{t("common.cancel", "Cancel")}</button>
            <button className="btn-dark" onClick={remove} disabled={busy}>{t("wishlists.delete", "Delete")}</button>
          </div>
        }
      >
        <p>
          “{wl.name}” and its {wl.items.length} saved {wl.items.length === 1 ? "place" : "places"} will be removed from your wishlists.
          {wl.shared && " Its shared link will stop working."} This can&apos;t be undone.
        </p>
      </Modal>
    </main>
  );
}
