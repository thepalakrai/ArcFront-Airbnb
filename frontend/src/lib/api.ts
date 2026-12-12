import type {
  Booking, FilterMeta, HostStats, ListingCardData, ListingDetail, ListingInput, ListingPage,
  Quote, Review, SearchParams, User, Amenity,
} from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const USER_KEY = "stayly_user_id_v2";

export function getStoredUserId(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(USER_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export function storeUserId(id: number | null) {
  try {
    if (id) window.localStorage.setItem(USER_KEY, String(id));
    else window.localStorage.removeItem(USER_KEY);
  } catch {
    /* storage unavailable */
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(init.headers as Record<string, string>) };
  const uid = getStoredUserId();
  if (uid) headers["X-User-Id"] = String(uid);

  const res = await fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const body = await res.json();
      msg = typeof body.detail === "string" ? body.detail : body.detail?.[0]?.msg ?? msg;
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

function qs(params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "") return;
    if (Array.isArray(v)) v.forEach((x) => sp.append(k, String(x)));
    else sp.append(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const api = {
  // auth (mocked)
  users: () => request<User[]>("/api/users"),
  me: () => request<User>("/api/users/me"),
  createProfile: (body: { name: string; email: string; is_host: boolean; avatar_url?: string }) =>
    request<User>("/api/users", { method: "POST", body: JSON.stringify(body) }),

  // listings
  search: (p: SearchParams & { page?: number; page_size?: number }) =>
    request<ListingPage>(`/api/listings${qs(p as Record<string, unknown>)}`),
  listing: (id: number) => request<ListingDetail>(`/api/listings/${id}`),
  availability: (id: number) =>
    request<{ listing_id: number; booked: { check_in: string; check_out: string }[] }>(`/api/listings/${id}/availability`),
  quote: (id: number, check_in: string, check_out: string) =>
    request<Quote>(`/api/listings/${id}/quote${qs({ check_in, check_out })}`),
  filterMeta: () => request<FilterMeta>("/api/listings/meta/filters"),
  locations: (q: string) =>
    request<{ city: string; state: string; country: string }[]>(`/api/listings/meta/locations${qs({ q })}`),

  // bookings
  book: (body: { listing_id: number; check_in: string; check_out: string; guests: number }) =>
    request<Booking>("/api/bookings", { method: "POST", body: JSON.stringify(body) }),
  myTrips: () => request<Booking[]>("/api/bookings/mine"),
  booking: (id: number) => request<Booking>(`/api/bookings/${id}`),
  cancelBooking: (id: number) => request<Booking>(`/api/bookings/${id}/cancel`, { method: "POST" }),

  // wishlist
  wishlist: () => request<ListingCardData[]>("/api/wishlist"),
  addWish: (id: number) => request<{ wishlisted: boolean }>(`/api/wishlist/${id}`, { method: "POST" }),
  removeWish: (id: number) => request<{ wishlisted: boolean }>(`/api/wishlist/${id}`, { method: "DELETE" }),

  // reviews
  createReview: (body: { booking_id: number; rating: number; comment: string }) =>
    request<Review>("/api/reviews", { method: "POST", body: JSON.stringify(body) }),

  // host
  hostStats: () => request<HostStats>("/api/host/stats"),
  hostListings: () => request<ListingCardData[]>("/api/host/listings"),
  hostBookings: () => request<Booking[]>("/api/host/bookings"),
  hostListingForEdit: (id: number) => request<ListingInput>(`/api/host/listings/${id}`),
  amenities: () => request<Amenity[]>("/api/host/amenities"),
  createListing: (body: ListingInput) =>
    request<ListingCardData>("/api/host/listings", { method: "POST", body: JSON.stringify(body) }),
  updateListing: (id: number, body: ListingInput) =>
    request<ListingCardData>(`/api/host/listings/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteListing: (id: number) => request<void>(`/api/host/listings/${id}`, { method: "DELETE" }),
};
