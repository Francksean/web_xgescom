import {
  affecterZeros, appliquerBordereau, bordereauModifiable, controleStock,
  emptyEtats, peutTransiterBordereau, peutTransiterInventaire, sumEtats,
} from "@/domain/rules";
import type {
  Bordereau, Etat, Inventaire, InventaireLigne, StockLigne, TypeBordereau, Utilisateur,
} from "@/domain/types";
import type { Api, BordereauCriteres, BordereauDraft, PreparationCriteres, Referentiels } from "../types";
import { ApiError } from "../errors";
import { BORDEREAUX, INVENTAIRES, REFERENTIELS, STOCK, USERS } from "./seed";

interface Store {
  refs: Referentiels;
  stock: StockLigne[];
  bordereaux: Bordereau[];
  inventaires: Inventaire[];
  /** Stock avant validation, pour « annuler la validation ». */
  snapshots: Record<number, StockLigne[]>;
  seqBordereau: number;
  seqInventaire: number;
  session: string | null;
}

const KEY = "xgescom.mock.v1";
const clone = <T,>(v: T): T => structuredClone(v);

function initial(): Store {
  return {
    refs: clone(REFERENTIELS), stock: clone(STOCK), bordereaux: clone(BORDEREAUX),
    inventaires: clone(INVENTAIRES), snapshots: {}, seqBordereau: 1, seqInventaire: 1, session: null,
  };
}

let store: Store | null = null;
function db(): Store {
  if (store) return store;
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    const s = raw ? (JSON.parse(raw) as Store) : initial();
    // Complète les référentiels déjà enregistrés avec les éléments ajoutés depuis (sans écraser les saisies).
    for (const k of Object.keys(REFERENTIELS) as (keyof Referentiels)[]) (s.refs[k] as unknown) ??= clone(REFERENTIELS[k]);
    s.refs.typesBordereau = [...s.refs.typesBordereau, ...REFERENTIELS.typesBordereau.filter((t) => !s.refs.typesBordereau.some((x) => x.code === t.code))];
    s.refs.articles = s.refs.articles.map((a) => ({ ...REFERENTIELS.articles.find((x) => x.code === a.code), ...a }));
    store = s;
  } catch {
    store = initial();
  }
  return store;
}
function persist() {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(KEY, JSON.stringify(store));
  } catch { /* quota : on ignore, le mock reste en mémoire */ }
}
const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(clone(v)), 80));
const fail = (m: string): never => { throw new ApiError(m, 400); };

export const resetMock = () => { store = initial(); persist(); };

const typeDe = (code: string): TypeBordereau =>
  db().refs.typesBordereau.find((t) => t.code === code) ?? fail(`Type de bordereau inconnu : ${code}`);

function stockArticle(depot: string, article: string): Record<Etat, number> {
  return db().stock.find((s) => s.depot === depot && s.article === article)?.parEtat ?? emptyEtats();
}

function checkDraft(b: BordereauDraft, ancienStock: StockLigne[]) {
  const t = typeDe(b.type);
  if (!b.id && t.saisieAutorisee === false) fail(`La saisie est interdite pour le type ${t.code}.`);
  if (!b.lignes.length) fail("Le bordereau ne contient aucune ligne.");
  if (t.depotDestinataire && !b.depotDest) fail("Dépôt destinataire obligatoire.");
  if (t.numeroMarche && !b.numeroMarche) fail("Numéro de marché obligatoire.");
  if ((b.commentaire ?? "").length > 30) fail("Commentaire limité à 30 caractères.");
  for (const l of b.lignes) {
    if (!l.quantite) fail(`Quantité nulle pour ${l.article}.`);
    // Seule une entrée peut être négative (régularisation) ; elle est alors contrôlée contre le stock.
    if (l.quantite < 0 && t.sens !== 1) fail(`Quantité négative interdite pour ${l.article}.`);
    const a = db().refs.articles.find((x) => x.code === l.article);
    if (!a) fail(`Article inconnu : ${l.article}`);
    if (a && !a.tenuEnStock) fail(`${l.article} n'est pas tenu en stock.`);
    if (a && t.toutesNaturesArticles === false && !(t.naturesArticles ?? []).includes(a.nature ?? "")) fail(`La nature de ${l.article} n'est pas autorisée pour le type ${t.code}.`);
  }
  const err = controleStock(t, b.lignes, ancienStock);
  if (err.length) {
    const x = err[0];
    fail(`Stock insuffisant pour ${x.article} (disponible ${x.disponible}, demandé ${x.demande}).`);
  }
}

