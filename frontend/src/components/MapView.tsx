"use client";

import "leaflet/dist/leaflet.css";
import { BusFront, Coffee, LocateFixed, Search, TrainFront, UtensilsCrossed, X } from "lucide-react";
import type * as Leaflet from "leaflet";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { inr } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { ListingCardData } from "@/lib/types";

export interface MapBounds { min_lat: number; max_lat: number; min_lng: number; max_lng: number }

interface NearbyPlace { name: string; kind: string; lat: number; lng: number }

const PLACE_CHIPS = [
  { label: "Restaurants", query: "restaurant", icon: UtensilsCrossed },
  { label: "Cafes", query: "cafe", icon: Coffee },
  { label: "Bus stops", query: "bus stop", icon: BusFront },
  { label: "Railway stations", query: "railway station", icon: TrainFront },
];

function placeCategory(q: string): string | null {
  if (/restaurant|food|dining|diner/i.test(q)) return "restaurant";
  if (/cafe|coffee|tea/i.test(q)) return "cafe";
  if (/bus/i.test(q)) return "bus";
  if (/rail|train|station/i.test(q)) return "railway";
  return null;
}

async function fetchNearby(category: string, lat: number, lng: number): Promise<NearbyPlace[]> {
  const around = (filter: string, radius: number) => `nwr[${filter}](around:${radius},${lat},${lng});`;
  const query = category === "restaurant" ? around('"amenity"="restaurant"', 5000)
    : category === "cafe" ? around('"amenity"="cafe"', 5000)
    : category === "bus" ? `(${around('"amenity"="bus_station"', 5000)}${around('"highway"="bus_stop"', 5000)}${around('"public_transport"="platform"', 5000)})`
    : `(${around('"railway"="station"', 8000)}${around('"railway"="halt"', 8000)})`;
  const data = `[out:json][timeout:15];${query}out center 25;`;
  for (const endpoint of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) {
    try {
      const res = await fetch(endpoint, { method: "POST", body: new URLSearchParams({ data }) });
      if (!res.ok) continue;
      const json = await res.json() as { elements?: Array<Record<string, unknown>> };
      const places: NearbyPlace[] = [];
      for (const e of json.elements ?? []) {
        const tags = (e.tags ?? {}) as Record<string, string>;
        const centre = (e.center ?? e) as { lat?: number; lon?: number };
        if (typeof centre.lat !== "number" || typeof centre.lon !== "number") continue;
        places.push({
          name: tags.name || tags["name:en"] || tags.brand || tags.operator || "Unnamed place",
          kind: tags.amenity || tags.railway || tags.highway || tags.public_transport || category,
          lat: centre.lat, lng: centre.lon,
        });
      }
      return places;
    } catch { /* try the next public endpoint */ }
  }
  return [];
}

async function fetchNamedPlace(q: string, bounds: MapBounds): Promise<NearbyPlace[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("q", q);
  url.searchParams.set("viewbox", `${bounds.min_lng},${bounds.max_lat},${bounds.max_lng},${bounds.min_lat}`);
  url.searchParams.set("bounded", "1");
  url.searchParams.set("limit", "10");
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("place search failed");
  const json = await res.json() as Array<Record<string, string>>;
  return json
    .filter((r) => Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lon)))
    .map((r) => ({
      name: r.display_name?.split(",")[0] || q,
      kind: r.type || r.class || "place",
      lat: Number(r.lat), lng: Number(r.lon),
    }));
}

interface Props {
  items: ListingCardData[];
  /** listing id hovered in the side list -> its pin gets the `active` class */
  hoveredId?: number | null;
  /** changes whenever a NEW search starts; the map then re-fits to the results */
  fitKey: string;
  searchAsMove: boolean;
  onSearchAsMoveChange: (on: boolean) => void;
  /** called (debounced) after the user pans / zooms while `searchAsMove` is on */
  onBoundsChange: (b: MapBounds) => void;
  /** appended to listing links so trip dates carry over */
  query?: string;
  className?: string;
}

const INDIA: [number, number] = [22.5, 79];
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Builds the pin popup with DOM APIs (no HTML strings) so API text can never inject markup. */
function popupContent(l: ListingCardData, query: string, go: (href: string) => void): HTMLElement {
  const href = `/listings/${l.id}${query}`;
  const a = document.createElement("a");
  a.href = href;
  a.className = "block w-[220px] overflow-hidden rounded-xl";
  a.style.color = "inherit";
  a.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    go(href);
  });

  if (l.image_urls[0]) {
    const img = document.createElement("img");
    img.src = l.image_urls[0];
    img.alt = l.title;
    img.className = "h-[130px] w-full object-cover";
    a.appendChild(img);
  }
  const body = document.createElement("div");
  body.className = "px-1 pb-1 pt-2 text-[13px] leading-[18px]";

  const top = document.createElement("div");
  top.className = "flex items-start justify-between gap-2";
  const title = document.createElement("span");
  title.className = "truncate font-semibold";
  title.textContent = l.title;
  const rating = document.createElement("span");
  rating.className = "shrink-0";
  rating.textContent = l.rating ? `★ ${l.rating.toFixed(2)}` : "New";
  top.append(title, rating);

  const place = document.createElement("div");
  place.className = "truncate text-ink-soft";
  place.textContent = `${l.property_type} in ${l.city}`;

  const price = document.createElement("div");
  const strong = document.createElement("b");
  const dated = l.total_price !== null && l.nights !== null && l.nights > 0;
  strong.textContent = inr(dated ? (l.total_price as number) : l.price_per_night);
  price.append(strong, dated ? ` for ${l.nights} night${l.nights === 1 ? "" : "s"}` : " night");

  body.append(top, place, price);
  a.appendChild(body);
  return a;
}

