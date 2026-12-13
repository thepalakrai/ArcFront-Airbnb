"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import type { Conversation } from "@/lib/types";
import ConversationList, { type InboxFilter } from "./ConversationList";
import Thread, { MAX_LEN, type UiMessage } from "./Thread";

const THREAD_POLL_MS = 5000;
const LIST_POLL_MS = 15000;

export default function MessagesApp() {
  const { user, ready, openLogin, toast, refreshCounts } = useApp();
  const router = useRouter();
  const sp = useSearchParams();
  const selectedId = (() => {
    const n = Number(sp.get("c"));
    return Number.isInteger(n) && n > 0 ? n : null;
  })();
  const meId = user?.id ?? 0;

  const [convos, setConvos] = useState<Conversation[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [filter, setFilter] = useState<InboxFilter>("all");

  const [conv, setConv] = useState<Conversation | null>(null);
  const [msgs, setMsgs] = useState<UiMessage[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sendingRef = useRef(false);
  const lastIdRef = useRef(0);
  const tempSeq = useRef(0);
  const listBusy = useRef(false);
  const mounted = useRef(true);
  const activeIdRef = useRef<number | null>(null);
  const refreshCountsRef = useRef(refreshCounts);
  refreshCountsRef.current = refreshCounts;
  activeIdRef.current = selectedId;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // ------------------------------------------------------------- conversation list
  const loadList = useCallback(async () => {
    if (listBusy.current) return;
    listBusy.current = true;
    try {
      const rows = await api.conversations();
      if (!mounted.current) return;
      setConvos(rows);
      setListError(null);
    } catch (e) {
      if (mounted.current) setListError(errorMessage(e));
    } finally {
      listBusy.current = false;
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    loadList();
    const tick = () => document.visibilityState === "visible" && loadList();
    const id = setInterval(tick, LIST_POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [user?.id, loadList]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------------------- open a thread
  useEffect(() => {
    setText("");
    setMsgs([]);
    setConv(null);
    setThreadError(null);
    lastIdRef.current = 0;
    if (!user || selectedId == null) { setThreadLoading(false); return; }
    let cancelled = false;
    setThreadLoading(true);
    api.conversation(selectedId)
      .then((d) => {
        if (cancelled) return;
        const { messages, ...meta } = d;
        setConv(meta);
        setMsgs(messages);
        lastIdRef.current = messages.reduce((a, m) => Math.max(a, m.id), 0);
        setConvos((prev) => prev && prev.map((c) => (c.id === meta.id ? { ...c, unread_count: 0 } : c)));
        refreshCountsRef.current(); // opening marks the partner's messages as read
      })
      .catch((e) => { if (!cancelled) setThreadError(errorMessage(e)); })
      .finally(() => { if (!cancelled) setThreadLoading(false); });
    return () => { cancelled = true; };
  }, [user?.id, selectedId, retryTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------------------- poll the open thread
  const activeId = conv?.id ?? null;
  useEffect(() => {
    if (!user || activeId == null) return;
    let stopped = false;
    let busy = false;
    const poll = async () => {
      // never overlap requests, skip hidden tabs, and don't race an in-flight send
      if (busy || stopped || sendingRef.current || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const d = await api.conversation(activeId, lastIdRef.current);
        if (stopped || activeIdRef.current !== activeId) return;
        const { messages: fresh, ...meta } = d;
        const partnerSpoke = fresh.some((m) => m.sender_id !== user.id);
        const seenByPartner = !!meta.last_message && meta.last_message.sender_id === user.id && meta.last_message.read;
        setConv(meta);
        setMsgs((prev) => {
          const have = new Set(prev.map((m) => m.id));
          const add = fresh.filter((m) => !have.has(m.id));
          if (!add.length && !seenByPartner) return prev;
          const next = seenByPartner ? prev.map((m) => (m.sender_id === user.id && !m.pending && !m.read ? { ...m, read: true } : m)) : prev;
          return add.length ? [...next, ...add] : next;
        });
        if (fresh.length) lastIdRef.current = Math.max(lastIdRef.current, ...fresh.map((m) => m.id));
        if (partnerSpoke) {
          refreshCountsRef.current();
          loadList();
        }
      } catch {
        /* transient network error: the next tick retries */
      } finally {
        busy = false;
      }
    };
    const id = setInterval(poll, THREAD_POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && poll();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user?.id, activeId, loadList]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------------------- send
  const send = async () => {
    const body = text.trim();
    if (!user || !conv || !body || body.length > MAX_LEN || sendingRef.current) return;
    const cid = conv.id;
    const tempId = -(++tempSeq.current);
    sendingRef.current = true;
    setSending(true);
    setMsgs((p) => [...p, { id: tempId, sender_id: user.id, body, created_at: new Date().toISOString(), read: false, pending: true }]);
    setText("");
    try {
      const real = await api.sendMessage(cid, body);
      if (mounted.current && activeIdRef.current === cid) {
        // (don't advance lastIdRef: a partner message with a lower id may not have been polled yet)
        setMsgs((p) => {
          const rest = p.filter((m) => m.id !== tempId);
          return rest.some((m) => m.id === real.id) ? rest : [...rest, real];
        });
      }
      loadList();
    } catch (e) {
      if (mounted.current && activeIdRef.current === cid) {
        setMsgs((p) => p.filter((m) => m.id !== tempId));
        setText((cur) => (cur ? cur : body)); // give the text back so nothing is lost
      }
      toast(errorMessage(e, "Couldn't send your message"), "error");
    } finally {
      sendingRef.current = false;
      if (mounted.current) {
        setSending(false);
        inputRef.current?.focus();
      }
    }
  };

  const back = () => router.replace("/messages", { scroll: false });

  // ------------------------------------------------------------- gating
  if (!ready) {
    return (
      <div className="page-x py-8" aria-label="Loading">
        <div className="skeleton h-[60vh] w-full rounded-2xl" />
      </div>
    );
  }
  if (!user) {
    return (
      <main className="page-narrow py-24 text-center">
        <MessageSquare size={36} className="mx-auto text-ink-soft" />
        <h1 className="mt-4 text-[28px] font-semibold">Log in to see your messages</h1>
        <p className="mx-auto mt-2 max-w-md text-ink-soft">Chat with hosts before you book, and with guests once you&apos;re hosting.</p>
        <button onClick={openLogin} className="btn-dark mt-6">Log in or sign up</button>
      </main>
    );
  }

  const hasSelection = selectedId != null;
  return (
    <main className="page-x py-4 sm:py-6">
      <div className="flex h-[calc(100dvh-8.5rem)] min-h-[520px] overflow-hidden rounded-2xl border border-line bg-white">
        <section
          aria-label="Conversations"
          className={`${hasSelection ? "hidden md:flex" : "flex"} w-full shrink-0 flex-col border-line md:w-[360px] md:border-r lg:w-[400px]`}
        >
          <ConversationList
            convos={convos} error={listError} onRetry={loadList}
            filter={filter} onFilter={setFilter} selectedId={selectedId} meId={meId}
          />
        </section>

        <section aria-label="Conversation" className={`${hasSelection ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
          {hasSelection ? (
            <Thread
              conv={conv} messages={msgs} loading={threadLoading} error={threadError}
              onRetry={() => setRetryTick((n) => n + 1)} meId={meId} onBack={back}
              text={text} setText={setText} onSend={send} sending={sending} inputRef={inputRef}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-wash">
                <MessageSquare size={28} />
              </span>
              <h2 className="mt-4 text-xl font-semibold">
                {convos && convos.length === 0 ? "Start a conversation" : "Select a conversation"}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-ink-soft">
                {convos && convos.length === 0
                  ? "You can message a host from any listing page — ask about availability, check-in or the neighbourhood."
                  : "Choose a conversation on the left to read and reply."}
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
