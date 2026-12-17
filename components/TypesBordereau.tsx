"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Checkbox, Field, Input, MessageBar, MessageBarBody, MessageBarTitle, Radio, RadioGroup, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { Add20Regular, Delete20Regular, Edit20Regular } from "@fluentui/react-icons";
import { messageErreur } from "@/lib/api/errors";
import { referentielsService, useReferentiel, useSaveReferentiel } from "@/modules";
import { useAuth } from "@/modules";
import { REF_CONFIGS } from "@/lib/referentiels-config";
import { MASQUES_EDITION, OPTIONS_SAISIE, TYPES_DOC, completer, typeVide, validerType, versEnregistrement, type TypeComplet } from "@/domain/types-bordereau";
import type { Nature } from "@/domain/types";
import { PageHeader, PrimaryButton, Surface } from "./ui";
import { useToast } from "./Toast";

/** Création et gestion des types de bordereau (paramétrage). */
export function TypesBordereau() {
  const { can } = useAuth();
  const toast = useToast();
  const editable = can("gererReferentiels");
  const types = useReferentiel("typesBordereau");
  const naturesArticles = useReferentiel("naturesArticles");
  const naturesTiers = useReferentiel("naturesTiers");
  const save = useSaveReferentiel("typesBordereau");
  const liste = types.data ?? [];

  const [edition, setEdition] = useState<{ t: TypeComplet; creation: boolean } | null>(null);
  const [erreurs, setErreurs] = useState<string[]>([]);

  const enregistrer = async () => {
    if (!edition) return;
    const e = validerType(edition.t, liste, edition.creation);
    setErreurs(e);
    if (e.length) return;
    const t = versEnregistrement(edition.t);
    const next = edition.creation ? [...liste, t] : liste.map((x) => (x.code === t.code ? t : x));
    try {
      await save.mutateAsync(next);
      toast.ok(edition.creation ? `Type ${t.code} créé.` : `Type ${t.code} modifié.`);
      setEdition(null);
    } catch (err) { setErreurs([messageErreur(err, "Échec de l'enregistrement.")]); }
  };

  const supprimer = async (code: string) => {
    const usages = await referentielsService.usagesTypeBordereau(code);
    if (usages) { toast.erreur(`Suppression impossible : ${usages} bordereau(x) utilisent le type ${code}.`); return; }
    if (!confirm(`Supprimer le type ${code} ?`)) return;
    try { await save.mutateAsync(liste.filter((x) => x.code !== code)); toast.ok(`Type ${code} supprimé.`); }
    catch (err) { toast.erreur(messageErreur(err, "Échec de la suppression.")); }
  };

  if (edition) {
    return (
      <div className="space-y-3">
        <PageHeader title={edition.creation ? "Nouveau type de bordereau" : `Type de bordereau ${edition.t.code}`}
          subtitle="Les options pilotent la saisie, le stock et l'édition des bordereaux de ce type." />
        {erreurs.length > 0 && (
          <MessageBar intent="error" role="alert" layout="multiline"><MessageBarBody>
            <MessageBarTitle>À corriger avant d&apos;enregistrer</MessageBarTitle>
            <ul className="list-disc pl-5">{erreurs.map((e) => <li key={e}>{e}</li>)}</ul>
          </MessageBarBody></MessageBar>
        )}
        <Formulaire t={edition.t} creation={edition.creation} onChange={(t) => setEdition({ ...edition, t })}
          naturesArticles={naturesArticles.data ?? []} naturesTiers={naturesTiers.data ?? []} disabled={save.isPending} />
        <div className="no-print flex justify-end gap-2 border-t border-line pt-3">
          <Button appearance="outline" onClick={() => { setErreurs([]); setEdition(null); }}>Annuler</Button>
          <PrimaryButton onClick={enregistrer} disabled={save.isPending}>{save.isPending ? "Enregistrement en cours" : "Enregistrer"}</PrimaryButton>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <PageHeader title="Types de bordereau" subtitle={`${liste.length} type(s)`}
        actions={editable && <PrimaryButton icon={<Add20Regular />} onClick={() => { setErreurs([]); setEdition({ t: typeVide(), creation: true }); }}>Nouveau</PrimaryButton>} />
      <nav aria-label="Référentiels" className="no-print flex flex-wrap gap-1">
        {REF_CONFIGS.map((c) => (
          <Link key={c.name} href={`/referentiels/${c.name}`} aria-current={c.name === "typesBordereau" ? "page" : undefined} className="nav-link w-auto border border-line">{c.titre}</Link>
        ))}
      </nav>
      <div className="xg-tablewrap">
        <Table size="small" aria-label="Types de bordereau" style={{ minWidth: "max-content", width: "100%" }}>
          <TableHeader><TableRow>
            {["Code", "Libellé", "Saisie autorisée", "Option", "Stock", "Transfert", "Masque d'édition"].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
            {editable && <TableHeaderCell style={{ width: 90 }}><span className="sr-only">Actions</span></TableHeaderCell>}
          </TableRow></TableHeader>
          <TableBody>
            {types.isLoading && <TableRow><TableCell>Chargement…</TableCell></TableRow>}
            {liste.map((x) => {
              const t = completer(x);
              return (
                <TableRow key={t.code}>
                  <TableCell><strong>{t.code}</strong></TableCell><TableCell>{t.libelle}</TableCell>
                  <TableCell>{t.saisieAutorisee ? "Oui" : "Non"}</TableCell>
                  <TableCell>{OPTIONS_SAISIE.find((o) => o.code === t.optionSaisie)?.label}</TableCell>
                  <TableCell>{t.sens === 1 ? "Entrée (+)" : t.sens === -1 ? "Sortie (−)" : "Aucune mise à jour"}</TableCell>
                  <TableCell>{t.depotDestinataire ? "Oui" : "Non"}</TableCell><TableCell>{t.masqueEdition}</TableCell>
                  {editable && (
                    <TableCell style={{ justifyContent: "flex-end", gap: 2 }}>
                      <Button appearance="subtle" size="small" icon={<Edit20Regular />} aria-label={`Modifier ${t.code}`} onClick={() => { setErreurs([]); setEdition({ t, creation: false }); }} />
                      <Button appearance="subtle" size="small" icon={<Delete20Regular />} aria-label={`Supprimer ${t.code}`} onClick={() => supprimer(t.code)} />
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {!editable && <p className="text-xs text-muted">Lecture seule : la gestion des types est réservée à l&apos;administrateur.</p>}
    </div>
  );
}

function Formulaire({ t, creation, onChange, naturesArticles, naturesTiers, disabled }: {
  t: TypeComplet; creation: boolean; onChange(t: TypeComplet): void; naturesArticles: Nature[]; naturesTiers: Nature[]; disabled: boolean;
}) {
  const set = <K extends keyof TypeComplet>(k: K, v: TypeComplet[K]) => onChange({ ...t, [k]: v });
  const txt = (k: "cleSaisie" | "cleModif" | "cleSuppr" | "cleReedition" | "libelle" | "compteur") => ({ value: t[k], onChange: (_: unknown, d: { value: string }) => set(k, d.value) });
  const majStock = t.sens !== 0;

  return (
    <fieldset disabled={disabled} className="grid gap-3 lg:grid-cols-2">
      <legend className="sr-only">Paramétrage du type de bordereau</legend>
      <Surface>
        <div className="grid gap-x-4 gap-y-2 p-3 sm:grid-cols-2">
          <Field label="Type bordereau" required><Input value={t.code} disabled={!creation} autoFocus={creation} onChange={(_, d) => set("code", d.value.toUpperCase())} /></Field>
          <Field label="Libellé" required><Input {...txt("libelle")} /></Field>
          <Field label="Clé Saisie/Visu"><Input {...txt("cleSaisie")} /></Field>
          <Field label="Clé Modif"><Input {...txt("cleModif")} /></Field>
          <Field label="Clé Suppr."><Input {...txt("cleSuppr")} /></Field>
          <Field label="Clé réédition"><Input {...txt("cleReedition")} /></Field>
          <Field label="Prise en compte" className="sm:col-span-2">
            <RadioGroup layout="horizontal" value={t.priseEnCompte} disabled={!creation} onChange={(_, d) => set("priseEnCompte", d.value as TypeComplet["priseEnCompte"])}>
              <Radio value="SAISIE" label="À la saisie" /><Radio value="VALIDATION" label="À la validation" />
            </RadioGroup>
          </Field>
          <Field label="Type">
            <Select value={t.typeDoc} disabled={!creation} onChange={(_, d) => set("typeDoc", d.value)}>{TYPES_DOC.map((x) => <option key={x}>{x}</option>)}</Select>
          </Field>
          <Field label="Masque édition">
            <Select value={t.masqueEdition} onChange={(_, d) => set("masqueEdition", d.value)}>{MASQUES_EDITION.map((x) => <option key={x}>{x}</option>)}</Select>
          </Field>
          <Field label="Cpt. n° bordereau">
            <Select value={t.compteurBordereau} onChange={(_, d) => set("compteurBordereau", d.value as TypeComplet["compteurBordereau"])}><option value="AUTO">Auto</option><option value="MANUEL">Manuel</option></Select>
          </Field>
          <Field label="Compteur" required={t.compteurBordereau === "AUTO"}><Input {...txt("compteur")} disabled={t.compteurBordereau !== "AUTO"} /></Field>
          <Field label="Cpt. n° document">
            <Select value={t.compteurDocument} onChange={(_, d) => set("compteurDocument", d.value as TypeComplet["compteurDocument"])}><option value="MANUEL">Manuel</option><option value="AUTO">Auto</option></Select>
          </Field>
        </div>
      </Surface>

      <Surface>
        <div className="grid gap-x-4 gap-y-1 p-3 sm:grid-cols-2">
          <Checkbox label="Saisie autorisée" checked={t.saisieAutorisee} onChange={(_, d) => set("saisieAutorisee", !!d.checked)} />
          <Field label="Option">
            <Select value={t.optionSaisie} onChange={(_, d) => set("optionSaisie", d.value as TypeComplet["optionSaisie"])}>{OPTIONS_SAISIE.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}</Select>
          </Field>
          <Checkbox label="Saisie d'un tiers" checked={t.saisieTiers} onChange={(_, d) => set("saisieTiers", !!d.checked)} />
          <span />
          {/* Figés après création : changer le sens fausserait les bordereaux déjà saisis. */}
          <Checkbox label="Mise à jour du stock" checked={majStock} disabled={!creation} onChange={(_, d) => set("sens", d.checked ? -1 : 0)} />
          <RadioGroup layout="horizontal" aria-label="Sens du mouvement" disabled={!creation || !majStock} value={String(t.sens)} onChange={(_, d) => set("sens", Number(d.value) as TypeComplet["sens"])}>
            <Radio value="1" label="Entrée" /><Radio value="-1" label="Sortie" />
          </RadioGroup>
          <Checkbox label="Mise à jour qté en CDE" checked={t.majQteCde} onChange={(_, d) => set("majQteCde", !!d.checked)} />
          <Checkbox label="Mise à jour réserve" checked={t.majReserve} onChange={(_, d) => set("majReserve", !!d.checked)} />
          <Checkbox label="Mise à jour prêt" checked={t.majPret} onChange={(_, d) => set("majPret", !!d.checked)} />
          <Checkbox label="Transfert (dépôt destinataire)" checked={t.depotDestinataire} onChange={(_, d) => set("depotDestinataire", !!d.checked)} />
          <Checkbox label="N° de marché obligatoire" checked={t.numeroMarche} onChange={(_, d) => set("numeroMarche", !!d.checked)} />
          <span />
          <Checkbox label="Mise à jour statut" checked={t.majStatut} onChange={(_, d) => set("majStatut", !!d.checked)} />
          <RadioGroup layout="horizontal" aria-label="Signe du statut" disabled={!t.majStatut} value={t.signeStatut} onChange={(_, d) => set("signeStatut", d.value as TypeComplet["signeStatut"])}>
            <Radio value="+" label="+" /><Radio value="-" label="−" />
          </RadioGroup>
          <fieldset className="col-span-full mt-2 border border-line p-2" disabled={!t.saisieTiers}>
            <legend className="px-1 text-xs font-semibold text-muted">Option tarification{t.saisieTiers ? "" : " (nécessite la saisie d'un tiers)"}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <RadioGroup value={t.tarifSaisie} onChange={(_, d) => set("tarifSaisie", d.value as TypeComplet["tarifSaisie"])}>
                <Radio value="BL" label="Saisie des BL" /><Radio value="FACTURES" label="Saisie des factures" /><Radio value="TOUS" label="Tous" />
              </RadioGroup>
              <RadioGroup value={t.tarifSource} onChange={(_, d) => set("tarifSource", d.value as TypeComplet["tarifSource"])}>
                <Radio value="FICHE_TIERS" label="Fiche tiers" /><Radio value="A_LA_SAISIE" label="À la saisie" /><Radio value="FIXE" label="Fixe" />
              </RadioGroup>
            </div>
          </fieldset>
          <Checkbox label="À comptabiliser" checked={t.aComptabiliser} onChange={(_, d) => set("aComptabiliser", !!d.checked)} />
        </div>
      </Surface>

      <Restrictions titre="Natures de tiers autorisées" natures={naturesTiers} toutes={t.toutesNaturesTiers} choisies={t.naturesTiers}
        onToutes={(v) => set("toutesNaturesTiers", v)} onChoisies={(v) => set("naturesTiers", v)} />
      <Restrictions titre="Natures d'articles autorisées" natures={naturesArticles} toutes={t.toutesNaturesArticles} choisies={t.naturesArticles}
        onToutes={(v) => set("toutesNaturesArticles", v)} onChoisies={(v) => set("naturesArticles", v)} />
    </fieldset>
  );
}

function Restrictions({ titre, natures, toutes, choisies, onToutes, onChoisies }: {
  titre: string; natures: Nature[]; toutes: boolean; choisies: string[]; onToutes(v: boolean): void; onChoisies(v: string[]): void;
}) {
  return (
    <Surface>
      <div className="space-y-1 p-3">
        <h2 className="font-semibold">{titre}</h2>
        <Checkbox label="Toutes les natures" checked={toutes} onChange={(_, d) => onToutes(!!d.checked)} />
        <div className="xg-tablewrap max-h-48">
          <Table size="small" aria-label={titre}>
            <TableHeader><TableRow><TableHeaderCell style={{ width: 80 }}>Nature</TableHeaderCell><TableHeaderCell>Libellé</TableHeaderCell><TableHeaderCell style={{ width: 70 }}>Actif</TableHeaderCell></TableRow></TableHeader>
            <TableBody>
              {!natures.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>Aucune nature définie (menu Fichiers).</TableCell></TableRow>}
              {natures.map((n) => (
                <TableRow key={n.code}>
                  <TableCell>{n.code}</TableCell><TableCell>{n.libelle}</TableCell>
                  <TableCell><Checkbox aria-label={`${n.code} actif`} disabled={toutes} checked={toutes || choisies.includes(n.code)}
                    onChange={(_, d) => onChoisies(d.checked ? [...choisies, n.code] : choisies.filter((c) => c !== n.code))} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </Surface>
  );
}
