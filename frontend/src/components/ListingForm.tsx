"use client";

import { ArrowLeft, ArrowRight, Check, Crosshair, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ImageUploader, { MAX_PHOTOS } from "@/components/host/ImageUploader";
import { useApp } from "@/context/AppContext";
import { api, errorMessage } from "@/lib/api";
import { inr } from "@/lib/format";
import {
  EMPTY_LISTING, type Amenity, type CancellationPolicy, type ListingInput, type RoomType,
} from "@/lib/types";

// Mirrors backend/app/config.py
const CATEGORIES = [
  "Beachfront", "Cabins", "Mountain views", "Lakefront", "Historical homes",
  "Desert", "Iconic cities", "Countryside", "Amazing pools", "Treehouses",
];
const PROPERTY_TYPES = ["Apartment", "Villa", "Cabin", "Cottage", "Haveli", "Homestay", "Houseboat", "Loft", "Treehouse", "Tent", "Chalet", "Beach hut"];
const ROOM_TYPES: { id: RoomType; label: string; hint: string }[] = [
  { id: "entire_home", label: "Entire place", hint: "Guests have the whole place to themselves." },
  { id: "private_room", label: "Private room", hint: "Guests have their own room and share other spaces." },
  { id: "shared_room", label: "Shared room", hint: "Guests sleep in a space shared with others." },
];
const POLICIES: { id: CancellationPolicy; label: string; hint: string }[] = [
  { id: "flexible", label: "Flexible", hint: "Full refund up to 24 hours before check-in." },
  { id: "moderate", label: "Moderate", hint: "Full refund up to 5 days before check-in." },
  { id: "strict", label: "Strict", hint: "50% refund up to 7 days before check-in, none after." },
];
const ACCESSIBILITY = ["Step-free entry", "Wide doorways", "Accessible bathroom", "Elevator"];

const DRAFT_KEY = "stayly_listing_draft";
const STEPS = ["Basics", "Location", "Space", "Amenities", "Photos", "Pricing & rules", "Review"] as const;
const LAST = STEPS.length - 1;

type Errors = Record<string, string>;
type NumKey = {
  [K in keyof ListingInput]: ListingInput[K] extends number | null ? K : never;
}[keyof ListingInput];
const NUMERIC_KEYS = Object.keys(EMPTY_LISTING).filter((k) => {
  const v = EMPTY_LISTING[k as keyof ListingInput];
  return typeof v === "number" || (v === null && k !== "sleeping_arrangements");
}) as NumKey[];

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);
const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** Merge a stored / server object over the defaults so missing or malformed fields can't crash the wizard. */
function normalise(raw: Partial<ListingInput> | undefined): ListingInput {
  const f: ListingInput = { ...EMPTY_LISTING, ...(raw ?? {}) };
  const o = f as unknown as Record<string, unknown>;
  for (const k of NUMERIC_KEYS) {
    const v = o[k];
    if (isNum(v)) continue;
    o[k] = EMPTY_LISTING[k]; // null for optional numbers, the default for required ones
  }
  f.image_urls = Array.isArray(f.image_urls) ? f.image_urls.filter((u) => typeof u === "string") : [];
  f.image_captions = f.image_urls.map((_, i) => (typeof f.image_captions?.[i] === "string" ? f.image_captions[i] : ""));
  f.amenity_ids = Array.isArray(f.amenity_ids) ? f.amenity_ids : [];
  f.sleeping_arrangements = Array.isArray(f.sleeping_arrangements) ? f.sleeping_arrangements : [];
  return f;
}

