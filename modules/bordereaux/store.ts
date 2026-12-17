import { create } from "zustand";
import type { BordereauCriteres } from "@/lib/api";

/** Saisie du formulaire de recherche + critères appliqués, conservés quand on ouvre un bordereau puis qu'on revient à la liste. */
export interface Recherche { form: Record<string, string>; criteres: BordereauCriteres }
const VIDE: Recherche = { form: {}, criteres: {} };

interface BordereauxStore {
  /** Une recherche par écran (clé = "tous" ou le type imposé, ex. "CI" pour Conso interne). */
  recherches: Record<string, Recherche>;
  setForm(scope: string, form: Record<string, string>): void;
  appliquer(scope: string, criteres: BordereauCriteres): void;
  reinitialiser(scope: string): void;
}

export const useBordereauxStore = create<BordereauxStore>((set) => ({
  recherches: {},
  setForm: (scope, form) => set((s) => ({ recherches: { ...s.recherches, [scope]: { ...(s.recherches[scope] ?? VIDE), form } } })),
  appliquer: (scope, criteres) => set((s) => ({ recherches: { ...s.recherches, [scope]: { ...(s.recherches[scope] ?? VIDE), criteres } } })),
  reinitialiser: (scope) => set((s) => ({ recherches: { ...s.recherches, [scope]: VIDE } })),
}));

/** Sélecteur stable : une référence constante tant qu'aucune recherche n'est enregistrée pour l'écran. */
export const selectRecherche = (scope: string) => (s: BordereauxStore): Recherche => s.recherches[scope] ?? VIDE;
