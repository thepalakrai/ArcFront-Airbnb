"use client";

import { Globe, MailWarning, Menu, MessageCircle, Moon, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { Logo } from "./Logo";
import NotificationBell from "./NotificationBell";
import SearchBar from "./SearchBar";

const NAV_TABS = [
  { key: "all", label: "All", href: "/", icon: "/icons/globe.png" },
  { key: "homes", label: "Homes", href: "/homes", icon: "/icons/house.png" },
  { key: "experiences", label: "Experiences", href: "/experiences", icon: "/icons/balloon.png" },
  { key: "services", label: "Services", href: "/services", icon: "/icons/bell.png" },
];

/** "Become a host" flow shared by the header button and the menu. */
function useHostAction() {
  const { user, setUser, openLogin, toast } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (after?: () => void) => {
    after?.();
    if (!user) return openLogin();
    if (user.is_host) return router.push("/host");
    if (busy) return;
    setBusy(true);
    try {
      setUser(await api.becomeHost());
      toast("You're now a host. Let's list your first place!");
      router.push("/host/new");
    } catch (e) {
      toast(errorMessage(e, "Couldn't switch your account to hosting"), "error");
    } finally {
      setBusy(false);
    }
  };
  return { run, busy };
}

function CountBadge({ n, className = "" }: { n: number; className?: string }) {
  if (n <= 0) return null;
  return (
    <span className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold leading-none text-white ${className}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

function MessagesLink() {
  const { unreadMessages } = useApp();
  const t = useT();
  return (
    <Link
      href="/messages"
      aria-label={unreadMessages ? `${t("nav.messages", "Messages")}, ${unreadMessages} unread` : t("nav.messages", "Messages")}
      className="relative flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
    >
      <MessageCircle size={19} />
      <CountBadge n={unreadMessages} className="absolute right-0.5 top-0.5" />
    </Link>
  );
}

function UserMenu() {
  const { user, openLogin, openLanguage, logout, unreadMessages, unreadNotifications, theme, toggleTheme } = useApp();
  const t = useT();
  const router = useRouter();
  const host = useHostAction();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); toggleRef.current?.focus(); }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  const item = "flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-wash focus-visible:bg-wash focus-visible:outline-none";
  const circle = "flex h-10 w-10 items-center justify-center rounded-full bg-[#ebebeb] transition hover:bg-[#dcdcdc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink";
  const divider = <div className="my-1 border-t border-line" role="separator" />;
  const link = (href: string, label: string, opts: { bold?: boolean; badge?: number } = {}) => (
    <Link href={href} role="menuitem" onClick={close} className={`${item} ${opts.bold ? "font-semibold" : ""}`}>
      {label}
      <CountBadge n={opts.badge ?? 0} />
    </Link>
  );

  return (
    <div className="relative flex items-center gap-2" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={circle}
        aria-label={user ? `Account menu for ${user.name}` : t("nav.login", "Log in")}
        aria-expanded={open} aria-haspopup="menu"
      >
        {user ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatar_url} alt="" className="h-8 w-8 rounded-full bg-wash object-cover" />
        ) : (
          <svg viewBox="0 0 32 32" className="h-5 w-5 fill-ink-soft" aria-hidden="true"><path d="M16 17c3 0 5.4-2.4 5.4-5.4S19 6.2 16 6.2s-5.4 2.4-5.4 5.4S13 17 16 17Zm0 2c-4.6 0-9.4 2.4-9.4 5.7V27h18.8v-2.3c0-3.3-4.8-5.7-9.4-5.7Z" /></svg>
        )}
      </button>
      <button ref={toggleRef} onClick={() => setOpen((o) => !o)} className={circle} aria-label="Open menu" aria-expanded={open} aria-haspopup="menu">
        <Menu size={17} />
      </button>

      {open && (
        <div role="menu" aria-label="Account menu" className="absolute right-0 top-12 z-[60] w-64 animate-fadeIn overflow-hidden rounded-xl bg-white py-2 shadow-pop">
          {user ? (
            <>
              <Link href={`/users/${user.id}`} role="menuitem" onClick={close} className="block border-b border-line px-4 pb-2 pt-1 hover:bg-wash">
                <div className="truncate font-semibold">{user.name}</div>
                <div className="text-xs text-ink-soft">
                  {user.is_admin ? "Admin" : user.is_superhost ? "Superhost" : user.is_host ? "Host account" : "Guest account"}
                  {" · "}View profile
                </div>
              </Link>
              {link("/trips", t("nav.trips", "Trips"), { bold: true })}
              {link("/wishlists", t("nav.wishlists", "Wishlists"), { bold: true })}
              {link("/messages", t("nav.messages", "Messages"), { bold: true, badge: unreadMessages })}
              {link("/notifications", t("nav.notifications", "Notifications"), { bold: true, badge: unreadNotifications })}
              {divider}
              {user.is_host
                ? link("/host", t("nav.dashboard", "Host dashboard"))
                : (
                  <button role="menuitem" className={item} disabled={host.busy} onClick={() => host.run(close)}>
                    <span>
                      {host.busy ? "Setting up…" : t("nav.host", "Become a host")}
                      <span className="mt-0.5 block text-xs font-normal text-ink-soft">It&apos;s easy to start hosting and earn extra income.</span>
                    </span>
                  </button>
                )}
              {user.is_admin && link("/admin", t("nav.admin", "Admin"))}
              {link("/account-settings", t("nav.account", "Account settings"))}
              {divider}
            </>
          ) : (
            <>
              <button role="menuitem" className={`${item} font-semibold`} onClick={() => { close(); openLogin(); }}>{t("nav.login", "Log in")}</button>
              {link("/signup", t("nav.signup", "Sign up"))}
              {divider}
              <button role="menuitem" className={item} onClick={() => host.run(close)}>
                <span>
                  {t("nav.host", "Become a host")}
                  <span className="mt-0.5 block text-xs font-normal text-ink-soft">It&apos;s easy to start hosting and earn extra income.</span>
                </span>
              </button>
              {divider}
            </>
          )}

          <button role="menuitem" className={item} onClick={() => { close(); toggleTheme(); }}>
            <span className="flex items-center gap-2">
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </span>
          </button>
          <button role="menuitem" className={item} onClick={() => { close(); openLanguage(); }}>Language &amp; currency</button>
          {link("/identity-verification", "Identity verification")}
          {link("/help", t("nav.help", "Help Center"))}
          {user && (
            <>
              {divider}
              <button role="menuitem" className={`${item} font-semibold`} onClick={() => { close(); logout(); router.push("/"); }}>
                {t("nav.logout", "Log out")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const VERIFY_DISMISS_KEY = "stayly_verify_banner_dismissed";

/** Thin bar shown under the header while the logged-in user's email is unverified. */
function VerifyBanner() {
  const { user, toast } = useApp();
  const [dismissed, setDismissed] = useState(true); // true until sessionStorage has been read (avoids a flash)
  const [busy, setBusy] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);

  useEffect(() => {
    try { setDismissed(window.sessionStorage.getItem(VERIFY_DISMISS_KEY) === "1"); } catch { setDismissed(false); }
  }, []);

  if (!user || user.email_verified || dismissed) return null;

  const resend = async () => {
    setBusy(true);
    try {
      const res = await api.resendVerification();
      setDevToken(res.dev_token);
      toast(res.message, "success");
    } catch (e) {
      toast(errorMessage(e, "Couldn't send the verification link"), "error");
    } finally {
      setBusy(false);
    }
  };
  const dismiss = () => {
    setDismissed(true);
    try { window.sessionStorage.setItem(VERIFY_DISMISS_KEY, "1"); } catch { /* ignore */ }
  };

  return (
    <div role="status" className="border-b border-line bg-wash">
      <div className="page-x flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2 text-center text-[13px]">
        <MailWarning size={15} className="shrink-0 text-brand" aria-hidden="true" />
        <span>Please verify your email address ({user.email}) to get the verified badge.</span>
        <button onClick={resend} disabled={busy} className="font-semibold underline disabled:opacity-50">
          {busy ? "Sending…" : "Resend"}
        </button>
        {devToken && (
          <Link href={`/verify-email?token=${encodeURIComponent(devToken)}`} className="font-semibold text-brand-dark underline">
            Dev mode: verify now
          </Link>
        )}
        <button onClick={dismiss} aria-label="Dismiss" className="rounded-full p-1 transition hover:bg-line focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}

export default function Header() {
  const { user, openLanguage, theme, toggleTheme } = useApp();
  const t = useT();
  const host = useHostAction();
  const pathname = usePathname();
  const [progress, setProgress] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  // Publish the header's live height (it collapses while scrolling) so sticky bars below it can sit flush against it
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--header-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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

  return (
    <>
    <header ref={headerRef} className="sticky top-0 z-50 border-b border-line bg-white transition-shadow duration-300">
      <div className="page-x">
        <div className="relative flex h-16 items-center justify-between gap-4 md:h-[76px]">
          <Logo />

          <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-full items-center justify-center md:flex">
            <nav
              aria-label="Sections"
              className="absolute flex items-center gap-5 transition-all duration-150 ease-out lg:gap-6 xl:gap-9"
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
                <SearchBar compact onExpand={() => setExpanded(true)} />
              </Suspense>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => host.run()} disabled={host.busy}
              className="hidden rounded-full px-4 py-3 text-sm font-semibold hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-60 min-[1600px]:block"
            >
              {user?.is_host ? t("nav.dashboard", "Host dashboard") : t("nav.host", "Become a host")}
            </button>
            <button
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              onClick={toggleTheme}
              className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              aria-label="Language and region" onClick={openLanguage}
              className="hidden overflow-hidden rounded-full transition-all duration-150 hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink lg:block"
              style={{
                maxWidth: `${44 * (1 - p)}px`, opacity: 1 - p,
                paddingLeft: `${12 * (1 - p)}px`, paddingRight: `${12 * (1 - p)}px`,
                pointerEvents: p > 0.5 ? "none" : "auto",
              }}
            >
              <Globe size={16} />
            </button>
            {user && <MessagesLink />}
            {user && <NotificationBell />}
            <UserMenu />
          </div>
        </div>

        <div
          // clip only while collapsing; at rest the Where/When/Who panels must be free to hang below the bar
          className={`transition-all duration-150 ease-out ${p > 0 ? "overflow-hidden" : "overflow-visible"}`}
          style={{ maxHeight: `${112 * (1 - p)}px`, opacity: 1 - p }}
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
    <VerifyBanner />
    </>
  );
}
