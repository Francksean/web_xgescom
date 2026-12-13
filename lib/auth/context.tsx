"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { can as canRole, type Action } from "@/domain/rules";
import type { Utilisateur } from "@/domain/types";
import { api } from "@/lib/api";

const COOKIE = "xg_session";

interface AuthState {
  user: Utilisateur | null;
  ready: boolean;
  login(login: string, mdp: string): Promise<void>;
  logout(): Promise<void>;
  can(action: Action): boolean;
}
const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Utilisateur | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    api.auth.me().then((u) => { setUser(u); setReady(true); });
  }, []);

  const login = useCallback(async (l: string, m: string) => {
    const u = await api.auth.login(l, m);
    // Avec le mock, c'est le client qui pose le cookie lu par proxy.ts ; le vrai backend le fait via Set-Cookie.
    if (!process.env.NEXT_PUBLIC_API_URL) document.cookie = `${COOKIE}=${u.login}; path=/; SameSite=Lax`;
    setUser(u);
  }, []);

  const logout = useCallback(async () => {
    await api.auth.logout();
    document.cookie = `${COOKIE}=; path=/; max-age=0`;
    qc.clear();
    setUser(null);
  }, [qc]);

  const value = useMemo<AuthState>(
    () => ({ user, ready, login, logout, can: (a) => (user ? canRole(user.role, a) : false) }),
    [user, ready, login, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  return c;
}
