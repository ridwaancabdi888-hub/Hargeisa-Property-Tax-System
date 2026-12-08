const PropertyModel = require("../models/PropertyModel");
const ClientModel = require("../models/ClientModel");
const { likeClause, likeContains, normalizeSearch } = require("../utils/sqlFilters");

// Maps request body fields to their DB column names — PropertyModel.update()
// uses object keys directly as SQL column names. Most are identical; clientId
// is the one that differs from its column (client_id).
const ALLOWED_UPDATE_FIELDS = {
  title: "title",
  description: "description",
  price: "price",
  location: "location",
  latitude: "latitude",
  longitude: "longitude",
  clientId: "client_id",
  type: "type",
  status: "status",
};

function buildFilters(query) {
  const clauses = [];
  const params = [];

  const search = normalizeSearch(query.search);
  if (search) {
    clauses.push(`(${likeClause("title")} OR ${likeClause("location")})`);
    const term = likeContains(search);
    params.push(term, term);
  }
  if (query.type) {
    clauses.push("type = ?");
    params.push(query.type);
  }
  if (query.status) {
    clauses.push("status = ?");
    params.push(query.status);
  }
  if (query.min_price !== undefined) {
    clauses.push("price >= ?");
    params.push(query.min_price);
  }
  if (query.max_price !== undefined) {
    clauses.push("price <= ?");
    params.push(query.max_price);
  }
  if (query.client_id !== undefined) {
    clauses.push("client_id = ?");
    params.push(query.client_id);
  }

  const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return { whereSql, params };
}

async function listProperties(query) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 100);
  const offset = (page - 1) * limit;

  const { whereSql, params } = buildFilters(query);

  const [items, total] = await Promise.all([
    PropertyModel.list({ whereSql, params, limit, offset }),
    PropertyModel.count({ whereSql, params }),
  ]);

  return {
    items,
    meta: {
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
      currentPage: page,
      limit,
    },
  };
}

// For exports — same filters as listProperties but no pagination, capped to avoid
// unbounded memory use on a runaway export.
async function listAllForExport(query) {
  const { whereSql, params } = buildFilters(query);
  return PropertyModel.list({ whereSql, params, limit: 10000, offset: 0 });
}

// Single-query aggregate counts (total/by-status/by-type/assessed value),
// accessible to every authenticated role — unlike /api/analytics which is
// admin-only. Used by dashboard-style pages so they don't need to fire one
// request per count.
async function getCounts() {
  return PropertyModel.getCounts();
}

// Optional fields the route validators let through as "" (they use
// checkFalsy). MySQL's strict mode rejects "" for INT/DECIMAL columns, so a
// blank value means "not set" and is stored as NULL.
const NULLABLE_FIELDS = ["latitude", "longitude", "clientId"];

function normalizeOptionalFields(payload) {
  const normalized = { ...payload };
  for (const key of NULLABLE_FIELDS) {
    if (normalized[key] === "") normalized[key] = null;
  }
  return normalized;
}

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

// The client picked in the form may have been deleted in the meantime (or the
// id is simply wrong). Without this check the foreign key rejects the row and
// the user sees a 500 with a raw constraint message.
async function assertClientExists(clientId) {
  if (clientId === undefined || clientId === null) return;
  const client = await ClientModel.findById(clientId);
  if (!client) throw badRequest("The selected client no longer exists. Choose another client or leave it empty.");
}

async function createProperty(payload, createdBy) {
  const normalized = normalizeOptionalFields(payload);
  await assertClientExists(normalized.clientId);
  return PropertyModel.create({ ...normalized, createdBy });
}

async function updateProperty(id, payload) {
  const normalized = normalizeOptionalFields(payload);
  await assertClientExists(normalized.clientId);
  const fields = {};
  for (const [key, column] of Object.entries(ALLOWED_UPDATE_FIELDS)) {
    if (normalized[key] !== undefined) fields[column] = normalized[key];
  }
  return PropertyModel.update(id, fields);
}

module.exports = {
  listProperties,
  listAllForExport,
  getCounts,
  createProperty,
  updateProperty,
  getProperty: PropertyModel.findById,
  deleteProperty: PropertyModel.remove,
};
