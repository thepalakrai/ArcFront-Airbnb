const POSTERS = [
  { name: "PARIS", from: "#b9c7e8", to: "#7f95cf", ink: "#1d2b56" },
  { name: "TORONTO", from: "#8fd0c8", to: "#4d8fa8", ink: "#1f4d55" },
  { name: "MEDELLÍN", from: "#d8c24f", to: "#8a7a22", ink: "#4a420f" },
  { name: "MIAMI", from: "#f7b3a7", to: "#e07a5f", ink: "#5e2535" },
  { name: "CIUDAD DE MÉXICO", from: "#e9a06b", to: "#cf6f5a", ink: "#6b2f2a" },
  { name: "BUENOS AIRES", from: "#a9d8e8", to: "#6fb5d0", ink: "#1f4a63" },
  { name: "LISBON", from: "#a8d5b5", to: "#6aa88a", ink: "#24503c" },
  { name: "RIO", from: "#b7d56b", to: "#6fa34a", ink: "#2f5220" },
  { name: "MONTRÉAL", from: "#d7b8e0", to: "#a97fb8", ink: "#4c2f5c" },
  { name: "EDINBURGH", from: "#dfc9a8", to: "#b89871", ink: "#4d3a26" },
  { name: "SAN DIEGO", from: "#9fd6cf", to: "#59a8a8", ink: "#24545a" },
  { name: "BUDAPEST", from: "#a8cfc2", to: "#6fae9d", ink: "#245049" },
];

const ROTATIONS = ["-rotate-2", "rotate-1", "rotate-2", "-rotate-1", "rotate-1", "-rotate-2"];

export default function AuthBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 select-none overflow-hidden">
      <div className="grid h-full w-full grid-cols-2 content-start gap-3 p-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {[...POSTERS, ...POSTERS, ...POSTERS].map((p, i) => (
          <div
            key={`${p.name}-${i}`}
            className={`relative flex aspect-[4/5] items-end overflow-hidden rounded-2xl ${ROTATIONS[i % ROTATIONS.length]}`}
            style={{ backgroundImage: `linear-gradient(155deg, ${p.from}, ${p.to})` }}
          >
            <span className="absolute -left-8 -top-10 h-32 w-32 rounded-full bg-white/25" />
            <span className="absolute right-2 top-8 h-16 w-16 rounded-full bg-white/20" />
            <span className="absolute -bottom-10 left-1/2 h-28 w-48 -translate-x-1/2 rounded-t-full bg-white/20" />
            <span
              className="relative z-10 w-full px-3 pb-4 text-left text-[clamp(18px,2.4vw,38px)] font-black uppercase leading-[0.95] tracking-tight"
              style={{ color: p.ink }}
            >
              {p.name}
            </span>
          </div>
        ))}
      </div>
      <div className="absolute inset-0 bg-white/45 dark:bg-black/65" />
    </div>
  );
}
