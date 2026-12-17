import type { Article, Bordereau, Inventaire, StockLigne, Utilisateur } from "@/domain/types";
import type { Referentiels } from "../types";

export interface MockUser extends Utilisateur { motDePasse: string }

export const USERS: MockUser[] = [
  { login: "saisie", nom: "Awa Saisie", role: "saisisseur", etablissement: "01", motDePasse: "demo" },
  { login: "controle", nom: "Koffi Contrôle", role: "controleur", etablissement: "01", motDePasse: "demo" },
  { login: "valide", nom: "Mariam Valideur", role: "valideur", etablissement: "01", motDePasse: "demo" },
  { login: "admin", nom: "Admin", role: "admin", etablissement: "01", motDePasse: "demo" },
];

const art = (
  code: string, designation: string, famille: string, prixRevient: number,
  extra: Partial<Article> = {},
): Article => ({
  code, designation, famille, prixRevient, unite: "PCS", tenuEnStock: true,
  reference: `REF-${code}`, tarifPublic: Math.round(prixRevient * 1.3),
  fournisseur: "F01", rayon: "R1", emplacement: "E1", nature: "001", ...extra,
});

export const REFERENTIELS: Referentiels = {
  etablissements: [{ code: "01", libelle: "Siège Abidjan" }, { code: "02", libelle: "Agence Bouaké" }],
  depots: [
    { code: "D01", libelle: "Magasin principal", etablissement: "01" },
    { code: "D02", libelle: "Réserve", etablissement: "01" },
    { code: "D03", libelle: "Magasin Bouaké", etablissement: "02" },
  ],
  zones: [
    { code: "Z1", libelle: "Allée 1", depot: "D01" },
    { code: "Z2", libelle: "Allée 2", depot: "D01" },
    { code: "Z3", libelle: "Réserve haute", depot: "D02" },
  ],
  familles: [{ code: "BOI", libelle: "Boissons" }, { code: "ALI", libelle: "Alimentaire" }, { code: "HYG", libelle: "Hygiène" }],
  fournisseurs: [{ code: "F01", libelle: "Distrib Ivoire" }, { code: "F02", libelle: "SOCOPRIM" }],
  articles: [
    art("A001", "Eau minérale 1,5 L", "BOI", 250, { poidsBrut: 1.55, poidsNet: 1.5, volume: 1.6 }),
    art("A002", "Jus d'orange 1 L", "BOI", 800, { poidsBrut: 1.08, poidsNet: 1, volume: 1.1 }),
    art("A003", "Riz parfumé 5 kg", "ALI", 3200, { fournisseur: "F02", poidsBrut: 5.1, poidsNet: 5, volume: 6.5 }),
    art("A004", "Huile végétale 5 L", "ALI", 6500, { fournisseur: "F02", poidsBrut: 4.9, poidsNet: 4.6, volume: 5.4 }),
    art("A005", "Savon de Marseille", "HYG", 450, { poidsBrut: 0.32, poidsNet: 0.3, volume: 0.35 }),
    art("A006", "Article divers", "HYG", 0, { divers: true }),
    art("S001", "Prestation livraison", "HYG", 0, { tenuEnStock: false }),
  ],
  naturesArticles: [{ code: "001", libelle: "Achat local" }, { code: "002", libelle: "Achat import" }],
  naturesTiers: [{ code: "FOU", libelle: "Fournisseur" }, { code: "CLI", libelle: "Client" }],
  typesBordereau: [
    { code: "AC", libelle: "Achat", sens: 1, puEditable: true, depotDestinataire: false, numeroMarche: false },
    { code: "SM", libelle: "Sortie sur marché", sens: -1, puEditable: false, depotDestinataire: false, numeroMarche: true },
    { code: "TS", libelle: "Transfert (sortie)", sens: -1, puEditable: false, depotDestinataire: true, numeroMarche: false },
    { code: "AV", libelle: "Avaries / pertes", sens: -1, puEditable: false, depotDestinataire: false, numeroMarche: false },
    { code: "DN", libelle: "Dons", sens: -1, puEditable: false, depotDestinataire: false, numeroMarche: false },
    { code: "PR", libelle: "Sortie pour prêt", sens: -1, puEditable: false, depotDestinataire: false, numeroMarche: false },
    { code: "RP", libelle: "Retour de prêt", sens: 1, puEditable: false, depotDestinataire: false, numeroMarche: false },
    { code: "CI", libelle: "Consommation interne", sens: -1, puEditable: false, depotDestinataire: false, numeroMarche: false },
    { code: "RI", libelle: "Régularisation inventaire", sens: 1, puEditable: true, depotDestinataire: false, numeroMarche: false },
  ],
};

const e = (STOCK = 0, EXPO = 0, AVARIE = 0, CASSE = 0) => ({ STOCK, EXPO, AVARIE, CASSE });

export const STOCK: StockLigne[] = [
  { depot: "D01", article: "A001", parEtat: e(120, 6), reserve: 10 },
  { depot: "D01", article: "A002", parEtat: e(48, 2, 1), reserve: 0 },
  { depot: "D01", article: "A003", parEtat: e(30), reserve: 5 },
  { depot: "D01", article: "A004", parEtat: e(12, 0, 0, 1), reserve: 0 },
  { depot: "D01", article: "A005", parEtat: e(200), reserve: 0 },
  { depot: "D02", article: "A001", parEtat: e(400), reserve: 0 },
  { depot: "D02", article: "A003", parEtat: e(80), reserve: 0 },
];

export const BORDEREAUX: Bordereau[] = [];
export const INVENTAIRES: Inventaire[] = [];
