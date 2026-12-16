"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button, Field, Input, MessageBar, MessageBarBody, MessageBarTitle, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { Print20Regular, Save20Regular, Search20Regular } from "@fluentui/react-icons";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth/context";
import { useInventaire, useReferentiel, useRefreshInventaires, useStock } from "@/lib/hooks";
import { useHotkeys } from "@/lib/useHotkeys";
import { useNumero } from "@/lib/useNumero";
import { emptyEtats, sumEtats } from "@/domain/rules";
import type { Article, Depot, Etablissement, Inventaire, StockLigne } from "@/domain/types";
import { ConfirmDialog } from "../ConfirmDialog";
import { DataGrid, type Col } from "../DataGrid";
import { LookupField } from "../LookupField";
import { StatusBadge } from "../StatusBadge";
import { useToast } from "../Toast";
import { PageHeader, PrimaryButton, SecondaryButton, Surface } from "../ui";
import { aujourdhui, fmt } from "./Page";

/** Inventaire express (guide II.1.1) : saisie rapide sans préparation, rappel des brouillons non validés. */
export function Express() {
  const [numero, setNumero] = useNumero();
  const q = useInventaire(numero);
  const etabs = useReferentiel("etablissements");
  const depots = useReferentiel("depots");
  const articles = useReferentiel("articles");
  const stock = useStock();

  const [n, setN] = useState("");
  const [erreurInterroger, setErreurInterroger] = useState<string | null>(null);
  const interroger = useMutation({
    mutationFn: async () => {
      const inv = await api.inventaires.get(Number(n));
      if (!inv.express) throw new Error(`L'inventaire n° ${inv.numero} n'est pas un inventaire express.`);
      if (inv.statut === "VALIDE" || inv.statut === "EPURE") throw new Error(`L'inventaire express n° ${inv.numero} est déjà clos.`);
      return inv;
    },
    onSuccess: (inv) => { setErreurInterroger(null); setNumero(inv.numero); },
    onError: (e) => setErreurInterroger(e instanceof Error ? e.message : "Recherche impossible."),
  });

  const erreurRefs = [q, etabs, depots, articles, stock].find((r) => r.isError);
  if (erreurRefs) return <p role="alert" className="text-danger">{(erreurRefs.error as Error).message}</p>;
  const pret = etabs.data && depots.data && articles.data && stock.data;
  const inv = numero != null ? q.data : undefined;
  const invInvalide = !!inv && (!inv.express || inv.statut === "VALIDE" || inv.statut === "EPURE");

  return (
    <div className="space-y-5">
      <PageHeader title="Inventaire express" subtitle="Comptage rapide en fin de journée : saisissez les quantités comptées, l'écart se calcule."
        badge={inv && !invInvalide ? <StatusBadge statut={inv.statut} /> : undefined} />

      <Surface className="no-print">
        <div className="flex flex-wrap items-end gap-3 p-5">
          <Field label="Rappeler une saisie non validée">
            <Input type="number" min={1} value={n} placeholder="N° inventaire"
              onChange={(_, d) => setN(d.value)} onKeyDown={(e) => { if (e.key === "Enter" && n && !interroger.isPending) { setErreurInterroger(null); interroger.mutate(); } }} />
          </Field>
          <Button appearance="outline" shape="circular" icon={<Search20Regular />} disabled={!n || interroger.isPending}
            onClick={() => { setErreurInterroger(null); interroger.mutate(); }}>Interroger</Button>
          {numero != null && <Button appearance="subtle" shape="circular" onClick={() => setNumero(undefined)}>Nouvelle saisie</Button>}
        </div>
      </Surface>

      {erreurInterroger && <MessageBar intent="error" role="alert"><MessageBarBody><MessageBarTitle>Recherche impossible</MessageBarTitle>{erreurInterroger}</MessageBarBody></MessageBar>}
      {numero != null && q.isError && <MessageBar intent="error"><MessageBarBody>{(q.error as Error).message}</MessageBarBody></MessageBar>}
      {numero != null && q.isLoading && <p className="text-muted">Chargement…</p>}
      {invInvalide && <MessageBar intent="warning"><MessageBarBody>L&apos;inventaire n° {inv!.numero} n&apos;est pas un inventaire express modifiable.</MessageBarBody></MessageBar>}

      {pret && numero == null && (
        <ExpressEditeur key="new" etabs={etabs.data!} depots={depots.data!} articles={articles.data!} stock={stock.data!} onSaved={setNumero} />
      )}
      {pret && inv && !invInvalide && (
        <ExpressEditeur key={inv.numero} inv={inv} etabs={etabs.data!} depots={depots.data!} articles={articles.data!} stock={stock.data!}
          onSaved={setNumero} onNew={() => setNumero(undefined)} />
      )}
    </div>
  );
}

