import type { Api } from "./types";

/**
 * Adaptateur HTTP vers le futur backend. Les routes correspondent à docs/api-contract.md.
 * Les erreurs métier sont attendues sous la forme { message: string } avec un statut 4xx.
 */
const base = () => process.env.NEXT_PUBLIC_API_URL ?? "";

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${base()}${path}`, {
    method,
    credentials: "include",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Erreur ${res.status}`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

const qs = (o?: object) => {
  const p = new URLSearchParams();
  Object.entries(o ?? {}).forEach(([k, v]) => v != null && v !== "" && p.set(k, String(v)));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const httpApi: Api = {
  auth: {
    login: (login, motDePasse) => call("POST", "/auth/login", { login, motDePasse }),
    logout: () => call("POST", "/auth/logout"),
    me: () => call("GET", "/auth/me"),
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
