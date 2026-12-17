"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { keys } from "../keys";
import { inventairesService } from "./service";

export const useInventaires = () =>
  useQuery({ queryKey: keys.inventaires.all, queryFn: () => inventairesService.liste() });

/** Détail d'un inventaire. Jamais rechargé tout seul : la saisie en cours ne doit pas être écrasée. */
export const useInventaire = (numero?: number) =>
  useQuery({
    queryKey: keys.inventaires.detail(numero),
    queryFn: () => inventairesService.obtenir(numero!),
    enabled: numero != null, gcTime: 0, staleTime: Infinity,
  });

/** À appeler après toute mutation d'inventaire : listes, détail et stock. */
export function useRefreshInventaires() {
  const qc = useQueryClient();
  return () => Promise.all([
    qc.invalidateQueries({ queryKey: keys.inventaires.all }),
    qc.invalidateQueries({ queryKey: keys.inventaires.detailAll }),
    qc.invalidateQueries({ queryKey: keys.stock.all }),
  ]);
}
