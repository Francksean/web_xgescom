"use client";

import { useRef } from "react";
import { Button, Input, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { Add20Regular, Dismiss16Regular } from "@fluentui/react-icons";
import { LookupField, type LookupItem } from "./LookupField";

export interface Col<T> {
  key: keyof T & string;
  header: string;
  kind: "text" | "number" | "lookup" | "readonly" | "select" | "custom";
  items?: LookupItem[];
  /** Lookup : pas de message « Code inconnu » pendant la saisie. */
  silent?: boolean;
  width?: string;
  align?: "right";
  /** Cellule éditable pour cette ligne ? (défaut : oui sauf kind readonly) */
  editable?: (row: T) => boolean;
  format?: (v: T[keyof T], row: T) => string;
  /** Cellule sur mesure (kind "custom") : `update` applique un correctif à la ligne. */
  render?: (row: T, update: (patch: Partial<T>) => void) => React.ReactNode;
}

interface Props<T> {
  rows: T[];
  cols: Col<T>[];
  onChange(rows: T[]): void;
  /** Fournit une ligne vide : active l'ajout automatique en fin de grille (Entrée sur la dernière ligne). */
  newRow?: () => T;
  /** Appelé après modification d'une cellule, pour recalculs (ex. désignation d'un article). */
  onCellChange?(row: T, key: keyof T & string, rowIndex: number): T;
  disabled?: boolean;
  ariaLabel: string;
  /** Ligne ayant le focus (pour un panneau d'informations contextuel). */
  onRowFocus?(rowIndex: number): void;
  /** Message d'erreur par index de ligne, affiché sous la grille et signalé sur la ligne. */
  rowErrors?: Record<number, string>;
  /** Affiche le bouton de suppression de ligne (défaut : oui). */
  canDelete?: boolean;
}

const editableCell = <T,>(c: Col<T>, row: T) => c.kind !== "readonly" && (c.editable ? c.editable(row) : true);

/**
 * Grille de saisie tabulaire. Clavier : Entrée → cellule suivante (ligne suivante en fin de ligne),
 * ↑/↓ → même colonne ligne précédente/suivante. Entrée sur la dernière ligne ajoute une ligne si `newRow` est fourni.
 */
export function DataGrid<T extends object>({ rows, cols, onChange, newRow, onCellChange, disabled, ariaLabel, onRowFocus, rowErrors, canDelete = true }: Props<T>) {
  const root = useRef<HTMLDivElement>(null);

  const focus = (r: number, c: number) => {
    const el = root.current?.querySelector<HTMLElement>(`[data-cell="${r}-${c}"] input, [data-cell="${r}-${c}"] select, [data-cell="${r}-${c}"] button[data-focus]`);
    if (el) { el.focus(); if (el instanceof HTMLInputElement) el.select(); return true; }
    return false;
  };

  const setCell = (ri: number, key: keyof T & string, value: unknown) => {
    const next = rows.map((r, i) => {
      if (i !== ri) return r;
      const updated = { ...r, [key]: value } as T;
      return onCellChange ? onCellChange(updated, key, ri) : updated;
    });
    onChange(next);
  };

  const patchRow = (ri: number, key: keyof T & string, patch: Partial<T>) =>
    onChange(rows.map((r, i) => {
      if (i !== ri) return r;
      const updated = { ...r, ...patch };
      return onCellChange ? onCellChange(updated, key, ri) : updated;
    }));

  const moveNext = (ri: number, ci: number) => {
    for (let c = ci + 1; c < cols.length; c++) if (editableCell(cols[c], rows[ri]) && focus(ri, c)) return;
    if (ri + 1 < rows.length) {
      for (let c = 0; c < cols.length; c++) if (editableCell(cols[c], rows[ri + 1]) && focus(ri + 1, c)) return;
    } else if (newRow) {
      onChange([...rows, newRow()]);
      setTimeout(() => { for (let c = 0; c < cols.length; c++) if (focus(ri + 1, c)) return; }, 0);
    }
  };

  const onKey = (e: React.KeyboardEvent, ri: number, ci: number) => {
    if (e.key === "Enter") { e.preventDefault(); moveNext(ri, ci); }
    else if (e.key === "ArrowDown" && !(e.target instanceof HTMLSelectElement)) { e.preventDefault(); focus(ri + 1, ci); }
    else if (e.key === "ArrowUp" && !(e.target instanceof HTMLSelectElement)) { e.preventDefault(); focus(ri - 1, ci); }
  };

  return (
    <div ref={root} className="xg-tablewrap">
      <Table size="small" aria-label={ariaLabel} style={{ minWidth: "max-content", width: "100%" }}>
        <TableHeader>
          <TableRow>
            <TableHeaderCell style={{ width: 32 }}>#</TableHeaderCell>
            {cols.map((c) => <TableHeaderCell key={c.key} style={{ width: c.width, justifyContent: c.align === "right" ? "flex-end" : undefined }}>{c.header}</TableHeaderCell>)}
            {!disabled && canDelete && <TableHeaderCell style={{ width: 44 }}><span className="sr-only">Supprimer</span></TableHeaderCell>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && <TableRow><TableCell style={{ justifyContent: "center", color: "var(--muted)" }}>Aucune ligne</TableCell></TableRow>}
          {rows.map((row, ri) => (
            <TableRow key={ri} onFocus={() => onRowFocus?.(ri)} aria-invalid={!!rowErrors?.[ri]}
              style={rowErrors?.[ri] ? { background: "rgb(177 14 28 / 0.07)" } : undefined}>
              <TableCell style={{ color: "var(--muted)" }}>{ri + 1}</TableCell>
              {cols.map((c, ci) => {
                const v = row[c.key];
                const edit = !disabled && editableCell(c, row);
                const shown = c.format ? c.format(v, row) : String(v ?? "");
                return (
                  <TableCell key={c.key} data-cell={`${ri}-${ci}`} style={{ width: c.width, justifyContent: c.align === "right" ? "flex-end" : undefined }} onKeyDown={(e) => onKey(e, ri, ci)}>
                    {!edit ? <span style={{ padding: "0 4px" }}>{shown}</span>
                      : c.kind === "custom" ? c.render?.(row, (patch) => patchRow(ri, c.key, patch))
                      : c.kind === "lookup" ? (
                        <LookupField compact silent={c.silent} value={String(v ?? "")} items={c.items ?? []} onChange={(x) => setCell(ri, c.key, x)} />
                      ) : c.kind === "select" ? (
                        <Select appearance="underline" value={String(v ?? "")} onChange={(_, d) => setCell(ri, c.key, d.value)} aria-label={c.header}>
                          {(c.items ?? []).map((i) => <option key={i.code} value={i.code}>{i.label}</option>)}
                        </Select>
                      ) : c.kind === "number" ? (
                        <Input type="number" appearance="underline" aria-label={c.header} style={{ width: "100%" }} input={{ style: { textAlign: "right" }, step: "any" }}
                          value={Number.isFinite(v as number) ? String(v) : ""} onChange={(_, d) => setCell(ri, c.key, d.value === "" ? NaN : Number(d.value))} />
                      ) : (
                        <Input appearance="underline" aria-label={c.header} style={{ width: "100%" }} value={String(v ?? "")} onChange={(_, d) => setCell(ri, c.key, d.value)} />
                      )}
                  </TableCell>
                );
              })}
              {!disabled && canDelete && (
                <TableCell>
                  <Button appearance="subtle" size="small" shape="circular" icon={<Dismiss16Regular />} aria-label={`Supprimer la ligne ${ri + 1}`}
                    onClick={() => onChange(rows.filter((_, i) => i !== ri))} />
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!disabled && newRow && (
        <div className="border-t border-line p-2">
          <Button appearance="subtle" shape="circular" icon={<Add20Regular />} onClick={() => onChange([...rows, newRow()])}>Ajouter une ligne</Button>
        </div>
      )}
    </div>
  );
}
