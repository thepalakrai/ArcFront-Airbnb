"use client";

import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useApp } from "@/context/AppContext";

const ICON = {
  success: <CheckCircle2 size={20} className="text-green-600" />,
  error: <XCircle size={20} className="text-brand-dark" />,
  info: <Info size={20} className="text-ink-soft" />,
};

export default function Toaster() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-[200] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex animate-slideUp items-center gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-pop">
          <span className="shrink-0 rounded-full bg-white">{ICON[t.kind]}</span>
          <span className="flex-1">{t.message}</span>
          <button onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