function validateStep(step: number, f: ListingInput): Errors {
  const e: Errors = {};
  if (step === 0) {
    const t = f.title.trim().length;
    if (t < 3) e.title = "Give your place a title (at least 3 characters).";
    else if (t > 150) e.title = "The title can be at most 150 characters.";
    const d = f.description.trim().length;
    if (d < 10) e.description = "Describe your place (at least 10 characters).";
    else if (d > 5000) e.description = "The description can be at most 5,000 characters.";
  }
  if (step === 1) {
    if (!f.city.trim()) e.city = "City is required.";
    for (const k of ["city", "neighbourhood", "state", "country"] as const) {
      if (f[k].length > 80) e[k] = "Use at most 80 characters.";
    }
    if (!isNum(f.latitude) || f.latitude < -90 || f.latitude > 90) e.latitude = "Latitude must be between -90 and 90.";
    if (!isNum(f.longitude) || f.longitude < -180 || f.longitude > 180) e.longitude = "Longitude must be between -180 and 180.";
  }
  if (step === 2) {
    if (!isInt(f.max_guests) || f.max_guests < 1 || f.max_guests > 32) e.max_guests = "Guests must be between 1 and 32.";
    if (!isInt(f.bedrooms) || f.bedrooms < 0 || f.bedrooms > 32) e.bedrooms = "Bedrooms must be between 0 and 32 (0 for a studio).";
    if (!isInt(f.beds) || f.beds < 1 || f.beds > 64) e.beds = "Beds must be between 1 and 64.";
    if (!isInt(f.bathrooms) || f.bathrooms < 1 || f.bathrooms > 32) e.bathrooms = "Bathrooms must be between 1 and 32.";
    if (f.sleeping_arrangements.length > 32) e.sleeping_arrangements = "You can add up to 32 rooms.";
    else if (f.sleeping_arrangements.some((r) => r.room.length > 60 || r.beds.length > 80)) {
      e.sleeping_arrangements = "Room names can be 60 characters and bed descriptions 80.";
    }
  }
  if (step === 4) {
    if (f.image_urls.length < 1) e.image_urls = "Add at least one photo.";
    else if (f.image_urls.length > MAX_PHOTOS) e.image_urls = `You can add at most ${MAX_PHOTOS} photos.`;
  }
  if (step === 5) {
    const money = (k: "price_per_night" | "cleaning_fee" | "extra_guest_fee" | "pet_fee", min: number, max: number, msg: string) => {
      const v = f[k];
      if (!isInt(v) || v < min || v > max) e[k] = msg;
    };
    money("price_per_night", 1, 1_000_000, "Nightly price must be a whole number between 1 and 1,000,000.");
    money("cleaning_fee", 0, 100_000, "Cleaning fee must be between 0 and 100,000.");
    money("extra_guest_fee", 0, 100_000, "Extra guest fee must be between 0 and 100,000.");
    money("pet_fee", 0, 100_000, "Pet fee must be between 0 and 100,000.");
    if (f.weekend_price !== null && (!isInt(f.weekend_price) || f.weekend_price < 1 || f.weekend_price > 1_000_000)) {
      e.weekend_price = "Weekend price must be a whole number between 1 and 1,000,000, or empty.";
    }
    if (!isInt(f.weekly_discount_pct) || f.weekly_discount_pct < 0 || f.weekly_discount_pct > 60) e.weekly_discount_pct = "Weekly discount must be 0 to 60%.";
    if (!isInt(f.monthly_discount_pct) || f.monthly_discount_pct < 0 || f.monthly_discount_pct > 80) e.monthly_discount_pct = "Monthly discount must be 0 to 80%.";
    if (f.extra_guest_after !== null) {
      if (!isInt(f.extra_guest_after) || f.extra_guest_after < 1 || f.extra_guest_after > 32) e.extra_guest_after = "Enter a number between 1 and 32, or leave empty.";
      else if (f.extra_guest_after > f.max_guests) e.extra_guest_after = `Guests included in the price can't exceed the maximum guests (${f.max_guests}).`;
    }
    if (!isInt(f.min_nights) || f.min_nights < 1 || f.min_nights > 365) e.min_nights = "Minimum nights must be 1 to 365.";
    if (!isInt(f.max_nights) || f.max_nights < 1 || f.max_nights > 365) e.max_nights = "Maximum nights must be 1 to 365.";
    else if (isInt(f.min_nights) && f.max_nights < f.min_nights) e.max_nights = "Maximum nights can't be less than minimum nights.";
    if (!isInt(f.advance_notice_days) || f.advance_notice_days < 0 || f.advance_notice_days > 60) e.advance_notice_days = "Advance notice must be 0 to 60 days.";
    if (!TIME.test(f.check_in_time)) e.check_in_time = "Choose a check-in time.";
    if (!TIME.test(f.check_out_time)) e.check_out_time = "Choose a check-out time.";
    if (f.house_rules.length > 3000) e.house_rules = "House rules can be at most 3,000 characters.";
    if (f.safety_notes.length > 2000) e.safety_notes = "Safety notes can be at most 2,000 characters.";
  }
  return e;
}

const firstInvalidStep = (f: ListingInput): number => {
  for (let s = 0; s < LAST; s++) if (Object.keys(validateStep(s, f)).length) return s;
  return -1;
};

// ------------------------------------------------------------------ small building blocks
function Field({
  label, htmlFor, hint, error, children, className = "",
}: { label: string; htmlFor?: string; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
      {hint && !error && <p id={htmlFor ? `${htmlFor}-hint` : undefined} className="mt-1 text-xs text-ink-soft">{hint}</p>}
      {error && <p id={htmlFor ? `${htmlFor}-err` : undefined} role="alert" className="mt-1 text-sm text-brand-dark">{error}</p>}
    </div>
  );
}

const toText = (v: number | null) => (v === null || Number.isNaN(v) ? "" : String(v));
const parseNum = (t: string, nullable: boolean) => (t.trim() === "" ? (nullable ? null : Number.NaN) : Number(t));
const sameNum = (a: number | null, b: number | null) => a === b || (typeof a === "number" && typeof b === "number" && Number.isNaN(a) && Number.isNaN(b));

