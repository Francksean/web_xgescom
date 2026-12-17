"use client";

import { useState } from "react";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { useMouvementsArticle, useReferentiel, useStock } from "@/modules";
import { sumEtats } from "@/domain/rules";
import { ETATS, ETAT_LABEL } from "@/domain/types";
import { LookupField } from "../LookupField";
import { PageHeader, Surface } from "../ui";
import { StatusBadge } from "../StatusBadge";

const fmt = (n: number | undefined) => (n === undefined ? "—" : n.toLocaleString("fr-FR"));
const droite = { justifyContent: "flex-end" } as const;

/** Fiche d'un article : caractéristiques, stock par dépôt et par état, derniers mouvements. */
export function ConsultationArticle() {
  const [code, setCode] = useState("");
  const articles = useReferentiel("articles"), depots = useReferentiel("depots"), types = useReferentiel("typesBordereau");
  const stock = useStock();
  const a = articles.data?.find((x) => x.code === code);
  const mouvements = useMouvementsArticle(code, !!a);

  const lignesStock = (stock.data ?? []).filter((s) => s.article === code);
  const tot = lignesStock.reduce((n, s) => n + sumEtats(s.parEtat), 0);
  const res = lignesStock.reduce((n, s) => n + s.reserve, 0);
  const fiche: [string, string][] = a ? [
    ["Désignation", a.designation], ["Référence", a.reference ?? "—"], ["Famille", a.famille], ["Fournisseur", a.fournisseur ?? "—"],
    ["Unité", a.unite], ["Prix de revient", fmt(a.prixRevient)], ["Tarif public", fmt(a.tarifPublic)], ["Emplacement", a.emplacement ?? "—"],
    ["Poids brut (kg)", fmt(a.poidsBrut)], ["Poids net (kg)", fmt(a.poidsNet)], ["Volume (L)", fmt(a.volume)], ["Tenu en stock", a.tenuEnStock ? "Oui" : "Non"],
  ] : [];
  const lignes = (mouvements.data ?? []).flatMap((b) => b.lignes.filter((l) => l.article === code).map((l) => ({ b, l })))
    .sort((x, y) => y.b.date.localeCompare(x.b.date) || y.b.numero - x.b.numero).slice(0, 20);

  return (
    <div className="space-y-3">
      <PageHeader title="Consultation article" subtitle="Caractéristiques, stock et derniers mouvements d'un article." />
      <div className="max-w-sm">
        <LookupField label="Code article" value={code} onChange={setCode} items={(articles.data ?? []).map((x) => ({ code: x.code, label: x.designation }))} />
      </div>
      {!a && <p className="text-muted">Choisissez un article pour afficher sa fiche.</p>}
      {a && (
        <>
          <Surface><div className="p-3"><dl className="xg-fiche">{fiche.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div></Surface>
          <div className="xg-tablewrap">
            <Table size="small" aria-label="Stock par dépôt" style={{ width: "100%" }}>
              <TableHeader><TableRow>
                <TableHeaderCell>Dépôt</TableHeaderCell>
                {ETATS.map((e) => <TableHeaderCell key={e} style={droite}>{ETAT_LABEL[e]}</TableHeaderCell>)}
                <TableHeaderCell style={droite}>Total</TableHeaderCell><TableHeaderCell style={droite}>Réservé</TableHeaderCell><TableHeaderCell style={droite}>Disponible</TableHeaderCell>
              </TableRow></TableHeader>
              <TableBody>
                {!lignesStock.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucun stock pour cet article.</TableCell></TableRow>}
                {lignesStock.map((s) => (
                  <TableRow key={s.depot}>
                    <TableCell>{s.depot} : {depots.data?.find((d) => d.code === s.depot)?.libelle}</TableCell>
                    {ETATS.map((e) => <TableCell key={e} style={droite}>{fmt(s.parEtat[e])}</TableCell>)}
                    <TableCell style={droite}>{fmt(sumEtats(s.parEtat))}</TableCell><TableCell style={droite}>{fmt(s.reserve)}</TableCell><TableCell style={droite}>{fmt(s.parEtat.STOCK - s.reserve)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="xg-total" role="status"><span>Stock total <strong>{fmt(tot)}</strong></span><span>Réservé <strong>{fmt(res)}</strong></span><span className="ml-auto">Valeur <strong>{fmt(tot * a.prixRevient)}</strong></span></div>
          <h2 className="font-semibold">Derniers mouvements</h2>
          <div className="xg-tablewrap">
            <Table size="small" aria-label="Derniers mouvements" style={{ width: "100%" }}>
              <TableHeader><TableRow>
                {["Bordereau", "Date", "Type", "Dépôt", "Stat."].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
                <TableHeaderCell style={droite}>Quantité</TableHeaderCell><TableHeaderCell>Unité</TableHeaderCell><TableHeaderCell>État</TableHeaderCell>
              </TableRow></TableHeader>
              <TableBody>
                {mouvements.isSuccess && !lignes.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucun mouvement.</TableCell></TableRow>}
                {lignes.map(({ b, l }, i) => (
                  <TableRow key={`${b.id}-${i}`}>
                    <TableCell><Link className="text-accent underline" href={`/stock/bordereaux/${b.id}`}>n° {b.numero}</Link></TableCell>
                    <TableCell>{b.date}</TableCell><TableCell title={types.data?.find((t) => t.code === b.type)?.libelle}>{b.type}</TableCell>
                    <TableCell>{l.depot}</TableCell><TableCell>{ETAT_LABEL[l.etat]}</TableCell>
                    <TableCell style={droite}>{fmt(l.quantite)}</TableCell><TableCell>{l.unite}</TableCell><TableCell><StatusBadge statut={b.etatBordereau} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
