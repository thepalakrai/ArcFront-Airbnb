"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, getStoredUserId, storeUserId } from "@/lib/api";
import { setDisplayCurrency } from "@/lib/format";
import {
  CURRENCIES, DEFAULT_CURRENCY, DEFAULT_LANGUAGE, LANGUAGES,
  readCurrency, readLanguage, storeCurrency, storeLanguage,
  type Currency, type Language,
} from "@/lib/localization";
import type { User } from "@/lib/types";

export type ToastKind = "success" | "error" | "info";
interface Toast { id: number; kind: ToastKind; message: string }

interface Ctx {
  user: User | null;
  users: User[];
  ready: boolean;
  switchUser: (id: number | null) => void;
  signIn: (user: User) => void;
  toasts: Toast[];
  toast: (message: string, kind?: ToastKind) => void;
  dismissToast: (id: number) => void;
  wishlist: Set<number>;
  toggleWish: (listingId: number) => Promise<void>;
  openLogin: () => void;
  loginOpen: boolean;
  closeLogin: () => void;
  language: Language;
  currency: Currency;
  setLanguage: (code: string) => void;
  setCurrency: (code: string) => void;
  languageOpen: boolean;
  openLanguage: () => void;
  closeLanguage: () => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp must be used inside <AppProvider>");
  return c;
}

let toastSeq = 0;

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [wishlist, setWishlist] = useState<Set<number>>(new Set());
  const [loginOpen, setLoginOpen] = useState(false);
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANGUAGE);
  const [currency, setCurrencyState] = useState<Currency>(DEFAULT_CURRENCY);
  const [languageOpen, setLanguageOpen] = useState(false);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((message: string, kind: ToastKind = "success") => {
    const id = ++toastSeq;
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => dismissToast(id), 4000);
  }, [dismissToast]);

  const loadWishlist = useCallback(async () => {
    try {
      const items = await api.wishlist();
      setWishlist(new Set(items.map((i) => i.id)));
    } catch {
      setWishlist(new Set());
    }
  }, []);

  // initial bootstrap: restore the mocked session, load demo users
  useEffect(() => {
    (async () => {
      try {
        const list = await api.users();
        setUsers(list);
        const stored = getStoredUserId();
        const found = list.find((u) => u.id === stored) ?? null;
        setUser(found);
        if (found) await loadWishlist();
      } catch {
        /* API offline - pages show their own errors */
      } finally {
        setReady(true);
      }
    })();
  }, [loadWishlist]);

  useEffect(() => {
    const savedLanguage = readLanguage();
    const savedCurrency = readCurrency();
    setLanguageState(savedLanguage);
    setCurrencyState(savedCurrency);
    setDisplayCurrency(savedCurrency.code);
  }, []);

  const setLanguage = useCallback((code: string) => {
    const next = LANGUAGES.find((l) => l.code === code);
    if (!next) return;
    storeLanguage(code);
    setLanguageState(next);
    toast(`Language set to ${next.native}`);
  }, [toast]);

  const setCurrency = useCallback((code: string) => {
    const next = CURRENCIES.find((c) => c.code === code);
    if (!next) return;
    storeCurrency(code);
    setCurrencyState(next);
    setDisplayCurrency(code);
    toast(`Currency set to ${next.code} (${next.symbol})`);
  }, [toast]);

  const switchUser = useCallback((id: number | null) => {
    storeUserId(id);
    const next = id ? users.find((u) => u.id === id) ?? null : null;
    setUser(next);
    setLoginOpen(false);
    if (next) {
      loadWishlist();
      toast(`Welcome, ${next.name.split(" ")[0]}!`, "success");
    } else {
      setWishlist(new Set());
      toast("Logged out", "info");
    }
    // pages re-read per-user data (trips, hearts) when they see this event
    window.dispatchEvent(new Event("stayly:user-changed"));
  }, [users, loadWishlist, toast]);

  const signIn = useCallback((next: User) => {
    storeUserId(next.id);
    setUsers((list) => list.some((u) => u.id === next.id) ? list : [...list, next]);
    setUser(next);
    setLoginOpen(false);
    loadWishlist();
    toast(`Welcome, ${next.name.split(" ")[0]}!`, "success");
    window.dispatchEvent(new Event("stayly:user-changed"));
  }, [loadWishlist, toast]);

  const toggleWish = useCallback(async (listingId: number) => {
    if (!user) {
      setLoginOpen(true);
      toast("Log in to save places to your wishlist", "info");
      return;
    }
    const had = wishlist.has(listingId);
    // optimistic update
    setWishlist((s) => {
      const n = new Set(s);
      if (had) n.delete(listingId); else n.add(listingId);
      return n;
    });
    try {
      if (had) { await api.removeWish(listingId); toast("Removed from wishlist", "info"); }
      else { await api.addWish(listingId); toast("Saved to wishlist"); }
    } catch (e) {
      setWishlist((s) => {
        const n = new Set(s);
        if (had) n.add(listingId); else n.delete(listingId);
        return n;
      });
      toast("Couldn't update wishlist", "error");
    }
  }, [user, wishlist, toast]);

  const value = useMemo<Ctx>(() => ({
    user, users, ready, switchUser, signIn, toasts, toast, dismissToast, wishlist, toggleWish,
    openLogin: () => setLoginOpen(true), loginOpen, closeLogin: () => setLoginOpen(false),
    language, currency, setLanguage, setCurrency,
    languageOpen, openLanguage: () => setLanguageOpen(true), closeLanguage: () => setLanguageOpen(false),
  }), [user, users, ready, switchUser, signIn, toasts, toast, dismissToast, wishlist, toggleWish, loginOpen,
    language, currency, setLanguage, setCurrency, languageOpen]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
