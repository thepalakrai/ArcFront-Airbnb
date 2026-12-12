import Link from "next/link";

export default function ComingSoon({ title, blurb }: { title: string; blurb: string }) {
  return (
    <main className="page-narrow py-28 text-center">
      <span className="rounded-full bg-wash px-4 py-1.5 text-sm font-semibold">Coming soon</span>
      <h1 className="mt-6 text-[32px] font-semibold">{title}</h1>
      <p className="mx-auto mt-3 max-w-md text-ink-soft">{blurb}</p>
      <Link href="/" className="btn-dark mt-8">Back to stays</Link>
    </main>
  );
}