/** Leaflet map with price pins. Client only: leaflet is imported inside the effect. */
export default function MapView({
  items, hoveredId = null, fitKey, searchAsMove, onSearchAsMoveChange, onBoundsChange, query = "", className = "",
}: Props) {
  const t = useT();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);
  const markers = useRef<Map<number, Leaflet.Marker>>(new Map());
  const [ready, setReady] = useState(false);

  // latest values for long-lived Leaflet callbacks
  const live = useRef({ items, hoveredId, searchAsMove, onBoundsChange, query, router });
  live.current = { items, hoveredId, searchAsMove, onBoundsChange, query, router };
  const needsFit = useRef(true);
  const ignoreMoveUntil = useRef(0);

  const setActive = (id: number, on: boolean) => {
    const m = markers.current.get(id);
    m?.getElement()?.querySelector(".price-pin")?.classList.toggle("active", on);
    m?.setZIndexOffset(on ? 1000 : 0);
  };

  // ---- create the map once
  useEffect(() => {
    let cancelled = false;
    let map: Leaflet.Map | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ro: ResizeObserver | undefined;

    (async () => {
      const mod = await import("leaflet");
      const L = ((mod as unknown as { default?: typeof Leaflet }).default ?? mod) as typeof Leaflet;
      if (cancelled || !box.current) return;
      leafletRef.current = L;
      map = L.map(box.current, { center: INDIA, zoom: 5, zoomControl: true, worldCopyJump: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: ATTRIBUTION, maxZoom: 19,
      }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;

      map.on("moveend", () => {
        if (!live.current.searchAsMove || Date.now() < ignoreMoveUntil.current || !map) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!map) return;
          const b = map.getBounds();
          live.current.onBoundsChange({
            min_lat: +b.getSouth().toFixed(5), max_lat: +b.getNorth().toFixed(5),
            min_lng: +b.getWest().toFixed(5), max_lng: +b.getEast().toFixed(5),
          });
        }, 500);
      });

      ro = new ResizeObserver(() => map?.invalidateSize());
      ro.observe(box.current);
      setReady(true);
    })();

    const markerMap = markers.current; // same Map for the component's lifetime
    return () => {
      cancelled = true;
      clearTimeout(timer);
      ro?.disconnect();
      map?.remove();
      mapRef.current = null;
      layerRef.current = null;
      markerMap.clear();
      setReady(false);
    };
  }, []);

  // a new search -> fit to its results once they arrive
  useEffect(() => { needsFit.current = true; }, [fitKey]);

  // ---- (re)draw the pins
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!ready || !L || !map || !layer) return;

    layer.clearLayers();
    markers.current.clear();
    const pts: Leaflet.LatLngTuple[] = [];

    for (const l of items) {
      if (!Number.isFinite(l.latitude) || !Number.isFinite(l.longitude)) continue;
      const icon = L.divIcon({
        className: "", iconSize: [0, 0],
        html: `<div class="price-pin">${inr(l.price_per_night)}</div>`,
      });
      const m = L.marker([l.latitude, l.longitude], { icon, title: l.title, riseOnHover: true });
      m.bindPopup(
        () => popupContent(l, live.current.query, (href) => live.current.router.push(href)),
        { className: "stayly-popup", closeButton: true, minWidth: 220, autoPanPadding: [30, 60] },
      );
      m.on("popupopen", () => setActive(l.id, true));
      m.on("popupclose", () => setActive(l.id, live.current.hoveredId === l.id));
      m.addTo(layer);
      markers.current.set(l.id, m);
      pts.push([l.latitude, l.longitude]);
    }

    if (live.current.hoveredId !== null) setActive(live.current.hoveredId, true);

    if (needsFit.current && pts.length > 0) {
      needsFit.current = false;
      ignoreMoveUntil.current = Date.now() + 1000;
      map.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 13, animate: false });
    }
  }, [items, ready]);

  // ---- hover highlight from the side list
  const prevHover = useRef<number | null>(null);
  useEffect(() => {
    if (prevHover.current !== null) setActive(prevHover.current, false);
    if (hoveredId !== null) setActive(hoveredId, true);
    prevHover.current = hoveredId;
  }, [hoveredId, items, ready]);

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-line ${className}`}>
      <style>{`
        .stayly-popup .leaflet-popup-content-wrapper,
        .stayly-popup .leaflet-popup-tip { background: var(--surface); color: rgb(var(--c-ink)); }
        .stayly-popup .leaflet-popup-content { margin: 8px; }
        .stayly-popup a.leaflet-popup-close-button { color: rgb(var(--c-ink)); z-index: 2; }
        .leaflet-container { font-family: inherit; }
      `}</style>
      <div ref={box} className="h-full w-full bg-wash" role="region" aria-label={t("map.label", "Map of search results")} />
      <label className="absolute left-1/2 top-3 z-[1000] flex -translate-x-1/2 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-pop">
        <input
          type="checkbox" className="h-4 w-4 accent-ink" checked={searchAsMove}
          onChange={(e) => onSearchAsMoveChange(e.target.checked)}
        />
        {t("map.searchasmove", "Search as I move the map")}
      </label>
    </div>
  );
}
