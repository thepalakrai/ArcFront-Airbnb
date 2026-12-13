"use client";

import { format, parseISO } from "date-fns";
import {
  Award, BadgeCheck, Bed, Bookmark, CalendarCheck, Check, ChevronLeft, ChevronRight, DoorOpen, Flag, Heart, KeyRound, Languages,
  MessageSquare, Share2, Star, Wheat, X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import AmenityIcon from "@/components/AmenityIcon";
import BookingCard, { type GuestCounts } from "@/components/BookingCard";
import CancellationPolicyText from "@/components/CancellationPolicy";
import ContactHostModal from "@/components/ContactHostModal";
import DateRangePicker, { BookedRange } from "@/components/DateRangePicker";
import Gallery from "@/components/Gallery";
import ListingCard from "@/components/ListingCard";
import LocationMap from "@/components/LocationMap";
import Modal from "@/components/Modal";
import ReportModal from "@/components/ReportModal";
import Reviews from "@/components/Reviews";
import { useApp } from "@/context/AppContext";
import { api, ApiError, errorMessage, getToken } from "@/lib/api";
import { fromISO, inr, plural } from "@/lib/format";
import type { Availability, ListingCardData, ListingDetail, RoomType } from "@/lib/types";

const ROOM_LABEL: Record<RoomType, string> = { entire_home: "Entire home", private_room: "Private room", shared_room: "Shared room" };

/** "15:00" -> "3:00 PM" */
function clock(t: string) {
  const [h, m] = t.split(":").map(Number);
  if (Number.isNaN(h)) return t;
  return format(new Date(2000, 0, 1, h, m || 0), "h:mm a");
}

const validDate = (s: string | null) => {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = fromISO(s);
  return Number.isNaN(d.getTime()) ? null : d;
};
const num = (s: string | null, fallback: number) => {
  const n = Number(s);
  return s !== null && Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
};

function GuestFavourite({ l }: { l: ListingDetail }) {
  return (
    <div className="my-8 flex items-center justify-center gap-4 rounded-2xl border border-line px-4 py-6 text-center sm:gap-8" role="note">
      <Wheat size={56} strokeWidth={1.25} className="hidden shrink-0 -scale-x-100 sm:block" aria-hidden="true" />
      <div className="min-w-0 max-w-[260px]">
        <div className="text-xl font-semibold">Guest favourite</div>
        <p className="mt-1 text-sm text-ink-soft">One of the most loved homes on Stayly, based on ratings and reviews from guests.</p>
      </div>
      <div className="flex shrink-0 items-center gap-4 sm:gap-6">
        <div>
          <div className="text-[28px] font-bold leading-none">{l.rating?.toFixed(2)}</div>
          <div className="mt-1 flex justify-center gap-0.5" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={9} className="fill-ink" />)}</div>
        </div>
        <div className="border-l border-line pl-4 sm:pl-6">
          <div className="text-[28px] font-bold leading-none">{l.review_count}</div>
          <div className="mt-1 text-xs text-ink-soft">{l.review_count === 1 ? "Review" : "Reviews"}</div>
        </div>
      </div>
      <Wheat size={56} strokeWidth={1.25} className="hidden shrink-0 sm:block" aria-hidden="true" />
    </div>
  );
}

function Rule({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      {ok ? <Check size={18} aria-label="Allowed" /> : <X size={18} className="text-ink-soft" aria-label="Not allowed" />}
      <span className={ok ? "" : "text-ink-soft"}>{children}</span>
    </li>
  );
}

function SimilarHomes({ items }: { items: ListingCardData[] }) {
  const rail = useRef<HTMLDivElement>(null);
  if (items.length === 0) return null;
  const go = (d: number) => rail.current?.scrollBy({ left: d * (rail.current.clientWidth * 0.85), behavior: "smooth" });
  const arrow = "flex h-8 w-8 items-center justify-center rounded-full bg-wash text-ink-soft transition hover:bg-line";
  return (
    <section className="border-t border-line py-10" aria-labelledby="similar-h">
      <div className="mb-5 flex items-center justify-between">
        <h2 id="similar-h" className="text-[22px] font-semibold">Similar homes</h2>
        <div className="flex gap-2">
          <button type="button" className={arrow} onClick={() => go(-1)} aria-label="Scroll similar homes left"><ChevronLeft size={16} /></button>
          <button type="button" className={arrow} onClick={() => go(1)} aria-label="Scroll similar homes right"><ChevronRight size={16} /></button>
        </div>
      </div>
      <div ref={rail} className="no-scrollbar -mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2">
        {items.map((s) => <div key={s.id} className="w-[220px] shrink-0 snap-start sm:w-[240px]"><ListingCard listing={s} /></div>)}
      </div>
    </section>
  );
}

