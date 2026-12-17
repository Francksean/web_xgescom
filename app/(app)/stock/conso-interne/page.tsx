import type { Metadata } from "next";
import { BordereauxListe } from "@/components/BordereauxListe";

export const metadata: Metadata = { title: "Consommation interne" };

export default function Page() {
  return <BordereauxListe typeFixe="CI" titre="Consommation interne" sousTitre="Sorties de stock pour consommation interne." />;
}
