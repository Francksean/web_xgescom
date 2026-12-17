import type { TypeBordereau } from "./types";

/** Valeurs proposées dans les listes déroulantes. À ajuster avec le métier. */
export const TYPES_DOC = ["BRD. STOCK", "BRD. VENTE", "BRD. ACHAT"] as const;
export const MASQUES_EDITION = ["BORD. A4 (QTE)", "BORD. A4 (QTE+PU)", "BORD. A4 (MONTANT)"] as const;
export const OPTIONS_SAISIE = [
  { code: "QTE", label: "Quantité" }, { code: "QTE_PU", label: "Qté + Pu" }, { code: "MONTANT", label: "Montant" },
] as const;

export type TypeComplet = Required<TypeBordereau>;

/** Complète un type enregistré avant l'ajout des options (ou créé à la main) avec les valeurs par défaut. */
export function completer(t: Partial<TypeBordereau> & Pick<TypeBordereau, "code" | "libelle">): TypeComplet {
  const sens = t.sens ?? -1;
  return {
    code: t.code, libelle: t.libelle, sens,
    puEditable: t.puEditable ?? false,
    depotDestinataire: t.depotDestinataire ?? false,
    numeroMarche: t.numeroMarche ?? false,
    cleSaisie: t.cleSaisie ?? `BRD_${t.code}`, cleModif: t.cleModif ?? `BRD_${t.code}M`,
    cleSuppr: t.cleSuppr ?? `BRD_${t.code}M`, cleReedition: t.cleReedition ?? `BRD_${t.code}`,
    priseEnCompte: t.priseEnCompte ?? "SAISIE", typeDoc: t.typeDoc ?? TYPES_DOC[0],
    compteurBordereau: t.compteurBordereau ?? "AUTO", compteur: t.compteur ?? t.code,
    compteurDocument: t.compteurDocument ?? "MANUEL", masqueEdition: t.masqueEdition ?? MASQUES_EDITION[0],
    saisieAutorisee: t.saisieAutorisee ?? true, saisieTiers: t.saisieTiers ?? false,
    optionSaisie: t.optionSaisie ?? (t.puEditable ? "QTE_PU" : "QTE"),
    majQteCde: t.majQteCde ?? false, majReserve: t.majReserve ?? false, majPret: t.majPret ?? false,
    majStatut: t.majStatut ?? false, signeStatut: t.signeStatut ?? "+",
    tarifSaisie: t.tarifSaisie ?? "TOUS", tarifSource: t.tarifSource ?? "FICHE_TIERS", aComptabiliser: t.aComptabiliser ?? false,
    toutesNaturesTiers: t.toutesNaturesTiers ?? true, naturesTiers: t.naturesTiers ?? [],
    toutesNaturesArticles: t.toutesNaturesArticles ?? true, naturesArticles: t.naturesArticles ?? [],
  };
}

export const typeVide = (): TypeComplet => completer({ code: "", libelle: "", sens: -1 });

/** Les trois réglages qui pilotent le comportement des bordereaux se déduisent des cases de l'écran. */
export function versEnregistrement(t: TypeComplet): TypeComplet {
  return { ...t, puEditable: t.optionSaisie !== "QTE" };
}

export function validerType(t: TypeComplet, autres: TypeBordereau[], creation: boolean): string[] {
  const e: string[] = [];
  if (!t.code.trim()) e.push("Le code du type est obligatoire.");
  else if (/\s/.test(t.code)) e.push("Le code ne doit pas contenir d'espace.");
  else if (creation && autres.some((x) => x.code === t.code)) e.push(`Le code ${t.code} existe déjà.`);
  if (!t.libelle.trim()) e.push("Le libellé est obligatoire.");
  if (t.compteurBordereau === "AUTO" && !t.compteur.trim()) e.push("Le compteur est obligatoire quand le n° de bordereau est automatique.");
  if (t.depotDestinataire && t.sens !== -1) e.push("Un transfert est une sortie du dépôt émetteur : activez la mise à jour du stock en sortie.");
  if (!t.toutesNaturesArticles && !t.naturesArticles.length) e.push("Choisissez au moins une nature d'articles, ou cochez « Toutes ».");
  if (!t.toutesNaturesTiers && !t.naturesTiers.length) e.push("Choisissez au moins une nature de tiers, ou cochez « Toutes ».");
  return e;
}
