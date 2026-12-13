"use client";

import Link from "next/link";
import { BadgeCheck, MessageSquare } from "lucide-react";
import { mediaUrl } from "@/lib/api";
import type { Conversation } from "@/lib/types";
import Avatar from "./Avatar";
import { relTime } from "./time";

export type InboxFilter = "all" | "traveling" | "hosting" | "unread";

const TABS: { id: InboxFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "traveling", label: "Traveling" },
  { id: "hosting", label: "Hosting" },
  { id: "unread", label: "Unread" },
];

export function matchesFilter(c: Conversation, f: InboxFilter, unread: number) {
  if (f === "traveling") return c.my_role === "guest";
  if (f === "hosting") return c.my_role === "host";
  if (f === "unread") return unread > 0;
  return true;
}

interface Props {
  convos: Conversation[] | null;
  error: string | null;
  onRetry: () => void;
  filter: InboxFilter;
  onFilter: (f: InboxFilter) => void;
  selectedId: number | null;
  meId: number;
}

export default function ConversationList({ convos, error, onRetry, filter, onFilter, selectedId, meId }: Props) {
  const unreadOf = (c: Conversation) => (c.id === selectedId ? 0 : c.unread_count);
  const totalUnread = (convos ?? []).filter((c) => unreadOf(c) > 0).length;
  const rows = (convos ?? []).filter((c) => matchesFilter(c, filter, unreadOf(c)));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-line px-5 pb-3 pt-5">
        <h1 className="text-[26px] font-semibold">Messages</h1>
        <div role="tablist" aria-label="Filter conversations" className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id} role="tab" aria-selected={filter === t.id} onClick={() => onFilter(t.id)}
              className={`chip whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink ${filter === t.id ? "chip-active" : ""}`}
            >
              {t.label}{t.id === "unread" && totalUnread > 0 ? ` (${totalUnread})` : ""}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {error && !convos ? (
          <div className="p-8 text-center">
            <p className="font-semibold">Couldn&apos;t load your messages</p>
            <p className="mt-1 text-sm text-ink-soft">{error}</p>
            <button onClick={onRetry} className="btn-outline mt-4">Try again</button>
          </div>
        ) : !convos ? (
          <ul aria-label="Loading conversations">
            {Array.from({ length: 6 }).map((_, i) => (
              <li key={i} className="flex gap-3 border-b border-line px-5 py-4">
                <div className="skeleton h-12 w-12 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2 pt-1">
                  <div className="skeleton h-3.5 w-1/2 rounded" />
                  <div className="skeleton h-3 w-3/4 rounded" />
                  <div className="skeleton h-3 w-2/5 rounded" />
                </div>
              </li>
            ))}
          </ul>
        ) : convos.length === 0 ? (
          <div className="p-8 text-center">
            <MessageSquare size={32} className="mx-auto text-ink-soft" />
            <p className="mt-3 font-semibold">No messages yet</p>
            <p className="mt-1 text-sm text-ink-soft">
              Open any listing and use &ldquo;Message host&rdquo; to ask a question. Conversations with guests and hosts show up here.
            </p>
            <Link href="/" className="btn-dark mt-5 !px-5 !py-2.5 !text-sm">Browse stays</Link>
          </div>
        ) : rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink-soft">
            {filter === "unread" ? "You're all caught up — no unread messages." : "No conversations in this category."}
          </p>
        ) : (
          <ul>
            {rows.map((c) => {
              const unread = unreadOf(c);
              const active = c.id === selectedId;
              const last = c.last_message;
              const preview = last ? `${last.sender_id === meId ? "You: " : ""}${last.body}` : "No messages yet";
              return (
                <li key={c.id}>
                  <Link
                    href={`/messages?c=${c.id}`} replace scroll={false}
                    aria-current={active ? "true" : undefined}
                    className={`flex gap-3 border-b border-line px-5 py-4 transition hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${active ? "bg-wash" : ""}`}
                  >
                    <div className="relative">
                      <Avatar name={c.partner.name} url={c.partner.avatar_url} size={48} />
                      {unread > 0 && (
                        <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-brand" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={`flex min-w-0 items-center gap-1 truncate text-[15px] ${unread ? "font-semibold" : "font-medium"}`}>
                          <span className="truncate">{c.partner.name}</span>
                          {c.partner.is_superhost && <BadgeCheck size={14} className="shrink-0 text-brand" aria-label="Superhost" />}
                        </span>
                        <time className="shrink-0 text-xs text-ink-soft">{relTime(c.last_message_at)}</time>
                      </div>
                      <p className={`mt-0.5 line-clamp-1 text-sm ${unread ? "font-semibold text-ink" : "text-ink-soft"}`}>{preview}</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        {c.listing_image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={mediaUrl(c.listing_image)} alt="" className="h-5 w-5 shrink-0 rounded object-cover" />
                        )}
                        <span className="truncate text-xs text-ink-soft">{c.listing_title}</span>
                        <span className="shrink-0 rounded-full bg-wash px-2 py-0.5 text-[11px] font-semibold">
                          {c.my_role === "host" ? "Hosting" : "Traveling"}
                        </span>
                        {unread > 0 && (
                          <span className="ml-auto shrink-0 rounded-full bg-brand px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
                            {unread}<span className="sr-only"> unread</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
