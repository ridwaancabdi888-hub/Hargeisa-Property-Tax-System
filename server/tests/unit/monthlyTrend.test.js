jest.mock("../../src/config/db", () => ({ query: jest.fn() }));

const pool = require("../../src/config/db");
const { monthKeysEndingAt, buildMonthlyTrend, hasListings } = require("../../src/utils/monthlyTrend");
const { getOverview } = require("../../src/services/analyticsService");

describe("monthly trend helper", () => {
  test("covers exactly the current month and the 11 before it, across a year boundary", () => {
    const keys = monthKeysEndingAt("2026-12");
    expect(keys).toHaveLength(12);
    expect(keys[0]).toBe("2026-01");
    expect(keys[11]).toBe("2026-12");
    expect(monthKeysEndingAt("2027-02")).toEqual([
      "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08",
      "2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02",
    ]);
  });

  test("fills months without new listings with 0 and ignores rows outside the window", () => {
    const trend = buildMonthlyTrend([
      { month: "2025-12", count: 4 }, // partial 13th month the old query returned
      { month: "2026-03", count: "2" },
      { month: "2026-12", count: 5 },
    ], "2026-12");
    expect(trend).toHaveLength(12);
    expect(trend.find((p) => p.month === "2026-03").count).toBe(2);
    expect(trend.find((p) => p.month === "2026-04").count).toBe(0);
    expect(trend.at(-1)).toEqual({ month: "2026-12", count: 5 });
    expect(trend.some((p) => p.month === "2025-12")).toBe(false);
  });

  test("hasListings is false for an all-zero year", () => {
    expect(hasListings(buildMonthlyTrend([], "2026-12"))).toBe(false);
    expect(hasListings(buildMonthlyTrend([{ month: "2026-06", count: 1 }], "2026-12"))).toBe(true);
  });

  test("rejects a malformed current month", () => {
    expect(() => monthKeysEndingAt("Dec 2026")).toThrow(TypeError);
  });
});

describe("analyticsService.getOverview", () => {
  beforeEach(() => {
    pool.query.mockReset();
    pool.query.mockImplementation(async (sql) => {
      if (sql.includes("GROUP BY status")) return [[{ status: "available", count: 3 }, { status: "sold", count: 1 }]];
      if (sql.includes("GROUP BY type")) return [[{ type: "sale", count: 4 }]];
      if (sql.includes("COUNT(*) AS total")) return [[{ total: 4 }]];
      if (sql.includes("SUM(price)")) return [[{ revenue: "250000.00" }]];
      if (sql.includes("AS currentMonth")) return [[{ currentMonth: "2026-12" }]];
      if (sql.includes("GROUP BY month")) return [[{ month: "2026-02", count: 1 }, { month: "2026-12", count: 3 }]];
      throw new Error(`unexpected query: ${sql}`);
    });
  });

  test("returns a 12-month trend with zero months, starting on the 1st of the oldest month", async () => {
    const overview = await getOverview();
    expect(overview.monthlyTrend).toHaveLength(12);
    expect(overview.monthlyTrend[0]).toEqual({ month: "2026-01", count: 0 });
    expect(overview.monthlyTrend[1]).toEqual({ month: "2026-02", count: 1 });
    expect(overview.monthlyTrend[11]).toEqual({ month: "2026-12", count: 3 });

    const [trendSql, trendParams] = pool.query.mock.calls.find(([sql]) => sql.includes("GROUP BY month"));
    expect(trendSql).toMatch(/DATE_FORMAT\(DATE_SUB\(CURDATE\(\), INTERVAL \? MONTH\), '%Y-%m-01'\)/);
    expect(trendParams).toEqual([11]);
    expect(overview.totals).toEqual({ total: 4, available: 3, sold: 1, rented: 0 });
    expect(overview.revenue).toBe(250000);
  });
});
