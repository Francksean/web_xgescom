"use client";

import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import { useMutation } from "@tanstack/react-query";
import { Button, Field, Input, MessageBar, MessageBarBody, MessageBarTitle, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { ArrowUpload20Regular } from "@fluentui/react-icons";
import { api } from "@/lib/api";
import { useInventaire, useRefreshInventaires } from "@/lib/hooks";
import { useNumero } from "@/lib/useNumero";
import { analyserChargement, type AnalyseChargement } from "@/domain/chargement";
import { useToast } from "../Toast";
import { PageHeader, PrimaryButton, Surface } from "../ui";
import { InventairePicker } from "./InventairePicker";
import { aujourdhui, fmt } from "./Page";

const SEPARATEURS = [{ v: ";", l: "Point-virgule ( ; )" }, { v: ",", l: "Virgule ( , )" }, { v: "\t", l: "Tabulation" }, { v: "|", l: "Barre verticale ( | )" }];

/** Charge des relevés depuis un fichier Excel ou CSV : colonne A = code article, colonne B = quantité inventoriée. */
export function Chargement() {
  const [numero, setNumero] = useNumero();
  const inv = useInventaire(numero).data;
  const toast = useToast();
  const refresh = useRefreshInventaires();
  const fichier = useRef<HTMLInputElement>(null);

  const [date, setDate] = useState(aujourdhui());
  const [sep, setSep] = useState(";");
  const [debut, setDebut] = useState(1);
  const [nom, setNom] = useState("");
  const [lignes, setLignes] = useState<unknown[][] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  // L'analyse est dérivée : changer la ligne de début la met à jour sans relire le fichier.
  const analyse: AnalyseChargement | null = lignes && inv
    ? analyserChargement(lignes, debut, new Set(inv.lignes.map((l) => l.article))) : null;

  async function lire(f: File) {
    setErreur(null);
    try {
      const estCsv = /\.(csv|txt)$/i.test(f.name);
      const wb = estCsv ? XLSX.read(await f.text(), { type: "string", FS: sep, raw: true }) : XLSX.read(await f.arrayBuffer(), { type: "array" });
      setLignes(XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, blankrows: false, defval: "" }));
      setNom(f.name);
    } catch { setLignes(null); setErreur("Fichier illisible. Utilisez un fichier Excel (.xlsx) ou CSV."); }
  }

  const charger = useMutation({
    mutationFn: () => api.inventaires.saisirReleves(inv!.numero, analyse!.valides.map((v) => ({ article: v.article, dateReleve: date, quantites: { STOCK: v.quantite } }))),
    onSuccess: async () => { await refresh(); toast.ok(`${analyse!.valides.length} relevé(s) chargé(s).`); setLignes(null); setNom(""); },
    onError: (e) => setErreur(e instanceof Error ? e.message : "Chargement impossible."),
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Chargement des relevés" subtitle="Importez un fichier Excel ou CSV : code article en colonne A, quantité inventoriée en colonne B." />
      <Surface>
        <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
          <InventairePicker value={numero} onChange={(n) => { setNumero(n); setLignes(null); }} filtre={(i) => i.statut !== "VALIDE" && i.statut !== "EPURE"} />
          <Field label="Date de relevé" required><Input type="date" value={date} onChange={(_, d) => setDate(d.value)} /></Field>
          <Field label="Séparateur (CSV)" hint="Ignoré pour les fichiers Excel.">
            <Select value={sep} onChange={(_, d) => { setSep(d.value); setLignes(null); setNom(""); }}>{SEPARATEURS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}</Select>
          </Field>
          <Field label="Commencer à la ligne n°" hint="Mettez 2 si la première ligne contient des en-têtes.">
            <Input type="number" min={1} value={String(debut)} onChange={(_, d) => setDebut(Math.max(1, Number(d.value) || 1))} />
          </Field>
          <Field label="Fichier" required className="sm:col-span-1 xl:col-span-2">
            <div className="flex items-center gap-2">
              <Button appearance="outline" shape="circular" icon={<ArrowUpload20Regular />} disabled={!inv} onClick={() => fichier.current?.click()}>Choisir un fichier</Button>
              <span className="truncate text-sm text-muted">{nom || "Aucun fichier sélectionné"}</span>
              <input ref={fichier} type="file" accept=".xlsx,.xls,.csv,.txt" hidden onChange={(e) => e.target.files?.[0] && lire(e.target.files[0])} />
            </div>
          </Field>
        </div>
      </Surface>

      {erreur && <MessageBar intent="error" role="alert"><MessageBarBody><MessageBarTitle>Chargement impossible</MessageBarTitle>{erreur}</MessageBarBody></MessageBar>}

      {analyse && (
        <Surface>
          <div className="space-y-4 p-5" role="region" aria-label="Aperçu du chargement">
            <h2 className="text-base font-semibold">Aperçu</h2>
            <p>{analyse.total} ligne(s) lue(s) : {analyse.valides.length} article(s) valide(s), <span className={analyse.erreurs.length ? "text-danger" : ""}>{analyse.erreurs.length} rejetée(s)</span>.</p>
            {analyse.erreurs.length > 0 && (
              <div className="xg-tablewrap max-h-64">
                <Table size="small" aria-label="Lignes rejetées">
                  <TableHeader><TableRow><TableHeaderCell style={{ width: 80 }}>Ligne</TableHeaderCell><TableHeaderCell style={{ width: 140 }}>Code</TableHeaderCell><TableHeaderCell>Motif</TableHeaderCell></TableRow></TableHeader>
                  <TableBody>{analyse.erreurs.map((e) => <TableRow key={e.ligne}><TableCell>{e.ligne}</TableCell><TableCell>{e.code}</TableCell><TableCell>{e.message}</TableCell></TableRow>)}</TableBody>
                </Table>
              </div>
            )}
            {analyse.valides.length > 0 && <p className="text-sm text-muted">Quantité totale chargée : {fmt(analyse.valides.reduce((s, v) => s + v.quantite, 0))}. Ces quantités remplacent les relevés déjà saisis pour ces articles. Les lignes rejetées ne sont pas chargées.</p>}
            <div className="flex justify-end">
              <PrimaryButton disabled={!analyse.valides.length || charger.isPending} onClick={() => { setErreur(null); charger.mutate(); }}>{charger.isPending ? "Chargement en cours" : `Charger ${analyse.valides.length} relevé(s)`}</PrimaryButton>
            </div>
          </div>
        </Surface>
      )}
    </div>
  );
}
