// Helpers shared by the list/search filter builders in services and models.

// Escape character used in `LIKE ? ESCAPE '!'`. A non-backslash character is
// used on purpose: backslash escaping behaves differently when MySQL/MariaDB
// runs with the NO_BACKSLASH_ESCAPES sql_mode, while '!' works in every mode.
const LIKE_ESCAPE_CHAR = "!";

// Returns the SQL fragment for a "contains" match on one column, e.g.
// likeClause("title") -> "title LIKE ? ESCAPE '!'". Pair with likeContains().
function likeClause(column) {
  return `${column} LIKE ? ESCAPE '${LIKE_ESCAPE_CHAR}'`;
}

// Normalizes a raw `search` query value. Express gives an array when the
// parameter is repeated (?search=a&search=b), which would otherwise be joined
// as "a,b"; only the first value is used. Returns "" when there is nothing to
// search for so callers can skip the clause entirely.
function normalizeSearch(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return "";
  return raw.trim();
}

// Builds the bound parameter for likeClause(): wraps the term in % wildcards
// and escapes any %, _ or escape characters the user typed so they match
// literally ("50%" finds "50% deposit", not every row; "a_b" no longer
// matches "axb").
function likeContains(term) {
  const escaped = String(term).replace(/[!%_]/g, (ch) => `${LIKE_ESCAPE_CHAR}${ch}`);
  return `%${escaped}%`;
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Returns { sql, value } for an inclusive upper bound on a DATETIME column.
// The date pickers send a bare date (YYYY-MM-DD), and comparing
// `created_at <= '2026-11-28'` stops at midnight, silently dropping everything
// recorded on the chosen day. A bare date is therefore treated as "up to the
// end of that day"; a full timestamp is compared as given.
function dateToUpperBound(column, value) {
  if (typeof value === "string" && DATE_ONLY_PATTERN.test(value)) {
    return { sql: `${column} < DATE_ADD(?, INTERVAL 1 DAY)`, value };
  }
  return { sql: `${column} <= ?`, value };
}

module.exports = { LIKE_ESCAPE_CHAR, likeClause, likeContains, normalizeSearch, dateToUpperBound };
