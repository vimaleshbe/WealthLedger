import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Setup from "./Setup";

const { setupMock, authState } = vi.hoisted(() => ({
  setupMock: vi.fn(),
  authState: { needsOwner: true },
}));

vi.mock("../components/AuthProvider", () => ({
  useAuth: () => ({
    setup: setupMock,
    needsOwner: authState.needsOwner,
  }),
}));

async function fillForm(confirmPassword = "strong-password-123") {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Username"), "owner");
  await user.type(screen.getByLabelText(/^Password$/), "strong-password-123");
  await user.type(
    screen.getByLabelText("Confirm password"),
    confirmPassword,
  );
  await user.type(screen.getByLabelText("Owner name"), "Vimal");
  return user;
}

describe("Setup", () => {
  beforeEach(() => {
    setupMock.mockReset();
    authState.needsOwner = true;
  });

  it("creates the account with the entered values", async () => {
    setupMock.mockResolvedValue(undefined);
    render(<Setup />);

    const user = await fillForm();
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(setupMock).toHaveBeenCalledWith(
      "owner",
      "strong-password-123",
      "Vimal",
    );
  });

  it("rejects mismatched passwords before calling the server", async () => {
    render(<Setup />);

    const user = await fillForm("different-password");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Passwords do not match.",
    );
    expect(setupMock).not.toHaveBeenCalled();
  });

  it("hides the owner field when owners already exist", () => {
    authState.needsOwner = false;
    render(<Setup />);

    expect(screen.queryByLabelText("Owner name")).not.toBeInTheDocument();
  });
});
