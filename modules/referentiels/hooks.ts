"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RefName, Referentiels } from "@/lib/api";
import { keys } from "../keys";
import { referentielsService } from "./service";

export function useReferentiel<K extends RefName>(name: K) {
  return useQuery({ queryKey: keys.ref.liste(name), queryFn: () => referentielsService.liste(name), staleTime: 60_000 });
}

export function useSaveReferentiel<K extends RefName>(name: K) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (items: Referentiels[K]) => referentielsService.enregistrer(name, items),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.ref.liste(name) }),
  });
}
