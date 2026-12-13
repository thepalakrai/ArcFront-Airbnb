"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight, BookOpen, ChevronRight, LifeBuoy, MessageCircle, Search, ShieldCheck, UserRound,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Logo } from "@/components/Logo";
import ContactSupport from "./ContactSupport";
import { ROLES, ROLE_CONTENT, getArticle, searchArticles, type Role } from "@/lib/helpData";

function ArticleRow({ id }: { id: string }) {
  const article = getArticle(id);
  if (!article) return null;
  return (
    <Link href={`/help/article/${id}`} className="group flex items-start justify-between gap-4 border-b border-line py-5 last:border-b-0">
      <span>
        <span className="block text-[17px] font-semibold group-hover:underline">{article.title}</span>
        <span className="mt-1 block text-sm text-ink-soft">{article.summary}</span>
      </span>
      <ChevronRight size={18} className="mt-2 shrink-0 text-ink-soft transition group-hover:translate-x-1" />
    </Link>
  );
}

function Tile({ icon, title, subtitle, href }: { icon: React.ReactNode; title: string; subtitle: string; href: string }) {
  return (
    <Link href={href} className="group flex flex-col rounded-2xl border border-line p-6 transition hover:border-ink hover:shadow-search">
      <span className="mb-5 text-ink">{icon}</span>
      <span className="text-lg font-semibold group-hover:underline">{title}</span>
      <span className="mt-1 text-sm text-ink-soft">{subtitle}</span>
      <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold underline">Learn more <ArrowRight size={14} /></span>
    </Link>
  );
}

export default function HelpPage() {
  const { user, openLogin } = useApp();
  const [role, setRole] = useState<Role>("Guest");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setQuery(q);
    if (window.location.hash === "#contact") {
      const t = setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
      return () => clearTimeout(t);
    }
  }, []);
  const results = searchArticles(query);
  const content = ROLE_CONTENT[role];

  return (
    <main>
      <div className="border-b border-line bg-white">
        <div className="page-x flex h-[76px] items-center gap-5">
          <div className="flex items-center gap-4">
            <Logo />
            <Link href="/help" className="hidden border-l border-line pl-4 text-lg font-semibold sm:block">Help Centre</Link>
          </div>
          <div className="relative ml-auto hidden w-[280px] md:block">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input
              value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search" aria-label="Search help articles"
              className="w-full rounded-full border border-line py-2.5 pl-9 pr-4 text-sm outline-none focus:border-ink"
            />
          </div>
          {user ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar_url} alt={user.name} className="h-9 w-9 rounded-full object-cover" />
          ) : (
            <button onClick={openLogin} className="btn-outline !rounded-full">Log in or sign up</button>
          )}
        </div>
      </div>

      <section className="page-narrow pb-10 pt-16 text-center">
        <h1 className="text-[34px] font-semibold tracking-tight sm:text-[42px]">Hi, how can we help?</h1>
        <div className="mx-auto mt-8 flex max-w-[780px] items-center gap-3 rounded-full border border-line px-5 py-4 shadow-search transition focus-within:border-ink">
          <Search size={20} className="shrink-0" />
          <input
            value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search" aria-label="Search help articles"
            className="w-full bg-transparent text-base outline-none"
          />
          {query && <button onClick={() => setQuery("")} className="shrink-0 text-sm font-semibold underline">Clear</button>}
        </div>
      </section>

      <div className="border-b border-line">
        <div className="page-narrow no-scrollbar flex gap-8 overflow-x-auto">
          {ROLES.map((r) => (
            <button
              key={r} onClick={() => { setRole(r); setQuery(""); }}
              className={`-mb-px whitespace-nowrap border-b-2 pb-4 text-[15px] font-semibold transition ${role === r ? "border-ink text-ink" : "border-transparent text-ink-soft hover:text-ink"}`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {query ? (
        <section className="page-narrow py-12">
          <h2 className="text-xl font-semibold">{results.length} result{results.length === 1 ? "" : "s"} for “{query}”</h2>
          <div className="mt-4 border-t border-line">
            {results.map((a) => <ArticleRow key={a.id} id={a.id} />)}
          </div>
          {results.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-lg font-semibold">No results found</p>
              <p className="mt-2 text-sm text-ink-soft">Try a different search term, or browse the topics below.</p>
              <button onClick={() => setQuery("")} className="btn-outline mt-6">Clear search</button>
            </div>
          )}
        </section>
      ) : (
        <>
          <section className="page-narrow py-12">
            <div className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-wash p-7 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-semibold">We&apos;re here for you</h2>
                <p className="mt-1 text-[15px] text-ink-soft">
                  Browse the guides below, or send our team a support request.
                </p>
              </div>
              {user ? (
                <Link href="#contact" className="btn-dark !rounded-lg">Contact support</Link>
              ) : (
                <button onClick={openLogin} className="btn-dark !rounded-lg">Log in or sign up</button>
              )}
            </div>
          </section>

          <section className="page-narrow pb-12">
            <div className="mb-6 flex items-end justify-between gap-4">
              <h2 className="text-[22px] font-semibold">Guides for getting started</h2>
              <Link href="#top-articles" className="text-sm font-semibold underline">Browse all topics</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {content.guides.map((g) => (
                <Tile key={g.title} icon={<BookOpen size={26} />} title={g.title} subtitle={g.subtitle} href={`/help/article/${g.id}`} />
              ))}
            </div>
          </section>

          <section className="page-narrow pb-12" id="top-articles">
            <h2 className="mb-2 text-[22px] font-semibold">Top articles</h2>
            <div className="border-t border-line">
              {content.top.map((id) => <ArticleRow key={id} id={id} />)}
            </div>
          </section>

          <section className="page-narrow pb-20">
            <h2 className="mb-6 text-[22px] font-semibold">Explore more</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Tile icon={<ShieldCheck size={26} />} title="Our community policies" subtitle="How we build a foundation of trust." href="/help/article/217" />
              <Tile icon={<LifeBuoy size={26} />} title="Safety tips and guidelines" subtitle="Resources to help travellers stay safe." href="/help/article/218" />
              <Tile icon={<MessageCircle size={26} />} title="Need to get in touch?" subtitle="Send our team a support request." href="#contact" />
              <Tile icon={<UserRound size={26} />} title="Report a problem" subtitle="How to report a listing, person or safety concern." href="/help/article/reporting" />
            </div>
          </section>
        </>
      )}

      <ContactSupport />
    </main>
  );
}
