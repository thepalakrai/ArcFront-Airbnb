import { describe, expect, it } from "vitest";
import { fromISO, inr, longDate, plural, setDisplayCurrency, shortRange, toISO } from "./format";

describe("plural", () => {
  it("pluralises everything except exactly one", () => {
    expect(plural(1, "night")).toBe("1 night");
    expect(plural(0, "night")).toBe("0 nights");
    expect(plural(3, "guest")).toBe("3 guests");
  });
});

describe("dates", () => {
  it("round-trips ISO dates without timezone drift", () => {
    expect(toISO(fromISO("2027-03-09"))).toBe("2027-03-09");
  });
  it("formats long and short ranges", () => {
    expect(longDate("2027-03-09")).toBe("Tue, 9 Mar 2027");
    expect(shortRange("2027-03-09", "2027-03-12")).toContain("9");
  });
});

describe("inr", () => {
  it("formats rupees with the symbol and grouping", () => {
    setDisplayCurrency("INR");
    expect(inr(5800)).toBe("₹5,800");
    expect(inr(1234567)).toMatch(/^₹12,34,567$|^₹1,234,567$/);
  });
});