function matchBordereau(b: Bordereau, c: BordereauCriteres) {
  return (
    (!c.etablissement || b.etablissement === c.etablissement) &&
    (!c.type || b.type === c.type) &&
    (!c.depot || b.depot === c.depot) &&
    (!c.depotDest || b.depotDest === c.depotDest) &&
    (!c.dateDu || b.date >= c.dateDu) &&
    (!c.dateAu || b.date <= c.dateAu) &&
    (c.numeroDu == null || b.numero >= c.numeroDu) &&
    (c.numeroAu == null || b.numero <= c.numeroAu) &&
    (!c.numDoc || (b.numDoc ?? "").toLowerCase().includes(c.numDoc.toLowerCase())) &&
    (!c.commentaire || (b.commentaire ?? "").toLowerCase().includes(c.commentaire.toLowerCase())) &&
    (!c.fournisseur || b.fournisseur === c.fournisseur) &&
    (!c.article || b.lignes.some((l) => l.article === c.article)) &&
    (!c.etat || b.etatBordereau === c.etat)
  );
}

function inv(numero: number): Inventaire {
  return db().inventaires.find((i) => i.numero === numero) ?? fail(`Inventaire ${numero} introuvable.`);
}
function setStatut(i: Inventaire, vers: Inventaire["statut"]) {
  if (!peutTransiterInventaire(i.statut, vers)) fail(`Transition impossible : ${i.statut} → ${vers}.`);
  i.statut = vers;
}

function ligneInventaire(depot: string, a: Referentiels["articles"][number]): InventaireLigne {
  return {
    article: a.code, designation: a.designation, unite: a.unite, depot, pu: a.prixRevient,
    theorique: { ...stockArticle(depot, a.code) },
  };
}

