"use client";

import Link from "next/link";
import LanguageCurrencyPanel from "@/components/LanguageCurrencyPanel";

export default function LanguageCurrencyPage() {
  return (
    <main className="page-narrow py-12">
      <nav className="mb-6 text-sm text-ink-soft">
        <Link href="/" className="hover:underline">Home</Link>
        <span className="mx-2">›</span>
        <span>Languages &amp; currency</span>
      </nav>
      <h1 className="text-[32px] font-semibold tracking-tight">Choose a language and region</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-ink-soft">
        Select the language you want to browse in and the currency used to display prices across Stayly.
      </p>
      <div className="mt-10">
        <LanguageCurrencyPanel />
      </div>
    </main>
  );
}
