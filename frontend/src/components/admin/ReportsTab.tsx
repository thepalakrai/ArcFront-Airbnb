"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import type { Report, ReportAction, ReportKind } from "@/lib/types";
import { dateTime } from "@/components/messages/time";
import { Empty, ErrorBox, Pill, RowSkeleton } from "./ui";

type StatusFilter = "open" | "resolved" | "dismissed" | "all";
const STATUS_TABS: { id: StatusFilter; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "resolved", label: "Resolved" },
  { id: "dismissed", label: "Dismissed" },
  { id: "all", label: "All" },
];
type KindFilter = "all" | ReportKind;
const KIND_TABS: { id: KindFilter; label: string }[] = [
  { id: "all", label: "All types" },
  { id: "listing", label: "Listings" },
  { id: "user", label: "Users" },
  { id: "support", label: "Support requests" },
];
const KIND_LABEL: Record<ReportKind, string> = { listing: "Listing report", user: "User report", support: "Support request" };

const ACTION_COPY: Record<ReportAction, { label: string; confirm: string; hint: string; danger: boolean }> = {
  dismiss: { label: "Dismiss", confirm: "Dismiss report", hint: "No action will be taken. The reporter is notified.", danger: false },
  resolve: { label: "Mark resolved", confirm: "Mark resolved", hint: "Closes the report. The reporter is notified.", danger: false },
  unlist_listing: { label: "Unlist listing", confirm: "Unlist listing", hint: "Hides the listing from search and notifies the host.", danger: true },
  suspend_user: { label: "Suspend user", confirm: "Suspend user", hint: "The user will no longer be able to use their account.", danger: true },
};

function ReportCard({ r, onDone }: { r: Report; onDone: (updated: Report) => void }) {
  const { toast } = useApp();
  const [pending, setPending] = useState<ReportAction | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const actions: ReportAction[] = ["dismiss", "resolve"];
  if (r.kind === "listing") actions.push("unlist_listing");
  if (r.kind === "user") actions.push("suspend_user");

  const submit = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const updated = await api.adminResolveReport(r.id, pending, note.trim());
      toast(updated.status === "dismissed" ? "Report dismissed" : "Report resolved");
      onDone(updated);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const target =
    r.kind === "support" ? null : r.target_id == null ? (
      <span>{r.target_label ?? "Unknown"}</span>
    ) : (
      <Link href={r.kind === "listing" ? `/listings/${r.target_id}` : `/users/${r.target_id}`} className="font-semibold underline">
        {r.target_label ?? `#${r.target_id}`}
      </Link>
    );

  return (
    <li className="rounded-2xl border border-line p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone="neutral">{KIND_LABEL[r.kind]}</Pill>
        <Pill tone={r.status === "open" ? "strong" : "soft"}>{r.status[0].toUpperCase() + r.status.slice(1)}</Pill>
        <span className="ml-auto text-xs text-ink-soft">#{r.id} · {dateTime(r.created_at)}</span>
      </div>
      <h3 className="mt-3 text-[17px] font-semibold">{r.reason}</h3>
      {r.details && <p className="mt-1 whitespace-pre-wrap break-words text-[15px]">{r.details}</p>}
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-soft">
        <div><dt className="inline">Reporter: </dt><dd className="inline text-ink">{r.reporter_name ?? "Deleted user"}</dd></div>
        {target && <div><dt className="inline">{r.kind === "listing" ? "Listing: " : "User: "}</dt><dd className="inline text-ink">{target}</dd></div>}
      </dl>
      {r.status !== "open" && r.resolution_note && (
        <p className="mt-3 rounded-xl bg-wash p-3 text-sm"><b className="font-semibold">Admin note:</b> {r.resolution_note}</p>
      )}

      {r.status === "open" && (
        <div className="mt-4 border-t border-line pt-4">
          {!pending ? (
            <div className="flex flex-wrap gap-2">
              {actions.map((a) => (
                <button
                  key={a} onClick={() => setPending(a)}
                  className="btn-outline !px-3.5 !py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {ACTION_COPY[a].label}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm"><b className="font-semibold">{ACTION_COPY[pending].label}.</b> <span className="text-ink-soft">{ACTION_COPY[pending].hint}</span></p>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold">Note (optional)</span>
                <textarea
                  value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={2} autoFocus
                  placeholder="Shared with the reporter, and with the host if a listing is unlisted"
                  className="input !py-2 !text-sm"
                />
              </label>
              <div className="flex gap-2">
                <button onClick={submit} disabled={busy} className={`${ACTION_COPY[pending].danger ? "btn-primary" : "btn-dark"} !rounded-lg !px-4 !py-2 !text-sm`}>
                  {busy ? "Working…" : ACTION_COPY[pending].confirm}
                </button>
                <button onClick={() => { setPending(null); setNote(""); }} disabled={busy} className="btn-outline">Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export default function ReportsTab() {
  const [status, setStatus] = useState<StatusFilter>("open");
  const [kind, setKind] = useState<KindFilter>("all");
  const [rows, setRows] = useState<Report[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(() => {
    const my = ++seq.current;
    setRows(null);
    setError(null);
    api.adminReports(status === "all" ? undefined : status)
      .then((r) => { if (my === seq.current) setRows(r); })
      .catch((e) => { if (my === seq.current) setError(errorMessage(e)); });
  }, [status]);
  useEffect(load, [load]);

  const onDone = (u: Report) =>
    setRows((prev) => prev && (status === "open" || (status !== "all" && u.status !== status) ? prev.filter((x) => x.id !== u.id) : prev.map((x) => (x.id === u.id ? u : x))));

  const shown = rows?.filter((r) => kind === "all" || r.kind === kind);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
          {STATUS_TABS.map((t) => (
            <button key={t.id} onClick={() => setStatus(t.id)} aria-pressed={status === t.id} className={`chip ${status === t.id ? "chip-active" : ""}`}>{t.label}</button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-ink-soft">Type</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as KindFilter)} className="input !w-auto !py-2 !text-sm">
            {KIND_TABS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-5">
        {error ? <ErrorBox message={error} onRetry={load} />
          : !shown ? <RowSkeleton rows={3} className="h-36" />
          : shown.length === 0 ? <Empty>{status === "open" ? "Nothing to review — no open reports." : "No reports match these filters."}</Empty>
          : <ul className="space-y-4">{shown.map((r) => <ReportCard key={r.id} r={r} onDone={onDone} />)}</ul>}
      </div>
    </div>
  );
}
