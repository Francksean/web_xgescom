import { call, qs } from "./client";
import type { Utilisateur } from "@/domain/types";
import { ApiError } from "./errors";
import type { Api } from "./types";

/**
 * Adaptateur HTTP vers le backend (NEXT_PUBLIC_API_URL). Les routes sont décrites dans docs/api-contract.md.
 * Le transport (délai, erreurs typées, 401) est dans ./client.
 */
export const httpApi: Api = {
  auth: {
    login: (login, motDePasse) => call("POST", "/auth/login", { login, motDePasse }),
    logout: () => call("POST", "/auth/logout"),
    // Pas de session : 401 → null (et non une erreur), l'écran de connexion prend le relais.
    me: () => call<Utilisateur | null>("GET", "/auth/me").catch((e) => {
      if (e instanceof ApiError && e.nonAuthentifie) return null;
      throw e;
    }),
  },
  referentiels: {
    list: (name) => call("GET", `/referentiels/${name}`),
    save: (name, items) => call("PUT", `/referentiels/${name}`, items),
  },
  stock: { niveaux: (f) => call("GET", `/stock/niveaux${qs(f)}`) },
  bordereaux: {
    search: (c) => call("GET", `/bordereaux${qs(c)}`),
    get: (id) => call("GET", `/bordereaux/${id}`),
    save: (b) => (b.id ? call("PUT", `/bordereaux/${b.id}`, b) : call("POST", "/bordereaux", b)),
    annuler: (id) => call("POST", `/bordereaux/${id}/annuler`),
    cloturer: (id) => call("POST", `/bordereaux/${id}/cloturer`),
    dupliquer: (id) => call("POST", `/bordereaux/${id}/dupliquer`),
    transformer: (id, type) => call("POST", `/bordereaux/${id}/transformer`, { type }),
  },
  inventaires: {
    list: (f) => call("GET", `/inventaires${qs(f)}`),
    get: (n) => call("GET", `/inventaires/${n}`),
    preparer: (c) => call("POST", "/inventaires/preparation", c),
    saisirReleves: (n, r) => call("POST", `/inventaires/${n}/releves`, r),
    majFichier: (n, o) => call("POST", `/inventaires/${n}/mise-a-jour`, o),
    valider: (n) => call("POST", `/inventaires/${n}/validation`),
    epurer: (n) => call("DELETE", `/inventaires/${n}`),
    express: (d) => call("POST", "/inventaires/express", d),
    annulerExpress: (n) => call("DELETE", `/inventaires/express/${n}`),
  },
};
