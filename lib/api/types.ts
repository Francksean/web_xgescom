import type {
  Article, Bordereau, Depot, Etablissement, EtatBordereau, Famille, Fournisseur,
  Inventaire, Nature, StockLigne, TypeBordereau, Utilisateur, Zone,
} from "@/domain/types";

/** Référentiels minimaux, lus par les listes de valeurs (F9). */
export interface Referentiels {
  etablissements: Etablissement[];
  depots: Depot[];
  zones: Zone[];
  familles: Famille[];
  fournisseurs: Fournisseur[];
  articles: Article[];
  typesBordereau: TypeBordereau[];
  naturesArticles: Nature[];
  naturesTiers: Nature[];
}
export type RefName = keyof Referentiels;

export interface BordereauCriteres {
  etablissement?: string;
  type?: string;
  depot?: string;
  depotDest?: string;
  dateDu?: string;
  dateAu?: string;
  numeroDu?: number;
  numeroAu?: number;
  numDoc?: string;
  commentaire?: string;
  fournisseur?: string;
  article?: string;
  etat?: EtatBordereau;
}

export type BordereauDraft = Omit<Bordereau, "id" | "numero" | "etatBordereau"> & {
  id?: string;
};

/** Critères de sélection d'une préparation d'inventaire. */
export interface PreparationCriteres {
  etablissement: string;
  depot: string;
  date: string;
  commentaire?: string;
  /** Création d'un nouvel inventaire, ou ajout d'articles à un inventaire en cours. */
  option: "CREATION" | "AJOUT";
  numero?: number; // requis pour AJOUT
  articleDu?: string;
  articleAu?: string;
  famille?: string;
  sousFamille?: string;
  fournisseur?: string;
  nature?: string;
  rayon?: string;
  emplacement?: string;
  critereQuantite: "TOUS" | "NUL" | "NON_NUL";
  /** Option O/N « Qtés théoriques = qtés inventoriées ». */
  initComptee: boolean;
}

export interface ReleveSaisie {
  article: string;
  zone?: string;
  quantites: Partial<Record<"STOCK" | "EXPO" | "AVARIE" | "CASSE", number>>;
  dateReleve?: string;
  /** true : ajoute aux quantités déjà relevées (saisie par zone) ; sinon remplace. */
  cumul?: boolean;
}

export interface MajFichierOptions {
  mode: "THEORIQUES" | "ZEROS" | "ANNULER_VALIDATION";
}

/**
 * Contrat unique du frontend vers le backend.
 * Adaptateurs : `mock` (dev/démo) et `http` (NEXT_PUBLIC_API_URL).
 */
export interface Api {
  auth: {
    login(login: string, motDePasse: string): Promise<Utilisateur>;
    logout(): Promise<void>;
    me(): Promise<Utilisateur | null>;
  };
  referentiels: {
    list<K extends RefName>(name: K): Promise<Referentiels[K]>;
    save<K extends RefName>(name: K, items: Referentiels[K]): Promise<void>;
  };
  stock: {
    niveaux(filtre?: { depot?: string; article?: string }): Promise<StockLigne[]>;
  };
  bordereaux: {
    search(c: BordereauCriteres): Promise<Bordereau[]>;
    get(id: string): Promise<Bordereau>;
    save(b: BordereauDraft): Promise<Bordereau>;
    annuler(id: string): Promise<Bordereau>;
    cloturer(id: string): Promise<Bordereau>;
    dupliquer(id: string): Promise<BordereauDraft>;
    transformer(id: string, nouveauType: string): Promise<BordereauDraft>;
  };
  inventaires: {
    list(filtre?: { depot?: string; statut?: string }): Promise<Inventaire[]>;
    get(numero: number): Promise<Inventaire>;
    preparer(c: PreparationCriteres): Promise<Inventaire>;
    saisirReleves(numero: number, releves: ReleveSaisie[]): Promise<Inventaire>;
    majFichier(numero: number, o: MajFichierOptions): Promise<Inventaire>;
    valider(numero: number): Promise<Inventaire>;
    epurer(numero: number): Promise<void>;
    /** `numero` renseigné : met à jour le brouillon express existant (non validé). */
    express(draft: {
      numero?: number;
      etablissement: string; depot: string; date: string; commentaire?: string;
      lignes: Array<{ article: string; quantite: number; dateReleve?: string }>;
    }): Promise<Inventaire>;
    /** Annule (supprime) une saisie express non validée. */
    annulerExpress(numero: number): Promise<void>;
  };
}
