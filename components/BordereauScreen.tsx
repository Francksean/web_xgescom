"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type BordereauDraft } from "@/lib/api";
import { useReferentiel, useStock } from "@/lib/hooks";
import { useAuth } from "@/lib/auth/context";
import { useHotkeys } from "@/lib/useHotkeys";
import { appliquerBordereau, bordereauModifiable, controleStock, sumEtats, totalBordereau } from "@/domain/rules";
import { ligneVide, recalculer, validerEntete, validerLignes, type Ligne } from "@/domain/bordereau-form";
import { ETATS, ETAT_LABEL, type Article, type Depot, type EtatBordereau, type StockLigne, type TypeBordereau } from "@/domain/types";
import { Button, Field, Input, MessageBar, MessageBarBody, MessageBarTitle, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { ArrowLeft20Regular, ArrowRight20Regular, Checkmark20Regular } from "@fluentui/react-icons";
import { ActionBar, type Action } from "./ActionBar";
import { PageHeader, PrimaryButton, Surface } from "./ui";
import { DataGrid, type Col } from "./DataGrid";
import { LookupField } from "./LookupField";
import { StatusBadge } from "./StatusBadge";
import { Stepper, type Step } from "./Stepper";
import { useToast } from "./Toast";

const fmt = (n: number) => n.toLocaleString("fr-FR");
const aujourdhui = () => new Date().toISOString().slice(0, 10);

interface Source { id?: string; numero?: number; etatBordereau?: EtatBordereau; draft: BordereauDraft }

/** Charge le bordereau (id), ou le brouillon issu d'une duplication / transformation, ou un brouillon vierge. */
export function BordereauScreen({ id, from, type }: { id?: string; from?: string; type?: string }) {
  const refs = {
    articles: useReferentiel("articles"), depots: useReferentiel("depots"), etabs: useReferentiel("etablissements"),
    types: useReferentiel("typesBordereau"), fournisseurs: useReferentiel("fournisseurs"),
  };
  const stock = useStock();
  const { user } = useAuth();

  const src = useQuery({
    queryKey: ["bordereau-src", id ?? from ?? "new", type ?? ""],
    gcTime: 0,
    queryFn: async (): Promise<Source> => {
      if (id) { const b = await api.bordereaux.get(id); const { id: i, numero, etatBordereau, ...rest } = b; return { id: i, numero, etatBordereau, draft: rest }; }
      if (from) return { draft: type ? await api.bordereaux.transformer(from, type) : await api.bordereaux.dupliquer(from) };
      return { draft: { etablissement: user?.etablissement ?? "01", type: "", depot: "", date: aujourdhui(), lignes: [] } };
    },
  });

  const erreur = [src, stock, ...Object.values(refs)].find((q) => q.isError);
  if (erreur) return <p role="alert" className="text-danger">{(erreur.error as Error).message}</p>;
  if (!src.data || !stock.data || Object.values(refs).some((q) => !q.data)) return <p className="text-muted">Chargement…</p>;

  return (
    <Editor
      key={`${id ?? from ?? "new"}-${src.dataUpdatedAt}`} source={src.data} stock={stock.data}
      articles={refs.articles.data!} depots={refs.depots.data!} types={refs.types.data!}
      etabs={refs.etabs.data!.map((e) => ({ code: e.code, label: e.libelle }))}
      fournisseurs={refs.fournisseurs.data!.map((f) => ({ code: f.code, label: f.libelle }))}
    />
  );
}

interface EditorProps {
  source: Source; stock: StockLigne[]; articles: Article[]; depots: Depot[]; types: TypeBordereau[];
  etabs: { code: string; label: string }[]; fournisseurs: { code: string; label: string }[];
}

function Editor({ source, stock, articles, depots, types, etabs, fournisseurs }: EditorProps) {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { can } = useAuth();
  const { id, numero, etatBordereau, draft } = source;

  const typeDe = (c: string) => types.find((t) => t.code === c);
  const art = (c: string) => articles.find((a) => a.code === c);

  const [editing, setEditing] = useState(!id);
  const [h, setH] = useState({ ...draft, commentaire: draft.commentaire ?? "", numDoc: draft.numDoc ?? "", depotDest: draft.depotDest ?? "", numeroMarche: draft.numeroMarche ?? "", fournisseur: draft.fournisseur ?? "" });
  const [lignes, setLignes] = useState<Ligne[]>(() =>
    draft.lignes.map((l) => recalculer({ ...l, montant: 0 }, typeDe(draft.type), art(l.article))));
  const [sel, setSel] = useState(0);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [cible, setCible] = useState("");
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);

  const type = typeDe(h.type);
  const lecture = !editing;
  const modifiable = !!id && etatBordereau !== undefined && bordereauModifiable(etatBordereau);

  const depotsEtab = depots.filter((d) => d.etablissement === h.etablissement).map((d) => ({ code: d.code, label: d.libelle }));
  const set = <K extends keyof typeof h>(k: K, v: (typeof h)[K]) => setH((x) => ({ ...x, [k]: v }));

  const onType = (code: string) => {
    const t = typeDe(code);
    setH((x) => ({ ...x, type: code }));
    setLignes((ls) => ls.map((l) => recalculer(l, t, art(l.article))));
  };
  const onDepot = (code: string) => {
    setLignes((ls) => ls.map((l) => (l.depot === h.depot || !l.article ? { ...l, depot: code } : l)));
    set("depot", code);
  };

  // Stock de référence : en modification, on neutralise d'abord l'effet de la version enregistrée.
  const base = useMemo(() => {
    const ancien = id ? typeDe(draft.type) : undefined;
    return ancien ? appliquerBordereau(ancien, { lignes: draft.lignes, depotDest: draft.depotDest }, stock, true) : stock;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stock, id]);

  const rowErrors = useMemo(() => {
    if (!type || lecture) return {};
    const idx: number[] = [];
    const sel = lignes.filter((l, i) => { const ok = l.article && Number.isFinite(l.quantite); if (ok) idx.push(i); return ok; });
    const out: Record<number, string> = {};
    for (const e of controleStock(type, sel, base)) out[idx[e.ligne]] = `${e.article} : disponible ${e.disponible}, demandé ${e.demande}`;
    return out;
  }, [type, lignes, base, lecture]);

  const save = useMutation({
    mutationFn: (b: BordereauDraft) => api.bordereaux.save(b),
    onSuccess: async (b) => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["stock"] }), qc.invalidateQueries({ queryKey: ["bordereaux"] }), qc.invalidateQueries({ queryKey: ["bordereau-src"] })]);
      toast.ok(`Bordereau n° ${b.numero} enregistré.`);
      router.push(confirm("Imprimer le bordereau ?") ? `/stock/bordereaux/${b.id}/imprimer` : `/stock/bordereaux/${b.id}`);
    },
    onError: (e) => setErreurs([e instanceof Error ? e.message : "Échec de l'enregistrement."]),
  });

  const erreursEntete = () => validerEntete(h, type, lignes);
  const erreursLignes = () => [...validerLignes(type, lignes, articles), ...Object.values(rowErrors).map((m) => `Stock insuffisant — ${m}`)];

  const enregistrer = () => {
    if (lecture || save.isPending) return;
    const e0 = erreursEntete(), e1 = erreursLignes();
    setErreurs([...e0, ...e1]);
    if (e0.length) { setStep(0); return; }
    if (e1.length) { setStep(1); return; }
    save.mutate({
      id, etablissement: h.etablissement, type: h.type, depot: h.depot, date: h.date,
      depotDest: type?.depotDestinataire ? h.depotDest : undefined,
      numeroMarche: type?.numeroMarche ? h.numeroMarche : undefined,
      numDoc: h.numDoc || undefined, commentaire: h.commentaire || undefined, fournisseur: h.fournisseur || undefined,
      lignes: lignes.filter((l) => l.article).map((l) => ({ article: l.article, designation: l.designation, depot: l.depot, etat: l.etat, quantite: l.quantite, unite: l.unite, pu: l.pu })),
    });
  };

  /** Passe à l'étape suivante seulement si l'étape courante est valide. */
  const suivant = () => {
    const errs = step === 0 ? erreursEntete() : erreursLignes();
    setErreurs(errs);
    if (errs.length) return;
    setStep(step + 1); setReached((r) => Math.max(r, step + 1));
  };
  useHotkeys({ onSave: editing ? enregistrer : undefined });

  const act = useMutation({
    mutationFn: (a: "annuler" | "cloturer") => (a === "annuler" ? api.bordereaux.annuler(id!) : api.bordereaux.cloturer(id!)),
    onSuccess: async (_b, a) => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["stock"] }), qc.invalidateQueries({ queryKey: ["bordereaux"] })]);
      toast.ok(a === "annuler" ? "Bordereau annulé." : "Bordereau clôturé.");
      qc.removeQueries({ queryKey: ["bordereau-src"] }); router.push("/stock/bordereaux");
    },
    onError: (e) => toast.erreur(e instanceof Error ? e.message : "Opération impossible."),
  });

  const articleItems = articles.filter((a) => a.tenuEnStock).map((a) => ({ code: a.code, label: a.designation }));
  const cols: Col<Ligne>[] = [
    { key: "article", header: "Code article", kind: "lookup", items: articleItems, width: "11rem" },
    { key: "designation", header: "Désignation", kind: "text", editable: (r) => !!art(r.article)?.divers },
    { key: "depot", header: "Dépôt", kind: "lookup", items: depotsEtab, width: "9rem" },
    { key: "etat", header: "État", kind: "select", items: ETATS.map((e) => ({ code: e, label: ETAT_LABEL[e] })), width: "7rem" },
    { key: "quantite", header: "Quantité", kind: "number", width: "7rem", align: "right" },
    { key: "unite", header: "Unité", kind: "readonly", width: "5rem" },
    { key: "pu", header: "PU", kind: "number", width: "8rem", align: "right", editable: () => !!type?.puEditable, format: (v) => fmt(Number(v) || 0) },
    { key: "montant", header: "Montant", kind: "readonly", width: "8rem", align: "right", format: (v) => fmt(Number(v) || 0) },
  ];

  const total = totalBordereau({ lignes });
  const actions: Action[] = editing
    ? [{ label: "Abandonner la saisie", onClick: () => (id ? setEditing(false) : router.push("/stock/bordereaux")) }]
    : [
        { label: "Modifier", onClick: () => setEditing(true), hidden: !modifiable },
        { label: "Dupliquer", onClick: () => router.push(`/stock/bordereaux/nouveau?from=${id}`) },
        { label: "Imprimer", onClick: () => router.push(`/stock/bordereaux/${id}/imprimer`) },
        { label: "Clôturer", onClick: () => confirm("Clôturer ce bordereau ? Il ne sera plus modifiable.") && act.mutate("cloturer"), hidden: !modifiable || !can("cloturerBordereau"), disabled: act.isPending },
        { label: "Annuler le bordereau", variant: "danger", onClick: () => confirm("Annuler ce bordereau ? Le stock sera rétabli.") && act.mutate("annuler"), hidden: !modifiable, disabled: act.isPending },
      ];

  const steps: Step[] = [
    { id: "infos", label: "Informations", hint: "Type, dépôt, date", error: step !== 0 && erreurs.length > 0 && erreursEntete().length > 0 },
    { id: "lignes", label: "Lignes", hint: `${lignes.filter((l) => l.article).length} article(s)`, error: step === 2 && erreurs.length > 0 && erreursLignes().length > 0 },
    { id: "verif", label: "Vérification", hint: "Relire et enregistrer" },
  ];
  const showEntete = lecture || step === 0;
  const showLignes = lecture || step === 1;

  return (
    <div className="space-y-5">
      <PageHeader
        title={id ? `Bordereau n° ${numero}` : "Nouveau bordereau"} badge={etatBordereau && <StatusBadge statut={etatBordereau} />}
        subtitle={editing ? "Renseignez les informations, saisissez les lignes, puis vérifiez avant d'enregistrer." : undefined}
        actions={<ActionBar actions={actions} />}
      />

      {editing && <Stepper steps={steps} current={step} reached={reached} onSelect={(i) => { setErreurs([]); setStep(i); }} />}

      {id && lecture && (
        <div className="no-print flex items-end gap-2">
          <Field label="Transformer en un autre type">
            <Select value={cible} onChange={(_, d) => setCible(d.value)}>
              <option value="">Choisir un type</option>
              {types.filter((t) => t.code !== h.type).map((t) => <option key={t.code} value={t.code}>{t.code} : {t.libelle}</option>)}
            </Select>
          </Field>
          <Button appearance="outline" shape="circular" disabled={!cible} onClick={() => router.push(`/stock/bordereaux/nouveau?from=${id}&type=${cible}`)}>Transformer</Button>
        </div>
      )}

      {erreurs.length > 0 && (
        <MessageBar intent="error" role="alert" layout="multiline">
          <MessageBarBody>
            <MessageBarTitle>À corriger avant de continuer</MessageBarTitle>
            <ul className="list-disc pl-5">{erreurs.map((e) => <li key={e}>{e}</li>)}</ul>
          </MessageBarBody>
        </MessageBar>
      )}

      {showEntete && (
        <Surface>
          <fieldset disabled={lecture || save.isPending} className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
            <legend className="sr-only">Informations du bordereau</legend>
            <LookupField label="Type de bordereau" required value={h.type} onChange={onType} items={types.map((t) => ({ code: t.code, label: t.libelle }))} disabled={!!id} />
            <LookupField label="Établissement" required value={h.etablissement} onChange={(v) => set("etablissement", v)} items={etabs} disabled={!!id} />
            <LookupField label="Dépôt" required value={h.depot} onChange={onDepot} items={depotsEtab} />
            <Field label="Date du bordereau" required>
              <Input type="date" value={h.date} onChange={(_, d) => set("date", d.value)} />
            </Field>
            {type?.depotDestinataire && <LookupField label="Dépôt destinataire" required value={h.depotDest} onChange={(v) => set("depotDest", v)} items={depotsEtab} />}
            {type?.numeroMarche && (
              <Field label="N° de marché" required><Input value={h.numeroMarche} onChange={(_, d) => set("numeroMarche", d.value)} /></Field>
            )}
            <Field label="N° document"><Input value={h.numDoc} onChange={(_, d) => set("numDoc", d.value)} placeholder="Ex. n° du bon de livraison" /></Field>
            {type?.puEditable && <LookupField label="Fournisseur" value={h.fournisseur} onChange={(v) => set("fournisseur", v)} items={fournisseurs} />}
            <Field label={`Commentaire (${h.commentaire.length}/30)`} className="sm:col-span-2">
              <Input maxLength={30} value={h.commentaire} onChange={(_, d) => set("commentaire", d.value)} />
            </Field>
          </fieldset>
        </Surface>
      )}

      {showLignes && (
        <>
          <DataGrid
            ariaLabel="Lignes du bordereau" rows={lignes} cols={cols} disabled={lecture || save.isPending}
            onChange={setLignes} newRow={() => ligneVide(h.depot)} onRowFocus={setSel} rowErrors={rowErrors}
            onCellChange={(row, key) => {
              const a = art(row.article);
              if (key === "article") return recalculer(a ? row : { ...row, designation: "", unite: "" }, type, a, true);
              return recalculer(row, type, a);
            }}
          />
          {Object.entries(rowErrors).length > 0 && (
            <ul className="text-sm text-danger" aria-live="polite">{Object.entries(rowErrors).map(([i, m]) => <li key={i}>Ligne {Number(i) + 1} — stock insuffisant : {m}</li>)}</ul>
          )}
          <div className="xg-total flex justify-end text-base"><span className="mr-2 text-muted">Total</span><strong>{fmt(total)}</strong></div>
          <InfosArticle ligne={lignes[sel]} base={base} depots={depots} etablissement={h.etablissement} />
        </>
      )}

      {editing && step === 2 && (
        <Surface>
          <div className="space-y-4 p-5" role="region" aria-label="Récapitulatif">
            <h2 className="text-base font-semibold">Vérifiez avant d&apos;enregistrer</h2>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Type", type ? `${type.code} : ${type.libelle}` : ""], ["Établissement", h.etablissement], ["Dépôt", h.depot],
                ["Date", h.date], ["Dépôt destinataire", type?.depotDestinataire ? h.depotDest : ""], ["N° de marché", type?.numeroMarche ? h.numeroMarche : ""],
                ["N° document", h.numDoc], ["Commentaire", h.commentaire],
              ].filter(([, v]) => v).map(([k, v]) => (<div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>))}
            </dl>
            <div className="xg-tablewrap">
              <Table size="small" aria-label="Lignes à enregistrer">
                <TableHeader><TableRow>
                  {["Article", "Désignation", "Dépôt", "État"].map((x) => <TableHeaderCell key={x}>{x}</TableHeaderCell>)}
                  {["Qté", "PU", "Montant"].map((x) => <TableHeaderCell key={x} style={{ justifyContent: "flex-end" }}>{x}</TableHeaderCell>)}
                </TableRow></TableHeader>
                <TableBody>
                  {lignes.filter((l) => l.article).map((l, i) => (
                    <TableRow key={i}><TableCell>{l.article}</TableCell><TableCell>{l.designation}</TableCell><TableCell>{l.depot}</TableCell><TableCell>{ETAT_LABEL[l.etat]}</TableCell>
                      <TableCell style={{ justifyContent: "flex-end" }}>{fmt(l.quantite)}</TableCell><TableCell style={{ justifyContent: "flex-end" }}>{fmt(l.pu)}</TableCell><TableCell style={{ justifyContent: "flex-end" }}>{fmt(l.montant)}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="xg-total flex justify-end text-base"><span className="mr-2 text-muted">Total</span><strong>{fmt(total)}</strong></div>
          </div>
        </Surface>
      )}

      {editing && (
        <div className="no-print flex items-center justify-between border-t border-line pt-4">
          <Button appearance="outline" shape="circular" icon={<ArrowLeft20Regular />} disabled={step === 0} onClick={() => { setErreurs([]); setStep(step - 1); }}>Précédent</Button>
          {step < 2
            ? <PrimaryButton icon={<ArrowRight20Regular />} iconPosition="after" onClick={suivant}>Suivant</PrimaryButton>
            : <PrimaryButton icon={<Checkmark20Regular />} onClick={enregistrer} disabled={save.isPending}>{save.isPending ? "Enregistrement en cours" : "Enregistrer (F10)"}</PrimaryButton>}
        </div>
      )}
    </div>
  );
}

