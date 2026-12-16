"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Checkbox, Field, Input, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { Eye20Regular, Print20Regular } from "@fluentui/react-icons";
import { api, type BordereauCriteres } from "@/lib/api";
import { useReferentiel } from "@/lib/hooks";
import type { Bordereau, EtatBordereau } from "@/domain/types";
import { totalBordereau } from "@/domain/rules";
import { BordereauDocument } from "./BordereauDocument";
import { CriteriaPanel } from "./CriteriaPanel";
import { LookupField } from "./LookupField";
import { StatusBadge } from "./StatusBadge";
import { PageHeader, PrimaryButton, SecondaryButton } from "./ui";

const fmt = (n: number) => n.toLocaleString("fr-FR");
const ETATS_B: EtatBordereau[] = ["SAISIE", "VALIDE", "ANNULE", "CLOTURE"];
const nettoyer = (c: Record<string, string>): BordereauCriteres => {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(c)) if (v !== "") o[k] = k === "numeroDu" || k === "numeroAu" ? Number(v) : v;
  return o as BordereauCriteres;
};

/** Réédition des bordereaux (guide I.1.5) : sélection par critères, aperçu écran puis impression. */
export function ReeditionBordereaux() {
  const [form, setForm] = useState<Record<string, string>>({});
  const [criteres, setCriteres] = useState<BordereauCriteres>({});
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [apercu, setApercu] = useState<Bordereau[] | null>(null);
  const [imprimer, setImprimer] = useState(false);

  const set = (k: string) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const inp = (k: string) => ({ value: form[k] ?? "", onChange: (_: unknown, d: { value: string }) => set(k)(d.value) });

  const types = useReferentiel("typesBordereau");
  const depots = useReferentiel("depots");
  const etabs = useReferentiel("etablissements");
  const fourn = useReferentiel("fournisseurs");
  const articles = useReferentiel("articles");
  const res = useQuery({ queryKey: ["bordereaux-reedition", criteres], queryFn: () => api.bordereaux.search(criteres) });

  const dep = (depots.data ?? []).map((d) => ({ code: d.code, label: d.libelle }));
  const rows = res.data ?? [];
  const choisir = rows.filter((b) => selection.has(b.id));

  const basculer = (id: string, coche: boolean) => setSelection((s) => {
    const next = new Set(s);
    if (coche) next.add(id); else next.delete(id);
    return next;
  });

  const lancer = (direct: boolean) => {
    if (!choisir.length) return;
    setApercu(choisir);
    setImprimer(direct);
  };

  // Impression directe : on attend que l'aperçu soit rendu avant d'ouvrir la boîte d'impression.
  useEffect(() => {
    if (!apercu || !imprimer) return;
    const t = setTimeout(() => { window.print(); setImprimer(false); }, 100);
    return () => clearTimeout(t);
  }, [apercu, imprimer]);

  return (
    <div className="space-y-4">
      <PageHeader title="Réédition des bordereaux" subtitle="Sélectionnez les bordereaux à rééditer, visualisez l'édition puis imprimez." />

      <CriteriaPanel title="Critères de sélection" busy={res.isFetching} onSearch={() => setCriteres(nettoyer(form))} onReset={() => { setForm({}); setCriteres({}); setSelection(new Set()); setApercu(null); }}>
        <LookupField label="Établissement" value={form.etablissement ?? ""} onChange={set("etablissement")} items={(etabs.data ?? []).map((e) => ({ code: e.code, label: e.libelle }))} />
        <LookupField label="Type de bordereau" value={form.type ?? ""} onChange={set("type")} items={(types.data ?? []).map((t) => ({ code: t.code, label: t.libelle }))} />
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

      {res.isError && <p role="alert" className="text-danger">{(res.error as Error).message}</p>}

      <div className="no-print space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">{rows.length} bordereau(x) trouvé(s), {choisir.length} sélectionné(s)</p>
          <div className="flex flex-wrap gap-2">
            <SecondaryButton icon={<Eye20Regular />} disabled={!choisir.length} onClick={() => lancer(false)}>Aperçu</SecondaryButton>
            <PrimaryButton icon={<Print20Regular />} disabled={!choisir.length} onClick={() => lancer(true)}>Imprimer</PrimaryButton>
          </div>
        </div>

        <div className="xg-tablewrap">
          <Table aria-label="Bordereaux à rééditer" style={{ minWidth: "max-content", width: "100%" }}>
            <TableHeader>
              <TableRow>
                <TableHeaderCell style={{ width: 36 }}>
                  <Checkbox aria-label="Tout sélectionner" disabled={!rows.length}
                    checked={rows.length > 0 && rows.every((b) => selection.has(b.id))}
                    onChange={(_, d) => setSelection(d.checked ? new Set(rows.map((b) => b.id)) : new Set())} />
                </TableHeaderCell>
                {["N°", "Type", "Date", "Dépôt", "Dépôt dest.", "N° doc", "Commentaire"].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
                <TableHeaderCell style={{ justifyContent: "flex-end" }}>Lignes</TableHeaderCell>
                <TableHeaderCell style={{ justifyContent: "flex-end" }}>Montant</TableHeaderCell>
                <TableHeaderCell>État</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {res.isLoading && <TableRow><TableCell>Chargement…</TableCell></TableRow>}
              {res.isSuccess && !rows.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucun bordereau ne correspond à ces critères. Élargissez la période ou réinitialisez la recherche.</TableCell></TableRow>}
              {rows.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>
                    <Checkbox aria-label={`Sélectionner le bordereau n° ${b.numero}`} checked={selection.has(b.id)} onChange={(_, d) => basculer(b.id, !!d.checked)} />
                  </TableCell>
                  <TableCell><strong>{b.numero}</strong></TableCell><TableCell>{b.type}</TableCell><TableCell>{b.date}</TableCell>
                  <TableCell>{b.depot}</TableCell><TableCell>{b.depotDest ?? ""}</TableCell><TableCell>{b.numDoc ?? ""}</TableCell><TableCell>{b.commentaire ?? ""}</TableCell>
                  <TableCell style={{ justifyContent: "flex-end" }}>{b.lignes.length}</TableCell>
                  <TableCell style={{ justifyContent: "flex-end" }}>{fmt(totalBordereau(b))}</TableCell>
                  <TableCell><StatusBadge statut={b.etatBordereau} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {apercu && apercu.length > 0 && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-sm text-muted">Aperçu de {apercu.length} bordereau(x) — prêt à imprimer.</p>
            <div className="flex flex-wrap gap-2">
              <SecondaryButton onClick={() => setApercu(null)}>Fermer l&apos;aperçu</SecondaryButton>
              <PrimaryButton icon={<Print20Regular />} onClick={() => setImprimer(true)}>Imprimer l&apos;aperçu</PrimaryButton>
            </div>
          </div>
          {apercu.map((b, i) => (
            <div key={b.id} style={{ breakAfter: i < apercu.length - 1 ? "page" : "auto" }}>
              <BordereauDocument x={b} types={types.data} depots={depots.data} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
