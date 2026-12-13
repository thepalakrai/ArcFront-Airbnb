"use client";

import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { useApp } from "@/context/AppContext";
import OverviewTab from "@/components/admin/OverviewTab";
import ReportsTab from "@/components/admin/ReportsTab";
import UsersTab from "@/components/admin/UsersTab";
import ListingsTab from "@/components/admin/ListingsTab";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "reports", label: "Reports" },
  { id: "users", label: "Users" },
  { id: "listings", label: "Listings" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function AdminPage() {
  const { user, ready, openLogin } = useApp();
  const [tab, setTab] = useState<TabId>("overview");

  if (!ready) {
    return (
      <main className="page-x py-10" aria-label="Loading">
        <div className="skeleton h-10 w-64 rounded" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-32 rounded-2xl" />)}
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="page-narrow py-24 text-center">
        <ShieldAlert size={36} className="mx-auto text-ink-soft" />
        <h1 className="mt-4 text-[28px] font-semibold">Log in to continue</h1>
        <p className="mx-auto mt-2 max-w-md text-ink-soft">The admin console is for Stayly staff. Log in with an admin account.</p>
        <button onClick={openLogin} className="btn-dark mt-6">Log in</button>
      </main>
    );
  }

  if (!user.is_admin) {
    return (
      <main className="page-narrow py-24 text-center">
        <ShieldAlert size={36} className="mx-auto text-ink-soft" />
        <h1 className="mt-4 text-[28px] font-semibold">Admins only</h1>
        <p className="mx-auto mt-2 max-w-md text-ink-soft">Your account doesn&apos;t have access to the admin console.</p>
      </main>
    );
  }

  return (
    <main className="page-x pb-16 pt-8">
      <h1 className="text-[32px] font-semibold">Admin console</h1>
      <p className="mt-1 text-ink-soft">Moderate reports and support requests, and manage users and listings.</p>

      <div role="tablist" aria-label="Admin sections" className="no-scrollbar mt-6 flex gap-8 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="admin-panel"
            onClick={() => setTab(t.id)}
            className={`-mb-px whitespace-nowrap border-b-2 pb-3 text-[15px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink ${tab === t.id ? "border-ink text-ink" : "border-transparent text-ink-soft hover:text-ink"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="admin-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-8">
        {tab === "overview" && <OverviewTab onOpenReports={() => setTab("reports")} />}
        {tab === "reports" && <ReportsTab />}
        {tab === "users" && <UsersTab />}
        {tab === "listings" && <ListingsTab />}
      </div>
    </main>
  );
}
