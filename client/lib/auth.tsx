"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ApiError, me, setToken, getToken, type User } from "./api";

interface AuthState {
  user: User | null;
  loading: boolean;
  signIn: (token: string, user: User) => void;
  signOut: () => void;
  setUser: (u: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore the session from the stored token. Only a 401 (invalid/expired/deleted user)
  // drops the token; a network error or aborted request must not log the user out.
  useEffect(() => {
    if (!getToken()) {
      Promise.resolve().then(() => setLoading(false));
      return;
    }
    me()
      .then((r) => setUser(r.user))
      .catch((e) => { if (e instanceof ApiError && e.status === 401) setToken(null); })
      .finally(() => setLoading(false));
  }, []);

  const signIn = useCallback((token: string, u: User) => { setToken(token); setUser(u); }, []);
  const signOut = useCallback(() => { setToken(null); setUser(null); }, []);

  return <AuthContext.Provider value={{ user, loading, signIn, signOut, setUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
