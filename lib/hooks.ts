"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type RefName, type Referentiels } from "@/lib/api";

export function useReferentiel<K extends RefName>(name: K) {
  return useQuery({ queryKey: ["ref", name], queryFn: () => api.referentiels.list(name), staleTime: 60_000 });
}

export function useSaveReferentiel<K extends RefName>(name: K) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (items: Referentiels[K]) => api.referentiels.save(name, items),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ref", name] }),
  });
}

export function useStock() {
  return useQuery({ queryKey: ["stock"], queryFn: () => api.stock.niveaux() });
}

export function useInventaires() {
  return useQuery({ queryKey: ["inventaires"], queryFn: () => api.inventaires.list() });
}

export function useInventaire(numero?: number) {
  return useQuery({ queryKey: ["inventaire", numero], queryFn: () => api.inventaires.get(numero!), enabled: numero != null, gcTime: 0, staleTime: Infinity });
}

/** À appeler après toute mutation d'inventaire : listes, détail et stock. */
export function useRefreshInventaires() {
  const qc = useQueryClient();
  return () => Promise.all([
    qc.invalidateQueries({ queryKey: ["inventaires"] }),
    qc.invalidateQueries({ queryKey: ["inventaire"] }),
    qc.invalidateQueries({ queryKey: ["stock"] }),
  ]);
}