/** Number input that lets the user clear the box: empty -> null (optional fields) or NaN (required, caught by validation). */
function NumField({
  id, value, onChange, nullable = false, min, max, step = 1, placeholder, error,
}: {
  id: string; value: number | null; onChange: (v: number | null) => void; nullable?: boolean;
  min?: number; max?: number; step?: number | "any"; placeholder?: string; error?: string;
}) {
  const [text, setText] = useState(() => toText(value));
  useEffect(() => {
    setText((t) => (sameNum(parseNum(t, nullable), value) ? t : toText(value)));
  }, [value, nullable]);
  return (
    <input
      id={id}
      type="number"
      inputMode={step === "any" ? "decimal" : "numeric"}
      className="input"
      min={min}
      max={max}
      step={step}
      placeholder={placeholder}
      value={text}
      aria-invalid={!!error}
      aria-describedby={error ? `${id}-err` : `${id}-hint`}
      onChange={(e) => { setText(e.target.value); onChange(parseNum(e.target.value, nullable)); }}
    />
  );
}

function Check2({ id, checked, onChange, label, hint }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 hover:border-ink">
      <input id={id} type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span><span className="block font-medium">{label}</span>{hint && <span className="block text-sm text-ink-soft">{hint}</span>}</span>
    </label>
  );
}

