import { LogoMark } from "./Logo";

/** Centered card used by the forgot / reset password and verify email pages. */
export default function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="page-narrow flex min-h-[70vh] items-center justify-center py-14">
      <div className="w-full max-w-[480px] rounded-3xl border border-line bg-white px-8 pb-9 pt-10 shadow-search">
        <div className="flex justify-center"><LogoMark className="h-10 w-10" /></div>
        <h1 className="mt-4 text-center text-[26px] font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-2 text-center text-sm leading-relaxed text-ink-soft">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
