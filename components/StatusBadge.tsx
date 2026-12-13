"use client";

import { Badge, type BadgeProps } from "@fluentui/react-components";

const TONES: Record<string, { label: string; color: BadgeProps["color"] }> = {
  SAISIE: { label: "Saisi", color: "informative" },
  VALIDE: { label: "Validé", color: "success" },
  ANNULE: { label: "Annulé", color: "danger" },
  CLOTURE: { label: "Clôturé", color: "brand" },
  PREPARE: { label: "Préparé", color: "informative" },
  EN_RELEVE: { label: "En relevé", color: "warning" },
  MIS_A_JOUR: { label: "Mis à jour", color: "brand" },
  EPURE: { label: "Épuré", color: "danger" },
};

export function StatusBadge({ statut }: { statut: string }) {
  const t = TONES[statut] ?? { label: statut, color: "informative" as const };
  return <Badge appearance="tint" shape="circular" color={t.color}>{t.label}</Badge>;
}
