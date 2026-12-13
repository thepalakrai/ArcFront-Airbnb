"use client";

import { MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { inr, longDate, shortRange, toISO } from "@/lib/format";
import type { Booking } from "@/lib/types";
import HostReviewModal, { type HostReviewTarget } from "./HostReviewModal";
import { StatusChip } from "./shared";

type Filter = "all" | "upcoming" | "past" | "cancelled";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "cancelled", label: "Cancelled" },
];

/** What the host actually receives: the guest's service fee is paid on top and goes to Stayly. */
export const payout = (b: Booking) => b.subtotal - b.discount + b.cleaning_fee + b.extra_fees;

export default function BookingsPanel({
  bookings, onReviewed,
}: {
  bookings: Booking[] | null;
  onReviewed: (bookingId: number) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [target, setTarget] = useState<HostReviewTarget | null>(null);
  const today = toISO(new Date());

  const rows = useMemo(() => {
    const list = bookings ?? [];
    return list.filter((b) => {
      if (filter === "cancelled") return b.status === "cancelled";
      if (filter === "upcoming") return b.status === "confirmed" && b.check_out > today;
      if (filter === "past") return b.status === "confirmed" && b.check_out <= today;
      return true;
    });
  }, [bookings, filter, today]);

  if (bookings === null) return <div className="skeleton h-64 rounded-2xl" />;

  const canReview = (b: Booking) =>
    b.status === "confirmed" && b.check_out <= today && !b.has_host_review && !!b.review_deadline && today <= b.review_deadline;

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter bookings">
        {FILTERS.map((f) => (
          <button key={f.id} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} className={`chip ${filter === f.id ? "chip-active" : ""}`}>
            {f.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-line p-10 text-center text-ink-soft">
          {bookings.length === 0 ? "No bookings on your listings yet." : "No bookings match this filter."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-wash text-ink-soft">
              <tr>
                <th scope="col" className="p-4 font-medium">Guest</th>
                <th scope="col" className="p-4 font-medium">Listing</th>
                <th scope="col" className="p-4 font-medium">Dates</th>
                <th scope="col" className="p-4 font-medium">Guests</th>
                <th scope="col" className="p-4 font-medium">Nights</th>
                <th scope="col" className="p-4 text-right font-medium">Your payout</th>
                <th scope="col" className="p-4 font-medium">Status</th>
                <th scope="col" className="p-4 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => {
                const cancelled = b.status === "cancelled";
                return (
                  <tr key={b.id} className="border-t border-line align-top">
                    <td className="p-4 font-medium">{b.guest_name ?? "Guest"}</td>
                    <td className="p-4"><Link href={`/listings/${b.listing.id}`} className="hover:underline">{b.listing.title}</Link></td>
                    <td className="whitespace-nowrap p-4">{shortRange(b.check_in, b.check_out)}</td>
                    <td className="p-4">{b.guests}{b.infants ? ` + ${b.infants} infant${b.infants > 1 ? "s" : ""}` : ""}</td>
                    <td className="p-4">{b.nights}</td>
                    <td className="p-4 text-right">
                      <span className={cancelled ? "text-ink-soft line-through" : "font-semibold"}>{inr(payout(b))}</span>
                      {!cancelled && (
                        <div className="mt-0.5 text-xs text-ink-soft" title="The guest service fee is added on top of the price and paid by the guest, not deducted from you.">
                          guest paid {inr(b.total)} incl. fee
                        </div>
                      )}
                    </td>
                    <td className="p-4"><StatusChip tone={cancelled ? "gray" : b.check_out <= today ? "brand" : "green"}>{cancelled ? "cancelled" : b.check_out <= today ? "completed" : "confirmed"}</StatusChip></td>
                    <td className="p-4 text-right">
                      {canReview(b) ? (
                        <button
                          className="btn-outline !px-3 !py-1.5 !text-xs"
                          onClick={() => setTarget({
                            bookingId: b.id,
                            guestName: b.guest_name ?? "your guest",
                            listingTitle: b.listing.title,
                            deadline: b.review_deadline ? longDate(b.review_deadline) : null,
                          })}
                        >
                          <MessageSquareText size={13} className="mr-1.5" /> Review guest
                        </button>
                      ) : b.has_host_review ? (
                        <span className="text-xs text-ink-soft">Reviewed</span>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-ink-soft">
        Payout = nightly subtotal − discounts + cleaning and extra fees. The guest service fee is paid by the guest on top of this.
      </p>

      <HostReviewModal target={target} onClose={() => setTarget(null)} onDone={onReviewed} />
    </div>
  );
}
