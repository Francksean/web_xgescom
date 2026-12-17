"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Button, Checkbox, Field, Input, MessageBar, MessageBarBody, MessageBarTitle, Radio, RadioGroup, Select } from "@fluentui/react-components";
import { ArrowLeft20Regular, ArrowRight20Regular, Play20Regular } from "@fluentui/react-icons";
import type { PreparationCriteres } from "@/lib/api";
import { messageErreur } from "@/lib/api/errors";
import { inventairesService, useReferentiel, useRefreshInventaires } from "@/modules";
import { useAuth } from "@/modules";
import { LookupField } from "../LookupField";
import { Stepper, type Step } from "../Stepper";
import { useToast } from "../Toast";
import { PageHeader, PrimaryButton, Surface } from "../ui";
import { InventairePicker } from "./InventairePicker";
import { aujourdhui } from "./Page";

const STEPS: Step[] = [
  { id: "depot", label: "Dépôt et date", hint: "Quel stock figer" },
  { id: "articles", label: "Articles", hint: "Critères de sélection" },
  { id: "confirm", label: "Confirmation", hint: "Vérifier et démarrer" },
];

/** Préparation : archive la quantité en stock à la date choisie, pour un dépôt à la fois. */
export function Preparation() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const refresh = useRefreshInventaires();
  const etabs = useReferentiel("etablissements");
  const depots = useReferentiel("depots");
  const familles = useReferentiel("familles");
  const fourn = useReferentiel("fournisseurs");

  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [c, setC] = useState<PreparationCriteres>({
    etablissement: user?.etablissement ?? "01", depot: "", date: aujourdhui(), option: "CREATION",
    critereQuantite: "TOUS", initComptee: false,
  });
  const set = <K extends keyof PreparationCriteres>(k: K, v: PreparationCriteres[K]) => setC((x) => ({ ...x, [k]: v }));
  const text = (k: keyof PreparationCriteres) => ({ value: String(c[k] ?? ""), onChange: (_: unknown, d: { value: string }) => set(k, (d.value || undefined) as never) });

  const depotsEtab = (depots.data ?? []).filter((d) => d.etablissement === c.etablissement).map((d) => ({ code: d.code, label: d.libelle }));

  const verifier = (s: number): string[] => {
    const e: string[] = [];
    if (s === 0) {
      if (!c.etablissement) e.push("Choisissez un établissement.");
      if (!c.depot) e.push("Choisissez le dépôt à inventorier.");
      if (!c.date) e.push("Indiquez la date d'arrêt du stock théorique.");
      if (c.option === "AJOUT" && !c.numero) e.push("Choisissez l'inventaire auquel ajouter des articles.");
      if ((c.commentaire ?? "").length > 30) e.push("Le commentaire est limité à 30 caractères.");
    }
    if (s === 1 && c.articleDu && c.articleAu && c.articleDu > c.articleAu) e.push("L'article de début doit précéder l'article de fin.");
    return e;
  };

  const preparer = useMutation({
    mutationFn: () => inventairesService.preparer(c),
    onSuccess: async (i) => {
      await refresh();
      toast.ok(`Inventaire n° ${i.numero} préparé : ${i.lignes.length} articles.`);
      router.push(`/inventaires/fiche-comptage?n=${i.numero}`);
    },
    onError: (e) => setErreurs([messageErreur(e, "La préparation a échoué.")]),
  });

  const suivant = () => {
    const e = verifier(step);
    setErreurs(e);
    if (e.length) return;
    setStep(step + 1); setReached((r) => Math.max(r, step + 1));
  };
  const demarrer = () => {
    const e = [...verifier(0), ...verifier(1)];
    setErreurs(e);
    if (e.length) { setStep(verifier(0).length ? 0 : 1); return; }
    preparer.mutate();
  };

  const critere = (label: string, v: unknown) => (v ? [label, String(v)] : null);
  const recap = [
    ["Établissement", c.etablissement], ["Dépôt", c.depot], ["Stock arrêté au", c.date],
    ["Option", c.option === "CREATION" ? "Nouvel inventaire" : `Ajout à l'inventaire n° ${c.numero}`],
    critere("Commentaire", c.commentaire), critere("Articles de", c.articleDu), critere("à", c.articleAu), critere("Famille", c.famille),
    critere("Fournisseur", c.fournisseur), critere("Nature", c.nature), critere("Rayon", c.rayon), critere("Emplacement", c.emplacement),
    ["Quantité en stock", { TOUS: "Tous les articles", NON_NUL: "Stock non nul", NUL: "Stock nul" }[c.critereQuantite]],
    ["Quantités comptées", c.initComptee ? "Initialisées au stock théorique" : "À saisir"],
  ].filter((x): x is string[] => !!x);

  return (
    <div className="space-y-5">
      <PageHeader title="Préparation d'un inventaire" subtitle="Fige le stock théorique d'un dépôt à une date, avant tout comptage." />
      <Stepper steps={STEPS.map((s, i) => ({ ...s, error: i !== step && erreurs.length > 0 && verifier(i).length > 0 }))} current={step} reached={reached}
        onSelect={(i) => { setErreurs([]); setStep(i); }} />

      {erreurs.length > 0 && (
        <MessageBar intent="error" role="alert" layout="multiline">
          <MessageBarBody><MessageBarTitle>À corriger</MessageBarTitle><ul className="list-disc pl-5">{erreurs.map((e) => <li key={e}>{e}</li>)}</ul></MessageBarBody>
        </MessageBar>
      )}

      {step === 0 && (
        <Surface>
          <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
            <LookupField label="Établissement" required value={c.etablissement} onChange={(v) => setC((x) => ({ ...x, etablissement: v, depot: "" }))}
              items={(etabs.data ?? []).map((e) => ({ code: e.code, label: e.libelle }))} />
            <LookupField label="Dépôt" required value={c.depot} onChange={(v) => set("depot", v)} items={depotsEtab} />
            <Field label="Date d'arrêt du stock" required hint="Par défaut, la date du jour."><Input type="date" value={c.date} onChange={(_, d) => set("date", d.value)} /></Field>
            <Field label={`Commentaire (${(c.commentaire ?? "").length}/30)`}><Input maxLength={30} {...text("commentaire")} /></Field>
            <Field label="Option" className="sm:col-span-2">
              <RadioGroup layout="horizontal" value={c.option} onChange={(_, d) => set("option", d.value as PreparationCriteres["option"])}>
                <Radio value="CREATION" label="Créer un nouvel inventaire" />
                <Radio value="AJOUT" label="Ajouter à un inventaire en cours" />
              </RadioGroup>
            </Field>
            {c.option === "AJOUT" && (
              <div className="sm:col-span-2">
                <InventairePicker label="Inventaire à compléter" value={c.numero} onChange={(n) => set("numero", n)}
                  filtre={(i) => i.depot === c.depot && !i.express && i.statut !== "VALIDE" && i.statut !== "EPURE"}
                  vide="Aucun inventaire en cours pour ce dépôt." />
              </div>
            )}
          </div>
        </Surface>
      )}

      {step === 1 && (
        <Surface>
          <div className="space-y-4 p-5">
            <p className="text-sm text-muted">En général, l&apos;établissement et le dépôt suffisent. Ajoutez des critères pour limiter l&apos;inventaire à une partie des articles.</p>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Field label="Article de"><Input {...text("articleDu")} /></Field>
              <Field label="à"><Input {...text("articleAu")} /></Field>
              <LookupField label="Famille" value={c.famille ?? ""} onChange={(v) => set("famille", v || undefined)} items={(familles.data ?? []).map((f) => ({ code: f.code, label: f.libelle }))} />
              <LookupField label="Fournisseur" value={c.fournisseur ?? ""} onChange={(v) => set("fournisseur", v || undefined)} items={(fourn.data ?? []).map((f) => ({ code: f.code, label: f.libelle }))} />
              <Field label="Nature"><Input {...text("nature")} /></Field>
              <Field label="Rayon"><Input {...text("rayon")} /></Field>
              <Field label="Emplacement"><Input {...text("emplacement")} /></Field>
              <Field label="Quantité en stock">
                <Select value={c.critereQuantite} onChange={(_, d) => set("critereQuantite", d.value as PreparationCriteres["critereQuantite"])}>
                  <option value="TOUS">Tous les articles</option><option value="NON_NUL">Stock non nul</option><option value="NUL">Stock nul</option>
                </Select>
              </Field>
            </div>
            <Checkbox checked={c.initComptee} onChange={(_, d) => set("initComptee", !!d.checked)}
              label="Initialiser les quantités comptées avec les quantités théoriques" />
          </div>
        </Surface>
      )}

      {step === 2 && (
        <Surface>
          <div className="space-y-3 p-5" role="region" aria-label="Récapitulatif">
            <h2 className="text-base font-semibold">Vérifiez avant de démarrer</h2>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-4">
              {recap.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>)}
            </dl>
            <p className="text-sm text-muted">Après la préparation, imprimez la fiche de comptage puis saisissez les relevés. Si le stock bouge entre-temps, relancez la mise à jour des quantités théoriques.</p>
          </div>
        </Surface>
      )}

      <div className="no-print flex items-center justify-between border-t border-line pt-4">
        <Button appearance="outline" shape="circular" icon={<ArrowLeft20Regular />} disabled={step === 0} onClick={() => { setErreurs([]); setStep(step - 1); }}>Précédent</Button>
        {step < 2
          ? <PrimaryButton icon={<ArrowRight20Regular />} iconPosition="after" onClick={suivant}>Suivant</PrimaryButton>
          : <PrimaryButton icon={<Play20Regular />} onClick={demarrer} disabled={preparer.isPending}>{preparer.isPending ? "Préparation en cours" : "Démarrer la préparation"}</PrimaryButton>}
      </div>
    </div>
  );
}
