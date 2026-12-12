"use client";

import { ArrowLeft, Check, Home, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { LogoMark } from "./Logo";

type Step = "start" | "confirm" | "profile" | "google" | "googlePassword" | "apple";
type Role = "guest" | "host";

function GoogleLogo({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} aria-hidden="true">
      <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z" />
      <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5a6 6 0 0 1-9-3.2H3.3v2.6A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.4 13.8a6 6 0 0 1 0-3.8V7.4H3.3a10 10 0 0 0 0 9.2l3.1-2.8Z" />
      <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.3 7.4l3.1 2.6A6 6 0 0 1 12 6Z" />
    </svg>
  );
}

function AppleLogo({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} className="fill-current" aria-hidden="true">
      <path d="M16.4 12.7c0-2.2 1.8-3.3 1.9-3.4a4.2 4.2 0 0 0-3.3-1.8c-1.4-.1-2.7.8-3.4.8s-1.8-.8-3-.8a4.4 4.4 0 0 0-3.7 2.2c-1.6 2.8-.4 6.9 1.1 9.2.7 1.1 1.6 2.4 2.8 2.3 1.1 0 1.6-.7 3-.7s1.8.7 3 .7c1.2 0 2-1.1 2.8-2.2a9.4 9.4 0 0 0 1.3-2.6 4.2 4.2 0 0 1-2.5-3.7ZM14.2 6.1a4 4 0 0 0 .9-2.9c-1.3.1-2.8.9-3.7 2a3.8 3.8 0 0 0-.9 2.8c1.4.1 2.8-.7 3.7-1.9Z" />
    </svg>
  );
}

function Back({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="-ml-2 mb-4 flex items-center gap-1 rounded-full p-2 text-sm font-semibold text-ink-soft transition hover:bg-wash hover:text-ink">
      <ArrowLeft size={16} /> Back
    </button>
  );
}

