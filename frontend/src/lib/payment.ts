/**
 * Client-side card-form helpers for the MOCK payment step.
 *
 * Nothing here talks to a payment provider and the card details are never sent
 * to the API or stored: the checkout page only uses them to make the flow feel
 * like a real one. Use the published test card 4242 4242 4242 4242.
 */

export const TEST_CARD = { number: "4242 4242 4242 4242", expiry: "12/34", cvc: "123", name: "Test Guest" };

export type CardFields = { name: string; number: string; expiry: string; cvc: string };
export type CardErrors = Partial<Record<keyof CardFields, string>>;

const digits = (s: string) => s.replace(/\D/g, "");

/** "4242424242424242" -> "4242 4242 4242 4242" (max 19 digits) */
export function formatCardNumber(raw: string): string {
  return digits(raw).slice(0, 19).replace(/(.{4})/g, "$1 ").trim();
}

/** "1234" -> "12/34"; a lone month digit above 1 is zero-padded ("5" -> "05/") */
export function formatExpiry(raw: string): string {
  let d = digits(raw).slice(0, 4);
  if (d.length === 1 && Number(d) > 1) d = "0" + d;
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

/** Luhn checksum: catches mistyped card numbers. */
export function luhnValid(number: string): boolean {
  const d = digits(number);
  if (d.length < 12) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

/** Valid when MM is 01-12 and the card hasn't expired (valid through the end of that month). */
export function expiryValid(expiry: string, now = new Date()): boolean {
  const m = /^(\d{2})\/(\d{2})$/.exec(expiry);
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return false;
  return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
}

export function validateCard(f: CardFields, now = new Date()): CardErrors {
  const e: CardErrors = {};
  if (f.name.trim().length < 2) e.name = "Enter the name on the card";
  const n = digits(f.number);
  if (n.length < 13 || n.length > 19) e.number = "Enter a valid card number";
  else if (!luhnValid(n)) e.number = "That card number doesn't look right";
  if (!expiryValid(f.expiry, now)) e.expiry = "Enter a valid, future expiry (MM/YY)";
  if (!/^\d{3,4}$/.test(f.cvc)) e.cvc = "Enter the 3 or 4 digit security code";
  return e;
}
