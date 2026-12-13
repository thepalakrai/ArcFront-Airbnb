import type {
  AdminOverview, AdminUser, Amenity, Availability, Booking, BookingInput, CalendarUpdate, Conversation,
  ConversationDetail, Earnings, FilterMeta, HostCalendar, HostStats, ListingCardData, ListingDetail,
  ListingInput, ListingPage, ListingStatus, LocationSuggestion, MessageOut, Notification, NotificationPage,
  PendingReview, ProfileUpdate, PublicProfile, Rates, Report, ReportAction, ReportInput, Review, ReviewInput,
  ReviewPage, SearchParams, SuperhostStatus, TokenOut, TotpSetup, User, WishlistDetail, WishlistSummary,
} from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ------------------------------------------------------------------ token storage
// The JWT lives in localStorage (simple for an SPA; an httpOnly cookie would be safer against XSS
// but needs CSRF handling - see README "Known limitations").
const TOKEN_KEY = "stayly_token_v3";
export const AUTH_EVENT = "stayly:auth-changed";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Turns an unknown thrown value into a user-facing message. */
export function errorMessage(e: unknown, fallback = "Something went wrong"): string {
  return e instanceof ApiError || e instanceof Error ? e.message : fallback;
}

function authHeader(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

async function parseError(res: Response): Promise<string> {
  let msg = res.statusText || `Request failed (${res.status})`;
  try {
    const body = await res.json();
    if (typeof body.detail === "string") msg = body.detail;
    else if (Array.isArray(body.detail) && body.detail[0]?.msg) {
      // pydantic: "Value error, Enter a valid email address" -> strip the prefix
      const d = body.detail[0];
      msg = String(d.msg).replace(/^Value error, /, "");
      // name the offending field ("body.title" -> "Title") unless the message is a model-level one
      const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : null;
      if (typeof field === "string" && field !== "body" && /^[A-Z]/.test(msg)) {
        msg = `${field.replace(/_/g, " ").replace(/^./, (c: string) => c.toUpperCase())}: ${msg.charAt(0).toLowerCase()}${msg.slice(1)}`;
      }
    }
  } catch {
    /* not JSON */
  }
  return msg;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...authHeader(), ...(init.headers as Record<string, string>) };
  if (init.body && !(init.body instanceof FormData)) headers["Content-Type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
  } catch {
    throw new ApiError(0, "Can't reach the server. Is the API running?");
  }
  if (!res.ok) {
    // an expired / revoked token: drop it so the UI falls back to logged-out
    if (res.status === 401 && getToken() && !path.startsWith("/api/auth/login")) {
      setToken(null);
      if (typeof window !== "undefined") window.dispatchEvent(new Event(AUTH_EVENT));
    }
    throw new ApiError(res.status, await parseError(res));
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

const json = (body: unknown, method = "POST"): RequestInit => ({ method, body: JSON.stringify(body) });

export function qs(params: object): string {
  const sp = new URLSearchParams();
  Object.entries(params as Record<string, unknown>).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "" || v === false) return;
    if (Array.isArray(v)) v.forEach((x) => sp.append(k, String(x)));
    else sp.append(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** Absolute URL for an uploaded file or relative media path. */
export const mediaUrl = (u: string) => (u.startsWith("/") ? `${API_URL}${u}` : u);

export const api = {
  // ---- auth
  register: (b: { name: string; email: string; password: string; is_host?: boolean }) =>
    request<TokenOut>("/api/auth/register", json(b)),
  /** throws ApiError(401, "otp_required") when the account has 2FA and no code was sent */
  login: (b: { email: string; password: string; otp?: string }) => request<TokenOut>("/api/auth/login", json(b)),
  me: () => request<User>("/api/auth/me"),
  changePassword: (b: { current_password: string; new_password: string }) =>
    request<MessageOut>("/api/auth/change-password", json(b)),
  forgotPassword: (email: string) => request<MessageOut>("/api/auth/forgot-password", json({ email })),
  resetPassword: (b: { token: string; new_password: string }) => request<MessageOut>("/api/auth/reset-password", json(b)),
  verifyEmail: (token: string) => request<MessageOut>("/api/auth/verify-email", json({ token })),
  resendVerification: () => request<MessageOut>("/api/auth/resend-verification", { method: "POST" }),
  totpSetup: () => request<TotpSetup>("/api/auth/2fa/setup", { method: "POST" }),
  totpEnable: (code: string) => request<User>("/api/auth/2fa/enable", json({ code })),
  totpDisable: (b: { password: string; code: string }) => request<User>("/api/auth/2fa/disable", json(b)),

  // ---- profile
  updateProfile: (b: ProfileUpdate) => request<User>("/api/users/me", json(b, "PUT")),
  becomeHost: () => request<User>("/api/users/me/become-host", { method: "POST" }),
  publicProfile: (id: number) => request<PublicProfile>(`/api/users/${id}`),

  // ---- listings / search
  search: (p: SearchParams) => request<ListingPage>(`/api/listings${qs(p)}`),
  listing: (id: number) => request<ListingDetail>(`/api/listings/${id}`),
  listingReviews: (id: number, p: { page?: number; page_size?: number; sort?: "newest" | "highest" | "lowest"; q?: string } = {}) =>
    request<ReviewPage>(`/api/listings/${id}/reviews${qs(p)}`),
  similar: (id: number) => request<ListingCardData[]>(`/api/listings/${id}/similar`),
  availability: (id: number) => request<Availability>(`/api/listings/${id}/availability`),
  quote: (id: number, p: { check_in: string; check_out: string; guests?: number; pets?: number }) =>
    request<import("./types").Quote>(`/api/listings/${id}/quote${qs(p)}`),
  filterMeta: () => request<FilterMeta>("/api/listings/meta/filters"),
  locations: (q: string) => request<LocationSuggestion[]>(`/api/listings/meta/locations${qs({ q })}`),
  sitemapIds: () => request<{ id: number; created_at: string }[]>("/api/listings/meta/sitemap"),
  cities: () => request<{ city: string; state: string; latitude: number; longitude: number }[]>("/api/meta/cities"),
  rates: () => request<Rates>("/api/meta/rates"),

  // ---- bookings
  book: (b: BookingInput) => request<Booking>("/api/bookings", json(b)),
  myTrips: () => request<Booking[]>("/api/bookings/mine"),
  booking: (id: number) => request<Booking>(`/api/bookings/${id}`),
  cancelBooking: (id: number) => request<Booking>(`/api/bookings/${id}/cancel`, { method: "POST" }),

  // ---- reviews
  createReview: (b: ReviewInput) => request<Review>("/api/reviews", json(b)),
  pendingReviews: () => request<PendingReview[]>("/api/reviews/pending"),
  replyToReview: (id: number, text: string) => request<Review>(`/api/reviews/${id}/reply`, json({ text })),

  // ---- wishlists
  /** legacy heart: all saved listings across every list */
  wishlist: () => request<ListingCardData[]>("/api/wishlist"),
  /** quick-save into the default "Favorites" list */
  addWish: (id: number) => request<{ wishlisted: boolean }>(`/api/wishlist/${id}`, { method: "POST" }),
  removeWish: (id: number) => request<{ wishlisted: boolean }>(`/api/wishlist/${id}`, { method: "DELETE" }),
  wishlists: (listing_id?: number) => request<WishlistSummary[]>(`/api/wishlists${qs({ listing_id })}`),
  createWishlist: (name: string) => request<WishlistSummary>("/api/wishlists", json({ name })),
  wishlistDetail: (id: number) => request<WishlistDetail>(`/api/wishlists/${id}`),
  sharedWishlist: (token: string) => request<WishlistDetail>(`/api/wishlists/shared/${token}`),
  renameWishlist: (id: number, name: string) => request<WishlistSummary>(`/api/wishlists/${id}`, json({ name }, "PATCH")),
  deleteWishlist: (id: number) => request<void>(`/api/wishlists/${id}`, { method: "DELETE" }),
  shareWishlist: (id: number, shared: boolean) => request<WishlistSummary>(`/api/wishlists/${id}/share`, json({ shared }, "PUT")),
  addToWishlist: (id: number, listingId: number) =>
    request<{ saved: boolean }>(`/api/wishlists/${id}/items/${listingId}`, { method: "POST" }),
  removeFromWishlist: (id: number, listingId: number) =>
    request<{ saved: boolean }>(`/api/wishlists/${id}/items/${listingId}`, { method: "DELETE" }),

  // ---- messaging
  conversations: () => request<Conversation[]>("/api/messages/conversations"),
  startConversation: (listing_id: number, body: string) =>
    request<ConversationDetail>("/api/messages/conversations", json({ listing_id, body })),
  /** pass after_id to poll only for newer messages */
  conversation: (id: number, after_id?: number) =>
    request<ConversationDetail>(`/api/messages/conversations/${id}${qs({ after_id })}`),
  sendMessage: (id: number, body: string) =>
    request<ConversationDetail["messages"][number]>(`/api/messages/conversations/${id}/messages`, json({ body })),
  unreadMessages: () => request<{ unread: number }>("/api/messages/unread-count"),

  // ---- notifications
  notifications: (p: { unread_only?: boolean; limit?: number } = {}) =>
    request<NotificationPage>(`/api/notifications${qs(p)}`),
  unreadNotifications: () => request<{ unread: number }>("/api/notifications/unread-count"),
  markNotificationRead: (id: number) => request<{ unread: number }>(`/api/notifications/${id}/read`, { method: "POST" }),
  markAllNotificationsRead: () => request<{ unread: number }>("/api/notifications/read-all", { method: "POST" }),

  // ---- reports
  report: (b: ReportInput) => request<Report>("/api/reports", json(b)),
  myReports: () => request<Report[]>("/api/reports/mine"),

  // ---- host
  hostStats: () => request<HostStats>("/api/host/stats"),
  hostListings: () => request<ListingCardData[]>("/api/host/listings"),
  hostBookings: () => request<Booking[]>("/api/host/bookings"),
  hostListingForEdit: (id: number) => request<ListingInput>(`/api/host/listings/${id}`),
  amenities: () => request<Amenity[]>("/api/host/amenities"),
  createListing: (b: ListingInput) => request<ListingCardData>("/api/host/listings", json(b)),
  updateListing: (id: number, b: ListingInput) => request<ListingCardData>(`/api/host/listings/${id}`, json(b, "PUT")),
  deleteListing: (id: number) => request<void>(`/api/host/listings/${id}`, { method: "DELETE" }),
  setListingStatus: (id: number, status: ListingStatus) =>
    request<ListingCardData>(`/api/host/listings/${id}/status`, json({ status }, "PATCH")),
  hostCalendar: (id: number, month: string) => request<HostCalendar>(`/api/host/listings/${id}/calendar${qs({ month })}`),
  updateCalendar: (id: number, b: CalendarUpdate) =>
    request<{ updated: number; skipped_booked: number }>(`/api/host/listings/${id}/calendar`, json(b, "PUT")),
  importIcs: (id: number, ics: string) =>
    request<{ updated: number; skipped_booked: number }>(`/api/host/listings/${id}/calendar/import`, json({ ics })),
  earnings: (year?: number) => request<Earnings>(`/api/host/earnings${qs({ year })}`),
  /** triggers a CSV download (needs the auth header, so fetch + blob) */
  downloadEarningsCsv: async (year: number) => {
    const res = await fetch(`${API_URL}/api/host/earnings.csv${qs({ year })}`, { headers: authHeader() });
    if (!res.ok) throw new ApiError(res.status, await parseError(res));
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `stayly-earnings-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },
  hostReviews: () => request<Review[]>("/api/host/reviews"),
  superhost: () => request<SuperhostStatus>("/api/host/superhost"),
  /** uploads one image, returns its public URL */
  uploadImage: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<{ url: string }>("/api/host/uploads", { method: "POST", body: fd });
  },

  // ---- admin
  adminOverview: () => request<AdminOverview>("/api/admin/overview"),
  adminReports: (status?: "open" | "resolved" | "dismissed") => request<Report[]>(`/api/admin/reports${qs({ status })}`),
  adminResolveReport: (id: number, action: ReportAction, note = "") =>
    request<Report>(`/api/admin/reports/${id}/resolve`, json({ action, note })),
  adminUsers: (q?: string) => request<AdminUser[]>(`/api/admin/users${qs({ q })}`),
  adminSuspendUser: (id: number, suspended: boolean) => request<AdminUser>(`/api/admin/users/${id}/suspend`, json({ suspended })),
  adminListings: (q?: string) => request<ListingCardData[]>(`/api/admin/listings${qs({ q })}`),
  adminSetListingStatus: (id: number, status: ListingStatus) =>
    request<ListingCardData>(`/api/admin/listings/${id}/status`, json({ status }, "PATCH")),
};
