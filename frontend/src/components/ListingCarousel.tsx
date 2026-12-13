"use client";

import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ListingCardData } from "@/lib/types";
import ListingCard from "./ListingCard";

interface Props {
  title: string;
  items: ListingCardData[];
  href?: string;
  query?: string;
}

/** One independently scrollable row of compact listing cards. */
export default function ListingCarousel({ title, items, href, query }: Props) {
  const rail = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  const update = () => {
    const el = rail.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
    setOverflowing(el.scrollWidth > el.clientWidth + 4);
  };

  // re-measure when the cards change or the window is resized (arrows are hidden when everything fits)
  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [items.length]);

  const scroll = (dir: 1 | -1) => {
    const el = rail.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  if (items.length === 0) return null;

  const arrow = "flex h-8 w-8 items-center justify-center rounded-full bg-wash text-ink-soft transition hover:bg-line disabled:cursor-default disabled:opacity-45";

  return (
    <section className="mb-9 sm:mb-11">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-1.5">
          <h2 className="truncate text-[20px] font-semibold tracking-tight sm:text-[22px]">{title}</h2>
          {href && (
            <Link href={href} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-wash text-ink transition hover:bg-line" aria-label={`See all stays for ${title}`}>
              <ArrowRight size={14} />
            </Link>
          )}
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
        {items.map((l) => (
          <div key={l.id} className="w-[68%] max-w-[300px] shrink-0 sm:w-[46%] md:w-[31%] lg:w-[23%] xl:w-[15.5%] 2xl:w-[13.5%]">
            <ListingCard listing={l} query={query} />
          </div>
        ))}
      </div>
    </section>
  );
}
