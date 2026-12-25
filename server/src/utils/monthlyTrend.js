// Builds the "new listings over the last 12 months" series for analytics.
//
// The query used to group whatever rows matched `created_at >= CURDATE() -
// 12 MONTH`, so the chart (1) skipped months with no new listings instead of
// showing 0, which made the x-axis jump, and (2) could start with a partial
// 13th month (e.g. on 25 Dec it began on 25 Dec of last year). The series is
// now always exactly the current month and the 11 before it.

const MONTHS = 12;
const MONTH_KEY = /^(\d{4})-(\d{2})$/;

// "YYYY-MM" keys for the `count` months ending at `currentMonth` (oldest first).
function monthKeysEndingAt(currentMonth, count = MONTHS) {
  const match = MONTH_KEY.exec(String(currentMonth));
  if (!match) throw new TypeError(`Expected a YYYY-MM month, got ${currentMonth}`);
  const end = Number(match[1]) * 12 + (Number(match[2]) - 1);
  const keys = [];
  for (let index = end - count + 1; index <= end; index += 1) {
    const year = Math.floor(index / 12);
    const month = (index % 12) + 1;
    keys.push(`${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`);
  }
  return keys;
}

// rows: [{ month: "YYYY-MM", count }] from SQL. Months without rows get 0;
// rows outside the window are ignored.
function buildMonthlyTrend(rows, currentMonth) {
  const counts = new Map(rows.map((row) => [String(row.month), Number(row.count)]));
  return monthKeysEndingAt(currentMonth).map((month) => ({ month, count: counts.get(month) ?? 0 }));
}

function hasListings(trend) {
  return trend.some((point) => point.count > 0);
}

module.exports = { MONTHS, monthKeysEndingAt, buildMonthlyTrend, hasListings };
