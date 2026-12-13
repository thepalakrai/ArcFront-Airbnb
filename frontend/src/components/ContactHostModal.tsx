"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import Modal from "./Modal";

/** First message to a host about a listing. Re-uses an existing thread server-side. Login is checked by the caller. */
export default function ContactHostModal({
  open, onClose, listingId, listingTitle, hostName,
}: { open: boolean; onClose: () => void; listingId: number; listingTitle: string; hostName: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (open) { setBody(""); setError(null); } }, [open]);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const c = await api.startConversation(listingId, body.trim());
      onClose();
      router.push(`/messages?c=${c.id}`);
    } catch (e) {
      setError(errorMessage(e, "Couldn't send your message"));
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open} onClose={onClose} title="Contact host" size="sm"
      footer={<button className="btn-dark w-full" onClick={send} disabled={busy || body.trim().length === 0}>{busy ? "Sending…" : "Send message"}</button>}
    >
      <p className="mb-4 text-sm text-ink-soft">Ask {hostName.split(" ")[0]} a question about <b className="text-ink">{listingTitle}</b>.</p>
      <label htmlFor="contact-host-body" className="sr-only">Your message</label>
      <textarea
        id="contact-host-body" className="input min-h-[140px]" maxLength={2000} value={body}
        onChange={(e) => setBody(e.target.value)} placeholder="Hi! Is the place available for…" data-autofocus
      />
      {error && <p role="alert" className="mt-3 text-sm text-brand-dark">{error}</p>}
    </Modal>
  );
}
