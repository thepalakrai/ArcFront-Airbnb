// Mirrors backend/app/schemas.py. Keep in sync when the API changes.

// ------------------------------------------------------------------ users / auth
export interface User {
  id: number;
  name: string;
  email: string;
  avatar_url: string;
  bio: string;
  phone: string;
  languages: string;
  is_host: boolean;
  is_superhost: boolean;
  is_admin: boolean;
  email_verified: boolean;
  totp_enabled: boolean;
  joined_at: string;
}

export interface Host {
  id: number;
  name: string;
  avatar_url: string;
  bio: string;
  is_superhost: boolean;
  joined_at: string;
  languages: string;
  email_verified: boolean;
}

export interface TokenOut { access_token: string; token_type: string; user: User }
export interface MessageOut { message: string; dev_token: string | null; access_token?: string | null }
export interface TotpSetup { secret: string; otpauth_uri: string }

export interface ProfileUpdate {
  name?: string;
  bio?: string;
  phone?: string;
  languages?: string;
  avatar_url?: string;
}

export interface ProfileStats {
  listing_count: number;
  reviews_received: number;
  rating: number | null;
  response_rate: number | null;
  trips_completed: number;
}

export interface PublicProfile {
  id: number;
  name: string;
  avatar_url: string;
  bio: string;
  languages: string;
  is_host: boolean;
  is_superhost: boolean;
  email_verified: boolean;
  joined_at: string;
  stats: ProfileStats;
  listings: ListingCardData[];
  reviews_as_guest: Review[];
}

// ------------------------------------------------------------------ listings
export interface Amenity { id: number; name: string; icon: string }

export type RoomType = "entire_home" | "private_room" | "shared_room";
export type CancellationPolicy = "flexible" | "moderate" | "strict";
export type ListingStatus = "published" | "unlisted";

export interface ListingCardData {
  id: number;
  title: string;
  city: string;
  neighbourhood: string;
  state: string;
  country: string;
  property_type: string;
  room_type: RoomType;
  category: string;
  status: ListingStatus;
  price_per_night: number;
  max_guests: number;
  bedrooms: number;
  image_urls: string[];
  rating: number | null;
  review_count: number;
  is_superhost: boolean;
  is_guest_favourite: boolean;
  self_check_in: boolean;
  cancellation_policy: CancellationPolicy;
  host_name: string;
  is_wishlisted: boolean;
  latitude: number;
  longitude: number;
  /** only set when the search included dates */
  nights: number | null;
  total_price: number | null;
}

