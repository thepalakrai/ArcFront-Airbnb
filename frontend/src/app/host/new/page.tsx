"use client";

import { useApp } from "@/context/AppContext";
import ListingForm from "@/components/ListingForm";

export default function NewListingPage() {
  const { user, ready, openLogin } = useApp();
  if (ready && (!user || !user.is_host)) {
    return (
      <main className="page-narrow py-24 text-center">
        <h1 className="text-[32px] font-semibold">Log in as a host to create a listing</h1>
        <button className="btn-dark mt-6" onClick={openLogin}>Log in</button>
      </main>
    );
  }
  return (
    <main className="page-narrow pb-20 pt-10">
      <h1 className="mb-8 text-[32px] font-semibold">Create your listing</h1>
      <ListingForm />
    </main>
  );
}
