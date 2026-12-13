import { inr, plural } from "@/lib/format";

export interface PriceLines {
  nights: number;
  pricePerNight?: number;
  subtotal: number;
  discount: number;
  discountLabel?: string;
  cleaningFee: number;
  extraGuestFee?: number;
  petFee?: number;
  /** extra-guest + pet fees combined (what a stored booking has) */
  extraFees?: number;
  serviceFee: number;
  total: number;
}

export function quoteToLines(q: import("@/lib/types").Quote): PriceLines {
  return {
    nights: q.nights, pricePerNight: q.price_per_night, subtotal: q.subtotal, discount: q.discount,
    discountLabel: q.discount_label, cleaningFee: q.cleaning_fee, extraGuestFee: q.extra_guest_fee,
    petFee: q.pet_fee, serviceFee: q.service_fee, total: q.total,
  };
}

/** Itemised price list shared by the booking card, checkout and the trip receipt. */
export default function PriceBreakdown({ p, totalLabel = "Total" }: { p: PriceLines; totalLabel?: string }) {
  const flat = p.pricePerNight !== undefined && p.subtotal === p.pricePerNight * p.nights;
  const avg = p.nights > 0 ? Math.round(p.subtotal / p.nights) : 0;
  const Row = ({ label, value, green = false, hint }: { label: string; value: string; green?: boolean; hint?: string }) => (
    <div className={`flex justify-between gap-4 ${green ? "text-green-600" : ""}`}>
      <span>{label}{hint && <span className="block text-xs text-ink-soft">{hint}</span>}</span>
      <span className="shrink-0">{value}</span>
    </div>
  );
  return (
    <div className="space-y-3 text-[15px]">
      {flat
        ? <Row label={`${inr(p.pricePerNight!)} × ${plural(p.nights, "night")}`} value={inr(p.subtotal)} />
        : <Row label={plural(p.nights, "night")} value={inr(p.subtotal)} hint={`Average ${inr(avg)} per night`} />}
      {p.discount > 0 && <Row label={p.discountLabel || "Stay discount"} value={`−${inr(p.discount)}`} green />}
      {p.cleaningFee > 0 && <Row label="Cleaning fee" value={inr(p.cleaningFee)} />}
      {(p.extraGuestFee ?? 0) > 0 && <Row label="Extra guest fee" value={inr(p.extraGuestFee!)} />}
      {(p.petFee ?? 0) > 0 && <Row label="Pet fee" value={inr(p.petFee!)} />}
      {(p.extraFees ?? 0) > 0 && <Row label="Extra guest & pet fees" value={inr(p.extraFees!)} />}
      <Row label="Stayly service fee" value={inr(p.serviceFee)} />
      <div className="flex justify-between border-t border-line pt-4 text-base font-semibold">
        <span>{totalLabel}</span><span>{inr(p.total)}</span>
      </div>
    </div>
  );
}
