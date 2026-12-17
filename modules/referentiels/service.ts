import { api, type RefName, type Referentiels } from "@/lib/api";

export const referentielsService = {
  liste: <K extends RefName>(name: K): Promise<Referentiels[K]> => api.referentiels.list(name),

  /** Enregistre la liste complète d'un référentiel (le backend la remplace). */
  enregistrer: <K extends RefName>(name: K, items: Referentiels[K]): Promise<void> => api.referentiels.save(name, items),

  /** Nombre de bordereaux qui utilisent un type : bloque sa suppression s'il est > 0. */
  async usagesTypeBordereau(code: string): Promise<number> {
    return (await api.bordereaux.search({ type: code })).length;
  },
};
