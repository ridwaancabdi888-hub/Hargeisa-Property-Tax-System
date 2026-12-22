const { toCents, taxCents, formatUsdCents, formatIssued, resolveTimeZone, taxBillFigures } = require("../../src/utils/taxBill");
const { toTaxBillPdfBuffer } = require("../../src/services/exportService");

describe("tax bill amounts", () => {
  test("prices are read as whole cents, from numbers or DECIMAL strings", () => {
    expect(toCents(1234.5)).toBe(123450);
    expect(toCents("1234.50")).toBe(123450);
    expect(toCents("0.29")).toBe(29);
    expect(toCents("9999999999.99")).toBe(999999999999);
    expect(() => toCents("abc")).toThrow(TypeError);
  });

  test("1% tax is rounded half-up to the cent", () => {
    expect(taxCents(123450, 0.01)).toBe(1235); // 12.345 -> 12.35
    expect(taxCents(10550, 0.01)).toBe(106); // 1.055 -> 1.06
    expect(taxCents(123449, 0.01)).toBe(1234); // 12.3449 -> 12.34
    expect(taxCents(250, 0.01)).toBe(3); // 0.025 -> 0.03
    expect(taxCents(999999999999, 0.01)).toBe(10000000000); // 99,999,999.9999 -> 100,000,000.00
    expect(taxCents(10000, 0.025)).toBe(250);
  });

  test("money always prints with two decimals and US separators", () => {
    expect(formatUsdCents(1230)).toBe("$12.30");
    expect(formatUsdCents(123450)).toBe("$1,234.50");
    expect(formatUsdCents(123000)).toBe("$1,230.00");
    expect(formatUsdCents(3)).toBe("$0.03");
    expect(formatUsdCents(999999999999)).toBe("$9,999,999,999.99");
  });
});

describe("tax bill issue time", () => {
  const at = new Date("2026-12-22T13:40:00Z");

  test("is printed in the user's time zone and names it", () => {
    expect(formatIssued(at, "Africa/Mogadishu")).toBe("22 Dec 2026, 16:40 (Africa/Mogadishu)");
    expect(formatIssued(at, "Europe/London")).toBe("22 Dec 2026, 13:40 (Europe/London)");
  });

  test("falls back to Africa/Mogadishu for a missing or unknown zone", () => {
    expect(resolveTimeZone(undefined)).toBe("Africa/Mogadishu");
    expect(resolveTimeZone("")).toBe("Africa/Mogadishu");
    expect(resolveTimeZone("Mars/Olympus_Mons")).toBe("Africa/Mogadishu");
    expect(formatIssued(at, "Not/AZone")).toBe("22 Dec 2026, 16:40 (Africa/Mogadishu)");
  });
});

describe("taxBillFigures", () => {
  test("returns every figure the bill prints", () => {
    expect(taxBillFigures({ price: "1230.00" }, 0.01, { timeZone: "Africa/Mogadishu", now: new Date("2026-12-22T05:00:00Z") })).toEqual({
      listingPrice: "$1,230.00",
      taxRate: "1.0%",
      taxAmountDue: "$12.30",
      taxCents: 1230,
      issued: "22 Dec 2026, 08:00 (Africa/Mogadishu)",
    });
  });

  test("the PDF builds for a property whose price arrives as a DECIMAL string", async () => {
    const pdf = await toTaxBillPdfBuffer(
      { id: 7, title: "Sunset Villa", location: "Hargeisa", type: "sale", status: "available", price: "1234.50", clientName: null },
      0.01,
      { timeZone: "Africa/Mogadishu", now: new Date("2026-12-22T05:00:00Z") }
    );
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1000);
  });
});
