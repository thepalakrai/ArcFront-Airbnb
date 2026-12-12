/** Lightweight map: an OpenStreetMap embed centred on the listing (no API key needed). */
export default function LocationMap({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  const d = 0.04;
  const bbox = [lng - d, lat - d, lng + d, lat + d].join("%2C");
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lng}`;
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <iframe title={`Map of ${label}`} src={src} className="h-[360px] w-full border-0" loading="lazy" />
    </div>
  );
}
