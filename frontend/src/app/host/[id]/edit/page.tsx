"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import ListingForm from "@/components/ListingForm";
import { ErrorBox, HostGate } from "@/components/host/shared";
import { api, errorMessage } from "@/lib/api";
import type { ListingInput } from "@/lib/types";

function Editor({ id }: { id: number }) {
  const [initial, setInitial] = useState<ListingInput | undefined>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setInitial(undefined);
    setError(null);
    api.hostListingForEdit(id).then(setInitial).catch((e) => setError(errorMessage(e, "Couldn't load this listing")));
  }, [id]);

  return (
    <main className="page-narrow pb-20 pt-10">
      <Link href="/host#listings" className="text-sm font-semibold hover:underline">&larr; Back to dashboard</Link>
      <h1 className="mb-8 mt-3 text-[32px] font-semibold">Edit your listing</h1>
      {error ? <ErrorBox message={error} /> : initial ? <ListingForm listingId={id} initial={initial} /> : <div className="skeleton h-96 rounded-xl" />}
    </main>
  );
}

export default function EditListingPage() {
  const { id } = useParams<{ id: string }>();
  return <HostGate title="Edit your listing"><Editor id={Number(id)} /></HostGate>;
}