export const mockApi: Api = {
  auth: {
    async login(login, mdp) {
      const u = USERS.find((x) => x.login === login && x.motDePasse === mdp);
      if (!u) fail("Identifiant ou mot de passe incorrect.");
      db().session = login; persist();
      const { motDePasse: _omit, ...pub } = u!;
      void _omit;
      return wait<Utilisateur>(pub);
    },
    async logout() { db().session = null; persist(); },
    async me() {
      const u = USERS.find((x) => x.login === db().session);
      if (!u) return wait(null);
      const { motDePasse: _omit, ...pub } = u; void _omit;
      return wait<Utilisateur | null>(pub);
    },
  },

  referentiels: {
    list: async (name) => wait(db().refs[name]),
    async save(name, items) { (db().refs[name] as unknown) = items; persist(); },
  },

  stock: {
    async niveaux(f) {
      return wait(db().stock.filter((s) => (!f?.depot || s.depot === f.depot) && (!f?.article || s.article === f.article)));
    },
  },

  bordereaux: {
    async search(c) {
      return wait(db().bordereaux.filter((b) => matchBordereau(b, c)).sort((a, b) => b.numero - a.numero));
    },
    async get(id) {
      return wait(db().bordereaux.find((b) => b.id === id) ?? fail("Bordereau introuvable."));
    },
    async save(draft) {
      const s = db();
      const t = typeDe(draft.type);
      const existant = draft.id ? s.bordereaux.find((b) => b.id === draft.id) : undefined;
      if (draft.id && !existant) fail("Bordereau introuvable.");
      if (existant && !bordereauModifiable(existant.etatBordereau)) fail("Ce bordereau n'est plus modifiable.");

      // Stock de référence : on retire d'abord l'effet de l'ancienne version.
      const base = existant ? appliquerBordereau(typeDe(existant.type), existant, s.stock, true) : s.stock;
      // Prix : PU saisi seulement si le type l'autorise.
      const lignes = draft.lignes.map((l) => {
        const a = s.refs.articles.find((x) => x.code === l.article);
        return { ...l, pu: t.puEditable || !a ? l.pu : a.prixRevient * (l.coef ?? 1) };
      });
      const d = { ...draft, lignes };
      checkDraft(d, base);

      const saved: Bordereau = existant
        ? { ...existant, ...d, id: existant.id, numero: existant.numero, etatBordereau: existant.etatBordereau }
        : { ...d, id: crypto.randomUUID(), numero: s.seqBordereau++, etatBordereau: "VALIDE" };
      s.stock = appliquerBordereau(t, saved, base);
      if (existant) s.bordereaux[s.bordereaux.indexOf(existant)] = saved; else s.bordereaux.push(saved);
      persist();
      return wait(saved);
    },
    async annuler(id) {
      const s = db();
      const b = s.bordereaux.find((x) => x.id === id) ?? fail("Bordereau introuvable.");
      if (!peutTransiterBordereau(b.etatBordereau, "ANNULE")) fail("Annulation impossible (bordereau clôturé ou déjà annulé).");
      s.stock = appliquerBordereau(typeDe(b.type), b, s.stock, true);
      b.etatBordereau = "ANNULE"; persist();
      return wait(b);
    },
    async cloturer(id) {
      const b = db().bordereaux.find((x) => x.id === id) ?? fail("Bordereau introuvable.");
      if (!peutTransiterBordereau(b.etatBordereau, "CLOTURE")) fail("Clôture impossible.");
      b.etatBordereau = "CLOTURE"; persist();
      return wait(b);
    },
    async dupliquer(id) {
      const b = db().bordereaux.find((x) => x.id === id) ?? fail("Bordereau introuvable.");
      const { id: _i, numero: _n, etatBordereau: _e, ...draft } = clone(b);
      void _i; void _n; void _e;
      return wait<BordereauDraft>(draft);
    },
    async transformer(id, nouveauType) {
      const b = db().bordereaux.find((x) => x.id === id) ?? fail("Bordereau introuvable.");
      typeDe(nouveauType);
      const { id: _i, numero: _n, etatBordereau: _e, ...draft } = clone(b);
      void _i; void _n; void _e;
      return wait<BordereauDraft>({ ...draft, type: nouveauType });
    },
  },

  inventaires: {
    async list(f) {
      return wait(db().inventaires.filter((i) => (!f?.depot || i.depot === f.depot) && (!f?.statut || i.statut === f.statut)).sort((a, b) => b.numero - a.numero));
    },
    async get(numero) { return wait(inv(numero)); },

    async preparer(c: PreparationCriteres) {
      const s = db();
      const dejaOuvert = s.inventaires.find((i) => i.depot === c.depot && i.statut !== "EPURE" && i.statut !== "VALIDE" && !i.express);
      if (c.option === "CREATION" && dejaOuvert) fail(`Un inventaire (n° ${dejaOuvert.numero}) est déjà en cours pour ce dépôt.`);

      const articles = s.refs.articles.filter((a) =>
        a.tenuEnStock &&
        (!c.articleDu || a.code >= c.articleDu) && (!c.articleAu || a.code <= c.articleAu) &&
        (!c.famille || a.famille === c.famille) && (!c.sousFamille || a.sousFamille === c.sousFamille) &&
        (!c.fournisseur || a.fournisseur === c.fournisseur) && (!c.nature || a.nature === c.nature) &&
        (!c.rayon || a.rayon === c.rayon) && (!c.emplacement || a.emplacement === c.emplacement),
      ).filter((a) => {
        const q = sumEtats(stockArticle(c.depot, a.code));
        return c.critereQuantite === "TOUS" || (c.critereQuantite === "NUL" ? q === 0 : q !== 0);
      });
      if (!articles.length) fail("Aucun article ne correspond aux critères.");

      const nouvelles = (exclus: Set<string>) => articles.filter((a) => !exclus.has(a.code)).map((a) => {
        const l = ligneInventaire(c.depot, a);
        return c.initComptee ? { ...l, comptee: { ...l.theorique } } : l;
      });

      let i: Inventaire;
      if (c.option === "AJOUT") {
        i = inv(c.numero ?? fail("Numéro d'inventaire requis pour l'ajout."));
        if (i.statut === "VALIDE" || i.statut === "EPURE") fail("Inventaire clos : ajout impossible.");
        i.lignes.push(...nouvelles(new Set(i.lignes.map((l) => l.article))));
      } else {
        i = {
          id: crypto.randomUUID(), numero: s.seqInventaire++, etablissement: c.etablissement, depot: c.depot,
          date: c.date, commentaire: c.commentaire, express: false, statut: "PREPARE", lignes: nouvelles(new Set()),
        };
        s.inventaires.push(i);
      }
      persist();
      return wait(i);
    },

    async saisirReleves(numero, releves) {
      const i = inv(numero);
      if (i.statut === "VALIDE" || i.statut === "EPURE") fail("Inventaire clos : saisie impossible.");
      for (const r of releves) {
        const l = i.lignes.find((x) => x.article === r.article) ?? fail(`Article ${r.article} absent de l'inventaire ${numero}.`);
        if (Object.values(r.quantites).some((q) => q != null && q < 0)) fail("Quantité négative interdite.");
        const actuel = l.comptee ?? emptyEtats();
        l.comptee = { ...actuel };
        for (const [etat, q] of Object.entries(r.quantites) as [Etat, number | undefined][]) {
          if (q == null) continue;
          l.comptee[etat] = r.cumul ? actuel[etat] + q : q;
        }
        if (r.zone) l.zone = r.zone;
        l.dateReleve = r.dateReleve ?? new Date().toISOString().slice(0, 10);
      }
      if (i.statut !== "EN_RELEVE") setStatut(i, "EN_RELEVE");
      persist();
      return wait(i);
    },

    async majFichier(numero, o) {
      const s = db();
      const i = inv(numero);
      if (o.mode === "THEORIQUES") {
        if (i.statut === "VALIDE" || i.statut === "EPURE") fail("Inventaire clos.");
        i.lignes.forEach((l) => { l.theorique = { ...stockArticle(i.depot, l.article) }; });
        setStatut(i, "MIS_A_JOUR");
      } else if (o.mode === "ZEROS") {
        if (i.statut === "VALIDE" || i.statut === "EPURE") fail("Inventaire clos.");
        i.lignes = affecterZeros(i.lignes);
      } else {
        if (i.statut !== "VALIDE") fail("Seul un inventaire validé peut voir sa validation annulée.");
        const snap = s.snapshots[numero] ?? fail("Aucun état antérieur disponible.");
        s.stock = snap; delete s.snapshots[numero];
        setStatut(i, "MIS_A_JOUR");
      }
      persist();
      return wait(i);
    },

    async valider(numero) {
      const s = db();
      const i = inv(numero);
      if (i.statut === "VALIDE" || i.statut === "EPURE") fail("Inventaire déjà clos.");
      if (!i.lignes.some((l) => l.comptee)) fail("Aucun relevé saisi.");
      s.snapshots[numero] = clone(s.stock);
      // Ajuste définitivement le stock à la quantité inventoriée (lignes saisies).
      for (const l of i.lignes) {
        if (!l.comptee) continue;
        let row = s.stock.find((x) => x.depot === i.depot && x.article === l.article);
        if (!row) { row = { depot: i.depot, article: l.article, parEtat: emptyEtats(), reserve: 0 }; s.stock.push(row); }
        row.parEtat = { ...l.comptee };
      }
      setStatut(i, "VALIDE");
      persist();
      return wait(i);
    },

    async epurer(numero) {
      const s = db();
      const i = inv(numero);
      setStatut(i, "EPURE");
      delete s.snapshots[numero];
      s.inventaires = s.inventaires.filter((x) => x.numero !== numero);
      persist();
      await wait(null);
    },

    async express(d) {
      const s = db();
      if (!d.lignes.length) fail("Aucune ligne à enregistrer.");
      if ((d.commentaire ?? "").length > 30) fail("Commentaire limité à 30 caractères.");
      const vus = new Set<string>();
      const lignes = d.lignes.map((x): InventaireLigne => {
        const a = s.refs.articles.find((y) => y.code === x.article) ?? fail(`Article inconnu : ${x.article}`);
        if (!a.tenuEnStock) fail(`${a.code} n'est pas tenu en stock : inventaire express impossible.`);
        if (x.quantite < 0) fail("Quantité négative interdite.");
        if (vus.has(a.code)) fail(`Article ${a.code} saisi plusieurs fois.`);
        vus.add(a.code);
        return { ...ligneInventaire(d.depot, a), comptee: { ...emptyEtats(), STOCK: x.quantite }, dateReleve: x.dateReleve ?? d.date };
      });
      let i: Inventaire;
      if (d.numero != null) {
        i = inv(d.numero);
        if (!i.express) fail(`L'inventaire n° ${d.numero} n'est pas un inventaire express.`);
        if (i.statut === "VALIDE" || i.statut === "EPURE") fail("Inventaire clos : modification impossible.");
        i.etablissement = d.etablissement; i.depot = d.depot; i.date = d.date; i.commentaire = d.commentaire; i.lignes = lignes;
      } else {
        i = {
          id: crypto.randomUUID(), numero: s.seqInventaire++, etablissement: d.etablissement, depot: d.depot,
          date: d.date, commentaire: d.commentaire, express: true, statut: "EN_RELEVE", lignes,
        };
        s.inventaires.push(i);
      }
      persist();
      return wait(i);
    },

    async annulerExpress(numero) {
      const s = db();
      const i = inv(numero);
      if (!i.express) fail(`L'inventaire n° ${numero} n'est pas un inventaire express.`);
      if (i.statut !== "EN_RELEVE" && i.statut !== "PREPARE") fail("Inventaire clos : annulation impossible.");
      s.inventaires = s.inventaires.filter((x) => x.numero !== numero);
      persist();
      await wait(null);
    },
  },
};
