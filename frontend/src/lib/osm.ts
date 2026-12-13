import { api } from "./api";

const CACHE_KEY = "stayly_osm_counts";
const TTL = 24 * 60 * 60 * 1000;
const ENDPOINT = "https://overpass-api.de/api/interpreter";

type City = { city: string; state: string; latitude: number; longitude: number };
type Store = { at: number; counts: Record<string, number> };

function readStore(): Store | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Store;
    if (!v || typeof v.at !== "number" || !v.counts || Date.now() - v.at > TTL) return null;
    return v;
  } catch {
    return null;
  }
}

function writeStore(counts: Record<string, number>) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), counts }));
  } catch {}
}

async function countCity(c: City): Promise<number> {
  const d = 0.2;
  const bbox = `${c.latitude - d},${c.longitude - d},${c.latitude + d},${c.longitude + d}`;
  const q = `[out:json][timeout:20];nwr["tourism"~"^(guest_house|apartment|hostel|chalet)$"](${bbox});out count;`;
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ data: q }).toString(),
  });
  if (!res.ok) throw new Error("overpass unavailable");
  const json = await res.json();
  const el = (json.elements ?? []).find((e: { type: string }) => e.type === "count");
  return Number(el?.tags?.total ?? 0);
}

let inflight: Promise<Record<string, number>> | null = null;

export function homestayCounts(): Promise<Record<string, number>> {
  const cached = readStore();
  if (cached) return Promise.resolve(cached.counts);
  if (inflight) return inflight;
  inflight = (async () => {
    const counts: Record<string, number> = {};
    try {
      const cities = (await api.cities()).slice(0, 16);
      const queue = [...cities];
      const worker = async () => {
        while (queue.length) {
          const c = queue.shift();
          if (!c) return;
          try {
            counts[c.city] = await countCity(c);
          } catch {}
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      if (Object.keys(counts).length) writeStore(counts);
    } catch {}
    return counts;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}
