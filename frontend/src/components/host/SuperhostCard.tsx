"use client";

import { Award, Check } from "lucide-react";
import type { SuperhostCriterion, SuperhostStatus } from "@/lib/types";

function fmt(c: SuperhostCriterion, v: number | null): string {
  if (v === null) return "No data yet";
  if (c.key === "response_rate") return `${Math.round(v * 100)}%`;
  if (c.key === "rating") return v.toFixed(2);
  return String(Math.round(v));
}

function progress(c: SuperhostCriterion): number {
  if (c.met) return 100;
  if (c.value === null || c.target <= 0) return 0;
  return Math.max(0, Math.min(100, (c.value / c.target) * 100));
}

export default function SuperhostCard({ status }: { status: SuperhostStatus | null }) {
  if (!status) return <div className="skeleton h-64 rounded-2xl" />;
  return (
    <section aria-labelledby="superhost-h" className="rounded-2xl border border-line p-6">
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand"><Award size={24} aria-hidden /></span>
        <div>
          <h2 id="superhost-h" className="text-xl font-semibold">
            {status.is_superhost ? "You're a Superhost" : "Keep going to earn Superhost"}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            {status.is_superhost
              ? "Great work. Keep meeting every goal below to hold on to your badge."
              : "Meet every goal below and you'll get a Superhost badge on your profile and listings."}
          </p>
        </div>
      </div>
      <ul className="mt-6 space-y-5">
        {status.criteria.map((c) => (
          <li key={c.key}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-medium">
                {c.met && <Check size={16} className="text-green-600" aria-label="Goal met" />}
                {c.label}
              </span>
              <span className="text-ink-soft">
                <span className="font-semibold text-ink">{fmt(c, c.value)}</span> / {fmt(c, c.target)} goal
              </span>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-wash"
              role="progressbar"
              aria-label={c.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress(c))}
            >
              <div className={`h-full rounded-full ${c.met ? "bg-green-500" : "bg-brand"} transition-all`} style={{ width: `${progress(c)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
