"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type BordereauDraft } from "@/lib/api";
import { useReferentiel, useStock } from "@/lib/hooks";
import { useAuth } from "@/lib/auth/context";
import { useHotkeys } from "@/lib/useHotkeys";
import { appliquerBordereau, bordereauModifiable, controleStock, quantiteBase, totalBordereau } from "@/domain/rules";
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
import { ArticleCell } from "./bordereau/ArticleCell";
import { UniteCell } from "./bordereau/UniteCell";
import { InfosArticle } from "./bordereau/InfosArticle";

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

  // Incrémenté seulement après un enregistrement ou un abandon : un simple rechargement des données
  // ne doit jamais recréer le formulaire (sinon la saisie en cours et l'étape sont perdues).
  const [version, setVersion] = useState(0);
  const src = useQuery({
    queryKey: ["bordereau-src", id ?? from ?? "new", type ?? ""],
    gcTime: 0,
    staleTime: Infinity,
    refetchOnReconnect: false,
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
      key={`${id ?? from ?? "new"}-${type ?? ""}-${version}`} onReset={() => setVersion((v) => v + 1)} source={src.data} stock={stock.data}
      articles={refs.articles.data!} depots={refs.depots.data!} types={refs.types.data!}
      etabs={refs.etabs.data!.map((e) => ({ code: e.code, label: e.libelle }))}
      fournisseurs={refs.fournisseurs.data!.map((f) => ({ code: f.code, label: f.libelle }))}
    />
  );
}

interface EditorProps {
  onReset(): void; source: Source; stock: StockLigne[]; articles: Article[]; depots: Depot[]; types: TypeBordereau[];
  etabs: { code: string; label: string }[]; fournisseurs: { code: string; label: string }[];
}

