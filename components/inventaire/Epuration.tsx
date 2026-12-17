"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { MessageBar, MessageBarBody, MessageBarTitle } from "@fluentui/react-components";
import { messageErreur } from "@/lib/api/errors";
import { useAuth } from "@/modules";
import { inventairesService, useInventaire, useRefreshInventaires } from "@/modules";
import { useNumero } from "@/lib/useNumero";
import { ConfirmDialog } from "../ConfirmDialog";
import { useToast } from "../Toast";
import { PageHeader, SecondaryButton, Surface } from "../ui";
import { InventairePicker } from "./InventairePicker";

/** Épuration : supprime les fiches d'un inventaire en cours ou déjà validé. */
export function Epuration() {
  const [numero, setNumero] = useNumero();
  const { can } = useAuth();
  const toast = useToast();
  const refresh = useRefreshInventaires();
  const inv = useInventaire(numero).data;
  const [confirm, setConfirm] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const epurer = useMutation({
    mutationFn: () => inventairesService.epurer(inv!.numero),
    onSuccess: async () => { toast.ok(`Fiches de l'inventaire n° ${inv!.numero} supprimées.`); setConfirm(false); setNumero(undefined); await refresh(); },
    onError: (e) => { setErreur(messageErreur(e, "Épuration impossible.")); setConfirm(false); },
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Épuration des fiches" subtitle="Supprime définitivement les fiches d'un inventaire en cours ou déjà validé." />
      <Surface>
        <div className="space-y-5 p-5">
          <div className="sm:max-w-xl"><InventairePicker value={numero} onChange={(n) => { setNumero(n); setErreur(null); }} filtre={(i) => i.statut !== "EPURE"} /></div>
          <MessageBar intent="warning"><MessageBarBody><MessageBarTitle>Action irréversible</MessageBarTitle>Les relevés et les quantités théoriques de l&apos;inventaire sont effacés. Le stock déjà ajusté par une validation n&apos;est pas modifié.</MessageBarBody></MessageBar>
          {!can("epurer") && <MessageBar intent="info"><MessageBarBody>Seul l&apos;administrateur peut épurer des fiches d&apos;inventaire.</MessageBarBody></MessageBar>}
          {erreur && <MessageBar intent="error" role="alert"><MessageBarBody>{erreur}</MessageBarBody></MessageBar>}
          <SecondaryButton danger disabled={!inv || !can("epurer")} onClick={() => setConfirm(true)}>Supprimer les fiches</SecondaryButton>
        </div>
      </Surface>
      <ConfirmDialog open={confirm} title="Supprimer les fiches" confirmLabel="Supprimer les fiches" danger busy={epurer.isPending} onCancel={() => setConfirm(false)} onConfirm={() => { setErreur(null); epurer.mutate(); }}>
        <p>L&apos;inventaire n° {inv?.numero} (dépôt {inv?.depot}, {inv?.lignes.length} articles) sera supprimé définitivement.</p>
      </ConfirmDialog>
    </div>
  );
}
