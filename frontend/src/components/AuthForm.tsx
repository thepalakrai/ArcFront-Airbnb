"use client";

import AuthContent from "./AuthContent";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  return (
    <main className="page-narrow flex min-h-[80vh] items-center justify-center py-14" aria-label={mode === "signup" ? "Sign up" : "Log in"}>
      <div className="w-full max-w-[520px] rounded-3xl border border-line bg-white px-8 pb-9 pt-12 shadow-search">
        <AuthContent />
      </div>
    </main>
  );
}
