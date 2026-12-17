"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Field, MessageBar, MessageBarBody, MessageBarTitle, Radio, RadioGroup } from "@fluentui/react-components";
import type { MajFichierOptions } from "@/lib/api";
import { messageErreur } from "@/lib/api/errors";
import { useAuth } from "@/modules";
import { inventairesService, useInventaire, useRefreshInventaires } from "@/modules";
import { useNumero } from "@/lib/useNumero";
import { ConfirmDialog } from "../ConfirmDialog";
import { useToast } from "../Toast";
import { PageHeader, PrimaryButton, Surface } from "../ui";
import { InventairePicker } from "./InventairePicker";
import { ProcessStepper } from "./ProcessStepper";

type Mode = MajFichierOptions["mode"];
const MODES: Record<Mode, { titre: string; texte: string; fait: string }> = {
  THEORIQUES: { titre: "Mettre à jour les quantités théoriques", texte: "Relit le stock actuel. À refaire après tout mouvement de stock survenu depuis la préparation.", fait: "Quantités théoriques mises à jour." },
  ZEROS: { titre: "Affecter zéro aux articles non saisis", texte: "Les articles que personne n'a comptés passent à une quantité comptée de 0.", fait: "Quantités à zéro affectées." },
  ANNULER_VALIDATION: { titre: "Annuler la validation", texte: "Rétablit le stock tel qu'il était avant la validation et rouvre l'inventaire.", fait: "Validation annulée : l'inventaire est rouvert." },
};

/** Mise à jour du fichier d'inventaire : théoriques, zéros, ou annulation de la validation. */
export function MiseAJour() {
  const [numero, setNumero] = useNumero();
  const { can } = useAuth();
  const toast = useToast();
  const refresh = useRefreshInventaires();
  const inv = useInventaire(numero).data;
  const [mode, setMode] = useState<Mode>("THEORIQUES");
  const [confirm, setConfirm] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const clos = inv?.statut === "VALIDE";
  const modeOk = mode === "ANNULER_VALIDATION" ? clos && can("validerInventaire") : !clos;
  const motif = mode === "ANNULER_VALIDATION"
    ? (!clos ? "Seul un inventaire validé peut voir sa validation annulée." : !can("validerInventaire") ? "Votre profil ne permet pas d'annuler une validation." : "")
    : (clos ? "L'inventaire est validé : annulez d'abord sa validation." : "");

  const run = useMutation({
    mutationFn: () => inventairesService.majFichier(inv!.numero, { mode }),
    onSuccess: async () => { await refresh(); toast.ok(MODES[mode].fait); setConfirm(false); },
    onError: (e) => { setErreur(messageErreur(e, "Mise à jour impossible.")); setConfirm(false); },
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Mise à jour du fichier" subtitle="Remettre l'inventaire en phase avec le stock, ou corriger son état." />
      {inv && !inv.express && <ProcessStepper numero={inv.numero} statut={inv.statut} />}
      <Surface>
        <div className="space-y-5 p-5">
          <div className="sm:max-w-xl"><InventairePicker value={numero} onChange={(n) => { setNumero(n); setErreur(null); }} filtre={(i) => i.statut !== "EPURE"} /></div>
          <Field label="Opération">
            <RadioGroup value={mode} onChange={(_, d) => { setMode(d.value as Mode); setErreur(null); }}>
              {(Object.keys(MODES) as Mode[]).map((m) => <Radio key={m} value={m} label={<span><strong>{MODES[m].titre}</strong><span className="block text-sm text-muted">{MODES[m].texte}</span></span>} />)}
            </RadioGroup>
          </Field>
          {inv && motif && <MessageBar intent="info"><MessageBarBody>{motif}</MessageBarBody></MessageBar>}
          {erreur && <MessageBar intent="error" role="alert"><MessageBarBody><MessageBarTitle>Mise à jour impossible</MessageBarTitle>{erreur}</MessageBarBody></MessageBar>}
          <PrimaryButton disabled={!inv || !modeOk} onClick={() => setConfirm(true)}>{MODES[mode].titre}</PrimaryButton>
        </div>
      </Surface>

      <ConfirmDialog open={confirm} title={MODES[mode].titre} confirmLabel={MODES[mode].titre} busy={run.isPending} onCancel={() => setConfirm(false)} onConfirm={() => { setErreur(null); run.mutate(); }}>
        <p>Inventaire n° {inv?.numero}, dépôt {inv?.depot}. {MODES[mode].texte}</p>
      </ConfirmDialog>
    </div>
  );
}
