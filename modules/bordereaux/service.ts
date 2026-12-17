import { api, type BordereauCriteres, type BordereauDraft } from "@/lib/api";
import type { Bordereau, EtatBordereau } from "@/domain/types";

/** Ce que l'écran de saisie édite : un bordereau existant, ou un brouillon (vierge, dupliqué ou transformé). */
export interface SourceBordereau { id?: string; numero?: number; etatBordereau?: EtatBordereau; draft: BordereauDraft }

export interface DemandeSource { id?: string; from?: string; type?: string }

const aujourdhui = () => new Date().toISOString().slice(0, 10);

export const bordereauxService = {
  rechercher: (c: BordereauCriteres): Promise<Bordereau[]> => api.bordereaux.search(c),
  obtenir: (id: string): Promise<Bordereau> => api.bordereaux.get(id),

  /** Bordereaux saisis, en attente de validation. */
  enAttente: (): Promise<Bordereau[]> => api.bordereaux.search({ etat: "SAISIE" }),

  /** Mouvements (bordereaux) qui contiennent un article. */
  mouvementsArticle: (article: string): Promise<Bordereau[]> => api.bordereaux.search({ article }),

  /** Charge le bordereau `id`, ou le brouillon issu d'une duplication (`from`) ou d'une transformation (`from` + `type`), ou un brouillon vierge. */
  async charger({ id, from, type }: DemandeSource, defauts: { etablissement: string }): Promise<SourceBordereau> {
    if (id) {
      const { id: i, numero, etatBordereau, ...draft } = await api.bordereaux.get(id);
      return { id: i, numero, etatBordereau, draft };
    }
    if (from) return { draft: type ? await api.bordereaux.transformer(from, type) : await api.bordereaux.dupliquer(from) };
    return { draft: { etablissement: defauts.etablissement, type: "", depot: "", date: aujourdhui(), lignes: [] } };
  },

  /** Création ou modification (selon `draft.id`). Le backend attribue le numéro et applique le mouvement de stock. */
  enregistrer: (draft: BordereauDraft): Promise<Bordereau> => api.bordereaux.save(draft),
  annuler: (id: string): Promise<Bordereau> => api.bordereaux.annuler(id),
  cloturer: (id: string): Promise<Bordereau> => api.bordereaux.cloturer(id),
};
