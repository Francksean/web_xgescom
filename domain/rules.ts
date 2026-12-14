import {
  ETATS,
  type Bordereau,
  type BordereauLigne,
  type EtatBordereau,
  type Etat,
  type InventaireLigne,
  type Role,
  type StatutInventaire,
  type StockLigne,
  type TypeBordereau,
} from "./types";

// ───────────── Inventaire : calculs ─────────────
export const sumEtats = (q: Record<Etat, number>) =>
  ETATS.reduce((s, e) => s + (q[e] ?? 0), 0);

export const emptyEtats = (): Record<Etat, number> => ({
  STOCK: 0, EXPO: 0, AVARIE: 0, CASSE: 0,
});

/**
 * Écart = quantité comptée − quantité théorique.
 * (Le guide écrit « + » : coquille supposée, à confirmer avec le métier.)
 */
export function ecartLigne(l: InventaireLigne): number {
  if (!l.comptee) return 0;
  return sumEtats(l.comptee) - sumEtats(l.theorique);
}

export const valeurEcartLigne = (l: InventaireLigne) => l.pu * ecartLigne(l);
export const valeurInventaireLigne = (l: InventaireLigne) =>
  l.pu * (l.comptee ? sumEtats(l.comptee) : 0);

export function totauxInventaire(lignes: InventaireLigne[]) {
  return lignes.reduce(
    (t, l) => ({
      valEcart: t.valEcart + valeurEcartLigne(l),
      valInventaire: t.valInventaire + valeurInventaireLigne(l),
    }),
    { valEcart: 0, valInventaire: 0 },
  );
}

/** « Affectation quantités zéro » : met à 0 toutes les lignes non saisies. */
export function affecterZeros(lignes: InventaireLigne[]): InventaireLigne[] {
  return lignes.map((l) => (l.comptee ? l : { ...l, comptee: emptyEtats() }));
}

// ───────────── Bordereaux ─────────────
export const montantLigne = (l: Pick<BordereauLigne, "quantite" | "pu">) =>
  l.quantite * l.pu;

export const totalBordereau = (b: Pick<Bordereau, "lignes">) =>
  b.lignes.reduce((s, l) => s + montantLigne(l), 0);

/** Quantité d'une ligne convertie en pièces (unité de tenue du stock). */
export const quantiteBase = (l: Pick<BordereauLigne, "quantite" | "coef">) => l.quantite * (l.coef ?? 1);

/** PU applicable : saisi si le type l'autorise, sinon prix de revient. */
export const puApplicable = (t: TypeBordereau, saisi: number, prixRevient: number) =>
  t.puEditable ? saisi : prixRevient;

export interface ErreurStock {
  ligne: number;
  article: string;
  disponible: number;
  demande: number;
}

/**
 * Contrôle de stock bloquant : sorties, ou entrée négative.
 * Cumule les lignes d'un même (dépôt, article, état) pour éviter de contourner le contrôle.
 */
export function controleStock(
  type: TypeBordereau,
  lignes: BordereauLigne[],
  stock: StockLigne[],
): ErreurStock[] {
  const cumul = new Map<string, number>();
  const erreurs: ErreurStock[] = [];
  lignes.forEach((l, i) => {
    const mvt = type.sens * quantiteBase(l);
    if (mvt >= 0) return;
    const k = `${l.depot}|${l.article}|${l.etat}`;
    const demande = (cumul.get(k) ?? 0) + -mvt;
    cumul.set(k, demande);
    const s = stock.find((x) => x.depot === l.depot && x.article === l.article);
    const dispo = s ? s.parEtat[l.etat] - (l.etat === "STOCK" ? s.reserve : 0) : 0;
    if (demande > dispo) {
      erreurs.push({ ligne: i, article: l.article, disponible: dispo, demande });
    }
  });
  return erreurs;
}

/** Applique un bordereau au stock (immutable). */
export function appliquerBordereau(
  type: TypeBordereau,
  b: Pick<Bordereau, "lignes" | "depotDest">,
  stock: StockLigne[],
  inverse = false,
): StockLigne[] {
  const out = stock.map((s) => ({ ...s, parEtat: { ...s.parEtat } }));
  const touch = (depot: string, article: string) => {
    let s = out.find((x) => x.depot === depot && x.article === article);
    if (!s) {
      s = { depot, article, parEtat: emptyEtats(), reserve: 0 };
      out.push(s);
    }
    return s;
  };
  const f = inverse ? -1 : 1;
  for (const l of b.lignes) {
    touch(l.depot, l.article).parEtat[l.etat] += f * type.sens * quantiteBase(l);
    // Transfert sortie : l'entrée correspondante dans le dépôt destinataire.
    if (type.depotDestinataire && b.depotDest) {
      touch(b.depotDest, l.article).parEtat[l.etat] += f * quantiteBase(l);
    }
  }
  return out;
}

// ───────────── Machines d'états ─────────────
const TRANSITIONS_BORDEREAU: Record<EtatBordereau, EtatBordereau[]> = {
  SAISIE: ["VALIDE", "ANNULE", "CLOTURE"],
  VALIDE: ["ANNULE", "CLOTURE"],
  ANNULE: [],
  CLOTURE: [], // définitif
};
export const peutTransiterBordereau = (de: EtatBordereau, vers: EtatBordereau) =>
  TRANSITIONS_BORDEREAU[de].includes(vers);
export const bordereauModifiable = (e: EtatBordereau) =>
  e === "SAISIE" || e === "VALIDE";

const TRANSITIONS_INVENTAIRE: Record<StatutInventaire, StatutInventaire[]> = {
  // Validation directe possible quand les quantités comptées ont été initialisées à la préparation.
  PREPARE: ["EN_RELEVE", "MIS_A_JOUR", "VALIDE", "EPURE"],
  EN_RELEVE: ["MIS_A_JOUR", "VALIDE", "EPURE"],
  MIS_A_JOUR: ["EN_RELEVE", "VALIDE", "EPURE"],
  // Annulation de validation (mise à jour fichier) → retour à MIS_A_JOUR.
  VALIDE: ["MIS_A_JOUR", "EPURE"],
  EPURE: [],
};
export const peutTransiterInventaire = (de: StatutInventaire, vers: StatutInventaire) =>
  TRANSITIONS_INVENTAIRE[de].includes(vers);

// ───────────── Habilitations ─────────────
export type Action =
  | "voirTheorique"
  | "saisirReleves"
  | "validerInventaire"
  | "epurer"
  | "cloturerBordereau"
  | "gererReferentiels";

const DROITS: Record<Role, Action[]> = {
  saisisseur: ["saisirReleves"],
  controleur: ["saisirReleves", "voirTheorique"],
  valideur: ["saisirReleves", "voirTheorique", "validerInventaire", "cloturerBordereau"],
  admin: [
    "saisirReleves", "voirTheorique", "validerInventaire",
    "cloturerBordereau", "epurer", "gererReferentiels",
  ],
};
export const can = (role: Role, action: Action) => DROITS[role].includes(action);
