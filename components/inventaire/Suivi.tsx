"use client";

import Link from "next/link";
import { Button, ProgressBar, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { Add20Regular } from "@fluentui/react-icons";
import { useInventaires } from "@/lib/hooks";
import { PageHeader, PrimaryButton } from "../ui";
import { StatusBadge } from "../StatusBadge";

/** Vue d'ensemble : où en est chaque inventaire, et quelle étape ouvrir ensuite. */
export function Suivi() {
  const q = useInventaires();
  const rows = q.data ?? [];
  return (
    <div className="space-y-4">
      <PageHeader title="Suivi des inventaires" subtitle="Avancement de chaque inventaire et prochaine étape."
        actions={<Link href="/inventaires/preparation" tabIndex={-1}><PrimaryButton icon={<Add20Regular />}>Préparer un inventaire</PrimaryButton></Link>} />
      {q.isError && <p role="alert" className="text-danger">{(q.error as Error).message}</p>}
      <div className="xg-tablewrap">
        <Table aria-label="Inventaires" style={{ minWidth: "max-content", width: "100%" }}>
          <TableHeader>
            <TableRow>
              {["N°", "Type", "Dépôt", "Date", "Commentaire"].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
              <TableHeaderCell style={{ width: 200 }}>Relevés saisis</TableHeaderCell><TableHeaderCell>État</TableHeaderCell>
              <TableHeaderCell style={{ width: 260 }}><span className="sr-only">Prochaine étape</span></TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isLoading && <TableRow><TableCell>Chargement…</TableCell></TableRow>}
            {q.isSuccess && !rows.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucun inventaire. Préparez-en un pour figer le stock théorique d&apos;un dépôt.</TableCell></TableRow>}
            {rows.map((i) => {
              const saisies = i.lignes.filter((l) => l.comptee).length;
              const clos = i.statut === "VALIDE" || i.statut === "EPURE";
              return (
                <TableRow key={i.numero}>
                  <TableCell><strong>{i.numero}</strong></TableCell>
                  <TableCell>{i.express ? "Express" : "Normal"}</TableCell>
                  <TableCell>{i.depot}</TableCell><TableCell>{i.date}</TableCell><TableCell>{i.commentaire ?? ""}</TableCell>
                  <TableCell>
                    <div style={{ width: "100%" }}>
                      <ProgressBar value={i.lignes.length ? saisies / i.lignes.length : 0} thickness="medium" aria-label={`${saisies} sur ${i.lignes.length} articles saisis`} />
                      <span className="text-xs text-muted">{saisies} / {i.lignes.length} articles</span>
                    </div>
                  </TableCell>
                  <TableCell><StatusBadge statut={i.statut} /></TableCell>
                  <TableCell style={{ justifyContent: "flex-end", gap: 6 }}>
                    {!clos && !i.express && <Link href={`/inventaires/releves?n=${i.numero}`}><Button size="small" appearance="outline" shape="circular">Saisir</Button></Link>}
                    <Link href={`/inventaires/edition?n=${i.numero}`}><Button size="small" appearance="outline" shape="circular">Écarts</Button></Link>
                    {!clos && <Link href={`/inventaires/validation?n=${i.numero}`}><Button size="small" appearance="outline" shape="circular">Valider</Button></Link>}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
