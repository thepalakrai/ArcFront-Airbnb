import { format, isThisYear, isToday, isYesterday, differenceInCalendarDays, differenceInMinutes, differenceInHours } from "date-fns";

/** The API returns naive UTC timestamps (no "Z"); treat them as UTC. */
export function parseUtc(s: string): Date {
  const hasTz = /(Z|[+-]\d{2}:?\d{2})$/i.test(s);
  return new Date(hasTz ? s : `${s}Z`);
}

/** Compact relative time for list rows: "now", "5m", "3h", "Yesterday", "Mon", "12 Mar". */
export function relTime(s: string): string {
  const d = parseUtc(s);
  const mins = differenceInMinutes(new Date(), d);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (isToday(d)) return `${differenceInHours(new Date(), d)}h`;
  if (isYesterday(d)) return "Yesterday";
  if (differenceInCalendarDays(new Date(), d) < 7) return format(d, "EEE");
  return format(d, isThisYear(d) ? "d MMM" : "d MMM yyyy");
}

export const clockTime = (s: string) => format(parseUtc(s), "h:mm a");

export function dayLabel(s: string): string {
  const d = parseUtc(s);
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, isThisYear(d) ? "EEEE, d MMM" : "EEEE, d MMM yyyy");
}

export const dayKey = (s: string) => format(parseUtc(s), "yyyy-MM-dd");

export const dateTime = (s: string) => format(parseUtc(s), "d MMM yyyy, h:mm a");
export const dateOnly = (s: string) => format(parseUtc(s), "d MMM yyyy");
