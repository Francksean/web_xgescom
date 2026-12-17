import type { Utilisateur } from "@/domain/types";
import { api } from "@/lib/api";

const COOKIE = "xg_session";

/** Avec le mock, c'est le client qui pose le cookie lu par proxy.ts ; le vrai backend le fait via Set-Cookie. */
const cookieClient = !process.env.NEXT_PUBLIC_API_URL;

export const authService = {
  /** Session en cours (null si aucune). */
  me: (): Promise<Utilisateur | null> => api.auth.me(),

  async login(login: string, motDePasse: string): Promise<Utilisateur> {
    const u = await api.auth.login(login.trim(), motDePasse);
    if (cookieClient) document.cookie = `${COOKIE}=${u.login}; path=/; SameSite=Lax`;
    return u;
  },

  async logout(): Promise<void> {
    try { await api.auth.logout(); } finally { authService.effacerCookie(); }
  },

  /** Retire le cookie de session côté client (sinon proxy.ts renverrait /login vers / en boucle). */
  effacerCookie() { document.cookie = `${COOKIE}=; path=/; max-age=0`; },
};
