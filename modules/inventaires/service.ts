import { api, type MajFichierOptions, type PreparationCriteres, type ReleveSaisie } from "@/lib/api";
import { ApiError } from "@/lib/api/errors";
import type { Inventaire } from "@/domain/types";

type Express = Parameters<typeof api.inventaires.express>[0];

export const inventairesService = {
  liste: (filtre?: { depot?: string; statut?: string }): Promise<Inventaire[]> => api.inventaires.list(filtre),
  obtenir: (numero: number): Promise<Inventaire> => api.inventaires.get(numero),

  preparer: (criteres: PreparationCriteres): Promise<Inventaire> => api.inventaires.preparer(criteres),
  saisirReleves: (numero: number, releves: ReleveSaisie[]): Promise<Inventaire> => api.inventaires.saisirReleves(numero, releves),
  majFichier: (numero: number, options: MajFichierOptions): Promise<Inventaire> => api.inventaires.majFichier(numero, options),
  valider: (numero: number): Promise<Inventaire> => api.inventaires.valider(numero),
  epurer: (numero: number): Promise<void> => api.inventaires.epurer(numero),

  express: (draft: Express): Promise<Inventaire> => api.inventaires.express(draft),
  annulerExpress: (numero: number): Promise<void> => api.inventaires.annulerExpress(numero),

  /** Retrouve une saisie express ouverte : refuse un inventaire ordinaire ou déjà clos. */
  async interrogerExpress(numero: number): Promise<Inventaire> {
    const inv = await api.inventaires.get(numero);
    if (!inv.express) throw new ApiError(`L'inventaire n° ${inv.numero} n'est pas un inventaire express.`);
    if (inv.statut === "VALIDE" || inv.statut === "EPURE") throw new ApiError(`L'inventaire express n° ${inv.numero} est déjà clos.`);
    return inv;
  },

  /** Saisie par zone : les quantités s'ajoutent à celles déjà relevées ; un article ne peut figurer qu'une fois. */
  saisirZone(numero: number, zone: string, date: string, saisies: { article: string; quantite: number }[]): Promise<Inventaire> {
    const doublon = saisies.find((r, i) => saisies.findIndex((x) => x.article === r.article) !== i);
    if (doublon) throw new ApiError(`Article saisi deux fois dans cette zone : ${doublon.article}. Regroupez les quantités sur une seule ligne.`);
    return api.inventaires.saisirReleves(numero, saisies.map((r) => ({
      article: r.article, zone, dateReleve: date, cumul: true, quantites: { STOCK: r.quantite },
    })));
  },

  /** Chargement d'un fichier : une quantité « stock » par article reconnu. */
  chargerReleves: (numero: number, date: string, lignes: { article: string; quantite: number }[]): Promise<Inventaire> =>
    api.inventaires.saisirReleves(numero, lignes.map((v) => ({ article: v.article, dateReleve: date, quantites: { STOCK: v.quantite } }))),
};
