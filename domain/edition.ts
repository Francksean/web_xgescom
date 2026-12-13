import { ecartLigne, sumEtats } from "./rules";
import type { InventaireLigne } from "./types";

export interface EditionCriteres {
  tri: "article" | "designation" | "ecart";
  quantite: "tous" | "nul" | "non_nul"; // quantité théorique
  saisie: "toutes" | "saisies" | "non_saisies";
  ecart: "tous" | "avec" | "sans" | "negatif" | "positif";
}

export const EDITION_DEFAUT: EditionCriteres = { tri: "article", quantite: "tous", saisie: "toutes", ecart: "tous" };

/** Filtre et trie les lignes de l'édition des relevés selon les critères de l'écran. */
export function filtrerEdition(lignes: InventaireLigne[], c: EditionCriteres): InventaireLigne[] {
  const out = lignes.filter((l) => {
    const theo = sumEtats(l.theorique);
    const e = ecartLigne(l);
    return (
      (c.quantite === "tous" || (c.quantite === "nul" ? theo === 0 : theo !== 0)) &&
      (c.saisie === "toutes" || (c.saisie === "saisies" ? !!l.comptee : !l.comptee)) &&
      (c.ecart === "tous" ||
        (c.ecart === "avec" && e !== 0) || (c.ecart === "sans" && e === 0) ||
        (c.ecart === "negatif" && e < 0) || (c.ecart === "positif" && e > 0))
    );
  });
  return out.sort((a, b) =>
    c.tri === "designation" ? a.designation.localeCompare(b.designation, "fr")
      : c.tri === "ecart" ? Math.abs(ecartLigne(b)) - Math.abs(ecartLigne(a))
      : a.article.localeCompare(b.article));
}
