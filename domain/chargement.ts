export interface ErreurChargement { ligne: number; code: string; message: string }
export interface AnalyseChargement {
  valides: { article: string; quantite: number }[];
  erreurs: ErreurChargement[];
  /** Lignes lues (hors lignes vides). */
  total: number;
}

const quantite = (v: unknown): number => {
  if (typeof v === "number") return v;
  const s = String(v ?? "").trim().replace(/\s/g, "").replace(",", ".");
  return s === "" ? NaN : Number(s);
};

/**
 * Analyse un relevé importé : colonne A = code article, colonne B = quantité inventoriée.
 * `debut` est le numéro (à partir de 1) de la première ligne à lire.
 * Les codes en double sont additionnés ; les codes absents de l'inventaire sont rejetés.
 */
export function analyserChargement(lignes: unknown[][], debut: number, articlesInventaire: Set<string>): AnalyseChargement {
  const cumul = new Map<string, number>();
  const erreurs: ErreurChargement[] = [];
  let total = 0;

  lignes.forEach((cells, i) => {
    const n = i + 1;
    if (n < Math.max(debut, 1)) return;
    const code = String(cells[0] ?? "").trim().toUpperCase();
    if (!code && (cells[1] === undefined || String(cells[1]).trim() === "")) return; // ligne vide
    total++;
    const q = quantite(cells[1]);
    if (!code) { erreurs.push({ ligne: n, code: "", message: "code article manquant" }); return; }
    if (!articlesInventaire.has(code)) { erreurs.push({ ligne: n, code, message: "article absent de cet inventaire" }); return; }
    if (!Number.isFinite(q)) { erreurs.push({ ligne: n, code, message: "quantité illisible" }); return; }
    if (q < 0) { erreurs.push({ ligne: n, code, message: "quantité négative" }); return; }
    cumul.set(code, (cumul.get(code) ?? 0) + q);
  });

  return { valides: [...cumul].map(([article, q]) => ({ article, quantite: q })), erreurs, total };
}
