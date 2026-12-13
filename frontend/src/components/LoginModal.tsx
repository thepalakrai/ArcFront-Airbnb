"use client";

import { X } from "lucide-react";
import { useEffect } from "react";
import { useApp } from "@/context/AppContext";
import AuthContent from "./AuthContent";

export default function LoginModal() {
  const { loginOpen, closeLogin } = useApp();

  useEffect(() => {
    if (!loginOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeLogin();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [loginOpen, closeLogin]);

  if (!loginOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 animate-fadeIn" onMouseDown={closeLogin}>
      <div
        role="dialog" aria-modal="true" aria-label="Log in or sign up"
        onMouseDown={(e) => e.stopPropagation()}
        className="no-scrollbar relative max-h-[92vh] w-full max-w-[520px] animate-slideUp overflow-y-auto rounded-3xl bg-white px-8 pb-9 pt-12 shadow-pop sm:px-10"
      >
        <button onClick={closeLogin} aria-label="Close" className="absolute right-5 top-5 rounded-full p-1.5 transition hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink">
          <X size={18} />
        </button>
        <AuthContent onDone={closeLogin} />
      </div>
    </div>
  );
}
