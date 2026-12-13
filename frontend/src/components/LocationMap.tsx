"use client";

import dynamic from "next/dynamic";

const Inner = dynamic(() => import("./LocationMapInner"), {
  ssr: false,
  loading: () => <div className="skeleton h-[360px] w-full" />,
});

/** Small Leaflet map with a single marker (OpenStreetMap tiles, no API key). Client-only. */
export default function LocationMap({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  return (
    <div className="relative z-0 overflow-hidden rounded-xl border border-line">
      <Inner lat={lat} lng={lng} label={label} />
    </div>
  );
}