function Detail({ id, initial }: { id: number; initial: ListingDetail | null }) {
  const { user, wishlist, toggleWish, openSave, openLogin, setWished, toast } = useApp();
  const [listing, setListing] = useState<ListingDetail | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [avail, setAvail] = useState<Availability | null>(null);
  const [similar, setSimilar] = useState<ListingCardData[]>([]);
  const [ci, setCi] = useState<Date | null>(null);
  const [co, setCo] = useState<Date | null>(null);
  const [guests, setGuests] = useState<GuestCounts>({ adults: 1, children: 0, infants: 0, pets: 0 });
  const [amenitiesOpen, setAmenitiesOpen] = useState(false);
  const [showFull, setShowFull] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Search dates / guests arrive as query params. They're read after mount (not with useSearchParams) so the page
  // stays fully server-rendered for SEO.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    setCi(validDate(sp.get("check_in")));
    setCo(validDate(sp.get("check_out")));
    const adults = sp.get("adults");
    setGuests({
      adults: Math.max(1, adults !== null ? num(adults, 1) : num(sp.get("guests"), 1)),
      children: num(sp.get("children"), 0),
      infants: num(sp.get("infants"), 0),
      pets: num(sp.get("pets"), 0),
    });
  }, []);

  // Re-fetch in the browser WITH the token: gives is_wishlisted and lets an owner open their unlisted listing.
  const load = useCallback(() => {
    api.listing(id)
      .then((l) => {
        setListing(l);
        setError(null);
        if (getToken()) setWished(l.id, l.is_wishlisted);
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) { setListing(null); setError("We couldn't find this listing. It may have been removed or paused by the host."); }
        else setError((cur) => cur ?? errorMessage(e));
      });
    api.availability(id).then(setAvail).catch(() => setAvail(null));
  }, [id, setWished]);

  useEffect(load, [load]);
  useEffect(() => {
    window.addEventListener("stayly:user-changed", load);
    return () => window.removeEventListener("stayly:user-changed", load);
  }, [load]);
  useEffect(() => { api.similar(id).then(setSimilar).catch(() => setSimilar([])); }, [id]);

  // keep the guest counts and chosen dates inside what the host allows
  const l = listing;
  useEffect(() => {
    if (!l) return;
    setGuests((g) => {
      let { adults, children } = g;
      while (adults + children > l.max_guests && children > 0) children--;
      while (adults + children > l.max_guests && adults > 1) adults--;
      const pets = l.pets_allowed ? g.pets : 0;
      return adults === g.adults && children === g.children && pets === g.pets ? g : { ...g, adults, children, pets };
    });
  }, [l]);

  const rules = l && {
    min: avail?.min_nights ?? l.min_nights, max: avail?.max_nights ?? l.max_nights, notice: avail?.advance_notice_days ?? l.advance_notice_days,
  };
  const booked: BookedRange[] = avail?.booked ?? [];
  useEffect(() => {
    if (!ci || !co || !rules || !avail) return;
    const nights = Math.round((co.getTime() - ci.getTime()) / 86400000);
    const clash = booked.some((b) => parseISO(b.check_in) < co && parseISO(b.check_out) > ci);
    const early = (ci.getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000 < rules.notice;
    if (clash || early || nights < rules.min || nights > rules.max || ci < new Date(new Date().setHours(0, 0, 0, 0))) {
      setCi(null); setCo(null);
      toast("Those dates aren't available — please pick new ones", "info");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avail]);

  if (!l) {
    if (error) {
      return (
        <main className="page-narrow py-32 text-center">
          <h1 className="text-2xl font-semibold">This listing isn&apos;t available</h1>
          <p className="mt-2 text-ink-soft">{error}</p>
          <Link href="/" className="btn-dark mt-6">Back to search</Link>
        </main>
      );
    }
    return (
      <div className="page-narrow py-10" aria-busy="true">
        <div className="skeleton h-8 w-1/2 rounded" />
        <div className="skeleton mt-6 h-[420px] rounded-xl" />
      </div>
    );
  }

  const wished = wishlist.has(l.id);
  const isOwner = user?.id === l.host.id;
  const paused = l.status === "unlisted";
  const where = [l.neighbourhood, l.city].filter(Boolean).join(", ");
  const nightsPicked = ci && co ? Math.round((co.getTime() - ci.getTime()) / 86400000) : 0;
  const hostFirst = l.host.name.split(" ")[0];
  const rooms = l.sleeping_arrangements.length > 0
    ? l.sleeping_arrangements
    : [{ room: plural(l.bedrooms, "bedroom"), beds: plural(l.beds, "bed") }];
  const needLogin = (msg: string) => {
    if (user) return false;
    toast(msg, "info");
    openLogin();
    return true;
  };
  const openContact = () => { if (!needLogin("Log in to message the host")) { setSheetOpen(false); setContactOpen(true); } };
  const openReport = () => { if (!needLogin("Log in to report a listing")) { setSheetOpen(false); setReportOpen(true); } };
  const share = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}/listings/${l.id}`); toast("Link copied to clipboard"); }
    catch { toast("Couldn't copy the link", "error"); }
  };
  const iconBtn = "flex items-center gap-2 rounded-lg px-3 py-2 underline hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink";

  const cardProps = {
    listing: l, booked, checkIn: ci, checkOut: co, onDates: (a: Date | null, b: Date | null) => { setCi(a); setCo(b); },
    guests, onGuests: setGuests, onContact: openContact, onReport: openReport,
  };

  return (
    <main className="page-narrow pb-28 pt-6 lg:pb-16">
      {paused && (
        <div role="status" className="mb-5 rounded-xl border border-line bg-wash p-4 text-sm">
          <b>This listing is paused (unlisted).</b>{" "}
          {isOwner ? "Guests can't find or book it until you publish it again from your host dashboard." : "It isn't visible in search and can't be booked right now."}
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-[26px] font-semibold">{l.title}</h1>
        <div className="flex flex-wrap gap-1 text-sm font-semibold">
          <button onClick={share} className={iconBtn}><Share2 size={16} aria-hidden="true" /> Share</button>
          <button onClick={() => openSave(l.id)} className={iconBtn}><Bookmark size={16} aria-hidden="true" /> Save</button>
          <button
            onClick={() => toggleWish(l.id)} aria-pressed={wished} aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
            className="rounded-lg px-3 py-2 hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
          >
            <Heart size={18} className={wished ? "fill-brand text-brand" : ""} />
          </button>
        </div>
      </div>
      <div className="mb-5 mt-1 flex flex-wrap items-center gap-x-2 text-sm">
        {l.rating && (<><Star size={14} className="fill-ink" aria-hidden="true" /><b>{l.rating.toFixed(2)}</b><span>·</span><a href="#reviews" className="font-semibold underline">{plural(l.review_count, "review")}</a><span>·</span></>)}
        {l.is_guest_favourite && (<><span className="font-semibold">Guest favourite</span><span>·</span></>)}
        {l.host.is_superhost && (<><Award size={14} aria-hidden="true" /><span className="font-semibold">Superhost</span><span>·</span></>)}
        <a href="#location" className="font-semibold underline">{l.city}, {l.state}, {l.country}</a>
      </div>

      <Gallery images={l.images.map((i) => ({ url: i.url, caption: i.caption }))} title={l.title} />

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-4 border-b border-line pb-6">
            <div>
              <h2 className="text-[22px] font-semibold">{ROOM_LABEL[l.room_type]} in {where}</h2>
              <p className="mt-1 text-sm text-ink-soft">{l.property_type} · hosted by {l.host.name}</p>
              <p className="mt-1 text-ink-soft">
                {plural(l.max_guests, "guest")} · {plural(l.bedrooms, "bedroom")} · {plural(l.beds, "bed")} · {plural(l.bathrooms, "bath")}
              </p>
            </div>
            <Link href={`/users/${l.host.id}`} aria-label={`View ${l.host.name}'s profile`} className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.host.avatar_url} alt="" className="h-14 w-14 rounded-full bg-wash object-cover" />
            </Link>
          </div>

          {l.is_guest_favourite && l.rating && <GuestFavourite l={l} />}

          <div className="space-y-5 border-b border-line py-8">
            {l.self_check_in && <div className="flex gap-4"><KeyRound size={24} strokeWidth={1.5} aria-hidden="true" /><div><div className="font-semibold">Self check-in</div><div className="text-sm text-ink-soft">You can let yourself in on arrival.</div></div></div>}
            {l.host.is_superhost && <div className="flex gap-4"><Award size={24} strokeWidth={1.5} aria-hidden="true" /><div><div className="font-semibold">{hostFirst} is a Superhost</div><div className="text-sm text-ink-soft">Superhosts are experienced, highly rated hosts.</div></div></div>}
            {l.cancellation_policy === "flexible" && <div className="flex gap-4"><CalendarCheck size={24} strokeWidth={1.5} aria-hidden="true" /><div><div className="font-semibold">Free cancellation</div><div className="text-sm text-ink-soft">Cancel up to 24 hours before check-in.</div></div></div>}
            <div className="flex gap-4"><DoorOpen size={24} strokeWidth={1.5} aria-hidden="true" /><div><div className="font-semibold">Check-in after {clock(l.check_in_time)}</div><div className="text-sm text-ink-soft">Checkout before {clock(l.check_out_time)}.</div></div></div>
          </div>

          <div className="border-b border-line py-8">
            <p className={`whitespace-pre-line break-words leading-relaxed ${showFull ? "" : "line-clamp-5"}`}>{l.description}</p>
            {l.description.length > 260 && (
              <button className="mt-3 font-semibold underline" onClick={() => setShowFull((s) => !s)} aria-expanded={showFull}>{showFull ? "Show less" : "Show more"}</button>
            )}
          </div>

          <div className="border-b border-line py-8">
            <h2 className="mb-6 text-[22px] font-semibold">Where you&apos;ll sleep</h2>
            <div className="no-scrollbar -mx-1 flex gap-4 overflow-x-auto px-1 pb-1">
              {rooms.map((r, i) => (
                <div key={i} className="flex w-[200px] shrink-0 flex-col gap-2 rounded-xl border border-line p-5">
                  <Bed size={26} strokeWidth={1.5} aria-hidden="true" />
                  <div className="font-semibold">{r.room}</div>
                  <div className="text-sm text-ink-soft">{r.beds}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-b border-line py-8">
            <h2 className="mb-6 text-[22px] font-semibold">What this place offers</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {l.amenities.slice(0, 10).map((a) => (
                <div key={a.id} className="flex items-center gap-4"><AmenityIcon name={a.icon} /><span>{a.name}</span></div>
              ))}
            </div>
            {l.amenities.length > 10 && (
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
              {nightsPicked > 0 ? `${plural(nightsPicked, "night")} in ${l.city}` : "Select check-in date"}
            </h2>
            <p className="mb-6 mt-1 text-sm text-ink-soft">
              {ci && co ? `${format(ci, "d MMM yyyy")} – ${format(co, "d MMM yyyy")}` : `Minimum stay: ${plural(rules!.min, "night")}. Add your travel dates for exact pricing.`}
            </p>
            <DateRangePicker
              checkIn={ci} checkOut={co} onChange={(a, b) => { setCi(a); setCo(b); }} booked={booked}
              minNights={rules!.min} maxNights={rules!.max} advanceNoticeDays={rules!.notice}
            />
            {(ci || co) && <button className="mt-4 font-semibold underline" onClick={() => { setCi(null); setCo(null); }}>Clear dates</button>}
          </div>
        </div>

        <aside className="hidden lg:block" aria-label="Booking">
          <BookingCard {...cardProps} />
        </aside>
      </div>

      {/* mobile sticky reserve bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white p-4 lg:hidden">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4">
          <div><b className="text-lg">{inr(l.price_per_night)}</b> <span className="text-sm">night</span></div>
          <button className="btn-primary !px-6 !py-2.5" onClick={() => setSheetOpen(true)}>{ci && co ? "Reserve" : "Check availability"}</button>
        </div>
      </div>
      <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} title="Reserve" size="sm">
        <BookingCard {...cardProps} embedded />
      </Modal>

      <Reviews listing={l} />

      <section id="location" className="border-t border-line py-10">
        <h2 className="mb-2 text-[22px] font-semibold">Where you&apos;ll be</h2>
        <p className="mb-6 text-ink-soft">{[l.neighbourhood, l.city, l.state, l.country].filter(Boolean).join(", ")}</p>
        <LocationMap lat={l.latitude} lng={l.longitude} label={l.title} />
      </section>

      <section id="host" className="border-t border-line py-10" aria-labelledby="host-h">
        <h2 id="host-h" className="mb-6 text-[22px] font-semibold">Meet your host</h2>
        <div className="grid gap-8 md:grid-cols-[320px_1fr]">
          <div className="rounded-3xl bg-white p-6 shadow-card">
            <Link href={`/users/${l.host.id}`} className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.host.avatar_url} alt="" className="h-20 w-20 rounded-full bg-wash object-cover" />
              <div>
                <div className="text-2xl font-semibold hover:underline">{l.host.name}</div>
                {l.host.is_superhost && <div className="mt-1 flex items-center gap-1 text-sm font-semibold"><Award size={14} aria-hidden="true" /> Superhost</div>}
              </div>
            </Link>
          </div>
          <div>
            <ul className="space-y-2 text-sm">
              <li>Joined in {format(parseISO(l.host.joined_at), "MMMM yyyy")}</li>
              {l.host.languages && <li className="flex items-center gap-2"><Languages size={16} aria-hidden="true" /> Speaks {l.host.languages}</li>}
              {l.host.email_verified && <li className="flex items-center gap-2"><BadgeCheck size={16} aria-hidden="true" /> Email verified</li>}
            </ul>
            {l.host.bio && <p className="mt-5 max-w-2xl whitespace-pre-line break-words leading-relaxed">{l.host.bio}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              {!isOwner && !paused && <button className="btn-dark" onClick={openContact}><MessageSquare size={16} className="mr-2" aria-hidden="true" /> Contact host</button>}
              <Link href={`/users/${l.host.id}`} className="btn-outline !py-3">View profile</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-line py-10" aria-labelledby="know-h">
        <h2 id="know-h" className="mb-6 text-[22px] font-semibold">Things to know</h2>
        <div className="grid gap-10 md:grid-cols-3">
          <div>
            <h3 className="mb-3 font-semibold">House rules</h3>
            <ul className="space-y-2 text-sm">
              <li>Check-in after {clock(l.check_in_time)}</li>
              <li>Checkout before {clock(l.check_out_time)}</li>
              <li>{plural(l.max_guests, "guest")} maximum</li>
              <Rule ok={l.pets_allowed}>{l.pets_allowed ? "Pets allowed" : "No pets"}</Rule>
              <Rule ok={l.smoking_allowed}>{l.smoking_allowed ? "Smoking allowed" : "No smoking"}</Rule>
              <Rule ok={l.events_allowed}>{l.events_allowed ? "Events allowed" : "No parties or events"}</Rule>
            </ul>
            {l.house_rules.trim() && <p className="mt-4 whitespace-pre-line break-words text-sm text-ink-soft">{l.house_rules}</p>}
          </div>
          <div>
            <h3 className="mb-3 font-semibold">Safety &amp; property</h3>
            {l.safety_notes.trim()
              ? <p className="whitespace-pre-line break-words text-sm">{l.safety_notes}</p>
              : <p className="text-sm text-ink-soft">The host hasn&apos;t added any safety details.</p>}
          </div>
          <div>
            <h3 className="mb-3 font-semibold">Cancellation policy</h3>
            <CancellationPolicyText policy={l.cancellation_policy} />
            <p className="mt-3 text-xs text-ink-soft">Shown for information. This demo doesn&apos;t process payments or refunds.</p>
          </div>
        </div>
      </section>

      <SimilarHomes items={similar} />

      <div className="border-t border-line pt-8">
        <button className="flex items-center gap-2 text-sm font-semibold underline" onClick={openReport}><Flag size={14} aria-hidden="true" /> Report this listing</button>
      </div>

      <ContactHostModal open={contactOpen} onClose={() => setContactOpen(false)} listingId={l.id} listingTitle={l.title} hostName={l.host.name} />
      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} targetId={l.id} subject={l.title} />
    </main>
  );
}

export default function ListingClient(props: { id: number; initial: ListingDetail | null }) {
  return <Detail {...props} />;
}
