"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { can as canRole, type Action } from "@/domain/rules";
import { onNonAuthentifie } from "@/lib/api/client";
import { authService } from "./service";
import { useAuthStore } from "./store";

/** Lit la session au démarrage et réagit à une session expirée (401 du backend). */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const setSession = useAuthStore((s) => s.setSession);
  useEffect(() => {
    let actif = true;
    authService.me().then((u) => actif && setSession(u), () => actif && setSession(null));
    onNonAuthentifie(() => setSession(null));
    return () => { actif = false; onNonAuthentifie(null); };
  }, [setSession]);
  return children;
}

export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const ready = useAuthStore((s) => s.ready);
  const setSession = useAuthStore((s) => s.setSession);
  const qc = useQueryClient();

  return {
    user,
    ready,
    async login(login: string, motDePasse: string) { setSession(await authService.login(login, motDePasse)); },
    async logout() {
      try { await authService.logout(); } finally { qc.clear(); setSession(null); }
    },
    can: (action: Action) => (user ? canRole(user.role, action) : false),
  };
}
