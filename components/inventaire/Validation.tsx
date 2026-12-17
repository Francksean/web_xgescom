"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { MessageBar, MessageBarBody, MessageBarTitle } from "@fluentui/react-components";
import { messageErreur } from "@/lib/api/errors";
import { useAuth } from "@/modules";
import { inventairesService, useInventaire, useRefreshInventaires } from "@/modules";
import { useNumero } from "@/lib/useNumero";
import { totauxInventaire } from "@/domain/rules";
import { ConfirmDialog } from "../ConfirmDialog";
import { useToast } from "../Toast";
import { PageHeader, PrimaryButton, Surface } from "../ui";
import { InventairePicker } from "./InventairePicker";
import { fmt } from "./Page";
import { ProcessStepper } from "./ProcessStepper";

/** Validation : ajuste définitivement le stock aux quantités comptées et clôt l'inventaire. */
export function Validation() {
  const [numero, setNumero] = useNumero();
  const { can } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const refresh = useRefreshInventaires();
  const inv = useInventaire(numero).data;
  const [confirm, setConfirm] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const saisies = inv?.lignes.filter((l) => l.comptee).length ?? 0;
  const restantes = (inv?.lignes.length ?? 0) - saisies;
  const totaux = inv ? totauxInventaire(inv.lignes) : null;
  const autorise = can("validerInventaire");

  const valider = useMutation({
    mutationFn: () => inventairesService.valider(inv!.numero),
    onSuccess: async () => { await refresh(); toast.ok(`Inventaire n° ${inv!.numero} validé : le stock est ajusté.`); setConfirm(false); router.push(`/inventaires/edition?n=${inv!.numero}`); },
    onError: (e) => { setErreur(messageErreur(e, "Validation impossible.")); setConfirm(false); },
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Validation de l'inventaire" subtitle="Clôture l'inventaire du dépôt et ajuste le stock aux quantités comptées." />
      {inv && !inv.express && <ProcessStepper numero={inv.numero} statut={inv.statut} />}
      <Surface>
        <div className="space-y-5 p-5">
          <div className="sm:max-w-xl"><InventairePicker value={numero} onChange={(n) => { setNumero(n); setErreur(null); }} filtre={(i) => i.statut !== "VALIDE" && i.statut !== "EPURE"} vide="Aucun inventaire à valider." /></div>

          {inv && totaux && (
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
              <div><dt className="text-xs text-muted">Dépôt</dt><dd className="font-medium">{inv.depot}</dd></div>
              <div><dt className="text-xs text-muted">Articles saisis</dt><dd className="font-medium">{saisies} / {inv.lignes.length}</dd></div>
              {can("voirTheorique") && <div><dt className="text-xs text-muted">Valeur des écarts</dt><dd className="font-medium" style={{ color: totaux.valEcart < 0 ? "var(--danger)" : undefined }}>{fmt(totaux.valEcart)}</dd></div>}
              <div><dt className="text-xs text-muted">Valeur de l&apos;inventaire</dt><dd className="font-medium">{fmt(totaux.valInventaire)}</dd></div>
            </dl>
          )}

          {inv && restantes > 0 && <MessageBar intent="warning"><MessageBarBody><MessageBarTitle>{restantes} article(s) non saisi(s)</MessageBarTitle>Leur stock restera inchangé. Pour les mettre à zéro, passez d&apos;abord par « Mise à jour du fichier ».</MessageBarBody></MessageBar>}
          {inv && !autorise && <MessageBar intent="info"><MessageBarBody>Votre profil ne permet pas de valider un inventaire.</MessageBarBody></MessageBar>}
          {erreur && <MessageBar intent="error" role="alert"><MessageBarBody><MessageBarTitle>Validation impossible</MessageBarTitle>{erreur}</MessageBarBody></MessageBar>}

          <PrimaryButton disabled={!inv || !autorise || !saisies} onClick={() => setConfirm(true)}>Valider l&apos;inventaire</PrimaryButton>
        </div>
      </Surface>

      <ConfirmDialog open={confirm} title="Valider l'inventaire" confirmLabel="Valider l'inventaire" busy={valider.isPending} onCancel={() => setConfirm(false)} onConfirm={() => { setErreur(null); valider.mutate(); }}>
        <p>Le stock du dépôt {inv?.depot} sera ajusté aux quantités comptées pour {saisies} article(s). L&apos;inventaire n° {inv?.numero} sera clôturé. Une annulation reste possible depuis « Mise à jour du fichier ».</p>
      </ConfirmDialog>
    </div>
  );
}
