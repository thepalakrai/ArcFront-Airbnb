"use client";

import ListingForm from "@/components/ListingForm";
import { HostGate } from "@/components/host/shared";

export default function NewListingPage() {
  return (
    <HostGate title="List your place on Stayly">
      <main className="page-narrow pb-20 pt-10">
        <h1 className="mb-2 text-[32px] font-semibold">Create your listing</h1>
        <p className="mb-8 text-ink-soft">Seven short steps. Your progress is saved on this device as you go.</p>
        <ListingForm />
      </main>
    </HostGate>
  );
}
