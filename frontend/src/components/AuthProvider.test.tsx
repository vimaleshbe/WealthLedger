import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_UNAUTHORIZED_EVENT } from "../api/client";
import { AuthProvider, useAuth } from "./AuthProvider";

const {
  fetchStatusMock,
  fetchSessionMock,
  loginMock,
  setupMock,
  logoutMock,
} = vi.hoisted(() => ({
  fetchStatusMock: vi.fn(),
  fetchSessionMock: vi.fn(),
  loginMock: vi.fn(),
  setupMock: vi.fn(),
  logoutMock: vi.fn(),
}));

vi.mock("../api/auth", () => ({
  fetchStatus: fetchStatusMock,
  fetchSession: fetchSessionMock,
  login: loginMock,
  setup: setupMock,
  logout: logoutMock,
}));

const SESSION = {
  username: "admin",
  csrf_token: "csrf-token",
  expires_at: "2030-01-01T00:00:00Z",
};

const NO_SETUP = { setup_required: false, needs_owner: false };
const SETUP_NEEDED = { setup_required: true, needs_owner: true };

function AuthProbe() {
  const {
    user,
    loading,
    sessionExpired,
    setupRequired,
    needsOwner,
    signIn,
    setup,
    signOut,
  } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="user">{user?.username ?? "none"}</span>
      <span data-testid="expired">{String(sessionExpired)}</span>
      <span data-testid="setup-required">{String(setupRequired)}</span>
      <span data-testid="needs-owner">{String(needsOwner)}</span>
      <button onClick={() => void signIn("admin", "test-password-123")}>login</button>
      <button onClick={() => void setup("admin", "test-password-123", "Owner")}>
        setup
      </button>
      <button onClick={() => void signOut()}>logout</button>
    </div>
  );
}

function renderAuthProvider() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

describe("AuthProvider", () => {
  beforeEach(() => {
    fetchStatusMock.mockReset();
    fetchSessionMock.mockReset();
    loginMock.mockReset();
    setupMock.mockReset();
    logoutMock.mockReset();
    fetchStatusMock.mockResolvedValue(NO_SETUP);
  });

  it("loads the current session on mount", async () => {
    fetchSessionMock.mockResolvedValue(SESSION);
    renderAuthProvider();

    expect(screen.getByTestId("loading")).toHaveTextContent("true");
    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("admin");
    });
    expect(screen.getByTestId("loading")).toHaveTextContent("false");
  });

  it("falls back to signed out when there is no session", async () => {
    fetchSessionMock.mockRejectedValue(new Error("401"));
    renderAuthProvider();

    await waitFor(() => {
      expect(screen.getByTestId("loading")).toHaveTextContent("false");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("none");
  });

  it("shows setup when no account exists and skips session lookup", async () => {
    fetchStatusMock.mockResolvedValue(SETUP_NEEDED);
    renderAuthProvider();

    await waitFor(() => {
      expect(screen.getByTestId("setup-required")).toHaveTextContent("true");
    });
    expect(screen.getByTestId("needs-owner")).toHaveTextContent("true");
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(fetchSessionMock).not.toHaveBeenCalled();
  });

  it("creates the account and exposes the session", async () => {
    fetchStatusMock.mockResolvedValue(SETUP_NEEDED);
    setupMock.mockResolvedValue(SESSION);
    const user = userEvent.setup();
    renderAuthProvider();

    await waitFor(() => {
      expect(screen.getByTestId("loading")).toHaveTextContent("false");
    });
    await user.click(screen.getByRole("button", { name: "setup" }));

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("admin");
    });
    expect(screen.getByTestId("setup-required")).toHaveTextContent("false");
    expect(setupMock).toHaveBeenCalledWith(
      "admin",
      "test-password-123",
      "Owner",
    );
  });

  it("signs in and exposes the session", async () => {
    fetchSessionMock.mockRejectedValue(new Error("401"));
    loginMock.mockResolvedValue(SESSION);
    const user = userEvent.setup();
    renderAuthProvider();

    await waitFor(() => {
      expect(screen.getByTestId("loading")).toHaveTextContent("false");
    });
    await user.click(screen.getByRole("button", { name: "login" }));

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("admin");
    });
    expect(loginMock).toHaveBeenCalledWith("admin", "test-password-123");
  });

  it("clears the session and query cache on unauthorized responses", async () => {
    fetchSessionMock.mockResolvedValue(SESSION);
    const { queryClient } = renderAuthProvider();
    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("admin");
    });
    queryClient.setQueryData(["private"], { value: 1 });

    act(() => {
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
    });

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("none");
    });
    expect(screen.getByTestId("expired")).toHaveTextContent("true");
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it("signs out locally even if the server call fails", async () => {
    fetchSessionMock.mockResolvedValue(SESSION);
    logoutMock.mockRejectedValue(new Error("network down"));
    const user = userEvent.setup();
    renderAuthProvider();
    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("admin");
    });

    await user.click(screen.getByRole("button", { name: "logout" }));

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("none");
    });
    expect(logoutMock).toHaveBeenCalled();
  });
});
