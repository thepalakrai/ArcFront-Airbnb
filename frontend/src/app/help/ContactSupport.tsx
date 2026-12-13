"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import type { Report } from "@/lib/types";
import { dateOnly } from "@/components/messages/time";

const REASONS = ["Booking issue", "Account", "Payments", "Safety concern", "Other"] as const;
const MAX_DETAILS = 3000;

const KIND_LABEL: Record<Report["kind"], string> = { support: "Support request", listing: "Listing report", user: "User report" };
const STATUS_LABEL: Record<Report["status"], string> = { open: "In review", resolved: "Resolved", dismissed: "Closed" };

export default function ContactSupport() {
  const { user, ready, openLogin, toast } = useApp();
  const [reason, setReason] = useState<(typeof REASONS)[number]>("Booking issue");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [past, setPast] = useState<Report[] | null>(null);
  const [pastError, setPastError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) { setPast(null); return; }
    let cancelled = false;
    setPastError(null);
    api.myReports()
      .then((r) => { if (!cancelled) setPast(r); })
      .catch((e) => { if (!cancelled) setPastError(errorMessage(e)); });
    return () => { cancelled = true; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || !details.trim()) return;
    setSending(true);
    try {
      const r = await api.report({ kind: "support", reason, details: details.trim() });
      setPast((p) => [r, ...(p ?? [])]);
      setSent(true);
      setDetails("");
    } catch (err) {
      toast(errorMessage(err, "Couldn't send your request"), "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact" className="page-narrow scroll-mt-24 pb-24">
      <div className="rounded-2xl border border-line p-6 sm:p-8">
        <h2 className="text-[24px] font-semibold">Contact support</h2>
        <p className="mt-1 text-ink-soft">
          Tell us what&apos;s wrong and our team will review it. For emergencies, contact your local emergency services first.
        </p>

        {!ready ? (
          <div className="mt-6 space-y-3" aria-label="Loading">
            <div className="skeleton h-12 w-full rounded-lg" />
            <div className="skeleton h-32 w-full rounded-lg" />
          </div>
        ) : !user ? (
          <div className="mt-6 rounded-xl bg-wash p-6 text-center">
            <p className="font-semibold">Log in to contact support</p>
            <p className="mt-1 text-sm text-ink-soft">We need to know who you are so we can follow up on your request.</p>
            <button onClick={openLogin} className="btn-dark mt-4">Log in or sign up</button>
          </div>
        ) : sent ? (
          <div className="mt-6 rounded-xl bg-wash p-6 text-center" role="status">
            <CheckCircle2 size={32} className="mx-auto" />
            <p className="mt-3 text-lg font-semibold">Request sent — our team will review it</p>
            <p className="mt-1 text-sm text-ink-soft">You&apos;ll get a notification when there&apos;s an update. You can follow its status below.</p>
            <button onClick={() => setSent(false)} className="btn-outline mt-4">Send another request</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="support-reason" className="mb-1.5 block text-sm font-semibold">What do you need help with?</label>
              <select
                id="support-reason" value={reason} onChange={(e) => setReason(e.target.value as (typeof REASONS)[number])}
                className="input"
              >
                {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="support-details" className="mb-1.5 block text-sm font-semibold">Details</label>
              <textarea
                id="support-details" value={details} onChange={(e) => setDetails(e.target.value)}
                rows={6} maxLength={MAX_DETAILS} required
                placeholder="Describe the problem. Include the listing, booking dates or anything else that would help."
                className="input"
              />
              <p className="mt-1 text-right text-xs text-ink-soft">{details.length}/{MAX_DETAILS}</p>
            </div>
            <button type="submit" disabled={sending || !details.trim()} className="btn-dark">
              {sending ? "Sending…" : "Send request"}
            </button>
          </form>
        )}

        {user && (
          <div className="mt-10 border-t border-line pt-6">
            <h3 className="text-lg font-semibold">Your requests and reports</h3>
            {pastError ? (
              <p className="mt-3 text-sm text-ink-soft" role="alert">Couldn&apos;t load your previous requests: {pastError}</p>
            ) : !past ? (
              <div className="mt-3 space-y-2" aria-label="Loading">
                <div className="skeleton h-14 w-full rounded-xl" />
                <div className="skeleton h-14 w-full rounded-xl" />
              </div>
            ) : past.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">Nothing yet. Requests you send will show up here.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {past.map((r) => (
                  <li key={r.id} className="py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{r.reason}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.status === "open" ? "bg-brand text-white" : "bg-wash text-ink"}`}>
                        {STATUS_LABEL[r.status]}
                      </span>
                      <span className="text-xs text-ink-soft">{KIND_LABEL[r.kind]}{r.target_label ? ` · ${r.target_label}` : ""} · {dateOnly(r.created_at)}</span>
                    </div>
                    {r.details && <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-sm text-ink-soft">{r.details}</p>}
                    {r.status !== "open" && r.resolution_note && (
                      <p className="mt-2 rounded-lg bg-wash p-3 text-sm"><b className="font-semibold">Reply from our team:</b> {r.resolution_note}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