function Editor({ onReset, source, stock, articles, depots, types, etabs, fournisseurs }: EditorProps) {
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
  const [soumis, setSoumis] = useState(false);
  const [refus, setRefus] = useState("");
  const [cible, setCible] = useState("");
  const [step, setStep] = useState(0);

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
      const imprimer = confirm("Imprimer le bordereau ?");
      onReset();
      router.push(imprimer ? `/stock/bordereaux/${b.id}/imprimer` : `/stock/bordereaux/${b.id}`);
    },
    onError: (e) => setRefus(e instanceof Error ? e.message : "Échec de l'enregistrement."),
  });

  const erreursEntete = () => validerEntete(h, type, lignes);
  const erreursLignes = () => [...validerLignes(type, lignes, articles), ...Object.values(rowErrors).map((m) => `Stock insuffisant — ${m}`)];
  // Aucun message avant la soumission ; ensuite ils se mettent à jour au fil des corrections.
  const erreurs = [...(soumis ? [...erreursEntete(), ...erreursLignes()] : []), ...(refus ? [refus] : [])];

  const enregistrer = () => {
    if (lecture || save.isPending) return;
    const e0 = erreursEntete(), e1 = erreursLignes();
    setSoumis(true); setRefus("");
    if (e0.length) { setStep(0); return; }
    if (e1.length) { setStep(1); return; }
    save.mutate({
      id, etablissement: h.etablissement, type: h.type, depot: h.depot, date: h.date,
      depotDest: type?.depotDestinataire ? h.depotDest : undefined,
      numeroMarche: type?.numeroMarche ? h.numeroMarche : undefined,
      numDoc: h.numDoc || undefined, commentaire: h.commentaire || undefined, fournisseur: h.fournisseur || undefined,
      lignes: lignes.filter((l) => l.article).map((l) => ({ article: l.article, designation: l.designation, depot: l.depot, etat: l.etat, quantite: l.quantite, unite: l.unite, coef: l.coef, pu: l.pu })),
    });
  };

  useHotkeys({ onSave: editing ? enregistrer : undefined });

  const act = useMutation({
    mutationFn: (a: "annuler" | "cloturer") => (a === "annuler" ? api.bordereaux.annuler(id!) : api.bordereaux.cloturer(id!)),
    onSuccess: async (_b, a) => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["stock"] }), qc.invalidateQueries({ queryKey: ["bordereaux"] })]);
      toast.ok(a === "annuler" ? "Bordereau annulé." : "Bordereau clôturé.");
      await qc.invalidateQueries({ queryKey: ["bordereau-src"] }); onReset(); router.push("/stock/bordereaux");
    },
    onError: (e) => toast.erreur(e instanceof Error ? e.message : "Opération impossible."),
  });

  const enStock = articles.filter((a) => a.tenuEnStock);
  const cols: Col<Ligne>[] = [
    { key: "article", header: "Code article", kind: "custom", width: "11rem",
      render: (r, update) => <ArticleCell value={r.article} onChange={(article) => update({ article })} articles={enStock} stock={base} depots={depots} etablissement={h.etablissement} /> },
    { key: "designation", header: "Désignation", kind: "text", editable: (r) => !!art(r.article)?.divers },
    { key: "depot", header: "Code dépôt", kind: "lookup", items: depotsEtab, width: "8rem", silent: !soumis },
    { key: "etat", header: "Stat.", kind: "select", items: ETATS.map((e) => ({ code: e, label: ETAT_LABEL[e] })), width: "6.5rem" },
    { key: "quantite", header: "Quantité", kind: "number", width: "6rem", align: "right" },
    { key: "unite", header: "Unité", kind: "custom", width: "5rem",
      // Le PU est exprimé par unité saisie : on le convertit avec le coefficient.
      render: (r, update) => <UniteCell value={r.unite} onChoose={(unite, coef) => update({ unite, coef, pu: (r.pu / (r.coef ?? 1)) * coef })} /> },
    { key: "pu", header: "PU", kind: "number", width: "7rem", align: "right", editable: () => !!type?.puEditable, format: (v) => fmt(Number(v) || 0) },
    { key: "montant", header: "Montant", kind: "readonly", width: "8rem", align: "right", format: (v) => fmt(Number(v) || 0) },
  ];

  const total = totalBordereau({ lignes });
  const remplies = lignes.filter((l) => l.article);
  const pieces = remplies.reduce((n, l) => n + (Number.isFinite(l.quantite) ? quantiteBase(l) : 0), 0);
  const actions: Action[] = editing
    ? [{ label: "Abandonner la saisie", onClick: () => (id ? onReset() : router.push("/stock/bordereaux")) }]
    : [
        { label: "Modifier", onClick: () => setEditing(true), hidden: !modifiable },
        { label: "Dupliquer", onClick: () => router.push(`/stock/bordereaux/nouveau?from=${id}`) },
        { label: "Imprimer", onClick: () => router.push(`/stock/bordereaux/${id}/imprimer`) },
        { label: "Clôturer", onClick: () => confirm("Clôturer ce bordereau ? Il ne sera plus modifiable.") && act.mutate("cloturer"), hidden: !modifiable || !can("cloturerBordereau"), disabled: act.isPending },
        { label: "Annuler le bordereau", variant: "danger", onClick: () => confirm("Annuler ce bordereau ? Le stock sera rétabli.") && act.mutate("annuler"), hidden: !modifiable, disabled: act.isPending },
      ];

  const steps: Step[] = [
    { id: "infos", label: "Informations", hint: "Type, dépôt, date", error: soumis && erreursEntete().length > 0 },
    { id: "lignes", label: "Lignes", hint: `${lignes.filter((l) => l.article).length} article(s)`, error: soumis && erreursLignes().length > 0 },
    { id: "verif", label: "Vérification", hint: "Relire et enregistrer" },
  ];
  const showEntete = lecture || step === 0;
  const showLignes = lecture || step === 1;

  return (
    <div className="space-y-3">
      <PageHeader
        title={id ? `Bordereau n° ${numero}` : "Nouveau bordereau"} badge={etatBordereau && <StatusBadge statut={etatBordereau} />}
        subtitle={editing ? "Les champs obligatoires sont contrôlés à l'enregistrement." : undefined}
        actions={<ActionBar actions={actions} />}
      />

      {editing && <Stepper steps={steps} current={step} reached={step} libre onSelect={setStep} />}

      {id && lecture && (
        <div className="no-print flex items-end gap-2">
          <Field label="Transformer en un autre type">
            <Select value={cible} onChange={(_, d) => setCible(d.value)}>
              <option value="">Choisir un type</option>
              {types.filter((t) => t.code !== h.type).map((t) => <option key={t.code} value={t.code}>{t.code} : {t.libelle}</option>)}
            </Select>
          </Field>
          <Button appearance="outline" disabled={!cible} onClick={() => router.push(`/stock/bordereaux/nouveau?from=${id}&type=${cible}`)}>Transformer</Button>
        </div>
      )}

      {erreurs.length > 0 && (
        <MessageBar intent="error" role="alert" layout="multiline">
          <MessageBarBody>
            <MessageBarTitle>À corriger avant d'enregistrer</MessageBarTitle>
            <ul className="list-disc pl-5">{erreurs.map((e) => <li key={e}>{e}</li>)}</ul>
          </MessageBarBody>
        </MessageBar>
      )}

      {showEntete && (
        <Surface>
          <fieldset disabled={lecture || save.isPending} className="grid gap-x-4 gap-y-2 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <legend className="sr-only">Informations du bordereau</legend>
            <Field label="Numéro de bordereau">
              <Input readOnly value={numero ? String(numero) : ""} placeholder="Attribué à l'enregistrement" />
            </Field>
            <LookupField silent={!soumis} label="Type de bordereau" required value={h.type} onChange={onType} items={types.map((t) => ({ code: t.code, label: t.libelle }))} disabled={!!id} />
            <LookupField silent={!soumis} label="Établissement" required value={h.etablissement} onChange={(v) => set("etablissement", v)} items={etabs} disabled={!!id} />
            <LookupField silent={!soumis} label="Code dépôt" required value={h.depot} onChange={onDepot} items={depotsEtab} />
            <Field label="Date du bordereau" required>
              <Input type="date" value={h.date} onChange={(_, d) => set("date", d.value)} />
            </Field>
            {type?.depotDestinataire && <LookupField silent={!soumis} label="Dépôt destinataire" required value={h.depotDest} onChange={(v) => set("depotDest", v)} items={depotsEtab} />}
            {type?.numeroMarche && (
              <Field label="N° de marché" required><Input value={h.numeroMarche} onChange={(_, d) => set("numeroMarche", d.value)} /></Field>
            )}
            <Field label="N° document"><Input value={h.numDoc} onChange={(_, d) => set("numDoc", d.value)} placeholder="Ex. n° du bon de livraison" /></Field>
            {type?.puEditable && <LookupField silent={!soumis} label="Fournisseur" value={h.fournisseur} onChange={(v) => set("fournisseur", v)} items={fournisseurs} />}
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
            onChange={setLignes} newRow={() => ligneVide(h.depot)} onRowFocus={setSel} rowErrors={soumis ? rowErrors : undefined}
            onCellChange={(row, key) => {
              const a = art(row.article);
              if (key === "article") return recalculer(a ? row : { ...row, designation: "", unite: "", coef: 1 }, type, a, true);
              return recalculer(row, type, a);
            }}
          />
          {soumis && Object.entries(rowErrors).length > 0 && (
            <ul className="text-danger" aria-live="polite">{Object.entries(rowErrors).map(([i, m]) => <li key={i}>Ligne {Number(i) + 1} — stock insuffisant : {m}</li>)}</ul>
          )}
          <div className="xg-total" role="status">
            <span>Lignes <strong>{remplies.length}</strong></span>
            <span>Quantité totale <strong>{fmt(pieces)}</strong> pièce(s)</span>
            <span>Article sélectionné <strong>{lignes[sel]?.article || "—"}</strong></span>
            <span className="ml-auto">Prix total <strong>{fmt(total)}</strong></span>
          </div>
          <InfosArticle ligne={lignes[sel]} lignes={lignes} article={art(lignes[sel]?.article ?? "")} type={type} base={base} depots={depots} etablissement={h.etablissement} />
        </>
      )}

      {editing && step === 2 && (
        <Surface>
          <div className="space-y-3 p-3" role="region" aria-label="Récapitulatif">
            <h2 className="font-semibold">Vérifiez avant d&apos;enregistrer</h2>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Type", type ? `${type.code} : ${type.libelle}` : ""], ["Établissement", h.etablissement], ["Code dépôt", h.depot],
                ["Date", h.date], ["Dépôt destinataire", type?.depotDestinataire ? h.depotDest : ""], ["N° de marché", type?.numeroMarche ? h.numeroMarche : ""],
                ["N° document", h.numDoc], ["Commentaire", h.commentaire],
              ].filter(([, v]) => v).map(([k, v]) => (<div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>))}
            </dl>
            <div className="xg-tablewrap">
              <Table size="small" aria-label="Lignes à enregistrer">
                <TableHeader><TableRow>
                  {["Article", "Désignation", "Code dépôt", "Stat."].map((x) => <TableHeaderCell key={x}>{x}</TableHeaderCell>)}
                  {["Qté", "Unité", "PU", "Montant"].map((x) => <TableHeaderCell key={x} style={{ justifyContent: "flex-end" }}>{x}</TableHeaderCell>)}
                </TableRow></TableHeader>
                <TableBody>
                  {lignes.filter((l) => l.article).map((l, i) => (
                    <TableRow key={i}><TableCell>{l.article}</TableCell><TableCell>{l.designation}</TableCell><TableCell>{l.depot}</TableCell><TableCell>{ETAT_LABEL[l.etat]}</TableCell>
                      <TableCell style={{ justifyContent: "flex-end" }}>{fmt(l.quantite)}</TableCell><TableCell style={{ justifyContent: "flex-end" }}>{l.unite}</TableCell><TableCell style={{ justifyContent: "flex-end" }}>{fmt(l.pu)}</TableCell><TableCell style={{ justifyContent: "flex-end" }}>{fmt(l.montant)}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="xg-total"><span className="ml-auto">Prix total <strong>{fmt(total)}</strong></span></div>
          </div>
        </Surface>
      )}

      {editing && (
        <div className="no-print flex items-center justify-between border-t border-line pt-3">
          <Button appearance="outline" icon={<ArrowLeft20Regular />} disabled={step === 0} onClick={() => setStep(step - 1)}>Précédent</Button>
          {step < 2
            ? <PrimaryButton icon={<ArrowRight20Regular />} iconPosition="after" onClick={() => setStep(step + 1)}>Suivant</PrimaryButton>
            : <PrimaryButton icon={<Checkmark20Regular />} onClick={enregistrer} disabled={save.isPending}>{save.isPending ? "Enregistrement en cours" : "Enregistrer (F10)"}</PrimaryButton>}
        </div>
      )}
    </div>
  );
}
