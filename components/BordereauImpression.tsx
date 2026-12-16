"use client";

import Link from "next/link";
import { Button } from "@fluentui/react-components";
import { Print20Regular } from "@fluentui/react-icons";
import { PrimaryButton } from "./ui";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useReferentiel } from "@/lib/hooks";
import { BordereauDocument } from "./BordereauDocument";

/** Édition d'un bordereau : aperçu écran + impression navigateur (styles @media print). */
export function BordereauImpression({ id }: { id: string }) {
  const b = useQuery({ queryKey: ["bordereau-print", id], queryFn: () => api.bordereaux.get(id), gcTime: 0 });
  const types = useReferentiel("typesBordereau");
  const depots = useReferentiel("depots");

  if (b.isError) return <p role="alert" className="text-danger">{(b.error as Error).message}</p>;
  if (!b.data) return <p className="text-muted">Chargement…</p>;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="no-print flex gap-2">
        <PrimaryButton icon={<Print20Regular />} onClick={() => window.print()}>Imprimer</PrimaryButton>
        <Link href={`/stock/bordereaux/${id}`}><Button appearance="outline" shape="circular">Retour au bordereau</Button></Link>
      </div>
      <BordereauDocument x={b.data} types={types.data} depots={depots.data} />
    </div>
  );
}
