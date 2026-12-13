import { describe, expect, it } from "vitest";
import { TEST_CARD, expiryValid, formatCardNumber, formatExpiry, luhnValid, validateCard } from "./payment";

const NOW = new Date(2026, 5, 15); // June 2026

describe("card formatting", () => {
  it("groups digits in fours and caps the length", () => {
    expect(formatCardNumber("4242424242424242")).toBe("4242 4242 4242 4242");
    expect(formatCardNumber("42a42-4242")).toBe("4242 4242");
    expect(formatCardNumber("1".repeat(30)).replace(/ /g, "")).toHaveLength(19);
  });
  it("formats expiry as MM/YY and pads a lone month digit", () => {
    expect(formatExpiry("1234")).toBe("12/34");
    expect(formatExpiry("5")).toBe("05");
    expect(formatExpiry("1")).toBe("1");
  });
});

describe("luhnValid", () => {
  it("accepts the published test card and rejects a mistyped one", () => {
    expect(luhnValid("4242 4242 4242 4242")).toBe(true);
    expect(luhnValid("4242 4242 4242 4243")).toBe(false);
    expect(luhnValid("123")).toBe(false);
  });
});

describe("expiryValid", () => {
  it("is valid through the end of the expiry month", () => {
    expect(expiryValid("06/26", NOW)).toBe(true);
    expect(expiryValid("05/26", NOW)).toBe(false);
    expect(expiryValid("12/34", NOW)).toBe(true);
  });
  it("rejects bad months and formats", () => {
    expect(expiryValid("13/30", NOW)).toBe(false);
    expect(expiryValid("00/30", NOW)).toBe(false);
    expect(expiryValid("1/30", NOW)).toBe(false);
  });
});

describe("validateCard", () => {
  it("accepts the test card", () => {
    expect(validateCard(TEST_CARD, NOW)).toEqual({});
  });
  it("reports every empty field", () => {
    expect(Object.keys(validateCard({ name: "", number: "", expiry: "", cvc: "" }, NOW)).sort()).toEqual(["cvc", "expiry", "name", "number"]);
  });
  it("flags a bad checksum and a short cvc", () => {
    const e = validateCard({ ...TEST_CARD, number: "4242 4242 4242 4243", cvc: "12" }, NOW);
    expect(e.number).toMatch(/doesn't look right/);
    expect(e.cvc).toBeDefined();
    expect(e.name).toBeUndefined();
  });
});
