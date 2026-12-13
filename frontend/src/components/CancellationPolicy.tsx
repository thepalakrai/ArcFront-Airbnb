import { addDays, format, parseISO } from "date-fns";
import type { CancellationPolicy } from "@/lib/types";

export const POLICY_INFO: Record<CancellationPolicy, { label: string; days: number; summary: string; refund: string }> = {
  flexible: {
    label: "Flexible", days: 1,
    summary: "Free cancellation up to 24 hours before check-in.",
    refund: "Cancel at least 24 hours before check-in for a full refund.",
  },
  moderate: {
    label: "Moderate", days: 5,
    summary: "Free cancellation up to 5 days before check-in.",
    refund: "Cancel at least 5 days before check-in for a full refund.",
  },
  strict: {
    label: "Strict", days: 7,
    summary: "50% refund when you cancel up to 7 days before check-in.",
    refund: "Cancel at least 7 days before check-in for a 50% refund. After that there is no refund.",
  },
};

/** "Free cancellation until 12 Jan 2027" style sentence for a concrete stay (display only). */
export function policyDeadlineText(policy: CancellationPolicy, checkIn: string): string {
  const p = POLICY_INFO[policy] ?? POLICY_INFO.flexible;
  const until = format(addDays(parseISO(checkIn), -p.days), "d MMM yyyy");
  return policy === "strict" ? `50% refund if you cancel before ${until}.` : `Free cancellation before ${until}.`;
}

/** Plain-words cancellation policy. Display only - the demo takes no payment, so nothing is refunded. */
export default function CancellationPolicyText({ policy, checkIn }: { policy: CancellationPolicy; checkIn?: string }) {
  const p = POLICY_INFO[policy] ?? POLICY_INFO.flexible;
  return (
    <div className="text-sm">
      <p><span className="text-ink-soft">Policy: </span><b>{p.label}</b></p>
      <p className="mt-1 text-ink-soft">{p.refund}</p>
      {checkIn && <p className="mt-2 font-semibold">{policyDeadlineText(policy, checkIn)}</p>}
    </div>
  );
}
