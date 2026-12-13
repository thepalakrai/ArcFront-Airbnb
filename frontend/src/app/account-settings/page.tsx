"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BadgeCheck, Copy, ExternalLink, KeyRound, LockKeyhole, MailCheck, Palette, ShieldCheck, UserRound,
} from "lucide-react";
import PasswordField, { passwordIsValid } from "@/components/PasswordField";
import { useApp } from "@/context/AppContext";
import { api, errorMessage, setToken } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { ProfileUpdate, TotpSetup, User } from "@/lib/types";

const SECTIONS = [
  { key: "personal", label: "Personal information", icon: UserRound },
  { key: "security", label: "Login and security", icon: LockKeyhole },
  { key: "appearance", label: "Appearance and language", icon: Palette },
] as const;
type SectionKey = (typeof SECTIONS)[number]["key"];

const alertCls = "rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm text-brand-dark";

function SectionHead({ title, desc }: { title: string; desc: string }) {
  return (
    <>
      <h2 className="text-[22px] font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-ink-soft">{desc}</p>
    </>
  );
}

async function copyText(text: string, toast: (m: string, k?: "success" | "error" | "info") => void, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied`);
  } catch {
    toast("Couldn't copy automatically. Select the text and copy it manually.", "error");
  }
}

// ------------------------------------------------------------------ personal information
function PersonalSection({ user }: { user: User }) {
  const { setUser, toast } = useApp();
  const [form, setForm] = useState({
    name: user.name, bio: user.bio, phone: user.phone, languages: user.languages, avatar_url: user.avatar_url,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((k) => form[k] !== user[k]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setError("Your name can't be empty");
    const body: ProfileUpdate = {};
    (Object.keys(form) as (keyof typeof form)[]).forEach((k) => {
      if (form[k] !== user[k]) body[k] = form[k].trim();
    });
    if (body.avatar_url === "") delete body.avatar_url; // keep the current photo rather than blanking it
    setBusy(true);
    setError("");
    try {
      setUser(await api.updateProfile(body));
      toast("Personal information saved");
    } catch (err) {
      setError(errorMessage(err, "Couldn't save your changes"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SectionHead title="Personal information" desc="Update the details other people see on your Stayly profile." />
      <Link
        href={`/users/${user.id}`}
        className="mt-6 flex max-w-[620px] items-center gap-4 rounded-xl border border-line p-4 transition hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={user.avatar_url} alt="" className="h-12 w-12 rounded-full bg-wash object-cover" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Your public profile</span>
          <span className="block truncate text-sm text-ink-soft">See how guests and hosts see you</span>
        </span>
        <ExternalLink size={16} className="shrink-0 text-ink-soft" aria-hidden="true" />
      </Link>

      <form onSubmit={save} className="mt-8 max-w-[620px] space-y-6" noValidate>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Name</span>
          <input value={form.name} onChange={set("name")} maxLength={100} autoComplete="name" required className="input" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Email address</span>
          <input value={user.email} readOnly aria-readonly="true" className="input cursor-not-allowed opacity-70" />
          <span className="mt-1.5 block text-xs text-ink-soft">Your email is used to log in and can&apos;t be changed here.</span>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Phone number</span>
          <input value={form.phone} onChange={set("phone")} maxLength={30} type="tel" autoComplete="tel" placeholder="+91 98765 43210" className="input" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Languages you speak</span>
          <input value={form.languages} onChange={set("languages")} maxLength={120} placeholder="English, Hindi" className="input" />
          <span className="mt-1.5 block text-xs text-ink-soft">Separate languages with commas.</span>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">About you</span>
          <textarea value={form.bio} onChange={set("bio")} maxLength={1000} rows={5} className="input resize-y" />
          <span className="mt-1 block text-right text-xs text-ink-soft">{form.bio.length}/1000</span>
        </label>
        <div>
          <label htmlFor="avatar-url" className="mb-2 block text-sm font-medium">Profile photo URL</label>
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={form.avatar_url || user.avatar_url} alt="Profile photo preview" className="h-14 w-14 shrink-0 rounded-full bg-wash object-cover" />
            <input
              id="avatar-url" value={form.avatar_url} onChange={set("avatar_url")} type="url" inputMode="url"
              placeholder="https://…" className="input"
            />
          </div>
          <span className="mt-1.5 block text-xs text-ink-soft">Paste a link to an image (must start with http:// or https://).</span>
        </div>

        {error && <p role="alert" className={alertCls}>{error}</p>}
        <button type="submit" disabled={busy || !dirty} className="btn-dark !rounded-lg">{busy ? "Saving…" : "Save changes"}</button>
      </form>
    </>
  );
}

// ------------------------------------------------------------------ login & security
function ChangePassword() {
  const { toast } = useApp();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!passwordIsValid(next)) return setError("New password must be at least 8 characters with a letter and a number");
    if (next !== confirm) return setError("The new passwords don't match");
    setBusy(true);
    setError("");
    try {
      const res = await api.changePassword({ current_password: current, new_password: next });
      // the server signs every other session out; keep this device signed in with the fresh token
      if (res.access_token) setToken(res.access_token);
      toast("Password updated - other devices were signed out");
      setCurrent(""); setNext(""); setConfirm("");
    } catch (err) {
      setError(errorMessage(err, "Couldn't change your password"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-b border-line py-6">
      <p className="flex items-center gap-2 font-semibold"><KeyRound size={17} /> Password</p>
      <p className="mt-1 text-sm text-ink-soft">Choose a strong password you don&apos;t use anywhere else.</p>
      <form onSubmit={submit} className="mt-5 max-w-[460px] space-y-4" noValidate>
        <PasswordField label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" required />
        <PasswordField label="New password" value={next} onChange={setNext} autoComplete="new-password" showRules required />
        <div>
          <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" required />
          {confirm && confirm !== next && <p className="mt-1.5 text-xs text-brand-dark">Passwords don&apos;t match yet.</p>}
        </div>
        {error && <p role="alert" className={alertCls}>{error}</p>}
        <button type="submit" disabled={busy || !current || !next || !confirm} className="btn-outline">
          {busy ? "Updating…" : "Update password"}
        </button>
      </form>
    </div>
  );
}

function EmailVerification({ user }: { user: User }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);

  const resend = async () => {
    setBusy(true);
    try {
      const res = await api.resendVerification();
      setDevToken(res.dev_token);
      toast(res.message);
    } catch (e) {
      toast(errorMessage(e, "Couldn't send the verification link"), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-b border-line py-6">
      <p className="flex items-center gap-2 font-semibold"><MailCheck size={17} /> Email verification</p>
      <p className="mt-1 text-sm text-ink-soft">{user.email}</p>
      {user.email_verified ? (
        <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-green-600"><BadgeCheck size={16} /> Verified</p>
      ) : (
        <div className="mt-3">
          <p className="text-sm text-ink-soft">Your email isn&apos;t verified yet. Verify it to get the verified badge on your profile.</p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <button onClick={resend} disabled={busy} className="btn-outline">{busy ? "Sending…" : "Resend verification link"}</button>
            {devToken && (
              <Link href={`/verify-email?token=${encodeURIComponent(devToken)}`} className="text-sm font-semibold underline">
                Dev mode: verify now
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function TwoFactor({ user }: { user: User }) {
  const { setUser, toast } = useApp();
  const [setup, setSetup] = useState<TotpSetup | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [disabling, setDisabling] = useState(false);

  const reset = () => { setSetup(null); setCode(""); setPassword(""); setError(""); setDisabling(false); };

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      setSetup(await api.totpSetup());
    } catch (e) {
      setError(errorMessage(e, "Couldn't start two-factor setup"));
    } finally {
      setBusy(false);
    }
  };

  const enable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) return setError("Enter the 6-digit code from your authenticator app");
    setBusy(true);
    setError("");
    try {
      setUser(await api.totpEnable(code.trim()));
      toast("Two-factor authentication is on");
      reset();
    } catch (err) {
      setError(errorMessage(err, "That code didn't work"));
    } finally {
      setBusy(false);
    }
  };

  const disable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) return setError("Enter the 6-digit code from your authenticator app");
    setBusy(true);
    setError("");
    try {
      setUser(await api.totpDisable({ password, code: code.trim() }));
      toast("Two-factor authentication is off", "info");
      reset();
    } catch (err) {
      setError(errorMessage(err, "Couldn't turn off two-factor authentication"));
    } finally {
      setBusy(false);
    }
  };

  const codeInput = (id: string) => (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">6-digit code</label>
      <input
        id={id} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={6}
        className="input text-center text-xl tracking-[0.4em]"
      />
    </div>
  );

  return (
    <div className="py-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 font-semibold"><ShieldCheck size={17} /> Two-factor authentication</p>
          <p className="mt-1 text-sm text-ink-soft">
            Require a code from an authenticator app (Google Authenticator, Authy, 1Password…) in addition to your password.
          </p>
        </div>
        <span className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${user.totp_enabled ? "border-green-600 text-green-600" : "border-line text-ink-soft"}`}>
          {user.totp_enabled ? "On" : "Off"}
        </span>
      </div>

      {/* --- not enabled: start / finish setup */}
      {!user.totp_enabled && !setup && (
        <div className="mt-4">
          <button onClick={start} disabled={busy} className="btn-outline">{busy ? "Starting…" : "Set up two-factor authentication"}</button>
          {error && <p role="alert" className={`${alertCls} mt-3 max-w-[460px]`}>{error}</p>}
        </div>
      )}

      {!user.totp_enabled && setup && (
        <form onSubmit={enable} className="mt-5 max-w-[520px] space-y-4 rounded-xl border border-line p-5" noValidate>
          <p className="text-sm font-semibold">1. Add this account to your authenticator app</p>
          <p className="text-xs text-ink-soft">Choose &quot;enter a setup key&quot; in the app and paste the key below (no QR code in this demo).</p>
          <div>
            <span className="mb-1 block text-xs font-medium text-ink-soft">Secret key</span>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 select-all break-all rounded-lg bg-wash px-3 py-2 font-mono text-sm">{setup.secret}</code>
              <button type="button" onClick={() => copyText(setup.secret, toast, "Secret key")} aria-label="Copy secret key" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line hover:border-ink">
                <Copy size={15} />
              </button>
            </div>
          </div>
          <div>
            <span className="mb-1 block text-xs font-medium text-ink-soft">Or use the setup link (otpauth URI)</span>
            <div className="flex items-start gap-2">
              <code className="max-h-24 min-w-0 flex-1 select-all overflow-y-auto break-all rounded-lg bg-wash px-3 py-2 font-mono text-xs">{setup.otpauth_uri}</code>
              <button type="button" onClick={() => copyText(setup.otpauth_uri, toast, "Setup link")} aria-label="Copy setup link" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line hover:border-ink">
                <Copy size={15} />
              </button>
            </div>
          </div>
          <p className="pt-1 text-sm font-semibold">2. Enter the code it shows</p>
          {codeInput("totp-enable-code")}
          {error && <p role="alert" className={alertCls}>{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={busy || code.length !== 6} className="btn-dark !rounded-lg">{busy ? "Verifying…" : "Turn on"}</button>
            <button type="button" onClick={reset} className="btn-outline">Cancel</button>
          </div>
        </form>
      )}

      {/* --- enabled: disable */}
      {user.totp_enabled && !disabling && (
        <button onClick={() => { setDisabling(true); setError(""); }} className="btn-outline mt-4">Turn off</button>
      )}
      {user.totp_enabled && disabling && (
        <form onSubmit={disable} className="mt-5 max-w-[460px] space-y-4 rounded-xl border border-line p-5" noValidate>
          <p className="text-sm text-ink-soft">To turn off two-factor authentication, confirm your password and a current code.</p>
          <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" required />
          {codeInput("totp-disable-code")}
          {error && <p role="alert" className={alertCls}>{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={busy || !password || code.length !== 6} className="btn-dark !rounded-lg">{busy ? "Turning off…" : "Turn off"}</button>
            <button type="button" onClick={reset} className="btn-outline">Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ appearance
function Appearance() {
  const { language, currency, openLanguage } = useApp();
  const t = useT();
  return (
    <>
      <SectionHead title="Language and currency" desc="These preferences are saved on this device." />
      <div className="mt-8 max-w-[620px]">
        <div className="flex items-center justify-between gap-4 border-b border-line py-5">
          <span>
            <span className="block font-semibold">Language</span>
            <span className="mt-1 block text-sm text-ink-soft">{language.native} · {language.english}</span>
          </span>
          <button onClick={openLanguage} className="font-semibold underline">Change</button>
        </div>
        <div className="flex items-center justify-between gap-4 py-5">
          <span>
            <span className="block font-semibold">Currency</span>
            <span className="mt-1 block text-sm text-ink-soft">{currency.name} · {currency.code} ({currency.symbol})</span>
          </span>
          <button onClick={openLanguage} className="font-semibold underline">Change</button>
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ page
export default function AccountSettingsPage() {
  const { user, ready, openLogin } = useApp();
  const [section, setSection] = useState<SectionKey>("personal");

  // deep links like /account-settings#security
  useEffect(() => {
    const h = window.location.hash.replace("#", "");
    if (SECTIONS.some((s) => s.key === h)) setSection(h as SectionKey);
  }, []);

  const choose = (k: SectionKey) => {
    setSection(k);
    window.history.replaceState(null, "", `#${k}`);
  };

  if (!ready) {
    return (
      <main className="page-narrow py-10" aria-busy="true" aria-label="Loading account settings">
        <div className="skeleton h-9 w-60 rounded" />
        <div className="mt-8 grid gap-10 md:grid-cols-[230px_minmax(0,1fr)]">
          <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-10 w-full rounded-lg" />)}</div>
          <div className="space-y-5">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-14 w-full max-w-[620px] rounded-lg" />)}</div>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="page-narrow flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
        <h1 className="text-[28px] font-semibold">Log in to manage your account</h1>
        <p className="mt-2 max-w-md text-[15px] text-ink-soft">
          Once you log in, you can update your personal details, security settings, preferences and more.
        </p>
        <button onClick={openLogin} className="btn-primary mt-7">Log in</button>
      </main>
    );
  }

  return (
    <main className="page-narrow py-10">
      <h1 className="text-[30px] font-semibold tracking-tight">Account settings</h1>
      <p className="mt-1 text-sm text-ink-soft">{user.name}, {user.email}</p>
      <div className="mt-8 grid gap-10 md:grid-cols-[230px_minmax(0,1fr)]">
        <nav className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-col md:overflow-visible md:px-0" aria-label="Account settings sections">
          {SECTIONS.map(({ key, label, icon: Icon }) => (
            <button
              key={key} onClick={() => choose(key)} aria-current={section === key ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink md:w-full ${section === key ? "bg-wash font-semibold" : "hover:bg-wash"}`}
            >
              <Icon size={17} className="shrink-0" /> {label}
            </button>
          ))}
          <Link
            href={`/users/${user.id}`}
            className="flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink md:w-full"
          >
            <ExternalLink size={17} className="shrink-0" /> Your public profile
          </Link>
          <Link
            href="/identity-verification"
            className="flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink md:w-full"
          >
            <ShieldCheck size={17} className="shrink-0" /> Identity verification
          </Link>
        </nav>

        <section className="min-w-0 border-t border-line pt-6 md:border-l md:border-t-0 md:pl-10 md:pt-0">
          {section === "personal" && <PersonalSection key={user.id} user={user} />}
          {section === "security" && (
            <>
              <SectionHead title="Login and security" desc="Keep your account safe and secure." />
              <div className="mt-4 max-w-[620px]">
                <ChangePassword />
                <EmailVerification user={user} />
                <TwoFactor user={user} />
              </div>
            </>
          )}
          {section === "appearance" && <Appearance />}
        </section>
      </div>
    </main>
  );
}
