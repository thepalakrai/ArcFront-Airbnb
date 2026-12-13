"use client";

import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import AuthCard from "@/components/AuthCard";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";

type State = { kind: "working" } | { kind: "ok"; message: string } | { kind: "error"; message: string };

function Verify() {
  const token = useSearchParams().get("token") ?? "";
  const { user, ready, refreshUser, openLogin } = useApp();
  const [state, setState] = useState<State>(
    token ? { kind: "working" } : { kind: "error", message: "This verification link is missing its token." },
  );
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true; // guard against React strict-mode double effects (the token is single use)
    api.verifyEmail(token)
      .then(async (res) => {
        setState({ kind: "ok", message: res.message || "Email verified" });
        await refreshUser();
      })
      .catch((e) => setState({ kind: "error", message: errorMessage(e, "That link is invalid or has expired.") }));
  }, [token, refreshUser]);

  if (state.kind === "working") {
    return (
      <AuthCard title="Verifying your email…">
        <div className="flex justify-center py-4" role="status" aria-label="Verifying"><Loader2 size={36} className="animate-spin text-ink-soft" /></div>
      </AuthCard>
    );
  }

  if (state.kind === "ok") {
    return (
      <AuthCard title="Email verified">
        <div className="flex flex-col items-center text-center">
          <CheckCircle2 size={48} className="text-green-600" />
          <p className="mt-3 text-sm text-ink-soft" role="status">Thanks. Your email address is confirmed and your profile now shows the verified badge.</p>
          <Link href="/" className="btn-primary mt-6 w-full !rounded-xl">Continue to Stayly</Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="We couldn't verify your email">
      <div className="flex flex-col items-center text-center">
        <XCircle size={48} className="text-brand-dark" />
        <p className="mt-3 text-sm text-ink-soft" role="alert">{state.message}</p>
        <p className="mt-2 text-sm text-ink-soft">
          Links expire after 24 hours and can be used once. {user ? "You can request a fresh one from the banner at the top of the page." : "Log in to request a fresh one."}
        </p>
        {ready && !user && <button onClick={openLogin} className="btn-primary mt-6 w-full !rounded-xl">Log in</button>}
        <Link href="/" className="mt-4 text-sm font-semibold underline">Back to home</Link>
      </div>
    </AuthCard>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<AuthCard title="Verifying your email…"><div className="skeleton h-12 w-full rounded-lg" /></AuthCard>}>
      <Verify />
    </Suspense>
  );
}
