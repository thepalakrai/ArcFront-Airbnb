"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import type { ReportKind } from "@/lib/types";
import Modal from "./Modal";

const LISTING_REASONS = [
  "Inaccurate or misleading listing",
  "Not a real place / scam",
  "Offensive or inappropriate content",
  "Unsafe or illegal activity",
  "Discrimination",
  "Something else",
];

/** Report a listing (or any target kind). Login is checked by the caller; the API 401s otherwise. */
export default function ReportModal({
  open, onClose, targetId, kind = "listing", subject,
}: { open: boolean; onClose: () => void; targetId: number; kind?: ReportKind; subject?: string }) {
  const { toast } = useApp();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (open) { setReason(""); setDetails(""); setError(null); } }, [open]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.report({ kind, target_id: targetId, reason, details: details.trim() });
      toast("Thanks - our team will review your report.");
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Couldn't send your report"));
    } finally { setBusy(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} title="Report this listing" size="sm"
      footer={<button className="btn-dark w-full" onClick={submit} disabled={busy || !reason}>{busy ? "Sending…" : "Submit report"}</button>}
    >
      <div className="space-y-5">
        {subject && <p className="text-sm text-ink-soft">{subject}</p>}
        <div>
          <label htmlFor="report-reason" className="mb-2 block font-semibold">What&apos;s the problem?</label>
          <select id="report-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="" disabled>Choose a reason</option>
            {LISTING_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="report-details" className="mb-2 block font-semibold">Details <span className="font-normal text-ink-soft">(optional)</span></label>
          <textarea id="report-details" className="input min-h-[110px]" maxLength={3000} value={details}
            onChange={(e) => setDetails(e.target.value)} placeholder="Tell us what happened" />
        </div>
        {error && <p role="alert" className="text-sm text-brand-dark">{error}</p>}
      </div>
    </Modal>
  );
}
