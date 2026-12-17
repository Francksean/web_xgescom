"use client";

import Link from "next/link";
import { Button, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { useBordereauxEnAttente, useInventaires } from "@/modules";
import { totalBordereau } from "@/domain/rules";
import { PageHeader } from "../ui";
import { StatusBadge } from "../StatusBadge";

const fmt = (n: number) => n.toLocaleString("fr-FR");
const droite = { justifyContent: "flex-end" } as const;

/** Ce qui attend une action : bordereaux saisis non validés, inventaires non validés. */
export function ValidationEnAttente() {
  const bordereaux = useBordereauxEnAttente();
  const inventaires = useInventaires();
  const invs = (inventaires.data ?? []).filter((i) => i.statut !== "VALIDE" && i.statut !== "EPURE");
  const bs = bordereaux.data ?? [];

  return (
    <div className="space-y-3">
      <PageHeader title="Validation en attente" subtitle="Bordereaux et inventaires qui ne sont pas encore validés." />

      <h2 className="font-semibold">Bordereaux saisis ({bs.length})</h2>
      <div className="xg-tablewrap">
        <Table size="small" aria-label="Bordereaux en attente" style={{ width: "100%" }}>
          <TableHeader><TableRow>
            {["N°", "Type", "Date", "Dépôt", "Commentaire"].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
            <TableHeaderCell style={droite}>Montant</TableHeaderCell><TableHeaderCell style={{ width: 110 }}><span className="sr-only">Ouvrir</span></TableHeaderCell>
          </TableRow></TableHeader>
          <TableBody>
            {bordereaux.isSuccess && !bs.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucun bordereau en attente.</TableCell></TableRow>}
            {bs.map((b) => (
              <TableRow key={b.id}>
                <TableCell><strong>{b.numero}</strong></TableCell><TableCell>{b.type}</TableCell><TableCell>{b.date}</TableCell><TableCell>{b.depot}</TableCell><TableCell>{b.commentaire ?? ""}</TableCell>
                <TableCell style={droite}>{fmt(totalBordereau(b))}</TableCell>
                <TableCell style={droite}><Link href={`/stock/bordereaux/${b.id}`}><Button size="small" appearance="outline">Ouvrir</Button></Link></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <h2 className="font-semibold">Inventaires non validés ({invs.length})</h2>
      <div className="xg-tablewrap">
        <Table size="small" aria-label="Inventaires en attente" style={{ width: "100%" }}>
          <TableHeader><TableRow>
            {["N°", "Type", "Dépôt", "Date", "Commentaire", "État"].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
            <TableHeaderCell style={{ width: 110 }}><span className="sr-only">Valider</span></TableHeaderCell>
          </TableRow></TableHeader>
          <TableBody>
            {inventaires.isSuccess && !invs.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucun inventaire en attente.</TableCell></TableRow>}
            {invs.map((i) => (
              <TableRow key={i.numero}>
                <TableCell><strong>{i.numero}</strong></TableCell><TableCell>{i.express ? "Express" : "Normal"}</TableCell><TableCell>{i.depot}</TableCell><TableCell>{i.date}</TableCell><TableCell>{i.commentaire ?? ""}</TableCell>
                <TableCell><StatusBadge statut={i.statut} /></TableCell>
                <TableCell style={droite}><Link href={`/inventaires/validation?n=${i.numero}`}><Button size="small" appearance="outline">Valider</Button></Link></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