function Radios<T extends string>({
  name, value, options, onChange, legend,
}: { name: string; value: T; options: { id: T; label: string; hint: string }[]; onChange: (v: T) => void; legend: string }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {options.map((o) => (
          <label key={o.id} className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink ${value === o.id ? "border-ink bg-wash ring-1 ring-ink" : "border-line hover:border-ink"}`}>
            <input type="radio" name={name} className="mt-1 h-4 w-4 shrink-0 accent-brand" checked={value === o.id} onChange={() => onChange(o.id)} />
            <span><span className="block font-semibold">{o.label}</span><span className="block text-sm text-ink-soft">{o.hint}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-5"><h3 className="text-lg font-semibold">{title}</h3>{children}</section>;
}

// ------------------------------------------------------------------ the wizard
export default function ListingForm({ listingId, initial }: { listingId?: number; initial?: ListingInput }) {
  const router = useRouter();
  const { toast } = useApp();
  const editing = listingId !== undefined;

  const [f, setF] = useState<ListingInput>(() => normalise(initial));
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(editing ? LAST : 0);
  const [errors, setErrors] = useState<Errors>({});
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [amenityError, setAmenityError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ form: ListingInput; step: number; savedAt: string } | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const dirty = useRef(false);

  useEffect(() => { if (initial) { setF(normalise(initial)); setMaxStep(LAST); } }, [initial]);

  const loadAmenities = useCallback(() => {
    setAmenityError(null);
    api.amenities().then(setAmenities).catch((e) => setAmenityError(errorMessage(e, "Couldn't load amenities")));
  }, []);
  useEffect(loadAmenities, [loadAmenities]);

  // ---- draft autosave (new listings only)
  useEffect(() => {
    if (editing) return;
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      const form = normalise(d.form);
      if (JSON.stringify(form) === JSON.stringify(EMPTY_LISTING)) return;
      setDraft({ form, step: Math.min(Math.max(Number(d.step) || 0, 0), LAST), savedAt: String(d.savedAt ?? "") });
    } catch { /* corrupt draft: ignore */ }
  }, [editing]);

  useEffect(() => {
    if (editing || draft || !dirty.current) return;
    const t = setTimeout(() => {
      try {
        const at = new Date().toISOString();
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ form: f, step, savedAt: at }));
        setSavedAt(at);
      } catch { /* storage full / unavailable */ }
    }, 700);
    return () => clearTimeout(t);
  }, [f, step, editing, draft]);

  const clearDraft = () => { try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ } };

  const set = <K extends keyof ListingInput>(k: K, v: ListingInput[K]) => {
    dirty.current = true;
    setF((p) => ({ ...p, [k]: v }));
    setErrors((p) => { if (!(k in p)) return p; const n = { ...p }; delete n[k as string]; return n; });
  };
  const err = (k: string) => errors[k];
  const inv = (k: string) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${k}-err` : `${k}-hint` });

  const goTo = (s: number) => {
    setStep(s);
    setMaxStep((m) => Math.max(m, s));
    setErrors({});
    requestAnimationFrame(() => { headingRef.current?.focus(); headingRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }); });
  };
  const next = () => {
    const e = validateStep(step, f);
    setErrors(e);
    if (Object.keys(e).length) { toast("Please fix the highlighted fields", "error"); return; }
    goTo(step + 1);
  };

  const submit = async () => {
    const bad = firstInvalidStep(f);
    if (bad !== -1) {
      goTo(bad);
      setErrors(validateStep(bad, f));
      toast("Some details need fixing before you can publish", "error");
      return;
    }
    const pairs = f.image_urls.map((u, i) => ({ u: u.trim(), c: (f.image_captions[i] ?? "").trim().slice(0, 80) })).filter((p) => p.u);
    const body: ListingInput = {
      ...f,
      title: f.title.trim(), description: f.description.trim(),
      city: f.city.trim(), neighbourhood: f.neighbourhood.trim(), state: f.state.trim(), country: f.country.trim(),
      weekend_price: f.weekend_price ?? null,
      extra_guest_after: f.extra_guest_after ?? null,
      sleeping_arrangements: f.sleeping_arrangements
        .map((r) => ({ room: r.room.trim(), beds: r.beds.trim() }))
        .filter((r) => r.room || r.beds),
      house_rules: f.house_rules.trim(), safety_notes: f.safety_notes.trim(),
      image_urls: pairs.map((p) => p.u), image_captions: pairs.map((p) => p.c),
    };
    setBusy(true);
    setServerError(null);
    try {
      if (editing) await api.updateListing(listingId, body);
      else await api.createListing(body);
      clearDraft();
      toast(editing ? "Listing updated" : "Listing published!");
      router.push("/host#listings");
    } catch (e) {
      const m = errorMessage(e, "Couldn't save the listing");
      setServerError(m);
      toast(m, "error");
    } finally {
      setBusy(false);
    }
  };

  const toggleAmenity = (id: number) => set("amenity_ids", f.amenity_ids.includes(id) ? f.amenity_ids.filter((x) => x !== id) : [...f.amenity_ids, id]);

  const [geoBusy, setGeoBusy] = useState(false);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const useMyLocation = () => {
    setGeoMsg(null);
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        dirty.current = true;
        setF((prev) => ({ ...prev, latitude: Number(p.coords.latitude.toFixed(5)), longitude: Number(p.coords.longitude.toFixed(5)) }));
        setErrors((prev) => { const n = { ...prev }; delete n.latitude; delete n.longitude; return n; });
        setGeoBusy(false);
      },
      (er) => {
        setGeoMsg(er.code === er.PERMISSION_DENIED ? "Location permission was denied. Enter the coordinates manually instead." : "Couldn't get your location. Enter the coordinates manually.");
        setGeoBusy(false);
      },
      { timeout: 10_000 },
    );
  };
  const [canGeo, setCanGeo] = useState(false);
  useEffect(() => setCanGeo(typeof navigator !== "undefined" && "geolocation" in navigator), []);

  const { accessibility, general } = useMemo(() => ({
    accessibility: amenities.filter((a) => ACCESSIBILITY.includes(a.name)),
    general: amenities.filter((a) => !ACCESSIBILITY.includes(a.name)),
  }), [amenities]);

  const amenityBox = (a: Amenity) => (
    <Check2 key={a.id} id={`am-${a.id}`} checked={f.amenity_ids.includes(a.id)} onChange={() => toggleAmenity(a.id)} label={a.name} />
  );

  const setRoom = (i: number, patch: Partial<{ room: string; beds: string }>) =>
    set("sleeping_arrangements", f.sleeping_arrangements.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  const pct = ((step + 1) / STEPS.length) * 100;

  // ------------------------------------------------------------------ steps
  const stepBody = () => {
    switch (step) {
      case 0:
        return (
          <div className="space-y-6">
            <Field label="Title" htmlFor="title" hint="Short and specific works best, e.g. “Sunny loft near Marine Drive”." error={err("title")}>
              <input id="title" className="input" maxLength={150} value={f.title} onChange={(e) => set("title", e.target.value)} {...inv("title")} />
              <p className="mt-1 text-right text-xs text-ink-soft">{f.title.length}/150</p>
            </Field>
            <Field label="Description" htmlFor="description" hint="What makes your place special? Describe the space, the neighbourhood and what guests can expect." error={err("description")}>
              <textarea id="description" className="input min-h-[160px]" maxLength={5000} value={f.description} onChange={(e) => set("description", e.target.value)} {...inv("description")} />
              <p className="mt-1 text-right text-xs text-ink-soft">{f.description.length}/5000</p>
            </Field>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Category" htmlFor="category" hint="Where guests will find you when browsing.">
                <select id="category" className="input" value={f.category} onChange={(e) => set("category", e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Property type" htmlFor="property_type">
                <select id="property_type" className="input" value={f.property_type} onChange={(e) => set("property_type", e.target.value)}>
                  {PROPERTY_TYPES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
            </div>
            <Radios legend="What will guests have?" name="room_type" value={f.room_type} options={ROOM_TYPES} onChange={(v) => set("room_type", v)} />
          </div>
        );
      case 1:
        return (
          <div className="space-y-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="City" htmlFor="city" error={err("city")}><input id="city" className="input" maxLength={80} value={f.city} onChange={(e) => set("city", e.target.value)} {...inv("city")} /></Field>
              <Field label="Neighbourhood (optional)" htmlFor="neighbourhood" error={err("neighbourhood")}><input id="neighbourhood" className="input" maxLength={80} value={f.neighbourhood} onChange={(e) => set("neighbourhood", e.target.value)} {...inv("neighbourhood")} /></Field>
              <Field label="State / region" htmlFor="state" error={err("state")}><input id="state" className="input" maxLength={80} value={f.state} onChange={(e) => set("state", e.target.value)} {...inv("state")} /></Field>
              <Field label="Country" htmlFor="country" error={err("country")}><input id="country" className="input" maxLength={80} value={f.country} onChange={(e) => set("country", e.target.value)} {...inv("country")} /></Field>
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Map coordinates</h3>
                {canGeo && (
                  <button type="button" className="btn-outline" onClick={useMyLocation} disabled={geoBusy}>
                    {geoBusy ? <Loader2 size={14} className="mr-2 animate-spin" /> : <Crosshair size={14} className="mr-2" />} Use my location
                  </button>
                )}
              </div>
              <p className="mt-1 text-sm text-ink-soft">
                Guests see your place on the map using these numbers. Tip: in Google Maps, right-click your building and click the coordinates to copy them.
              </p>
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                <Field label="Latitude" htmlFor="latitude" hint="Between -90 and 90, e.g. 19.0760" error={err("latitude")}>
                  <NumField id="latitude" step="any" min={-90} max={90} value={f.latitude} onChange={(v) => set("latitude", v as number)} error={err("latitude")} />
                </Field>
                <Field label="Longitude" htmlFor="longitude" hint="Between -180 and 180, e.g. 72.8777" error={err("longitude")}>
                  <NumField id="longitude" step="any" min={-180} max={180} value={f.longitude} onChange={(v) => set("longitude", v as number)} error={err("longitude")} />
                </Field>
              </div>
              {geoMsg && <p role="alert" className="mt-2 text-sm text-brand-dark">{geoMsg}</p>}
              {f.latitude === 0 && f.longitude === 0 && (
                <p className="mt-3 rounded-lg bg-wash p-3 text-sm text-ink-soft">Coordinates are still 0, 0 (in the ocean). Your listing will show up in the wrong place on the map until you set them.</p>
              )}
            </div>
          </div>
        );
      case 2:
        return (
          <div className="space-y-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Maximum guests" htmlFor="max_guests" error={err("max_guests")}><NumField id="max_guests" min={1} max={32} value={f.max_guests} onChange={(v) => set("max_guests", v as number)} error={err("max_guests")} /></Field>
              <Field label="Bedrooms" htmlFor="bedrooms" hint="Use 0 for a studio." error={err("bedrooms")}><NumField id="bedrooms" min={0} max={32} value={f.bedrooms} onChange={(v) => set("bedrooms", v as number)} error={err("bedrooms")} /></Field>
              <Field label="Beds" htmlFor="beds" error={err("beds")}><NumField id="beds" min={1} max={64} value={f.beds} onChange={(v) => set("beds", v as number)} error={err("beds")} /></Field>
              <Field label="Bathrooms" htmlFor="bathrooms" error={err("bathrooms")}><NumField id="bathrooms" min={1} max={32} value={f.bathrooms} onChange={(v) => set("bathrooms", v as number)} error={err("bathrooms")} /></Field>
            </div>
            <div>
              <h3 className="text-sm font-semibold">Sleeping arrangements (optional)</h3>
              <p className="mt-1 text-sm text-ink-soft">Tell guests where everyone sleeps, e.g. Bedroom 1: 1 king bed.</p>
              <ul className="mt-4 space-y-3">
                {f.sleeping_arrangements.map((r, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
                    <label className="sr-only" htmlFor={`room-${i}`}>Room {i + 1} name</label>
                    <input id={`room-${i}`} className="input sm:w-2/5" maxLength={60} placeholder="Room, e.g. Bedroom 1" value={r.room} onChange={(e) => setRoom(i, { room: e.target.value })} />
                    <label className="sr-only" htmlFor={`beds-${i}`}>Room {i + 1} beds</label>
                    <input id={`beds-${i}`} className="input flex-1" maxLength={80} placeholder="Beds, e.g. 1 king bed" value={r.beds} onChange={(e) => setRoom(i, { beds: e.target.value })} />
                    <button type="button" className="rounded-full p-2.5 hover:bg-wash" aria-label={`Remove room ${i + 1}`} onClick={() => set("sleeping_arrangements", f.sleeping_arrangements.filter((_, k) => k !== i))}><Trash2 size={16} /></button>
                  </li>
                ))}
              </ul>
              {err("sleeping_arrangements") && <p role="alert" className="mt-2 text-sm text-brand-dark">{err("sleeping_arrangements")}</p>}
              <button type="button" className="btn-outline mt-4" disabled={f.sleeping_arrangements.length >= 32} onClick={() => set("sleeping_arrangements", [...f.sleeping_arrangements, { room: "", beds: "" }])}>
                <Plus size={14} className="mr-1.5" /> Add a room
              </button>
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-8">
            {amenityError && (
              <p role="alert" className="rounded-lg border border-brand/40 bg-brand/10 p-3 text-sm">{amenityError} <button type="button" className="font-semibold underline" onClick={loadAmenities}>Retry</button></p>
            )}
            {!amenityError && amenities.length === 0 && <div className="skeleton h-40 rounded-xl" />}
            {general.length > 0 && (
              <fieldset>
                <legend className="mb-3 text-lg font-semibold">What does your place offer?</legend>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{general.map(amenityBox)}</div>
              </fieldset>
            )}
            {accessibility.length > 0 && (
              <fieldset>
                <legend className="text-lg font-semibold">Accessibility</legend>
                <p className="mb-3 mt-1 text-sm text-ink-soft">Guests can filter for these features, so only tick what is really there.</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{accessibility.map(amenityBox)}</div>
              </fieldset>
            )}
          </div>
        );
      case 4:
        return (
          <ImageUploader
            urls={f.image_urls}
            captions={f.image_captions}
            error={err("image_urls")}
            onChange={(u, c) => { dirty.current = true; setF((p) => ({ ...p, image_urls: u, image_captions: c })); setErrors((p) => { const n = { ...p }; delete n.image_urls; return n; }); }}
          />
        );
      case 5:
        return (
          <div className="space-y-10">
            <Section title="Pricing">
              <p className="-mt-3 text-sm text-ink-soft">All prices are in Indian rupees (₹) per night.</p>
              <div className="grid gap-6 sm:grid-cols-2">
                <Field label="Nightly price (₹)" htmlFor="price_per_night" error={err("price_per_night")}><NumField id="price_per_night" min={1} max={1000000} value={f.price_per_night} onChange={(v) => set("price_per_night", v as number)} error={err("price_per_night")} /></Field>
                <Field label="Weekend price (₹, optional)" htmlFor="weekend_price" hint="Charged for Friday and Saturday nights. Leave empty to use the nightly price." error={err("weekend_price")}><NumField id="weekend_price" nullable min={1} max={1000000} value={f.weekend_price} onChange={(v) => set("weekend_price", v)} error={err("weekend_price")} /></Field>
                <Field label="Cleaning fee (₹)" htmlFor="cleaning_fee" hint="One-time fee per stay." error={err("cleaning_fee")}><NumField id="cleaning_fee" min={0} max={100000} value={f.cleaning_fee} onChange={(v) => set("cleaning_fee", v as number)} error={err("cleaning_fee")} /></Field>
                <Field label="Pet fee (₹)" htmlFor="pet_fee" hint="One-time fee when guests bring pets." error={err("pet_fee")}><NumField id="pet_fee" min={0} max={100000} value={f.pet_fee} onChange={(v) => set("pet_fee", v as number)} error={err("pet_fee")} /></Field>
                <Field label="Weekly discount (%)" htmlFor="weekly_discount_pct" hint="For stays of 7 nights or more (max 60%)." error={err("weekly_discount_pct")}><NumField id="weekly_discount_pct" min={0} max={60} value={f.weekly_discount_pct} onChange={(v) => set("weekly_discount_pct", v as number)} error={err("weekly_discount_pct")} /></Field>
                <Field label="Monthly discount (%)" htmlFor="monthly_discount_pct" hint="For stays of 28 nights or more (max 80%)." error={err("monthly_discount_pct")}><NumField id="monthly_discount_pct" min={0} max={80} value={f.monthly_discount_pct} onChange={(v) => set("monthly_discount_pct", v as number)} error={err("monthly_discount_pct")} /></Field>
                <Field label="Extra guest fee (₹ per night)" htmlFor="extra_guest_fee" error={err("extra_guest_fee")}><NumField id="extra_guest_fee" min={0} max={100000} value={f.extra_guest_fee} onChange={(v) => set("extra_guest_fee", v as number)} error={err("extra_guest_fee")} /></Field>
                <Field label="…after this many guests" htmlFor="extra_guest_after" hint={`The price covers this many guests. Max ${f.max_guests || "?"}. Leave empty for no extra fee.`} error={err("extra_guest_after")}><NumField id="extra_guest_after" nullable min={1} max={32} value={f.extra_guest_after} onChange={(v) => set("extra_guest_after", v)} error={err("extra_guest_after")} /></Field>
              </div>
            </Section>

            <Section title="Booking rules">
              <div className="grid gap-6 sm:grid-cols-3">
                <Field label="Minimum nights" htmlFor="min_nights" error={err("min_nights")}><NumField id="min_nights" min={1} max={365} value={f.min_nights} onChange={(v) => set("min_nights", v as number)} error={err("min_nights")} /></Field>
                <Field label="Maximum nights" htmlFor="max_nights" error={err("max_nights")}><NumField id="max_nights" min={1} max={365} value={f.max_nights} onChange={(v) => set("max_nights", v as number)} error={err("max_nights")} /></Field>
                <Field label="Advance notice (days)" htmlFor="advance_notice_days" hint="How far ahead guests must book (0 to 60)." error={err("advance_notice_days")}><NumField id="advance_notice_days" min={0} max={60} value={f.advance_notice_days} onChange={(v) => set("advance_notice_days", v as number)} error={err("advance_notice_days")} /></Field>
                <Field label="Check-in time" htmlFor="check_in_time" error={err("check_in_time")}><input id="check_in_time" type="time" className="input" value={f.check_in_time} onChange={(e) => set("check_in_time", e.target.value)} {...inv("check_in_time")} /></Field>
                <Field label="Check-out time" htmlFor="check_out_time" error={err("check_out_time")}><input id="check_out_time" type="time" className="input" value={f.check_out_time} onChange={(e) => set("check_out_time", e.target.value)} {...inv("check_out_time")} /></Field>
              </div>
              <Radios legend="Cancellation policy" name="cancellation_policy" value={f.cancellation_policy} options={POLICIES} onChange={(v) => set("cancellation_policy", v)} />
            </Section>

            <Section title="House rules">
              <div className="grid gap-3 sm:grid-cols-2">
                <Check2 id="pets_allowed" checked={f.pets_allowed} onChange={(v) => set("pets_allowed", v)} label="Pets allowed" />
                <Check2 id="smoking_allowed" checked={f.smoking_allowed} onChange={(v) => set("smoking_allowed", v)} label="Smoking allowed" />
                <Check2 id="events_allowed" checked={f.events_allowed} onChange={(v) => set("events_allowed", v)} label="Events or parties allowed" />
                <Check2 id="self_check_in" checked={f.self_check_in} onChange={(v) => set("self_check_in", v)} label="Self check-in" hint="Lockbox, keypad or smart lock" />
              </div>
              <Field label="Additional house rules (optional)" htmlFor="house_rules" error={err("house_rules")}>
                <textarea id="house_rules" className="input min-h-[110px]" maxLength={3000} value={f.house_rules} onChange={(e) => set("house_rules", e.target.value)} {...inv("house_rules")} />
              </Field>
              <Field label="Safety notes (optional)" htmlFor="safety_notes" hint="E.g. smoke alarm, fire extinguisher, stairs, nearby water." error={err("safety_notes")}>
                <textarea id="safety_notes" className="input min-h-[90px]" maxLength={2000} value={f.safety_notes} onChange={(e) => set("safety_notes", e.target.value)} {...inv("safety_notes")} />
              </Field>
            </Section>
          </div>
        );
      default:
        return <ReviewStep f={f} amenities={amenities} onEdit={goTo} serverError={serverError} editing={editing} />;
    }
  };

  const savedLabel = savedAt ? `Draft saved ${new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : null;

  return (
    <form
      noValidate
      onSubmit={(e) => { e.preventDefault(); if (step === LAST) void submit(); else next(); }}
    >
      {draft && !editing && (
        <div role="region" aria-label="Saved draft" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-wash p-4">
          <div>
            <p className="font-semibold">Resume your draft</p>
            <p className="text-sm text-ink-soft">
              {draft.form.title.trim() ? `“${draft.form.title.trim()}”` : "An unfinished listing"}
              {draft.savedAt && ` · saved ${new Date(draft.savedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`}
            </p>
          </div>
          <div className="flex gap-3">
            <button type="button" className="btn-outline" onClick={() => { clearDraft(); setDraft(null); }}>Start fresh</button>
            <button type="button" className="btn-dark !px-5 !py-2.5 !text-sm" onClick={() => { dirty.current = true; setF(draft.form); setMaxStep(LAST); goTo(draft.step); setDraft(null); }}>Resume draft</button>
          </div>
        </div>
      )}

      {/* progress */}
      <div className="mb-8">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold">Step {step + 1} of {STEPS.length}</span>
          <span className="text-ink-soft" aria-live="polite">{!editing && savedLabel}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-wash" role="progressbar" aria-label="Listing progress" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}>
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
        </div>
        <ol className="mt-3 hidden flex-wrap gap-x-5 gap-y-1 text-sm md:flex">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button
                type="button"
                disabled={i > maxStep}
                aria-current={i === step ? "step" : undefined}
                onClick={() => { if (i === step) return; if (i > step) { const e = validateStep(step, f); setErrors(e); if (Object.keys(e).length) return; } goTo(i); }}
                className={`flex items-center gap-1.5 rounded py-1 ${i === step ? "font-semibold text-ink" : i <= maxStep ? "text-ink-soft hover:text-ink" : "cursor-not-allowed text-ink-soft/50"}`}
              >
                {i < step || (i <= maxStep && i !== step && editing) ? <Check size={13} aria-hidden /> : <span aria-hidden>{i + 1}.</span>} {s}
              </button>
            </li>
          ))}
        </ol>
      </div>

      <h2 ref={headingRef} tabIndex={-1} className="mb-6 text-2xl font-semibold outline-none">
        {["Tell guests about your place", "Where is it?", "How much space is there?", "What amenities do you offer?", "Add some photos", "Pricing and rules", "Review and " + (editing ? "save" : "publish")][step]}
      </h2>

      {stepBody()}

      <div className="mt-10 flex items-center justify-between border-t border-line pt-6">
        <button type="button" className="btn-outline !py-3" onClick={() => goTo(step - 1)} disabled={step === 0 || busy}>
          <ArrowLeft size={16} className="mr-2" /> Back
        </button>
        {step < LAST ? (
          <button type="button" className="btn-dark" onClick={next}>Next <ArrowRight size={16} className="ml-2" /></button>
        ) : (
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy && <Loader2 size={16} className="mr-2 animate-spin" />}{editing ? "Save changes" : "Publish listing"}
          </button>
        )}
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ review step
function ReviewStep({
  f, amenities, onEdit, serverError, editing,
}: { f: ListingInput; amenities: Amenity[]; onEdit: (step: number) => void; serverError: string | null; editing: boolean }) {
  const names = amenities.filter((a) => f.amenity_ids.includes(a.id)).map((a) => a.name);
  const room = ROOM_TYPES.find((r) => r.id === f.room_type)?.label ?? f.room_type;
  const rows: { step: number; title: string; lines: string[] }[] = [
    { step: 0, title: "Basics", lines: [f.title, `${f.property_type} · ${room} · ${f.category}`, f.description.length > 160 ? `${f.description.slice(0, 160)}…` : f.description] },
    { step: 1, title: "Location", lines: [[f.neighbourhood, f.city, f.state, f.country].filter(Boolean).join(", "), `Coordinates: ${isNum(f.latitude) ? f.latitude : "?"}, ${isNum(f.longitude) ? f.longitude : "?"}`] },
    { step: 2, title: "Space", lines: [`${f.max_guests} guests · ${f.bedrooms} bedroom${f.bedrooms === 1 ? "" : "s"} · ${f.beds} bed${f.beds === 1 ? "" : "s"} · ${f.bathrooms} bathroom${f.bathrooms === 1 ? "" : "s"}`] },
    { step: 3, title: "Amenities", lines: [names.length ? names.join(", ") : "None selected"] },
    {
      step: 5, title: "Pricing and rules",
      lines: [
        `${inr(f.price_per_night)} / night${f.weekend_price ? ` (${inr(f.weekend_price)} Fri & Sat)` : ""}`,
        `Cleaning ${inr(f.cleaning_fee || 0)} · weekly discount ${f.weekly_discount_pct}% · monthly discount ${f.monthly_discount_pct}%`,
        `${f.min_nights}–${f.max_nights} nights · ${f.advance_notice_days} day${f.advance_notice_days === 1 ? "" : "s"} notice · check-in ${f.check_in_time}, check-out ${f.check_out_time}`,
        `${POLICIES.find((p) => p.id === f.cancellation_policy)?.label} cancellation`,
      ],
    },
  ];
  return (
    <div className="space-y-6">
      <p className="text-ink-soft">Take a last look. You can change any of this later from your dashboard.</p>
      {f.image_urls.length > 0 && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-line p-4">
          <div className="flex gap-2 overflow-hidden">
            {f.image_urls.slice(0, 4).map((u, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={`${u}-${i}`} src={u} alt="" className="h-16 w-24 rounded-lg object-cover" />
            ))}
          </div>
          <div className="shrink-0 text-right text-sm">
            <p className="font-semibold">{f.image_urls.length} photo{f.image_urls.length === 1 ? "" : "s"}</p>
            <button type="button" className="underline" onClick={() => onEdit(4)}>Edit</button>
          </div>
        </div>
      )}
      {rows.map((r) => (
        <div key={r.title} className="rounded-2xl border border-line p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">{r.title}</h3>
            <button type="button" className="text-sm underline" onClick={() => onEdit(r.step)}>Edit</button>
          </div>
          <ul className="mt-2 space-y-1 text-sm text-ink-soft">{r.lines.filter(Boolean).map((l, i) => <li key={i}>{l}</li>)}</ul>
        </div>
      ))}
      {serverError && (
        <p role="alert" className="rounded-xl border border-brand/40 bg-brand/10 p-4 text-sm"><span className="font-semibold">The server rejected this listing:</span> {serverError}</p>
      )}
      {!editing && <p className="text-sm text-ink-soft">Your listing goes live as soon as you publish. You can pause it any time from the dashboard.</p>}
    </div>
  );
}
