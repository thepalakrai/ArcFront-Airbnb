"use client";

import { ChevronDown, FlaskConical, Home, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { useApp } from "@/context/AppContext";
import { ApiError, errorMessage } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { LogoMark } from "./Logo";
import PasswordField, { passwordIsValid } from "./PasswordField";

type Mode = "login" | "signup";

const DEMO_PASSWORD = "Stayly@123";
const DEMO_ACCOUNTS = [
  { email: "guest@stayly.dev", label: "Demo Guest", note: "Guest with a past and an upcoming trip" },
  { email: "aarav@stayly.dev", label: "Aarav Mehta", note: "Host · Superhost" },
  { email: "priya@stayly.dev", label: "Priya Sharma", note: "Host · Superhost" },
  { email: "kabir@stayly.dev", label: "Kabir Singh", note: "Guest" },
  { email: "admin@stayly.dev", label: "Stayly Admin", note: "Admin dashboard" },
];

export default function AuthContent({ onDone, initialMode = "login" }: { onDone?: () => void; initialMode?: Mode }) {
  const { login, register } = useApp();
  const t = useT();
  const uid = useId();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [wantsHost, setWantsHost] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpRequired, setOtpRequired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [demoOpen, setDemoOpen] = useState(false);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError("");
    setOtpRequired(false);
    setOtp("");
  };

  const fillDemo = (demoEmail: string) => {
    setMode("login");
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setOtpRequired(false);
    setOtp("");
    setError("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    const cleanEmail = email.trim().toLowerCase();
    if (mode === "signup") {
      if (!name.trim()) return setError("Please enter your name");
      if (!passwordIsValid(password)) return setError("Password must be at least 8 characters with a letter and a number");
    }
    if (otpRequired && !/^\d{6}$/.test(otp.trim())) return setError("Enter the 6-digit code from your authenticator app");
    setBusy(true);
    try {
      if (mode === "login") await login(cleanEmail, password, otpRequired ? otp.trim() : undefined);
      else await register({ name: name.trim(), email: cleanEmail, password, is_host: wantsHost });
      onDone?.();
    } catch (err) {
      if (mode === "login" && err instanceof ApiError && err.status === 401 && err.message === "otp_required") {
        setOtpRequired(true);
        setError("");
      } else {
        setError(errorMessage(err, "Couldn't sign you in. Please try again."));
        if (otpRequired) setOtp("");
      }
    } finally {
      setBusy(false);
    }
  };

  const tabCls = (on: boolean) =>
    `flex-1 rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink ${on ? "bg-white shadow-search" : "text-ink-soft hover:text-ink"}`;

  return (
    <>
      <div className="flex justify-center"><LogoMark className="h-11 w-11" /></div>
      <h1 className="mt-4 text-center text-[26px] font-semibold tracking-tight">
        {mode === "login" ? t("auth.welcome", "Welcome to Stayly") : "Create your account"}
      </h1>
      <p className="mt-1 text-center text-sm text-ink-soft">
        {mode === "login" ? "Log in to book stays, message hosts and manage trips." : "Join Stayly to book stays or host your own space."}
      </p>

      <div role="tablist" aria-label="Log in or sign up" className="mt-6 flex gap-1 rounded-full bg-wash p-1">
        <button role="tab" type="button" aria-selected={mode === "login"} onClick={() => switchMode("login")} className={tabCls(mode === "login")}>
          {t("nav.login", "Log in")}
        </button>
        <button role="tab" type="button" aria-selected={mode === "signup"} onClick={() => switchMode("signup")} className={tabCls(mode === "signup")}>
          {t("nav.signup", "Sign up")}
        </button>
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        {mode === "signup" && (
          <div>
            <label htmlFor={`${uid}-name`} className="mb-2 block text-sm font-medium">Full name</label>
            <input
              id={`${uid}-name`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name"
              placeholder="As you'd like it shown" maxLength={100} required className="input"
            />
          </div>
        )}

        <div>
          <label htmlFor={`${uid}-email`} className="mb-2 block text-sm font-medium">{t("auth.email", "Email")}</label>
          <input
            id={`${uid}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            autoComplete={mode === "login" ? "username" : "email"} placeholder="you@example.com" required
            autoFocus className="input" disabled={otpRequired}
          />
        </div>

        <PasswordField
          label={t("auth.password", "Password")} value={password} onChange={setPassword}
          autoComplete={mode === "login" ? "current-password" : "new-password"} showRules={mode === "signup"}
          disabled={otpRequired} required
          labelAside={mode === "login" ? (
            <Link href="/forgot-password" onClick={onDone} className="text-sm font-semibold underline">Forgot password?</Link>
          ) : undefined}
        />

        {otpRequired && (
          <div className="rounded-xl border border-line bg-wash p-4">
            <label htmlFor={`${uid}-otp`} className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck size={16} /> Two-factor authentication
            </label>
            <p className="mb-3 text-xs text-ink-soft">Enter the 6-digit code from your authenticator app to finish logging in.</p>
            <input
              id={`${uid}-otp`} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={6} autoFocus
              className="input text-center text-xl tracking-[0.4em]"
            />
          </div>
        )}

        {mode === "signup" && (
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input
              type="checkbox" checked={wantsHost} onChange={(e) => setWantsHost(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#222]"
            />
            <span>
              <span className="flex items-center gap-1.5 font-semibold"><Home size={14} /> I want to host</span>
              <span className="text-xs text-ink-soft">Create a host account so you can list your space right away. You can always book stays too.</span>
            </span>
          </label>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm text-brand-dark">
            {error}
            {mode === "signup" && /already exists/i.test(error) && (
              <>{" "}<button type="button" onClick={() => switchMode("login")} className="font-semibold underline">Log in instead</button></>
            )}
          </p>
        )}

        <button type="submit" disabled={busy || !email.trim() || !password} className="btn-primary w-full !rounded-xl !py-3.5 text-base">
          {busy ? (mode === "login" ? "Logging in…" : "Creating account…")
            : otpRequired ? "Verify and log in"
            : mode === "login" ? t("nav.login", "Log in") : "Create account"}
        </button>
      </form>

      <div className="mt-6 rounded-xl border border-dashed border-line">
        <button
          type="button" onClick={() => setDemoOpen((o) => !o)} aria-expanded={demoOpen} aria-controls={`${uid}-demo`}
          className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
        >
          <span className="flex items-center gap-2"><FlaskConical size={16} /> Use a demo account</span>
          <ChevronDown size={16} className={`transition ${demoOpen ? "rotate-180" : ""}`} />
        </button>
        {demoOpen && (
          <div id={`${uid}-demo`} className="border-t border-dashed border-line px-4 pb-4 pt-3">
            <p className="text-xs leading-relaxed text-ink-soft">
              Demo accounts for this college project only. They all use the password{" "}
              <code className="rounded bg-wash px-1 py-0.5 font-mono text-ink">{DEMO_PASSWORD}</code>. Click one to fill the form.
            </p>
            <ul className="mt-3 space-y-1.5">
              {DEMO_ACCOUNTS.map((a) => (
                <li key={a.email}>
                  <button
                    type="button" onClick={() => fillDemo(a.email)}
                    className="flex w-full items-center gap-3 rounded-lg border border-line px-3 py-2 text-left transition hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-wash"><UserRound size={15} /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{a.email}</span>
                      <span className="block truncate text-xs text-ink-soft">{a.label} · {a.note}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <p className="mt-6 text-center text-xs leading-relaxed text-ink-soft">
        By continuing, you agree to our <Link href="/help/article/217" onClick={onDone} className="underline">Terms of Service</Link> and{" "}
        <Link href="/help/article/280" onClick={onDone} className="underline">Privacy Policy</Link>.
      </p>
    </>
  );
}
