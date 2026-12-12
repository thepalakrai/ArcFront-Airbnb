"use client";

import { X } from "lucide-react";
import { useEffect } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
}

const SIZES = { sm: "max-w-[440px]", md: "max-w-[568px]", lg: "max-w-[780px]" };

export default function Modal({ open, onClose, title, children, footer, size = "md" }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 animate-fadeIn sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`flex max-h-[92vh] w-full ${SIZES[size]} animate-slideUp flex-col overflow-hidden rounded-t-3xl bg-white shadow-pop sm:rounded-2xl`}
      >
        <div className="relative flex items-center justify-center border-b border-line px-6 py-4">
          <button onClick={onClose} aria-label="Close" className="absolute left-4 rounded-full p-2 hover:bg-wash">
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
