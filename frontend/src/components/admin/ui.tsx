"use client";

import { useEffect, useState } from "react";

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

type Tone = "neutral" | "strong" | "soft";
const TONES: Record<Tone, string> = {
  neutral: "bg-wash text-ink",
  strong: "bg-brand text-white",
  soft: "border border-line text-ink-soft",
};

export function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}>
      {children}
    </span>
  );
}

/** Button that turns into an inline "Sure? Confirm / Cancel" group before running a (destructive) action. */
export function ConfirmButton({
  label, confirmLabel, onConfirm, danger = false, disabled = false, title,
}: {
  label: string;
  confirmLabel?: string;
  onConfirm: () => Promise<unknown> | unknown;
  danger?: boolean;
  disabled?: boolean;
  title?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!asking) {
    return (
      <button
        type="button" disabled={disabled} title={title} onClick={() => setAsking(true)}
        className="btn-outline !px-3.5 !py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        {label}
      </button>
    );
  }
  return (
    <span role="group" aria-label={`Confirm: ${label}`} className="inline-flex flex-wrap items-center gap-2">
      <span className="text-sm text-ink-soft">Are you sure?</span>
      <button
        type="button" disabled={busy} autoFocus
        onClick={async () => {
          setBusy(true);
          try { await onConfirm(); } finally { setBusy(false); setAsking(false); }
        }}
        className={`${danger ? "btn-primary" : "btn-dark"} !rounded-lg !px-3.5 !py-1.5 !text-sm`}
      >
        {busy ? "Working…" : confirmLabel ?? label}
      </button>
      <button type="button" disabled={busy} onClick={() => setAsking(false)} className="btn-outline !px-3.5 !py-1.5">Cancel</button>
    </span>
  );
}

export function RowSkeleton({ rows = 4, className = "h-20" }: { rows?: number; className?: string }) {
  return (
    <div className="space-y-3" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => <div key={i} className={`skeleton w-full rounded-2xl ${className}`} />)}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-2xl border border-line p-8 text-center" role="alert">
      <p className="font-semibold">Couldn&apos;t load this</p>
      <p className="mt-1 text-sm text-ink-soft">{message}</p>
      <button onClick={onRetry} className="btn-outline mt-4">Try again</button>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-ink-soft">{children}</p>;
}
