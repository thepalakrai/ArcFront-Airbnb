"use client";

import { Check, Copy, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";

const MAX_ICS = 500_000;

export default function SyncCalendars({ listingId, exportUrl, onImported }: { listingId: number; exportUrl: string; onImported: () => void }) {
  const { toast } = useApp();
  const [copied, setCopied] = useState(false);
  const [ics, setIcs] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Couldn't copy. Select the link and copy it manually.", "error");
    }
  };

  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_ICS) return setMsg({ ok: false, text: "That file is too large (max 500 KB)." });
    const reader = new FileReader();
    reader.onload = () => { setIcs(String(reader.result ?? "")); setMsg(null); };
    reader.onerror = () => setMsg({ ok: false, text: "Couldn't read that file." });
    reader.readAsText(f);
    if (fileRef.current) fileRef.current.value = "";
  };

  const doImport = async () => {
    if (!ics.trim()) return setMsg({ ok: false, text: "Paste iCal text or choose an .ics file first." });
    if (ics.length > MAX_ICS) return setMsg({ ok: false, text: "That calendar is too large (max 500,000 characters)." });
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.importIcs(listingId, ics);
      setMsg({ ok: true, text: `${r.updated} date${r.updated === 1 ? "" : "s"} blocked${r.skipped_booked ? `, ${r.skipped_booked} skipped because already booked` : ""}.` });
      setIcs("");
      onImported();
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e, "Couldn't import that calendar") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="sync-h" className="rounded-2xl border border-line p-6">
      <h2 id="sync-h" className="text-xl font-semibold">Sync calendars</h2>
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="font-semibold">Export</h3>
          <p className="mt-1 text-sm text-ink-soft">Paste this link into Airbnb/Google Calendar to keep availability in sync. Anyone with the link can see which dates are unavailable, so keep it private.</p>
          <label htmlFor="ical-url" className="sr-only">Calendar export link</label>
          <div className="mt-3 flex gap-2">
            <input id="ical-url" className="input !py-2.5 !text-sm" readOnly value={exportUrl} onFocus={(e) => e.currentTarget.select()} />
            <button className="btn-outline shrink-0" onClick={copy} aria-label="Copy calendar link">
              {copied ? <Check size={15} className="mr-1.5" /> : <Copy size={15} className="mr-1.5" />}{copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        <div>
          <h3 className="font-semibold">Import</h3>
          <p className="mt-1 text-sm text-ink-soft">
            Paste iCal (.ics) text from another calendar, or choose a file. Imported events become blocked dates.
            This is a one-time import; automatic sync from a URL isn&apos;t supported in this demo.
          </p>
          <label htmlFor="ics-text" className="sr-only">iCal text</label>
          <textarea id="ics-text" className="input mt-3 min-h-[110px] font-mono !text-xs" placeholder={"BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART;VALUE=DATE:20260101\n..."} value={ics} onChange={(e) => setIcs(e.target.value)} />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="btn-outline cursor-pointer focus-within:ring-2 focus-within:ring-ink">
              <Upload size={15} className="mr-1.5" /> Choose .ics file
              <input ref={fileRef} type="file" accept=".ics,text/calendar" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            <button className="btn-dark !px-5 !py-2.5 !text-sm" onClick={doImport} disabled={busy}>
              {busy && <Loader2 size={14} className="mr-2 animate-spin" />} Import dates
            </button>
          </div>
          {msg && <p role="status" className={`mt-3 text-sm ${msg.ok ? "text-ink" : "text-brand-dark"}`}>{msg.text}</p>}
        </div>
      </div>
    </section>
  );
}
