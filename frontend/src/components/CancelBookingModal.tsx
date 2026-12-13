"use client";

import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { shortRange } from "@/lib/format";
import type { Booking, CancellationPolicy } from "@/lib/types";
import CancellationPolicyText from "./CancellationPolicy";
import Modal from "./Modal";

/** Confirm dialog for cancelling a booking. `policy` is optional (shown when known). */
export default function CancelBookingModal({
  booking, policy, onClose, onDone,
}: { booking: Booking | null; policy?: CancellationPolicy | null; onClose: () => void; onDone: (b: Booking) => void }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = async () => {
    if (!booking) return;
    setBusy(true);
    setError(null);
    try {
      const b = await api.cancelBooking(booking.id);
      toast("Reservation cancelled", "info");
      onDone(b);
    } catch (e) {
      setError(errorMessage(e, "Couldn't cancel this reservation"));
    } finally { setBusy(false); }
  };

  return (
    <Modal
      open={!!booking} onClose={onClose} title="Cancel this reservation?" size="sm"
      footer={
        <div className="flex gap-3">
          <button className="btn-outline flex-1 !py-3" onClick={onClose} disabled={busy}>Keep reservation</button>
          <button className="btn-dark flex-1" onClick={cancel} disabled={busy}>{busy ? "Cancelling…" : "Cancel reservation"}</button>
        </div>
      }
    >
      {booking && (
        <div className="space-y-4">
          <div>
            <p className="font-semibold">{booking.listing.title}</p>
            <p className="text-sm text-ink-soft">{shortRange(booking.check_in, booking.check_out)} · {booking.confirmation_code}</p>
          </div>
          <p className="text-sm text-ink-soft">The dates become available to other guests again and your host is notified. This can&apos;t be undone.</p>
          {policy && <div className="rounded-xl bg-wash p-4"><CancellationPolicyText policy={policy} checkIn={booking.check_in} /></div>}
          <p className="text-xs text-ink-soft">This is a demo: no payment was taken, so there is nothing to refund.</p>
          {error && <p role="alert" className="text-sm text-brand-dark">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
