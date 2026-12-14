"use client";

import clsx from "clsx";

export interface Step {
  id: string;
  label: string;
  /** Précision courte sous le libellé (masquée sur petit écran). */
  hint?: string;
  /** L'étape contient une erreur à corriger. */
  error?: boolean;
}

interface Props {
  steps: Step[];
  current: number;
  /** Plus loin atteint : les étapes jusque-là restent cliquables. */
  reached: number;
  onSelect(index: number): void;
  /** Navigation libre : toutes les étapes sont cliquables, sans notion d'étape « faite ». */
  libre?: boolean;
}

/** Stepper horizontal pour les formulaires lourds. Une étape non atteinte n'est pas cliquable. */
export function Stepper({ steps, current, reached, onSelect, libre }: Props) {
  return (
    <nav aria-label="Étapes de la saisie" className="no-print">
      <ol className="flex items-center gap-2">
        {steps.map((s, i) => {
          const state = s.error ? "error" : i === current ? "current" : !libre && (i < current || i <= reached) ? "done" : "todo";
          const enabled = libre || i <= reached;
          return (
            <li key={s.id} className={clsx("flex items-center gap-2", i < steps.length - 1 && "flex-1")}>
              <button
                type="button" disabled={!enabled} onClick={() => onSelect(i)}
                aria-current={i === current ? "step" : undefined}
                className="group flex items-center gap-2.5 rounded-full py-1 pr-2 text-left disabled:cursor-not-allowed"
              >
                <span className="step-dot" data-state={state} aria-hidden>{state === "done" ? "✓" : state === "error" ? "!" : i + 1}</span>
                <span className="leading-tight">
                  <span className={clsx("block text-sm font-semibold", i === current ? "text-foreground" : "text-muted")}>{s.label}</span>
                  {s.hint && <span className="hidden text-xs text-muted sm:block">{s.hint}</span>}
                </span>
                {s.error && <span className="sr-only">Erreur dans cette étape</span>}
              </button>
              {i < steps.length - 1 && <span className="step-bar" data-done={i < current} aria-hidden><span /></span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
