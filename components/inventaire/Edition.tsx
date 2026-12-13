"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import { Field, MessageBar, MessageBarBody, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { ArrowDownload20Regular } from "@fluentui/react-icons";
import { useAuth } from "@/lib/auth/context";
import { useInventaire } from "@/lib/hooks";
import { useNumero } from "@/lib/useNumero";
import { EDITION_DEFAUT, filtrerEdition, type EditionCriteres } from "@/domain/edition";
import { ecartLigne, sumEtats, totauxInventaire, valeurEcartLigne, valeurInventaireLigne } from "@/domain/rules";
import { PageHeader, PrimaryButton, Surface } from "../ui";
import { InventairePicker } from "./InventairePicker";
import { fmt } from "./Page";
import { ProcessStepper } from "./ProcessStepper";

const signe = (n: number) => `${n > 0 ? "+" : ""}${fmt(n)}`;

/** Édition des relevés : compare les quantités comptées aux quantités théoriques. */
export function Edition() {
  const [numero, setNumero] = useNumero();
  const { can } = useAuth();
  const q = useInventaire(numero);
  const [c, setC] = useState<EditionCriteres>(EDITION_DEFAUT);
  const set = <K extends keyof EditionCriteres>(k: K) => (_: unknown, d: { value: string }) => setC((x) => ({ ...x, [k]: d.value as EditionCriteres[K] }));

  const inv = q.data;
  const autorise = can("voirTheorique");
  const lignes = inv ? filtrerEdition(inv.lignes, c) : [];
  const totaux = totauxInventaire(lignes);

  const exporter = () => {
    const feuille = XLSX.utils.json_to_sheet(lignes.map((l) => ({
      Article: l.article, Désignation: l.designation, "Prix unitaire": l.pu, Théorique: sumEtats(l.theorique),
      Compté: l.comptee ? sumEtats(l.comptee) : "", Écart: l.comptee ? ecartLigne(l) : "", "Valeur écart": valeurEcartLigne(l),
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, feuille, `Inventaire ${inv!.numero}`);
    XLSX.writeFile(wb, `inventaire-${inv!.numero}-ecarts.xlsx`);
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Édition des écarts" subtitle="Comparez les quantités comptées aux quantités théoriques."
        actions={<PrimaryButton icon={<ArrowDownload20Regular />} disabled={!lignes.length || !autorise} onClick={exporter}>Exporter vers Excel</PrimaryButton>} />
      {inv && !inv.express && <ProcessStepper numero={inv.numero} statut={inv.statut} />}

      <Surface className="no-print">
        <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-5">
          <InventairePicker value={numero} onChange={setNumero} filtre={(i) => i.statut !== "EPURE"} />
          <Field label="Trier par"><Select value={c.tri} onChange={set("tri")}><option value="article">Code article</option><option value="designation">Désignation</option><option value="ecart">Plus gros écart</option></Select></Field>
          <Field label="Quantité théorique"><Select value={c.quantite} onChange={set("quantite")}><option value="tous">Toutes</option><option value="non_nul">Non nulle</option><option value="nul">Nulle</option></Select></Field>
          <Field label="Saisie"><Select value={c.saisie} onChange={set("saisie")}><option value="toutes">Toutes</option><option value="saisies">Saisies</option><option value="non_saisies">Non saisies</option></Select></Field>
          <Field label="Écart"><Select value={c.ecart} onChange={set("ecart")}><option value="tous">Tous</option><option value="avec">Avec écart</option><option value="sans">Sans écart</option><option value="negatif">Manquants</option><option value="positif">Excédents</option></Select></Field>
        </div>
      </Surface>

      {inv && !autorise && <MessageBar intent="warning"><MessageBarBody>Votre profil ne permet pas de consulter les quantités théoriques ni les écarts.</MessageBarBody></MessageBar>}
      {q.isError && <MessageBar intent="error"><MessageBarBody>{(q.error as Error).message}</MessageBarBody></MessageBar>}

      {inv && autorise && (
        <>
          <div className="xg-tablewrap">
            <Table size="small" aria-label={`Écarts de l'inventaire ${inv.numero}`} style={{ minWidth: "max-content", width: "100%" }}>
              <TableHeader><TableRow>
                <TableHeaderCell>Article</TableHeaderCell><TableHeaderCell>Désignation</TableHeaderCell>
                {["PU", "Théorique", "Compté", "Écart", "Val. écart"].map((h) => <TableHeaderCell key={h} style={{ justifyContent: "flex-end" }}>{h}</TableHeaderCell>)}
              </TableRow></TableHeader>
              <TableBody>
                {!lignes.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucun article ne correspond à ces critères.</TableCell></TableRow>}
                {lignes.map((l) => {
                  const e = ecartLigne(l);
                  return (
                    <TableRow key={l.article}>
                      <TableCell>{l.article}</TableCell><TableCell>{l.designation}</TableCell>
                      <TableCell style={{ justifyContent: "flex-end" }}>{fmt(l.pu)}</TableCell>
                      <TableCell style={{ justifyContent: "flex-end" }}>{fmt(sumEtats(l.theorique))}</TableCell>
                      <TableCell style={{ justifyContent: "flex-end" }}>{l.comptee ? fmt(sumEtats(l.comptee)) : <span className="text-muted">non saisi</span>}</TableCell>
                      <TableCell style={{ justifyContent: "flex-end", color: e < 0 ? "var(--danger)" : e > 0 ? "var(--ok)" : undefined, fontWeight: e ? 600 : undefined }}>{l.comptee ? signe(e) : ""}</TableCell>
                      <TableCell style={{ justifyContent: "flex-end" }}>{l.comptee ? signe(valeurEcartLigne(l)) : ""}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <div className="xg-total flex flex-wrap justify-end gap-x-8 gap-y-1" aria-label="Totaux">
            <span><span className="text-muted">Articles affichés </span><strong>{lignes.length}</strong></span>
            <span><span className="text-muted">Valeur de l&apos;inventaire </span><strong>{fmt(lignes.reduce((s, l) => s + valeurInventaireLigne(l), 0))}</strong></span>
            <span><span className="text-muted">Valeur des écarts </span><strong style={{ color: totaux.valEcart < 0 ? "var(--danger)" : undefined }}>{signe(totaux.valEcart)}</strong></span>
          </div>
        </>
      )}
    </div>
  );
}
