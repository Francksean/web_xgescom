import { sumEtats } from "./rules";
import type { Article, StockLigne } from "./types";

export type GroupeValorisation = "article" | "depot" | "fournisseur";

export interface LigneValorisee { cle: string; articles: number; quantite: number; pu?: number; valeur: number }

/**
 * Stock valorisé = quantité (tous états confondus, en pièces) × prix de revient, regroupé par article,
 * dépôt ou fournisseur de l'article. `depot` restreint le calcul à un dépôt.
 */
export function valoriserStock(stock: StockLigne[], articles: Article[], par: GroupeValorisation, depot?: string): LigneValorisee[] {
  const art = new Map(articles.map((a) => [a.code, a]));
  const groupes = new Map<string, { articles: Set<string>; quantite: number; valeur: number }>();
  for (const s of stock) {
    if (depot && s.depot !== depot) continue;
    const a = art.get(s.article);
    const q = sumEtats(s.parEtat);
    if (!a || q === 0) continue;
    const cle = par === "article" ? s.article : par === "depot" ? s.depot : a.fournisseur ?? "—";
    const g = groupes.get(cle) ?? { articles: new Set<string>(), quantite: 0, valeur: 0 };
    g.articles.add(s.article); g.quantite += q; g.valeur += q * a.prixRevient;
    groupes.set(cle, g);
  }
  return [...groupes].map(([cle, g]) => ({
    cle, articles: g.articles.size, quantite: g.quantite, valeur: g.valeur,
    pu: par === "article" ? art.get(cle)?.prixRevient : undefined,
  })).sort((x, y) => x.cle.localeCompare(y.cle));
}
