"use client";

import { useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Checkbox, Field, Input, MessageBar, MessageBarBody, MessageBarTitle } from "@fluentui/react-components";
import { messageErreur } from "@/lib/api/errors";
import { useAuth } from "@/modules";
import { inventairesService, useInventaire, useRefreshInventaires } from "@/modules";
import { useNumero } from "@/lib/useNumero";
import { useHotkeys } from "@/lib/useHotkeys";
import { ETATS, type Etat, type Inventaire } from "@/domain/types";
import { sumEtats } from "@/domain/rules";
import { DataGrid, type Col } from "../DataGrid";
import { useToast } from "../Toast";
import { PageHeader, PrimaryButton, Surface } from "../ui";
import { InventairePicker } from "./InventairePicker";
import { aujourdhui, fmt } from "./Page";
import { ProcessStepper } from "./ProcessStepper";

type Row = {
  article: string; designation: string; unite: string; theorique: number; ecart: number | null;
  STOCK: number; EXPO: number; AVARIE: number; CASSE: number;
};
const num = (n: number) => (Number.isFinite(n) ? n : 0);
const touche = (r: Row) => ETATS.some((e) => Number.isFinite(r[e]));

function calcEcart(r: Row): number | null {
  return touche(r) ? ETATS.reduce((s, e) => s + num(r[e]), 0) - r.theorique : null;
}

function toRows(i: Inventaire): Row[] {
  return i.lignes.map((l) => {
    const base = { article: l.article, designation: l.designation, unite: l.unite, theorique: sumEtats(l.theorique) };
    const q = Object.fromEntries(ETATS.map((e) => [e, l.comptee ? l.comptee[e] : NaN])) as Record<Etat, number>;
    return { ...base, ...q, ecart: null, } as Row;
  }).map((r) => ({ ...r, ecart: calcEcart(r) }));
}

/** Saisie des relevés par critères : plusieurs agents peuvent se répartir les articles. */
export function Releves() {
  const [numero, setNumero] = useNumero();
  const q = useInventaire(numero);
  return (
    <div className="space-y-5">
      <PageHeader title="Saisie des relevés" subtitle="Renseignez les quantités comptées par état : stock, expo, avarie, casse." />
      <Surface className="no-print">
        <div className="p-5 sm:max-w-xl">
          <InventairePicker value={numero} onChange={setNumero} filtre={(i) => i.statut !== "VALIDE" && i.statut !== "EPURE" && !i.express} vide="Aucun inventaire ouvert. Préparez-en un d'abord." />
        </div>
      </Surface>
      {q.isError && <MessageBar intent="error"><MessageBarBody>{(q.error as Error).message}</MessageBarBody></MessageBar>}
      {q.data && <Editeur key={`${q.data.numero}-${q.dataUpdatedAt}`} inv={q.data} />}
    </div>
  );
}

