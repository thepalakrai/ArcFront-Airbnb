"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Heart, Sparkles, Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { inr } from "@/lib/format";

export interface ExperienceCardData {
  title: string;
  city: string;
  image: string;
  time?: string;
  price: number;
  rating: number;
}

interface Props {
  title: string;
  subtitle?: string;
  items: ExperienceCardData[];
  variant?: "weekend" | "originals";
}

/** Horizontal rail of experience tiles with the time / Original badges and a save heart. */
export default function ExperienceCarousel({ title, subtitle, items, variant = "weekend" }: Props) {
  const rail = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const [saved, setSaved] = useState<Set<string>>(() => new Set());

  const update = () => {
    const el = rail.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
    setOverflowing(el.scrollWidth > el.clientWidth + 4);
  };

  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [items.length]);

  const scroll = (dir: 1 | -1) => {
    rail.current?.scrollBy({ left: dir * (rail.current?.clientWidth ?? 0) * 0.85, behavior: "smooth" });
  };

  const toggle = (name: string) => {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  if (items.length === 0) return null;

  const arrow = "flex h-8 w-8 items-center justify-center rounded-full bg-wash text-ink-soft transition hover:bg-line disabled:cursor-default disabled:opacity-45";

  return (
    <section className="mb-10 sm:mb-12">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-[20px] font-semibold tracking-tight sm:text-[22px]">{title}</h2>
            <Link href="#all-experiences" aria-label={`See all ${title}`} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-wash text-ink transition hover:bg-line">
              <ArrowRight size={14} />
            </Link>
          </div>
          {subtitle && <p className="mt-0.5 text-sm text-ink-soft">{subtitle}</p>}
        </div>
        <div className={`shrink-0 items-center gap-2 ${overflowing ? "flex" : "hidden"}`}>
          <button type="button" onClick={() => scroll(-1)} disabled={atStart} aria-label={`Scroll ${title} left`} className={arrow}>
            <ChevronLeft size={16} />
          </button>
          <button type="button" onClick={() => scroll(1)} disabled={atEnd} aria-label={`Scroll ${title} right`} className={arrow}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div
        ref={rail} onScroll={update}
        className="no-scrollbar -mx-5 flex scroll-smooth gap-4 overflow-x-auto px-5 pb-1 sm:-mx-10 sm:px-10 xl:-mx-20 xl:px-20"
      >
        {items.map((e) => {
          const isSaved = saved.has(e.title);
          return (
            <Link
              key={e.title}
              href={`/?location=${encodeURIComponent(e.city)}`}
              className="group block w-[68%] max-w-[260px] shrink-0 sm:w-[44%] md:w-[30%] lg:w-[23%] xl:w-[15.5%] 2xl:w-[14%]"
            >
              <div className="relative aspect-square overflow-hidden rounded-xl bg-wash">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://images.unsplash.com/${e.image}?auto=format&fit=crop&w=600&h=600&q=80&sat=30&con=12&exp=3`}
                  alt={e.title} loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                />
                {variant === "weekend" && e.time && (
                  <span className="absolute left-2 top-2 rounded-full bg-white px-3 py-1 text-xs font-semibold shadow">{e.time}</span>
                )}
                {variant === "originals" && (
                  <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold shadow">
                    <Sparkles size={12} className="text-brand" /> Original
                  </span>
                )}
                <button
                  type="button"
                  onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); toggle(e.title); }}
                  aria-label={isSaved ? `Remove ${e.title} from saved` : `Save ${e.title}`}
                  className="absolute right-2 top-2 rounded-full p-1 transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  <Heart size={22} strokeWidth={1.6} className={isSaved ? "fill-brand text-brand" : "fill-black/40 text-white drop-shadow"} />
                </button>
              </div>
              <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug">{e.title}</h3>
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-ink-soft">
                <span>From <b className="font-semibold text-ink">{inr(e.price)}</b> / guest</span>
                <span aria-hidden="true">·</span>
                <Star size={11} className="fill-ink text-ink" />
                <span>{e.rating.toFixed(1)}</span>
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
