"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import HomeSections from "@/components/HomeSections";
import ListingGrid from "@/components/ListingGrid";
import type { SearchParams } from "@/lib/types";

/** URL is the single source of truth for search + filters, so results are shareable. */
function parseParams(sp: URLSearchParams): SearchParams {
  const num = (k: string) => (sp.get(k) ? Number(sp.get(k)) : undefined);
  return {
    location: sp.get("location") ?? undefined,
    category: sp.get("category") ?? undefined,
    property_types: sp.getAll("property_types"),
    amenity_ids: sp.getAll("amenity_ids").map(Number),
    min_price: num("min_price"),
    max_price: num("max_price"),
    guests: num("guests"),
    bedrooms: num("bedrooms"),
    check_in: sp.get("check_in") ?? undefined,
    check_out: sp.get("check_out") ?? undefined,
    sort: sp.get("sort") ?? undefined,
  };
}

function Explore() {
  const router = useRouter();
  const sp = useSearchParams();
  const params = useMemo(() => parseParams(sp), [sp]);
  const [total, setTotal] = useState<number | undefined>();

  const browsing = !Object.values(params).some((v) => v !== undefined && v !== "" && (!Array.isArray(v) || v.length > 0));

  // forward the trip dates / guests so the detail page opens pre-filled
  const carry = new URLSearchParams();
  if (params.check_in && params.check_out) { carry.set("check_in", params.check_in); carry.set("check_out", params.check_out); }
  if (params.guests) carry.set("guests", String(params.guests));
  const query = carry.toString() ? `?${carry.toString()}` : "";

  return (
    <main className="page-x pb-16 pt-7">
      {browsing ? (
        <>
          <HomeSections />
          <section className="mt-12">
            <h2 className="mb-4 text-[20px] font-semibold sm:text-[22px]">More ways to Stayly</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { href: "/experiences", title: "Experiences", blurb: "Activities hosted by locals", image: "photo-1544551763-46a013bb70d5" },
                { href: "/services", title: "Services", blurb: "Help for your stay, on demand", image: "photo-1556911220-bff31c812dba" },
              ].map((c) => (
                <Link key={c.href} href={c.href} className="group flex items-center gap-4 rounded-2xl border border-line p-4 transition hover:border-ink hover:shadow-search">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://images.unsplash.com/${c.image}?auto=format&fit=crop&w=240&h=240&q=80&sat=30&con=12&exp=3`}
                    alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover"
                  />
                  <span>
                    <b className="block text-base">{c.title}</b>
                    <span className="text-sm text-ink-soft">{c.blurb}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
          <section className="mt-12 rounded-3xl bg-wash px-6 py-12 text-center sm:px-10">
            <h2 className="text-[24px] font-semibold sm:text-[28px]">Become a host</h2>
            <p className="mx-auto mt-2 max-w-lg text-ink-soft">
              Turn your spare space into extra income. Host on your own schedule, with Stayly Cover behind every booking.
            </p>
            <Link href="/host" className="btn-dark mt-6">Start hosting</Link>
          </section>
        </>
      ) : (
        <>
          <div className="mb-6">
            <h1 className="text-[20px] font-semibold">
              {total !== undefined ? `${total} stay${total === 1 ? "" : "s"}` : "Stays"}
              {params.location ? ` in ${params.location}` : ""}
            </h1>
            {params.category && <p className="mt-1 text-sm text-ink-soft">{params.category}</p>}
          </div>
          <ListingGrid
            params={params} query={query} onTotal={setTotal}
            onClear={() => router.push("/")}
          />
        </>
      )}
    </main>
  );
}

export default function HomePage() {
  return <Suspense><Explore /></Suspense>;
}
