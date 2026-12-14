"use client";

import { useState } from "react";
import { Button, Field, Input, Text, useId } from "@fluentui/react-components";
import { MoreHorizontal20Regular } from "@fluentui/react-icons";
import { Dialog } from "./Dialog";

export interface LookupItem { code: string; label: string }

interface Props {
  value: string;
  onChange(code: string): void;
  items: LookupItem[];
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  /** Mode compact (cellule de grille) : sans libellé ni étiquette. */
  compact?: boolean;
  id?: string;
  /** N'affiche pas « Code inconnu » pendant la saisie (contrôle différé à la soumission). */
  silent?: boolean;
}

/** Équivalent web de la liste de valeurs F9 : saisie directe du code, ou recherche dans un dialogue. */
export function LookupField({ value, onChange, items, label, placeholder, disabled, required, compact, id, silent }: Props) {
  const auto = useId("lookup");
  const inputId = id ?? auto;
  const [open, setOpen] = useState(false);
  const courant = items.find((i) => i.code === value);
  const inconnu = !silent && value !== "" && !courant;

  const input = (
    <Input
      id={inputId} value={value} disabled={disabled} placeholder={placeholder}
      appearance={compact ? "underline" : "outline"} style={{ width: "100%" }}
      onChange={(_, d) => onChange(d.value.toUpperCase())}
      onKeyDown={(e) => { if (e.key === "F9") { e.preventDefault(); setOpen(true); } }}
      contentAfter={
        <Button appearance="transparent" size="small" disabled={disabled} onClick={() => setOpen(true)} icon={<MoreHorizontal20Regular />}
          aria-label={`Liste des valeurs${label ? ` : ${label}` : ""} (F9)`} title="Liste des valeurs (F9)" />
      }
    />
  );

  return (
    <>
      {compact ? input : (
        <Field label={label} required={required} validationState={inconnu ? "error" : "none"}
          validationMessage={inconnu ? "Code inconnu" : undefined} hint={courant?.label}>
          {input}
        </Field>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title={label ?? "Liste des valeurs"}>
        <Picker items={items} onPick={(c) => { onChange(c); setOpen(false); }} />
      </Dialog>
    </>
  );
}

function Picker({ items, onPick }: { items: LookupItem[]; onPick(code: string): void }) {
  const [q, setQ] = useState("");
  const [actif, setActif] = useState(0);
  const filtres = items.filter((i) => `${i.code} ${i.label}`.toLowerCase().includes(q.trim().toLowerCase()));
  const idx = Math.min(actif, Math.max(filtres.length - 1, 0));

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); setActif(Math.min(idx + 1, filtres.length - 1)); }
        if (e.key === "ArrowUp") { e.preventDefault(); setActif(Math.max(idx - 1, 0)); }
        if (e.key === "Enter" && filtres[idx]) { e.preventDefault(); onPick(filtres[idx].code); }
      }}
    >
      <Input autoFocus style={{ width: "100%", marginBottom: 8 }} placeholder="Rechercher par code ou libellé" aria-label="Rechercher"
        value={q} onChange={(_, d) => { setQ(d.value); setActif(0); }} />
      <ul className="max-h-72 overflow-auto rounded-lg border border-line" role="listbox" aria-label="Valeurs">
        {filtres.length === 0 && <li className="p-3 text-muted">Aucun résultat</li>}
        {filtres.map((i, n) => (
          <li key={i.code} role="option" aria-selected={n === idx}>
            <button type="button" onClick={() => onPick(i.code)} onMouseEnter={() => setActif(n)}
              className="flex w-full gap-3 px-3 py-1.5 text-left" style={n === idx ? { background: "var(--xg-wash)" } : undefined}>
              <Text font="monospace" style={{ width: 96, flexShrink: 0 }}>{i.code}</Text><Text truncate>{i.label}</Text>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
