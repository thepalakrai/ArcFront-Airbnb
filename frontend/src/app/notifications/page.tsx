"use client";

import { Bell, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { NotificationIcon, notificationKindLabel, safeLink, timeAgo } from "@/components/NotificationMeta";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Notification } from "@/lib/types";

export default function NotificationsPage() {
  const { user, ready, openLogin, refreshCounts, toast } = useApp();
  const t = useT();
  const router = useRouter();
  const [items, setItems] = useState<Notification[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [marking, setMarking] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const page = await api.notifications({ limit: 100 });
      setItems(page.items);
      setUnread(page.unread);
    } catch (e) {
      setError(errorMessage(e, "Couldn't load your notifications"));
    }
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  if (!ready) {
    return (
      <main className="page-narrow max-w-[760px] py-10" aria-busy="true">
        <div className="skeleton h-9 w-56 rounded" />
        <div className="mt-8 space-y-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-20 w-full rounded-2xl" />)}
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="page-narrow flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
        <Bell size={36} className="text-ink-soft" />
        <h1 className="mt-4 text-[28px] font-semibold">Log in to see your notifications</h1>
        <p className="mt-2 max-w-md text-[15px] text-ink-soft">Bookings, messages, reviews and account updates all show up here.</p>
        <button onClick={openLogin} className="btn-primary mt-7">{t("nav.login", "Log in")}</button>
      </main>
    );
  }

  const open = async (n: Notification) => {
    if (!n.read) {
      setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, read: true } : x)) ?? null);
      setUnread((u) => Math.max(0, u - 1));
      try { await api.markNotificationRead(n.id); } catch { /* still navigate */ }
      refreshCounts();
    }
    const href = safeLink(n.link);
    if (href) router.push(href);
  };

  const markAll = async () => {
    setMarking(true);
    try {
      await api.markAllNotificationsRead();
      setItems((list) => list?.map((x) => ({ ...x, read: true })) ?? null);
      setUnread(0);
      refreshCounts();
      toast("All notifications marked as read");
    } catch (e) {
      toast(errorMessage(e, "Couldn't mark notifications as read"), "error");
    } finally {
      setMarking(false);
    }
  };

  const shown = items?.filter((n) => !onlyUnread || !n.read) ?? [];

  return (
    <main className="page-narrow max-w-[760px] py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-semibold tracking-tight">{t("nav.notifications", "Notifications")}</h1>
          <p className="mt-1 text-sm text-ink-soft">{unread ? `${unread} unread` : "You're all caught up"}</p>
        </div>
        <button onClick={markAll} disabled={!unread || marking} className="btn-outline gap-2">
          <CheckCheck size={16} /> Mark all as read
        </button>
      </div>

      <div className="mt-6 flex gap-2" role="group" aria-label="Filter notifications">
        <button onClick={() => setOnlyUnread(false)} aria-pressed={!onlyUnread} className={`chip ${!onlyUnread ? "chip-active" : ""}`}>All</button>
        <button onClick={() => setOnlyUnread(true)} aria-pressed={onlyUnread} className={`chip ${onlyUnread ? "chip-active" : ""}`}>Unread</button>
      </div>

      <div className="mt-6">
        {error && (
          <div role="alert" className="rounded-2xl border border-line p-8 text-center">
            <p className="text-ink-soft">{error}</p>
            <button onClick={load} className="btn-outline mt-4">Try again</button>
          </div>
        )}

        {!error && items === null && (
          <div className="space-y-3" aria-busy="true" aria-label="Loading notifications">
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-20 w-full rounded-2xl" />)}
          </div>
        )}

        {!error && items && shown.length === 0 && (
          <div className="rounded-2xl border border-line px-6 py-16 text-center">
            <Bell size={34} className="mx-auto text-ink-soft" />
            <h2 className="mt-4 text-lg font-semibold">{onlyUnread && items.length ? "No unread notifications" : "No notifications yet"}</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-ink-soft">
              {onlyUnread && items.length ? "Everything has been read." : "When something happens with your bookings, messages or reviews, you'll see it here."}
            </p>
          </div>
        )}

        {!error && shown.length > 0 && (
          <ul className="overflow-hidden rounded-2xl border border-line">
            {shown.map((n) => (
              <li key={n.id} className="border-b border-line last:border-b-0">
                <button
                  onClick={() => open(n)}
                  className={`flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-wash focus-visible:bg-wash focus-visible:outline-none ${n.read ? "" : "bg-wash/60"}`}
                >
                  <NotificationIcon kind={n.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-xs text-ink-soft">
                      <span className="font-semibold uppercase tracking-wide">{notificationKindLabel(n.kind)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{timeAgo(n.created_at)}</span>
                    </span>
                    <span className={`mt-0.5 block leading-snug ${n.read ? "" : "font-semibold"}`}>{n.title}</span>
                    {n.body && <span className="mt-0.5 block text-sm text-ink-soft">{n.body}</span>}
                  </span>
                  {!n.read && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