function Editeur({ inv }: { inv: Inventaire }) {
  const { can } = useAuth();
  const toast = useToast();
  const refresh = useRefreshInventaires();
  const voirTheo = can("voirTheorique");

  const [rows, setRows] = useState<Row[]>(() => toRows(inv));
  const modifies = useRef(new Set<string>());
  const [nModifies, setNModifies] = useState(0);
  const [dateReleve, setDateReleve] = useState(aujourdhui());
  const [du, setDu] = useState(""); const [au, setAu] = useState("");
  const [recherche, setRecherche] = useState("");
  const [nonSaisies, setNonSaisies] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const visibles = useMemo(() => rows.filter((r) =>
    (!du || r.article >= du.toUpperCase()) && (!au || r.article <= au.toUpperCase()) &&
    (!recherche || `${r.article} ${r.designation}`.toLowerCase().includes(recherche.toLowerCase())) &&
    (!nonSaisies || !touche(r))), [rows, du, au, recherche, nonSaisies]);

  const cols: Col<Row>[] = [
    { key: "article", header: "Article", kind: "readonly", width: "7rem" },
    { key: "designation", header: "Désignation", kind: "readonly" },
    { key: "unite", header: "Unité", kind: "readonly", width: "5rem" },
    ...(voirTheo ? [{ key: "theorique", header: "Théorique", kind: "readonly", width: "6.5rem", align: "right", format: (v: unknown) => fmt(Number(v)) } as Col<Row>] : []),
    ...ETATS.map((e): Col<Row> => ({ key: e, header: { STOCK: "Stock", EXPO: "Expo", AVARIE: "Avarie", CASSE: "Casse" }[e], kind: "number", width: "6.5rem", align: "right" })),
    ...(voirTheo ? [{ key: "ecart", header: "Écart", kind: "readonly", width: "6rem", align: "right", format: (v: unknown) => (v == null ? "" : `${Number(v) > 0 ? "+" : ""}${fmt(Number(v))}`) } as Col<Row>] : []),
  ];

  const save = useMutation({
    mutationFn: () => {
      const releves = rows.filter((r) => modifies.current.has(r.article) && touche(r)).map((r) => ({
        article: r.article, dateReleve,
        quantites: Object.fromEntries(ETATS.filter((e) => Number.isFinite(r[e])).map((e) => [e, r[e]])),
      }));
      if (!releves.length) throw new Error("Aucune quantité à enregistrer.");
      return inventairesService.saisirReleves(inv.numero, releves);
    },
    onSuccess: async () => { await refresh(); modifies.current.clear(); setNModifies(0); toast.ok("Relevés enregistrés."); },
    onError: (e) => setErreur(messageErreur(e, "Enregistrement impossible.")),
  });

  useHotkeys({ onSave: () => { if (nModifies && !save.isPending) { setErreur(null); save.mutate(); } } });

  const saisies = rows.filter(touche).length;
  return (
    <div className="space-y-5">
      <ProcessStepper numero={inv.numero} statut={inv.statut} />
      <Surface className="no-print">
        <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-5">
          <Field label="Date de relevé" required><Input type="date" value={dateReleve} onChange={(_, d) => setDateReleve(d.value)} /></Field>
          <Field label="Article de"><Input value={du} onChange={(_, d) => setDu(d.value)} /></Field>
          <Field label="à"><Input value={au} onChange={(_, d) => setAu(d.value)} /></Field>
          <Field label="Rechercher"><Input value={recherche} onChange={(_, d) => setRecherche(d.value)} placeholder="Code ou désignation" /></Field>
          <Field label="Affichage"><Checkbox label="Non saisis seulement" checked={nonSaisies} onChange={(_, d) => setNonSaisies(!!d.checked)} /></Field>
        </div>
      </Surface>

      {erreur && <MessageBar intent="error" role="alert"><MessageBarBody><MessageBarTitle>Enregistrement impossible</MessageBarTitle>{erreur}</MessageBarBody></MessageBar>}
      {!visibles.length && <p className="text-muted">Aucun article ne correspond à ces critères.</p>}
      {!!visibles.length && (
        <DataGrid
          ariaLabel="Relevés d'inventaire" rows={visibles} cols={cols} canDelete={false}
          onChange={(next) => setRows((all) => all.map((r) => next.find((n) => n.article === r.article) ?? r))}
          onCellChange={(row, key) => {
            if (ETATS.includes(key as Etat)) { modifies.current.add(row.article); setNModifies(modifies.current.size); }
            return { ...row, ecart: calcEcart(row) };
          }}
        />
      )}
      <div className="no-print flex items-center justify-between border-t border-line pt-4">
        <p className="text-sm text-muted">{saisies} / {rows.length} articles saisis{nModifies ? `, ${nModifies} modification(s) non enregistrée(s)` : ""}</p>
        <PrimaryButton disabled={!nModifies || save.isPending} onClick={() => { setErreur(null); save.mutate(); }}>{save.isPending ? "Enregistrement en cours" : "Enregistrer les relevés"}</PrimaryButton>
      </div>
    </div>
  );
}
