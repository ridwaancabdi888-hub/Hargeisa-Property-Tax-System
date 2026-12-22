// Figures printed on the property tax bill. Kept free of PDF and database code
// so the amounts and wording can be unit-tested.
//
// Money is handled in integer cents and always printed the same way
// ("$1,234.50"), whatever locale the server runs in. The issue time is shown
// in the user's time zone (user_settings.timezone, default Africa/Mogadishu)
// instead of the server's, which is UTC on most hosts.

const DEFAULT_TIMEZONE = "Africa/Mogadishu";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// A DECIMAL(12,2) value (number or string, as mysql2 may return either) in
// whole cents.
function toCents(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) throw new TypeError(`Not a money amount: ${amount}`);
  return Math.round(value * 100);
}

// Tax in cents for a rate such as 0.01 (1%), rounded half-up to the cent.
// The rate is turned into whole basis points and the division is done with
// BigInt, so no binary floating-point rounding is involved.
function taxCents(priceCents, rate) {
  const basisPoints = BigInt(Math.round(rate * 10000));
  return Number((BigInt(priceCents) * basisPoints + 5000n) / 10000n);
}

function formatUsdCents(cents) {
  return usd.format(cents / 100);
}

function resolveTimeZone(timeZone) {
  if (typeof timeZone === "string" && timeZone) {
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone });
      return timeZone;
    } catch {
      // Unknown zone saved in settings: fall back below.
    }
  }
  return DEFAULT_TIMEZONE;
}

function formatIssued(date, timeZone) {
  const zone = resolveTimeZone(timeZone);
  const text = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${text} (${zone})`;
}

function taxBillFigures(property, taxRate, { timeZone, now = new Date() } = {}) {
  const priceCents = toCents(property.price);
  const dueCents = taxCents(priceCents, taxRate);
  return {
    listingPrice: formatUsdCents(priceCents),
    taxRate: `${(taxRate * 100).toFixed(1)}%`,
    taxAmountDue: formatUsdCents(dueCents),
    taxCents: dueCents,
    issued: formatIssued(now, timeZone),
  };
}

module.exports = { DEFAULT_TIMEZONE, toCents, taxCents, formatUsdCents, formatIssued, resolveTimeZone, taxBillFigures };
