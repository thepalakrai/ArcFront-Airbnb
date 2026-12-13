"use client";

import { CalendarDays, Eye, ImageOff, Pause, Pencil, Play, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { inr } from "@/lib/format";
import type { ListingCardData } from "@/lib/types";
import { ConfirmDialog, StatusChip } from "./shared";
import SafeImage from "@/components/SafeImage";

type Pending = { kind: "pause" | "delete"; listing: ListingCardData } | null;

export default function ListingsPanel({
  listings, onChanged,
}: {
  listings: ListingCardData[] | null;
  onChanged: () => void;
}) {
  const { toast } = useApp();
  const [pending, setPending] = useState<Pending>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  if (listings === null) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-72 rounded-2xl" />)}
      </div>
    );
  }
  if (listings.length === 0) {
    return (
      <div className="rounded-2xl border border-line p-10 text-center">
        <h2 className="text-xl font-semibold">You have no listings yet</h2>
        <p className="mt-1 text-ink-soft">It only takes a few minutes to list your place.</p>
        <Link href="/host/new" className="btn-dark mt-6"><Plus size={16} className="mr-1.5" /> Create your first listing</Link>
      </div>
    );
  }

  const publish = async (l: ListingCardData) => {
    setBusyId(l.id);
    try {
      await api.setListingStatus(l.id, "published");
      toast("Listing published");
      onChanged();
    } catch (e) {
      toast(errorMessage(e, "Couldn't publish"), "error");
    } finally {
      setBusyId(null);
    }
  };

  const action = "btn-outline flex-1 !px-3 !py-2 !text-xs";
  return (
    <>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {listings.map((l) => {
          const live = l.status === "published";
          return (
            <li key={l.id} className="flex flex-col overflow-hidden rounded-2xl border border-line">
              <Link href={`/listings/${l.id}`} className="relative block aspect-[4/3] bg-wash" aria-label={`View ${l.title}`}>
                {l.image_urls[0] ? (
                  <SafeImage src={l.image_urls[0]} alt="" className={`h-full w-full object-cover ${live ? "" : "opacity-60"}`} />
                ) : (
                  <span className="flex h-full items-center justify-center text-ink-soft"><ImageOff size={28} aria-hidden /></span>
                )}
                <span className="absolute left-3 top-3"><StatusChip tone={live ? "green" : "amber"}>{live ? "Published" : "Unlisted"}</StatusChip></span>
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="truncate font-semibold" title={l.title}>{l.title}</h3>
                  {l.rating !== null && (
                    <span className="flex shrink-0 items-center gap-1 text-sm"><Star size={12} className="fill-ink" aria-hidden />{l.rating.toFixed(2)}</span>
                  )}
                </div>
                <p className="text-sm text-ink-soft">{l.city} · {inr(l.price_per_night)} / night</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link href={`/host/${l.id}/edit`} className={action}><Pencil size={13} className="mr-1.5" /> Edit</Link>
                  <Link href={`/host/${l.id}/calendar`} className={action}><CalendarDays size={13} className="mr-1.5" /> Calendar</Link>
                  <Link href={`/listings/${l.id}`} className={action}><Eye size={13} className="mr-1.5" /> View</Link>
                  {live ? (
                    <button className={action} disabled={busyId === l.id} onClick={() => setPending({ kind: "pause", listing: l })}>
                      <Pause size={13} className="mr-1.5" /> Pause
                    </button>
                  ) : (
                    <button className={action} disabled={busyId === l.id} onClick={() => publish(l)}>
                      <Play size={13} className="mr-1.5" /> Publish
                    </button>
                  )}
                </div>
                <button
                  className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-brand-dark hover:bg-wash"
                  onClick={() => setPending({ kind: "delete", listing: l })}
                  aria-label={`Delete ${l.title}`}
                >
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={pending?.kind === "pause"}
        title="Pause this listing?"
        confirmLabel="Pause listing"
        onClose={() => setPending(null)}
        onConfirm={async () => {
          if (!pending) return;
          await api.setListingStatus(pending.listing.id, "unlisted");
          toast("Listing paused. Guests can't find or book it until you publish it again.", "info");
          onChanged();
        }}
      >
        <p>
          &ldquo;{pending?.listing.title}&rdquo; will disappear from search and guests won&apos;t be able to book it.
          Existing bookings are not affected. You can publish it again at any time.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={pending?.kind === "delete"}
        title="Delete this listing?"
        confirmLabel="Delete listing"
        danger
        onClose={() => setPending(null)}
        onConfirm={async () => {
          if (!pending) return;
          await api.deleteListing(pending.listing.id);
          toast("Listing deleted", "info");
          onChanged();
        }}
      >
        <p>
          &ldquo;{pending?.listing.title}&rdquo; and its photos and calendar will be permanently deleted. This can&apos;t be undone.
          Listings that have ever had a booking can&apos;t be deleted (guests keep their trips and reviews) - pause them instead.
        </p>
      </ConfirmDialog>
    </>
  );
}
