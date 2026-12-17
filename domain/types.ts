// Modèle de domaine — modules Stock (bordereaux) et Inventaires de XGescom.

/** États physiques d'un article (colonnes Stock / Expo / Avarie / Casse). */
export const ETATS = ["STOCK", "EXPO", "AVARIE", "CASSE"] as const;
export type Etat = (typeof ETATS)[number];
export const ETAT_LABEL: Record<Etat, string> = {
  STOCK: "Stock",
  EXPO: "Expo",
  AVARIE: "Avarie",
  CASSE: "Casse",
};

export type Id = string;

/** Unités de saisie d'un mouvement. Le stock est toujours tenu en pièces. */
export const UNITES = [
  { code: "PCS", label: "Pièces", coef: 1 },
  { code: "CTN", label: "Cartons", coef: 30 },
] as const;

// ───────────── Référentiels ─────────────
export interface Etablissement { code: string; libelle: string }
export interface Depot { code: string; libelle: string; etablissement: string }
export interface Zone { code: string; libelle: string; depot: string }
export interface Famille { code: string; libelle: string }
export interface SousFamille { code: string; libelle: string; famille: string }
export interface Fournisseur { code: string; libelle: string }
export interface Nature { code: string; libelle: string }

export interface Article {
  code: string;
  /** Référence commerciale / fabricant. */
  reference?: string;
  tarifPublic?: number;
  /** Par unité de base (pièce) : kg, kg, litres. */
  poidsBrut?: number;
  poidsNet?: number;
  volume?: number;
  designation: string;
  unite: string;
  famille: string;
  sousFamille?: string;
  fournisseur?: string;
  nature?: string;
  rayon?: string;
  emplacement?: string;
  /** Prix de revient en vigueur (utilisé quand le PU n'est pas saisissable). */
  prixRevient: number;
  /** Seuls les articles tenus en stock peuvent être inventoriés / mouvementés. */
  tenuEnStock: boolean;
  /** Article divers : la désignation est modifiable sur le bordereau. */
  divers?: boolean;
}

/** Sens du mouvement : +1 entrée, −1 sortie, 0 neutre (changement d'état). */
export type SensMouvement = 1 | -1 | 0;

export interface TypeBordereau {
  code: string; // ex. AC, SM, TS, AV, DN, PR, RP, RI
  libelle: string;
  sens: SensMouvement;
  /** PU saisissable (achat, régularisation en valeur) sinon = prix de revient. */
  puEditable: boolean;
  /** Exige un dépôt destinataire (transfert). */
  depotDestinataire: boolean;
  /** Exige un numéro de marché (sortie sur marché). */
  numeroMarche: boolean;

  // Options du paramétrage (écran « Types de bordereaux »). Facultatives : voir `completer` pour les valeurs par défaut.
  /** Clés d'habilitation (saisie/visualisation, modification, suppression, réédition). */
  cleSaisie?: string; cleModif?: string; cleSuppr?: string; cleReedition?: string;
  priseEnCompte?: "SAISIE" | "VALIDATION";
  typeDoc?: string;
  compteurBordereau?: "AUTO" | "MANUEL";
  compteur?: string;
  compteurDocument?: "AUTO" | "MANUEL";
  masqueEdition?: string;
  /** false : plus aucun bordereau de ce type ne peut être créé. */
  saisieAutorisee?: boolean;
  saisieTiers?: boolean;
  /** Quantité seule, quantité + PU (PU saisissable), ou montant. */
  optionSaisie?: "QTE" | "QTE_PU" | "MONTANT";
  majQteCde?: boolean; majReserve?: boolean; majPret?: boolean;
  majStatut?: boolean; signeStatut?: "+" | "-";
  tarifSaisie?: "BL" | "FACTURES" | "TOUS";
  tarifSource?: "FICHE_TIERS" | "A_LA_SAISIE" | "FIXE";
  aComptabiliser?: boolean;
  toutesNaturesTiers?: boolean; naturesTiers?: string[];
  /** Si toutesNaturesArticles est faux, seuls les articles de ces natures sont acceptés. */
  toutesNaturesArticles?: boolean; naturesArticles?: string[];
}

// ───────────── Stock ─────────────
/** Quantités d'un article dans un dépôt, ventilées par état. */
export interface StockLigne {
  depot: string;
  article: string;
  parEtat: Record<Etat, number>;
  reserve: number;
}

// ───────────── Bordereaux ─────────────
export type EtatBordereau = "SAISIE" | "VALIDE" | "ANNULE" | "CLOTURE";

export interface BordereauLigne {
  article: string;
  designation: string;
  depot: string;
  etat: Etat;
  quantite: number;
  unite: string;
  /** Nombre de pièces par unité saisie (PCS = 1, CTN = 30). */
  coef?: number;
  /** Prix par unité saisie. */
  pu: number;
}

export interface Bordereau {
  id: Id;
  numero: number;
  etablissement: string;
  type: string;
  depot: string;
  depotDest?: string;
  numeroMarche?: string;
  date: string; // ISO yyyy-mm-dd
  numDoc?: string;
  commentaire?: string; // 30 car. max
  fournisseur?: string;
  etatBordereau: EtatBordereau;
  lignes: BordereauLigne[];
}

// ───────────── Inventaires ─────────────
export type StatutInventaire =
  | "PREPARE"
  | "EN_RELEVE"
  | "MIS_A_JOUR"
  | "VALIDE"
  | "EPURE";

export interface InventaireLigne {
  article: string;
  designation: string;
  unite: string;
  depot: string;
  zone?: string;
  pu: number;
  /** Quantité théorique figée à la préparation (par état). */
  theorique: Record<Etat, number>;
  /** Quantité comptée par état ; undefined = non saisie. */
  comptee?: Record<Etat, number>;
  dateReleve?: string;
}

export interface Inventaire {
  id: Id;
  numero: number;
  etablissement: string;
  depot: string;
  date: string;
  commentaire?: string;
  express: boolean;
  statut: StatutInventaire;
  lignes: InventaireLigne[];
}

// ───────────── Auth ─────────────
export type Role = "saisisseur" | "controleur" | "valideur" | "admin";
export interface Utilisateur { login: string; nom: string; role: Role; etablissement: string }
