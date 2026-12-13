"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage, mediaUrl } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import type { ListingCardData } from "@/lib/types";
import { ConfirmButton, Empty, ErrorBox, Pill, RowSkeleton, useDebounced } from "./ui";

export default function ListingsTab() {
  const { toast } = useApp();
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim());
  const [rows, setRows] = useState<ListingCardData[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(() => {
    const my = ++seq.current;
    setError(null);
    api.adminListings(dq || undefined)
      .then((r) => { if (my === seq.current) setRows(r); })
      .catch((e) => { if (my === seq.current) setError(errorMessage(e)); });
  }, [dq]);
  useEffect(load, [load]);

  const setStatus = async (l: ListingCardData, status: "published" | "unlisted") => {
    try {
      const updated = await api.adminSetListingStatus(l.id, status);
      setRows((prev) => prev && prev.map((x) => (x.id === l.id ? updated : x)));
      toast(status === "unlisted" ? "Listing unlisted" : "Listing published");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <div>
      <div className="relative max-w-md">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} type="search" maxLength={100}
          placeholder="Search listings by title" aria-label="Search listings" className="input !pl-10"
        />
      </div>

      <div className="mt-5">
        {error ? <ErrorBox message={error} onRetry={load} />
          : !rows ? <RowSkeleton rows={4} className="h-28" />
          : rows.length === 0 ? <Empty>No listings found.</Empty>
          : (
            <ul className="grid gap-4 lg:grid-cols-2">
              {rows.map((l) => (
                <li key={l.id} className="flex gap-4 rounded-2xl border border-line p-4">
                  <Link href={`/listings/${l.id}`} aria-label={`Open ${l.title}`} className="shrink-0">
                    {l.image_urls[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={mediaUrl(l.image_urls[0])} alt="" className="h-24 w-32 rounded-xl bg-wash object-cover" />
                    ) : (
                      <span className="block h-24 w-32 rounded-xl bg-wash" />
                    )}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/listings/${l.id}`} className="line-clamp-2 font-semibold hover:underline">{l.title}</Link>
                      <Pill tone={l.status === "published" ? "neutral" : "strong"}>{l.status === "published" ? "Published" : "Unlisted"}</Pill>
                    </div>
                    <p className="mt-0.5 truncate text-sm text-ink-soft">{l.city}, {l.state} · Host: {l.host_name}</p>
                    <div className="mt-auto pt-3">
                      {l.status === "published" ? (
                        <ConfirmButton label="Unlist" confirmLabel="Unlist listing" danger onConfirm={() => setStatus(l, "unlisted")} />
                      ) : (
                        <ConfirmButton label="Publish" confirmLabel="Publish listing" onConfirm={() => setStatus(l, "published")} />
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
}
