"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button, Field, Input, MessageBar, MessageBarBody, MessageBarTitle } from "@fluentui/react-components";
import { ArrowSync20Regular } from "@fluentui/react-icons";
import { api } from "@/lib/api";
import { useInventaire, useReferentiel, useRefreshInventaires } from "@/lib/hooks";
import { useNumero } from "@/lib/useNumero";
import { useHotkeys } from "@/lib/useHotkeys";
import { DataGrid, type Col } from "../DataGrid";
import { LookupField } from "../LookupField";
import { useToast } from "../Toast";
import { PageHeader, PrimaryButton, Surface } from "../ui";
import { InventairePicker } from "./InventairePicker";
import { aujourdhui, fmt } from "./Page";

type Row = { article: string; designation: string; quantite: number };
const vide = (): Row => ({ article: "", designation: "", quantite: NaN });

/** Saisie par zone ou par magasin : on compte zone par zone, les quantités s'additionnent. */
export function ReleveZone() {
  const [numero, setNumero] = useNumero();
  const q = useInventaire(numero);
  const zones = useReferentiel("zones");
  const toast = useToast();
  const refresh = useRefreshInventaires();

  const [zone, setZone] = useState("");
  const [zoneVerrouillee, setZoneVerrouillee] = useState(false);
  const [date, setDate] = useState(aujourdhui());
  const [rows, setRows] = useState<Row[]>([vide()]);
  const [erreur, setErreur] = useState<string | null>(null);

  const inv = q.data;
  const zonesDepot = (zones.data ?? []).filter((z) => z.depot === inv?.depot).map((z) => ({ code: z.code, label: z.libelle }));
  const articles = (inv?.lignes ?? []).map((l) => ({ code: l.article, label: l.designation }));
  const saisies = rows.filter((r) => r.article && Number.isFinite(r.quantite));

  const cols: Col<Row>[] = [
    { key: "article", header: "Code article", kind: "lookup", items: articles, width: "12rem" },
    { key: "designation", header: "Désignation", kind: "readonly" },
    { key: "quantite", header: "Quantité en stock", kind: "number", width: "9rem", align: "right", format: (v) => fmt(Number(v) || 0) },
  ];

  const save = useMutation({
    mutationFn: () => {
      const doublons = saisies.filter((r, i) => saisies.findIndex((x) => x.article === r.article) !== i);
      if (doublons.length) throw new Error(`Article saisi deux fois dans cette zone : ${doublons[0].article}. Regroupez les quantités sur une seule ligne.`);
      return api.inventaires.saisirReleves(inv!.numero, saisies.map((r) => ({
        article: r.article, zone, dateReleve: date, cumul: true, quantites: { STOCK: r.quantite },
      })));
    },
    onSuccess: async () => {
      await refresh();
      toast.ok(`${saisies.length} article(s) ajouté(s) à la zone ${zone}.`);
      setRows([vide()]); setErreur(null);
    },
    onError: (e) => setErreur(e instanceof Error ? e.message : "Enregistrement impossible."),
  });
  const enregistrer = () => { if (inv && zone && saisies.length && !save.isPending) { setErreur(null); save.mutate(); } };
  useHotkeys({ onSave: enregistrer });

  const choisirZone = () => {
    if (!zonesDepot.some((z) => z.code === zone)) { setErreur(`La zone « ${zone} » n'existe pas dans le dépôt ${inv?.depot}.`); return; }
    setErreur(null); setZoneVerrouillee(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Relevés par zone" subtitle="Comptez zone par zone. Les quantités d'un même article, relevées dans plusieurs zones, s'additionnent." />
      <Surface>
        <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
          <InventairePicker value={numero} onChange={(n) => { setNumero(n); setZoneVerrouillee(false); setZone(""); }}
            filtre={(i) => i.statut !== "VALIDE" && i.statut !== "EPURE" && !i.express} />
          <LookupField label="Code zone" required value={zone} onChange={setZone} items={zonesDepot} disabled={zoneVerrouillee || !inv} />
          <Field label="Date de relevé"><Input type="date" value={date} onChange={(_, d) => setDate(d.value)} /></Field>
          <div className="flex items-end">
            {zoneVerrouillee
              ? <Button appearance="outline" shape="circular" icon={<ArrowSync20Regular />} onClick={() => { setZoneVerrouillee(false); setRows([vide()]); }}>Changer de zone</Button>
              : <PrimaryButton disabled={!inv || !zone} onClick={choisirZone}>Commencer la zone</PrimaryButton>}
          </div>
        </div>
      </Surface>

      {erreur && <MessageBar intent="error" role="alert"><MessageBarBody><MessageBarTitle>Action impossible</MessageBarTitle>{erreur}</MessageBarBody></MessageBar>}

      {zoneVerrouillee && inv && (
        <>
          <DataGrid ariaLabel={`Relevés de la zone ${zone}`} rows={rows} cols={cols} onChange={setRows} newRow={vide}
            onCellChange={(row, key) => {
              if (key !== "article") return row;
              const a = inv.lignes.find((l) => l.article === row.article);
              return { ...row, designation: a?.designation ?? "" };
            }} />
          <div className="no-print flex items-center justify-between border-t border-line pt-4">
            <p className="text-sm text-muted">{saisies.length} article(s) à enregistrer dans la zone {zone}</p>
            <PrimaryButton disabled={!saisies.length || save.isPending} onClick={enregistrer}>{save.isPending ? "Enregistrement en cours" : "Enregistrer la zone (F10)"}</PrimaryButton>
          </div>
        </>
      )}
    </div>
  );
}
