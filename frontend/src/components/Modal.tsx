"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
}

const SIZES = { sm: "max-w-[440px]", md: "max-w-[568px]", lg: "max-w-[780px]" };
const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({ open, onClose, title, children, footer, size = "md" }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  // keep the latest onClose without re-running the effects below on every parent render
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Escape closes, Tab stays inside the dialog, page scroll is locked while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== "Tab" || !dialog.current) return;
      const items = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialog.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // move focus into the dialog on open, give it back to the trigger on close
  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      const el = dialog.current;
      if (el && !el.contains(document.activeElement)) {
        (el.querySelector<HTMLElement>("[data-autofocus]") ?? el).focus();
      }
    }, 0);
    return () => { window.clearTimeout(t); trigger?.focus?.(); };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 animate-fadeIn sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
        className={`flex max-h-[92vh] w-full ${SIZES[size]} animate-slideUp flex-col overflow-hidden rounded-t-3xl bg-white shadow-pop outline-none sm:rounded-2xl`}
      >
        <div className="relative flex items-center justify-center border-b border-line px-6 py-4">
          <button onClick={onClose} aria-label="Close" className="absolute left-4 rounded-full p-2 hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink">
            <X size={16} />
          </button>
          <h2 className="text-base font-semibold">{title}</h2>
        </div>
        <div className="overflow-y-auto px-6 py-6">{children}</div>
        {footer && <div className="border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}
