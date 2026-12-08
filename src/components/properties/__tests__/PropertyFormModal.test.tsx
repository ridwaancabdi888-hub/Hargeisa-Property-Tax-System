import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import PropertyFormModal from "../PropertyFormModal";
import { ApiError } from "../../../lib/api";
import type { PropertyDetail, PropertyListing } from "../../../types/property";

vi.mock("../../../lib/propertyImagesApi", () => ({
  uploadPropertyImages: vi.fn(),
  deletePropertyImage: vi.fn(),
}));

vi.mock("../../../lib/clientsApi", () => ({
  listClients: vi.fn().mockResolvedValue({ data: [], meta: { total: 0, totalPages: 1, currentPage: 1, limit: 100 } }),
}));

const sampleProperty: PropertyListing = {
  id: 1,
  title: "Sunset Villa",
  description: "A lovely villa",
  price: 250000,
  location: "Jigjiga Yar",
  latitude: null,
  longitude: null,
  clientId: null,
  clientName: null,
  clientPhone: null,
  clientEmail: null,
  coverImageUrl: null,
  type: "sale",
  status: "available",
  createdBy: 1,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};

describe("PropertyFormModal", () => {
  test("exposes an accessible dialog and closes it with Escape", async () => {
    const onClose = vi.fn();
    render(<PropertyFormModal onSubmit={vi.fn()} onClose={onClose} />);

    expect(screen.getByRole("dialog", { name: "Add Property" })).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("keeps keyboard focus inside the dialog", async () => {
    render(<PropertyFormModal onSubmit={vi.fn()} onClose={vi.fn()} />);

    const closeButton = screen.getByRole("button", { name: "Close" });
    closeButton.focus();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");

    expect(screen.getByRole("button", { name: "Create Property" })).toHaveFocus();
  });

  test("releases staged image previews when the form closes", async () => {
    const createObjectURL = vi.fn(() => "blob:property-preview");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeObjectURL });
    const user = userEvent.setup();
    const { unmount } = render(<PropertyFormModal onSubmit={vi.fn()} onClose={vi.fn()} />);

    const image = new File(["image"], "property.png", { type: "image/png" });
    await user.upload(screen.getByLabelText("Property image files"), image);
    expect(createObjectURL).toHaveBeenCalledWith(image);

    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:property-preview");
  });

  test("shows validation errors and does not call onSubmit when fields are invalid", async () => {
    const onSubmit = vi.fn();
    render(<PropertyFormModal onSubmit={onSubmit} onClose={vi.fn()} />);

    await userEvent.click(screen.getByRole("button", { name: "Create Property" }));

    expect(await screen.findByText("Title must be at least 3 characters")).toBeInTheDocument();
    expect(screen.getByText("Description is required")).toBeInTheDocument();
    expect(screen.getByText("Location is required")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("blocks values longer or larger than the database can store", async () => {
    const onSubmit = vi.fn();
    render(<PropertyFormModal onSubmit={onSubmit} onClose={vi.fn()} />);

    // userEvent.paste inserts the whole string at once (typing 151 keys is slow).
    await userEvent.click(screen.getByLabelText("Title"));
    await userEvent.paste("T".repeat(151));
    await userEvent.type(screen.getByLabelText("Description"), "Nice place");
    await userEvent.type(screen.getByLabelText("Price ($)"), "10000000000");
    await userEvent.click(screen.getByLabelText("Location"));
    await userEvent.paste("L".repeat(151));
    await userEvent.click(screen.getByRole("button", { name: "Create Property" }));

    expect(screen.getByText("Title must be at most 150 characters")).toBeInTheDocument();
    expect(screen.getByText("Location must be at most 150 characters")).toBeInTheDocument();
    expect(screen.getByText("Price must be at most 9,999,999,999.99")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("submits valid values and closes the modal", async () => {
    const onSubmit = vi.fn().mockResolvedValue(sampleProperty);
    const onClose = vi.fn();
    render(<PropertyFormModal onSubmit={onSubmit} onClose={onClose} />);

    await userEvent.type(screen.getByLabelText("Title"), "New Villa");
    await userEvent.type(screen.getByLabelText("Description"), "Nice place");
    await userEvent.type(screen.getByLabelText("Price ($)"), "1000");
    await userEvent.type(screen.getByLabelText("Location"), "Hargeisa");
    await userEvent.click(screen.getByRole("button", { name: "Create Property" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ title: "New Villa", description: "Nice place", price: "1000", location: "Hargeisa" })
    );
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  test("shows the server error message when onSubmit rejects with an ApiError", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new ApiError("Email is already in use", 409));
    render(<PropertyFormModal onSubmit={onSubmit} onClose={vi.fn()} />);

    await userEvent.type(screen.getByLabelText("Title"), "New Villa");
    await userEvent.type(screen.getByLabelText("Description"), "Nice place");
    await userEvent.type(screen.getByLabelText("Price ($)"), "1000");
    await userEvent.type(screen.getByLabelText("Location"), "Hargeisa");
    await userEvent.click(screen.getByRole("button", { name: "Create Property" }));

    expect(await screen.findByText("Email is already in use")).toBeInTheDocument();
  });

  test("pre-fills the form when editing an existing property", () => {
    const property: PropertyDetail = { ...sampleProperty, images: [] };
    render(<PropertyFormModal property={property} onSubmit={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByDisplayValue("Sunset Villa")).toBeInTheDocument();
    expect(screen.getByDisplayValue("250000")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save Changes" })).toBeInTheDocument();
  });
});
