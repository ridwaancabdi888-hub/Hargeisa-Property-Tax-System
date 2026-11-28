jest.mock("../../src/models/PropertyModel", () => ({
  list: jest.fn().mockResolvedValue([]),
  count: jest.fn().mockResolvedValue(0),
}));
jest.mock("../../src/models/ClientModel", () => ({
  list: jest.fn().mockResolvedValue([]),
  count: jest.fn().mockResolvedValue(0),
}));
// The models import the shared pool; replace it so no DB connection is needed.
jest.mock("../../src/config/db", () => ({ query: jest.fn().mockResolvedValue([[{ total: 0 }]]) }));

const { likeClause, likeContains, normalizeSearch, dateToUpperBound } = require("../../src/utils/sqlFilters");
const PropertyModel = require("../../src/models/PropertyModel");
const ClientModel = require("../../src/models/ClientModel");
const pool = require("../../src/config/db");
const { listProperties } = require("../../src/services/propertyService");
const { listClients } = require("../../src/services/clientService");
const ActivityLogModel = require("../../src/models/ActivityLogModel");
const UserModel = require("../../src/models/UserModel");

describe("sqlFilters helpers", () => {
  test("likeContains wraps the term and escapes LIKE wildcards", () => {
    expect(likeContains("villa")).toBe("%villa%");
    expect(likeContains("50%")).toBe("%50!%%");
    expect(likeContains("a_b")).toBe("%a!_b%");
    expect(likeContains("wow!")).toBe("%wow!!%");
  });

  test("likeClause declares the matching escape character", () => {
    expect(likeClause("title")).toBe("title LIKE ? ESCAPE '!'");
  });

  test("normalizeSearch trims, takes the first repeated value and ignores non-strings", () => {
    expect(normalizeSearch("  sunset  ")).toBe("sunset");
    expect(normalizeSearch(["first", "second"])).toBe("first");
    expect(normalizeSearch("   ")).toBe("");
    expect(normalizeSearch(undefined)).toBe("");
    expect(normalizeSearch({ $gt: "" })).toBe("");
  });

  test("dateToUpperBound makes a bare date include the whole day", () => {
    expect(dateToUpperBound("created_at", "2026-11-28")).toEqual({
      sql: "created_at < DATE_ADD(?, INTERVAL 1 DAY)",
      value: "2026-11-28",
    });
    expect(dateToUpperBound("created_at", "2026-11-28T10:30:00Z")).toEqual({
      sql: "created_at <= ?",
      value: "2026-11-28T10:30:00Z",
    });
  });
});

describe("list filter builders", () => {
  beforeEach(() => jest.clearAllMocks());

  test("property search escapes wildcards and skips blank input", async () => {
    await listProperties({ search: "100%" });
    const { whereSql, params } = PropertyModel.list.mock.calls[0][0];
    expect(whereSql).toBe("WHERE (title LIKE ? ESCAPE '!' OR location LIKE ? ESCAPE '!')");
    expect(params).toEqual(["%100!%%", "%100!%%"]);

    await listProperties({ search: "   ", type: "sale" });
    expect(PropertyModel.list.mock.calls[1][0].whereSql).toBe("WHERE type = ?");
  });

  test("client search escapes wildcards in every searched column", async () => {
    await listClients({ search: "jane_doe" });
    const { whereSql, params } = ClientModel.list.mock.calls[0][0];
    expect(whereSql).toBe(
      "WHERE (full_name LIKE ? ESCAPE '!' OR phone LIKE ? ESCAPE '!' OR email LIKE ? ESCAPE '!')"
    );
    expect(params).toEqual(["%jane!_doe%", "%jane!_doe%", "%jane!_doe%"]);
  });

  test("user search uses the first value of a repeated parameter", async () => {
    await UserModel.list({ query: { search: ["ali", "omar"], role: "agent" }, limit: 10, offset: 0 });
    const [sql, params] = pool.query.mock.calls[0];
    expect(sql).toContain("WHERE (full_name LIKE ? ESCAPE '!' OR username LIKE ? ESCAPE '!' OR email LIKE ? ESCAPE '!') AND role = ?");
    expect(params).toEqual(["%ali%", "%ali%", "%ali%", "agent", 10, 0]);
  });

  test("activity log date_to includes the whole selected day", () => {
    const { whereSql, params } = ActivityLogModel.buildFilters({
      date_from: "2026-11-01",
      date_to: "2026-11-28",
    });
    expect(whereSql).toBe("WHERE al.created_at >= ? AND al.created_at < DATE_ADD(?, INTERVAL 1 DAY)");
    expect(params).toEqual(["2026-11-01", "2026-11-28"]);
  });

  test("activity log search escapes wildcards", () => {
    const { whereSql, params } = ActivityLogModel.buildFilters({ search: "%" });
    expect(whereSql).toBe(
      "WHERE (al.description LIKE ? ESCAPE '!' OR u.full_name LIKE ? ESCAPE '!' OR u.username LIKE ? ESCAPE '!')"
    );
    expect(params).toEqual(["%!%%", "%!%%", "%!%%"]);
  });
});
