"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import ListingForm from "@/components/ListingForm";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import type { ListingInput } from "@/lib/types";

export default function EditListingPage() {
  const { id } = useParams<{ id: string }>();
  const { user, ready, openLogin } = useApp();
  const [initial, setInitial] = useState<ListingInput | undefined>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.is_host) return;
    api.hostListingForEdit(Number(id)).then(setInitial).catch((e) => setError(e.message));
  }, [id, user]);

  if (ready && (!user || !user.is_host)) {
    return <main className="page-narrow py-24 text-center"><h1 className="text-[32px] font-semibold">Log in as the host to edit this listing</h1><button className="btn-dark mt-6" onClick={openLogin}>Log in</button></main>;
  }
  if (error) return <main className="page-narrow py-24 text-center"><h1 className="text-2xl font-semibold">{error}</h1></main>;
  return (
    <main className="page-narrow pb-20 pt-10">
      <h1 className="mb-8 text-[32px] font-semibold">Edit your listing</h1>
      {initial ? <ListingForm listingId={Number(id)} initial={initial} /> : <div className="skeleton h-96 rounded-xl" />}
    </main>
  );
}
