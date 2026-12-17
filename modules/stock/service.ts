import { api } from "@/lib/api";
import type { StockLigne } from "@/domain/types";

export const stockService = {
  /** Niveaux par dépôt, article et état. Les calculs (valorisation, disponibilités) restent dans `domain/`. */
  niveaux: (filtre?: { depot?: string; article?: string }): Promise<StockLigne[]> => api.stock.niveaux(filtre),
};