type Row = {
  article: string; designation: string; depot: string; dateReleve: string;
  unite: string; theorique: number; quantite: number; ecart: number | null;
};

const vide = (depot = "", date = ""): Row => ({
  article: "", designation: "", depot, dateReleve: date, unite: "", theorique: NaN, quantite: NaN, ecart: null,
});
const ecartDe = (q: number, t: number) => (Number.isFinite(q) && Number.isFinite(t) ? q - t : null);
const signe = (n: number) => `${n > 0 ? "+" : ""}${fmt(n)}`;

interface EditeurProps {
  inv?: Inventaire;
  etabs: Etablissement[]; depots: Depot[]; articles: Article[]; stock: StockLigne[];
  onSaved(numero: number): void;
  onNew?(): void;
}

function ExpressEditeur({ inv, etabs, depots, articles, stock, onSaved, onNew }: EditeurProps) {
  const { user } = useAuth();
  const toast = useToast();
  const refresh = useRefreshInventaires();

  const [etab, setEtab] = useState(inv?.etablissement ?? user?.etablissement ?? "");
  const [depot, setDepot] = useState(inv?.depot ?? "");
  const [date, setDate] = useState(inv?.date ?? aujourdhui());
  const [commentaire, setCommentaire] = useState(inv?.commentaire ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    inv
      ? inv.lignes.map((l) => {
          const theorique = sumEtats(l.theorique);
          return {
            article: l.article, designation: l.designation, depot: inv.depot, dateReleve: l.dateReleve ?? inv.date,
            unite: l.unite, theorique, quantite: l.comptee?.STOCK ?? NaN,
            ecart: l.comptee ? ecartDe(l.comptee.STOCK ?? 0, theorique) : null,
          };
        })
      : [vide()],
  );
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmAnnuler, setConfirmAnnuler] = useState(false);

  const enStock = articles.filter((a) => a.tenuEnStock);
  const theo = (d: string, code: string) => sumEtats(stock.find((s) => s.depot === d && s.article === code)?.parEtat ?? emptyEtats());
  const depotsEtab = depots.filter((d) => d.etablissement === etab).map((d) => ({ code: d.code, label: d.libelle }));

  const choisirDepot = (code: string) => {
    setDepot(code);
    setRows((rs) => rs.map((r) => {
      if (!r.article) return { ...r, depot: code };
      const t = theo(code, r.article);
      return { ...r, depot: code, theorique: t, ecart: ecartDe(r.quantite, t) };
    }));
  };
  const choisirDate = (v: string) => {
    const ancienne = date;
    setDate(v);
    setRows((rs) => rs.map((r) => (!r.dateReleve || r.dateReleve === ancienne ? { ...r, dateReleve: v } : r)));
  };

  const cols: Col<Row>[] = [
    { key: "article", header: "Code article", kind: "lookup", items: enStock.map((a) => ({ code: a.code, label: a.designation })), width: "11rem" },
    { key: "designation", header: "Désignation", kind: "readonly" },
    { key: "depot", header: "Dépôt", kind: "readonly", width: "5.5rem" },
    { key: "dateReleve", header: "Date relevé", kind: "text", width: "8.5rem" },
    { key: "unite", header: "Unité", kind: "readonly", width: "5rem" },
    { key: "theorique", header: "Théorique", kind: "readonly", width: "7rem", align: "right", format: (v) => (Number.isFinite(Number(v)) ? fmt(Number(v)) : "") },
    { key: "quantite", header: "Qté inventoriée", kind: "number", width: "7.5rem", align: "right" },
    { key: "ecart", header: "Écart", kind: "readonly", width: "6.5rem", align: "right", format: (v) => (v == null ? "" : signe(Number(v))) },
  ];

  const onCellChange = (row: Row, key: string): Row => {
    if (key === "article") {
      const a = articles.find((x) => x.code === row.article);
      if (!a) return { ...row, designation: "", unite: "", theorique: NaN, ecart: null };
      const t = theo(depot, a.code);
      return { ...row, designation: a.designation, unite: a.unite, depot, dateReleve: row.dateReleve || date, theorique: t, ecart: ecartDe(row.quantite, t) };
    }
    if (key === "quantite") return { ...row, ecart: ecartDe(row.quantite, row.theorique) };
    return row;
  };

  const remplies = rows.filter((r) => r.article);
  const valides = remplies.filter((r) => Number.isFinite(r.quantite));
  const doublons = valides.filter((r, i) => valides.findIndex((x) => x.article === r.article) !== i);

  function messageErreur(): string | null {
    if (!etab) return "L'établissement est obligatoire.";
    if (!depot) return "Le dépôt est obligatoire.";
    if (!date) return "La date de relevé est obligatoire.";
    if (!remplies.length) return "Saisissez au moins un article.";
    const inconnu = remplies.find((r) => !articles.some((a) => a.code === r.article));
    if (inconnu) return `Article inconnu : ${inconnu.article}.`;
    const horsStock = remplies.find((r) => !articles.find((a) => a.code === r.article)?.tenuEnStock);
    if (horsStock) return `${horsStock.article} n'est pas tenu en stock : inventaire express impossible.`;
    const sansQte = remplies.find((r) => !Number.isFinite(r.quantite));
    if (sansQte) return `Quantité manquante pour ${sansQte.article}.`;
    const negative = remplies.find((r) => r.quantite < 0);
    if (negative) return `Quantité négative interdite pour ${negative.article}.`;
    if (doublons.length) return `Article saisi plusieurs fois : ${doublons[0].article}.`;
    if (commentaire.length > 30) return "Commentaire limité à 30 caractères.";
    return null;
  }

  const save = useMutation({
    mutationFn: () => api.inventaires.express({
      numero: inv?.numero, etablissement: etab, depot, date, commentaire: commentaire || undefined,
      lignes: remplies.map((r) => ({ article: r.article, quantite: r.quantite, dateReleve: r.dateReleve || date })),
    }),
    onSuccess: async (x) => {
      await refresh();
      toast.ok(`Inventaire express n° ${x.numero} enregistré.`);
      if (!inv) onSaved(x.numero);
    },
    onError: (e) => setErreur(e instanceof Error ? e.message : "Enregistrement impossible."),
  });

  const enregistrer = () => {
    if (save.isPending) return;
    const m = messageErreur();
    if (m) { setErreur(m); return; }
    setErreur(null);
    save.mutate();
  };
  useHotkeys({ onSave: enregistrer });

  const annuler = useMutation({
    mutationFn: () => api.inventaires.annulerExpress(inv!.numero),
    onSuccess: async () => {
      await refresh();
      toast.ok(`Saisie express n° ${inv!.numero} annulée.`);
      setConfirmAnnuler(false);
      onNew?.();
    },
    onError: (e) => { setErreur(e instanceof Error ? e.message : "Annulation impossible."); setConfirmAnnuler(false); },
  });

  return (
    <div className="space-y-5">
      <div className="no-print space-y-5">
        <Surface>
          <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-5">
            <Field label="Inventaire N°"><Input readOnly value={inv ? String(inv.numero) : ""} placeholder="Attribué à l'enregistrement" /></Field>
            <LookupField label="Établissement" required value={etab} onChange={setEtab} items={etabs.map((e) => ({ code: e.code, label: e.libelle }))} />
            <LookupField label="Dépôt" required value={depot} onChange={choisirDepot} items={depotsEtab} />
            <Field label="Date de relevé" required><Input type="date" value={date} onChange={(_, d) => choisirDate(d.value)} /></Field>
            <Field label={`Commentaire (${commentaire.length}/30)`}>
              <Input maxLength={30} value={commentaire} onChange={(_, d) => setCommentaire(d.value.slice(0, 30))} />
            </Field>
          </div>
        </Surface>

        {erreur && <MessageBar intent="error" role="alert"><MessageBarBody><MessageBarTitle>Enregistrement impossible</MessageBarTitle>{erreur}</MessageBarBody></MessageBar>}

        <DataGrid ariaLabel="Inventaire express" rows={rows} cols={cols} onChange={setRows}
          newRow={() => vide(depot, date)} onCellChange={onCellChange} />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-sm text-muted">
            {valides.length} article(s) saisi(s){doublons.length ? `, ${doublons.length} en double` : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button appearance="outline" shape="circular" icon={<Print20Regular />} disabled={!remplies.length}
              onClick={() => window.print()}>Imprimer les relevés</Button>
            {inv && <SecondaryButton danger disabled={annuler.isPending} onClick={() => setConfirmAnnuler(true)}>Annuler la saisie</SecondaryButton>}
            {inv && <Link href={`/inventaires/validation?n=${inv.numero}`}><Button appearance="outline" shape="circular">Aller à la validation</Button></Link>}
            <PrimaryButton icon={<Save20Regular />} disabled={save.isPending} onClick={enregistrer}>
              {save.isPending ? "Enregistrement…" : "Enregistrer (F10)"}
            </PrimaryButton>
          </div>
        </div>
      </div>

      {/* Édition des relevés saisis : visible uniquement à l'impression. */}
      <article className="hidden space-y-3 p-5 print:block">
        <header>
          <h2 className="text-lg font-semibold">Inventaire express{inv ? ` n° ${inv.numero}` : ""}</h2>
          <p>Établissement {etab} — Dépôt {depot} — Date de relevé {date}</p>
          {commentaire && <p>Commentaire : {commentaire}</p>}
        </header>
        <Table size="small" aria-label="Relevés saisis">
          <TableHeader><TableRow>
            {["Article", "Désignation", "Dépôt", "Date relevé", "Unité"].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
            <TableHeaderCell style={{ justifyContent: "flex-end" }}>Théorique</TableHeaderCell>
            <TableHeaderCell style={{ justifyContent: "flex-end" }}>Qté inventoriée</TableHeaderCell>
            <TableHeaderCell style={{ justifyContent: "flex-end" }}>Écart</TableHeaderCell>
          </TableRow></TableHeader>
          <TableBody>
            {remplies.map((r, i) => (
              <TableRow key={i}>
                <TableCell>{r.article}</TableCell><TableCell>{r.designation}</TableCell><TableCell>{r.depot}</TableCell>
                <TableCell>{r.dateReleve}</TableCell><TableCell>{r.unite}</TableCell>
                <TableCell style={{ justifyContent: "flex-end" }}>{Number.isFinite(r.theorique) ? fmt(r.theorique) : ""}</TableCell>
                <TableCell style={{ justifyContent: "flex-end" }}>{Number.isFinite(r.quantite) ? fmt(r.quantite) : ""}</TableCell>
                <TableCell style={{ justifyContent: "flex-end" }}>{r.ecart == null ? "" : signe(r.ecart)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </article>

      <ConfirmDialog open={confirmAnnuler} title="Annuler la saisie express" confirmLabel="Annuler la saisie" danger busy={annuler.isPending}
        onCancel={() => setConfirmAnnuler(false)} onConfirm={() => annuler.mutate()}>
        <p>La saisie express n° {inv?.numero} sera supprimée. Le stock n&apos;est pas modifié.</p>
      </ConfirmDialog>
    </div>
  );
}
