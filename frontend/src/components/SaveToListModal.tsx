"use client";

import { Check, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { WishlistSummary } from "@/lib/types";
import Modal from "./Modal";
import SafeImage from "@/components/SafeImage";

/** "Save to wishlist" picker. Open it with `openSave(listingId)` from the app context. */
export default function SaveToListModal() {
  const t = useT();
  const { saveListingId, closeSave, setWished, toast } = useApp();
  const [lists, setLists] = useState<WishlistSummary[] | null>(null);
  const [busy, setBusy] = useState<number | "new" | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);

  const listingId = saveListingId;

  // after any change, re-read the lists: a listing is "wished" if it is in ANY of them
  const refresh = useCallback(async (id: number) => {
    const next = await api.wishlists(id);
    setLists(next);
    setWished(id, next.some((l) => l.has_listing));
  }, [setWished]);

  useEffect(() => {
    if (listingId === null) return;
    let live = true;
    setLists(null); setCreating(false); setName(""); setBusy(null);
    api.wishlists(listingId)
      .then((r) => live && setLists(r))
      .catch((e) => { if (live) { toast(errorMessage(e), "error"); closeSave(); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId]);

  useEffect(() => { if (creating) nameRef.current?.focus(); }, [creating]);

  if (listingId === null) return null;

  const toggle = async (l: WishlistSummary) => {
    if (busy !== null) return;
    setBusy(l.id);
    try {
      if (l.has_listing) {
        await api.removeFromWishlist(l.id, listingId);
        toast(`Removed from ${l.name}`, "info");
      } else {
        await api.addToWishlist(l.id, listingId);
        toast(`Saved to ${l.name}`);
      }
      await refresh(listingId);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(null);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n || busy !== null) return;
    setBusy("new");
    try {
      const wl = await api.createWishlist(n);
      await api.addToWishlist(wl.id, listingId);
      toast(`Saved to ${wl.name}`);
      setCreating(false);
      setName("");
      await refresh(listingId);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal open onClose={closeSave} title={t("save.title", "Save to wishlist")} size="sm">
      {lists === null ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-16 rounded-xl" />)}
        </div>
      ) : (
        <ul className="-my-2">
          {lists.map((l) => (
            <li key={l.id}>
              <button
                type="button" onClick={() => toggle(l)} disabled={busy !== null}
                aria-pressed={l.has_listing}
                className="flex w-full items-center gap-4 rounded-xl py-2 text-left transition hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-60"
              >
                <span className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-wash">
                  {l.cover_image && (
                    <SafeImage src={l.cover_image} alt="" className="h-full w-full object-cover" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{l.name}</span>
                  <span className="block text-sm text-ink-soft">{l.count} {t("wishlists.saved", "saved")}</span>
                </span>
                <span
                  aria-hidden
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${l.has_listing ? "border-ink bg-ink text-white" : "border-line"}`}
                >
                  {l.has_listing && <Check size={15} strokeWidth={3} />}
                </span>
              </button>
            </li>
          ))}

          <li className="pt-2">
            {creating ? (
              <form onSubmit={create} className="space-y-3 rounded-xl border border-line p-4">
                <div>
                  <label htmlFor="new-list-name" className="mb-1 block text-sm font-semibold">{t("save.name", "Name")}</label>
                  <input
                    id="new-list-name" ref={nameRef} className="input" value={name} maxLength={60} required
                    onChange={(e) => setName(e.target.value)} placeholder={t("save.nameph", "e.g. Goa trip")}
                  />
                  <div className="mt-1 text-right text-xs text-ink-soft">{name.length}/60</div>
                </div>
                <div className="flex items-center justify-between">
                  <button type="button" className="text-sm font-semibold underline" onClick={() => setCreating(false)}>
                    {t("common.cancel", "Cancel")}
                  </button>
                  <button type="submit" className="btn-dark !px-5 !py-2.5 !text-sm" disabled={!name.trim() || busy !== null}>
                    {busy === "new" ? t("common.loading", "Loading…") : t("save.create", "Create")}
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button" onClick={() => setCreating(true)}
                className="flex w-full items-center gap-4 rounded-xl py-2 text-left transition hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
              >
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-wash"><Plus size={22} /></span>
                <span className="font-semibold">{t("save.new", "Create new list")}</span>
              </button>
            )}
          </li>
        </ul>
      )}
    </Modal>
  );
}
