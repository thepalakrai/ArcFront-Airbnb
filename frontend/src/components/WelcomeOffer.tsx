"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useT } from "@/lib/i18n";

// Landing on one of the header tabs opens the offer straight away (first load only)
const TAB_PATHS = ["/", "/homes", "/experiences", "/services"];
// ...and it comes back every 5 minutes for as long as a logged-out visitor stays on the site
const REPEAT_MS = 5 * 60 * 1000;
const NO_NAG = ["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/checkout"];

/** Promo for logged-out visitors. The 10% is a real discount: see services.welcome_pct on the API. */
export default function WelcomeOffer() {
  const { user, ready, openLogin, loginOpen } = useApp();
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const cta = useRef<HTMLButtonElement>(null);

  // shown once, straight away, when the site is first opened: switching tabs afterwards does not bring it back
  const shownFirst = useRef(false);
  useEffect(() => {
    if (!ready || user || shownFirst.current) return;
    shownFirst.current = true;
    if (TAB_PATHS.includes(pathname)) setOpen(true);
  }, [ready, user, pathname]);

  // the timer must survive page changes, so it reads the current path through a ref instead of restarting
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  useEffect(() => {
    if (!ready || user) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;     // don't stack popups up behind a background tab
      if (NO_NAG.some((p) => pathRef.current.startsWith(p))) return;
      setOpen(true);
    }, REPEAT_MS);
    return () => window.clearInterval(id);
  }, [ready, user]);

  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    cta.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  if (!open || user || loginOpen) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4 animate-fadeIn" onMouseDown={close}>
      <div
        role="dialog" aria-modal="true" aria-labelledby="welcome-offer-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="relative w-full max-w-[480px] animate-slideUp overflow-hidden rounded-[30px] bg-white shadow-pop"
      >
        <button onClick={close} aria-label={t("common.close", "Close")} className="absolute right-[3.5%] top-[2.8%] z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#f7f7f7] text-ink transition hover:bg-[#ebebeb] sm:h-[34px] sm:w-[34px]">
          <X size={18} />
        </button>
        {/* proportions follow the supplied design (960 x 908): pink wash on top, villa centred over it */}
        <div className="relative w-full" style={{ aspectRatio: "960 / 505", background: "linear-gradient(to bottom, #f6d1e2, #fff 68%)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/welcome-villa.jpg" alt="" width={475} height={455} draggable={false}
            className="absolute select-none"
            style={{
              left: "24.8%", top: "3%", width: "50.5%", height: "auto",
              // the JPEG has its own pale backdrop: fade the edges so it melts into the wash
              WebkitMaskImage: "linear-gradient(to right, transparent, #000 12%, #000 88%, transparent), linear-gradient(to bottom, transparent, #000 10%, #000 90%, transparent)",
              maskImage: "linear-gradient(to right, transparent, #000 12%, #000 88%, transparent), linear-gradient(to bottom, transparent, #000 10%, #000 90%, transparent)",
              WebkitMaskComposite: "source-in", maskComposite: "intersect",
            }}
          />
        </div>
        <div className="px-6 pb-6 pt-2 text-center">
          <h2 id="welcome-offer-title" className="text-[26px] font-bold leading-tight tracking-tight text-[#242424] sm:text-[28px]">
            {t("offer.title", "Take 10% off your next stay")}
          </h2>
          <p className="mt-2 text-[15px] text-[#707070]">{t("offer.sub", "For new guests: applied automatically to your first booking.")}</p>
          <Link href="/help/article/217" onClick={close} className="mt-1 inline-block text-[15px] font-semibold text-[#707070] underline">
            {t("offer.terms", "Terms apply")}
          </Link>
          <button
            ref={cta}
            onClick={() => { close(); openLogin(); }}
            className="mt-7 w-full rounded-[14px] py-[15px] text-[15.5px] font-bold text-white transition hover:brightness-95 active:scale-[0.99]"
            style={{ background: "linear-gradient(to right, #f0194d, #df0066)" }}
          >
            {t("offer.cta", "Log in to claim offer")}
          </button>
        </div>
      </div>
    </div>
  );
}
