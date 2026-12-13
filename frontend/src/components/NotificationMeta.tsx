"use client";

import { Bell, CalendarCheck, Info, MessageCircle, Star, UserRound } from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";

const KINDS: Record<string, { icon: typeof Bell; label: string }> = {
  booking: { icon: CalendarCheck, label: "Booking" },
  message: { icon: MessageCircle, label: "Message" },
  review: { icon: Star, label: "Review" },
  account: { icon: UserRound, label: "Account" },
  system: { icon: Info, label: "Update" },
};

export function NotificationIcon({ kind, size = 18 }: { kind: string; size?: number }) {
  const Icon = KINDS[kind]?.icon ?? Bell;
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-wash text-ink" aria-hidden="true">
      <Icon size={size} />
    </span>
  );
}

export const notificationKindLabel = (kind: string) => KINDS[kind]?.label ?? "Notification";

/** API timestamps are naive UTC ("2026-01-01T10:00:00"); make sure they're parsed as UTC. */
export function parseServerDate(s: string): Date {
  const hasZone = /([zZ]|[+-]\d\d:?\d\d)$/.test(s);
  return new Date(hasZone ? s : `${s}Z`);
}

export function timeAgo(s: string): string {
  const d = parseServerDate(s);
  if (Number.isNaN(d.getTime())) return "";
  if (Date.now() - d.getTime() < 45_000) return "just now";
  return `${formatDistanceToNowStrict(d)} ago`;
}

/** Only follow internal links coming back from the API. */
export const safeLink = (link: string) => (link.startsWith("/") && !link.startsWith("//") ? link : "");
