"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import type { Amenity, ListingInput } from "@/lib/types";
import { CATEGORIES } from "./CategoryBar";
import { Stepper } from "./GuestPicker";

const PROPERTY_TYPES = ["Apartment", "Villa", "Cabin", "Cottage", "Haveli", "Homestay", "Houseboat", "Loft", "Treehouse", "Tent", "Chalet", "Beach hut"];

export const EMPTY: ListingInput = {
  title: "", description: "", property_type: "Apartment", category: "Iconic cities",
  city: "", state: "", country: "India", latitude: 20.5937, longitude: 78.9629,
  price_per_night: 3000, cleaning_fee: 500, max_guests: 2, bedrooms: 1, beds: 1, bathrooms: 1,
  image_urls: [""], amenity_ids: [],
};

type Errors = Partial<Record<keyof ListingInput, string>>;

function validate(f: ListingInput): Errors {
  const e: Errors = {};
  if (f.title.trim().length < 3) e.title = "Give your place a title (at least 3 characters)";
  if (f.description.trim().length < 10) e.description = "Describe your place (at least 10 characters)";
  if (!f.city.trim()) e.city = "City is required";
  if (!(f.price_per_night > 0)) e.price_per_night = "Price must be greater than 0";
  const urls = f.image_urls.map((u) => u.trim()).filter(Boolean);
  if (urls.length === 0) e.image_urls = "Add at least one photo URL";
  else if (urls.some((u) => !/^https?:\/\//i.test(u))) e.image_urls = "Photo URLs must start with http:// or https://";
  return e;
}

export default function ListingForm({ listingId, initial }: { listingId?: number; initial?: ListingInput }) {
  const router = useRouter();
  const { toast } = useApp();
  const [f, setF] = useState<ListingInput>(initial ?? EMPTY);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.amenities().then(setAmenities).catch(() => undefined); }, []);
  useEffect(() => { if (initial) setF(initial); }, [initial]);

  const set = <K extends keyof ListingInput>(k: K, v: ListingInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const err = (k: keyof ListingInput) => errors[k] && <p className="mt-1 text-sm text-brand-dark">{errors[k]}</p>;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(f);
    setErrors(errs);
    if (Object.keys(errs).length) { toast("Please fix the highlighted fields", "error"); return; }
    setBusy(true);
    const body = { ...f, image_urls: f.image_urls.map((u) => u.trim()).filter(Boolean) };
    try {
      if (listingId) await api.updateListing(listingId, body); else await api.createListing(body);
      toast(listingId ? "Listing updated" : "Listing published!");
      router.push("/host");
    } catch (er) {
      toast(er instanceof Error ? er.message : "Couldn't save listing", "error");
      setBusy(false);
    }
  };

  const label = "mb-1.5 block text-sm font-semibold";
  const card = "space-y-5 rounded-2xl border border-line p-6";

  return (
    <form onSubmit={submit} className="space-y-8" noValidate>
      <section className={card}>
        <h2 className="text-[22px] font-semibold">The basics</h2>
        <div><label className={label} htmlFor="title">Title</label><input id="title" className="input" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Sunlit Villa in Goa" />{err("title")}</div>
        <div><label className={label} htmlFor="desc">Description</label><textarea id="desc" className="input min-h-[140px]" value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="What makes your place special?" />{err("description")}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={label} htmlFor="ptype">Property type</label>
            <select id="ptype" className="input" value={f.property_type} onChange={(e) => set("property_type", e.target.value)}>{PROPERTY_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
          <div><label className={label} htmlFor="cat">Category</label>
            <select id="cat" className="input" value={f.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.filter((c) => c.key !== "all").map((c) => <option key={c.key}>{c.key}</option>)}</select></div>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-[22px] font-semibold">Location</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label className={label} htmlFor="city">City</label><input id="city" className="input" value={f.city} onChange={(e) => set("city", e.target.value)} />{err("city")}</div>
          <div><label className={label} htmlFor="state">State</label><input id="state" className="input" value={f.state} onChange={(e) => set("state", e.target.value)} /></div>
          <div><label className={label} htmlFor="country">Country</label><input id="country" className="input" value={f.country} onChange={(e) => set("country", e.target.value)} /></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={label} htmlFor="lat">Latitude</label><input id="lat" type="number" step="any" className="input" value={f.latitude} onChange={(e) => set("latitude", Number(e.target.value))} /></div>
          <div><label className={label} htmlFor="lng">Longitude</label><input id="lng" type="number" step="any" className="input" value={f.longitude} onChange={(e) => set("longitude", Number(e.target.value))} /></div>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-[22px] font-semibold">Space & pricing</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={label} htmlFor="price">Price per night (₹)</label><input id="price" type="number" min={1} className="input" value={f.price_per_night} onChange={(e) => set("price_per_night", Number(e.target.value))} />{err("price_per_night")}</div>
          <div><label className={label} htmlFor="clean">Cleaning fee (₹)</label><input id="clean" type="number" min={0} className="input" value={f.cleaning_fee} onChange={(e) => set("cleaning_fee", Number(e.target.value))} /></div>
        </div>
        {([["Guests", "max_guests", 1], ["Bedrooms", "bedrooms", 0], ["Beds", "beds", 1], ["Bathrooms", "bathrooms", 1]] as const).map(([l, k, min]) => (
          <div key={k} className="flex items-center justify-between border-b border-line pb-4 last:border-0"><span>{l}</span><Stepper value={f[k]} min={min} max={16} onChange={(n) => set(k, n)} /></div>
        ))}
      </section>

      <section className={card}>
        <h2 className="text-[22px] font-semibold">Photos</h2>
        <p className="-mt-3 text-sm text-ink-soft">Paste image URLs (the first one is your cover photo). Image upload to cloud storage is out of scope for this demo.</p>
        {f.image_urls.map((u, i) => (
          <div key={i} className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {u ? <img src={u} alt="" className="h-12 w-16 rounded object-cover bg-wash" onError={(e) => ((e.target as HTMLImageElement).style.opacity = "0.2")} /> : <div className="h-12 w-16 rounded bg-wash" />}
            <input className="input" placeholder="https://…" value={u} aria-label={`Photo ${i + 1} URL`} onChange={(e) => set("image_urls", f.image_urls.map((x, j) => (j === i ? e.target.value : x)))} />
            {f.image_urls.length > 1 && <button type="button" aria-label="Remove photo" onClick={() => set("image_urls", f.image_urls.filter((_, j) => j !== i))} className="rounded-full p-2 hover:bg-wash"><Trash2 size={16} /></button>}
          </div>
        ))}
        {err("image_urls")}
        <button type="button" className="btn-outline" onClick={() => set("image_urls", [...f.image_urls, ""])}><Plus size={14} className="mr-1" /> Add photo</button>
        <button type="button" className="ml-3 text-sm font-semibold underline" onClick={() => set("image_urls", [...f.image_urls.filter(Boolean), `https://picsum.photos/seed/${Date.now()}/1200/800`])}>Use a sample photo</button>
      </section>

      <section className={card}>
        <h2 className="text-[22px] font-semibold">Amenities</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {amenities.map((a) => (
            <label key={a.id} className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" className="h-5 w-5 accent-ink" checked={f.amenity_ids.includes(a.id)}
                onChange={() => set("amenity_ids", f.amenity_ids.includes(a.id) ? f.amenity_ids.filter((x) => x !== a.id) : [...f.amenity_ids, a.id])} />
              {a.name}
            </label>
          ))}
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <button type="button" className="btn-outline" onClick={() => router.push("/host")}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Saving…" : listingId ? "Save changes" : "Publish listing"}</button>
      </div>
    </form>
  );
}
