import type { BordereauCriteres, RefName } from "@/lib/api";

/**
 * Clés de cache TanStack Query, centralisées : une seule définition par ressource,
 * et des préfixes (`all`) pour invalider une famille entière après une mutation.
 */
export const keys = {
  ref: {
    all: ["ref"] as const,
    liste: (name: RefName) => ["ref", name] as const,
  },
  stock: {
    all: ["stock"] as const,
    niveaux: ["stock"] as const,
  },
  bordereaux: {
    all: ["bordereaux"] as const,
    recherche: (c: BordereauCriteres) => ["bordereaux", c] as const,
    reedition: (c: BordereauCriteres) => ["bordereaux-reedition", c] as const,
    impression: (id: string) => ["bordereau-print", id] as const,
    source: ["bordereau-src"] as const,
    sourceDe: (id: string, type: string) => ["bordereau-src", id, type] as const,
  },
  inventaires: {
    all: ["inventaires"] as const,
    detailAll: ["inventaire"] as const,
    detail: (numero?: number) => ["inventaire", numero] as const,
  },
};
