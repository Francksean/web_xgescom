"use client";

import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { quantiteBase, sumEtats } from "@/domain/rules";
import type { Article, Depot, StockLigne, TypeBordereau } from "@/domain/types";
import type { Ligne } from "@/domain/bordereau-form";
import { Surface } from "../ui";

const fmt = (n: number | undefined) => (n === undefined ? "—" : n.toLocaleString("fr-FR"));
const droite = { justifyContent: "flex-end" } as const;

interface Props { ligne?: Ligne; lignes: Ligne[]; article?: Article; type?: TypeBordereau; base: StockLigne[]; depots: Depot[]; etablissement: string }

/** Informations sur l'article de la ligne sélectionnée. Quantités en pièces. */
export function InfosArticle({ ligne, lignes, article, type, base, depots, etablissement }: Props) {
  if (!ligne?.article || !article) return <p className="text-muted">Sélectionnez une ligne pour voir le détail de l&apos;article.</p>;

  const dep = depots.filter((d) => d.etablissement === etablissement);
  const du = (depot: string) => base.find((x) => x.depot === depot && x.article === ligne.article);
  const s = du(ligne.depot);
  const reserve = s?.reserve ?? 0;
  const transfere = type?.depotDestinataire
    ? lignes.filter((l) => l.article === ligne.article && Number.isFinite(l.quantite)).reduce((n, l) => n + quantiteBase(l), 0)
    : 0;

  const champs: [string, string][] = [
    ["Qté en stock", fmt(s?.parEtat.STOCK ?? 0)],
    ["Qté en réservée", fmt(reserve)],
    ["Qté stat.", fmt(s?.parEtat[ligne.etat] ?? 0)],
    ["Stock disponible", fmt((s?.parEtat.STOCK ?? 0) - reserve)],
    ["Qté transf.", fmt(transfere)],
    ["Tarif public", fmt(article.tarifPublic)],
    ["Stock total", fmt(dep.reduce((n, d) => n + (du(d.code) ? sumEtats(du(d.code)!.parEtat) : 0), 0))],
    ["Total qté réserv.", fmt(dep.reduce((n, d) => n + (du(d.code)?.reserve ?? 0), 0))],
    ["Poids brut (kg)", fmt(article.poidsBrut)],
    ["Poids net (kg)", fmt(article.poidsNet)],
    ["Volume (L)", fmt(article.volume)],
  ];

  return (
    <Surface>
      <div className="p-3" role="region" aria-label="Informations sur l'article sélectionné">
        <h2 className="mb-2 font-semibold">{article.code} · {ligne.designation} <span className="font-normal text-muted">(dépôt {ligne.depot || "—"})</span></h2>
        <dl className="xg-fiche">
          {champs.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
        </dl>
        <details className="mt-2">
          <summary className="cursor-pointer text-muted">Détail par dépôt</summary>
          <div className="xg-tablewrap mt-2">
            <Table size="small" aria-label="Stock par dépôt">
              <TableHeader><TableRow><TableHeaderCell>Dépôt</TableHeaderCell><TableHeaderCell style={droite}>Stock</TableHeaderCell><TableHeaderCell style={droite}>Réserve</TableHeaderCell></TableRow></TableHeader>
              <TableBody>
                {dep.map((d) => (
                  <TableRow key={d.code}><TableCell>{d.code} : {d.libelle}</TableCell><TableCell style={droite}>{fmt(du(d.code) ? sumEtats(du(d.code)!.parEtat) : 0)}</TableCell><TableCell style={droite}>{fmt(du(d.code)?.reserve ?? 0)}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </details>
      </div>
    </Surface>
  );
}
