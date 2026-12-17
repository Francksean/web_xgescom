"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BordereauCriteres, BordereauDraft } from "@/lib/api";
import type { Bordereau } from "@/domain/types";
import { keys } from "../keys";
import { bordereauxService, type DemandeSource } from "./service";

export const useBordereaux = (criteres: BordereauCriteres) =>
  useQuery({ queryKey: keys.bordereaux.recherche(criteres), queryFn: () => bordereauxService.rechercher(criteres) });

export const useBordereauxReedition = (criteres: BordereauCriteres) =>
  useQuery({ queryKey: keys.bordereaux.reedition(criteres), queryFn: () => bordereauxService.rechercher(criteres) });

export const useBordereauxEnAttente = () =>
  useQuery({ queryKey: keys.bordereaux.recherche({ etat: "SAISIE" }), queryFn: bordereauxService.enAttente });

export const useMouvementsArticle = (article: string, actif: boolean) =>
  useQuery({ queryKey: keys.bordereaux.recherche({ article }), queryFn: () => bordereauxService.mouvementsArticle(article), enabled: actif });

export const useBordereauImpression = (id: string) =>
  useQuery({ queryKey: keys.bordereaux.impression(id), queryFn: () => bordereauxService.obtenir(id), gcTime: 0 });

/**
 * Source de l'écran de saisie. Jamais rechargée d'elle-même : un rechargement recréerait le formulaire
 * et ferait perdre la saisie en cours (l'écran incrémente sa propre version après un enregistrement).
 */
export function useBordereauSource(demande: DemandeSource, etablissement: string) {
  return useQuery({
    queryKey: keys.bordereaux.sourceDe(demande.id ?? demande.from ?? "new", demande.type ?? ""),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnReconnect: false,
    queryFn: () => bordereauxService.charger(demande, { etablissement }),
  });
}

interface Retours<T> { onSuccess?(data: T): void | Promise<void>; onError?(e: Error): void }

/** Un mouvement de bordereau modifie le stock : on invalide stock, listes et sources de saisie. */
function useInvaliderBordereaux() {
  const qc = useQueryClient();
  return () => Promise.all([
    qc.invalidateQueries({ queryKey: keys.stock.all }),
    qc.invalidateQueries({ queryKey: keys.bordereaux.all }),
    qc.invalidateQueries({ queryKey: keys.bordereaux.source }),
  ]);
}

export function useEnregistrerBordereau(r: Retours<Bordereau> = {}) {
  const invalider = useInvaliderBordereaux();
  return useMutation({
    mutationFn: (draft: BordereauDraft) => bordereauxService.enregistrer(draft),
    onSuccess: async (b) => { await invalider(); await r.onSuccess?.(b); },
    onError: r.onError,
  });
}

export function useActionBordereau(id: string | undefined, r: Retours<"annuler" | "cloturer"> = {}) {
  const invalider = useInvaliderBordereaux();
  return useMutation({
    mutationFn: (action: "annuler" | "cloturer") => (action === "annuler" ? bordereauxService.annuler(id!) : bordereauxService.cloturer(id!)),
    onSuccess: async (_b, action) => { await invalider(); await r.onSuccess?.(action); },
    onError: r.onError,
  });
}
