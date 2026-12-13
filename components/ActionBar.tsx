"use client";

import { Button, Text } from "@fluentui/react-components";
import { PrimaryButton, SecondaryButton } from "./ui";

export interface Action {
  label: string;
  onClick(): void;
  disabled?: boolean;
  hidden?: boolean;
  variant?: "primary" | "danger";
  hint?: string; // ex. « F10 »
}

/** Équivalent de la barre d'outils du desktop (enregistrer, nouveau, dupliquer, imprimer…). */
export function ActionBar({ actions }: { actions: Action[] }) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2" role="toolbar" aria-label="Actions">
      {actions.filter((a) => !a.hidden).map((a) => {
        const content = <>{a.label}{a.hint && <Text size={100} style={{ marginLeft: 6, opacity: 0.8 }}>{a.hint}</Text>}</>;
        if (a.variant === "primary") return <PrimaryButton key={a.label} disabled={a.disabled} onClick={a.onClick} title={a.hint}>{content}</PrimaryButton>;
        if (a.variant === "danger") return <SecondaryButton key={a.label} danger disabled={a.disabled} onClick={a.onClick}>{content}</SecondaryButton>;
        return <Button key={a.label} appearance="outline" shape="circular" disabled={a.disabled} onClick={a.onClick} title={a.hint}>{content}</Button>;
      })}
    </div>
  );
}
