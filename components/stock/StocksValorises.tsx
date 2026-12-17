"use client";

import { useMemo, useState } from "react";
import { Field, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { useReferentiel, useStock } from "@/modules";
import { valoriserStock, type GroupeValorisation } from "@/domain/valorisation-stock";
import { PageHeader } from "../ui";

const fmt = (n: number) => n.toLocaleString("fr-FR");
const droite = { justifyContent: "flex-end" } as const;
const TITRES: Record<GroupeValorisation, [string, string, string]> = {
  article: ["Stocks valorisés", "Valeur du stock par article.", "Article"],
  depot: ["Stocks valorisés par magasin", "Valeur du stock par dépôt.", "Dépôt"],
  fournisseur: ["Stocks valorisés par fournisseur", "Valeur du stock par fournisseur de l'article.", "Fournisseur"],
};

/** Stock × prix de revient, tous états confondus. */
export function StocksValorises({ par }: { par: GroupeValorisation }) {
  const stock = useStock(), articles = useReferentiel("articles"), depots = useReferentiel("depots"), fourn = useReferentiel("fournisseurs");
  const [depot, setDepot] = useState("");
  const [titre, sous, colonne] = TITRES[par];

  const rows = useMemo(() => valoriserStock(stock.data ?? [], articles.data ?? [], par, depot || undefined), [stock.data, articles.data, par, depot]);
  const libelle = (cle: string) =>
    (par === "article" ? articles.data?.find((a) => a.code === cle)?.designation
      : par === "depot" ? depots.data?.find((d) => d.code === cle)?.libelle
      : fourn.data?.find((f) => f.code === cle)?.libelle) ?? "";
  const total = rows.reduce((n, r) => n + r.valeur, 0);
  const pieces = rows.reduce((n, r) => n + r.quantite, 0);

  return (
    <div className="space-y-3">
      <PageHeader title={titre} subtitle={sous} />
      {par !== "depot" && (
        <Field label="Dépôt" className="max-w-xs">
          <Select value={depot} onChange={(_, d) => setDepot(d.value)}>
            <option value="">Tous les dépôts</option>
            {(depots.data ?? []).map((d) => <option key={d.code} value={d.code}>{d.code} : {d.libelle}</option>)}
          </Select>
        </Field>
      )}
      {stock.isError && <p role="alert" className="text-danger">{(stock.error as Error).message}</p>}
      <div className="xg-tablewrap">
        <Table size="small" aria-label={titre} style={{ minWidth: "max-content", width: "100%" }}>
          <TableHeader><TableRow>
            <TableHeaderCell>{colonne}</TableHeaderCell><TableHeaderCell>Libellé</TableHeaderCell>
            {par !== "article" && <TableHeaderCell style={droite}>Articles</TableHeaderCell>}
            <TableHeaderCell style={droite}>Quantité (pièces)</TableHeaderCell>
            {par === "article" && <TableHeaderCell style={droite}>Prix de revient</TableHeaderCell>}
            <TableHeaderCell style={droite}>Valeur</TableHeaderCell>
          </TableRow></TableHeader>
          <TableBody>
            {stock.isLoading && <TableRow><TableCell>Chargement…</TableCell></TableRow>}
            {stock.isSuccess && !rows.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucun stock à valoriser.</TableCell></TableRow>}
            {rows.map((r) => (
              <TableRow key={r.cle}>
                <TableCell><strong>{r.cle}</strong></TableCell><TableCell>{libelle(r.cle)}</TableCell>
                {par !== "article" && <TableCell style={droite}>{fmt(r.articles)}</TableCell>}
                <TableCell style={droite}>{fmt(r.quantite)}</TableCell>
                {par === "article" && <TableCell style={droite}>{fmt(r.pu ?? 0)}</TableCell>}
                <TableCell style={droite}>{fmt(r.valeur)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="xg-total" role="status"><span>Quantité totale <strong>{fmt(pieces)}</strong></span><span className="ml-auto">Valeur totale <strong>{fmt(total)}</strong></span></div>
    </div>
  );
}
