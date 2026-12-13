import { qs } from "./api";
import type { SearchParams } from "./types";

type Reader = Pick<URLSearchParams, "get" | "getAll">;

/** Keys owned by the search bar (where / when / who). Everything else is a "filter". */
export const SEARCH_KEYS: (keyof SearchParams)[] = [
  "location", "neighbourhood", "check_in", "check_out", "flex_days", "adults", "children", "infants", "pets", "guests",
];

export const FLEX_OPTIONS = [0, 1, 2, 3, 7];

/** URL is the single source of truth for search + filters, so results are shareable. */
export function parseSearchParams(sp: Reader): SearchParams {
  const num = (k: string) => {
    const v = sp.get(k);
    if (v === null || v === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };
  const bool = (k: string) => (sp.get(k) === "true" || sp.get(k) === "1" ? true : undefined);
  const list = (k: string) => {
    const v = sp.getAll(k);
    return v.length ? v : undefined;
  };

  let adults = num("adults");
  const children = num("children");
  const legacy = num("guests");
  // old URLs only carried a total headcount: treat it as adults
  if (adults === undefined && children === undefined && legacy) adults = legacy;

  return {
    location: sp.get("location") || undefined,
    neighbourhood: sp.get("neighbourhood") || undefined,
    category: sp.get("category") || undefined,
    property_types: list("property_types"),
    room_types: list("room_types"),
    amenity_ids: list("amenity_ids")?.map(Number).filter((n) => Number.isFinite(n)),
    min_price: num("min_price"),
    max_price: num("max_price"),
    adults,
    children,
    infants: num("infants"),
    pets: num("pets"),
    bedrooms: num("bedrooms"),
    beds: num("beds"),
    bathrooms: num("bathrooms"),
    check_in: sp.get("check_in") || undefined,
    check_out: sp.get("check_out") || undefined,
    flex_days: num("flex_days"),
    self_check_in: bool("self_check_in"),
    free_cancellation: bool("free_cancellation"),
    accessible: bool("accessible"),
    host_language: sp.get("host_language") || undefined,
    superhost: bool("superhost"),
    guest_favourite: bool("guest_favourite"),
    min_rating: num("min_rating"),
    sort: sp.get("sort") || undefined,
  };
}

const ZERO_MEANS_UNSET: (keyof SearchParams)[] = [
  "flex_days", "adults", "children", "infants", "pets", "guests", "bedrooms", "beds", "bathrooms", "min_rating",
];

/** Drops defaults / empties so URLs stay short. */
export function cleanParams(p: SearchParams): SearchParams {
  const out: Record<string, unknown> = { ...p };
  for (const k of ZERO_MEANS_UNSET) if (!out[k]) delete out[k];
  if (out.category === "all") delete out.category;
  if (out.sort === "recommended") delete out.sort;
  if (!out.check_in || !out.check_out) { delete out.check_in; delete out.check_out; delete out.flex_days; }
  delete out.page;
  delete out.page_size;
  return out as SearchParams;
}

/** "?a=b&…" (or "" when nothing is set) */
export const toQuery = (p: SearchParams) => qs(cleanParams(p));

/** Number of active filter groups (shown on the Filters button). Category and the search bar don't count. */
export function countFilters(p: SearchParams): number {
  let n = 0;
  if (p.min_price !== undefined || p.max_price !== undefined) n++;
  if (p.room_types?.length) n++;
  if (p.property_types?.length) n++;
  if (p.bedrooms) n++;
  if (p.beds) n++;
  if (p.bathrooms) n++;
  if (p.amenity_ids?.length) n++;
  if (p.accessible) n++;
  if (p.self_check_in) n++;
  if (p.free_cancellation) n++;
  if (p.superhost) n++;
  if (p.guest_favourite) n++;
  if (p.host_language) n++;
  if (p.min_rating) n++;
  if (p.sort && p.sort !== "recommended") n++;
  return n;
}

/** Same search, but without any filter (keeps where / when / who and the category). */
export function withoutFilters(p: SearchParams): SearchParams {
  const keep: SearchParams = {};
  for (const k of [...SEARCH_KEYS, "category"] as (keyof SearchParams)[]) {
    (keep as Record<string, unknown>)[k] = p[k];
  }
  return keep;
}

/** Query string carried onto listing detail pages so the trip details stay pre-filled. */
export function tripQuery(p: SearchParams): string {
  const carry: SearchParams = {};
  if (p.check_in && p.check_out) { carry.check_in = p.check_in; carry.check_out = p.check_out; }
  const total = (p.adults ?? 0) + (p.children ?? 0) || p.guests || 0;
  if (total) carry.guests = total;
  if (p.adults) carry.adults = p.adults;
  if (p.children) carry.children = p.children;
  if (p.infants) carry.infants = p.infants;
  if (p.pets) carry.pets = p.pets;
  return qs(carry);
}
