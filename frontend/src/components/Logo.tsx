import Link from "next/link";

/** Original "Stayly" mark (a house-shaped pin) — not any real brand's logo. */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M16 2.5c-5.2 0-9.3 4-9.3 9.1 0 6.6 7.6 14.2 8.6 15.2a1 1 0 0 0 1.4 0c1-1 8.6-8.6 8.6-15.2 0-5.1-4.1-9.1-9.3-9.1Z"
        fill="#FF385C"
      />
      <path d="M10.5 14.2 16 9.4l5.5 4.8v6H10.5v-6Z" fill="#fff" />
      <rect x="14" y="15.6" width="4" height="4.6" rx=".8" fill="#FF385C" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-1.5 text-brand" aria-label="Stayly home">
      <LogoMark />
      <span className="hidden text-[26px] font-extrabold tracking-tight lg:block">stayly</span>
    </Link>
  );
}
