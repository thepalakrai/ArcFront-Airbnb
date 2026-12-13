"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronRight, Search, ThumbsDown, ThumbsUp } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Logo } from "@/components/Logo";
import { getArticle } from "@/lib/helpData";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export default function HelpArticlePage() {
  const params = useParams<{ id: string }>();
  const article = getArticle(params.id);
  const { user, openLogin } = useApp();
  const router = useRouter();
  const [platform, setPlatform] = useState("Desktop");
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);
  const [query, setQuery] = useState("");

  if (!article) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-2xl font-semibold">Article not found</h1>
        <Link href="/help" className="btn-outline mt-6">Back to Help Centre</Link>
      </main>
    );
  }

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
              onKeyDown={(e) => { if (e.key === "Enter" && query.trim()) router.push(`/help?q=${encodeURIComponent(query)}`); }}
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

      <div className="page-narrow py-10">
        <nav className="flex flex-wrap items-center gap-1 text-sm text-ink-soft" aria-label="Breadcrumb">
          {article.breadcrumb.map((crumb, i) => (
            <span key={crumb} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={14} />}
              {i === 0
                ? <Link href="/help" className="hover:underline">{crumb}</Link>
                : <span>{crumb}</span>}
            </span>
          ))}
        </nav>

        <div className="mt-6">
          <span className="text-sm font-semibold text-ink-soft">{article.category}</span>
          <h1 className="mt-2 text-[32px] font-semibold tracking-tight sm:text-[40px]">{article.title}</h1>
        </div>

        <div className="mt-10 grid gap-12 md:grid-cols-[210px_minmax(0,1fr)]">
          <aside className="hidden md:block">
            <div className="sticky top-24">
              <h2 className="mb-4 font-semibold">In this article</h2>
              <ul className="space-y-3 text-sm">
                {article.sections.map((s) => (
                  <li key={s.heading}>
                    <a href={`#${slug(s.heading)}`} className="text-ink-soft hover:text-ink hover:underline">{s.heading}</a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <article className="min-w-0">
            <p className="text-lg leading-relaxed">{article.summary}</p>

            {article.sections.map((s) => (
              <section key={s.heading} id={slug(s.heading)} className="scroll-mt-28 pt-10">
                <h2 className="text-[24px] font-semibold">{s.heading}</h2>
                {s.body?.map((p) => <p key={p} className="mt-4 leading-relaxed text-ink">{p}</p>)}
                {s.steps && (
                  <div className="mt-6">
                    <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-line">
                      {s.steps.map((step) => (
                        <button
                          key={step.platform}
                          onClick={() => setPlatform(step.platform)}
                          className={`-mb-px whitespace-nowrap border-b-2 px-3 pb-3 text-sm font-semibold transition ${platform === step.platform ? "border-ink text-ink" : "border-transparent text-ink-soft hover:text-ink"}`}
                        >
                          {step.platform}
                        </button>
                      ))}
                    </div>
                    {(s.steps.find((x) => x.platform === platform) ?? s.steps[0]).items.map((item, i) => (
                      <div key={item} className="mt-4 flex gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-wash text-xs font-semibold">{i + 1}</span>
                        <p className="pt-0.5 leading-relaxed">{item}</p>
                      </div>
                    ))}
                  </div>
                )}
                {s.note && <p className="mt-6 rounded-xl bg-wash p-4 text-sm leading-relaxed">{s.note}</p>}
              </section>
            ))}

            <div className="mt-12 border-t border-line pt-8">
              <p className="text-lg font-semibold">Did this help?</p>
              <div className="mt-4 flex gap-3">
                <button
                  onClick={() => setFeedback("up")}
                  className={`btn-outline !rounded-full ${feedback === "up" ? "!border-ink !bg-wash" : ""}`}
                ><ThumbsUp size={16} /> Yes</button>
                <button
                  onClick={() => setFeedback("down")}
                  className={`btn-outline !rounded-full ${feedback === "down" ? "!border-ink !bg-wash" : ""}`}
                ><ThumbsDown size={16} /> No</button>
              </div>
              {feedback && <p className="mt-3 text-sm text-ink-soft">Thanks for your feedback.</p>}
              {feedback === "down" && (
                <p className="mt-2 text-sm">
                  Still stuck? <Link href="/help#contact" className="font-semibold underline">Contact support</Link>.
                </p>
              )}
            </div>
          </article>
        </div>

        <section className="mt-16 border-t border-line pt-10">
          <h2 className="mb-4 text-xl font-semibold">Related articles</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {article.related.map((id) => {
              const related = getArticle(id);
              if (!related) return null;
              return (
                <Link key={id} href={`/help/article/${id}`} className="rounded-xl border border-line p-5 transition hover:border-ink hover:shadow-search">
                  <span className="block text-sm font-semibold text-ink-soft">{related.category}</span>
                  <span className="mt-1 block font-semibold hover:underline">{related.title}</span>
                  <span className="mt-1 block text-sm text-ink-soft">{related.summary}</span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
