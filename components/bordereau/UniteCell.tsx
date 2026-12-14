"use client";

import { useState } from "react";
import { Button } from "@fluentui/react-components";
import { UNITES } from "@/domain/types";
import { Dialog } from "../Dialog";

/** Unité de saisie : ouvre le choix Pièces / Cartons avec leurs coefficients, affiche l'abréviation. */
export function UniteCell({ value, onChoose }: { value: string; onChoose(code: string, coef: number): void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button data-focus appearance="outline" size="small" aria-label={`Unité ${value || "à choisir"}`} style={{ minWidth: 64 }}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === "Enter") e.stopPropagation(); }}>
        {value || "Choisir"}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Choisir l'unité">
        <ul className="space-y-2">
          {UNITES.map((u) => (
            <li key={u.code}>
              <Button appearance={u.code === value ? "primary" : "outline"} style={{ width: "100%", justifyContent: "space-between" }}
                onClick={() => { onChoose(u.code, u.coef); setOpen(false); }}>
                <span>{u.label} ({u.code})</span><span>Coefficient {u.coef}</span>
              </Button>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
