"use client";

import Link from "next/link";
import { Button, Field, Input, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { Add20Regular } from "@fluentui/react-icons";
import { PageHeader, PrimaryButton } from "./ui";
import type { BordereauCriteres } from "@/lib/api";
import { messageErreur } from "@/lib/api/errors";
import { selectRecherche, useBordereaux, useBordereauxStore, useReferentiel } from "@/modules";
import { totalBordereau } from "@/domain/rules";
import type { EtatBordereau } from "@/domain/types";
import { CriteriaPanel } from "./CriteriaPanel";
import { LookupField } from "./LookupField";
import { StatusBadge } from "./StatusBadge";

const fmt = (n: number) => n.toLocaleString("fr-FR");
const ETATS_B: EtatBordereau[] = ["SAISIE", "VALIDE", "ANNULE", "CLOTURE"];
const nettoyer = (c: Record<string, string>): BordereauCriteres => {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(c)) if (v !== "") o[k] = k === "numeroDu" || k === "numeroAu" ? Number(v) : v;
  return o as BordereauCriteres;
};

export function BordereauxListe({ typeFixe, titre = "Gestion des bordereaux", sousTitre = "Rechercher, consulter, annuler ou clôturer les mouvements de stock." }: { typeFixe?: string; titre?: string; sousTitre?: string } = {}) {
  // La recherche est conservée (store) : en revenant d'un bordereau, la liste retrouve ses critères.
  const scope = typeFixe ?? "tous";
  const { form, criteres } = useBordereauxStore(selectRecherche(scope));
  const { setForm, appliquer, reinitialiser } = useBordereauxStore.getState();
  const effectifs: BordereauCriteres = typeFixe ? { ...criteres, type: typeFixe } : criteres;
  const set = (k: string) => (v: string) => setForm(scope, { ...form, [k]: v });
  const inp = (k: string) => ({ value: form[k] ?? "", onChange: (_: unknown, d: { value: string }) => set(k)(d.value) });

  const types = useReferentiel("typesBordereau");
  const depots = useReferentiel("depots");
  const etabs = useReferentiel("etablissements");
  const fourn = useReferentiel("fournisseurs");
  const articles = useReferentiel("articles");
  const res = useBordereaux(effectifs);

  const dep = (depots.data ?? []).map((d) => ({ code: d.code, label: d.libelle }));
  const rows = res.data ?? [];

  return (
    <div className="space-y-4">
      <PageHeader title={titre} subtitle={sousTitre}
        actions={<Link href="/stock/bordereaux/nouveau" tabIndex={-1}><PrimaryButton icon={<Add20Regular />}>Nouveau bordereau</PrimaryButton></Link>} />

      <CriteriaPanel busy={res.isFetching} onSearch={() => appliquer(scope, nettoyer(form))} onReset={() => reinitialiser(scope)}>
        <LookupField label="Établissement" value={form.etablissement ?? ""} onChange={set("etablissement")} items={(etabs.data ?? []).map((e) => ({ code: e.code, label: e.libelle }))} />
        <LookupField label="Type de bordereau" disabled={!!typeFixe} value={typeFixe ?? form.type ?? ""} onChange={set("type")} items={(types.data ?? []).map((t) => ({ code: t.code, label: t.libelle }))} />
        <LookupField label="Dépôt" value={form.depot ?? ""} onChange={set("depot")} items={dep} />
        <LookupField label="Dépôt destinataire" value={form.depotDest ?? ""} onChange={set("depotDest")} items={dep} />
        <Field label="Période du"><Input type="date" {...inp("dateDu")} /></Field>
        <Field label="au"><Input type="date" {...inp("dateAu")} /></Field>
        <Field label="Bordereau n° de"><Input type="number" min={0} {...inp("numeroDu")} /></Field>
        <Field label="à"><Input type="number" min={0} {...inp("numeroAu")} /></Field>
        <Field label="N° document"><Input {...inp("numDoc")} /></Field>
        <Field label="Commentaire"><Input {...inp("commentaire")} /></Field>
        <LookupField label="Fournisseur" value={form.fournisseur ?? ""} onChange={set("fournisseur")} items={(fourn.data ?? []).map((f) => ({ code: f.code, label: f.libelle }))} />
        <LookupField label="Contenant l'article" value={form.article ?? ""} onChange={set("article")} items={(articles.data ?? []).map((a) => ({ code: a.code, label: a.designation }))} />
        <Field label="État du bordereau">
          <Select value={form.etat ?? ""} onChange={(_, d) => set("etat")(d.value)}>
            <option value="">Tous</option>
            {ETATS_B.map((e) => <option key={e} value={e}>{{ SAISIE: "Saisi", VALIDE: "Validé", ANNULE: "Annulé", CLOTURE: "Clôturé" }[e]}</option>)}
          </Select>
        </Field>
      </CriteriaPanel>

      {res.isError && <p role="alert" className="text-danger">{messageErreur(res.error)}</p>}
      <div className="xg-tablewrap">
        <Table aria-label="Bordereaux" style={{ minWidth: "max-content", width: "100%" }}>
          <TableHeader>
            <TableRow>
              {["N°", "Type", "Date", "Dépôt", "Dépôt dest.", "N° doc", "Commentaire"].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
              <TableHeaderCell style={{ justifyContent: "flex-end" }}>Lignes</TableHeaderCell>
              <TableHeaderCell style={{ justifyContent: "flex-end" }}>Montant</TableHeaderCell>
              <TableHeaderCell>État</TableHeaderCell><TableHeaderCell style={{ width: 110 }}><span className="sr-only">Ouvrir</span></TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {res.isLoading && <TableRow><TableCell>Chargement…</TableCell></TableRow>}
            {res.isSuccess && !rows.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucun bordereau ne correspond à ces critères. Élargissez la période ou réinitialisez la recherche.</TableCell></TableRow>}
            {rows.map((b) => (
              <TableRow key={b.id}>
                <TableCell><strong>{b.numero}</strong></TableCell><TableCell>{b.type}</TableCell><TableCell>{b.date}</TableCell><TableCell>{b.depot}</TableCell><TableCell>{b.depotDest ?? ""}</TableCell>
                <TableCell>{b.numDoc ?? ""}</TableCell><TableCell>{b.commentaire ?? ""}</TableCell>
                <TableCell style={{ justifyContent: "flex-end" }}>{b.lignes.length}</TableCell><TableCell style={{ justifyContent: "flex-end" }}>{fmt(totalBordereau(b))}</TableCell>
                <TableCell><StatusBadge statut={b.etatBordereau} /></TableCell>
                <TableCell style={{ justifyContent: "flex-end" }}><Link href={`/stock/bordereaux/${b.id}`}><Button appearance="outline" size="small" shape="circular">Consulter</Button></Link></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {res.isSuccess && <p className="text-xs text-muted">{rows.length} bordereau(x)</p>}
    </div>
  );
}
