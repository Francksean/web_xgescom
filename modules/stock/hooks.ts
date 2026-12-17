"use client";

import { useQuery } from "@tanstack/react-query";
import { keys } from "../keys";
import { stockService } from "./service";

/** Niveaux de stock de tous les dépôts. Invalidé par toute mutation de bordereau ou d'inventaire. */
export function useStock() {
  return useQuery({ queryKey: keys.stock.niveaux, queryFn: () => stockService.niveaux() });
}
