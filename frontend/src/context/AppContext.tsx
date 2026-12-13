"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, AUTH_EVENT, getToken, setToken } from "@/lib/api";
import { setDisplayCurrency, setLiveRates } from "@/lib/format";
import {
  CURRENCIES, DEFAULT_CURRENCY, DEFAULT_LANGUAGE, LANGUAGES,
  readCurrency, readLanguage, storeCurrency, storeLanguage,
  type Currency, type Language,
} from "@/lib/localization";
import type { Rates, User } from "@/lib/types";

export type ToastKind = "success" | "error" | "info";
interface Toast { id: number; kind: ToastKind; message: string }

interface Ctx {
  // ---- session
  user: User | null;
  /** false until the stored token (if any) has been checked */
  ready: boolean;
  /** Throws ApiError. A 401 with message "otp_required" means: ask for the 2FA code and call again with `otp`. */
  login: (email: string, password: string, otp?: string) => Promise<User>;
  register: (b: { name: string; email: string; password: string; is_host?: boolean }) => Promise<User>;
  logout: () => void;
  /** re-fetch /api/auth/me (e.g. after profile / 2FA / email-verification changes) */
  refreshUser: () => Promise<void>;
  /** replace the cached user with a fresh server copy (e.g. the response of updateProfile) */
  setUser: (u: User) => void;
  // ---- toasts
  toasts: Toast[];
  toast: (message: string, kind?: ToastKind) => void;
  dismissToast: (id: number) => void;
  // ---- wishlist hearts (ids saved in ANY list)
  wishlist: Set<number>;
  /** quick heart: saves to / removes from the default list. Opens the login modal when logged out. */
  toggleWish: (listingId: number) => Promise<void>;
  /** replace the heart set after a list-management action (e.g. save modal) */
  setWished: (listingId: number, saved: boolean) => void;
  /** open the "Save to wishlist" picker for a listing (login required) */
  openSave: (listingId: number) => void;
  saveListingId: number | null;
  closeSave: () => void;
  // ---- login modal
  openLogin: () => void;
  loginOpen: boolean;
  closeLogin: () => void;
  // ---- language / currency
  language: Language;
  currency: Currency;
  setLanguage: (code: string) => void;
  setCurrency: (code: string) => void;
  languageOpen: boolean;
  openLanguage: () => void;
  closeLanguage: () => void;
  rates: Rates | null;
  // ---- appearance
  theme: "light" | "dark";
  toggleTheme: () => void;
  // ---- badges (polled while logged in)
  unreadNotifications: number;
  unreadMessages: number;
  refreshCounts: () => Promise<void>;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp must be used inside <AppProvider>");
  return c;
}

