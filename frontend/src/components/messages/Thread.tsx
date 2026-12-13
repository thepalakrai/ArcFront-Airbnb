"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef } from "react";
import { ArrowLeft, BadgeCheck, Send } from "lucide-react";
import { mediaUrl } from "@/lib/api";
import type { ChatMessage, Conversation } from "@/lib/types";
import Avatar from "./Avatar";
import { clockTime, dayKey, dayLabel } from "./time";

export type UiMessage = ChatMessage & { pending?: boolean };

export const MAX_LEN = 2000;

export const QUICK_REPLIES = [
  "Thanks for your booking! Let me know your arrival time.",
  "Yes, that's available.",
  "Check-in is from 3 PM with self check-in.",
  "Happy to help — anything else you'd like to know?",
];

interface Props {
  conv: Conversation | null;
  messages: UiMessage[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  meId: number;
  onBack: () => void;
  text: string;
  setText: (v: string | ((cur: string) => string)) => void;
  onSend: () => void;
  sending: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement>;
}

export default function Thread({
  conv, messages, loading, error, onRetry, meId, onBack, text, setText, onSend, sending, inputRef,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const lastConv = useRef<number | null>(null);

  const last = messages[messages.length - 1];
  // Scroll to the bottom when a thread opens or I send; otherwise only if the reader is already near the bottom.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !conv) return;
    const opened = lastConv.current !== conv.id;
    if (opened && messages.length === 0) return; // wait for the first load
    if (opened || nearBottom.current || last?.sender_id === meId) {
      el.scrollTop = el.scrollHeight;
      nearBottom.current = true;
    }
    lastConv.current = conv.id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conv?.id, messages.length, last?.id]);

