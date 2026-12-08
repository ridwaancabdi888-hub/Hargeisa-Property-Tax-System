jest.mock("../../src/models/PropertyModel", () => ({
  create: jest.fn(async (payload) => ({ id: 1, ...payload })),
  update: jest.fn(async (id, fields) => ({ id, ...fields })),
}));
jest.mock("../../src/models/ClientModel", () => ({
  findById: jest.fn(),
}));
// The models import the shared pool; replace it so no DB connection is needed.
jest.mock("../../src/config/db", () => ({ query: jest.fn() }));

const PropertyModel = require("../../src/models/PropertyModel");
const ClientModel = require("../../src/models/ClientModel");
const { createProperty, updateProperty } = require("../../src/services/propertyService");

const base = { title: "Villa", description: "x", price: 100, location: "Hargeisa", type: "sale" };

beforeEach(() => {
  jest.clearAllMocks();
  ClientModel.findById.mockImplementation(async (id) => (Number(id) === 7 ? { id: 7 } : null));
});

describe("propertyService.createProperty", () => {
  test("stores blank optional fields as NULL instead of passing '' to MySQL", async () => {
    await createProperty({ ...base, latitude: "", longitude: "", clientId: "" }, 3);
    expect(PropertyModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ latitude: null, longitude: null, clientId: null, createdBy: 3 })
    );
    expect(ClientModel.findById).not.toHaveBeenCalled();
  });

  test("keeps a zero coordinate (falsy but valid)", async () => {
    await createProperty({ ...base, latitude: 0, longitude: 0 }, 3);
    expect(PropertyModel.create).toHaveBeenCalledWith(expect.objectContaining({ latitude: 0, longitude: 0 }));
  });

  test("links an existing client", async () => {
    await createProperty({ ...base, clientId: 7 }, 3);
    expect(ClientModel.findById).toHaveBeenCalledWith(7);
    expect(PropertyModel.create).toHaveBeenCalledWith(expect.objectContaining({ clientId: 7 }));
  });

  test("rejects a client that does not exist with a 400 and writes nothing", async () => {
    await expect(createProperty({ ...base, clientId: 99 }, 3)).rejects.toMatchObject({
      status: 400,
      message: expect.stringMatching(/client no longer exists/),
    });
    expect(PropertyModel.create).not.toHaveBeenCalled();
  });

  test("does not mutate the caller's payload", async () => {
    const payload = { ...base, clientId: "" };
    await createProperty(payload, 3);
    expect(payload.clientId).toBe("");
  });
});

describe("propertyService.updateProperty", () => {
  test("clears the client and coordinates when they are sent blank", async () => {
    await updateProperty(5, { ...base, latitude: "", longitude: "", clientId: "" });
    expect(PropertyModel.update).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ latitude: null, longitude: null, client_id: null })
    );
  });

  test("rejects a deleted client with a 400 and leaves the property unchanged", async () => {
    await expect(updateProperty(5, { ...base, clientId: 42 })).rejects.toMatchObject({ status: 400 });
    expect(PropertyModel.update).not.toHaveBeenCalled();
  });

  test("leaves fields that were not sent untouched", async () => {
    await updateProperty(5, { title: "New title" });
    expect(PropertyModel.update).toHaveBeenCalledWith(5, { title: "New title" });
    expect(ClientModel.findById).not.toHaveBeenCalled();
  });
});
