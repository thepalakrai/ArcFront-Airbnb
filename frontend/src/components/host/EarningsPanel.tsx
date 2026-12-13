"use client";

import { Download, Info, Loader2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { format } from "date-fns";
import { fromISO, inr } from "@/lib/format";
import type { Earnings } from "@/lib/types";
import { ErrorBox, StatusChip } from "./shared";

const day = (s: string) => format(fromISO(s), "d MMM yyyy");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Round the chart maximum up to a 1 / 2 / 2.5 / 5 / 10 step so the gridlines read nicely. */
function niceMax(v: number): number {
  if (v <= 0) return 1000;
  const mag = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * mag >= v) return m * mag;
  return 10 * mag;
}

export default function EarningsPanel() {
  const { toast } = useApp();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [data, setData] = useState<Earnings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(() => {
    setData(null);
    setError(null);
    api.earnings(year).then(setData).catch((e) => setError(errorMessage(e, "Couldn't load earnings")));
  }, [year]);
  useEffect(load, [load]);

  const totals = useMemo(() => {
    const m = data?.months ?? [];
    const sum = (k: "bookings" | "nights" | "gross" | "discounts" | "cleaning_fees" | "extra_fees" | "net") => m.reduce((a, x) => a + x[k], 0);
    const payouts = data?.payouts ?? [];
    return {
      bookings: sum("bookings"), nights: sum("nights"), gross: sum("gross"), discounts: sum("discounts"),
      cleaning: sum("cleaning_fees"), extra: sum("extra_fees"), net: sum("net"),
      paid: payouts.filter((p) => p.status === "paid").reduce((a, p) => a + p.amount, 0),
      scheduled: payouts.filter((p) => p.status === "scheduled").reduce((a, p) => a + p.amount, 0),
    };
  }, [data]);

  const download = async () => {
    setDownloading(true);
    try {
      await api.downloadEarningsCsv(year);
    } catch (e) {
      toast(errorMessage(e, "Couldn't download the CSV"), "error");
    } finally {
      setDownloading(false);
    }
  };

  const years = Array.from({ length: 5 }, (_, i) => thisYear + 1 - i);
  const max = niceMax(Math.max(0, ...(data?.months ?? []).map((m) => m.net)));
  const ticks = [0, 1, 2, 3, 4].map((i) => (max / 4) * i);
  const tile = "rounded-2xl border border-line p-5";

  return (
    <div className="space-y-8">
      <div className="flex items-start gap-3 rounded-2xl bg-wash p-4 text-sm">
        <Info size={18} className="mt-0.5 shrink-0 text-ink-soft" aria-hidden />
        <p><span className="font-semibold">Demo only.</span> Payouts on this page are simulated. No real money moves; &ldquo;paid&rdquo; simply means the payout date (the day after check-in) has passed.</p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <label htmlFor="earn-year" className="mb-1 block text-sm font-semibold">Year</label>
          <select id="earn-year" className="input !w-auto !py-2" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <button className="btn-outline" onClick={download} disabled={downloading || !data}>
          {downloading ? <Loader2 size={15} className="mr-2 animate-spin" /> : <Download size={15} className="mr-2" />} Download CSV
        </button>
      </div>

      {error ? <ErrorBox message={error} onRetry={load} /> : !data ? (
        <div className="space-y-4"><div className="skeleton h-24 rounded-2xl" /><div className="skeleton h-72 rounded-2xl" /></div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className={tile}><div className="text-sm text-ink-soft">Net earnings {year}</div><div className="mt-1 text-3xl font-semibold">{inr(data.total_net)}</div></div>
            <div className={tile}><div className="text-sm text-ink-soft">Bookings · nights</div><div className="mt-1 text-3xl font-semibold">{totals.bookings} · {totals.nights}</div></div>
            <div className={tile}><div className="text-sm text-ink-soft">Paid out (simulated)</div><div className="mt-1 text-3xl font-semibold">{inr(totals.paid)}</div></div>
            <div className={tile}><div className="text-sm text-ink-soft">Scheduled</div><div className="mt-1 text-3xl font-semibold">{inr(totals.scheduled)}</div></div>
          </div>

          <section aria-labelledby="chart-h" className="rounded-2xl border border-line p-5">
            <h2 id="chart-h" className="mb-4 text-lg font-semibold">Net earnings by month</h2>
            <div className="flex">
              {/* y axis */}
              <div className="relative mr-3 h-64 w-20 shrink-0 text-right text-xs text-ink-soft" aria-hidden>
                {ticks.map((t) => (
                  <span key={t} className="absolute right-0" style={{ bottom: `${(t / max) * 100}%`, transform: "translateY(50%)" }}>{inr(t)}</span>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <div className="relative h-64">
                  {ticks.map((t) => (
                    <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / max) * 100}%` }} aria-hidden />
                  ))}
                  <div className="absolute inset-0 flex items-end gap-1 sm:gap-2" role="list" aria-label={`Monthly net earnings for ${year}`}>
                    {data.months.map((m, i) => {
                      const mi = Number(m.month.slice(5, 7)) - 1;
                      const pct = (m.net / max) * 100;
                      return (
                        <div
                          key={m.month}
                          role="listitem"
                          tabIndex={0}
                          aria-label={`${MONTHS_LONG[mi]} ${year}: ${inr(m.net)} from ${m.bookings} booking${m.bookings === 1 ? "" : "s"}`}
                          className="group relative flex h-full flex-1 items-end rounded-t outline-none focus-visible:ring-2 focus-visible:ring-ink"
                          onMouseEnter={() => setActive(i)}
                          onMouseLeave={() => setActive((a) => (a === i ? null : a))}
                          onFocus={() => setActive(i)}
                          onBlur={() => setActive((a) => (a === i ? null : a))}
                        >
                          <div
                            className={`w-full rounded-t transition-colors ${active === i ? "bg-brand-dark" : "bg-brand"}`}
                            style={{ height: m.net > 0 ? `max(${pct}%, 2px)` : "0" }}
                          />
                          {active === i && (
                            <div
                              role="tooltip"
                              className={`pointer-events-none absolute bottom-full z-10 mb-2 w-48 rounded-xl border border-line bg-white p-3 text-xs text-ink shadow-pop ${i > 8 ? "right-0" : i < 3 ? "left-0" : "left-1/2 -translate-x-1/2"}`}
                            >
                              <div className="font-semibold">{MONTHS_LONG[mi]} {year}</div>
                              <div className="mt-1 text-sm font-semibold">{inr(m.net)}</div>
                              <div className="mt-1 opacity-80">{m.bookings} booking{m.bookings === 1 ? "" : "s"} · {m.nights} night{m.nights === 1 ? "" : "s"}</div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-2 flex gap-1 sm:gap-2" aria-hidden>
                  {MONTHS.map((m) => <div key={m} className="flex-1 text-center text-[11px] text-ink-soft sm:text-xs">{m}</div>)}
                </div>
              </div>
            </div>
          </section>

          <details className="rounded-2xl border border-line">
            <summary className="cursor-pointer p-5 text-lg font-semibold">Monthly breakdown</summary>
            <div className="overflow-x-auto px-5 pb-5">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-ink-soft">
                  <tr>
                    <th scope="col" className="py-2 font-medium">Month</th>
                    <th scope="col" className="py-2 text-right font-medium">Bookings</th>
                    <th scope="col" className="py-2 text-right font-medium">Nights</th>
                    <th scope="col" className="py-2 text-right font-medium">Gross</th>
                    <th scope="col" className="py-2 text-right font-medium">Discounts</th>
                    <th scope="col" className="py-2 text-right font-medium">Cleaning</th>
                    <th scope="col" className="py-2 text-right font-medium">Extra fees</th>
                    <th scope="col" className="py-2 text-right font-medium">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {data.months.map((m) => (
                    <tr key={m.month} className="border-t border-line">
                      <th scope="row" className="py-2 font-normal">{MONTHS[Number(m.month.slice(5, 7)) - 1]}</th>
                      <td className="py-2 text-right">{m.bookings}</td>
                      <td className="py-2 text-right">{m.nights}</td>
                      <td className="py-2 text-right">{inr(m.gross)}</td>
                      <td className="py-2 text-right">{m.discounts ? `−${inr(m.discounts)}` : inr(0)}</td>
                      <td className="py-2 text-right">{inr(m.cleaning_fees)}</td>
                      <td className="py-2 text-right">{inr(m.extra_fees)}</td>
                      <td className="py-2 text-right font-semibold">{inr(m.net)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-ink font-semibold">
                    <th scope="row" className="py-2 text-left">Total</th>
                    <td className="py-2 text-right">{totals.bookings}</td>
                    <td className="py-2 text-right">{totals.nights}</td>
                    <td className="py-2 text-right">{inr(totals.gross)}</td>
                    <td className="py-2 text-right">{totals.discounts ? `−${inr(totals.discounts)}` : inr(0)}</td>
                    <td className="py-2 text-right">{inr(totals.cleaning)}</td>
                    <td className="py-2 text-right">{inr(totals.extra)}</td>
                    <td className="py-2 text-right">{inr(totals.net)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </details>

          <section aria-labelledby="payouts-h">
            <h2 id="payouts-h" className="mb-3 text-lg font-semibold">Payouts</h2>
            {data.payouts.length === 0 ? (
              <p className="rounded-2xl border border-line p-8 text-center text-ink-soft">No payouts in {year}.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-line">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-wash text-ink-soft">
                    <tr>
                      <th scope="col" className="p-4 font-medium">Payout date</th>
                      <th scope="col" className="p-4 font-medium">Listing</th>
                      <th scope="col" className="p-4 font-medium">Guest</th>
                      <th scope="col" className="p-4 font-medium">Stay starts</th>
                      <th scope="col" className="p-4 text-right font-medium">Amount</th>
                      <th scope="col" className="p-4 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payouts.map((p) => (
                      <tr key={p.booking_id} className="border-t border-line">
                        <td className="whitespace-nowrap p-4">{day(p.payout_date)}</td>
                        <td className="p-4">{p.listing_title}</td>
                        <td className="p-4">{p.guest_name}</td>
                        <td className="whitespace-nowrap p-4">{day(p.check_in)}</td>
                        <td className="p-4 text-right font-semibold">{inr(p.amount)}</td>
                        <td className="p-4"><StatusChip tone={p.status === "paid" ? "green" : "amber"}>{p.status}</StatusChip></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