  // auto-grow the composer
  useEffect(() => {
    const ta = inputRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 140)}px`;
  }, [text, inputRef, conv?.id]);

  const onScroll = () => {
    const el = scroller.current;
    if (el) nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  const header = (
    <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
      <button
        onClick={onBack} aria-label="Back to conversations"
        className="-ml-1 rounded-full p-2 hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink md:hidden"
      >
        <ArrowLeft size={20} />
      </button>
      {conv ? (
        <>
          <Link href={`/users/${conv.partner.id}`} aria-label={`${conv.partner.name}'s profile`} className="shrink-0">
            <Avatar name={conv.partner.name} url={conv.partner.avatar_url} size={44} />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Link href={`/users/${conv.partner.id}`} className="truncate font-semibold hover:underline">{conv.partner.name}</Link>
              {conv.partner.is_superhost && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-wash px-2 py-0.5 text-[11px] font-semibold">
                  <BadgeCheck size={12} className="text-brand" /> Superhost
                </span>
              )}
              <span className="shrink-0 rounded-full bg-wash px-2 py-0.5 text-[11px] font-semibold">
                {conv.my_role === "host" ? "Hosting" : "Traveling"}
              </span>
            </div>
            <Link href={`/listings/${conv.listing_id}`} className="mt-0.5 block truncate text-sm text-ink-soft hover:text-ink hover:underline">
              {conv.listing_title}
            </Link>
          </div>
          {conv.listing_image && (
            <Link href={`/listings/${conv.listing_id}`} aria-label={`View ${conv.listing_title}`} className="hidden shrink-0 sm:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(conv.listing_image)} alt="" className="h-11 w-14 rounded-lg object-cover" />
            </Link>
          )}
        </>
      ) : (
        <div className="flex flex-1 items-center gap-3" aria-hidden="true">
          <div className="skeleton h-11 w-11 rounded-full" />
          <div className="space-y-2">
            <div className="skeleton h-3.5 w-32 rounded" />
            <div className="skeleton h-3 w-48 rounded" />
          </div>
        </div>
      )}
    </div>
  );

  if (error) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        {header}
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <p className="font-semibold">Couldn&apos;t open this conversation</p>
          <p className="mt-1 text-sm text-ink-soft">{error}</p>
          <div className="mt-5 flex gap-3">
            <button onClick={onRetry} className="btn-outline">Try again</button>
            <button onClick={onBack} className="btn-outline">Back to inbox</button>
          </div>
        </div>
      </div>
    );
  }

  // group by calendar day
  const rows: React.ReactNode[] = [];
  let prevDay = "";
  let lastMineIdx = -1;
  messages.forEach((m, i) => { if (m.sender_id === meId) lastMineIdx = i; });
  messages.forEach((m, i) => {
    const day = dayKey(m.created_at);
    if (day !== prevDay) {
      rows.push(
        <div key={`d-${day}`} className="my-4 flex justify-center">
          <span className="rounded-full bg-wash px-3 py-1 text-xs font-semibold text-ink-soft">{dayLabel(m.created_at)}</span>
        </div>,
      );
      prevDay = day;
    }
    const mine = m.sender_id === meId;
    const showSeen = mine && i === lastMineIdx && !m.pending && m.read;
    rows.push(
      <div key={m.id} className={`mt-1.5 flex flex-col ${mine ? "items-end" : "items-start"}`}>
        <div
          className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[15px] leading-snug sm:max-w-[70%] ${
            mine ? "rounded-br-md bg-brand text-white" : "rounded-bl-md bg-wash text-ink"
          } ${m.pending ? "opacity-60" : ""}`}
        >
          {m.body}
        </div>
        <span className="mt-0.5 px-1 text-[11px] text-ink-soft">
          {m.pending ? "Sending…" : clockTime(m.created_at)}
          {showSeen && " · Seen"}
        </span>
      </div>,
    );
  });

  const isHost = conv?.my_role === "host";
  const over = text.length > MAX_LEN;
  const canSend = !!conv && !sending && text.trim().length > 0 && !over;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {header}

      <div
        ref={scroller} onScroll={onScroll} role="log" aria-live="polite" aria-label="Conversation"
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6"
      >
        {loading || !conv ? (
          <div className="space-y-4" aria-label="Loading messages">
            {[["w-2/3", false], ["w-1/2", true], ["w-3/5", false], ["w-2/5", true]].map(([w, right], i) => (
              <div key={i} className={`flex ${right ? "justify-end" : ""}`}>
                <div className={`skeleton h-12 rounded-2xl ${w}`} />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-soft">No messages yet — say hello!</p>
        ) : (
          rows
        )}
      </div>

      <div className="border-t border-line px-4 pb-4 pt-3 sm:px-5">
        {isHost && (
          <div className="no-scrollbar mb-2 flex gap-2 overflow-x-auto" aria-label="Quick replies">
            {QUICK_REPLIES.map((q) => (
              <button
                key={q} type="button" disabled={!conv}
                onClick={() => { setText((cur) => (cur.trim() ? `${cur.trimEnd()} ${q}` : q).slice(0, MAX_LEN + 200)); inputRef.current?.focus(); }}
                className="chip whitespace-nowrap !py-1.5 !text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
              >
                {q}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="msg-input" className="sr-only">Write a message</label>
            <textarea
              id="msg-input" ref={inputRef} rows={1} value={text} disabled={!conv}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (canSend) onSend();
                }
              }}
              placeholder="Write a message…  (Enter to send, Shift+Enter for a new line)"
              className="input resize-none !rounded-2xl !py-2.5"
              style={{ maxHeight: 140 }}
              aria-describedby="msg-count"
            />
            <div id="msg-count" className={`mt-1 px-1 text-right text-[11px] ${over ? "font-semibold text-brand" : "text-ink-soft"}`}>
              {text.length}/{MAX_LEN}
            </div>
          </div>
          <button
            onClick={onSend} disabled={!canSend} aria-label="Send message"
            className="btn-primary mb-6 !h-11 !w-11 !rounded-full !p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
