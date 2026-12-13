"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import AuthCard from "@/components/AuthCard";
import PasswordField, { passwordIsValid } from "@/components/PasswordField";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const { openLogin } = useApp();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <AuthCard title="Reset link not valid" subtitle="This page needs a reset token. Please use the link from your email, or request a new one.">
        <Link href="/forgot-password" className="btn-primary w-full !rounded-xl">Request a new link</Link>
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard title="Password updated">
        <div className="flex flex-col items-center text-center">
          <CheckCircle2 size={44} className="text-green-600" />
          <p className="mt-3 text-sm text-ink-soft" role="status">Your password has been reset. You can log in with your new password now.</p>
          <button onClick={() => { router.push("/"); openLogin(); }} className="btn-primary mt-6 w-full !rounded-xl">Log in</button>
        </div>
      </AuthCard>
    );
  }

  const mismatch = confirm.length > 0 && confirm !== password;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!passwordIsValid(password)) return setError("Password must be at least 8 characters with a letter and a number");
    if (password !== confirm) return setError("The two passwords don't match");
    setBusy(true);
    setError("");
    try {
      await api.resetPassword({ token, new_password: password });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err, "Couldn't reset your password. The link may have expired."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Choose a new password" subtitle="Pick something you haven't used before.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" showRules autoFocus required />
        <div>
          <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" required />
          {mismatch && <p className="mt-1.5 text-xs text-brand-dark">Passwords don&apos;t match yet.</p>}
        </div>
        {error && (
          <p role="alert" className="rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm text-brand-dark">
            {error}{" "}
            <Link href="/forgot-password" className="font-semibold underline">Request a new link</Link>
          </p>
        )}
        <button type="submit" disabled={busy || !password || !confirm} className="btn-primary w-full !rounded-xl !py-3.5">
          {busy ? "Saving…" : "Reset password"}
        </button>
      </form>
    </AuthCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthCard title="Choose a new password"><div className="skeleton h-12 w-full rounded-lg" /></AuthCard>}>
      <ResetForm />
    </Suspense>
  );
}