/** Volet « Infos complémentaires sur l'article sélectionné ». */
function InfosArticle({ ligne, base, depots, etablissement }: { ligne?: Ligne; base: StockLigne[]; depots: Depot[]; etablissement: string }) {
  if (!ligne?.article) return <p className="text-sm text-muted">Sélectionnez une ligne pour voir le stock de l&apos;article.</p>;
  const s = base.find((x) => x.depot === ligne.depot && x.article === ligne.article);
  const dispo = s ? s.parEtat.STOCK - s.reserve : 0;
  const dep = depots.filter((d) => d.etablissement === etablissement);
  return (
    <Surface>
      <div className="p-5" role="region" aria-label="Informations complémentaires sur l'article">
        <h2 className="mb-3 font-semibold">Article {ligne.article}, stock du dépôt {ligne.depot}</h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-6">
          {ETATS.map((e) => (<div key={e}><dt className="text-xs text-muted">{ETAT_LABEL[e]}</dt><dd className="font-medium">{fmt(s?.parEtat[e] ?? 0)}</dd></div>))}
          <div><dt className="text-xs text-muted">Réserve</dt><dd className="font-medium">{fmt(s?.reserve ?? 0)}</dd></div>
          <div><dt className="text-xs text-muted">Disponible</dt><dd className="font-semibold text-accent">{fmt(dispo)}</dd></div>
        </dl>
        <div className="xg-tablewrap mt-4">
          <Table size="small" aria-label="Stock par dépôt">
            <TableHeader><TableRow><TableHeaderCell>Dépôt de l&apos;établissement</TableHeaderCell><TableHeaderCell style={{ justifyContent: "flex-end" }}>Stock</TableHeaderCell><TableHeaderCell style={{ justifyContent: "flex-end" }}>Réserve</TableHeaderCell></TableRow></TableHeader>
            <TableBody>
              {dep.map((d) => {
                const r = base.find((x) => x.depot === d.code && x.article === ligne.article);
                return <TableRow key={d.code}><TableCell>{d.code} : {d.libelle}</TableCell><TableCell style={{ justifyContent: "flex-end" }}>{fmt(r ? sumEtats(r.parEtat) : 0)}</TableCell><TableCell style={{ justifyContent: "flex-end" }}>{fmt(r?.reserve ?? 0)}</TableCell></TableRow>;
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </Surface>
  );
}
