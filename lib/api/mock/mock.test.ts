import { beforeEach, describe, expect, it } from "vitest";
import { mockApi as api, resetMock } from "./index";
import type { BordereauDraft } from "../types";

beforeEach(() => resetMock());

const draft = (over: Partial<BordereauDraft> = {}): BordereauDraft => ({
  etablissement: "01", type: "AV", depot: "D01", date: "2026-12-01",
  lignes: [{ article: "A001", designation: "", depot: "D01", etat: "STOCK", quantite: 10, unite: "U", pu: 0 }],
  ...over,
});
const stockA001 = async (depot = "D01") =>
  (await api.stock.niveaux({ depot, article: "A001" }))[0].parEtat.STOCK;

describe("bordereaux (mock)", () => {
  it("sortie : décrémente le stock, annulation le restaure", async () => {
    const b = await api.bordereaux.save(draft());
    expect(await stockA001()).toBe(110);
    await api.bordereaux.annuler(b.id);
    expect(await stockA001()).toBe(120);
  });
  it("refuse une sortie supérieure au disponible (120 − réserve 10)", async () => {
    await expect(api.bordereaux.save(draft({ lignes: [{ ...draft().lignes[0], quantite: 111 }] }))).rejects.toThrow(/Stock insuffisant/);
  });
  it("modification : l'ancienne version est retirée avant de contrôler", async () => {
    const b = await api.bordereaux.save(draft({ lignes: [{ ...draft().lignes[0], quantite: 100 }] }));
    const m = await api.bordereaux.save({ ...b, lignes: [{ ...b.lignes[0], quantite: 105 }] });
    expect(m.numero).toBe(b.numero);
    expect(await stockA001()).toBe(15);
  });
  it("clôturé : ni modifiable ni annulable", async () => {
    const b = await api.bordereaux.save(draft());
    await api.bordereaux.cloturer(b.id);
    await expect(api.bordereaux.save({ ...b })).rejects.toThrow(/modifiable/);
    await expect(api.bordereaux.annuler(b.id)).rejects.toThrow();
  });
  it("transfert : exige un dépôt destinataire et crédite la destination", async () => {
    await expect(api.bordereaux.save(draft({ type: "TS" }))).rejects.toThrow(/destinataire/);
    await api.bordereaux.save(draft({ type: "TS", depotDest: "D02" }));
    expect(await stockA001("D02")).toBe(410);
  });
  it("le PU saisi est ignoré hors achat (prix de revient)", async () => {
    const b = await api.bordereaux.save(draft({ lignes: [{ ...draft().lignes[0], pu: 9999 }] }));
    expect(b.lignes[0].pu).toBe(250);
  });
});

describe("inventaire normal (mock)", () => {
  const prep = { etablissement: "01", depot: "D01", date: "2026-12-13", option: "CREATION" as const, critereQuantite: "TOUS" as const, initComptee: false };

  it("préparation → relevés → écart → validation ajuste le stock → annulation → épuration", async () => {
    const i = await api.inventaires.preparer(prep);
    expect(i.statut).toBe("PREPARE");
    expect(i.lignes.length).toBe(6); // A001–A006 (S001 non tenu en stock)

    await api.inventaires.saisirReleves(i.numero, [{ article: "A001", quantites: { STOCK: 100, EXPO: 6 } }]);
    const v = await api.inventaires.valider(i.numero);
    expect(v.statut).toBe("VALIDE");
    expect(await stockA001()).toBe(100);
    // Les lignes non saisies ne sont pas touchées.
    expect((await api.stock.niveaux({ depot: "D01", article: "A003" }))[0].parEtat.STOCK).toBe(30);

    await api.inventaires.majFichier(i.numero, { mode: "ANNULER_VALIDATION" });
    expect(await stockA001()).toBe(120);
    await api.inventaires.epurer(i.numero);
    expect(await api.inventaires.list()).toHaveLength(0);
  });
  it("un seul inventaire ouvert par dépôt", async () => {
    await api.inventaires.preparer(prep);
    await expect(api.inventaires.preparer(prep)).rejects.toThrow(/déjà en cours/);
  });
  it("affectation de zéros puis validation met à zéro les non saisis", async () => {
    const i = await api.inventaires.preparer(prep);
    await api.inventaires.saisirReleves(i.numero, [{ article: "A001", quantites: { STOCK: 120 } }]);
    await api.inventaires.majFichier(i.numero, { mode: "ZEROS" });
    await api.inventaires.valider(i.numero);
    expect((await api.stock.niveaux({ depot: "D01", article: "A005" }))[0].parEtat.STOCK).toBe(0);
  });
  it("express : refuse un article non tenu en stock", async () => {
    await expect(api.inventaires.express({ etablissement: "01", depot: "D01", date: "2026-12-13", lignes: [{ article: "S001", quantite: 1 }] })).rejects.toThrow(/tenu en stock/);
  });
  it("express : création, rappel et modification d'un brouillon, puis annulation", async () => {
    const cree = await api.inventaires.express({ etablissement: "01", depot: "D01", date: "2026-12-13", lignes: [{ article: "A001", quantite: 118 }] });
    expect(cree.express).toBe(true);
    expect(cree.lignes[0].theorique.STOCK).toBe(120);

    const mod = await api.inventaires.express({ numero: cree.numero, etablissement: "01", depot: "D01", date: "2026-12-13", lignes: [{ article: "A001", quantite: 117 }, { article: "A005", quantite: 199 }] });
    expect(mod.numero).toBe(cree.numero);
    expect(mod.lignes).toHaveLength(2);
    expect((await api.inventaires.list())).toHaveLength(1);

    await api.inventaires.annulerExpress(cree.numero);
    expect(await api.inventaires.list()).toHaveLength(0);
  });
  it("express : un brouillon validé n'est plus modifiable", async () => {
    const cree = await api.inventaires.express({ etablissement: "01", depot: "D01", date: "2026-12-13", lignes: [{ article: "A001", quantite: 118 }] });
    await api.inventaires.valider(cree.numero);
    await expect(api.inventaires.express({ numero: cree.numero, etablissement: "01", depot: "D01", date: "2026-12-13", lignes: [{ article: "A001", quantite: 100 }] })).rejects.toThrow(/clos/);
    await expect(api.inventaires.annulerExpress(cree.numero)).rejects.toThrow(/clos/);
  });
});
