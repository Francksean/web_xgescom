import type { Metadata } from "next";
import { FicheComptage } from "@/components/inventaire/FicheComptage";
import { Page } from "@/components/inventaire/Page";

export const metadata: Metadata = { title: "Fiche de comptage" };

export default function InventairePage() {
  return <Page><FicheComptage /></Page>;
}
