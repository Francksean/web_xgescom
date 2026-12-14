"use client";

import { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import Link from "next/link";
import { Button, Checkbox, Field, Input, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { Add20Regular, ArrowDownload20Regular, ArrowUpload20Regular, Delete20Regular, Edit20Regular } from "@fluentui/react-icons";
import { PageHeader, PrimaryButton } from "./ui";
import type { RefName } from "@/lib/api";
import { useReferentiel, useSaveReferentiel } from "@/lib/hooks";
import { useAuth } from "@/lib/auth/context";
import {
  coerce, emptyRow, mapHeaders, refConfig, validateRow, REF_CONFIGS,
  type FieldDef, type RefConfig, type Row,
} from "@/lib/referentiels-config";
import { Dialog } from "./Dialog";
import { LookupField, type LookupItem } from "./LookupField";
import { useToast } from "./Toast";

/** Items de liste de valeurs d'un référentiel ({code, libellé}). */
function toItems(cfg: RefConfig, rows: Row[] | undefined): LookupItem[] {
  return (rows ?? []).map((r) => ({ code: String(r.code), label: String(r[cfg.labelKey] ?? "") }));
}

interface ImportPreview { aCreer: Row[]; aMaj: Row[]; erreurs: string[] }

export function RefCrud({ name }: { name: RefName }) {
  const cfg = refConfig(name)!;
  const { can } = useAuth();
  const toast = useToast();
  const editable = can("gererReferentiels");

  const main = useReferentiel(name);
  // Les référentiels cibles des listes de valeurs (hooks inconditionnels).
  const lk = {
    etablissements: useReferentiel("etablissements"), depots: useReferentiel("depots"),
    familles: useReferentiel("familles"), fournisseurs: useReferentiel("fournisseurs"),
  } as Partial<Record<RefName, { data?: unknown[] }>>;
  const save = useSaveReferentiel(name);

  const lookupItems = useMemo(() => {
    const out: Partial<Record<RefName, LookupItem[]>> = {};
    for (const k of Object.keys(lk) as RefName[]) out[k] = toItems(refConfig(k)!, lk[k]?.data as Row[] | undefined);
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lk.etablissements?.data, lk.depots?.data, lk.familles?.data, lk.fournisseurs?.data]);
  const lookupSets = useMemo(
    () => Object.fromEntries(Object.entries(lookupItems).map(([k, v]) => [k, new Set(v!.map((i) => i.code))])) as Partial<Record<RefName, Set<string>>>,
    [lookupItems],
  );

  const rows = (main.data ?? []) as unknown as Row[];
  const [q, setQ] = useState("");
  const [edition, setEdition] = useState<{ row: Row; creation: boolean } | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtres = rows.filter((r) => JSON.stringify(Object.values(r)).toLowerCase().includes(q.trim().toLowerCase()));
  const colonnes = cfg.fields.filter((f) => f.list);

  async function persist(next: Row[], message: string) {
    try { await save.mutateAsync(next as never); toast.ok(message); return true; }
    catch (e) { toast.erreur(e instanceof Error ? e.message : "Échec de l'enregistrement."); return false; }
  }

  async function onSubmit(row: Row, creation: boolean) {
    const errs = validateRow(cfg, row, lookupSets);
    if (creation && rows.some((r) => r.code === row.code)) errs.push(`Le code ${row.code} existe déjà`);
    if (errs.length) { toast.erreur(errs.join(" · ")); return; }
    const next = creation ? [...rows, row] : rows.map((r) => (r.code === row.code ? row : r));
    if (await persist(next, creation ? "Enregistrement créé." : "Enregistrement modifié.")) setEdition(null);
  }

  async function onDelete(row: Row) {
    if (!confirm(`Supprimer « ${row.code} » ?`)) return;
    await persist(rows.filter((r) => r.code !== row.code), "Enregistrement supprimé.");
  }

  async function onFile(file: File) {
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: "", raw: false });
      if (!data.length) { toast.erreur("Fichier vide."); return; }
      const map = mapHeaders(cfg, Object.keys(data[0]));
      const manquants = cfg.fields.filter((f) => f.required && !Object.values(map).includes(f));
      if (manquants.length) { toast.erreur(`Colonnes manquantes : ${manquants.map((f) => f.label).join(", ")}`); return; }

      const existants = new Set(rows.map((r) => String(r.code)));
      const vus = new Set<string>();
      const p: ImportPreview = { aCreer: [], aMaj: [], erreurs: [] };
      data.forEach((d, i) => {
        const row = emptyRow(cfg);
        for (const [h, f] of Object.entries(map)) row[f.key] = coerce(f, d[h]);
        const errs = validateRow(cfg, row, lookupSets);
        const code = String(row.code);
        if (vus.has(code)) errs.push("code en double dans le fichier");
        vus.add(code);
        if (errs.length) p.erreurs.push(`Ligne ${i + 2} (${code || "?"}) : ${errs.join(", ")}`);
        else (existants.has(code) ? p.aMaj : p.aCreer).push(row);
      });
      setPreview(p);
    } catch { toast.erreur("Fichier illisible (CSV ou Excel attendu)."); }
    finally { if (fileRef.current) fileRef.current.value = ""; }
  }

  async function confirmImport() {
    if (!preview) return;
    const maj = new Map(preview.aMaj.map((r) => [String(r.code), r]));
    const next = [...rows.map((r) => maj.get(String(r.code)) ?? r), ...preview.aCreer];
    if (await persist(next, `Import terminé : ${preview.aCreer.length} créé(s), ${preview.aMaj.length} mis à jour.`)) setPreview(null);
  }

  function exporter() {
    const feuille = XLSX.utils.json_to_sheet(rows.map((r) => Object.fromEntries(cfg.fields.map((f) => [f.label, f.kind === "boolean" ? (r[f.key] ? "O" : "N") : r[f.key]]))));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, feuille, cfg.titre.slice(0, 31));
    XLSX.writeFile(wb, `${cfg.name}.xlsx`);
  }

  const afficher = (f: FieldDef, v: unknown) =>
    f.kind === "boolean" ? (v ? "Oui" : "Non")
      : f.kind === "number" ? (typeof v === "number" && !Number.isNaN(v) ? v.toLocaleString("fr-FR") : "")
      : f.kind === "select" ? (f.options?.find((o) => o.code === String(v))?.label ?? String(v))
      : String(v ?? "");

  return (
    <div className="space-y-4">
      <PageHeader
        title={cfg.titre} subtitle={`${rows.length} enregistrement(s)`}
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <Input placeholder="Filtrer" aria-label="Filtrer" value={q} onChange={(_, d) => setQ(d.value)} style={{ width: 200 }} />
            <Button appearance="outline" shape="circular" icon={<ArrowDownload20Regular />} onClick={exporter} disabled={!rows.length}>Exporter</Button>
            {editable && (
              <>
                <Button appearance="outline" shape="circular" icon={<ArrowUpload20Regular />} onClick={() => fileRef.current?.click()}>Importer</Button>
                <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
                <PrimaryButton icon={<Add20Regular />} onClick={() => setEdition({ row: emptyRow(cfg), creation: true })}>Nouveau</PrimaryButton>
              </>
            )}
          </div>
        }
      />

      {nav(name)}

      {main.isError && <p role="alert" className="text-danger">Chargement impossible.</p>}
      <div className="xg-tablewrap">
        <Table aria-label={cfg.titre} style={{ minWidth: "max-content", width: "100%" }}>
          <TableHeader>
            <TableRow>{colonnes.map((f) => <TableHeaderCell key={f.key} style={{ justifyContent: f.kind === "number" ? "flex-end" : undefined }}>{f.label}</TableHeaderCell>)}{editable && <TableHeaderCell style={{ width: 130 }}><span className="sr-only">Actions</span></TableHeaderCell>}</TableRow>
          </TableHeader>
          <TableBody>
            {main.isLoading && <TableRow><TableCell>Chargement…</TableCell></TableRow>}
            {!main.isLoading && !filtres.length && <TableRow><TableCell style={{ color: "var(--muted)" }}>{q ? "Aucun résultat pour ce filtre." : `Aucun ${cfg.singulier}. ${editable ? "Créez-en un ou importez un fichier." : ""}`}</TableCell></TableRow>}
            {filtres.map((r) => (
              <TableRow key={String(r.code)}>
                {colonnes.map((f) => <TableCell key={f.key} style={{ justifyContent: f.kind === "number" ? "flex-end" : undefined }}>{afficher(f, r[f.key])}</TableCell>)}
                {editable && (
                  <TableCell style={{ justifyContent: "flex-end", gap: 4 }}>
                    <Button appearance="subtle" size="small" shape="circular" icon={<Edit20Regular />} aria-label={`Modifier ${r.code}`} onClick={() => setEdition({ row: { ...r }, creation: false })} />
                    <Button appearance="subtle" size="small" shape="circular" icon={<Delete20Regular />} aria-label={`Supprimer ${r.code}`} onClick={() => onDelete(r)} />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {!editable && <p className="text-xs text-muted">Lecture seule : la gestion des référentiels est réservée à l&apos;administrateur.</p>}

      <Dialog open={!!edition} onClose={() => setEdition(null)} title={`${edition?.creation ? "Nouveau" : "Modifier"} ${cfg.singulier}`}>
        {edition && <RowForm cfg={cfg} initial={edition.row} creation={edition.creation} lookups={lookupItems} busy={save.isPending}
          onCancel={() => setEdition(null)} onSubmit={(r) => onSubmit(r, edition.creation)} />}
      </Dialog>

      <Dialog open={!!preview} onClose={() => setPreview(null)} title="Aperçu de l'import" wide>
        {preview && (
          <div className="space-y-3">
            <p>{preview.aCreer.length} à créer, {preview.aMaj.length} à mettre à jour, <span className={preview.erreurs.length ? "text-danger" : ""}>{preview.erreurs.length} en erreur</span>.</p>
            {preview.erreurs.length > 0 && (
              <ul className="max-h-48 list-disc overflow-auto rounded-lg border border-line p-3 pl-6 text-sm text-danger">
                {preview.erreurs.map((e) => <li key={e}>{e}</li>)}
              </ul>
            )}
            <p className="text-xs text-muted">Seules les lignes valides sont importées. Les lignes en erreur sont ignorées.</p>
            <div className="flex justify-end gap-2">
              <Button appearance="outline" shape="circular" onClick={() => setPreview(null)}>Annuler</Button>
              <PrimaryButton disabled={(!preview.aCreer.length && !preview.aMaj.length) || save.isPending} onClick={confirmImport}>Importer</PrimaryButton>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

function nav(current: string) {
  return (
    <nav aria-label="Référentiels" className="no-print flex flex-wrap gap-1.5">
      {REF_CONFIGS.map((c) => (
        <Link key={c.name} href={`/referentiels/${c.name}`} aria-current={c.name === current ? "page" : undefined}
          className="nav-link w-auto" style={{ borderRadius: 9999, padding: "0.3rem 0.9rem", border: "1px solid var(--border)" }}>{c.titre}</Link>
      ))}
    </nav>
  );
}

function RowForm({ cfg, initial, creation, lookups, busy, onSubmit, onCancel }: {
  cfg: RefConfig; initial: Row; creation: boolean; lookups: Partial<Record<RefName, LookupItem[]>>; busy: boolean;
  onSubmit(r: Row): void; onCancel(): void;
}) {
  const [row, setRow] = useState<Row>(initial);
  const set = (k: string, v: unknown) => setRow((r) => ({ ...r, [k]: v }));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(row); }} className="space-y-4 pt-2">
      <div className="grid gap-4 sm:grid-cols-2">
        {cfg.fields.map((f) => {
          if (f.kind === "lookup") return <LookupField key={f.key} label={f.label} required={f.required} value={String(row[f.key] ?? "")} items={lookups[f.lookup!] ?? []} onChange={(v) => set(f.key, v)} />;
          if (f.kind === "boolean") return <Checkbox key={f.key} label={f.label} checked={!!row[f.key]} onChange={(_, d) => set(f.key, !!d.checked)} style={{ alignSelf: "end" }} />;
          if (f.kind === "select") return (
            <Field key={f.key} label={f.label} required={f.required}>
              <Select value={String(row[f.key])} onChange={(_, d) => set(f.key, Number(d.value))}>
                {f.options!.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
              </Select>
            </Field>
          );
          return (
            <Field key={f.key} label={f.label} required={f.required}>
              <Input type={f.kind === "number" ? "number" : "text"} disabled={f.key === "code" && !creation} autoFocus={f.key === "code" && creation}
                value={f.kind === "number" ? (typeof row[f.key] === "number" && !Number.isNaN(row[f.key]) ? String(row[f.key]) : "") : String(row[f.key] ?? "")}
                onChange={(_, d) => set(f.key, f.kind === "number" ? (d.value === "" ? NaN : Number(d.value)) : f.key === "code" ? d.value.toUpperCase() : d.value)} />
            </Field>
          );
        })}
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" appearance="outline" shape="circular" onClick={onCancel}>Annuler</Button>
        <PrimaryButton type="submit" disabled={busy}>Enregistrer</PrimaryButton>
      </div>
    </form>
  );
}
