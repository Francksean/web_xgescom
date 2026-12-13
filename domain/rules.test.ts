import { describe, expect, it } from "vitest";
import {
  affecterZeros, appliquerBordereau, can, controleStock, ecartLigne,
  emptyEtats, peutTransiterBordereau, peutTransiterInventaire,
  totauxInventaire, valeurEcartLigne,
} from "./rules";
import type { BordereauLigne, InventaireLigne, StockLigne, TypeBordereau } from "./types";

const sortie: TypeBordereau = {
  code: "AV", libelle: "Avaries", sens: -1, puEditable: false,
  depotDestinataire: false, numeroMarche: false,
};
const transfert: TypeBordereau = { ...sortie, code: "TS", libelle: "Transfert", depotDestinataire: true };

const lig = (over: Partial<InventaireLigne> = {}): InventaireLigne => ({
  article: "A1", designation: "Article 1", unite: "U", depot: "D1", pu: 100,
  theorique: { ...emptyEtats(), STOCK: 10 }, ...over,
});

describe("écarts d'inventaire", () => {
  it("écart = comptée − théorique, tous états confondus", () => {
    const l = lig({ comptee: { ...emptyEtats(), STOCK: 8, CASSE: 1 } });
    expect(ecartLigne(l)).toBe(-1);
    expect(valeurEcartLigne(l)).toBe(-100);
  });
  it("ligne non saisie : écart nul", () => {
    expect(ecartLigne(lig())).toBe(0);
  });
  it("affecte zéro aux non saisies puis recalcule l'écart", () => {
    const [l] = affecterZeros([lig()]);
    expect(ecartLigne(l)).toBe(-10);
  });
  it("totaux valorisés", () => {
    const t = totauxInventaire([
      lig({ comptee: { ...emptyEtats(), STOCK: 12 } }),
      lig({ article: "A2", pu: 50, comptee: { ...emptyEtats(), STOCK: 4 } }),
    ]);
    expect(t.valEcart).toBe(2 * 100 + -6 * 50);
    expect(t.valInventaire).toBe(12 * 100 + 4 * 50);
  });
});

describe("bordereaux", () => {
  const stock: StockLigne[] = [
    { depot: "D1", article: "A1", parEtat: { ...emptyEtats(), STOCK: 10 }, reserve: 2 },
  ];
  const l = (quantite: number): BordereauLigne => ({
    article: "A1", designation: "", depot: "D1", etat: "STOCK", quantite, unite: "U", pu: 0,
  });

  it("bloque une sortie au-delà du disponible (stock − réserve)", () => {
    expect(controleStock(sortie, [l(9)], stock)).toHaveLength(1);
    expect(controleStock(sortie, [l(8)], stock)).toHaveLength(0);
  });
  it("cumule les lignes du même article", () => {
    expect(controleStock(sortie, [l(5), l(5)], stock)).toHaveLength(1);
  });
  it("transfert : sortie du dépôt source, entrée au destinataire, réversible", () => {
    const apres = appliquerBordereau(transfert, { lignes: [l(3)], depotDest: "D2" }, stock);
    expect(apres.find((s) => s.depot === "D1")!.parEtat.STOCK).toBe(7);
    expect(apres.find((s) => s.depot === "D2")!.parEtat.STOCK).toBe(3);
    const retour = appliquerBordereau(transfert, { lignes: [l(3)], depotDest: "D2" }, apres, true);
    expect(retour.find((s) => s.depot === "D1")!.parEtat.STOCK).toBe(10);
  });
  it("un bordereau clôturé est définitif", () => {
    expect(peutTransiterBordereau("CLOTURE", "ANNULE")).toBe(false);
    expect(peutTransiterBordereau("SAISIE", "CLOTURE")).toBe(true);
  });
});

describe("inventaire : états et droits", () => {
  it("validation annulable, épuré définitif", () => {
    expect(peutTransiterInventaire("VALIDE", "MIS_A_JOUR")).toBe(true);
    expect(peutTransiterInventaire("EPURE", "PREPARE")).toBe(false);
  });
  it("le saisisseur ne voit pas le théorique", () => {
    expect(can("saisisseur", "voirTheorique")).toBe(false);
    expect(can("valideur", "validerInventaire")).toBe(true);
    expect(can("valideur", "epurer")).toBe(false);
  });
});
