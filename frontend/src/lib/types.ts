export interface User {
  id: number;
  name: string;
  email: string;
  avatar_url: string;
  bio: string;
  is_host: boolean;
  is_superhost: boolean;
  joined_at: string;
}

export interface Host {
  id: number;
  name: string;
  avatar_url: string;
  bio: string;
  is_superhost: boolean;
  joined_at: string;
}

export interface Amenity {
  id: number;
  name: string;
  icon: string;
}

export interface ListingCardData {
  id: number;
  title: string;
  city: string;
  state: string;
  country: string;
  property_type: string;
  category: string;
  price_per_night: number;
  max_guests: number;
  bedrooms: number;
  image_urls: string[];
  rating: number | null;
  review_count: number;
  is_superhost: boolean;
  host_name: string;
  is_wishlisted: boolean;
  latitude: number;
  longitude: number;
}

export interface ListingPage {
  items: ListingCardData[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface Review {
  id: number;
  rating: number;
  comment: string;
  created_at: string;
  user: Host;
}

export interface ListingDetail {
  id: number;
  title: string;
  description: string;
  property_type: string;
  category: string;
  city: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  price_per_night: number;
  cleaning_fee: number;
  max_guests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  images: { id: number; url: string; position: number }[];
  amenities: Amenity[];
  host: Host;
  rating: number | null;
  review_count: number;
  rating_breakdown: Record<string, number>;
  reviews: Review[];
  is_wishlisted: boolean;
}

export interface ListingInput {
  title: string;
  description: string;
  property_type: string;
  category: string;
  city: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  price_per_night: number;
  cleaning_fee: number;
  max_guests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  image_urls: string[];
  amenity_ids: number[];
}

export interface Quote {
  nights: number;
  price_per_night: number;
  subtotal: number;
  cleaning_fee: number;
  service_fee: number;
  total: number;
}

export interface Booking {
  id: number;
  listing_id: number;
  guest_id: number;
  check_in: string;
  check_out: string;
  guests: number;
  nights: number;
  subtotal: number;
  cleaning_fee: number;
  service_fee: number;
  total: number;
  status: "confirmed" | "cancelled";
  confirmation_code: string;
  created_at: string;
  listing: { id: number; title: string; city: string; country: string; image_urls: string[] };
  guest_name: string | null;
  has_review: boolean;
}

export interface HostStats {
  total_listings: number;
  total_bookings: number;
  upcoming_bookings: number;
  total_earnings: number;
}

export interface FilterMeta {
  amenities: Amenity[];
  property_types: string[];
  categories: string[];
  min_price: number;
  max_price: number;
}

export interface SearchParams {
  location?: string;
  category?: string;
  property_types?: string[];
  amenity_ids?: number[];
  min_price?: number;
  max_price?: number;
  guests?: number;
  bedrooms?: number;
  check_in?: string;
  check_out?: string;
  sort?: string;
}
