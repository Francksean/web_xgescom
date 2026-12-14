"use client";

import { useRef, useState } from "react";
import { Button, Input, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@fluentui/react-components";
import { Search16Regular } from "@fluentui/react-icons";
import { sumEtats } from "@/domain/rules";
import type { Article, Depot, StockLigne } from "@/domain/types";
import { Dialog } from "../Dialog";

const fmt = (n: number) => n.toLocaleString("fr-FR");
const normal = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const droite = { justifyContent: "flex-end" } as const;

interface Props {
  value: string;
  onChange(code: string): void;
  articles: Article[];
  stock: StockLigne[];
  depots: Depot[];
  etablissement: string;
}

/**
 * Code article : Entrée sur une saisie qui n'est pas un code exact ouvre la recherche par désignation.
 * Double-clic (ou Entrée) sur une ligne pour la retenir. F9 ouvre aussi la recherche.
 */
export function ArticleCell({ value, onChange, articles, stock, depots, etablissement }: Props) {
  const [recherche, setRecherche] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const exact = articles.find((a) => a.code.toLowerCase() === value.trim().toLowerCase());

  const deLEtab = new Set(depots.filter((d) => d.etablissement === etablissement).map((d) => d.code));
  const total = (code: string, filtre: (depot: string) => boolean) =>
    stock.filter((s) => s.article === code && filtre(s.depot)).reduce((n, s) => n + sumEtats(s.parEtat), 0);

  const fermer = () => { setRecherche(null); setTimeout(() => input.current?.focus(), 50); };
  const choisir = (code: string) => { onChange(code); fermer(); };

  const resultats = recherche === null ? [] : articles.filter((a) => normal(a.designation).includes(normal(recherche.trim())));

  return (
    <>
      <Input
        ref={input} appearance="underline" aria-label="Code article" style={{ width: "100%" }} value={value}
        onChange={(_, d) => onChange(d.value)}
        onKeyDown={(e) => {
          if (e.key === "F9" || (e.key === "Enter" && !exact)) { e.preventDefault(); e.stopPropagation(); setRecherche(value); }
          else if (e.key === "Enter" && exact && exact.code !== value) onChange(exact.code);
        }}
        contentAfter={<Button appearance="transparent" size="small" icon={<Search16Regular />} aria-label="Rechercher un article" onClick={() => setRecherche(exact ? "" : value)} />}
      />
      <Dialog open={recherche !== null} onClose={fermer} title="Rechercher un article" wide>
        <Input autoFocus aria-label="Désignation contient" placeholder="Désignation contient…" value={recherche ?? ""} style={{ width: "100%" }} onChange={(_, d) => setRecherche(d.value)} />
        <p className="my-2 text-xs text-muted">{resultats.length} article(s). Double-cliquez sur une ligne pour la choisir.</p>
        <div className="xg-tablewrap max-h-80">
          <Table size="small" aria-label="Articles trouvés">
            <TableHeader><TableRow>
              <TableHeaderCell>Code</TableHeaderCell><TableHeaderCell style={{ width: "40%" }}>Description</TableHeaderCell><TableHeaderCell>Réf.</TableHeaderCell>
              <TableHeaderCell style={droite}>Stock général</TableHeaderCell><TableHeaderCell style={droite}>Stock T</TableHeaderCell>
            </TableRow></TableHeader>
            <TableBody>
              {resultats.map((a) => (
                <TableRow key={a.code} tabIndex={0} className="cursor-pointer select-none" onDoubleClick={() => choisir(a.code)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); choisir(a.code); } }}>
                  <TableCell>{a.code}</TableCell><TableCell style={{ width: "40%" }}>{a.designation}</TableCell><TableCell>{a.reference}</TableCell>
                  <TableCell style={droite}>{fmt(total(a.code, () => true))}</TableCell>
                  <TableCell style={droite}>{fmt(total(a.code, (d) => deLEtab.has(d)))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Dialog>
    </>
  );
}
