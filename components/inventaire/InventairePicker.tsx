"use client";

import { Field, Select } from "@fluentui/react-components";
import { useInventaires } from "@/lib/hooks";
import type { Inventaire } from "@/domain/types";

export const STATUT_LABEL: Record<string, string> = {
  PREPARE: "préparé", EN_RELEVE: "en relevé", MIS_A_JOUR: "mis à jour", VALIDE: "validé", EPURE: "épuré",
};

interface Props {
  value?: number;
  onChange(n: number | undefined): void;
  /** Ne propose que les inventaires pour lesquels l'écran a un sens. */
  filtre?: (i: Inventaire) => boolean;
  label?: string;
  /** Message affiché quand aucun inventaire n'est éligible. */
  vide?: string;
}

/** Choix de l'inventaire sur lequel travaille l'écran. */
export function InventairePicker({ value, onChange, filtre, label = "Inventaire", vide = "Aucun inventaire disponible pour cette étape." }: Props) {
  const q = useInventaires();
  const liste = (q.data ?? []).filter((i) => !filtre || filtre(i));
  return (
    <Field label={label} required validationState={q.isSuccess && !liste.length ? "error" : "none"} validationMessage={q.isSuccess && !liste.length ? vide : undefined}>
      <Select value={value != null ? String(value) : ""} onChange={(_, d) => onChange(d.value ? Number(d.value) : undefined)} disabled={q.isLoading}>
        <option value="">{q.isLoading ? "Chargement" : "Choisir un inventaire"}</option>
        {liste.map((i) => (
          <option key={i.numero} value={i.numero}>
            n° {i.numero} : dépôt {i.depot}, {i.date}, {i.express ? "express, " : ""}{STATUT_LABEL[i.statut]}
          </option>
        ))}
      </Select>
    </Field>
  );
}
