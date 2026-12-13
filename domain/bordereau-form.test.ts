import { describe, expect, it } from "vitest";
import { ligneVide, recalculer, validerSaisie, type Ligne } from "./bordereau-form";
import type { Article, TypeBordereau } from "./types";

const achat: TypeBordereau = { code: "AC", libelle: "Achat", sens: 1, puEditable: true, depotDestinataire: false, numeroMarche: false };
const avarie: TypeBordereau = { ...achat, code: "AV", sens: -1, puEditable: false };
const ts: TypeBordereau = { ...avarie, code: "TS", depotDestinataire: true };
const art: Article = { code: "A1", designation: "Riz", unite: "SAC", famille: "ALI", prixRevient: 3200, tenuEnStock: true };
const entete = { type: "AV", depot: "D01", etablissement: "01", date: "2026-12-13" };
const ligne = (o: Partial<Ligne> = {}): Ligne => recalculer({ ...ligneVide("D01"), article: "A1", quantite: 2, ...o }, avarie, art, true);

describe("recalculer", () => {
  it("reprend désignation, unité et prix de revient à la sélection de l'article", () => {
    const l = recalculer({ ...ligneVide("D01"), article: "A1", quantite: 3 }, avarie, art, true);
    expect([l.designation, l.unite, l.pu, l.montant]).toEqual(["Riz", "SAC", 3200, 9600]);
  });
  it("hors achat, ignore un PU saisi", () => {
    expect(recalculer({ ...ligne(), pu: 1 }, avarie, art).pu).toBe(3200);
  });
  it("achat : conserve le PU saisi", () => {
    expect(recalculer({ ...ligne(), pu: 3000 }, achat, art).montant).toBe(6000);
  });
  it("quantité non saisie : montant nul", () => {
    expect(recalculer(ligneVide("D01"), avarie, undefined).montant).toBe(0);
  });
});

describe("validerSaisie", () => {
  it("accepte un bordereau valide", () => {
    expect(validerSaisie(entete, avarie, [ligne()], [art])).toEqual([]);
  });
  it("exige au moins une ligne et ignore les lignes vides", () => {
    expect(validerSaisie(entete, avarie, [ligneVide("D01")], [art])).toContain("Saisissez au moins une ligne.");
  });
  it("transfert : dépôt destinataire requis et différent de la source", () => {
    expect(validerSaisie({ ...entete, type: "TS" }, ts, [ligne()], [art])).toContain("Dépôt destinataire obligatoire.");
    expect(validerSaisie({ ...entete, type: "TS", depotDest: "D01" }, ts, [ligne()], [art]).join()).toMatch(/différer/);
  });
  it("quantité négative : seulement pour une entrée", () => {
    expect(validerSaisie(entete, avarie, [ligne({ quantite: -1 })], [art]).join()).toMatch(/négative/);
    expect(validerSaisie({ ...entete, type: "AC" }, achat, [{ ...ligne({ quantite: -1 }), pu: 10 }], [art])).toEqual([]);
  });
  it("article hors stock refusé, commentaire limité à 30 caractères", () => {
    expect(validerSaisie(entete, avarie, [ligne()], [{ ...art, tenuEnStock: false }]).join()).toMatch(/pas tenu en stock/);
    expect(validerSaisie({ ...entete, commentaire: "x".repeat(31) }, avarie, [ligne()], [art])).toContain("Commentaire limité à 30 caractères.");
  });
});
