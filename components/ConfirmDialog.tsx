"use client";

import { Button } from "@fluentui/react-components";
import { Dialog } from "./Dialog";
import { PrimaryButton, SecondaryButton } from "./ui";

interface Props {
  open: boolean;
  title: string;
  /** Verbe de l'action, repris tel quel sur le bouton (ex. « Valider l'inventaire »). */
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm(): void;
  onCancel(): void;
  children: React.ReactNode;
}

/** Confirmation d'une action irréversible : le bouton reprend le verbe de l'action. */
export function ConfirmDialog({ open, title, confirmLabel, danger, busy, onConfirm, onCancel, children }: Props) {
  return (
    <Dialog open={open} onClose={onCancel} title={title}>
      <div className="space-y-4 pt-2">
        <div className="text-sm">{children}</div>
        <div className="flex justify-end gap-2">
          <Button appearance="outline" shape="circular" onClick={onCancel}>Annuler</Button>
          {danger
            ? <SecondaryButton danger disabled={busy} onClick={onConfirm}>{busy ? "En cours" : confirmLabel}</SecondaryButton>
            : <PrimaryButton disabled={busy} onClick={onConfirm}>{busy ? "En cours" : confirmLabel}</PrimaryButton>}
        </div>
      </div>
    </Dialog>
  );
}
