"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import Modal from "@/components/Modal";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";

/** Gate for every host-only page: skeleton -> log in prompt -> become-a-host prompt -> children. */
export function HostGate({ children, title = "Host tools" }: { children: React.ReactNode; title?: string }) {
  const { user, ready, openLogin, setUser, toast } = useApp();
  const [busy, setBusy] = useState(false);

  if (!ready) {
    return (
      <main className="page-x pb-20 pt-10" aria-busy="true">
        <div className="skeleton mb-8 h-10 w-72 rounded-lg" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}
        </div>
      </main>
    );
  }
  if (!user) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-[32px] font-semibold">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-ink-soft">Log in to create and manage your listings, calendar and earnings.</p>
        <button className="btn-dark mt-6" onClick={openLogin}>Log in</button>
      </main>
    );
  }
  if (!user.is_host) {
    const become = async () => {
      setBusy(true);
      try {
        setUser(await api.becomeHost());
        toast("You're now a host. Welcome!");
      } catch (e) {
        toast(errorMessage(e, "Couldn't switch your account to hosting"), "error");
      } finally {
        setBusy(false);
      }
    };
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-[32px] font-semibold">Become a host</h1>
        <p className="mx-auto mt-2 max-w-md text-ink-soft">
          Your account is a guest account. Switch to hosting to list your place, manage bookings and track earnings.
        </p>
        <button className="btn-primary mt-6" onClick={become} disabled={busy}>
          {busy && <Loader2 size={16} className="mr-2 animate-spin" />} Become a host
        </button>
      </main>
    );
  }
  return <>{children}</>;
}

const TONES = {
  green: "bg-green-500",
  amber: "bg-amber-500",
  gray: "bg-ink-soft",
  brand: "bg-brand",
} as const;

/** Neutral pill with a coloured dot, readable in light and dark mode. */
export function StatusChip({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-wash px-2.5 py-1 text-xs font-semibold capitalize text-ink">
      <span className={`h-2 w-2 rounded-full ${TONES[tone]}`} aria-hidden />
      {children}
    </span>
  );
}

export function ConfirmDialog({
  open, title, children, confirmLabel, danger, onConfirm, onClose,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { if (!busy) { setError(null); onClose(); } };
  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      size="sm"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-outline" onClick={close} disabled={busy}>Cancel</button>
          <button type="button" className={danger ? "btn-primary !py-2.5 !text-sm" : "btn-dark !py-2.5 !text-sm"} onClick={go} disabled={busy}>
            {busy && <Loader2 size={14} className="mr-2 animate-spin" />}{confirmLabel}
          </button>
        </div>
      }
    >
      <div className="text-ink-soft">{children}</div>
      {error && <p role="alert" className="mt-4 rounded-lg border border-brand/40 bg-brand/10 p-3 text-sm text-ink">{error}</p>}
    </Modal>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-line p-8 text-center">
      <p className="font-semibold">{message}</p>
      {onRetry && <button className="btn-outline mt-4" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Stars({ value }: { value: number }) {
  return <span aria-label={`${value} out of 5`} className="tracking-tight text-ink">{"★".repeat(value)}<span className="text-ink-soft/40">{"★".repeat(Math.max(0, 5 - value))}</span></span>;
}
