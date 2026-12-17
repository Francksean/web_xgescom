"use client";

import Link from "next/link";
import { Button, MessageBar, MessageBarBody, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { useAuth } from "@/modules";
import { useInventaires } from "@/modules";
import { ecartLigne, sumEtats, totauxInventaire } from "@/domain/rules";
import { PageHeader } from "../ui";
import { StatusBadge } from "../StatusBadge";
import { fmt } from "./Page";

const droite = { justifyContent: "flex-end" } as const;
const signe = (n: number) => `${n > 0 ? "+" : ""}${fmt(n)}`;

/** Synthèse des écarts de tous les inventaires comptés. Nécessite le droit de voir les quantités théoriques. */
export function AnalyseEcarts() {
  const { can } = useAuth();
  const q = useInventaires();
  const autorise = can("voirTheorique");
  const rows = (q.data ?? []).filter((i) => i.statut !== "PREPARE" || i.lignes.some((l) => l.comptee));

  return (
    <div className="space-y-3">
      <PageHeader title="Analyse des écarts d'inventaire" subtitle="Comparaison valorisée du compté et du théorique, inventaire par inventaire." />
      {!autorise && <MessageBar intent="warning"><MessageBarBody>Votre profil ne permet pas de consulter les quantités théoriques ni les écarts.</MessageBarBody></MessageBar>}
      {q.isError && <p role="alert" className="text-danger">{(q.error as Error).message}</p>}
      {autorise && (
        <div className="xg-tablewrap">
          <Table size="small" aria-label="Écarts par inventaire" style={{ minWidth: "max-content", width: "100%" }}>
            <TableHeader><TableRow>
              {["N°", "Type", "Dépôt", "Date", "État"].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
              {["Articles", "Avec écart", "Qté théorique", "Qté comptée", "Valeur inventaire", "Valeur écart", "Écart %"].map((h) => <TableHeaderCell key={h} style={droite}>{h}</TableHeaderCell>)}
              <TableHeaderCell style={{ width: 90 }}><span className="sr-only">Détail</span></TableHeaderCell>
            </TableRow></TableHeader>
            <TableBody>
              {q.isSuccess && !rows.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucun inventaire compté pour le moment.</TableCell></TableRow>}
              {rows.map((i) => {
                const saisies = i.lignes.filter((l) => l.comptee);
                const t = totauxInventaire(i.lignes);
                const theo = saisies.reduce((n, l) => n + sumEtats(l.theorique), 0);
                const compte = saisies.reduce((n, l) => n + sumEtats(l.comptee!), 0);
                const valTheo = t.valInventaire - t.valEcart;
                return (
                  <TableRow key={i.numero}>
                    <TableCell><strong>{i.numero}</strong></TableCell><TableCell>{i.express ? "Express" : "Normal"}</TableCell><TableCell>{i.depot}</TableCell><TableCell>{i.date}</TableCell>
                    <TableCell><StatusBadge statut={i.statut} /></TableCell>
                    <TableCell style={droite}>{saisies.length} / {i.lignes.length}</TableCell>
                    <TableCell style={droite}>{saisies.filter((l) => ecartLigne(l) !== 0).length}</TableCell>
                    <TableCell style={droite}>{fmt(theo)}</TableCell><TableCell style={droite}>{fmt(compte)}</TableCell>
                    <TableCell style={droite}>{fmt(t.valInventaire)}</TableCell>
                    <TableCell style={{ ...droite, color: t.valEcart < 0 ? "var(--danger)" : undefined }}>{signe(t.valEcart)}</TableCell>
                    <TableCell style={droite}>{valTheo ? `${((t.valEcart / valTheo) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %` : "—"}</TableCell>
                    <TableCell style={droite}><Link href={`/inventaires/edition?n=${i.numero}`}><Button size="small" appearance="outline">Détail</Button></Link></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
