import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  fetchSession,
  fetchStatus,
  login as apiLogin,
  logout as apiLogout,
  setup as apiSetup,
} from "../api/auth";
import type { AuthSession } from "../api/auth";
import { AUTH_UNAUTHORIZED_EVENT } from "../api/client";

interface AuthContextValue {
  user: AuthSession | null;
  loading: boolean;
  sessionExpired: boolean;
  setupRequired: boolean;
  needsOwner: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  setup: (
    username: string,
    password: string,
    ownerName?: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [needsOwner, setNeedsOwner] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const status = await fetchStatus();
        if (!active) return;
        setSetupRequired(status.setup_required);
        setNeedsOwner(status.needs_owner);
        if (status.setup_required) {
          setUser(null);
          return;
        }
        try {
          const session = await fetchSession();
          if (active) setUser(session);
        } catch {
          if (active) setUser(null);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setSessionExpired(true);
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () =>
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [queryClient]);

  const signIn = useCallback(
    async (username: string, password: string) => {
      const session = await apiLogin(username, password);
      queryClient.clear();
      setSessionExpired(false);
      setSetupRequired(false);
      setUser(session);
    },
    [queryClient],
  );

  const setup = useCallback(
    async (username: string, password: string, ownerName?: string) => {
      const session = await apiSetup(username, password, ownerName);
      queryClient.clear();
      setSessionExpired(false);
      setSetupRequired(false);
      setUser(session);
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      // The UI must still sign out locally if the server is unreachable.
    } finally {
      queryClient.clear();
      setSessionExpired(false);
      setUser(null);
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({
      user,
      loading,
      sessionExpired,
      setupRequired,
      needsOwner,
      signIn,
      setup,
      signOut,
    }),
    [
      user,
      loading,
      sessionExpired,
      setupRequired,
      needsOwner,
      signIn,
      setup,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
