import { format } from "date-fns";
import type { Booking } from "@/lib/types";

export const todayISO = () => format(new Date(), "yyyy-MM-dd");

/** The stay has ended and the guest can still review it (14-day window, one review per stay). */
export function canReview(b: Booking, today = todayISO()): boolean {
  return b.status === "confirmed" && b.check_out <= today && !b.has_review && (!b.review_deadline || today <= b.review_deadline);
}

/** The backend only lets a guest cancel a confirmed stay that hasn't started. */
export function canCancel(b: Booking, today = todayISO()): boolean {
  return b.status === "confirmed" && b.check_in > today;
}

export function guestLine(b: Pick<Booking, "guests" | "infants" | "pets">): string {
  const parts = [`${b.guests} guest${b.guests === 1 ? "" : "s"}`];
  if (b.infants) parts.push(`${b.infants} infant${b.infants === 1 ? "" : "s"}`);
  if (b.pets) parts.push(`${b.pets} pet${b.pets === 1 ? "" : "s"}`);
  return parts.join(", ");
}