let toastSeq = 0;
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [wishlist, setWishlist] = useState<Set<number>>(new Set());
  const [saveListingId, setSaveListingId] = useState<number | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANGUAGE);
  const [currency, setCurrencyState] = useState<Currency>(DEFAULT_CURRENCY);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [rates, setRates] = useState<Rates | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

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

  const refreshCounts = useCallback(async () => {
    if (!getToken()) {
      setUnreadNotifications(0);
      setUnreadMessages(0);
      return;
    }
    try {
      const [n, m] = await Promise.all([api.unreadNotifications(), api.unreadMessages()]);
      setUnreadNotifications(n.unread);
      setUnreadMessages(m.unread);
    } catch {
      /* offline or logged out meanwhile */
    }
  }, []);

  const announceAuthChange = () => window.dispatchEvent(new Event("stayly:user-changed"));

  // ---- restore the session from the stored token
  useEffect(() => {
    (async () => {
      try {
        if (getToken()) {
          const me = await api.me();
          setUserState(me);
          await Promise.all([loadWishlist(), refreshCounts()]);
        }
      } catch {
        /* expired token is cleared by the api layer; API offline -> pages show their own errors */
      } finally {
        setReady(true);
      }
    })();
  }, [loadWishlist, refreshCounts]);

  // the api layer fires this when a request comes back 401 (expired / revoked token)
  useEffect(() => {
    const onAuth = () => {
      if (!getToken()) {
        setUserState(null);
        setWishlist(new Set());
        setUnreadNotifications(0);
        setUnreadMessages(0);
        announceAuthChange();
      }
    };
    window.addEventListener(AUTH_EVENT, onAuth);
    return () => window.removeEventListener(AUTH_EVENT, onAuth);
  }, []);

  // poll badge counts every 30s while logged in and the tab is visible
  useEffect(() => {
    if (!user) return;
    const tick = () => document.visibilityState === "visible" && refreshCounts();
    const id = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [user, refreshCounts]);

  // ---- language, currency, live rates
  useEffect(() => {
    const savedCurrency = readCurrency();
    setLanguageState(readLanguage());
    setCurrencyState(savedCurrency);
    setDisplayCurrency(savedCurrency.code);
    api.rates().then((r) => {
      setLiveRates(r.rates);
      setRates(r);
    }).catch(() => { /* static fallback table in localization.ts */ });
  }, []);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = window.localStorage.getItem("stayly_theme"); } catch {}
    const dark = saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setTheme(dark ? "dark" : "light");
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try { window.localStorage.setItem("stayly_theme", next); } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = language.code.split("-")[0];
    document.documentElement.dir = ["ar", "he", "fa", "ur"].includes(language.code.split("-")[0]) ? "rtl" : "ltr";
  }, [language]);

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

  // ---- session actions
  const startSession = useCallback(async (token: string, u: User) => {
    setToken(token);
    setUserState(u);
    setLoginOpen(false);
    await Promise.all([loadWishlist(), refreshCounts()]);
    toast(`Welcome, ${u.name.split(" ")[0]}!`, "success");
    announceAuthChange();
  }, [loadWishlist, refreshCounts, toast]);

  const login = useCallback(async (email: string, password: string, otp?: string) => {
    const res = await api.login({ email, password, otp });
    await startSession(res.access_token, res.user);
    return res.user;
  }, [startSession]);

  const register = useCallback(async (b: { name: string; email: string; password: string; is_host?: boolean }) => {
    const res = await api.register(b);
    await startSession(res.access_token, res.user);
    return res.user;
  }, [startSession]);

  const logout = useCallback(() => {
    setToken(null);
    setUserState(null);
    setWishlist(new Set());
    setUnreadNotifications(0);
    setUnreadMessages(0);
    toast("Logged out", "info");
    announceAuthChange();
  }, [toast]);

  const refreshUser = useCallback(async () => {
    try {
      setUserState(await api.me());
    } catch {
      /* 401 handled by the api layer */
    }
  }, []);

  const setUser = useCallback((u: User) => setUserState(u), []);

  // ---- hearts
  const setWished = useCallback((listingId: number, saved: boolean) => {
    setWishlist((s) => {
      const n = new Set(s);
      if (saved) n.add(listingId); else n.delete(listingId);
      return n;
    });
  }, []);

  const toggleWish = useCallback(async (listingId: number) => {
    if (!user) {
      setLoginOpen(true);
      toast("Log in to save places to your wishlist", "info");
      return;
    }
    const had = wishlist.has(listingId);
    setWished(listingId, !had); // optimistic
    try {
      if (had) { await api.removeWish(listingId); toast("Removed from wishlist", "info"); }
      else { await api.addWish(listingId); toast("Saved to wishlist"); }
    } catch {
      setWished(listingId, had);
      toast("Couldn't update wishlist", "error");
    }
  }, [user, wishlist, toast, setWished]);

  const openSave = useCallback((listingId: number) => {
    if (!user) {
      setLoginOpen(true);
      toast("Log in to save places to your wishlist", "info");
      return;
    }
    setSaveListingId(listingId);
  }, [user, toast]);

  const value = useMemo<Ctx>(() => ({
    user, ready, login, register, logout, refreshUser, setUser,
    toasts, toast, dismissToast,
    wishlist, toggleWish, setWished, openSave, saveListingId, closeSave: () => setSaveListingId(null),
    openLogin: () => setLoginOpen(true), loginOpen, closeLogin: () => setLoginOpen(false),
    language, currency, setLanguage, setCurrency,
    languageOpen, openLanguage: () => setLanguageOpen(true), closeLanguage: () => setLanguageOpen(false),
    rates,
    theme, toggleTheme,
    unreadNotifications, unreadMessages, refreshCounts,
  }), [user, ready, login, register, logout, refreshUser, setUser, toasts, toast, dismissToast, wishlist, toggleWish,
    setWished, openSave, saveListingId, loginOpen, language, currency, setLanguage, setCurrency, languageOpen, rates,
    theme, toggleTheme,
    unreadNotifications, unreadMessages, refreshCounts]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
