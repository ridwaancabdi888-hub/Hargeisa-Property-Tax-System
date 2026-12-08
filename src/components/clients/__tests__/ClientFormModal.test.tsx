import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import ClientFormModal from "../ClientFormModal";

describe("ClientFormModal", () => {
  test("blocks values longer than the database columns allow", async () => {
    const onSubmit = vi.fn();
    render(<ClientFormModal onSubmit={onSubmit} onClose={vi.fn()} />);

    await userEvent.click(screen.getByLabelText("Full Name"));
    await userEvent.paste("N".repeat(151));
    await userEvent.click(screen.getByLabelText("Phone"));
    await userEvent.paste("1".repeat(31));
    await userEvent.click(screen.getByLabelText("Email"));
    await userEvent.paste(`${"a".repeat(60)}@${"b".repeat(60)}.${"c".repeat(40)}.com`);
    await userEvent.click(screen.getByLabelText("Address"));
    await userEvent.paste("A".repeat(256));
    await userEvent.click(screen.getByRole("button", { name: "Create Client" }));

    expect(screen.getByText("Full name must be at most 150 characters")).toBeInTheDocument();
    expect(screen.getByText("Phone must be at most 30 characters")).toBeInTheDocument();
    expect(screen.getByText("Email must be at most 150 characters")).toBeInTheDocument();
    expect(screen.getByText("Address must be at most 255 characters")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("submits values at the limits", async () => {
    const onSubmit = vi.fn().mockResolvedValue({ id: 1 });
    const onClose = vi.fn();
    render(<ClientFormModal onSubmit={onSubmit} onClose={onClose} />);

    await userEvent.click(screen.getByLabelText("Full Name"));
    await userEvent.paste("N".repeat(150));
    await userEvent.type(screen.getByLabelText("Email"), "owner@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Create Client" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].fullName).toHaveLength(150);
  });
});
