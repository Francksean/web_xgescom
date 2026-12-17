import type { RefName } from "@/lib/api/types";

export type FieldKind = "text" | "number" | "boolean" | "select" | "lookup";

export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  options?: { code: string; label: string }[];
  /** Référentiel cible pour kind = "lookup". */
  lookup?: RefName;
  /** Affiché dans la liste. */
  list?: boolean;
}

export interface RefConfig {
  name: RefName;
  titre: string;
  singulier: string;
  fields: FieldDef[];
  /** Clé du libellé affiché dans les listes de valeurs. */
  labelKey: string;
}

const code: FieldDef = { key: "code", label: "Code", kind: "text", required: true, list: true };
const libelle: FieldDef = { key: "libelle", label: "Libellé", kind: "text", required: true, list: true };

export const REF_CONFIGS: RefConfig[] = [
  { name: "etablissements", titre: "Établissements", singulier: "établissement", labelKey: "libelle", fields: [code, libelle] },
  {
    name: "depots", titre: "Dépôts", singulier: "dépôt", labelKey: "libelle",
    fields: [code, libelle, { key: "etablissement", label: "Établissement", kind: "lookup", lookup: "etablissements", required: true, list: true }],
  },
  {
    name: "zones", titre: "Zones", singulier: "zone", labelKey: "libelle",
    fields: [code, libelle, { key: "depot", label: "Dépôt", kind: "lookup", lookup: "depots", required: true, list: true }],
  },
  { name: "familles", titre: "Familles", singulier: "famille", labelKey: "libelle", fields: [code, libelle] },
  { name: "fournisseurs", titre: "Fournisseurs", singulier: "fournisseur", labelKey: "libelle", fields: [code, libelle] },
  {
    name: "articles", titre: "Articles", singulier: "article", labelKey: "designation",
    fields: [
      code,
      { key: "designation", label: "Désignation", kind: "text", required: true, list: true },
      { key: "unite", label: "Unité", kind: "text", required: true, list: true },
      { key: "famille", label: "Famille", kind: "lookup", lookup: "familles", required: true, list: true },
      { key: "fournisseur", label: "Fournisseur", kind: "lookup", lookup: "fournisseurs" },
      { key: "nature", label: "Nature", kind: "text" },
      { key: "rayon", label: "Rayon", kind: "text" },
      { key: "emplacement", label: "Emplacement", kind: "text" },
      { key: "prixRevient", label: "Prix de revient", kind: "number", required: true, list: true },
      { key: "reference", label: "Référence", kind: "text" },
      { key: "tarifPublic", label: "Tarif public", kind: "number" },
      { key: "poidsBrut", label: "Poids brut (kg)", kind: "number" },
      { key: "poidsNet", label: "Poids net (kg)", kind: "number" },
      { key: "volume", label: "Volume (L)", kind: "number" },
      { key: "tenuEnStock", label: "Tenu en stock", kind: "boolean", list: true },
      { key: "divers", label: "Article divers", kind: "boolean" },
    ],
  },
  { name: "naturesArticles", titre: "Natures d'articles", singulier: "nature d'articles", labelKey: "libelle", fields: [code, libelle] },
  { name: "naturesTiers", titre: "Natures de tiers", singulier: "nature de tiers", labelKey: "libelle", fields: [code, libelle] },
  {
    name: "typesBordereau", titre: "Types de bordereau", singulier: "type de bordereau", labelKey: "libelle",
    fields: [
      code, libelle,
      {
        key: "sens", label: "Sens du mouvement", kind: "select", required: true, list: true,
        options: [{ code: "1", label: "Entrée (+)" }, { code: "-1", label: "Sortie (−)" }, { code: "0", label: "Neutre" }],
      },
      { key: "puEditable", label: "PU saisissable", kind: "boolean" },
      { key: "depotDestinataire", label: "Dépôt destinataire requis", kind: "boolean" },
      { key: "numeroMarche", label: "N° de marché requis", kind: "boolean" },
    ],
  },
];

export const refConfig = (name: string) => REF_CONFIGS.find((c) => c.name === name);

export type Row = Record<string, unknown>;

const VRAI = new Set(["o", "oui", "1", "true", "x", "vrai", "y", "yes"]);
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Convertit une valeur brute (CSV/Excel ou formulaire) vers le type du champ. */
export function coerce(f: FieldDef, raw: unknown): unknown {
  if (f.kind === "boolean") return typeof raw === "boolean" ? raw : VRAI.has(String(raw ?? "").trim().toLowerCase());
  if (f.kind === "number") {
    if (raw === "" || raw == null) return NaN;
    return typeof raw === "number" ? raw : Number(String(raw).replace(/\s/g, "").replace(",", "."));
  }
  if (f.kind === "select" && f.key === "sens") return Number(raw);
  const s = String(raw ?? "").trim();
  return f.kind === "lookup" || f.key === "code" ? s.toUpperCase() : s;
}

/** Erreurs de validation d'une ligne ; vide si valide. */
export function validateRow(cfg: RefConfig, row: Row, lookups: Partial<Record<RefName, Set<string>>>): string[] {
  const errs: string[] = [];
  for (const f of cfg.fields) {
    const v = row[f.key];
    if (f.required && (v === "" || v == null || (typeof v === "number" && Number.isNaN(v)))) errs.push(`${f.label} obligatoire`);
    if (f.kind === "number" && typeof v === "number" && !Number.isNaN(v) && v < 0) errs.push(`${f.label} négatif`);
    if (f.kind === "select" && f.options && !f.options.some((o) => o.code === String(v))) errs.push(`${f.label} invalide`);
    if (f.kind === "lookup" && f.lookup && v && lookups[f.lookup] && !lookups[f.lookup]!.has(String(v))) errs.push(`${f.label} « ${v} » inconnu`);
  }
  return errs;
}

/** Associe les en-têtes d'un fichier (clé ou libellé, sans accents ni casse) aux champs. */
export function mapHeaders(cfg: RefConfig, headers: string[]): Record<string, FieldDef> {
  const out: Record<string, FieldDef> = {};
  for (const h of headers) {
    const f = cfg.fields.find((x) => norm(x.key) === norm(h) || norm(x.label) === norm(h));
    if (f) out[h] = f;
  }
  return out;
}

export function emptyRow(cfg: RefConfig): Row {
  return Object.fromEntries(cfg.fields.map((f) => [f.key, f.kind === "boolean" ? (f.key === "tenuEnStock") : f.kind === "number" ? NaN : f.kind === "select" ? f.options![0].code : ""]));
}
