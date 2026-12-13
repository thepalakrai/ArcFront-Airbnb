import { format, parseISO } from "date-fns";
import { CURRENCIES, type Currency, DEFAULT_CURRENCY } from "./localization";

let displayCurrency: Currency = DEFAULT_CURRENCY;
// Live INR->X rates from the API (falls back to the static table in localization.ts)
let liveRates: Record<string, number> = {};

export function setLiveRates(r: Record<string, number> | null) {
  liveRates = r ?? {};
}

export function setDisplayCurrency(code: string) {
  displayCurrency = CURRENCIES.find((c) => c.code === code) ?? DEFAULT_CURRENCY;
}

export function currentCurrency() {
  return displayCurrency;
}

export const inr = (n: number) => {
  const amount = Math.round(n * (liveRates[displayCurrency.code] ?? displayCurrency.rate));
  return displayCurrency.symbol + amount.toLocaleString(displayCurrency.locale);
};

export const toISO = (d: Date) => format(d, "yyyy-MM-dd");

export const fromISO = (s: string) => parseISO(s);

export const shortRange = (a: string, b: string) => {
  const d1 = parseISO(a);
  const d2 = parseISO(b);
  return d1.getMonth() === d2.getMonth()
    ? `${format(d1, "d")} – ${format(d2, "d MMM yyyy")}`
    : `${format(d1, "d MMM")} – ${format(d2, "d MMM yyyy")}`;
};

export const longDate = (s: string) => format(parseISO(s), "EEE, d MMM yyyy");

export const monthYear = (s: string) => format(parseISO(s), "MMMM yyyy");

export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
