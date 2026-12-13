"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useApp } from "@/context/AppContext";
import AuthBackdrop from "./AuthBackdrop";
import AuthContent from "./AuthContent";

/** Full-page login / sign-up (the same form as the modal). Logged-in visitors are sent home. */
export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { user, ready } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (ready && user) router.replace("/");
  }, [ready, user, router]);

  const waiting = !ready || !!user;

  return (
    <main
      className="relative flex min-h-[calc(100vh-var(--header-h,77px))] items-center justify-center overflow-hidden px-5 py-14"
      aria-label={mode === "signup" ? "Sign up" : "Log in"}
    >
      {mode === "login" && <AuthBackdrop />}
      <div className={`relative z-10 w-full max-w-[520px] rounded-3xl border border-line bg-white px-8 pb-9 pt-12 ${mode === "login" ? "shadow-pop" : "shadow-search"}`}>
        {waiting ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading">
            <div className="skeleton mx-auto h-11 w-11 rounded-full" />
            <div className="skeleton mx-auto h-7 w-2/3 rounded" />
            <div className="skeleton h-10 w-full rounded-full" />
            <div className="skeleton h-12 w-full rounded-lg" />
            <div className="skeleton h-12 w-full rounded-lg" />
            <div className="skeleton h-12 w-full rounded-xl" />
          </div>
        ) : (
          <AuthContent initialMode={mode} />
        )}
      </div>
    </main>
  );
}
