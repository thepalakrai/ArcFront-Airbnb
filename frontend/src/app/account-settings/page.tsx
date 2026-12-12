"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Accessibility, Bell, BriefcaseBusiness, CreditCard, Globe, Languages, LockKeyhole,
  ReceiptText, ShieldCheck, UserRound,
} from "lucide-react";
import { useApp } from "@/context/AppContext";

const SECTIONS = [
  { key: "personal", label: "Personal information", icon: UserRound },
  { key: "security", label: "Login and security", icon: LockKeyhole },
  { key: "privacy", label: "Privacy and sharing", icon: ShieldCheck },
  { key: "notifications", label: "Notifications", icon: Bell },
  { key: "payments", label: "Payments and payouts", icon: CreditCard },
  { key: "translation", label: "Translation", icon: Languages },
  { key: "taxes", label: "Taxes", icon: ReceiptText },
  { key: "hosting", label: "Professional hosting tools", icon: BriefcaseBusiness },
  { key: "accessibility", label: "Accessibility", icon: Accessibility },
] as const;

type SectionKey = (typeof SECTIONS)[number]["key"];

interface Profile {
  legalName: string;
  preferredName: string;
  phone: string;
  email: string;
  address: string;
  emergencyContact: string;
  about: string;
  languagesSpoken: string;
}

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: () => void; label: string; description: string }) {
  return (
    <button onClick={onChange} className="flex w-full items-start justify-between gap-6 border-b border-line py-5 text-left last:border-b-0">
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="mt-1 block text-sm text-ink-soft">{description}</span>
      </span>
      <span className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-ink" : "bg-[#b0b0b0]"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${checked ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export default function AccountSettingsPage() {
  const { user, openLogin, language, currency, openLanguage, toast } = useApp();
  const [section, setSection] = useState<SectionKey>("personal");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    twoFactor: true, readReceipts: true, searchIndex: false, reviews: true,
    offers: true, updates: false, autoTranslate: true, infiniteScroll: true, mapZoom: false,
  });

  useEffect(() => {
    if (!user) return;
    const raw = window.localStorage.getItem(`stayly_profile_${user.id}`);
    setProfile(raw ? JSON.parse(raw) as Profile : {
      legalName: user.name,
      preferredName: user.name.split(" ")[0],
      phone: "+91 98765 43210",
      email: user.email,
      address: "",
      emergencyContact: "",
      about: user.bio,
      languagesSpoken: "English, Hindi",
    });
  }, [user]);

  if (!user) {
    return (
      <main className="page-narrow flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
        <h1 className="text-[28px] font-semibold">Log in to manage your account</h1>
        <p className="mt-2 max-w-md text-[15px] text-ink-soft">
          Once you log in, you can update your personal details, security settings, preferences and more.
        </p>
        <button onClick={openLogin} className="btn-primary mt-7">Log in or sign up</button>
      </main>
    );
  }

  const field = (key: keyof Profile, label: string, placeholder = "") => (
    <label className="block">
      <span className="mb-2 block text-sm font-medium">{label}</span>
      <input
        value={profile?.[key] ?? ""}
        onChange={(e) => setProfile((p) => p ? { ...p, [key]: e.target.value } : p)}
        placeholder={placeholder}
        className="input"
      />
    </label>
  );

  const flip = (key: string) => setToggles((t) => ({ ...t, [key]: !t[key] }));

  return (
    <main className="page-narrow py-10">
      <h1 className="text-[30px] font-semibold tracking-tight">Account settings</h1>
      <div className="mt-8 grid gap-10 md:grid-cols-[230px_minmax(0,1fr)]">
        <nav className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-col md:overflow-visible md:px-0" aria-label="Account settings sections">
          {SECTIONS.map(({ key, label, icon: Icon }) => (
            <button
              key={key} onClick={() => setSection(key)}
              className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition md:w-full ${section === key ? "bg-wash font-semibold" : "hover:bg-wash"}`}
            >
              <Icon size={17} className="shrink-0" /> {label}
            </button>
          ))}
        </nav>

        <section className="min-w-0 border-t border-line pt-2 md:border-l md:border-t-0 md:pl-10 md:pt-0">
          {section === "personal" && (
            <>
              <h2 className="text-[22px] font-semibold">Personal information</h2>
              <p className="mt-1 text-sm text-ink-soft">Update your personal details and how you appear on Stayly.</p>
              <div className="mt-8 max-w-[620px] space-y-6">
                {field("legalName", "Legal name", "As it appears on your ID")}
                {field("preferredName", "Preferred name", "What should we call you?")}
                {field("phone", "Phone number")}
                {field("email", "Email address")}
                {field("address", "Physical address")}
                {field("emergencyContact", "Emergency contact")}
                {field("languagesSpoken", "Languages you speak")}
                <label className="block">
                  <span className="mb-2 block text-sm font-medium">About you</span>
                  <textarea
                    rows={5} value={profile?.about ?? ""}
                    onChange={(e) => setProfile((p) => p ? { ...p, about: e.target.value } : p)}
                    className="input resize-y"
                  />
                </label>
                <button
                  onClick={() => {
                    if (profile) window.localStorage.setItem(`stayly_profile_${user.id}`, JSON.stringify(profile));
                    toast("Personal information saved");
                  }}
                  className="btn-dark !rounded-lg"
                >Save changes</button>
              </div>
            </>
          )}

          {section === "security" && (
            <>
              <h2 className="text-[22px] font-semibold">Login and security</h2>
              <p className="mt-1 text-sm text-ink-soft">Keep your account safe and secure.</p>
              <div className="mt-8 max-w-[620px]">
                <Toggle checked={toggles.twoFactor} onChange={() => flip("twoFactor")} label="Two-factor authentication" description="Require a code in addition to your password when you sign in." />
                <div className="border-b border-line py-5">
                  <p className="font-semibold">Password</p>
                  <p className="mt-1 text-sm text-ink-soft">Demo accounts don&apos;t use passwords. Google sign-in is simulated.</p>
                  <button onClick={() => toast("Password change is disabled in this demo", "info")} className="btn-outline mt-4">Change password</button>
                </div>
                <div className="py-5">
                  <p className="font-semibold">Device history</p>
                  <p className="mt-1 text-sm text-ink-soft">You&apos;re signed in on this browser. No other active sessions.</p>
                </div>
              </div>
            </>
          )}

          {section === "privacy" && (
            <>
              <h2 className="text-[22px] font-semibold">Privacy and sharing</h2>
              <p className="mt-1 text-sm text-ink-soft">Control what you share with the Stayly community.</p>
              <div className="mt-8 max-w-[620px]">
                <Toggle checked={toggles.readReceipts} onChange={() => flip("readReceipts")} label="Read receipts" description="Let others know when you've read their messages." />
                <Toggle checked={toggles.searchIndex} onChange={() => flip("searchIndex")} label="Search engine visibility" description="Allow search engines to include your listing in results." />
                <Toggle checked={toggles.reviews} onChange={() => flip("reviews")} label="Review settings" description="Show your reviews on your public profile." />
              </div>
            </>
          )}

          {section === "notifications" && (
            <>
              <h2 className="text-[22px] font-semibold">Notifications</h2>
              <p className="mt-1 text-sm text-ink-soft">Choose what you hear about and how we contact you.</p>
              <div className="mt-8 max-w-[620px]">
                <Toggle checked={toggles.offers} onChange={() => flip("offers")} label="Offers" description="Special offers and discounts on stays." />
                <Toggle checked={toggles.updates} onChange={() => flip("updates")} label="Product updates" description="News about new Stayly features." />
              </div>
            </>
          )}

          {section === "payments" && (
            <>
              <h2 className="text-[22px] font-semibold">Payments and payouts</h2>
              <p className="mt-1 text-sm text-ink-soft">Manage how you pay and how hosts get paid.</p>
              <div className="mt-8 max-w-[620px] rounded-xl border border-line p-6">
                <p className="font-semibold">Payment methods</p>
                <p className="mt-1 text-sm text-ink-soft">No payment methods saved in this demo. All bookings are simulated.</p>
                <button onClick={() => toast("Payment methods are mocked in this demo", "info")} className="btn-outline mt-5">Add payment method</button>
              </div>
              <div className="mt-4 max-w-[620px] rounded-xl border border-line p-6">
                <p className="font-semibold">Display currency</p>
                <p className="mt-1 text-sm text-ink-soft">Prices are shown in {currency.code} ({currency.symbol}).</p>
                <button onClick={openLanguage} className="mt-5 font-semibold underline">Change currency</button>
              </div>
            </>
          )}

          {section === "translation" && (
            <>
              <h2 className="text-[22px] font-semibold">Translation</h2>
              <p className="mt-1 text-sm text-ink-soft">Choose how Stayly translates content for you.</p>
              <div className="mt-8 max-w-[620px]">
                <div className="flex items-center justify-between gap-4 border-b border-line py-5">
                  <span>
                    <span className="block font-semibold">Preferred language</span>
                    <span className="mt-1 block text-sm text-ink-soft">{language.native} · {language.english}</span>
                  </span>
                  <button onClick={openLanguage} className="font-semibold underline">Edit</button>
                </div>
                <Toggle checked={toggles.autoTranslate} onChange={() => flip("autoTranslate")} label="Automatic translation" description="Translate reviews, descriptions, and messages into your preferred language." />
              </div>
            </>
          )}

          {section === "taxes" && (
            <>
              <h2 className="text-[22px] font-semibold">Taxes</h2>
              <p className="mt-8 max-w-xl text-sm text-ink-soft">Taxpayer information and tax documents aren&apos;t collected in this demo.</p>
            </>
          )}

          {section === "hosting" && (
            <>
              <h2 className="text-[22px] font-semibold">Professional hosting tools</h2>
              <p className="mt-1 text-sm text-ink-soft">Manage several properties in one place.</p>
              <div className="mt-6 flex items-center gap-3">
                <Globe size={18} />
                <Link href="/host" className="font-semibold underline">Go to hosting dashboard</Link>
              </div>
            </>
          )}

          {section === "accessibility" && (
            <>
              <h2 className="text-[22px] font-semibold">Accessibility</h2>
              <p className="mt-1 text-sm text-ink-soft">Make Stayly work better for you.</p>
              <div className="mt-8 max-w-[620px]">
                <Toggle checked={toggles.infiniteScroll} onChange={() => flip("infiniteScroll")} label="Infinite scroll" description="Load more results automatically as you scroll." />
                <Toggle checked={toggles.mapZoom} onChange={() => flip("mapZoom")} label="Map zoom and pan controls" description="Add zoom and pan controls to maps." />
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