function RoleChoice({ role, onChange }: { role: Role; onChange: (r: Role) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Choose account type">
      {(["guest", "host"] as Role[]).map((r) => {
        const active = role === r;
        return (
          <button
            key={r} onClick={() => onChange(r)} role="radio" aria-checked={active}
            className={`relative rounded-xl border p-4 text-left transition ${active ? "border-ink bg-wash ring-1 ring-ink" : "border-line hover:border-ink"}`}
          >
            {active && <Check size={16} className="absolute right-3 top-3" strokeWidth={3} />}
            <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-search">
              {r === "guest" ? <UserRound size={18} /> : <Home size={18} />}
            </span>
            <span className="block font-semibold">{r === "guest" ? "Guest" : "Host"}</span>
            <span className="mt-1 block text-xs leading-snug text-ink-soft">
              {r === "guest" ? "I'm here to book a stay" : "I'm here to list my space"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function AuthContent({ onDone }: { onDone?: () => void }) {
  const { signIn, toast } = useApp();
  const router = useRouter();
  const [step, setStep] = useState<Step>("start");
  const [profileFrom, setProfileFrom] = useState<Step>("start");
  const [role, setRole] = useState<Role>("guest");
  const [value, setValue] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState<string[]>(Array(6).fill(""));
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const codeRefs = useRef<(HTMLInputElement | null)[]>([]);

  const derivedEmail = () => value.includes("@")
    ? value.trim().toLowerCase()
    : `${(value.replace(/\D/g, "") || "guest")}@stayly.local`;

  const openProfile = () => {
    setProfileFrom(step);
    setEmail(derivedEmail());
    setName((current) => current || (value.includes("@")
      ? value.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
      : ""));
    setStep("profile");
  };

  const setDigit = (i: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    setCode((prev) => { const next = [...prev]; next[i] = digit; return next; });
    if (digit && i < 5) codeRefs.current[i + 1]?.focus();
  };

  const finish = async () => {
    if (!name.trim() || !email.trim()) {
      toast("Add your name and email to continue", "error");
      return;
    }
    setBusy(true);
    try {
      const created = await api.createProfile({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        is_host: role === "host",
        avatar_url: `https://i.pravatar.cc/150?u=${encodeURIComponent(email.trim().toLowerCase())}`,
      });
      signIn(created);
      onDone?.();
      router.push("/");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't create your profile", "error");
    } finally {
      setBusy(false);
    }
  };

  if (step === "confirm") {
    return (
      <>
        <Back onClick={() => setStep("start")} />
        <h1 className="text-[26px] font-semibold tracking-tight">Enter confirmation code</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          We sent a 6-digit code to <span className="font-semibold text-ink">{value || derivedEmail()}</span>.
        </p>
        <div className="mt-7 flex justify-between gap-2">
          {code.map((digit, i) => (
            <input
              key={i}
              ref={(el) => { codeRefs.current[i] = el; }}
              value={digit}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => { if (e.key === "Backspace" && !digit && i > 0) codeRefs.current[i - 1]?.focus(); }}
              inputMode="numeric" maxLength={1} aria-label={`Digit ${i + 1}`}
              className="h-14 w-full rounded-lg border border-[#b0b0b0] text-center text-xl outline-none focus:border-ink focus:ring-1 focus:ring-ink"
            />
          ))}
        </div>
        <button onClick={() => toast("A new code has been sent (demo)", "info")} className="mt-5 text-sm font-semibold underline">Resend code</button>
        <button disabled={!code.every(Boolean)} onClick={openProfile} className="btn-primary mt-7 w-full !rounded-xl !py-4 text-base">Confirm</button>
        <p className="mt-4 text-center text-xs text-ink-soft">Demo only — any 6 digits will work.</p>
      </>
    );
  }

  if (step === "profile") {
    return (
      <>
        <Back onClick={() => setStep(profileFrom)} />
        <div className="flex justify-center"><LogoMark className="h-10 w-10" /></div>
        <h1 className="mt-4 text-center text-[26px] font-semibold tracking-tight">Your profile</h1>
        <p className="mt-1 text-center text-sm text-ink-soft">This is how you&apos;ll appear on Stayly.</p>
        <div className="mt-6 flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`https://i.pravatar.cc/150?u=${encodeURIComponent(email || "guest")}`} alt="Your profile" className="h-16 w-16 rounded-full bg-wash object-cover" />
          <span className="mt-3 text-sm font-semibold text-ink-soft">{role === "host" ? "Host profile" : "Guest profile"}</span>
        </div>
        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-medium">Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="input" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium">Email address</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input" />
          </label>
        </div>
        <p className="mb-3 mt-6 text-sm font-semibold">How will you use Stayly?</p>
        <RoleChoice role={role} onChange={setRole} />
        <button onClick={finish} disabled={busy} className="btn-primary mt-7 w-full !rounded-xl !py-4 text-base">
          {busy ? "Creating profile…" : "Continue as " + (role === "host" ? "host" : "guest")}
        </button>
      </>
    );
  }

  if (step === "google" || step === "apple") {
    const isGoogle = step === "google";
    return (
      <>
        <Back onClick={() => setStep("start")} />
        <div className="flex justify-center">{isGoogle ? <GoogleLogo size={38} /> : <AppleLogo size={36} />}</div>
        <h1 className="mt-4 text-center text-[26px] font-semibold tracking-tight">
          {isGoogle ? "Sign in with Google" : "Sign in with Apple"}
        </h1>
        <p className="mt-1 text-center text-sm text-ink-soft">to continue to Stayly</p>
        <input
          autoFocus type="email" value={value} onChange={(e) => setValue(e.target.value)}
          placeholder={isGoogle ? "Email or phone" : "Email address"} aria-label="Email or phone"
          className="input mt-8 !rounded-lg"
        />
        <button
          disabled={!value.trim()}
          onClick={() => isGoogle ? setStep("googlePassword") : openProfile()}
          className={`mt-5 w-full !rounded-lg py-3 text-sm font-semibold text-white disabled:opacity-50 ${isGoogle ? "bg-[#1a73e8] hover:bg-[#1557b0]" : "bg-ink hover:bg-black"}`}
        >Next</button>
        <p className="mt-8 border-t border-line pt-5 text-center text-xs leading-relaxed text-ink-soft">
          {isGoogle
            ? "To continue, Google will share your name, email address, and profile picture with Stayly."
            : "To continue, Apple will share your name and email address with Stayly."}
        </p>
      </>
    );
  }

  if (step === "googlePassword") {
    return (
      <>
        <Back onClick={() => setStep("google")} />
        <div className="flex flex-col items-center text-center">
          <GoogleLogo size={34} />
          <span className="mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-wash">
            <UserRound size={26} />
          </span>
          <h1 className="mt-3 text-xl font-semibold">Welcome</h1>
          <p className="text-sm text-ink-soft">{value}</p>
        </div>
        <input
          autoFocus type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && password) openProfile(); }}
          placeholder="Enter your password" aria-label="Enter your password"
          className="input mt-8 !rounded-lg"
        />
        <button onClick={() => toast("Password reset link sent (demo)", "info")} className="mt-3 text-sm font-semibold text-[#1a73e8] hover:underline">Forgot password?</button>
        <div className="mt-7 flex justify-end">
          <button disabled={!password} onClick={openProfile} className="rounded-full bg-[#1a73e8] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Next</button>
        </div>
        <p className="mt-8 text-center text-xs text-ink-soft">Demo Google sign-in — any password will work.</p>
      </>
    );
  }

  return (
    <>
      <div className="flex justify-center"><LogoMark className="h-11 w-11" /></div>
      <h1 className="mt-5 text-center text-[28px] font-semibold tracking-tight">Log in or sign up</h1>
      <p className="mt-2 text-center text-sm text-ink-soft">First, tell us how you&apos;ll use Stayly.</p>

      <div className="mt-6"><RoleChoice role={role} onChange={setRole} /></div>

      <div className="mt-7">
        <input
          autoFocus type="text" value={value} onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && value.trim() && setStep("confirm")}
          placeholder="Phone number or email" aria-label="Phone number or email"
          className="input !rounded-xl !py-4"
        />
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">
          We&apos;ll send a confirmation code by text or email. Message and data rates apply.{" "}
          <Link href="/help/article/280" className="underline">Privacy Policy</Link>
        </p>
        <button disabled={!value.trim()} onClick={() => setStep("confirm")} className="btn-primary mt-4 w-full !rounded-xl !py-4 text-base">Continue</button>
      </div>

      <div className="my-6 flex items-center gap-4 text-sm text-ink-soft">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>

      <div className="space-y-3">
        <button onClick={() => setStep("google")} className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-line text-[15px] font-semibold transition hover:border-ink hover:bg-wash">
          <GoogleLogo size={20} /> Continue with Google
        </button>
        <button onClick={() => setStep("apple")} className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-line text-[15px] font-semibold transition hover:border-ink hover:bg-wash">
          <AppleLogo size={19} /> Continue with Apple
        </button>
      </div>

      <p className="mt-6 text-center text-xs leading-relaxed text-ink-soft">
        By continuing, you agree to our <Link href="/help/article/217" className="underline">Terms of Service</Link> and{" "}
        <Link href="/help/article/280" className="underline">Privacy Policy</Link>.
      </p>
    </>
  );
}
