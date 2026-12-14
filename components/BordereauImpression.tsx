"use client";

import Link from "next/link";
import { Button, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { Print20Regular } from "@fluentui/react-icons";
import { PrimaryButton } from "./ui";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useReferentiel } from "@/lib/hooks";
import { montantLigne, totalBordereau } from "@/domain/rules";
import { ETAT_LABEL } from "@/domain/types";
import { StatusBadge } from "./StatusBadge";

const fmt = (n: number) => n.toLocaleString("fr-FR");

/** Édition d'un bordereau : aperçu écran + impression navigateur (styles @media print). */
export function BordereauImpression({ id }: { id: string }) {
  const b = useQuery({ queryKey: ["bordereau-print", id], queryFn: () => api.bordereaux.get(id), gcTime: 0 });
  const types = useReferentiel("typesBordereau");
  const depots = useReferentiel("depots");

  if (b.isError) return <p role="alert" className="text-danger">{(b.error as Error).message}</p>;
  if (!b.data) return <p className="text-muted">Chargement…</p>;
  const x = b.data;
  const lib = (c: string | undefined) => depots.data?.find((d) => d.code === c)?.libelle;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="no-print flex gap-2">
        <PrimaryButton icon={<Print20Regular />} onClick={() => window.print()}>Imprimer</PrimaryButton>
        <Link href={`/stock/bordereaux/${id}`}><Button appearance="outline" shape="circular">Retour au bordereau</Button></Link>
      </div>
      <article className="xg-surface space-y-4 p-6 print:border-0 print:p-0">
        <header className="flex justify-between">
          <div>
            <h1 className="text-xl font-semibold">Bordereau n° {x.numero}</h1>
            <p>{types.data?.find((t) => t.code === x.type)?.libelle ?? x.type}</p>
          </div>
          <StatusBadge statut={x.etatBordereau} />
        </header>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1">
          <div><dt className="inline text-muted">Établissement : </dt><dd className="inline">{x.etablissement}</dd></div>
          <div><dt className="inline text-muted">Date : </dt><dd className="inline">{x.date}</dd></div>
          <div><dt className="inline text-muted">Code dépôt : </dt><dd className="inline">{x.depot} {lib(x.depot) && `— ${lib(x.depot)}`}</dd></div>
          {x.depotDest && <div><dt className="inline text-muted">Dépôt destinataire : </dt><dd className="inline">{x.depotDest} {lib(x.depotDest) && `— ${lib(x.depotDest)}`}</dd></div>}
          {x.numeroMarche && <div><dt className="inline text-muted">Marché : </dt><dd className="inline">{x.numeroMarche}</dd></div>}
          {x.numDoc && <div><dt className="inline text-muted">N° document : </dt><dd className="inline">{x.numDoc}</dd></div>}
          {x.commentaire && <div className="col-span-2"><dt className="inline text-muted">Commentaire : </dt><dd className="inline">{x.commentaire}</dd></div>}
        </dl>
        <Table aria-label="Lignes du bordereau" size="small">
          <TableHeader><TableRow>
            {["Article", "Désignation", "Code dépôt", "Stat."].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
            <TableHeaderCell style={{ justifyContent: "flex-end" }}>Qté</TableHeaderCell><TableHeaderCell>Unité</TableHeaderCell>
            <TableHeaderCell style={{ justifyContent: "flex-end" }}>PU</TableHeaderCell><TableHeaderCell style={{ justifyContent: "flex-end" }}>Montant</TableHeaderCell>
          </TableRow></TableHeader>
          <TableBody>
            {x.lignes.map((l, i) => (
              <TableRow key={i}><TableCell>{l.article}</TableCell><TableCell>{l.designation}</TableCell><TableCell>{l.depot}</TableCell><TableCell>{ETAT_LABEL[l.etat]}</TableCell>
                <TableCell style={{ justifyContent: "flex-end" }}>{fmt(l.quantite)}</TableCell><TableCell>{l.unite}</TableCell>
                <TableCell style={{ justifyContent: "flex-end" }}>{fmt(l.pu)}</TableCell><TableCell style={{ justifyContent: "flex-end" }}>{fmt(montantLigne(l))}</TableCell></TableRow>
            ))}
            <TableRow><TableCell colSpan={7} style={{ justifyContent: "flex-end", fontWeight: 600 }}>Total</TableCell><TableCell style={{ justifyContent: "flex-end", fontWeight: 600 }}>{fmt(totalBordereau(x))}</TableCell></TableRow>
          </TableBody>
        </Table>
      </article>
    </div>
  );
}
