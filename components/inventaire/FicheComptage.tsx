"use client";

import { Checkbox, Field, MessageBar, MessageBarBody, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { Print20Regular } from "@fluentui/react-icons";
import { useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { useInventaire } from "@/lib/hooks";
import { useNumero } from "@/lib/useNumero";
import { sumEtats } from "@/domain/rules";
import { PageHeader, PrimaryButton, Surface } from "../ui";
import { InventairePicker } from "./InventairePicker";
import { fmt } from "./Page";
import { ProcessStepper } from "./ProcessStepper";

/** Fiche à imprimer pour les agents qui comptent dans le magasin. */
export function FicheComptage() {
  const [numero, setNumero] = useNumero();
  const { can } = useAuth();
  const q = useInventaire(numero);
  const [tri, setTri] = useState<"article" | "designation">("article");
  const [qte, setQte] = useState<"tous" | "non_nul" | "nul">("tous");
  const [avecTheo, setAvecTheo] = useState(false);

  const i = q.data;
  const lignes = (i?.lignes ?? [])
    .filter((l) => qte === "tous" || (qte === "nul" ? sumEtats(l.theorique) === 0 : sumEtats(l.theorique) !== 0))
    .sort((a, b) => (tri === "designation" ? a.designation.localeCompare(b.designation, "fr") : a.article.localeCompare(b.article)));

  return (
    <div className="space-y-5">
      <PageHeader title="Fiche de comptage" subtitle="À imprimer pour noter les quantités comptées dans le magasin."
        actions={<PrimaryButton icon={<Print20Regular />} disabled={!i} onClick={() => window.print()}>Imprimer</PrimaryButton>} />
      {i && !i.express && <ProcessStepper numero={i.numero} statut={i.statut} />}

      <Surface className="no-print">
        <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
          <InventairePicker value={numero} onChange={setNumero} filtre={(x) => x.statut !== "EPURE"} />
          <Field label="Trier par"><Select value={tri} onChange={(_, d) => setTri(d.value as typeof tri)}><option value="article">Code article</option><option value="designation">Désignation</option></Select></Field>
          <Field label="Quantité en stock"><Select value={qte} onChange={(_, d) => setQte(d.value as typeof qte)}><option value="tous">Tous les articles</option><option value="non_nul">Stock non nul</option><option value="nul">Stock nul</option></Select></Field>
          <Field label="Quantités théoriques" hint={can("voirTheorique") ? "Déconseillé : cela peut influencer le comptage." : "Réservé aux profils autorisés."}>
            <Checkbox label="Afficher sur la fiche" checked={avecTheo} disabled={!can("voirTheorique")} onChange={(_, d) => setAvecTheo(!!d.checked)} />
          </Field>
        </div>
      </Surface>

      {q.isError && <MessageBar intent="error"><MessageBarBody>{(q.error as Error).message}</MessageBarBody></MessageBar>}
      {i && (
        <article className="xg-surface space-y-3 p-5 print:border-0 print:p-0">
          <header className="flex flex-wrap justify-between gap-2">
            <div><h2 className="text-lg font-semibold">Fiche d&apos;inventaire n° {i.numero}</h2><p className="text-sm text-muted">Dépôt {i.depot}, stock arrêté au {i.date}{i.commentaire ? `, ${i.commentaire}` : ""}</p></div>
            <p className="text-sm text-muted">Compté par : ____________________ &nbsp; Date : ____________</p>
          </header>
          <Table size="small" aria-label="Articles à compter">
            <TableHeader><TableRow>
              <TableHeaderCell>Article</TableHeaderCell><TableHeaderCell>Désignation</TableHeaderCell><TableHeaderCell>Unité</TableHeaderCell>
              {avecTheo && <TableHeaderCell style={{ justifyContent: "flex-end" }}>Théorique</TableHeaderCell>}
              {["Stock", "Expo", "Avarie", "Casse"].map((h) => <TableHeaderCell key={h} style={{ justifyContent: "center", width: 80 }}>{h}</TableHeaderCell>)}
            </TableRow></TableHeader>
            <TableBody>
              {!lignes.length && <TableRow><TableCell>Aucun article ne correspond à ces critères.</TableCell></TableRow>}
              {lignes.map((l) => (
                <TableRow key={l.article}>
                  <TableCell>{l.article}</TableCell><TableCell>{l.designation}</TableCell><TableCell>{l.unite}</TableCell>
                  {avecTheo && <TableCell style={{ justifyContent: "flex-end" }}>{fmt(sumEtats(l.theorique))}</TableCell>}
                  {[0, 1, 2, 3].map((k) => <TableCell key={k} style={{ border: "1px solid var(--border)" }} aria-label="Zone de saisie manuscrite" />)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-xs text-muted">{lignes.length} article(s)</p>
        </article>
      )}
    </div>
  );
}
