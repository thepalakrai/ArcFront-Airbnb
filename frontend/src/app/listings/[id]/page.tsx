"use client";

import { format, parseISO } from "date-fns";
import { Award, Bed, Bath, Heart, MapPin, Share2, Star, Users } from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import AmenityIcon from "@/components/AmenityIcon";
import BookingCard from "@/components/BookingCard";
import DateRangePicker, { BookedRange } from "@/components/DateRangePicker";
import Gallery from "@/components/Gallery";
import LocationMap from "@/components/LocationMap";
import Modal from "@/components/Modal";
import Reviews from "@/components/Reviews";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { fromISO, plural } from "@/lib/format";
import type { ListingDetail } from "@/lib/types";

function Detail() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const { wishlist, toggleWish, toast } = useApp();
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [booked, setBooked] = useState<BookedRange[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ci, setCi] = useState<Date | null>(sp.get("check_in") ? fromISO(sp.get("check_in")!) : null);
  const [co, setCo] = useState<Date | null>(sp.get("check_out") ? fromISO(sp.get("check_out")!) : null);
  const [guests, setGuests] = useState(Number(sp.get("guests") ?? 1) || 1);
  const [amenitiesOpen, setAmenitiesOpen] = useState(false);
  const [showFull, setShowFull] = useState(false);

  const load = useCallback(() => {
    api.listing(Number(id)).then((l) => { setListing(l); setGuests((g) => Math.min(g, l.max_guests)); }).catch((e) => setError(e.message));
    api.availability(Number(id)).then((a) => setBooked(a.booked)).catch(() => setBooked([]));
  }, [id]);

  useEffect(load, [load]);
  useEffect(() => {
    window.addEventListener("stayly:user-changed", load);
    return () => window.removeEventListener("stayly:user-changed", load);
  }, [load]);

  // drop a pre-filled range that collides with an existing booking
  useEffect(() => {
    if (!ci || !co || booked.length === 0) return;
    const clash = booked.some((b) => parseISO(b.check_in) < co && parseISO(b.check_out) > ci);
    if (clash) { setCi(null); setCo(null); toast("Those dates aren't available — please pick new ones", "info"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booked]);

  if (error) {
    return (
      <div className="page-narrow py-32 text-center">
        <h1 className="text-2xl font-semibold">This listing isn&apos;t available</h1>
        <p className="mt-2 text-ink-soft">{error}</p>
      </div>
    );
  }
  if (!listing) {
    return (
      <div className="page-narrow py-10">
        <div className="skeleton h-8 w-1/2 rounded" />
        <div className="skeleton mt-6 h-[420px] rounded-xl" />
      </div>
    );
  }

  const l = listing;
  const wished = wishlist.has(l.id);
  const photos = l.images.map((i) => i.url);
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); toast("Link copied to clipboard"); }
    catch { toast("Couldn't copy the link", "error"); }
  };

  return (
    <main className="page-narrow pb-16 pt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-[26px] font-semibold">{l.title}</h1>
        <div className="flex gap-1 text-sm font-semibold">
          <button onClick={share} className="flex items-center gap-2 rounded-lg px-3 py-2 underline hover:bg-wash"><Share2 size={16} /> Share</button>
          <button onClick={() => toggleWish(l.id)} className="flex items-center gap-2 rounded-lg px-3 py-2 underline hover:bg-wash" aria-pressed={wished}>
            <Heart size={16} className={wished ? "fill-brand text-brand" : ""} /> {wished ? "Saved" : "Save"}
          </button>
        </div>
      </div>
      <div className="mb-5 mt-1 flex flex-wrap items-center gap-x-2 text-sm">
        {l.rating && (<><Star size={14} className="fill-ink" /><b>{l.rating.toFixed(2)}</b><span>·</span><a href="#reviews" className="font-semibold underline">{plural(l.review_count, "review")}</a><span>·</span></>)}
        {l.host.is_superhost && (<><Award size={14} /><span className="font-semibold">Superhost</span><span>·</span></>)}
        <span className="font-semibold underline">{l.city}, {l.state}, {l.country}</span>
      </div>

      <Gallery images={photos} title={l.title} />

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="flex items-center justify-between border-b border-line pb-6">
            <div>
              <h2 className="text-[22px] font-semibold">{l.property_type} hosted by {l.host.name}</h2>
              <p className="mt-1 text-ink-soft">
                {plural(l.max_guests, "guest")} · {plural(l.bedrooms, "bedroom")} · {plural(l.beds, "bed")} · {plural(l.bathrooms, "bath")}
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={l.host.avatar_url} alt={l.host.name} className="h-14 w-14 rounded-full bg-wash object-cover" />
          </div>

          <div className="space-y-5 border-b border-line py-8">
            <div className="flex gap-4"><MapPin size={24} strokeWidth={1.5} /><div><div className="font-semibold">Great location</div><div className="text-sm text-ink-soft">Guests love the neighbourhood around {l.city}.</div></div></div>
            <div className="flex gap-4"><Users size={24} strokeWidth={1.5} /><div><div className="font-semibold">Room for {plural(l.max_guests, "guest")}</div><div className="text-sm text-ink-soft">{plural(l.bedrooms, "bedroom")} and {plural(l.bathrooms, "bathroom")} for everyone.</div></div></div>
            {l.host.is_superhost && <div className="flex gap-4"><Award size={24} strokeWidth={1.5} /><div><div className="font-semibold">{l.host.name.split(" ")[0]} is a Superhost</div><div className="text-sm text-ink-soft">Superhosts are experienced, highly rated hosts.</div></div></div>}
          </div>

          <div className="border-b border-line py-8">
            <p className={`whitespace-pre-line leading-relaxed ${showFull ? "" : "line-clamp-5"}`}>{l.description}</p>
            <button className="mt-3 font-semibold underline" onClick={() => setShowFull((s) => !s)}>{showFull ? "Show less" : "Show more"}</button>
          </div>

          <div className="border-b border-line py-8">
            <h2 className="mb-6 text-[22px] font-semibold">Where you&apos;ll sleep</h2>
            <div className="inline-flex flex-col gap-2 rounded-xl border border-line p-5">
              <Bed size={26} strokeWidth={1.5} /><div className="font-semibold">Bedrooms</div>
              <div className="text-sm text-ink-soft">{plural(l.bedrooms, "bedroom")} · {plural(l.beds, "bed")}</div>
            </div>
          </div>

          <div className="border-b border-line py-8">
            <h2 className="mb-6 text-[22px] font-semibold">What this place offers</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {l.amenities.slice(0, 8).map((a) => (
                <div key={a.id} className="flex items-center gap-4"><AmenityIcon name={a.icon} /><span>{a.name}</span></div>
              ))}
            </div>
            {l.amenities.length > 8 && (
              <button className="btn-outline mt-8 !px-6 !py-3" onClick={() => setAmenitiesOpen(true)}>Show all {l.amenities.length} amenities</button>
            )}
            <Modal open={amenitiesOpen} onClose={() => setAmenitiesOpen(false)} title="What this place offers">
              <ul className="divide-y divide-line">
                {l.amenities.map((a) => <li key={a.id} className="flex items-center gap-4 py-4"><AmenityIcon name={a.icon} /><span>{a.name}</span></li>)}
              </ul>
            </Modal>
          </div>

          <div className="py-8" id="calendar">
            <h2 className="text-[22px] font-semibold">
              {ci && co ? plural(Math.round((co.getTime() - ci.getTime()) / 86400000), "night") + ` in ${l.city}` : "Select check-in date"}
            </h2>
            <p className="mb-6 mt-1 text-sm text-ink-soft">{ci && co ? `${format(ci, "d MMM yyyy")} – ${format(co, "d MMM yyyy")}` : "Add your travel dates for exact pricing"}</p>
            <DateRangePicker checkIn={ci} checkOut={co} onChange={(a, b) => { setCi(a); setCo(b); }} booked={booked} />
            {(ci || co) && <button className="mt-4 font-semibold underline" onClick={() => { setCi(null); setCo(null); }}>Clear dates</button>}
          </div>
        </div>

        <aside className="hidden lg:block">
          <BookingCard listing={l} booked={booked} checkIn={ci} checkOut={co} onDates={(a, b) => { setCi(a); setCo(b); }} guests={guests} onGuests={setGuests} />
        </aside>
      </div>

      {/* mobile sticky reserve bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white p-4 lg:hidden">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4">
          <div><b className="text-lg">₹{l.price_per_night.toLocaleString("en-IN")}</b> <span className="text-sm">night</span></div>
          <a href="#calendar" className="btn-primary !px-6 !py-2.5">Check availability</a>
        </div>
      </div>

      <Reviews listing={l} />

      <section className="border-t border-line py-10">
        <h2 className="mb-2 text-[22px] font-semibold">Where you&apos;ll be</h2>
        <p className="mb-6 text-ink-soft">{l.city}, {l.state}, {l.country}</p>
        <LocationMap lat={l.latitude} lng={l.longitude} label={l.city} />
      </section>

      <section className="border-t border-line py-10">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={l.host.avatar_url} alt="" className="h-16 w-16 rounded-full bg-wash object-cover" />
          <div>
            <h2 className="text-[22px] font-semibold">Hosted by {l.host.name}</h2>
            <p className="text-sm text-ink-soft">Joined in {format(parseISO(l.host.joined_at), "MMMM yyyy")}{l.host.is_superhost ? " · Superhost" : ""}</p>
          </div>
        </div>
        <p className="mt-6 max-w-2xl leading-relaxed">{l.host.bio}</p>
        <button className="btn-dark mt-6" onClick={() => toast("Messaging is coming soon", "info")}>Message host</button>
      </section>
    </main>
  );
}

export default function ListingPage() {
  return <Suspense><Detail /></Suspense>;
}
