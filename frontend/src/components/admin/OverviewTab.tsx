"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, CalendarCheck, Flag, Home, Users } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { AdminOverview } from "@/lib/types";
import { ErrorBox } from "./ui";

export default function OverviewTab({ onOpenReports }: { onOpenReports: () => void }) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api.adminOverview().then(setData).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;

  const tiles = data && [
    { label: "Users", value: data.users, icon: <Users size={22} /> },
    { label: "Hosts", value: data.hosts, icon: <Home size={22} /> },
    { label: "Listings", value: data.listings, icon: <Building2 size={22} /> },
    { label: "Bookings", value: data.bookings, icon: <CalendarCheck size={22} /> },
    { label: "Open reports", value: data.open_reports, icon: <Flag size={22} />, action: onOpenReports, highlight: data.open_reports > 0 },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {!tiles
        ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-32 rounded-2xl" />)
        : tiles.map((t) => {
            const body = (
              <>
                <span className={t.highlight ? "text-brand" : "text-ink-soft"}>{t.icon}</span>
                <span className="mt-4 block text-[34px] font-semibold leading-none">{t.value.toLocaleString()}</span>
                <span className="mt-1 block text-sm text-ink-soft">{t.label}</span>
              </>
            );
            return t.action ? (
              <button
                key={t.label} onClick={t.action}
                className="rounded-2xl border border-line p-5 text-left transition hover:border-ink hover:shadow-search focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
              >
                {body}
              </button>
            ) : (
              <div key={t.label} className="rounded-2xl border border-line p-5">{body}</div>
            );
          })}
    </div>
  );
}
