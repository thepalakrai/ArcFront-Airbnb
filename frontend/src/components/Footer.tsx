"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { useT } from "@/lib/i18n";
import { Logo } from "./Logo";

const INSPIRATION = [
  { tab: "Popular", suffix: "house rentals", cities: ["Goa", "Manali", "Udaipur", "Jaipur", "Mumbai", "Rishikesh", "Coorg", "Varkala"] },
  { tab: "Arts & culture", suffix: "heritage stays", cities: ["Jaipur", "Udaipur", "Delhi", "Jaisalmer", "Mumbai", "Bengaluru"] },
  { tab: "Beach", suffix: "beach rentals", cities: ["Goa", "Varkala", "Gokarna"] },
  { tab: "Mountains", suffix: "mountain rentals", cities: ["Manali", "Kasol", "Mussoorie", "Munnar"] },
  { tab: "Outdoors", suffix: "outdoor stays", cities: ["Munnar", "Coorg", "Rishikesh", "Kasol"] },
  { tab: "Things to do", suffix: "holiday rentals", cities: ["Rishikesh", "Goa", "Udaipur", "Alleppey", "Jaisalmer"] },
];

const COLUMNS = [
  {
    title: "Support",
    links: [
      ["Help Center", "/help"],
      ["Contact support", "/help#contact"],
      ["Get help with a safety issue", "/help"],
      ["Stayly Cover", "/help"],
      ["Anti-discrimination", "/help"],
      ["Disability support", "/help"],
      ["Cancellation options", "/help"],
      ["Report neighbourhood concern", "/help"],
    ],
  },
  {
    title: "Hosting",
    links: [
      ["Stayly your home", "/host"],
      ["Stayly your hotel", "/host"],
      ["Stayly your experience", "/experiences"],
      ["Stayly your service", "/services"],
      ["Stayly Cover for Hosts", "/host"],
      ["Hosting resources", "/help"],
      ["Community Centre", "/help"],
      ["Hosting responsibly", "/help"],
      ["Join a free hosting class", "/help"],
      ["Find a co-host", "/host"],
      ["Refer a host", "/host"],
    ],
  },
  {
    title: "Stayly",
    links: [
      ["2026 Summer Release", "/help"],
      ["Newsroom", "/help"],
      ["Careers", "/help"],
      ["Investors", "/help"],
      ["Refer a friend to try experiences", "/experiences"],
      ["Refer a friend to try services", "/services"],
      ["Stayly.org emergency stays", "/help"],
    ],
  },
] as const;

export default function Footer() {
  const [tab, setTab] = useState(0);
  const { language, currency, openLanguage } = useApp();
  const t = useT();
  const current = INSPIRATION[tab];

  return (
    <footer className="border-t border-line bg-wash">
      <div className="page-x py-10">
        <h3 className="text-lg font-semibold">Inspiration for future getaways</h3>
        <div className="no-scrollbar mt-4 flex gap-6 overflow-x-auto border-b border-line" role="tablist" aria-label="Getaway inspiration">
          {INSPIRATION.map((group, i) => (
            <button
              key={group.tab} role="tab" aria-selected={i === tab} onClick={() => setTab(i)}
              className={`-mb-px whitespace-nowrap border-b-2 pb-3 text-sm font-semibold transition ${i === tab ? "border-ink text-ink" : "border-transparent text-ink-soft hover:border-line hover:text-ink"}`}
            >
              {group.tab}
            </button>
          ))}
        </div>
        <div className="grid gap-x-8 gap-y-2 py-6 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {current.cities.map((city) => (
            <Link key={city} href={`/?location=${encodeURIComponent(city)}`} className="w-fit text-ink hover:underline">
              {city} {current.suffix}
            </Link>
          ))}
        </div>

        <div className="grid gap-8 border-t border-line py-8 text-sm sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h4 className="mb-3 font-semibold">{col.title}</h4>
              <ul className="space-y-2">
                {col.links.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className="text-ink hover:underline focus-visible:underline focus-visible:outline-none">
                      {label === "Help Center" ? t("nav.help", label) : label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-line">
        <div className="page-x flex flex-wrap items-center justify-between gap-4 py-5 text-sm text-ink-soft">
          <div className="flex flex-wrap items-center gap-4">
            <Logo />
            <span>© 2026 Stayly, Inc. · A demo marketplace — not affiliated with any real booking company.</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/help#contact" className="hover:underline">Contact support</Link>
            <button onClick={openLanguage} aria-label="Language and currency" className="hover:underline">
              {language.native} · {currency.symbol} {currency.code}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
