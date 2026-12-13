"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Notification } from "@/lib/types";
import { NotificationIcon, safeLink, timeAgo } from "./NotificationMeta";

export default function NotificationBell() {
  const { unreadNotifications, refreshCounts, toast } = useApp();
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const page = await api.notifications({ limit: 6 });
      setItems(page.items);
    } catch (e) {
      setLoadError(errorMessage(e, "Couldn't load notifications"));
    }
  }, []);

  // fetch fresh items each time the dropdown opens
  useEffect(() => {
    if (open) load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); btnRef.current?.focus(); }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openItem = async (n: Notification) => {
    setOpen(false);
    if (!n.read) {
      setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, read: true } : x)) ?? null);
      try { await api.markNotificationRead(n.id); } catch { /* navigation still works */ }
      refreshCounts();
    }
    const href = safeLink(n.link);
    if (href) router.push(href);
  };

  const markAll = async () => {
    try {
      await api.markAllNotificationsRead();
      setItems((list) => list?.map((x) => ({ ...x, read: true })) ?? null);
      refreshCounts();
    } catch (e) {
      toast(errorMessage(e, "Couldn't mark notifications as read"), "error");
    }
  };

  const badge = unreadNotifications > 99 ? "99+" : String(unreadNotifications);

  return (
    <div className="relative" ref={ref}>
      <button
        ref={btnRef} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true"
        aria-label={unreadNotifications ? `${t("nav.notifications", "Notifications")}, ${unreadNotifications} unread` : t("nav.notifications", "Notifications")}
        className="relative flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
      >
        <Bell size={19} />
        {unreadNotifications > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold leading-none text-white">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-[60] w-[min(380px,calc(100vw-2rem))] animate-fadeIn overflow-hidden rounded-2xl bg-white shadow-pop" role="region" aria-label={t("nav.notifications", "Notifications")}>
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <h2 className="font-semibold">{t("nav.notifications", "Notifications")}</h2>
            <button
              onClick={markAll} disabled={!unreadNotifications}
              className="text-xs font-semibold underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-40"
            >
              Mark all read
            </button>
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {items === null && !loadError && (
              <div className="space-y-3 p-4" aria-busy="true" aria-label="Loading notifications">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3">
                    <div className="skeleton h-10 w-10 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2"><div className="skeleton h-3.5 w-3/4 rounded" /><div className="skeleton h-3 w-1/2 rounded" /></div>
                  </div>
                ))}
              </div>
            )}
            {loadError && (
              <div className="p-5 text-center text-sm">
                <p className="text-ink-soft">{loadError}</p>
                <button onClick={load} className="mt-2 font-semibold underline">Try again</button>
              </div>
            )}
            {items?.length === 0 && (
              <div className="px-5 py-10 text-center">
                <Bell size={28} className="mx-auto text-ink-soft" />
                <p className="mt-3 font-semibold">You&apos;re all caught up</p>
                <p className="mt-1 text-sm text-ink-soft">New booking, message and review updates will show up here.</p>
              </div>
            )}
            {items?.map((n) => (
              <button
                key={n.id} onClick={() => openItem(n)}
                className={`flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left transition last:border-b-0 hover:bg-wash focus-visible:bg-wash focus-visible:outline-none ${n.read ? "" : "bg-wash/60"}`}
              >
                <NotificationIcon kind={n.kind} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm leading-snug ${n.read ? "" : "font-semibold"}`}>{n.title}</span>
                  {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-ink-soft">{n.body}</span>}
                  <span className="mt-1 block text-xs text-ink-soft">{timeAgo(n.created_at)}</span>
                </span>
                {!n.read && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
              </button>
            ))}
          </div>

          <Link
            href="/notifications" onClick={() => setOpen(false)}
            className="block border-t border-line px-4 py-3 text-center text-sm font-semibold hover:bg-wash"
          >
            View all
          </Link>
        </div>
      )}
    </div>
  );
}
