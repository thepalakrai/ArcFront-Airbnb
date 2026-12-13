import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { API_URL, mediaUrl } from "@/lib/api";
import type { ListingDetail } from "@/lib/types";
import ListingClient from "./ListingClient";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

type Fetched = { status: "ok"; listing: ListingDetail } | { status: "missing" } | { status: "error" };

/**
 * Anonymous server-side fetch (cached for 60s). Next de-duplicates the identical request made by
 * generateMetadata and the page. A 404 here can also mean "unlisted" - which its owner may still open - so the
 * client component re-checks with the visitor's token before showing a not-found message.
 */
async function getListing(id: number): Promise<Fetched> {
  try {
    const res = await fetch(`${API_URL}/api/listings/${id}`, { next: { revalidate: 60 } });
    if (res.status === 404) return { status: "missing" };
    if (!res.ok) return { status: "error" };
    return { status: "ok", listing: (await res.json()) as ListingDetail };
  } catch {
    return { status: "error" }; // API offline at render time: the client will retry in the browser
  }
}

const parseId = (raw: string) => (/^\d+$/.test(raw) ? Number(raw) : NaN);

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const id = parseId(params.id);
  if (Number.isNaN(id)) return { title: "Listing not found", robots: { index: false } };
  const res = await getListing(id);
  if (res.status !== "ok") return { title: "Stay", robots: { index: false } };
  const l = res.listing;
  const description = l.description.replace(/\s+/g, " ").trim().slice(0, 160)
    || `${l.property_type} in ${l.city}, ${l.state}. Book on Stayly.`;
  const image = l.images[0] ? mediaUrl(l.images[0].url) : undefined;
  const title = `${l.title} · ${l.city}`;
  return {
    title,
    description,
    alternates: { canonical: `/listings/${l.id}` },
    robots: l.status === "published" ? undefined : { index: false },
    openGraph: { type: "website", title, description, url: `/listings/${l.id}`, images: image ? [{ url: image, alt: l.title }] : undefined },
    twitter: { card: "summary_large_image", title, description, images: image ? [image] : undefined },
  };
}

function jsonLd(l: ListingDetail) {
  return {
    "@context": "https://schema.org",
    "@type": "VacationRental",
    name: l.title,
    description: l.description.slice(0, 500),
    url: `${SITE_URL}/listings/${l.id}`,
    image: l.images.map((i) => mediaUrl(i.url)),
    address: {
      "@type": "PostalAddress",
      addressLocality: l.city,
      addressRegion: l.state,
      addressCountry: l.country,
    },
    geo: { "@type": "GeoCoordinates", latitude: l.latitude, longitude: l.longitude },
    priceRange: `₹${l.price_per_night.toLocaleString("en-IN")} per night`,
    petsAllowed: l.pets_allowed,
    occupancy: { "@type": "QuantitativeValue", maxValue: l.max_guests },
    numberOfRooms: l.bedrooms,
    ...(l.review_count > 0 && l.rating
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: l.rating.toFixed(2), reviewCount: l.review_count, bestRating: 5, worstRating: 1 } }
      : {}),
  };
}

export default async function ListingPage({ params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (Number.isNaN(id)) notFound();
  const res = await getListing(id);
  const listing = res.status === "ok" ? res.listing : null;
  return (
    <>
      {listing && listing.status === "published" && (
        // JSON.stringify output; "<" is escaped so listing text can't close the script tag
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(listing)).replace(/</g, "\\u003c") }} />
      )}
      <ListingClient id={id} initial={listing} />
    </>
  );
}