export interface ListingPage {
  items: ListingCardData[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface ReviewCategories {
  cleanliness: number | null;
  accuracy: number | null;
  checkin: number | null;
  communication: number | null;
  location: number | null;
  value: number | null;
}
export type CategoryKey = keyof ReviewCategories;
export const REVIEW_CATEGORY_LABELS: Record<CategoryKey, string> = {
  cleanliness: "Cleanliness",
  accuracy: "Accuracy",
  checkin: "Check-in",
  communication: "Communication",
  location: "Location",
  value: "Value",
};

export interface Review {
  id: number;
  author_role: "guest" | "host";
  rating: number;
  comment: string;
  created_at: string;
  user: Host;
  categories: ReviewCategories;
  host_reply: string;
  host_reply_at: string | null;
  listing_id: number | null;
  listing_title: string | null;
  /** only present for the host / the author */
  private_feedback: string | null;
}

export interface ReviewPage {
  items: Review[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface SleepingRoom { room: string; beds: string }

export interface ListingImage { id: number; url: string; position: number; caption: string }

export interface ListingDetail {
  id: number;
  status: ListingStatus;
  title: string;
  description: string;
  property_type: string;
  room_type: RoomType;
  category: string;
  city: string;
  neighbourhood: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  price_per_night: number;
  weekend_price: number | null;
  cleaning_fee: number;
  weekly_discount_pct: number;
  monthly_discount_pct: number;
  extra_guest_fee: number;
  extra_guest_after: number | null;
  pet_fee: number;
  max_guests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  sleeping_arrangements: SleepingRoom[];
  house_rules: string;
  safety_notes: string;
  check_in_time: string;
  check_out_time: string;
  pets_allowed: boolean;
  smoking_allowed: boolean;
  events_allowed: boolean;
  self_check_in: boolean;
  cancellation_policy: CancellationPolicy;
  min_nights: number;
  max_nights: number;
  advance_notice_days: number;
  images: ListingImage[];
  amenities: Amenity[];
  host: Host;
  rating: number | null;
  review_count: number;
  rating_breakdown: Record<string, number>;
  category_ratings: Record<string, number | null>;
  is_guest_favourite: boolean;
  /** first page only (6) - use api.listingReviews for more */
  reviews: Review[];
  is_wishlisted: boolean;
}

/** Body for create/update listing, and the shape returned by GET /api/host/listings/{id}. */
export interface ListingInput {
  title: string;
  description: string;
  property_type: string;
  room_type: RoomType;
  category: string;
  city: string;
  neighbourhood: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  price_per_night: number;
  weekend_price: number | null;
  cleaning_fee: number;
  weekly_discount_pct: number;
  monthly_discount_pct: number;
  extra_guest_fee: number;
  extra_guest_after: number | null;
  pet_fee: number;
  max_guests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  sleeping_arrangements: SleepingRoom[];
  house_rules: string;
  safety_notes: string;
  check_in_time: string;
  check_out_time: string;
  pets_allowed: boolean;
  smoking_allowed: boolean;
  events_allowed: boolean;
  self_check_in: boolean;
  cancellation_policy: CancellationPolicy;
  min_nights: number;
  max_nights: number;
  advance_notice_days: number;
  image_urls: string[];
  image_captions: string[];
  amenity_ids: number[];
}

export const EMPTY_LISTING: ListingInput = {
  title: "", description: "", property_type: "Apartment", room_type: "entire_home", category: "Iconic cities",
  city: "", neighbourhood: "", state: "", country: "India", latitude: 0, longitude: 0,
  price_per_night: 3000, weekend_price: null, cleaning_fee: 0, weekly_discount_pct: 0, monthly_discount_pct: 0,
  extra_guest_fee: 0, extra_guest_after: null, pet_fee: 0,
  max_guests: 2, bedrooms: 1, beds: 1, bathrooms: 1, sleeping_arrangements: [],
  house_rules: "", safety_notes: "", check_in_time: "15:00", check_out_time: "11:00",
  pets_allowed: false, smoking_allowed: false, events_allowed: false, self_check_in: false,
  cancellation_policy: "flexible", min_nights: 1, max_nights: 90, advance_notice_days: 0,
  image_urls: [], image_captions: [], amenity_ids: [],
};

export interface Availability {
  listing_id: number;
  booked: { check_in: string; check_out: string }[];
  min_nights: number;
  max_nights: number;
  advance_notice_days: number;
}

export interface Quote {
  nights: number;
  price_per_night: number;
  subtotal: number;
  discount: number;
  discount_label: string;
  cleaning_fee: number;
  extra_guest_fee: number;
  pet_fee: number;
  service_fee: number;
  total: number;
}

// ------------------------------------------------------------------ search
export interface FilterMeta {
  amenities: Amenity[];
  property_types: string[];
  categories: string[];
  room_types: RoomType[];
  accessibility_amenities: string[];
  host_languages: string[];
  min_price: number;
  max_price: number;
  /** 20 equal-width price buckets between min_price and max_price (counts) */
  price_histogram: number[];
}

export interface LocationSuggestion {
  kind: "city" | "neighbourhood";
  city: string;
  state: string;
  country: string;
  neighbourhood: string | null;
}

export interface SearchParams {
  location?: string;
  neighbourhood?: string;
  category?: string;
  property_types?: string[];
  room_types?: string[];
  amenity_ids?: number[];
  min_price?: number;
  max_price?: number;
  /** legacy total guest count */
  guests?: number;
  adults?: number;
  children?: number;
  infants?: number;
  pets?: number;
  bedrooms?: number;
  beds?: number;
  bathrooms?: number;
  check_in?: string;
  check_out?: string;
  /** match stays within +/- N days of the chosen dates (flexible dates) */
  flex_days?: number;
  self_check_in?: boolean;
  free_cancellation?: boolean;
  accessible?: boolean;
  host_language?: string;
  superhost?: boolean;
  guest_favourite?: boolean;
  min_rating?: number;
  min_lat?: number;
  max_lat?: number;
  min_lng?: number;
  max_lng?: number;
  sort?: "recommended" | "price_asc" | "price_desc" | "rating" | "newest" | string;
  page?: number;
  page_size?: number;
}

// ------------------------------------------------------------------ bookings
export interface BookingInput {
  listing_id: number;
  check_in: string;
  check_out: string;
  /** adults + children */
  guests: number;
  infants?: number;
  pets?: number;
}

export interface Booking {
  id: number;
  listing_id: number;
  guest_id: number;
  check_in: string;
  check_out: string;
  guests: number;
  infants: number;
  pets: number;
  nights: number;
  subtotal: number;
  discount: number;
  cleaning_fee: number;
  extra_fees: number;
  service_fee: number;
  total: number;
  status: "confirmed" | "cancelled";
  confirmation_code: string;
  created_at: string;
  listing: { id: number; title: string; city: string; country: string; image_urls: string[] };
  guest_name: string | null;
  /** the guest has reviewed this stay */
  has_review: boolean;
  /** the host has reviewed the guest */
  has_host_review: boolean;
  /** last day either side can review (14 days after check-out) */
  review_deadline: string | null;
}

export interface ReviewInput {
  booking_id: number;
  rating: number;
  comment: string;
  categories?: Partial<ReviewCategories>;
  private_feedback?: string;
}

export interface PendingReview {
  booking_id: number;
  role: "guest" | "host";
  listing_id: number;
  listing_title: string;
  other_party_name: string;
  check_out: string;
  deadline: string;
}

// ------------------------------------------------------------------ wishlists
export interface WishlistSummary {
  id: number;
  name: string;
  count: number;
  cover_image: string | null;
  shared: boolean;
  share_token: string | null;
  /** only meaningful when listWishlists(listing_id) was used */
  has_listing: boolean;
}

export interface WishlistDetail {
  id: number;
  name: string;
  shared: boolean;
  share_token: string | null;
  owner_name: string | null;
  items: ListingCardData[];
}

// ------------------------------------------------------------------ messaging / notifications
export interface ChatMessage { id: number; sender_id: number; body: string; created_at: string; read: boolean }
export interface ChatPartner { id: number; name: string; avatar_url: string; is_superhost: boolean }

export interface Conversation {
  id: number;
  listing_id: number;
  listing_title: string;
  listing_image: string | null;
  partner: ChatPartner;
  my_role: "guest" | "host";
  last_message: ChatMessage | null;
  unread_count: number;
  last_message_at: string;
}
export interface ConversationDetail extends Conversation { messages: ChatMessage[] }

export interface Notification {
  id: number;
  kind: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
  created_at: string;
}
export interface NotificationPage { items: Notification[]; unread: number }

// ------------------------------------------------------------------ host tools
export interface HostStats {
  total_listings: number;
  total_bookings: number;
  upcoming_bookings: number;
  total_earnings: number;
}

export interface CalendarDay {
  date: string;
  status: "available" | "booked" | "blocked" | "past";
  price: number;
  custom_price: boolean;
  booking_id: number | null;
  guest_name: string | null;
}
export interface HostCalendar {
  listing_id: number;
  month: string;
  base_price: number;
  days: CalendarDay[];
  ical_export_url: string;
}
export interface CalendarUpdate {
  start_date: string;
  /** inclusive */
  end_date: string;
  action: "block" | "unblock" | "set_price" | "clear_price";
  price?: number;
}

export interface EarningsMonth {
  month: string;
  bookings: number;
  nights: number;
  gross: number;
  discounts: number;
  cleaning_fees: number;
  extra_fees: number;
  net: number;
}
export interface Payout {
  booking_id: number;
  listing_title: string;
  guest_name: string;
  check_in: string;
  payout_date: string;
  amount: number;
  status: "scheduled" | "paid";
}
export interface Earnings { year: number; months: EarningsMonth[]; payouts: Payout[]; total_net: number }

export interface SuperhostCriterion { key: string; label: string; value: number | null; target: number; met: boolean }
export interface SuperhostStatus { is_superhost: boolean; evaluated_at: string | null; criteria: SuperhostCriterion[] }

// ------------------------------------------------------------------ safety / admin / meta
export type ReportKind = "listing" | "user" | "support";
export interface ReportInput { kind: ReportKind; target_id?: number | null; reason: string; details?: string }
export interface Report {
  id: number;
  kind: ReportKind;
  target_id: number | null;
  reason: string;
  details: string;
  status: "open" | "resolved" | "dismissed";
  resolution_note: string;
  created_at: string;
  reporter_name: string | null;
  target_label: string | null;
}
export type ReportAction = "dismiss" | "resolve" | "unlist_listing" | "suspend_user";

export interface AdminOverview { users: number; hosts: number; listings: number; bookings: number; open_reports: number }
export interface AdminUser {
  id: number; name: string; email: string; is_host: boolean; is_admin: boolean; is_suspended: boolean; joined_at: string;
}

export interface Rates { base: string; rates: Record<string, number>; source: "live" | "fallback"; updated_at: string }
