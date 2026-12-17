import { create } from "zustand";
import type { Utilisateur } from "@/domain/types";

/** Session de l'utilisateur connecté. `ready` : la session a été lue au moins une fois. */
interface AuthStore {
  user: Utilisateur | null;
  ready: boolean;
  setSession(user: Utilisateur | null): void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  ready: false,
  setSession: (user) => set({ user, ready: true }),
}));
