"use client";

import { addMonths, format } from "date-fns";
import { ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import CalendarGrid, { Legend } from "@/components/host/CalendarGrid";
import { ErrorBox, HostGate } from "@/components/host/shared";
import SyncCalendars from "@/components/host/SyncCalendars";
import { api, errorMessage } from "@/lib/api";
import { fromISO, inr, longDate, toISO } from "@/lib/format";
import type { CalendarUpdate, HostCalendar } from "@/lib/types";

const monthKey = (d: Date) => format(d, "yyyy-MM");

function CalendarPage({ id }: { id: number }) {
  const today = toISO(new Date());
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [cal, setCal] = useState<HostCalendar | null>(null);
  const [title, setTitle] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState<CalendarUpdate["action"] | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api.hostCalendar(id, month)
      .then((c) => { setCal(c); setError(null); })
      .catch((e) => setError(errorMessage(e, "Couldn't load the calendar")))
      .finally(() => setLoading(false));
  }, [id, month]);
  useEffect(load, [load]);

  useEffect(() => {
    api.hostListings().then((ls) => setTitle(ls.find((l) => l.id === id)?.title ?? "")).catch(() => undefined);
  }, [id]);

  const pick = (d: string) => {
    setResult(null);
    if (!start || end) { setStart(d); setEnd(null); } else setEnd(d);
  };
  const clear = () => { setStart(null); setEnd(null); setHover(null); };

  // while choosing the end date, preview the range under the cursor
  const previewEnd = start && !end ? hover : end;
  const a = start;
  const b = previewEnd ?? start;
  const lo = a && b ? (a < b ? a : b) : null;
  const hi = a && b ? (a < b ? b : a) : null;
  const selected = start ? { lo: lo as string, hi: hi as string } : null;
  const finalRange = start ? (end ? (start < end ? { lo: start, hi: end } : { lo: end, hi: start }) : { lo: start, hi: start }) : null;
  const dayCount = finalRange ? Math.round((fromISO(finalRange.hi).getTime() - fromISO(finalRange.lo).getTime()) / 86_400_000) + 1 : 0;

  const run = async (action: CalendarUpdate["action"]) => {
    if (!finalRange) return;
    let p: number | undefined;
    if (action === "set_price") {
      p = Number(price);
      if (!price || !Number.isInteger(p) || p <= 0 || p > 1_000_000) {
        return setResult({ ok: false, text: "Enter a whole-number nightly price between 1 and 1,000,000." });
      }
    }
    setBusy(action);
    setResult(null);
    try {
      const r = await api.updateCalendar(id, { start_date: finalRange.lo, end_date: finalRange.hi, action, ...(p ? { price: p } : {}) });
      setResult({
        ok: true,
        text: `${r.updated} updated${r.skipped_booked ? `, ${r.skipped_booked} skipped because already booked` : ""}.`
          + (finalRange.lo < today ? " Past dates are never changed." : ""),
      });
      load();
    } catch (e) {
      setResult({ ok: false, text: errorMessage(e, "Couldn't update the calendar") });
    } finally {
      setBusy(null);
    }
  };

  const goto = (delta: number) => setMonth(monthKey(addMonths(fromISO(`${month}-01`), delta)));
  const label = format(fromISO(`${month}-01`), "MMMM yyyy");

  return (
    <main className="page-narrow pb-20 pt-10">
      <Link href="/host#listings" className="inline-flex items-center gap-1 text-sm font-semibold hover:underline"><ChevronLeft size={16} aria-hidden /> Back to dashboard</Link>
      <h1 className="mt-3 text-[32px] font-semibold">Calendar</h1>
      {title && <p className="text-ink-soft">{title}</p>}

      {error && !cal ? (
        <div className="mt-8"><ErrorBox message={error} onRetry={load} /></div>
      ) : (
        <div className="mt-8 space-y-8">
          <section aria-label="Availability calendar" className="rounded-2xl border border-line p-4 sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-semibold" aria-live="polite">{label}</h2>
              <div className="flex items-center gap-2">
                {loading && <Loader2 size={16} className="animate-spin text-ink-soft" aria-label="Loading" />}
                <button className="rounded-full border border-line p-2 hover:border-ink" onClick={() => goto(-1)} aria-label="Previous month"><ChevronLeft size={16} /></button>
                <button className="rounded-full border border-line p-2 hover:border-ink" onClick={() => goto(1)} aria-label="Next month"><ChevronRight size={16} /></button>
              </div>
            </div>
            {cal && cal.month === month ? (
              <CalendarGrid month={cal.month} days={cal.days} today={today} rangeStart={selected ? selected.lo : null} rangeEnd={selected ? selected.hi : null} onPick={pick} onHover={setHover} loading={loading} />
            ) : error ? (
              <ErrorBox message={error} onRetry={load} />
            ) : (
              <div className="skeleton h-[420px] rounded-xl" />
            )}
            <div className="mt-5"><Legend /></div>
            {cal && <p className="mt-3 text-xs text-ink-soft">Base price {inr(cal.base_price)} / night. Click a start date, then an end date.</p>}
          </section>

          {finalRange && (
            <section aria-labelledby="act-h" className="rounded-2xl border border-line p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="act-h" className="text-lg font-semibold">
                    {finalRange.lo === finalRange.hi ? longDate(finalRange.lo) : `${longDate(finalRange.lo)} → ${longDate(finalRange.hi)}`}
                  </h2>
                  <p className="text-sm text-ink-soft">
                    {dayCount} day{dayCount === 1 ? "" : "s"} selected{!end && " (click another date to extend the range)"}. Booked and past dates are never changed.
                  </p>
                </div>
                <button className="rounded-full p-2 hover:bg-wash" onClick={clear} aria-label="Clear selection"><X size={16} /></button>
              </div>

              <div className="mt-5 flex flex-wrap items-end gap-3">
                <button className="btn-outline" disabled={!!busy} onClick={() => run("block")}>{busy === "block" && <Loader2 size={14} className="mr-2 animate-spin" />}Block dates</button>
                <button className="btn-outline" disabled={!!busy} onClick={() => run("unblock")}>{busy === "unblock" && <Loader2 size={14} className="mr-2 animate-spin" />}Unblock dates</button>
                <div className="ml-0 flex items-end gap-2 sm:ml-4">
                  <div>
                    <label htmlFor="cal-price" className="mb-1 block text-xs font-semibold">Custom nightly price</label>
                    <input id="cal-price" type="number" inputMode="numeric" min={1} max={1000000} step={1} className="input !w-36 !py-2" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={cal ? String(cal.base_price) : ""} />
                  </div>
                  <button className="btn-dark !px-5 !py-2.5 !text-sm" disabled={!!busy} onClick={() => run("set_price")}>{busy === "set_price" && <Loader2 size={14} className="mr-2 animate-spin" />}Set price</button>
                  <button className="btn-outline" disabled={!!busy} onClick={() => run("clear_price")}>{busy === "clear_price" && <Loader2 size={14} className="mr-2 animate-spin" />}Reset price</button>
                </div>
              </div>
              {result && <p role="status" className={`mt-4 text-sm font-medium ${result.ok ? "text-ink" : "text-brand-dark"}`}>{result.text}</p>}
            </section>
          )}

          {cal && <SyncCalendars listingId={id} exportUrl={cal.ical_export_url} onImported={load} />}
        </div>
      )}
    </main>
  );
}

export default function HostCalendarPage() {
  const { id } = useParams<{ id: string }>();
  return <HostGate title="Manage your calendar"><CalendarPage id={Number(id)} /></HostGate>;
}
