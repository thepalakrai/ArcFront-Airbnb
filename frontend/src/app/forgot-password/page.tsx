"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import AuthCard from "@/components/AuthCard";
import { api, errorMessage } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ message: string; devToken: string | null } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !email.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.forgotPassword(email.trim().toLowerCase());
      setSent({ message: res.message, devToken: res.dev_token });
    } catch (err) {
      setError(errorMessage(err, "Couldn't send the reset link. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthCard title="Check your email">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-wash"><MailCheck size={26} /></span>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft" role="status">{sent.message}</p>
          {sent.devToken && (
            <div className="mt-5 w-full rounded-xl border border-dashed border-line p-4 text-left text-sm">
              <p className="font-semibold">Dev mode: reset link</p>
              <p className="mt-1 text-xs text-ink-soft">Emails aren&apos;t sent in this demo, so here is the link directly.</p>
              <Link href={`/reset-password?token=${encodeURIComponent(sent.devToken)}`} className="mt-2 inline-block break-all font-semibold underline">
                Reset your password
              </Link>
            </div>
          )}
          <Link href="/login" className="btn-outline mt-6">Back to log in</Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Forgot your password?" subtitle="Enter the email you signed up with and we'll send you a link to reset it.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="forgot-email" className="mb-2 block text-sm font-medium">Email</label>
          <input
            id="forgot-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            autoComplete="email" placeholder="you@example.com" required autoFocus className="input"
          />
        </div>
        {error && <p role="alert" className="rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm text-brand-dark">{error}</p>}
        <button type="submit" disabled={busy || !email.trim()} className="btn-primary w-full !rounded-xl !py-3.5">
          {busy ? "Sending…" : "Send reset link"}
        </button>
        <p className="text-center text-sm"><Link href="/login" className="font-semibold underline">Back to log in</Link></p>
      </form>
    </AuthCard>
  );
}
