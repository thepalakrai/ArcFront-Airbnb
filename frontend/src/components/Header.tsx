"use client";

import { Globe, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { Logo } from "./Logo";
import SearchBar from "./SearchBar";

const NAV_TABS = [
  { key: "all", label: "All", href: "/", icon: "/icons/globe.png" },
  { key: "homes", label: "Homes", href: "/homes", icon: "/icons/house.png" },
  { key: "experiences", label: "Experiences", href: "/experiences", icon: "/icons/balloon.png" },
  { key: "services", label: "Services", href: "/services", icon: "/icons/bell.png" },
];

function UserMenu() {
  const { user, openLogin, switchUser, openLanguage } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const go = (href: string) => { setOpen(false); router.push(href); };
  const item = "block w-full px-4 py-2.5 text-left text-sm hover:bg-wash";
  const circle = "flex h-10 w-10 items-center justify-center rounded-full bg-[#ebebeb] transition hover:bg-[#dcdcdc]";

  return (
    <div className="relative flex items-center gap-2" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={circle}
        aria-label={user ? `Account menu for ${user.name}` : "Log in or sign up"}
        aria-expanded={open}
      >
        {user ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatar_url} alt="" className="h-8 w-8 rounded-full bg-wash object-cover" />
        ) : (
          <svg viewBox="0 0 32 32" className="h-5 w-5 fill-ink-soft"><path d="M16 17c3 0 5.4-2.4 5.4-5.4S19 6.2 16 6.2s-5.4 2.4-5.4 5.4S13 17 16 17Zm0 2c-4.6 0-9.4 2.4-9.4 5.7V27h18.8v-2.3c0-3.3-4.8-5.7-9.4-5.7Z" /></svg>
        )}
      </button>
      <button onClick={() => setOpen((o) => !o)} className={circle} aria-label="Open menu" aria-expanded={open}>
        <Menu size={17} />
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-[60] w-64 animate-fadeIn overflow-hidden rounded-xl bg-white py-2 shadow-pop">
          {user && (
            <>
              <div className="border-b border-line px-4 pb-2 pt-1">
                <div className="font-semibold">{user.name}</div>
                <div className="text-xs text-ink-soft">{user.is_host ? "Host account" : "Guest account"}</div>
              </div>
              <button className={`${item} font-semibold`} onClick={() => go("/trips")}>Trips</button>
              <button className={`${item} font-semibold`} onClick={() => go("/wishlists")}>Wishlists</button>
              <button className={`${item} font-semibold`} onClick={() => go("/messages")}>Messages</button>
              {user.is_host && <button className={item} onClick={() => go("/host")}>Manage listings</button>}
              <button className={item} onClick={() => { setOpen(false); openLogin(); }}>Use a different profile</button>
              <button className={item} onClick={() => { setOpen(false); switchUser(null); router.push("/"); }}>Log out</button>
              <div className="my-1 border-t border-line" />
            </>
          )}

          <button className={item} onClick={() => { setOpen(false); openLanguage(); }}>Languages &amp; currency</button>
          <button className={item} onClick={() => go("/help")}>Help Centre</button>
          <div className="my-1 border-t border-line" />
          <button className={`${item} font-semibold`} onClick={() => go("/host")}>
            Become a host
            <span className="mt-0.5 block text-xs font-normal text-ink-soft">It&apos;s easy to start hosting and earn extra income.</span>
          </button>
          <button className={item} onClick={() => go("/host")}>Refer a host</button>
          <button className={item} onClick={() => go("/host")}>Find a co-host</button>
          <div className="my-1 border-t border-line" />
          {user ? (
            <button className={`${item} font-semibold`} onClick={() => go("/account-settings")}>Your account</button>
          ) : (
            <button className={`${item} font-semibold`} onClick={() => { setOpen(false); openLogin(); }}>Log in or sign up</button>
          )}
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const { user, openLogin, openLanguage } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const isHome = pathname === "/";
  const [progress, setProgress] = useState(0);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      const y = Math.max(0, window.scrollY);
      setProgress(Math.min(1, y / 110));
      if (y > 24) setExpanded(false);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(() => { raf = 0; update(); });
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const p = expanded ? 0 : progress;
  const activeTab = pathname.startsWith("/experiences") ? "experiences"
    : pathname.startsWith("/services") ? "services"
    : pathname.startsWith("/homes") ? "homes" : "all";
  const hostCta = () => {
    if (!user) return openLogin();
    router.push("/host");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-white transition-shadow duration-300">
      <div className="page-x">
        <div className="relative flex h-[76px] items-center justify-between gap-4">
          <Logo />

          <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-full items-center justify-center md:flex">
            <nav
              aria-label="Sections"
              className="absolute flex items-center gap-5 transition-all duration-150 ease-out lg:gap-9"
              style={{ opacity: 1 - p, transform: `translateY(${-8 * p}px)`, pointerEvents: p > 0.55 ? "none" : "auto" }}
            >
              {NAV_TABS.map(({ key, label, href, icon }) => {
                const on = activeTab === key;
                return (
                  <Link
                    key={key} href={href}
                    className={`group flex items-center gap-2 border-b-2 px-1 pb-3 pt-2 text-sm font-semibold transition ${on ? "border-ink text-ink" : "border-transparent text-ink-soft hover:border-line hover:text-ink"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={icon} alt="" className={`h-9 w-9 shrink-0 object-contain transition ${on ? "" : "opacity-85 group-hover:opacity-100"}`} />
                    <span className="whitespace-nowrap">{label}</span>
                  </Link>
                );
              })}
            </nav>

            <div
              className="absolute transition-all duration-150 ease-out"
              style={{ opacity: p, transform: `translateY(${8 * (1 - p)}px) scale(${0.97 + 0.03 * p})`, pointerEvents: p > 0.45 ? "auto" : "none" }}
            >
              <Suspense fallback={<div className="h-12 w-[380px] rounded-full border border-line" />}>
                <SearchBar compact onExpand={() => isHome ? setExpanded(true) : router.push("/")} />
              </Suspense>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button onClick={hostCta} className="hidden rounded-full px-4 py-3 text-sm font-semibold hover:bg-wash lg:block">
              {user?.is_host ? "Switch to hosting" : "Become a host"}
            </button>
            <button
              aria-label="Language and region" onClick={openLanguage}
              className="hidden overflow-hidden rounded-full transition-all duration-150 hover:bg-wash lg:block"
              style={{
                maxWidth: `${44 * (1 - p)}px`, opacity: 1 - p,
                paddingLeft: `${12 * (1 - p)}px`, paddingRight: `${12 * (1 - p)}px`,
                pointerEvents: p > 0.5 ? "none" : "auto",
              }}
            >
              <Globe size={16} />
            </button>
            <UserMenu />
          </div>
        </div>

        <div
          className="overflow-hidden transition-all duration-150 ease-out"
          style={{ maxHeight: isHome ? `${112 * (1 - p)}px` : "0px", opacity: isHome ? 1 - p : 0 }}
        >
          <div className="pb-6 pt-5">
            <Suspense fallback={<div className="mx-auto h-16 max-w-[820px] rounded-full border border-line" />}>
              <SearchBar />
            </Suspense>
          </div>
        </div>

        <nav className="flex items-center justify-around border-t border-line py-2 transition-opacity duration-150 md:hidden" style={{ opacity: 1 - 0.4 * p }} aria-label="Sections mobile">
          {NAV_TABS.map(({ key, label, href, icon }) => (
            <Link key={key} href={href} className={`flex flex-col items-center gap-1 text-[11px] font-medium ${activeTab === key ? "text-ink" : "text-ink-soft"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={icon} alt="" className={`h-7 w-7 object-contain ${activeTab === key ? "" : "opacity-75"}`} />
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
