"use client";

import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { CURRENCIES, LANGUAGES } from "@/lib/localization";

export default function LanguageCurrencyPanel() {
  const { language, currency, setLanguage, setCurrency } = useApp();
  const [languageQuery, setLanguageQuery] = useState("");
  const [currencyQuery, setCurrencyQuery] = useState("");

  const languages = useMemo(() => {
    const q = languageQuery.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter((l) => `${l.native} ${l.english} ${l.region}`.toLowerCase().includes(q));
  }, [languageQuery]);

  const currencies = useMemo(() => {
    const q = currencyQuery.trim().toLowerCase();
    if (!q) return CURRENCIES;
    return CURRENCIES.filter((c) => `${c.code} ${c.name} ${c.symbol}`.toLowerCase().includes(q));
  }, [currencyQuery]);

  return (
    <div className="grid gap-8 md:grid-cols-2 md:gap-12">
      <section aria-label="Language and region">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold">Language and region</h2>
          <span className="text-xs text-ink-soft">{language.native}</span>
        </div>
        <div className="relative mb-3">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            value={languageQuery}
            onChange={(e) => setLanguageQuery(e.target.value)}
            placeholder="Search a language"
            aria-label="Search a language"
            className="input !py-2.5 !pl-9 text-sm"
          />
        </div>
        <div className="no-scrollbar max-h-[300px] overflow-y-auto rounded-xl border border-line md:max-h-[420px]">
          {languages.length === 0 && <p className="p-5 text-sm text-ink-soft">No languages found.</p>}
          {languages.map((l) => {
            const selected = l.code === language.code;
            return (
              <button
                key={l.code}
                onClick={() => setLanguage(l.code)}
                aria-pressed={selected}
                className={`flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition last:border-b-0 hover:bg-wash ${selected ? "bg-wash" : ""}`}
              >
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? "border-ink bg-ink text-white" : "border-[#b0b0b0]"}`}>
                  {selected && <Check size={13} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{l.native}</span>
                  <span className="block truncate text-xs text-ink-soft">{l.english} · {l.region}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-label="Currency">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold">Currency</h2>
          <span className="text-xs text-ink-soft">{currency.code} · {currency.symbol}</span>
        </div>
        <div className="relative mb-3">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            value={currencyQuery}
            onChange={(e) => setCurrencyQuery(e.target.value)}
            placeholder="Search a currency"
            aria-label="Search a currency"
            className="input !py-2.5 !pl-9 text-sm"
          />
        </div>
        <div className="no-scrollbar max-h-[300px] overflow-y-auto rounded-xl border border-line md:max-h-[420px]">
          {currencies.length === 0 && <p className="p-5 text-sm text-ink-soft">No currencies found.</p>}
          {currencies.map((c) => {
            const selected = c.code === currency.code;
            return (
              <button
                key={c.code}
                onClick={() => setCurrency(c.code)}
                aria-pressed={selected}
                className={`flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition last:border-b-0 hover:bg-wash ${selected ? "bg-wash" : ""}`}
              >
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? "border-ink bg-ink text-white" : "border-[#b0b0b0]"}`}>
                  {selected && <Check size={13} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="block truncate text-xs text-ink-soft">{c.code} · {c.symbol}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <p className="text-xs leading-relaxed text-ink-soft md:col-span-2">
        Your language and currency preferences apply across Stayly. Prices are converted from the host&apos;s
        listing currency using approximate rates for this demo.
      </p>
    </div>
  );
}
