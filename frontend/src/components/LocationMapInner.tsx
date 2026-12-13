"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

const PIN = `<div style="display:flex;height:40px;width:40px;align-items:center;justify-content:center;border-radius:9999px;background:#FF385C;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M3 11.5 12 4l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg></div>`;

/** Leaflet + OpenStreetMap tiles. Browser-only: loaded through next/dynamic with ssr disabled. */
export default function LocationMapInner({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, { center: [lat, lng], zoom: 14, scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    const icon = L.divIcon({ html: PIN, className: "", iconSize: [40, 40], iconAnchor: [20, 20] });
    L.marker([lat, lng], { icon, title: label, alt: label }).addTo(map);
    return () => { map.remove(); };
  }, [lat, lng, label]);

  return <div ref={el} role="region" aria-label={`Map showing ${label}`} className="h-[360px] w-full" />;
}
