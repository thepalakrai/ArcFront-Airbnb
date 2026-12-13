import type { MetadataRoute } from "next";
import { API_URL } from "@/lib/api";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Rebuilt at most hourly; if the API is unreachable at build/request time we still serve the static pages.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = ["", "/homes", "/help", "/experiences", "/services"].map((p) => ({
    url: `${SITE_URL}${p}`, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.5,
  }));
  try {
    const res = await fetch(`${API_URL}/api/listings/meta/sitemap`, { next: { revalidate: 3600 } });
    if (!res.ok) return pages;
    const ids: { id: number; created_at: string }[] = await res.json();
    return [...pages, ...ids.map((l) => ({
      url: `${SITE_URL}/listings/${l.id}`, lastModified: new Date(l.created_at), changeFrequency: "weekly" as const, priority: 0.8,
    }))];
  } catch {
    return pages;
  }
}
