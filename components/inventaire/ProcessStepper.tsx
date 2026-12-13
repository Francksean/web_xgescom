"use client";

import { useRouter } from "next/navigation";
import type { StatutInventaire } from "@/domain/types";
import { Stepper, type Step } from "../Stepper";

const ETAPES: (Step & { href: string })[] = [
  { id: "prep", label: "Préparation", hint: "Stock théorique figé", href: "/inventaires/preparation" },
  { id: "releves", label: "Relevés", hint: "Comptage et saisie", href: "/inventaires/releves" },
  { id: "maj", label: "Mise à jour", hint: "Théorique et zéros", href: "/inventaires/mise-a-jour" },
  { id: "valid", label: "Validation", hint: "Ajuste le stock", href: "/inventaires/validation" },
];

const COURANTE: Record<StatutInventaire, number> = { PREPARE: 1, EN_RELEVE: 1, MIS_A_JOUR: 2, VALIDE: 3, EPURE: 3 };

/** Avancement de l'inventaire dans le circuit ; cliquer une étape ouvre l'écran correspondant. */
export function ProcessStepper({ numero, statut }: { numero: number; statut: StatutInventaire }) {
  const router = useRouter();
  const courante = COURANTE[statut];
  return (
    <Stepper
      steps={ETAPES.map(({ id, label, hint }) => ({ id, label, hint }))}
      current={courante} reached={Math.max(courante, 1)}
      onSelect={(i) => router.push(i === 0 ? "/inventaires/preparation" : `${ETAPES[i].href}?n=${numero}`)}
    />
  );
}
