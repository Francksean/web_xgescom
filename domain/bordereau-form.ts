import { montantLigne, puApplicable } from "./rules";
import type { Article, BordereauLigne, TypeBordereau } from "./types";

/** Ligne de grille : ligne de bordereau + montant dérivé (non persisté). */
export type Ligne = BordereauLigne & { montant: number };

export const ligneVide = (depot: string): Ligne => ({
  article: "", designation: "", depot, etat: "STOCK", quantite: NaN, unite: "", coef: 1, pu: 0, montant: 0,
});

/** Recalcule PU et montant ; si l'article change, reprend désignation, unité et prix de revient. */
export function recalculer(l: Ligne, type: TypeBordereau | undefined, article: Article | undefined, articleChange = false): Ligne {
  let next = { ...l };
  if (article && articleChange) {
    next = { ...next, designation: article.designation, unite: article.unite === "U" ? "PCS" : article.unite, coef: 1 };
    if (!type?.puEditable) next.pu = article.prixRevient;
    else if (!next.pu) next.pu = article.prixRevient; // proposition par défaut, modifiable
  }
  if (type && article && !type.puEditable) next.pu = puApplicable(type, next.pu, article.prixRevient * (next.coef ?? 1));
  const q = Number.isFinite(next.quantite) ? next.quantite : 0;
  next.montant = montantLigne({ quantite: q, pu: Number.isFinite(next.pu) ? next.pu : 0 });
  return next;
}

export interface EnteteForm {
  type: string; depot: string; etablissement: string; date: string;
  depotDest?: string; numeroMarche?: string; commentaire?: string;
}

/** Étape « Informations » : contrôles de l'en-tête. */
export function validerEntete(e: EnteteForm, type: TypeBordereau | undefined, lignes: Ligne[]): string[] {
  const errs: string[] = [];
  if (!type) errs.push("Type de bordereau obligatoire.");
  if (!e.etablissement) errs.push("Établissement obligatoire.");
  if (!e.depot) errs.push("Dépôt obligatoire.");
  if (!e.date) errs.push("Date obligatoire.");
  if (type?.depotDestinataire) {
    if (!e.depotDest) errs.push("Dépôt destinataire obligatoire.");
    else if (e.depotDest === e.depot && lignes.every((l) => l.depot === e.depot)) errs.push("Le dépôt destinataire doit différer du dépôt source.");
  }
  if (type?.numeroMarche && !e.numeroMarche) errs.push("Numéro de marché obligatoire.");
  if ((e.commentaire ?? "").length > 30) errs.push("Commentaire limité à 30 caractères.");
  return errs;
}

/** Étape « Lignes » : contrôles des lignes saisies. */
export function validerLignes(type: TypeBordereau | undefined, lignes: Ligne[], articles: Article[]): string[] {
  const errs: string[] = [];
  const saisies = lignes.filter((l) => l.article);
  if (!saisies.length) errs.push("Saisissez au moins une ligne.");
  saisies.forEach((l, i) => {
    const n = i + 1;
    const a = articles.find((x) => x.code === l.article);
    if (!a) errs.push(`Ligne ${n} : article « ${l.article} » inconnu.`);
    else if (!a.tenuEnStock) errs.push(`Ligne ${n} : ${a.code} n'est pas tenu en stock.`);
    if (!l.depot) errs.push(`Ligne ${n} : dépôt obligatoire.`);
    if (!Number.isFinite(l.quantite) || l.quantite === 0) errs.push(`Ligne ${n} : quantité obligatoire.`);
    else if (l.quantite < 0 && type?.sens !== 1) errs.push(`Ligne ${n} : quantité négative interdite pour ce type.`);
    if (type?.puEditable && (!Number.isFinite(l.pu) || l.pu < 0)) errs.push(`Ligne ${n} : prix unitaire invalide.`);
  });
  return errs;
}

/** Contrôles de saisie côté client (le backend reste maître). Retourne les messages d'erreur. */
export function validerSaisie(e: EnteteForm, type: TypeBordereau | undefined, lignes: Ligne[], articles: Article[]): string[] {
  return [...validerEntete(e, type, lignes), ...validerLignes(type, lignes, articles)];
}
